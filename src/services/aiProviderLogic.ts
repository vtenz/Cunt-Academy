export type AiProviderId =
  | 'openrouter'
  | 'openai'
  | 'deepseek'
  | 'groq'
  | 'gemini'
  | 'custom';

export interface AiProviderPreset {
  id: AiProviderId;
  label: string;
  shortLabel: string;
  baseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  keyPlaceholder: string;
  docsUrl: string;
  noteFa: string;
  protocol: 'openai' | 'gemini';
}

export interface AiProviderConfig {
  provider: AiProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  enabledForSubtitles: boolean;
  enabledForDictionary: boolean;
  verified: boolean;
  verifiedAt: number | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  statusMessageFa: string;
}

export const AI_PROVIDER_PRESETS: Record<AiProviderId, AiProviderPreset> = {
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter (همه مدل‌ها با یک کلید)',
    shortLabel: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.5-flash',
    suggestedModels: [
      'google/gemini-2.5-flash',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-haiku',
      'deepseek/deepseek-chat',
    ],
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    noteFa: 'پیشنهاد ویژه: دسترسی به Gemini، GPT-4o، Claude و DeepSeek فقط با یک کلید و بدون محدودیت CORS.',
    protocol: 'openai',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI (GPT-4o / GPT-4.1)',
    shortLabel: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'],
    keyPlaceholder: 'sk-proj-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    noteFa: 'کیفیت بسیار بالا برای ترجمه محاوره‌ای زیرنویس فارسی و توضیحات دیکشنری.',
    protocol: 'openai',
  },
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek (ارزان و دقیق)',
    shortLabel: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    noteFa: 'گزینه‌ای اقتصادی با درک بسیار خوب از اصطلاحات و ترجمه طبیعی فارسی.',
    protocol: 'openai',
  },
  groq: {
    id: 'groq',
    label: 'Groq (فوق‌سریع + رایگان محدود)',
    shortLabel: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    suggestedModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'qwen/qwen3-32b',
    ],
    keyPlaceholder: 'gsk_...',
    docsUrl: 'https://console.groq.com/keys',
    noteFa: 'سرعت پاسخ بسیار بالا برای کلیک روی کلمات و ترجمه لحظه‌ای زیرنویس.',
    protocol: 'openai',
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini (مستقیم با کلید شما)',
    shortLabel: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: [
      'gemini-2.5-flash',
      'gemini-2.0-flash',
      'gemini-2.5-flash-lite',
    ],
    keyPlaceholder: 'AIzaSy...',
    docsUrl: 'https://aistudio.google.com/apikey',
    noteFa: 'اتصال مستقیم از مرورگر و اکستنشن به Gemini با کلید شخصی خودتان (بدون نیاز به سرور Preview).',
    protocol: 'gemini',
  },
  custom: {
    id: 'custom',
    label: 'سرویس دلخواه (OpenAI-Compatible)',
    shortLabel: 'Custom',
    baseUrl: '',
    defaultModel: '',
    suggestedModels: [],
    keyPlaceholder: 'sk-... یا توکن سرویس شما',
    docsUrl: '',
    noteFa: 'سازگار با هر آدرس API مشابه OpenAI (مثل Ollama، LM Studio، Together، Fireworks، Avalanche و پراکسی‌های شخصی).',
    protocol: 'openai',
  },
};

export const AI_PROVIDER_LIST: AiProviderPreset[] = [
  AI_PROVIDER_PRESETS.openrouter,
  AI_PROVIDER_PRESETS.openai,
  AI_PROVIDER_PRESETS.deepseek,
  AI_PROVIDER_PRESETS.groq,
  AI_PROVIDER_PRESETS.gemini,
  AI_PROVIDER_PRESETS.custom,
];

export function isValidProviderId(raw: unknown): raw is AiProviderId {
  return (
    raw === 'openrouter' ||
    raw === 'openai' ||
    raw === 'deepseek' ||
    raw === 'groq' ||
    raw === 'gemini' ||
    raw === 'custom'
  );
}

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

export function resolveChatCompletionsUrl(
  provider: AiProviderId,
  baseUrlRaw: string,
  modelRaw: string,
  apiKeyRaw = ''
): string {
  const preset = AI_PROVIDER_PRESETS[provider] || AI_PROVIDER_PRESETS.openrouter;
  const baseUrl = normalizeBaseUrl(baseUrlRaw) || preset.baseUrl;
  const model = String(modelRaw || '').trim() || preset.defaultModel;

  if (provider === 'gemini') {
    const cleanBase = baseUrl.replace(/\/models\/.*$/, '');
    return `${cleanBase}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKeyRaw)}`;
  }

  if (/\/chat\/completions$/i.test(baseUrl)) {
    return baseUrl;
  }
  return `${baseUrl}/chat/completions`;
}

export function buildDefaultAiConfig(provider: AiProviderId = 'openrouter'): AiProviderConfig {
  const preset = AI_PROVIDER_PRESETS[provider] || AI_PROVIDER_PRESETS.openrouter;
  return {
    provider,
    apiKey: '',
    baseUrl: preset.baseUrl,
    model: preset.defaultModel,
    enabledForSubtitles: true,
    enabledForDictionary: true,
    verified: false,
    verifiedAt: null,
    lastLatencyMs: null,
    lastError: null,
    statusMessageFa: 'کلید هوش مصنوعی ثبت نشده است — برای ترجمه و دیکشنری هوشمند کلید خود را وارد کنید.',
  };
}

export function hasConfiguredAiKey(cfg: Partial<AiProviderConfig> | null | undefined): boolean {
  if (!cfg) return false;
  return Boolean(String(cfg.apiKey || '').trim());
}

