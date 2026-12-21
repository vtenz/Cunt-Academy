import {
  AI_PROVIDER_PRESETS,
  AiFlashcardDesignInput,
  AiFlashcardDraft,
  AiProviderConfig,
  AiProviderId,
  buildAiFlashcardPrompt,
  buildDefaultAiConfig,
  buildOneShotBatchPrompt,
  buildRepairBatchPrompt,
  deduplicateSubtitleLines,
  describeAiStatusFa,
  findLinesNeedingRepair,
  formatAiModelBadge,
  hasConfiguredAiKey,
  isValidProviderId,
  mergeIncomingAiConfig,
  normalizeBaseUrl,
  parseAiFlashcardResponse,
  parseAnchoredOneShotResponse,
  planSubtitleTranslationBatches,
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

const SUBTITLE_CACHE_STORAGE_KEY = 'cunt_academy_ai_subtitle_cache_v2';

interface CachedVideoSubtitles {
  hash: string;
  translations: string[];
  badge: string;
  savedAt: number;
}

function hashSubtitleLines(lines: string[]): string {
  const joined = lines.map((l) => String(l || '').trim()).join('\n');
  let h = 2166136261;
  for (let i = 0; i < joined.length; i++) {
    h ^= joined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${lines.length}:${(h >>> 0).toString(36)}`;
}

function readSubtitleCacheMap(): Record<string, CachedVideoSubtitles> {
  try {
    const raw = localStorage.getItem(SUBTITLE_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getCachedAiSubtitles(
  videoId: string,
  englishLines: string[]
): { translations: string[]; badge: string; savedAt: number } | null {
  if (!videoId || !englishLines.length) return null;
  const map = readSubtitleCacheMap();
  const entry = map[videoId];
  if (!entry) return null;
  const expectedHash = hashSubtitleLines(englishLines);
  if (entry.hash !== expectedHash || !Array.isArray(entry.translations)) return null;
  if (entry.translations.length !== englishLines.length) return null;
  return {
    translations: entry.translations,
    badge: entry.badge || 'AI Cache',
    savedAt: entry.savedAt || Date.now(),
  };
}

function saveCachedAiSubtitles(
  videoId: string,
  englishLines: string[],
  translations: string[],
  badge: string
): void {
  if (!videoId || !englishLines.length) return;
  try {
    const map = readSubtitleCacheMap();
    map[videoId] = {
      hash: hashSubtitleLines(englishLines),
      translations,
      badge,
      savedAt: Date.now(),
    };
    // Keep only the 15 most recent videos to avoid filling localStorage
    const keys = Object.keys(map).sort((a, b) => (map[b].savedAt || 0) - (map[a].savedAt || 0));
    const pruned: Record<string, CachedVideoSubtitles> = {};
    for (const k of keys.slice(0, 15)) {
      pruned[k] = map[k];
    }
    localStorage.setItem(SUBTITLE_CACHE_STORAGE_KEY, JSON.stringify(pruned));
  } catch {
    // ignore storage quota errors
  }
}

export interface BatchSubtitleTranslationResult {
  translations: string[];
  badge: string;
  latencyMs: number;
  apiCallsUsed: number;
  translatedCount: number;
  totalLines: number;
  dedupSavedCount: number;
  realignedCount: number;
  repairedCount: number;
  fromCache: boolean;
}

export async function translateSubtitlesWithAi(
  englishLines: string[],
  configOverride?: Partial<AiProviderConfig>,
  opts?: {
    videoId?: string;
    forceRefresh?: boolean;
    onProgress?: (info: { batchIndex: number; totalBatches: number; linesCount: number }) => void;
  }
): Promise<BatchSubtitleTranslationResult> {
  const cleanLines = englishLines.map((line) => String(line || '').trim());
  if (cleanLines.length === 0) {
    return {
      translations: [],
      badge: '',
      latencyMs: 0,
      apiCallsUsed: 0,
      translatedCount: 0,
      totalLines: 0,
      dedupSavedCount: 0,
      realignedCount: 0,
      repairedCount: 0,
      fromCache: false,
    };
  }

  // 1. Zero-quota cache hit if this exact video transcript was already translated with v2 alignment!
  if (opts?.videoId && !opts.forceRefresh) {
    const cached = getCachedAiSubtitles(opts.videoId, cleanLines);
    if (cached) {
      const filled = cached.translations.filter(Boolean).length;
      return {
        translations: cached.translations,
        badge: cached.badge,
        latencyMs: 0,
        apiCallsUsed: 0,
        translatedCount: filled,
        totalLines: cleanLines.length,
        dedupSavedCount: 0,
        realignedCount: 0,
        repairedCount: 0,
        fromCache: true,
      };
    }
  }

  // 2. Deduplicate repeated lines inside the same video so identical cues are translated only once
  const plan = deduplicateSubtitleLines(cleanLines);
  const batches = planSubtitleTranslationBatches(plan.uniqueLines);
  const uniqueTranslations: Record<number, string> = {};

  const startedAt = Date.now();
  let lastBadge = '';
  let apiCallsUsed = 0;
  let realignedCount = 0;
  let repairedCount = 0;

  for (let bIdx = 0; bIdx < batches.length; bIdx++) {
    const batch = batches[bIdx];
    opts?.onProgress?.({
      batchIndex: bIdx + 1,
      totalBatches: batches.length,
      linesCount: batch.length,
    });

    const prompt = buildOneShotBatchPrompt(batch, 'en', 'fa');
    const estimatedTokens = Math.min(8192, Math.max(800, batch.length * 64));

    const res = await callAiChatCompletion(
      prompt,
      {
        systemPrompt:
          'You are a precision English-to-Persian subtitle translator. Keep strict 1-to-1 line sync. NEVER merge lines or pull words from the next line. Output strictly ID||ANCHOR||translation with no commentary.',
        expectJson: false,
        temperature: 0.15,
        maxTokens: estimatedTokens,
        timeoutMs: 65000,
      },
      configOverride
    );

    apiCallsUsed += 1;
    lastBadge = res.badge;
    const parsed = parseAnchoredOneShotResponse(res.text, batch);
    realignedCount += parsed.realignedCount;

    for (const [idStr, faText] of Object.entries(parsed.translations)) {
      const uid = Number(idStr);
      if (Number.isInteger(uid) && faText) {
        uniqueTranslations[uid] = faText;
      }
    }
  }

  // 3. Targeted single-call repair pass ONLY for missing or suspiciously bloated (bleed) cues
  const repairItems = findLinesNeedingRepair(
    cleanLines,
    plan.originToUniqueIdx,
    plan.uniqueLines,
    uniqueTranslations
  );
  if (repairItems.length > 0 && repairItems.length <= 60) {
    try {
      const repairPrompt = buildRepairBatchPrompt(repairItems, 'en', 'fa');
      const repairBatchLines = repairItems.map((r) => ({ index: r.index, text: r.text }));
      const repairRes = await callAiChatCompletion(
        repairPrompt,
        {
          systemPrompt:
            'Fix ONLY the listed subtitle fragments without translating context prev/next. Output strictly ID||ANCHOR||translation.',
          expectJson: false,
          temperature: 0.1,
          maxTokens: Math.min(4096, Math.max(400, repairItems.length * 56)),
          timeoutMs: 45000,
        },
        configOverride
      );
      apiCallsUsed += 1;
      const repairedParsed = parseAnchoredOneShotResponse(repairRes.text, repairBatchLines);
      realignedCount += repairedParsed.realignedCount;
      for (const item of repairItems) {
        const fixed = repairedParsed.translations[item.index];
        if (fixed && (item.reason === 'missing' || fixed.length < (uniqueTranslations[item.index]?.length || Infinity))) {
          uniqueTranslations[item.index] = fixed;
          repairedCount += 1;
        }
      }
    } catch {
      // Keep the successfully aligned lines we already have if repair call fails
    }
  }

  // 4. Fan the verified unique lines back out onto every exact original cue position
  const translations = plan.originToUniqueIdx.map((uid) =>
    uid >= 0 ? uniqueTranslations[uid] || '' : ''
  );
  const translatedCount = translations.filter(Boolean).length;

  if (translatedCount === 0) {
    throw new Error('پاسخ ترجمه AI قابل تفکیک و هم‌ترازی دقیق با خطوط زیرنویس نبود. لطفاً دوباره امتحان کنید یا مدل دیگری انتخاب نمایید.');
  }

  if (opts?.videoId) {
    saveCachedAiSubtitles(opts.videoId, cleanLines, translations, lastBadge);
  }

  return {
    translations,
    badge: lastBadge,
    latencyMs: Date.now() - startedAt,
    apiCallsUsed,
    translatedCount,
    totalLines: cleanLines.length,
    dedupSavedCount: plan.duplicateCount,
    realignedCount,
    repairedCount,
    fromCache: false,
  };
}

export async function designFlashcardWithAi(
  input: AiFlashcardDesignInput,
  configOverride?: Partial<AiProviderConfig>
): Promise<{ draft: AiFlashcardDraft; latencyMs: number; badge: string }> {
  const baseCfg = loadAiProviderConfig();
  const cfg = configOverride ? mergeIncomingAiConfig(baseCfg, configOverride) : baseCfg;
  if (!hasConfiguredAiKey(cfg)) {
    throw new Error(
      'کلید API هوش مصنوعی ثبت نشده است. لطفاً ابتدا از دکمه «تنظیمات AI» کلید پرووایدر دلخواه خود (OpenRouter، OpenAI، DeepSeek، Groq یا Gemini) را وارد کنید.'
    );
  }
  const cleanWord = String(input.word || '').trim();
  if (!cleanWord) {
    throw new Error('کلمه‌ای برای طراحی فلش‌کارت انتخاب نشده است.');
  }

  const prompt = buildAiFlashcardPrompt(input);
  const res = await callAiChatCompletion(
    prompt,
    {
      systemPrompt:
        'You are an expert English-to-Persian lexicographer and flashcard designer. Respond strictly with valid JSON containing accurate, natural Persian meanings and examples.',
      expectJson: true,
      temperature: 0.25,
      maxTokens: 1600,
      timeoutMs: 35000,
    },
    cfg
  );

  const draft = parseAiFlashcardResponse(res.text, input, res.badge);
  if (!draft) {
    throw new Error(
      'خروجی هوش مصنوعی برای ساخت فلش‌کارت قابل خواندن نبود. لطفاً دوباره تلاش کنید یا مدل دیگری انتخاب نمایید.'
    );
  }

  return {
    draft,
    latencyMs: res.latencyMs,
    badge: res.badge,
  };
}

