import {
  AI_PROVIDER_PRESETS,
  AiProviderConfig,
  AiProviderId,
  buildDefaultAiConfig,
  describeAiStatusFa,
  formatAiModelBadge,
  hasConfiguredAiKey,
  isValidProviderId,
  mergeIncomingAiConfig,
  normalizeBaseUrl,
  parseAiJsonArray,
  parseAiJsonObject,
  resolveChatCompletionsUrl,
} from './aiProviderLogic';

export * from './aiProviderLogic';

export const AI_PROVIDER_CONFIG_STORAGE_KEY = 'cunt_academy_ai_provider_config_v1';
export const LEGACY_GEMINI_KEY_STORAGE = 'cunt_academy_ext_gemini_key_v1';

export function loadAiProviderConfig(): AiProviderConfig {
  try {
    const raw = localStorage.getItem(AI_PROVIDER_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiProviderConfig>;
      const provider: AiProviderId = isValidProviderId(parsed?.provider)
        ? parsed.provider
        : 'openrouter';
      const base = buildDefaultAiConfig(provider);
      const merged = mergeIncomingAiConfig(base, parsed);
      return merged;
    }
  } catch {
    // ignore storage read error
  }

  // Migrate legacy Gemini-only key if present
  try {
    const legacyKey = String(localStorage.getItem(LEGACY_GEMINI_KEY_STORAGE) || '').trim();
    if (legacyKey) {
      const migrated = mergeIncomingAiConfig(buildDefaultAiConfig('gemini'), {
        provider: 'gemini',
        apiKey: legacyKey,
        verified: false,
      });
      return migrated;
    }
  } catch {
    // ignore
  }

  return buildDefaultAiConfig('openrouter');
}

export function saveAiProviderConfig(
  patchOrConfig: Partial<AiProviderConfig> | AiProviderConfig
): AiProviderConfig {
  const current = loadAiProviderConfig();
  const next = mergeIncomingAiConfig(current, patchOrConfig);
  next.statusMessageFa = describeAiStatusFa(next);
  try {
    localStorage.setItem(AI_PROVIDER_CONFIG_STORAGE_KEY, JSON.stringify(next));
    // Keep legacy key in sync only when provider is Gemini
    if (next.provider === 'gemini' && next.apiKey) {
      localStorage.setItem(LEGACY_GEMINI_KEY_STORAGE, next.apiKey);
    } else if (!next.apiKey) {
      localStorage.removeItem(LEGACY_GEMINI_KEY_STORAGE);
    }
    window.dispatchEvent(
      new CustomEvent('cunt-academy-ai-config-updated', { detail: next })
    );
  } catch {
    // ignore
  }
  return next;
}

export function clearAiProviderKey(): AiProviderConfig {
  const current = loadAiProviderConfig();
  return saveAiProviderConfig({
    ...current,
    apiKey: '',
    verified: false,
    verifiedAt: null,
    lastLatencyMs: null,
    lastError: null,
  });
}

function translateHttpErrorFa(status: number, bodyText: string, providerLabel: string): string {
  const snippet = String(bodyText || '').slice(0, 180).replace(/\s+/g, ' ').trim();
  if (status === 401 || status === 403) {
    return `کلید API برای ${providerLabel} نامعتبر است یا دسترسی ندارد (کد ${status}).`;
  }
  if (status === 404) {
    return `آدرس Endpoint یا نام مدل در ${providerLabel} پیدا نشد (کد 404). نام مدل و Base URL را بررسی کنید.`;
  }
  if (status === 429) {
    return `سهمیه یا محدودیت درخواست ${providerLabel} پر شده است (کد 429).`;
  }
  if (status >= 500) {
    return `سرور ${providerLabel} موقتاً پاسخ نمی‌دهد (کد ${status}).`;
  }
  return `خطای ${providerLabel} (کد ${status})${snippet ? `: ${snippet}` : ''}`;
}

