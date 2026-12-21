import {
  getWordDifficultyMeta,
  lookupComprehensiveLocalDictionary,
  detectCollocationAtWord,
} from '../utils/linguatubeLogic';
import {
  AiProviderConfig,
  callAiChatCompletion,
  formatAiModelBadge,
  hasConfiguredAiKey,
  loadAiProviderConfig,
  parseAiJsonObject,
  saveAiProviderConfig,
  testAiProviderConnection,
} from './aiProviderService';

export const GEMINI_CONFIG_STORAGE_KEY = 'cunt_academy_gemini_config_v1';
export const USER_GEMINI_KEY_SYNC_STORAGE = 'cunt_academy_ext_gemini_key_v1';

export interface GeminiConnectionConfig {
  verified: boolean;
  verifiedAt: number | null;
  model: string;
  provider?: string;
  hasUserKey?: boolean;
  statusMessageFa: string;
}

export interface GeminiContextualAnalysis {
  contextualMeaningFa: string;
  posInSentence: string;
  sentenceTranslationFa: string;
  grammarNuanceFa: string;
  mnemonicFa: string;
  allMeaningsByPos: Array<{ pos: string; meaningsFa: string[] }>;
  examples: Array<{ en: string; fa: string }>;
  modelUsed: string;
  usedLiveAi: boolean;
  aiError?: string;
}

export interface GeminiCoachAnalysis {
  mnemonicFa: string;
  usageTipFa: string;
  miniExampleEn: string;
  miniExampleFa: string;
  modelUsed: string;
  usedLiveAi: boolean;
  aiError?: string;
}

function toLegacyConfig(cfg: AiProviderConfig): GeminiConnectionConfig {
  return {
    verified: cfg.verified,
    verifiedAt: cfg.verifiedAt,
    model: hasConfiguredAiKey(cfg) ? formatAiModelBadge(cfg) : 'کلید ثبت نشده',
    provider: cfg.provider,
    hasUserKey: hasConfiguredAiKey(cfg),
    statusMessageFa: cfg.statusMessageFa,
  };
}

export function loadGeminiConfig(): GeminiConnectionConfig {
  return toLegacyConfig(loadAiProviderConfig());
}

export function saveGeminiConfig(config: GeminiConnectionConfig): GeminiConnectionConfig {
  try {
    localStorage.setItem(GEMINI_CONFIG_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(
      new CustomEvent('cunt-academy-gemini-config-updated', { detail: config })
    );
  } catch {
    // ignore
  }
  return config;
}

export async function verifyServerGeminiConnection(): Promise<GeminiConnectionConfig> {
  const cfg = loadAiProviderConfig();
  if (hasConfiguredAiKey(cfg)) {
    const tested = await testAiProviderConnection(cfg);
    return saveGeminiConfig(toLegacyConfig(tested));
  }

  try {
    const res = await fetch('/api/gemini/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (data && data.ok) {
        return saveGeminiConfig({
          verified: true,
          verifiedAt: Date.now(),
          model: data.model || 'Gemini (سرور Preview)',
          hasUserKey: false,
          statusMessageFa:
            '✓ متصل به کلید سرور AI Studio (فقط در محیط Preview کار می‌کند؛ برای Netlify و اکستنشن کلید خودتان را وارد کنید).',
        });
      }
    }
  } catch {
    // Static host (Netlify) has no backend server
  }

  return saveGeminiConfig({
    verified: false,
    verifiedAt: null,
    model: 'کلید ثبت نشده',
    hasUserKey: false,
    statusMessageFa:
      'هیچ کلید API ثبت نشده است. برای فعال‌سازی هوش مصنوعی روی سایت Netlify و اکستنشن یوتیوب، کلید خود را وارد کنید.',
  });
}

async function fetchLivePersianTranslation(text: string): Promise<string> {
  const clean = String(text || '').trim();
  if (!clean) return '';
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fa&dt=t&dj=1&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.sentences)) {
        return data.sentences.map((s: { trans?: string }) => s.trans || '').join('').trim();
      }
    }
  } catch {
    // ignore
  }
  return '';
}

