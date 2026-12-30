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

// =============================================================================
// Saved Flashcard Highlighting Across All Videos (Exact + Lemma + Phrases)
// =============================================================================

export interface SavedCardLike {
  id?: string;
  word: string;
  lemma?: string;
  status?: 'learning' | 'known' | 'ignored' | string;
  translationFa?: string;
  translation?: string;
  box?: number;
  isPhrase?: boolean;
}

export interface SavedFlashcardEntry {
  key: string;
  word: string;
  lemma: string;
  status: 'learning' | 'known' | 'ignored';
  translationFa: string;
  isPhrase: boolean;
  tokens: string[];
  tokenStems: string[];
}

export interface SavedFlashcardIndex {
  byExact: Map<string, SavedFlashcardEntry>;
  byLemma: Map<string, SavedFlashcardEntry>;
  phrases: SavedFlashcardEntry[];
}

export interface TokenSavedMatch {
  entry: SavedFlashcardEntry;
  matchType: 'exact' | 'lemma' | 'phrase';
  spanStart: number;
  spanEnd: number;
}

const IRREGULAR_STEM_MAP: Record<string, string> = {
  went: 'go', gone: 'go', goes: 'go', going: 'go',
  was: 'be', were: 'be', been: 'be', am: 'be', is: 'be', are: 'be',
  had: 'have', has: 'have', having: 'have',
  did: 'do', does: 'do', done: 'do',
  said: 'say', says: 'say',
  made: 'make', makes: 'make', making: 'make',
  took: 'take', taken: 'take', taking: 'take',
  came: 'come', comes: 'come', coming: 'come',
  saw: 'see', seen: 'see', sees: 'see', seeing: 'see',
  knew: 'know', known: 'know', knows: 'know', knowing: 'know',
  thought: 'think', thinking: 'think', thinks: 'think',
  found: 'find', finds: 'find', finding: 'find',
  told: 'tell', tells: 'tell', telling: 'tell',
  became: 'become', becomes: 'become', becoming: 'become',
  left: 'leave', leaves: 'leave', leaving: 'leave',
  felt: 'feel', feels: 'feel', feeling: 'feel',
  brought: 'bring', brings: 'bring', bringing: 'bring',
  began: 'begin', begun: 'begin', beginning: 'begin',
  kept: 'keep', keeps: 'keep', keeping: 'keep',
  held: 'hold', holds: 'hold', holding: 'hold',
  wrote: 'write', written: 'write', writes: 'write', writing: 'write',
  stood: 'stand', stands: 'stand', standing: 'stand',
  heard: 'hear', hears: 'hear', hearing: 'hear',
  meant: 'mean', means: 'mean', meaning: 'mean',
  met: 'meet', meets: 'meet', meeting: 'meet',
  ran: 'run', runs: 'run', running: 'run',
  paid: 'pay', pays: 'pay', paying: 'pay',
  sat: 'sit', sits: 'sit', sitting: 'sit',
  spoke: 'speak', spoken: 'speak', speaks: 'speak', speaking: 'speak',
  got: 'get', gotten: 'get', gets: 'get', getting: 'get',
  gave: 'give', given: 'give', gives: 'give', giving: 'give',
  bought: 'buy', buys: 'buy', buying: 'buy',
  caught: 'catch', catches: 'catch', catching: 'catch',
  taught: 'teach', teaches: 'teach', teaching: 'teach',
  won: 'win', wins: 'win', winning: 'win',
  lost: 'lose', loses: 'lose', losing: 'lose',
  built: 'build', builds: 'build', building: 'build',
  sent: 'send', sends: 'send', sending: 'send',
  spent: 'spend', spends: 'spend', spending: 'spend',
  understood: 'understand', understands: 'understand', understanding: 'understand',
  chosen: 'choose', chose: 'choose', chooses: 'choose', choosing: 'choose',
  broken: 'break', broke: 'break', breaks: 'break', breaking: 'break',
  driven: 'drive', drove: 'drive', drives: 'drive', driving: 'drive',
  fallen: 'fall', fell: 'fall', falls: 'fall', falling: 'fall',
  forgotten: 'forget', forgot: 'forget', forgets: 'forget', forgetting: 'forget',
  hidden: 'hide', hid: 'hide', hides: 'hide', hiding: 'hide',
  children: 'child', men: 'man', women: 'woman', people: 'person',
  better: 'good', best: 'good', worse: 'bad', worst: 'bad',
};

export function normalizeSubtitleWord(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(/^[^a-z0-9\u00C0-\u024F']+|[^a-z0-9\u00C0-\u024F']+$/gi, '')
    .replace(/^'+|'+$/g, '')
    .trim();
}