export interface DirectAiCallResult {
  text: string;
  latencyMs: number;
  provider: AiProviderId;
  model: string;
  badge: string;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 20000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function callAiChatCompletion(
  prompt: string,
  options?: {
    systemPrompt?: string;
    expectJson?: boolean;
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
  },
  configOverride?: Partial<AiProviderConfig>
): Promise<DirectAiCallResult> {
  const baseCfg = loadAiProviderConfig();
  const cfg = configOverride ? mergeIncomingAiConfig(baseCfg, configOverride) : baseCfg;
  const apiKey = String(cfg.apiKey || '').trim();
  const preset = AI_PROVIDER_PRESETS[cfg.provider] || AI_PROVIDER_PRESETS.openrouter;
  const baseUrl = normalizeBaseUrl(cfg.baseUrl) || preset.baseUrl;
  const model = String(cfg.model || '').trim() || preset.defaultModel;

  if (!apiKey) {
    throw new Error('هیچ کلید API وارد نشده است.');
  }
  if (!baseUrl) {
    throw new Error('آدرس Base URL سرویس هوش مصنوعی مشخص نیست.');
  }
  if (!model) {
    throw new Error('نام مدل (Model) مشخص نشده است.');
  }

  const expectJson = Boolean(options?.expectJson);
  const temperature = options?.temperature ?? 0.25;
  const maxTokens = options?.maxTokens ?? 1200;
  const timeoutMs = options?.timeoutMs ?? 22000;
  const startedAt = Date.now();
  const endpoint = resolveChatCompletionsUrl(cfg.provider, baseUrl, model, apiKey);

  try {
    if (cfg.provider === 'gemini') {
      const fullText = options?.systemPrompt
        ? `${options.systemPrompt}\n\n${prompt}`
        : prompt;
      const bodyPayload: Record<string, unknown> = {
        contents: [{ parts: [{ text: fullText }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      };
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        },
        timeoutMs
      );
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(translateHttpErrorFa(res.status, errBody, preset.shortLabel));
      }
      const data = await res.json();
      const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
      if (!text) {
        throw new Error(`پاسخی از مدل ${model} دریافت نشد.`);
      }
      return {
        text,
        latencyMs: Date.now() - startedAt,
        provider: cfg.provider,
        model,
        badge: formatAiModelBadge(cfg),
      };
    }

    // OpenAI-compatible protocol (OpenRouter, OpenAI, DeepSeek, Groq, Custom)
    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (options?.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (cfg.provider === 'openrouter') {
      headers['HTTP-Referer'] =
        typeof window !== 'undefined' ? window.location.origin : 'https://cunt-academy.netlify.app/';
      headers['X-Title'] = 'Cunt Academy';
    }

    const doRequest = async (includeJsonFormat: boolean) => {
      const payload: Record<string, unknown> = {
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      };
      if (includeJsonFormat) {
        payload.response_format = { type: 'json_object' };
      }
      return fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        },
        timeoutMs
      );
    };

    let res = await doRequest(expectJson);
    if (!res.ok && expectJson && (res.status === 400 || res.status === 422)) {
      // Retry without response_format for providers/models that reject it
      res = await doRequest(false);
    }

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(translateHttpErrorFa(res.status, errBody, preset.shortLabel));
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    const text = Array.isArray(content)
      ? content.map((part: { text?: string }) => part?.text || '').join('').trim()
      : String(content || '').trim();

    if (!text) {
      throw new Error(`مدل ${model} پاسخ خالی برگرداند.`);
    }

    return {
      text,
      latencyMs: Date.now() - startedAt,
      provider: cfg.provider,
      model,
      badge: formatAiModelBadge(cfg),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`زمان پاسخگویی ${preset.shortLabel} به پایان رسید (Timeout).`);
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/failed to fetch|networkerror|load failed/i.test(msg)) {
      throw new Error(
        `امکان ارتباط مستقیم مرورگر با ${preset.shortLabel} وجود نداشت (خطای شبکه یا محدودیت CORS). برای استفاده بدون خطا می‌توانید از OpenRouter، Groq یا Gemini مستقیم استفاده کنید یا از داخل اکستنشن مرورگر تست بگیرید.`
      );
    }
    throw err instanceof Error ? err : new Error(msg);
  }
}

export async function testAiProviderConnection(
  candidate: Partial<AiProviderConfig>
): Promise<AiProviderConfig> {
  const merged = mergeIncomingAiConfig(loadAiProviderConfig(), candidate);
  if (!hasConfiguredAiKey(merged)) {
    return saveAiProviderConfig({
      ...merged,
      verified: false,
      verifiedAt: null,
      lastLatencyMs: null,
      lastError: null,
    });
  }

  try {
    const result = await callAiChatCompletion(
      'Reply strictly with: OK',
      { temperature: 0, maxTokens: 12, timeoutMs: 12000 },
      merged
    );
    return saveAiProviderConfig({
      ...merged,
      verified: true,
      verifiedAt: Date.now(),
      lastLatencyMs: result.latencyMs,
      lastError: null,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return saveAiProviderConfig({
      ...merged,
      verified: false,
      verifiedAt: null,
      lastLatencyMs: null,
      lastError: errMsg,
    });
  }
}

export async function translateSubtitlesWithAi(
  englishLines: string[],
  configOverride?: Partial<AiProviderConfig>
): Promise<{ translations: string[]; badge: string; latencyMs: number }> {
  const cleanLines = englishLines.map((line) => String(line || '').trim());
  if (cleanLines.length === 0) {
    return { translations: [], badge: '', latencyMs: 0 };
  }

  const prompt = `Translate each English video subtitle line below into natural, idiomatic, spoken Persian (فارسی روان و محاوره‌ای، نه ترجمه تحت‌اللفظی رباتی).
Keep the exact same array length (${cleanLines.length}) and preserve meaning, tone, and slang accurately.
Return ONLY a valid JSON object in this exact shape:
{"translations": ["ترجمه خط 1", "ترجمه خط 2", ...]}

Input JSON array:
${JSON.stringify(cleanLines)}`;

  const res = await callAiChatCompletion(
    prompt,
    {
      systemPrompt:
        'You are a top English-to-Persian subtitle translator for YouTube language learners. Always respond strictly with valid JSON.',
      expectJson: true,
      temperature: 0.2,
      maxTokens: Math.min(4096, Math.max(400, cleanLines.length * 140)),
      timeoutMs: 30000,
    },
    configOverride
  );

  const parsedArr = parseAiJsonArray<string>(res.text);
  if (parsedArr && parsedArr.length > 0) {
    return {
      translations: cleanLines.map((_, idx) => String(parsedArr[idx] || '').trim()),
      badge: res.badge,
      latencyMs: res.latencyMs,
    };
  }

  throw new Error('پاسخ ترجمه AI در قالب JSON معتبر نبود.');
}