async function fetchLiveGtxDictionary(
  wordOrPhrase: string
): Promise<{ primaryFa: string; posList: Array<{ pos: string; meaningsFa: string[] }> }> {
  const clean = String(wordOrPhrase || '').trim();
  let primaryFa = '';
  const posList: Array<{ pos: string; meaningsFa: string[] }> = [];
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=fa&dt=t&dt=bd&dj=1&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.sentences)) {
        primaryFa = data.sentences.map((s: { trans?: string }) => s.trans || '').join('').trim();
      }
      if (Array.isArray(data.dict)) {
        for (const entry of data.dict) {
          if (entry && Array.isArray(entry.terms) && entry.terms.length > 0) {
            posList.push({
              pos: entry.pos || 'word',
              meaningsFa: entry.terms.slice(0, 6),
            });
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return { primaryFa, posList };
}

/**
 * Contextual word/phrase analysis:
 * 1. If the user configured ANY AI provider key (OpenRouter / OpenAI / DeepSeek / Groq / Gemini / Custom),
 *    calls it directly from the browser (works identically on Netlify and localhost!).
 * 2. Otherwise tries `/api/gemini/contextual-explain` only if available.
 * 3. Falls back honestly to local/GTX dictionary with `usedLiveAi: false`.
 */
export async function requestOnDemandGeminiContextualAnalysis(params: {
  wordOrPhrase: string;
  sentenceEn: string;
  sentenceFa?: string;
}): Promise<GeminiContextualAnalysis> {
  const cleanTarget = String(params.wordOrPhrase || '').trim();
  const cleanSentenceEn = String(params.sentenceEn || '').trim();
  const cleanSentenceFa = String(params.sentenceFa || '').trim();
  const aiCfg = loadAiProviderConfig();
  let aiError: string | undefined;

  if (hasConfiguredAiKey(aiCfg) && aiCfg.enabledForDictionary) {
    try {
      const prompt = `Analyze the English word or phrase "${cleanTarget}" inside this exact video subtitle sentence:
"${cleanSentenceEn || cleanTarget}"
${cleanSentenceFa ? `Existing rough Persian translation (improve if needed): "${cleanSentenceFa}"` : ''}

Return ONLY valid JSON with these exact keys (all explanations in natural, helpful Persian):
{
  "contextualMeaningFa": "دقیق‌ترین معنی این واژه یا اصطلاح در همین جمله",
  "posInSentence": "نقش دستوری دقیق (noun, verb, adjective, phrasal verb, idiom, ...)",
  "sentenceTranslationFa": "ترجمه روان و محاوره‌ای کل جمله به فارسی",
  "grammarNuanceFa": "توضیح دقیق و کاربردی درباره معنی در بافت، بار معنایی (رسمی/عامیانه) و تفاوت آن با معانی دیگر",
  "mnemonicFa": "یک ترفند تصویرسازی ذهنی یا ریشه‌شناسی کوتاه برای حفظ کردن سریع این کلمه",
  "allMeaningsByPos": [
    { "pos": "noun", "meaningsFa": ["معنی اول", "معنی دوم"] }
  ],
  "examples": [
    { "en": "A natural English example sentence using the word.", "fa": "ترجمه فارسی روان مثال اول." },
    { "en": "A second natural English example sentence.", "fa": "ترجمه فارسی روان مثال دوم." }
  ]
}`;

      const result = await callAiChatCompletion(
        prompt,
        {
          systemPrompt:
            'You are an elite English-to-Persian linguist and contextual dictionary coach. Return strictly valid JSON.',
          expectJson: true,
          temperature: 0.2,
          maxTokens: 1100,
        },
        aiCfg
      );

      const parsed = parseAiJsonObject<{
        contextualMeaningFa?: string;
        posInSentence?: string;
        sentenceTranslationFa?: string;
        grammarNuanceFa?: string;
        mnemonicFa?: string;
        allMeaningsByPos?: Array<{ pos?: string; meaningsFa?: string[] }>;
        examples?: Array<{ en?: string; fa?: string }>;
      }>(result.text);

      if (parsed && parsed.contextualMeaningFa) {
        return {
          contextualMeaningFa: String(parsed.contextualMeaningFa).trim(),
          posInSentence: String(parsed.posInSentence || 'word').trim(),
          sentenceTranslationFa: String(parsed.sentenceTranslationFa || cleanSentenceFa).trim(),
          grammarNuanceFa: String(parsed.grammarNuanceFa || '').trim(),
          mnemonicFa: String(parsed.mnemonicFa || '').trim(),
          allMeaningsByPos: Array.isArray(parsed.allMeaningsByPos)
            ? parsed.allMeaningsByPos
                .filter((g) => g && Array.isArray(g.meaningsFa) && g.meaningsFa.length > 0)
                .map((g) => ({
                  pos: String(g.pos || 'word'),
                  meaningsFa: (g.meaningsFa || []).map(String).slice(0, 6),
                }))
            : [],
          examples: Array.isArray(parsed.examples)
            ? parsed.examples
                .filter((ex) => ex && ex.en)
                .map((ex) => ({ en: String(ex.en || ''), fa: String(ex.fa || '') }))
                .slice(0, 3)
            : [],
          modelUsed: result.badge,
          usedLiveAi: true,
        };
      }

      return {
        contextualMeaningFa: cleanTarget,
        posInSentence: 'word',
        sentenceTranslationFa: cleanSentenceFa,
        grammarNuanceFa: result.text,
        mnemonicFa: '',
        allMeaningsByPos: [],
        examples: [],
        modelUsed: result.badge,
        usedLiveAi: true,
      };
    } catch (err) {
      aiError = err instanceof Error ? err.message : String(err);
    }
  } else if (!hasConfiguredAiKey(aiCfg)) {
    // Only try server-side preview proxy when no user key is saved
    try {
      const res = await fetch('/api/gemini/contextual-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordOrPhrase: cleanTarget,
          sentenceEn: cleanSentenceEn,
          sentenceFa: cleanSentenceFa,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data && data.contextualMeaningFa && !data.fallback) {
          return {
            contextualMeaningFa: data.contextualMeaningFa,
            posInSentence: data.posInSentence || 'word',
            sentenceTranslationFa: data.sentenceTranslationFa || cleanSentenceFa,
            grammarNuanceFa: data.grammarNuanceFa || '',
            mnemonicFa: data.mnemonicFa || '',
            allMeaningsByPos: data.allMeaningsByPos || [],
            examples: data.examples || [],
            modelUsed: 'Gemini (سرور Preview)',
            usedLiveAi: true,
          };
        }
      }
    } catch {
      // ignore static host failure
    }
  }

  // Honest local fallback
  const [liveDict, liveSentFa] = await Promise.all([
    fetchLiveGtxDictionary(cleanTarget),
    cleanSentenceFa ? Promise.resolve(cleanSentenceFa) : fetchLivePersianTranslation(cleanSentenceEn),
  ]);

  const localDict = lookupComprehensiveLocalDictionary(cleanTarget);
  const diffMeta = getWordDifficultyMeta(cleanTarget);
  const wordsArr = cleanSentenceEn ? cleanSentenceEn.split(/\s+/) : [cleanTarget];
  const wordIdx = wordsArr.findIndex(
    (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '') === cleanTarget.toLowerCase()
  );
  const collocation = wordIdx !== -1 ? detectCollocationAtWord(wordsArr, wordIdx) : null;

  const contextualMeaningFa =
    collocation?.meaningFa ||
    liveDict.primaryFa ||
    localDict.translationFa ||
    cleanTarget;

  const allMeaningsByPos =
    liveDict.posList.length > 0
      ? liveDict.posList
      : localDict.posEntries.map((p) => ({ pos: p.pos, meaningsFa: p.terms }));

  const posInSentence =
    (collocation ? 'phrasal verb / collocation' : undefined) ||
    allMeaningsByPos[0]?.pos ||
    (/\s+/.test(cleanTarget) ? 'phrasal verb / idiom' : 'word');

  const grammarNuanceFa = [
    `در این جمله («${cleanSentenceEn}»)، «${cleanTarget}» در نقش ${posInSentence} (سطح ${diffMeta.cefr} · ${diffMeta.freqTag}) به معنی «${contextualMeaningFa}» ثبت شده است.`,
    allMeaningsByPos.length > 0
      ? `سایر معانی رایج: ${allMeaningsByPos
          .flatMap((m) => m.meaningsFa)
          .slice(0, 4)
          .join('، ')}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    contextualMeaningFa,
    posInSentence,
    sentenceTranslationFa: liveSentFa || cleanSentenceFa,
    grammarNuanceFa,
    mnemonicFa: '',
    allMeaningsByPos,
    examples: cleanSentenceEn
      ? [{ en: cleanSentenceEn, fa: liveSentFa || cleanSentenceFa || contextualMeaningFa }]
      : [],
    modelUsed: 'دیکشنری محلی (بدون AI)',
    usedLiveAi: false,
    aiError,
  };
}

export async function requestOnDemandGeminiCoachTip(params: {
  word: string;
  translationFa: string;
  contextSentenceEn?: string;
  contextSentenceFa?: string;
}): Promise<GeminiCoachAnalysis> {
  const cleanWord = String(params.word || '').trim();
  const cleanTrans = String(params.translationFa || '').trim();
  const cleanCtxEn = String(params.contextSentenceEn || '').trim();
  const cleanCtxFa = String(params.contextSentenceFa || '').trim();
  const aiCfg = loadAiProviderConfig();
  let aiError: string | undefined;

  if (hasConfiguredAiKey(aiCfg)) {
    try {
      const prompt = `Create a concise, memorable Persian flashcard coaching tip for the English word/phrase "${cleanWord}" (meaning: "${cleanTrans}").
${cleanCtxEn ? `Context sentence: "${cleanCtxEn}"` : ''}

Return ONLY valid JSON:
{
  "mnemonicFa": "یک ترفند تصویرسازی ذهنی خلاقانه برای به خاطر سپردن",
  "usageTipFa": "یک نکته کاربردی درباره لحن، حروف اضافه یا کاربرد واقعی",
  "miniExampleEn": "One short, natural English example sentence.",
  "miniExampleFa": "ترجمه روان فارسی همان مثال."
}`;
      const result = await callAiChatCompletion(
        prompt,
        {
          systemPrompt: 'You are a concise English-to-Persian memory coach. Return valid JSON only.',
          expectJson: true,
          temperature: 0.4,
          maxTokens: 500,
        },
        aiCfg
      );
      const parsed = parseAiJsonObject<{
        mnemonicFa?: string;
        usageTipFa?: string;
        miniExampleEn?: string;
        miniExampleFa?: string;
      }>(result.text);
      if (parsed && parsed.mnemonicFa) {
        return {
          mnemonicFa: String(parsed.mnemonicFa).trim(),
          usageTipFa: String(parsed.usageTipFa || '').trim(),
          miniExampleEn: String(parsed.miniExampleEn || cleanCtxEn).trim(),
          miniExampleFa: String(parsed.miniExampleFa || cleanCtxFa).trim(),
          modelUsed: result.badge,
          usedLiveAi: true,
        };
      }
    } catch (err) {
      aiError = err instanceof Error ? err.message : String(err);
    }
  } else {
    try {
      const res = await fetch('/api/gemini/ai-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          word: cleanWord,
          translationFa: cleanTrans,
          contextSentenceEn: cleanCtxEn,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data && data.mnemonicFa && !data.fallback) {
          return {
            mnemonicFa: data.mnemonicFa,
            usageTipFa: data.usageTipFa,
            miniExampleEn: data.miniExampleEn,
            miniExampleFa: data.miniExampleFa,
            modelUsed: 'Gemini (سرور Preview)',
            usedLiveAi: true,
          };
        }
      }
    } catch {
      // ignore static host failure
    }
  }

  const liveTrans = cleanTrans || (await fetchLivePersianTranslation(cleanWord));
  const liveCtxFa =
    cleanCtxFa || (cleanCtxEn ? await fetchLivePersianTranslation(cleanCtxEn) : '');

  return {
    mnemonicFa: `عبارت «${cleanWord}» (${liveTrans}) را همراه با جمله «${liveCtxFa || cleanCtxEn || cleanWord}» مرور کنید.`,
    usageTipFa: 'برای دریافت نکته هوش مصنوعی واقعی و تصویرسازی خلاقانه، کلید API سرویس دلخواه خود را در تنظیمات وارد کنید.',
    miniExampleEn: cleanCtxEn || `Use "${cleanWord}" inside a short sentence today.`,
    miniExampleFa: liveCtxFa || `امروز از «${cleanWord}» (${liveTrans}) در یک جمله کوتاه استفاده کنید.`,
    modelUsed: 'راهنمای محلی (بدون AI)',
    usedLiveAi: false,
    aiError,
  };
}

export function getStoredUserGeminiApiKey(): string {
  const cfg = loadAiProviderConfig();
  return cfg.apiKey || '';
}

export function setStoredUserGeminiApiKey(key: string): string {
  const clean = String(key || '').trim();
  const cfg = saveAiProviderConfig({ apiKey: clean });
  return cfg.apiKey;
}

export interface WordQaTurn {
  role: 'user' | 'ai';
  text: string;
  modelUsed?: string;
  usedLiveAi?: boolean;
}

export async function askGeminiWordQuestion(params: {
  wordOrPhrase: string;
  sentenceEn: string;
  sentenceFa?: string;
  question: string;
  history?: WordQaTurn[];
}): Promise<{ answerFa: string; modelUsed: string; usedLiveAi: boolean; aiError?: string }> {
  const cleanWord = String(params.wordOrPhrase || '').trim();
  const cleanSentEn = String(params.sentenceEn || '').trim();
  const cleanSentFa = String(params.sentenceFa || '').trim();
  const cleanQuestion = String(params.question || '').trim();
  const aiCfg = loadAiProviderConfig();
  let aiError: string | undefined;

  if (hasConfiguredAiKey(aiCfg)) {
    try {
      const historyLines = Array.isArray(params.history)
        ? params.history
            .slice(-6)
            .map((h) => `${h.role === 'user' ? 'کاربر' : 'دستیار'}: ${h.text}`)
            .join('\n')
        : '';

      const prompt = `شما یک استاد حرفه‌ای آموزش زبان انگلیسی به فارسی‌زبانان هستید.
کاربر روی کلمه یا عبارت "${cleanWord}" در این زیرنویس ویدیو کلیک کرده است:
جمله انگلیسی: "${cleanSentEn || cleanWord}"
${cleanSentFa ? `ترجمه فارسی جمله: "${cleanSentFa}"` : ''}
${historyLines ? `\nسابقه گفتگو:\n${historyLines}\n` : ''}
سوال جدید کاربر: "${cleanQuestion}"

پاسخی دقیق، روشن، صمیمی و کاربردی به زبان فارسی (با مثال‌های طبیعی انگلیسی در صورت نیاز) بدهید.`;

      const result = await callAiChatCompletion(
        prompt,
        {
          systemPrompt: 'You are a sharp, natural English-to-Persian language tutor. Be direct, practical, and clear.',
          temperature: 0.35,
          maxTokens: 900,
        },
        aiCfg
      );

      return {
        answerFa: result.text,
        modelUsed: result.badge,
        usedLiveAi: true,
      };
    } catch (err) {
      aiError = err instanceof Error ? err.message : String(err);
    }
  } else {
    try {
      const res = await fetch('/api/gemini/word-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordOrPhrase: cleanWord,
          sentenceEn: cleanSentEn,
          sentenceFa: cleanSentFa,
          question: cleanQuestion,
          history: params.history || [],
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = await res.json();
        if (data && data.answerFa && !data.fallback) {
          return {
            answerFa: data.answerFa,
            modelUsed: data.modelUsed || 'Gemini (سرور Preview)',
            usedLiveAi: true,
          };
        }
      }
    } catch {
      // ignore static host failure
    }
  }

  const localDict = lookupComprehensiveLocalDictionary(cleanWord);
  const diffMeta = getWordDifficultyMeta(cleanWord);
  const liveDict = await fetchLiveGtxDictionary(cleanWord);
  const primaryMeaning = liveDict.primaryFa || localDict.translationFa || cleanWord;

  const reasonLine = aiError
    ? `⚠️ خطا در اتصال به هوش مصنوعی: ${aiError}`
    : 'کلید API هوش مصنوعی ثبت نشده است. از دکمه «تنظیمات AI» در بالای صفحه کلید OpenRouter، OpenAI، DeepSeek، Groq یا Gemini خود را وارد کنید تا پاسخ واقعی بگیرید.';

  return {
    answerFa: `${reasonLine}\n\nنتیجه سریع دیکشنری محلی برای «${cleanWord}» (سطح ${diffMeta.cefr}):\n• معنی: ${primaryMeaning}`,
    modelUsed: 'پاسخ محلی (بدون AI)',
    usedLiveAi: false,
    aiError,
  };
}