export function getProviderDisplayName(provider: AiProviderId): string {
  return (AI_PROVIDER_PRESETS[provider] || AI_PROVIDER_PRESETS.openrouter).shortLabel;
}

export function formatAiModelBadge(cfg: Partial<AiProviderConfig> | null | undefined): string {
  if (!cfg || !hasConfiguredAiKey(cfg)) return 'بدون کلید AI';
  const provider: AiProviderId = isValidProviderId(cfg.provider) ? cfg.provider : 'openrouter';
  const short = getProviderDisplayName(provider);
  const model = String(cfg.model || AI_PROVIDER_PRESETS[provider].defaultModel).trim();
  const compactModel = model.includes('/') ? model.split('/').pop() || model : model;
  return `${short} · ${compactModel}`;
}

export function describeAiStatusFa(cfg: AiProviderConfig): string {
  if (!hasConfiguredAiKey(cfg)) {
    return 'کلید API ثبت نشده است. تا زمانی که کلید ندهید، ترجمه و دیکشنری از منابع محلی/رایگان استفاده می‌کنند.';
  }
  const badge = formatAiModelBadge(cfg);
  if (cfg.lastError) {
    return `خطا در اتصال به ${badge}: ${cfg.lastError}`;
  }
  if (cfg.verified) {
    const msPart = cfg.lastLatencyMs ? ` (${cfg.lastLatencyMs}ms)` : '';
    return `متصل و تاییدشده به ${badge}${msPart} — فعال برای سایت و اکستنشن.`;
  }
  return `کلید ${badge} ذخیره شده است؛ برای اطمینان دکمه «تست و ذخیره اتصال» را بزنید.`;
}

export function sanitizeAiConfigForSync(
  cfg: Partial<AiProviderConfig> | null | undefined
): {
  provider: AiProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  enabledForSubtitles: boolean;
  enabledForDictionary: boolean;
  verified: boolean;
} | null {
  if (!cfg) return null;
  const provider: AiProviderId = isValidProviderId(cfg.provider) ? cfg.provider : 'openrouter';
  const preset = AI_PROVIDER_PRESETS[provider];
  return {
    provider,
    apiKey: String(cfg.apiKey || '').trim(),
    baseUrl: normalizeBaseUrl(cfg.baseUrl || '') || preset.baseUrl,
    model: String(cfg.model || '').trim() || preset.defaultModel,
    enabledForSubtitles: cfg.enabledForSubtitles !== false,
    enabledForDictionary: cfg.enabledForDictionary !== false,
    verified: Boolean(cfg.verified && String(cfg.apiKey || '').trim()),
  };
}

export function mergeIncomingAiConfig(
  current: AiProviderConfig,
  incoming: Partial<AiProviderConfig> | null | undefined
): AiProviderConfig {
  if (!incoming || typeof incoming !== 'object') return current;
  const nextProvider: AiProviderId = isValidProviderId(incoming.provider)
    ? incoming.provider
    : current.provider;
  const preset = AI_PROVIDER_PRESETS[nextProvider];
  const nextApiKey =
    incoming.apiKey !== undefined ? String(incoming.apiKey || '').trim() : current.apiKey;
  const nextBaseUrl =
    incoming.baseUrl !== undefined
      ? normalizeBaseUrl(incoming.baseUrl) || preset.baseUrl
      : current.baseUrl || preset.baseUrl;
  const nextModel =
    incoming.model !== undefined
      ? String(incoming.model || '').trim() || preset.defaultModel
      : current.model || preset.defaultModel;

  const keyChanged = nextApiKey !== current.apiKey;
  const providerChanged = nextProvider !== current.provider;
  const verified =
    !nextApiKey
      ? false
      : incoming.verified !== undefined
        ? Boolean(incoming.verified)
        : keyChanged || providerChanged
          ? false
          : current.verified;

  const merged: AiProviderConfig = {
    provider: nextProvider,
    apiKey: nextApiKey,
    baseUrl: nextBaseUrl,
    model: nextModel,
    enabledForSubtitles:
      incoming.enabledForSubtitles !== undefined
        ? Boolean(incoming.enabledForSubtitles)
        : current.enabledForSubtitles,
    enabledForDictionary:
      incoming.enabledForDictionary !== undefined
        ? Boolean(incoming.enabledForDictionary)
        : current.enabledForDictionary,
    verified,
    verifiedAt: verified ? incoming.verifiedAt || current.verifiedAt || Date.now() : null,
    lastLatencyMs: verified ? incoming.lastLatencyMs ?? current.lastLatencyMs : null,
    lastError: incoming.lastError !== undefined ? incoming.lastError : keyChanged ? null : current.lastError,
    statusMessageFa: '',
  };
  merged.statusMessageFa = describeAiStatusFa(merged);
  return merged;
}

export function parseAiJsonObject<T = Record<string, unknown>>(rawText: string): T | null {
  const text = String(rawText || '').trim();
  if (!text) return null;

  const candidates: string[] = [text];

  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidates.unshift(fenceMatch[1].trim());
  }

  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(text.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object') {
        return parsed as T;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

export function parseAiJsonArray<T = string>(rawText: string): T[] | null {
  const text = String(rawText || '').trim();
  if (!text) return null;

  const candidates: string[] = [text];
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    candidates.unshift(fenceMatch[1].trim());
  }
  const firstBracket = text.indexOf('[');
  const lastBracket = text.lastIndexOf(']');
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    candidates.push(text.slice(firstBracket, lastBracket + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) return parsed as T[];
      if (parsed && typeof parsed === 'object') {
        const maybeArr = (parsed as { translations?: unknown; items?: unknown }).translations ||
          (parsed as { translations?: unknown; items?: unknown }).items;
        if (Array.isArray(maybeArr)) return maybeArr as T[];
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}