export function stemEnglishWordBasic(raw: string): string {
  const clean = normalizeSubtitleWord(raw);
  if (!clean) return '';
  if (IRREGULAR_STEM_MAP[clean]) return IRREGULAR_STEM_MAP[clean];
  if (clean.length <= 3) return clean;

  if (clean.length > 5 && clean.endsWith('ies')) {
    return clean.slice(0, -3) + 'y';
  }
  if (clean.length > 5 && clean.endsWith('ied')) {
    return clean.slice(0, -3) + 'y';
  }
  if (clean.length > 5 && clean.endsWith('ing')) {
    const base = clean.slice(0, -3);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (clean.length > 4 && clean.endsWith('ed')) {
    const base = clean.slice(0, -2);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }
  if (clean.length > 4 && /(ches|shes|sses|xes|zes|oes)$/.test(clean)) {
    return clean.slice(0, -2);
  }
  if (clean.length > 3 && clean.endsWith('s') && !/(ss|us|is)$/.test(clean)) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function buildSavedFlashcardIndex(cards: SavedCardLike[]): SavedFlashcardIndex {
  const byExact = new Map<string, SavedFlashcardEntry>();
  const byLemma = new Map<string, SavedFlashcardEntry>();
  const phrases: SavedFlashcardEntry[] = [];

  for (const card of cards || []) {
    if (!card || !card.word) continue;
    const rawWords = String(card.word)
      .trim()
      .split(/\s+/)
      .map(normalizeSubtitleWord)
      .filter(Boolean);
    if (rawWords.length === 0) continue;

    const key = rawWords.join(' ');
    const status: 'learning' | 'known' | 'ignored' =
      card.status === 'known'
        ? 'known'
        : card.status === 'ignored'
          ? 'ignored'
          : 'learning';
    const isPhrase = Boolean(card.isPhrase || rawWords.length > 1);
    const explicitLemma = card.lemma ? normalizeSubtitleWord(card.lemma) : '';
    const lemma = isPhrase
      ? rawWords.map(stemEnglishWordBasic).join(' ')
      : stemEnglishWordBasic(explicitLemma || key);

    const entry: SavedFlashcardEntry = {
      key,
      word: String(card.word).trim(),
      lemma,
      status,
      translationFa: String(card.translationFa || card.translation || '').trim(),
      isPhrase,
      tokens: rawWords,
      tokenStems: rawWords.map(stemEnglishWordBasic),
    };

    if (isPhrase && rawWords.length > 1) {
      if (!byExact.has(key)) {
        phrases.push(entry);
      }
      byExact.set(key, entry);
      continue;
    }

    const existing = byExact.get(key);
    // Prioritize learning flashcards if duplicates exist
    if (!existing || (existing.status !== 'learning' && entry.status === 'learning')) {
      byExact.set(key, entry);
    }

    const lemmaKeys = [lemma];
    if (explicitLemma) lemmaKeys.push(explicitLemma);
    for (const lk of lemmaKeys) {
      if (!lk || lk.length < 3) continue;
      const existingLemma = byLemma.get(lk);
      if (!existingLemma || (existingLemma.status !== 'learning' && entry.status === 'learning')) {
        byLemma.set(lk, entry);
      }
    }
  }

  // Sort multi-word phrases longest-first so "in the long run" beats "long run"
  phrases.sort((a, b) => b.tokens.length - a.tokens.length);

  return { byExact, byLemma, phrases };
}

export function findSavedMatchesForWordList(
  wordList: string[],
  index: SavedFlashcardIndex
): Array<TokenSavedMatch | null> {
  const n = wordList.length;
  const matches: Array<TokenSavedMatch | null> = new Array(n).fill(null);
  if (n === 0 || (index.byExact.size === 0 && index.phrases.length === 0)) {
    return matches;
  }

  const norms = wordList.map(normalizeSubtitleWord);
  const stems = norms.map(stemEnglishWordBasic);

  // 1. Multi-word phrase matches first (supports inflections like "going through" -> "go through")
  if (index.phrases.length > 0) {
    for (let i = 0; i < n; i++) {
      if (matches[i]) continue;
      for (const phrase of index.phrases) {
        const len = phrase.tokens.length;
        if (i + len > n) continue;
        let ok = true;
        for (let k = 0; k < len; k++) {
          const wNorm = norms[i + k];
          const wStem = stems[i + k];
          if (wNorm !== phrase.tokens[k] && (!wStem || wStem !== phrase.tokenStems[k])) {
            ok = false;
            break;
          }
        }
        if (ok) {
          const spanMatch: TokenSavedMatch = {
            entry: phrase,
            matchType: 'phrase',
            spanStart: i,
            spanEnd: i + len - 1,
          };
          for (let k = 0; k < len; k++) {
            matches[i + k] = spanMatch;
          }
          break;
        }
      }
    }
  }

  // 2. Single-word exact then lemma/inflection matches
  for (let i = 0; i < n; i++) {
    if (matches[i]) continue;
    const norm = norms[i];
    if (!norm) continue;
    const exactHit = index.byExact.get(norm);
    if (exactHit && !exactHit.isPhrase) {
      matches[i] = {
        entry: exactHit,
        matchType: 'exact',
        spanStart: i,
        spanEnd: i,
      };
      continue;
    }
    const stem = stems[i];
    if (stem && stem.length >= 3) {
      const lemmaHit = index.byLemma.get(stem);
      if (lemmaHit) {
        matches[i] = {
          entry: lemmaHit,
          matchType: 'lemma',
          spanStart: i,
          spanEnd: i,
        };
      }
    }
  }

  return matches;
}

// =============================================================================
// Quota-Saving One-Shot Whole-Video AI Subtitle Translation (Zero-Drift Anchor Protocol)
// =============================================================================

export const ONE_SHOT_MAX_CHARS = 12000;
export const ONE_SHOT_MAX_LINES = 140;

export interface IndexedSubtitleLine {
  index: number;
  text: string;
}

export interface DeduplicatedSubtitlePlan {
  uniqueLines: IndexedSubtitleLine[];
  /** Maps each original cue index to the representative index in uniqueLines (or -1 if empty). */
  originToUniqueIdx: number[];
  duplicateCount: number;
}

export interface AnchoredParseResult {
  translations: Record<number, string>;
  verifiedCount: number;
  realignedCount: number;
  rejectedIds: number[];
}

export interface SubtitleRepairItem {
  index: number;
  text: string;
  anchor: string;
  prevText: string;
  nextText: string;
  reason: 'missing' | 'bloated';
}

const PERSIAN_ARABIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩';

function normalizeIndexDigits(rawDigits: string): string {
  return rawDigits.replace(/[۰-۹٠-٩]/g, (ch) => {
    const pos = PERSIAN_ARABIC_DIGITS.indexOf(ch);
    return pos === -1 ? ch : String(pos % 10);
  });
}

export function sanitizeSubtitleLineForBatch(raw: string): string {
  return String(raw || '')
    .replace(/\r?\n+/g, ' ')
    .replace(/\|\|/g, '|')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAnchorTokens(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u00C0-\u024F\u0600-\u06FF']+/gi, ' ')
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

/**
 * Generates a compact, unmistakable start..end word anchor for a subtitle cue.
 * Forces the LLM to attend to the exact boundaries of each fragment before translating it,
 * and allows our parser to verify alignment & snap drifted lines back to their true ID.
 */
export function buildCueAnchor(text: string): string {
  const tokens = extractAnchorTokens(text);
  if (tokens.length === 0) return 'tag';
  if (tokens.length === 1) return tokens[0].slice(0, 14);
  const first = tokens[0].slice(0, 10);
  const last = tokens[tokens.length - 1].slice(0, 10);
  return `${first}..${last}`;
}

export function computeAnchorMatchScore(returnedAnchor: string, sourceText: string): number {
  const retClean = String(returnedAnchor || '').trim().toLowerCase();
  if (!retClean) return 0;

  const expected = buildCueAnchor(sourceText);
  const normRet = retClean.replace(/\s*\.{2,}\s*|\s*…\s*|\s+-\s+|\s+/g, '..');
  if (normRet === expected) return 1.0;

  const srcTokens = extractAnchorTokens(sourceText);
  if (srcTokens.length === 0) return 0;

  const retTokens = extractAnchorTokens(retClean);
  if (retTokens.length === 0) return 0;

  const srcFirst = srcTokens[0].slice(0, 10);
  const srcLast = srcTokens[srcTokens.length - 1].slice(0, 10);

  if (srcTokens.length === 1) {
    const r0 = retTokens[0].slice(0, 14);
    if (r0 === srcTokens[0].slice(0, 14)) return 1.0;
    if (srcTokens[0].startsWith(r0) || r0.startsWith(srcTokens[0])) return 0.85;
    return 0;
  }

  const retFirst = retTokens[0].slice(0, 10);
  const retLast = retTokens[retTokens.length - 1].slice(0, 10);
  const firstMatch = retFirst === srcFirst || (retFirst.length >= 3 && srcFirst.startsWith(retFirst));
  const lastMatch = retLast === srcLast || (retLast.length >= 3 && srcLast.startsWith(retLast));

  if (firstMatch && lastMatch) return 0.95;
  if (retTokens.length >= 2 && srcTokens.includes(retTokens[0]) && srcTokens.includes(retTokens[retTokens.length - 1])) {
    return 0.8;
  }
  if (firstMatch || lastMatch) return 0.45;
  return 0;
}

export function isSuspiciouslyBloatedTranslation(
  sourceText: string,
  translationFa: string
): boolean {
  const src = sanitizeSubtitleLineForBatch(sourceText);
  const fa = String(translationFa || '').trim();
  if (!src || !fa) return false;

  const enTokens = extractAnchorTokens(src);
  const enWords = Math.max(1, enTokens.length);
  const enLen = src.length;

  const faWords = fa.split(/\s+/).filter(Boolean).length;
  const faLen = fa.length;

  // Classic YouTube short-fragment bleed: English cue is 1–4 words ("And so")
  // and Persian swallowed the next 1–2 lines (8+ words / 60+ chars).
  if (enWords <= 4 && enLen <= 28) {
    if (faWords >= Math.max(8, enWords * 3 + 1)) return true;
    if (faLen >= Math.max(60, enLen * 4.2)) return true;
  } else if (enWords <= 8) {
    if (faWords >= enWords * 2.7 + 4 && faLen >= enLen * 3.2 + 25) return true;
  } else {
    if (faWords >= enWords * 2.5 + 6 && faLen >= enLen * 3.0 + 40) return true;
  }

  return false;
}

export function deduplicateSubtitleLines(lines: string[]): DeduplicatedSubtitlePlan {
  const uniqueLines: IndexedSubtitleLine[] = [];
  const seen = new Map<string, number>();
  const originToUniqueIdx: number[] = [];
  let duplicateCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const cleaned = sanitizeSubtitleLineForBatch(lines[i]);
    if (!cleaned) {
      originToUniqueIdx.push(-1);
      continue;
    }
    const dedupKey = cleaned.toLowerCase();
    if (seen.has(dedupKey)) {
      originToUniqueIdx.push(seen.get(dedupKey)!);
      duplicateCount += 1;
    } else {
      const uid = uniqueLines.length;
      seen.set(dedupKey, uid);
      uniqueLines.push({ index: uid, text: cleaned });
      originToUniqueIdx.push(uid);
    }
  }

  return { uniqueLines, originToUniqueIdx, duplicateCount };
}

export function planSubtitleTranslationBatches(
  indexedLines: IndexedSubtitleLine[],
  maxChars = ONE_SHOT_MAX_CHARS,
  maxLines = ONE_SHOT_MAX_LINES
): IndexedSubtitleLine[][] {
  if (!indexedLines.length) return [];
  const batches: IndexedSubtitleLine[][] = [];
  let current: IndexedSubtitleLine[] = [];
  let currentChars = 0;

  for (const item of indexedLines) {
    const anchor = buildCueAnchor(item.text);
    const lineCost = String(item.index).length + 2 + anchor.length + 2 + item.text.length + 1;
    const exceedsLines = current.length >= maxLines;
    const exceedsChars = current.length > 0 && currentChars + lineCost > maxChars;
    if (exceedsLines || exceedsChars) {
      batches.push(current);
      current = [];
      currentChars = 0;
    }
    current.push(item);
    currentChars += lineCost;
  }

  if (current.length > 0) {
    batches.push(current);
  }
  return batches;
}

export function buildOneShotBatchPrompt(
  batch: IndexedSubtitleLine[],
  sourceLang = 'en',
  targetLang = 'fa'
): string {
  const payload = batch
    .map((item) => `${item.index}||${buildCueAnchor(item.text)}||${item.text}`)
    .join('\n');
  const langLabel =
    targetLang === 'fa'
      ? 'natural, fluent, spoken Persian (فارسی روان و محاوره‌ای)'
      : targetLang;

  return `Translate ALL ${batch.length} TIME-SYNCED subtitle fragments below from ${sourceLang} into ${langLabel}.

STRICT ZERO-DRIFT ALIGNMENT RULES (CRITICAL — READ CAREFULLY):
1. Each line is displayed on screen for ONLY 1–3 seconds alongside the speaker's voice.
2. NEVER borrow, pull, or move ANY words from the NEXT line into the CURRENT line! NEVER merge two lines together!
3. Even if a line is an incomplete fragment (and Persian normally puts verbs at the end), translate ONLY the exact words printed ON THAT SPECIFIC LINE. Keeping exact timing with the speaker is 100x more important than joining fragments into one sentence.
4. Keep every Persian line concise and proportional to its English line's length.
5. Output STRICTLY 3 pipe-separated columns preserving BOTH the exact numeric ID and exact anchor word-pair verbatim:
   ID||ANCHOR||Persian_translation
6. Output EXACTLY ${batch.length} lines — no missing IDs, no extra lines, no markdown, no quotes, no commentary.

EXAMPLE (notice how short fragments stay strictly separate without pulling ahead):
Input:
0||so..actually||So when you actually
1||look..way||look at the way
2||it..works||it works.
Output:
0||so..actually||خب وقتی واقعاً
1||look..way||به این روش نگاه
2||it..works||که کار می‌کنه.

LINES:
${payload}`;
}

export function parseAnchoredOneShotResponse(
  rawText: string,
  batch: IndexedSubtitleLine[]
): AnchoredParseResult {
  const translations: Record<number, string> = {};
  const rejectedIds: number[] = [];
  let verifiedCount = 0;
  let realignedCount = 0;

  if (!batch.length) {
    return { translations, verifiedCount, realignedCount, rejectedIds };
  }

  let text = String(rawText || '').trim();
  if (!text) {
    return { translations, verifiedCount, realignedCount, rejectedIds };
  }

  const fenceMatch = text.match(/```(?:text|txt|json|markdown)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  const byId = new Map<number, IndexedSubtitleLine>();
  const posById = new Map<number, number>();
  for (let i = 0; i < batch.length; i++) {
    byId.set(batch[i].index, batch[i]);
    posById.set(batch[i].index, i);
  }

  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const twoColumnCandidates: Array<{ idx: number; val: string }> = [];
  let threeColumnHits = 0;

  for (const line of rawLines) {
    // Primary 3-column anchored format: ID||anchor||translation
    const m3 = line.match(/^\[?([0-9۰-۹٠-٩]+)\]?\s*\|\|\s*([^|]*?)\s*\|\|\s*(.+)$/);
    if (m3) {
      threeColumnHits += 1;
      const declaredId = Number(normalizeIndexDigits(m3[1]));
      const anchor = m3[2].trim();
      const val = m3[3].replace(/^["'«]|["'»]$/g, '').trim();
      if (!val || !Number.isInteger(declaredId)) continue;

      const declaredItem = byId.get(declaredId);
      const declaredPos = posById.get(declaredId);
      if (declaredItem) {
        const directScore = computeAnchorMatchScore(anchor, declaredItem.text);
        if (directScore >= 0.7) {
          translations[declaredId] = val;
          verifiedCount += 1;
          continue;
        }

        // Anchor mismatch! Search nearby cues (±6) to snap drifted translation back to its TRUE line
        let bestNeighbor: IndexedSubtitleLine | null = null;
        let bestScore = 0;
        const deltas = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6];
        for (const d of deltas) {
          const nPos = (declaredPos ?? 0) + d;
          if (nPos < 0 || nPos >= batch.length) continue;
          const candidate = batch[nPos];
          const s = computeAnchorMatchScore(anchor, candidate.text);
          if (s >= 0.8 && s > bestScore) {
            bestScore = s;
            bestNeighbor = candidate;
            if (s === 1.0) break;
          }
        }

        if (bestNeighbor && !(bestNeighbor.index in translations)) {
          translations[bestNeighbor.index] = val;
          realignedCount += 1;
          verifiedCount += 1;
          continue;
        }

        // Weak single-word partial match: accept only if length isn't bloated
        if (directScore >= 0.4 && !isSuspiciouslyBloatedTranslation(declaredItem.text, val)) {
          translations[declaredId] = val;
          continue;
        }

        rejectedIds.push(declaredId);
        continue;
      }

      // Declared ID out of batch bounds — still try matching anchor to any batch cue
      let matchedItem: IndexedSubtitleLine | null = null;
      for (const candidate of batch) {
        if (computeAnchorMatchScore(anchor, candidate.text) >= 0.9 && !(candidate.index in translations)) {
          matchedItem = candidate;
          break;
        }
      }
      if (matchedItem) {
        translations[matchedItem.index] = val;
        realignedCount += 1;
        verifiedCount += 1;
      }
      continue;
    }

    // Secondary 2-column format fallback (when model drops the anchor column)
    const m2 = line.match(/^\[?([0-9۰-۹٠-٩]+)\]?\s*(?:\|\||\||::|:|\)|\.)\s*(.+)$/);
    if (m2) {
      const idx = Number(normalizeIndexDigits(m2[1]));
      const val = m2[2].replace(/^\|\s*/, '').replace(/^["'«]|["'»]$/g, '').trim();
      if (Number.isInteger(idx) && byId.has(idx) && val) {
        twoColumnCandidates.push({ idx, val });
      }
    }
  }

  // Only apply 2-column rows if the model didn't use 3-column anchors for the majority of the response
  if (threeColumnHits === 0 && twoColumnCandidates.length > 0) {
    for (const c of twoColumnCandidates) {
      if (!(c.idx in translations)) {
        translations[c.idx] = c.val;
      }
    }
  }

  // Last-resort JSON fallback ONLY if pipe parsing got nothing at all AND array length matches strictly
  if (Object.keys(translations).length === 0) {
    const jsonArr = parseAiJsonArray<string>(rawText);
    if (Array.isArray(jsonArr) && jsonArr.length === batch.length) {
      for (let i = 0; i < batch.length; i++) {
        const val = String(jsonArr[i] || '').trim();
        if (val) translations[batch[i].index] = val;
      }
    }
  }

  return { translations, verifiedCount, realignedCount, rejectedIds };
}

export function findLinesNeedingRepair(
  allOriginLines: string[],
  originToUniqueIdx: number[],
  uniqueLines: IndexedSubtitleLine[],
  uniqueTranslations: Record<number, string>
): SubtitleRepairItem[] {
  const uniqueById = new Map<number, IndexedSubtitleLine>();
  for (const u of uniqueLines) uniqueById.set(u.index, u);

  // Map each unique id to its first occurrence position in the original video so PREV/NEXT context is accurate
  const firstOriginPos = new Map<number, number>();
  for (let i = 0; i < originToUniqueIdx.length; i++) {
    const uid = originToUniqueIdx[i];
    if (uid >= 0 && !firstOriginPos.has(uid)) {
      firstOriginPos.set(uid, i);
    }
  }

  const flagged: SubtitleRepairItem[] = [];
  for (const u of uniqueLines) {
    const fa = uniqueTranslations[u.index] || '';
    const originIdx = firstOriginPos.get(u.index) ?? -1;
    const prevText = originIdx > 0 ? sanitizeSubtitleLineForBatch(allOriginLines[originIdx - 1]) : '';
    const nextText =
      originIdx >= 0 && originIdx + 1 < allOriginLines.length
        ? sanitizeSubtitleLineForBatch(allOriginLines[originIdx + 1])
        : '';

    if (!fa) {
      flagged.push({
        index: u.index,
        text: u.text,
        anchor: buildCueAnchor(u.text),
        prevText,
        nextText,
        reason: 'missing',
      });
    } else if (isSuspiciouslyBloatedTranslation(u.text, fa)) {
      flagged.push({
        index: u.index,
        text: u.text,
        anchor: buildCueAnchor(u.text),
        prevText,
        nextText,
        reason: 'bloated',
      });
    }
  }

  return flagged;
}

export function buildRepairBatchPrompt(
  items: SubtitleRepairItem[],
  sourceLang = 'en',
  targetLang = 'fa'
): string {
  const blocks = items
    .map((item) => {
      const ctxParts: string[] = [];
      if (item.prevText) ctxParts.push(`(context prev, DO NOT translate: "${item.prevText}")`);
      if (item.nextText) ctxParts.push(`(context next, DO NOT translate: "${item.nextText}")`);
      return `${item.index}||${item.anchor}||${item.text}${ctxParts.length ? `   ${ctxParts.join(' ')}` : ''}`;
    })
    .join('\n');

  const langLabel =
    targetLang === 'fa' ? 'natural, concise, spoken Persian (فارسی روان و کوتاه)' : targetLang;

  return `Fix these ${items.length} subtitle lines by translating ONLY each line's own English words from ${sourceLang} into ${langLabel}.
CRITICAL:
- NEVER include words from "(context prev)" or "(context next)". Those are ONLY for understanding tone/meaning.
- Keep each translation strictly proportional and short so it matches the speaker's exact timing.
- Output EXACTLY ${items.length} lines strictly in this format:
  ID||ANCHOR||Persian_translation

ITEMS:
${blocks}`;
}

export function parseOneShotBatchResponse(
  rawText: string,
  expectedIndices: number[]
): Record<number, string> {
  const out: Record<number, string> = {};
  if (!expectedIndices.length) return out;
  const expectedSet = new Set(expectedIndices);

  let text = String(rawText || '').trim();
  if (!text) return out;

  const fenceMatch = text.match(/```(?:text|txt|json|markdown)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    text = fenceMatch[1].trim();
  }

  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of rawLines) {
    // Support 3-column anchored lines (ID||anchor||translation)
    const m3 = line.match(/^\[?([0-9۰-۹٠-٩]+)\]?\s*\|\|\s*[^|]*?\s*\|\|\s*(.+)$/);
    if (m3) {
      const idx = Number(normalizeIndexDigits(m3[1]));
      const value = m3[2].replace(/^["'«]|["'»]$/g, '').trim();
      if (Number.isInteger(idx) && expectedSet.has(idx) && value) {
        out[idx] = value;
      }
      continue;
    }
    const match = line.match(
      /^\[?([0-9۰-۹٠-٩]+)\]?\s*(?:\|\||\||::|:|\)|\.)\s*(.+)$/
    );
    if (!match) continue;
    const idx = Number(normalizeIndexDigits(match[1]));
    const value = match[2]
      .replace(/^\|\s*/, '')
      .replace(/^["'«]|["'»]$/g, '')
      .trim();
    if (Number.isInteger(idx) && expectedSet.has(idx) && value) {
      out[idx] = value;
    }
  }

  if (Object.keys(out).length >= Math.max(1, Math.floor(expectedIndices.length * 0.5))) {
    return out;
  }

  const jsonArr = parseAiJsonArray<string>(rawText);
  if (Array.isArray(jsonArr) && jsonArr.length > 0) {
    for (let i = 0; i < expectedIndices.length; i++) {
      const val = String(jsonArr[i] || '').trim();
      if (val && !(expectedIndices[i] in out)) {
        out[expectedIndices[i]] = val;
      }
    }
    if (Object.keys(out).length > 0) return out;
  }

  // Only allow unverified line-count fallback for tiny batches (<= 3 lines) to prevent cascading drift
  if (expectedIndices.length <= 3) {
    const cleanNonEmpty = rawLines.filter((l) => !/^(?:LINES|OUTPUT|TRANSLATIONS?):?$/i.test(l));
    if (cleanNonEmpty.length === expectedIndices.length) {
      for (let i = 0; i < expectedIndices.length; i++) {
        const stripped = cleanNonEmpty[i].replace(/^\[?\d+\]?\s*(?:\|\||\||:)\s*/, '').trim();
        if (stripped) {
          out[expectedIndices[i]] = stripped;
        }
      }
    }
  }

  return out;
}

// =============================================================================
// Pro AI Flashcard Designer (Prompt Builder + Resilient Parser + Formatter)
// =============================================================================

export interface AiFlashcardExample {
  en: string;
  fa: string;
  contextTag?: string;
}

export interface AiFlashcardPosEntry {
  pos: string;
  terms: string[];
}

export interface AiFlashcardCollocationItem {
  phrase: string;
  meaningFa: string;
}

export interface AiFlashcardDraft {
  word: string;
  lemma: string;
  isPhrase: boolean;
  phonetic: string;
  cefr: string;
  registerFa: string;
  primaryMeaningFa: string;
  contextualNuanceFa: string;
  englishDefinition: string;
  posEntries: AiFlashcardPosEntry[];
  contextSentenceEn: string;
  contextSentenceFa: string;
  examples: AiFlashcardExample[];
  collocations: AiFlashcardCollocationItem[];
  synonyms: string[];
  antonyms: string[];
  wordFamily: string[];
  commonMistakeFa: string;
  mnemonicFa: string;
  aiBadge: string;
  generatedAt: number;
}

export interface AiFlashcardDesignInput {
  word: string;
  contextSentenceEn?: string;
  contextSentenceFa?: string;
  videoTitle?: string;
  currentMeaningFa?: string;
  fallbackPhonetic?: string;
  fallbackCefr?: string;
}

export function buildAiFlashcardPrompt(input: AiFlashcardDesignInput): string {
  const word = String(input.word || '').trim();
  const ctxEn = String(input.contextSentenceEn || '').trim();
  const ctxFa = String(input.contextSentenceFa || '').trim();
  const videoTitle = String(input.videoTitle || '').trim();

  return `You are a world-class English-to-Persian lexicographer and flashcard designer for advanced language learners.
Design ONE ultra-clear, deeply accurate, beautifully organized study flashcard for the English word or phrase: "${word}"

Context from the video the learner is watching:
${videoTitle ? `- Video title: "${videoTitle}"\n` : ''}- Subtitle sentence (EN): "${ctxEn || word}"
${ctxFa ? `- Rough subtitle translation (may be imperfect, fix it if wrong!): "${ctxFa}"\n` : ''}
CRITICAL ACCURACY RULES:
- Prioritize the TRUE contextual meaning in that exact sentence (never blindly copy a dumb word-for-word translation).
- Write all Persian meanings and explanations in natural, fluent, modern Persian (فارسی روان و دقیق، نه تحت‌اللفظی و ماشینی).
- Include ALL important distinct meanings of this word/phrase grouped by part of speech (noun, verb, adjective, idiom, etc.).
- Give 2–3 natural, everyday English example sentences using the target word/phrase with accurate Persian translations.
- Keep every field concise, crisp, and visually scannable on the back of a flashcard.

Return ONLY valid JSON with these exact keys:
{
  "lemma": "base dictionary form in English",
  "phonetic": "IPA transcription like /rɪˈzɪl.jənt/",
  "cefr": "A1 | A2 | B1 | B2 | C1 | C2",
  "registerFa": "لحن و سطح کاربرد (مثلاً: روزمره و محاوره‌ای / نیمه‌رسمی / رسمی / اصطلاح عامیانه)",
  "primaryMeaningFa": "دقیق‌ترین و طبیعی‌ترین معنی فارسی دقیقاً در همین جمله (کوتاه و شفاف، ۱ تا ۴ کلمه)",
  "contextualNuanceFa": "توضیح شفاف در ۱–۲ جمله که چرا در این دیالوگ دقیقاً این معنی را می‌دهد، بار معنایی‌اش چیست و چه تفاوتی با معانی دیگرش دارد",
  "englishDefinition": "One crisp learner-friendly English definition matching the contextual meaning",
  "contextSentenceFa": "ترجمه روان و طبیعی کل جمله زیرنویس انگلیسی به فارسی",
  "posEntries": [
    { "pos": "noun / verb / adj / phrasal verb / idiom", "terms": ["معنی اول", "معنی دوم", "معنی سوم"] }
  ],
  "examples": [
    { "en": "Natural everyday English sentence using the word", "fa": "ترجمه فارسی روان و دقیق", "contextTag": "روزمره / کاری / فیلم" }
  ],
  "collocations": [
    { "phrase": "natural collocation with the word", "meaningFa": "معنی فارسی هم‌نشینی" }
  ],
  "synonyms": ["synonym1", "synonym2", "synonym3"],
  "antonyms": ["antonym1", "antonym2"],
  "wordFamily": ["noun form (n)", "verb form (v)", "adverb form (adv)"],
  "commonMistakeFa": "اشتباه رایج فارسی‌زبانان با این کلمه یا خالی بگذارید اگر ندارد",
  "mnemonicFa": "یک ترفند کوتاه، خلاقانه و به یادماندنی (تصویرسازی ذهنی یا ریشه‌شناسی) برای حفظ دائمی کلمه"
}`;
}

function cleanStringList(raw: unknown, maxItems = 6, maxLen = 80): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const str = String(item || '').trim().slice(0, maxLen);
    if (!str) continue;
    const key = str.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(str);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function parseAiFlashcardResponse(
  rawText: string,
  input: AiFlashcardDesignInput,
  aiBadge = 'AI'
): AiFlashcardDraft | null {
  const parsed = parseAiJsonObject<Record<string, unknown>>(rawText);
  if (!parsed) return null;

  const word = String(input.word || '').trim().toLowerCase();
  if (!word) return null;

  const primaryMeaningFa = String(parsed.primaryMeaningFa || parsed.translationFa || '').trim();
  if (!primaryMeaningFa) return null;

  const validCefr = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const rawCefr = String(parsed.cefr || input.fallbackCefr || 'B2').trim().toUpperCase();
  const cefr = validCefr.includes(rawCefr) ? rawCefr : String(input.fallbackCefr || 'B2');

  const rawPos = Array.isArray(parsed.posEntries) ? parsed.posEntries : [];
  const posEntries: AiFlashcardPosEntry[] = [];
  for (const entry of rawPos) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as { pos?: unknown; terms?: unknown };
    const pos = String(e.pos || 'word').trim().slice(0, 40);
    const terms = cleanStringList(e.terms, 6, 80);
    if (terms.length > 0) {
      posEntries.push({ pos, terms });
    }
    if (posEntries.length >= 5) break;
  }
  if (posEntries.length === 0) {
    posEntries.push({
      pos: /\s+/.test(word) ? 'phrase / idiom' : 'word',
      terms: [primaryMeaningFa],
    });
  }

  const rawExamples = Array.isArray(parsed.examples) ? parsed.examples : [];
  const examples: AiFlashcardExample[] = [];
  for (const ex of rawExamples) {
    if (!ex || typeof ex !== 'object') continue;
    const item = ex as { en?: unknown; fa?: unknown; contextTag?: unknown };
    const en = String(item.en || '').trim().slice(0, 260);
    const fa = String(item.fa || '').trim().slice(0, 320);
    const contextTag = String(item.contextTag || '').trim().slice(0, 30);
    if (en) {
      examples.push({ en, fa, ...(contextTag ? { contextTag } : {}) });
    }
    if (examples.length >= 4) break;
  }

  const rawCollocations = Array.isArray(parsed.collocations) ? parsed.collocations : [];
  const collocations: AiFlashcardCollocationItem[] = [];
  for (const c of rawCollocations) {
    if (typeof c === 'string') {
      const s = c.trim().slice(0, 80);
      if (s) collocations.push({ phrase: s, meaningFa: '' });
    } else if (c && typeof c === 'object') {
      const item = c as { phrase?: unknown; meaningFa?: unknown };
      const phrase = String(item.phrase || '').trim().slice(0, 80);
      const meaningFa = String(item.meaningFa || '').trim().slice(0, 120);
      if (phrase) collocations.push({ phrase, meaningFa });
    }
    if (collocations.length >= 5) break;
  }

  const lemma = String(parsed.lemma || word).trim().toLowerCase() || word;
  const phoneticRaw = String(parsed.phonetic || input.fallbackPhonetic || '').trim();
  const phonetic = phoneticRaw || `/${word}/`;

  return {
    word,
    lemma,
    isPhrase: /\s+/.test(word),
    phonetic,
    cefr,
    registerFa: String(parsed.registerFa || '').trim().slice(0, 80),
    primaryMeaningFa: primaryMeaningFa.slice(0, 200),
    contextualNuanceFa: String(parsed.contextualNuanceFa || '').trim().slice(0, 600),
    englishDefinition: String(parsed.englishDefinition || '').trim().slice(0, 300),
    posEntries,
    contextSentenceEn: String(input.contextSentenceEn || '').trim().slice(0, 320),
    contextSentenceFa: String(parsed.contextSentenceFa || input.contextSentenceFa || '').trim().slice(0, 360),
    examples,
    collocations,
    synonyms: cleanStringList(parsed.synonyms, 5, 48),
    antonyms: cleanStringList(parsed.antonyms, 4, 48),
    wordFamily: cleanStringList(parsed.wordFamily, 5, 60),
    commonMistakeFa: String(parsed.commonMistakeFa || '').trim().slice(0, 320),
    mnemonicFa: String(parsed.mnemonicFa || '').trim().slice(0, 360),
    aiBadge,
    generatedAt: Date.now(),
  };
}

export function formatAiCardExplanationFa(draft: AiFlashcardDraft): string {
  const parts: string[] = [];
  if (draft.contextualNuanceFa) parts.push(draft.contextualNuanceFa);
  if (draft.mnemonicFa) parts.push(`ترفند حفظ: ${draft.mnemonicFa}`);
  if (draft.commonMistakeFa) parts.push(`نکته مهم: ${draft.commonMistakeFa}`);
  if (draft.collocations.length > 0) {
    const colStr = draft.collocations
      .slice(0, 3)
      .map((c) => (c.meaningFa ? `${c.phrase} (${c.meaningFa})` : c.phrase))
      .join('، ');
    parts.push(`هم‌نشینی‌ها: ${colStr}`);
  }
  return parts.join('\n').slice(0, 1900);
}

export function aiFlashcardDraftToLeitnerCardPatch(
  draft: AiFlashcardDraft,
  overrides?: {
    translationFa?: string;
    customNotesFa?: string;
    videoId?: string;
    videoTitle?: string;
    videoTimestampSec?: number;
  }
) {
  const finalTranslation = String(overrides?.translationFa ?? draft.primaryMeaningFa).trim() || draft.primaryMeaningFa;
  const miniMeaningsFa = Array.from(
    new Set([finalTranslation, ...draft.posEntries.flatMap((p) => p.terms)])
  ).slice(0, 6);

  const tatoebaExamples: Array<{ en: string; fa: string; source: 'Tatoeba' | 'Corpus' }> = [];
  for (const ex of draft.examples) {
    tatoebaExamples.push({ en: ex.en, fa: ex.fa, source: 'Corpus' });
  }

  return {
    word: draft.word,
    lemma: draft.lemma || draft.word,
    isPhrase: draft.isPhrase,
    phonetic: draft.phonetic,
    cefr: draft.cefr,
    translationFa: finalTranslation,
    miniMeaningsFa,
    englishDefinition: draft.englishDefinition,
    posEntries: draft.posEntries,
    tatoebaExamples,
    contextSentenceEn: draft.contextSentenceEn,
    contextSentenceFa: draft.contextSentenceFa,
    aiExplanationFa: formatAiCardExplanationFa(draft),
    customNotesFa: overrides?.customNotesFa !== undefined ? overrides.customNotesFa.trim() : undefined,
    aiCard: {
      contextualNuanceFa: draft.contextualNuanceFa,
      registerFa: draft.registerFa,
      collocations: draft.collocations,
      synonyms: draft.synonyms,
      antonyms: draft.antonyms,
      wordFamily: draft.wordFamily,
      commonMistakeFa: draft.commonMistakeFa,
      mnemonicFa: draft.mnemonicFa,
      aiBadge: draft.aiBadge,
      generatedAt: draft.generatedAt,
    },
    ...(overrides?.videoId ? { videoId: overrides.videoId } : {}),
    ...(overrides?.videoTitle ? { videoTitle: overrides.videoTitle } : {}),
    ...(overrides?.videoTimestampSec !== undefined ? { videoTimestampSec: overrides.videoTimestampSec } : {}),
  };
}

export interface StoredVideoSubtitleTranslation {
  videoId?: string;
  hash: string;
  lines?: string[];
  translations: string[];
  badge: string;
  savedAt: number;
}

export function normalizeSubtitleMatchKey(line: string): string {
  return String(line || '')
    .toLowerCase()
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hashSubtitleLines(lines: string[]): string {
  const joined = lines.map((l) => normalizeSubtitleMatchKey(l)).join('\n');
  let h = 2166136261;
  for (let i = 0; i < joined.length; i++) {
    h ^= joined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${lines.length}:${(h >>> 0).toString(36)}`;
}

export interface MatchedSubtitleCacheResult {
  translations: string[];
  matchedCount: number;
  totalLines: number;
  matchMode: 'exact' | 'line_map';
  badge: string;
  savedAt: number;
}

/**
 * Matches a saved whole-video AI translation entry against the currently loaded English cues.
 * First attempts an exact normalized hash match; if YouTube/import slightly changed cue boundaries,
 * falls back to matching each cue by its normalized English text so paid translations are never lost.
 */
export function matchCachedSubtitleTranslations(
  entry: StoredVideoSubtitleTranslation | null | undefined,
  englishLines: string[]
): MatchedSubtitleCacheResult | null {
  if (!entry || !Array.isArray(entry.translations) || !englishLines.length) return null;
  const cleanLines = englishLines.map((l) => normalizeSubtitleMatchKey(l));
  const nonEmptyTotal = cleanLines.filter(Boolean).length;
  if (nonEmptyTotal === 0) return null;

  const expectedHash = hashSubtitleLines(englishLines);
  if (entry.hash === expectedHash && entry.translations.length === englishLines.length) {
    const filled = entry.translations.filter((t) => typeof t === 'string' && t.trim().length > 0).length;
    if (filled > 0) {
      return {
        translations: entry.translations,
        matchedCount: filled,
        totalLines: englishLines.length,
        matchMode: 'exact',
        badge: entry.badge || 'AI Cache',
        savedAt: entry.savedAt || Date.now(),
      };
    }
  }

  // Fallback: match individual lines by normalized text when original source lines are stored
  if (Array.isArray(entry.lines) && entry.lines.length === entry.translations.length) {
    const lookup = new Map<string, string>();
    for (let i = 0; i < entry.lines.length; i++) {
      const k = normalizeSubtitleMatchKey(entry.lines[i]);
      const fa = String(entry.translations[i] || '').trim();
      if (k && fa && !lookup.has(k)) {
        lookup.set(k, fa);
      }
    }
    if (lookup.size > 0) {
      let matched = 0;
      const mapped = cleanLines.map((k) => {
        const hit = k ? lookup.get(k) || '' : '';
        if (hit) matched += 1;
        return hit;
      });
      // Accept if at least 1 line matches and either >= 60% of lines or >= 3 lines recovered
      if (matched > 0 && (matched / nonEmptyTotal >= 0.6 || matched >= 3)) {
        return {
          translations: mapped,
          matchedCount: matched,
          totalLines: englishLines.length,
          matchMode: 'line_map',
          badge: entry.badge || 'AI Cache',
          savedAt: entry.savedAt || Date.now(),
        };
      }
    }
  }

  return null;
}



