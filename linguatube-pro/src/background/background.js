/**
 * LinguaTube Reactor Pro v3.0 — Background Service Worker (`browser.*` API for Firefox & Zen Browser)
 * High-Accuracy 100% Free Multi-Source Dictionary, Tatoeba Parallel Examples, and Contextual Analyzer.
 */
(function () {
  'use strict';

  const ext = (globalThis.LTConstants && globalThis.LTConstants.getExtApi)
    ? globalThis.LTConstants.getExtApi()
    : (typeof browser !== 'undefined' ? browser : null);
  const wordCache = new Map();
  const sentenceCache = new Map();

  async function fetchWithTimeout(url, timeoutMs = 1500, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, Object.assign({}, options || {}, { signal: controller.signal }));
    } finally {
      clearTimeout(timer);
    }
  }

  function getAiPreset(providerId) {
    const presets = (globalThis.LTConstants && globalThis.LTConstants.AI_PROVIDER_PRESETS) || {};
    return presets[providerId] || presets.openrouter || {
      label: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      defaultModel: 'google/gemini-2.5-flash'
    };
  }

  function resolveEffectiveAiConfig(settings, overrideCfg = null) {
    const raw = Object.assign(
      {},
      (settings && settings.aiConfig) || {},
      overrideCfg || {}
    );
    const provider = ['openrouter', 'openai', 'deepseek', 'groq', 'gemini', 'custom'].includes(raw.provider)
      ? raw.provider
      : 'openrouter';
    const preset = getAiPreset(provider);
    let apiKey = String(raw.apiKey || '').trim();
    if (!apiKey && settings && settings.geminiApiKey) {
      apiKey = String(settings.geminiApiKey).trim();
    }
    const baseUrl = String(raw.baseUrl || preset.baseUrl || '').trim().replace(/\/+$/, '');
    const model = String(raw.model || preset.defaultModel || '').trim();
    const compactModel = model.includes('/') ? (model.split('/').pop() || model) : model;
    return {
      provider,
      apiKey,
      baseUrl,
      model,
      providerLabel: preset.label || provider,
      badge: apiKey ? `${preset.label || provider} · ${compactModel}` : 'بدون کلید AI',
      enabledForSubtitles: raw.enabledForSubtitles !== false,
      enabledForDictionary: raw.enabledForDictionary !== false,
      verified: Boolean(raw.verified && apiKey)
    };
  }

  function parseJsonSafeFromAi(rawText, expectArray = false) {
    const text = String(rawText || '').trim();
    if (!text) return null;
    const candidates = [text];
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence && fence[1]) candidates.unshift(fence[1].trim());
    const openChar = expectArray ? '[' : '{';
    const closeChar = expectArray ? ']' : '}';
    const firstIdx = text.indexOf(openChar);
    const lastIdx = text.lastIndexOf(closeChar);
    if (firstIdx !== -1 && lastIdx > firstIdx) {
      candidates.push(text.slice(firstIdx, lastIdx + 1));
    }
    for (const c of candidates) {
      try {
        const parsed = JSON.parse(c);
        if (expectArray && Array.isArray(parsed)) return parsed;
        if (expectArray && parsed && Array.isArray(parsed.translations)) return parsed.translations;
        if (!expectArray && parsed && typeof parsed === 'object') return parsed;
      } catch (_e) {
        // try next
      }
    }
    return null;
  }

  async function translateSentence(text, sourceLang = 'en', targetLang = 'fa', allowAi = true) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    const useAi = allowAi && Boolean(aiCfg.apiKey && aiCfg.enabledForSubtitles);
    const cacheKey = `${useAi ? `ai:${aiCfg.provider}:${aiCfg.model}` : 'gtx'}:${sourceLang}:${targetLang}:${clean}`;
    if (sentenceCache.has(cacheKey)) return sentenceCache.get(cacheKey);

    if (useAi) {
      try {
        const aiPrompt = `Translate this YouTube subtitle line from ${sourceLang} into natural, colloquial spoken Persian (فارسی روان و طبیعی). Return ONLY the Persian translation string with no quotes, labels, or explanation:\n${clean}`;
        const aiRes = await invokeAiFromExtension(aiPrompt, { expectJson: false, maxTokens: 220, timeoutMs: 12000 }, aiCfg);
        if (aiRes.ok && isValidPersianTranslation(aiRes.text, clean)) {
          const out = aiRes.text.replace(/^["'«]|["'»]$/g, '').trim();
          sentenceCache.set(cacheKey, out);
          return out;
        }
      } catch (_e) {
        // fall through to Google GTX
      }
    }

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&dj=1&q=${encodeURIComponent(clean)}`;
      const res = await fetchWithTimeout(url, 2200);
      if (res.ok) {
        const data = await res.json();
        const translated = (data.sentences || []).map((s) => s.trans || '').join('').trim();
        if (translated) {
          sentenceCache.set(cacheKey, translated);
          return translated;
        }
      }
    } catch (_e) {
      // Fallback to MyMemory
    }

    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
      const res = await fetchWithTimeout(mmUrl, 2200);
      if (res.ok) {
        const data = await res.json();
        const translated = data?.responseData?.translatedText || '';
        if (translated) {
          sentenceCache.set(cacheKey, translated);
          return translated;
        }
      }
    } catch (_e) {
      // ignore
    }

    return '';
  }

  async function translateBatchWithAi(list, sourceLang = 'en', targetLang = 'fa') {
    const cleanList = (Array.isArray(list) ? list : []).map((t) => String(t || '').trim());
    if (!cleanList.length) return [];
    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    if (aiCfg.apiKey && aiCfg.enabledForSubtitles && cleanList.length > 1) {
      const prompt = `Translate each subtitle line from ${sourceLang} into natural spoken Persian (فارسی روان و محاوره‌ای). Keep the exact same order and count (${cleanList.length}). Return ONLY valid JSON: {"translations": ["...", ...]}\nInput: ${JSON.stringify(cleanList)}`;
      const aiRes = await invokeAiFromExtension(prompt, { expectJson: true, maxTokens: Math.min(4096, Math.max(400, cleanList.length * 140)), timeoutMs: 25000 }, aiCfg);
      if (aiRes.ok && aiRes.text) {
        const arr = parseJsonSafeFromAi(aiRes.text, true);
        if (Array.isArray(arr) && arr.length === cleanList.length) {
          const out = cleanList.map((src, i) => String(arr[i] || '').trim());
          out.forEach((tr, i) => {
            if (tr && isValidPersianTranslation(tr, cleanList[i])) {
              sentenceCache.set(`ai:${aiCfg.provider}:${aiCfg.model}:${sourceLang}:${targetLang}:${cleanList[i]}`, tr);
            }
          });
          return out;
        }
      }
    }
    return Promise.all(cleanList.map((t) => translateSentence(t, sourceLang, targetLang, false)));
  }

  function isValidPersianTranslation(candidate, sourceEnglish) {
    const text = String(candidate || '').trim();
    if (!text) return false;
    if (text.toLowerCase() === String(sourceEnglish || '').trim().toLowerCase()) return false;
    return /[\u0600-\u06FF]/.test(text);
  }

  async function lookupWordComplete(word, contextSentence = '', sourceLang = 'en', targetLang = 'fa') {
    const rawDisplay = String(word || '').trim();
    const clean = globalThis.LTConstants
      ? globalThis.LTConstants.normalizeWord(word)
      : rawDisplay.toLowerCase();
    if (!clean) return null;

    const cacheKey = `${sourceLang}:${targetLang}:${clean}:${contextSentence.slice(0, 48)}`;
    if (wordCache.has(cacheKey)) return wordCache.get(cacheKey);

    const localHit = globalThis.LTConstants && typeof globalThis.LTConstants.lookupInstantLocalMultiPos === 'function'
      ? globalThis.LTConstants.lookupInstantLocalMultiPos(clean)
      : null;
    const lemma = globalThis.LTConstants && typeof globalThis.LTConstants.lemmatizeWord === 'function'
      ? globalThis.LTConstants.lemmatizeWord(clean)
      : clean;

    // Fast, clean Google Translate dictionary query (without slow dt=md/ex/ss/rw that cause timeouts or drop dict)
    const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&dt=bd&dj=1&q=${encodeURIComponent(clean)}`;
    const gtxLemmaUrl = lemma && lemma !== clean
      ? `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&dt=bd&dj=1&q=${encodeURIComponent(lemma)}`
      : '';
    const dictUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lemma || clean)}`;

    const [gtxRes, gtxLemmaRes, dictRes, contextTrans] = await Promise.all([
      fetchWithTimeout(gtxUrl, 900).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      gtxLemmaUrl ? fetchWithTimeout(gtxLemmaUrl, 900).then((r) => (r.ok ? r.json() : null)).catch(() => null) : Promise.resolve(null),
      fetchWithTimeout(dictUrl, 750).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      contextSentence ? translateSentence(contextSentence, sourceLang, targetLang) : Promise.resolve('')
    ]);

    let primaryTranslation = '';
    let pos = (localHit && localHit.pos) || 'word';
    const posMap = new Map();
    const synonyms = [];
    const examples = [];

    const addPosGroup = (groupPos, terms, entries = []) => {
      const validTerms = (terms || [])
        .map((t) => String(t || '').trim())
        .filter((t) => isValidPersianTranslation(t, clean) && isValidPersianTranslation(t, lemma));
      if (validTerms.length === 0 && (!entries || entries.length === 0)) return;

      const key = String(groupPos || 'word').toLowerCase();
      if (!posMap.has(key)) {
        posMap.set(key, { pos: groupPos || 'word', terms: [], entries: [] });
      }
      const bucket = posMap.get(key);
      for (const t of validTerms) {
        if (!bucket.terms.includes(t)) bucket.terms.push(t);
      }
      for (const e of entries || []) {
        if (e && isValidPersianTranslation(e.word, clean) && !bucket.entries.some((x) => x.word === e.word)) {
          bucket.entries.push(e);
        }
      }
    };

    if (localHit && Array.isArray(localHit.posGroups)) {
      for (const g of localHit.posGroups) {
        addPosGroup(g.pos, g.terms || []);
      }
      if (localHit.translation && isValidPersianTranslation(localHit.translation, clean)) {
        primaryTranslation = localHit.translation;
      }
    }

    const extractGtxDict = (resObj) => {
      if (!resObj) return;
      const trans = (resObj.sentences || []).map((s) => s.trans || '').join('').trim();
      if (isValidPersianTranslation(trans, clean) && !primaryTranslation) {
        primaryTranslation = trans;
      }
      if (Array.isArray(resObj.dict)) {
        for (const group of resObj.dict) {
          const groupPos = group.pos || 'word';
          if (pos === 'word' && groupPos) pos = groupPos;
          const entries = Array.isArray(group.entry)
            ? group.entry.slice(0, 6).map((e) => ({
                word: e.word,
                reverseTranslations: Array.isArray(e.reverse_translation) ? e.reverse_translation.slice(0, 4) : []
              }))
            : [];
          const terms = Array.isArray(group.terms) ? group.terms.slice(0, 8) : [];
          addPosGroup(groupPos, terms, entries);
        }
      }
    };

    extractGtxDict(gtxRes);
    extractGtxDict(gtxLemmaRes);

    // If Google Translate echoed the English word (e.g. rare word or capitalized word), try MyMemory & carrier phrase
    if (!primaryTranslation && posMap.size === 0) {
      try {
        const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
        const mmRes = await fetchWithTimeout(mmUrl, 800);
        if (mmRes.ok) {
          const mmData = await mmRes.json();
          const mmTrans = mmData?.responseData?.translatedText || '';
          if (isValidPersianTranslation(mmTrans, clean)) {
            primaryTranslation = mmTrans.trim();
            addPosGroup(pos !== 'word' ? pos : 'meaning', [primaryTranslation]);
          }
          if (Array.isArray(mmData?.matches)) {
            const matchTerms = [];
            for (const m of mmData.matches.slice(0, 5)) {
              const t = String(m?.translation || '').trim();
              if (isValidPersianTranslation(t, clean) && !matchTerms.includes(t)) {
                matchTerms.push(t);
              }
            }
            if (matchTerms.length > 0) {
              addPosGroup(pos !== 'word' ? pos : 'noun / adj', matchTerms);
            }
          }
        }
      } catch (_e) {
        // ignore
      }
    }

    let phonetic = '';
    let audioUrl = '';
    const definitions = [];

    if (Array.isArray(dictRes) && dictRes[0]) {
      const entry = dictRes[0];
      phonetic = entry.phonetic || (entry.phonetics?.find((p) => p.text)?.text) || '';
      audioUrl = entry.phonetics?.find((p) => p.audio)?.audio || '';
      if (Array.isArray(entry.meanings)) {
        for (const m of entry.meanings) {
          if (pos === 'word' && m.partOfSpeech) pos = m.partOfSpeech;
          if (Array.isArray(m.synonyms)) {
            for (const s of m.synonyms.slice(0, 5)) {
              if (!synonyms.includes(s)) synonyms.push(s);
            }
          }
          if (Array.isArray(m.definitions)) {
            for (const d of m.definitions.slice(0, 2)) {
              if (d.definition) {
                definitions.push({
                  pos: m.partOfSpeech || pos,
                  definition: d.definition,
                  example: d.example || ''
                });
              }
              if (d.example && examples.length < 4 && !examples.includes(d.example)) {
                examples.push(d.example);
              }
            }
          }
        }
      }
    }

    const posGroups = Array.from(posMap.values());
    const allUniqueTerms = [];
    for (const g of posGroups) {
      for (const t of g.terms) {
        if (t && !allUniqueTerms.includes(t)) allUniqueTerms.push(t);
      }
    }
    if (primaryTranslation && isValidPersianTranslation(primaryTranslation, clean) && !allUniqueTerms.includes(primaryTranslation)) {
      allUniqueTerms.unshift(primaryTranslation);
    }

    // Handle Proper Nouns / Brand Names / Specialized Terms (like "Primacon") so they NEVER display raw English as Persian meaning
    let richTranslation = allUniqueTerms.slice(0, 6).join('، ') || primaryTranslation;
    if (!richTranslation || !isValidPersianTranslation(richTranslation, clean)) {
      const isCapitalizedInContext = /^[A-Z]/.test(rawDisplay) || (contextSentence && contextSentence.includes(clean[0].toUpperCase() + clean.slice(1)));
      if (isCapitalizedInContext && definitions.length === 0) {
        pos = 'proper noun';
        richTranslation = `نام خاص / عنوان اختصاصی (${rawDisplay})`;
        posGroups.push({
          pos: 'proper noun (نام خاص)',
          terms: [
            `نام خاص، کانال یا شخصیت اختصاصی در ویدیو («${rawDisplay}»)`,
            contextTrans ? `کاربرد در این جمله: «${contextTrans}»` : 'عنوان یا برند اختصاصی'
          ],
          entries: []
        });
      } else {
        richTranslation = contextTrans
          ? `معنی بافتاری در جمله: «${contextTrans.slice(0, 60)}»`
          : `واژه تخصصی (${lemma || clean})`;
        posGroups.push({
          pos: pos !== 'word' ? pos : 'contextual',
          terms: [richTranslation],
          entries: []
        });
      }
    } else if (posGroups.length === 0) {
      posGroups.push({
        pos: pos !== 'word' ? pos : 'meaning',
        terms: richTranslation.split('،').map((s) => s.trim()).filter(Boolean),
        entries: []
      });
    }

    const grammarMeta = globalThis.LTConstants
      ? globalThis.LTConstants.buildContextualGrammarAnalysis(clean, contextSentence, {
          pos,
          translation: richTranslation
        })
      : {
          lemma: clean,
          cefr: 'B1',
          freqTag: '#3',
          rank: 1800,
          collocation: '',
          morphNotes: [],
          summaryFa: richTranslation
        };

    // Build rich bilingual Usage Examples (English + Persian translation) for the Dictionary Drawer & Flashcard Back
    const finalTatoeba = [];
    if (contextSentence) {
      finalTatoeba.push({
        en: contextSentence,
        fa: contextTrans || '',
        source: 'Video Context'
      });
    }

    if (localHit && Array.isArray(localHit.usageExamples)) {
      for (const uEx of localHit.usageExamples) {
        if (uEx && uEx.en && !finalTatoeba.some((x) => x.en === uEx.en)) {
          finalTatoeba.push({ en: uEx.en, fa: uEx.fa || '', source: 'Usage Example' });
        }
      }
    }

    // Translate up to 2 English dictionary examples to Persian in parallel so every flashcard has translated usage sentences!
    const extraEnExamples = examples.filter((enEx) => enEx && enEx !== contextSentence && !finalTatoeba.some((x) => x.en === enEx)).slice(0, 2);
    if (extraEnExamples.length > 0) {
      const extraFaTranslations = await Promise.all(
        extraEnExamples.map((enEx) => translateSentence(enEx, sourceLang, targetLang).catch(() => ''))
      );
      for (let i = 0; i < extraEnExamples.length; i++) {
        finalTatoeba.push({
          en: extraEnExamples[i],
          fa: extraFaTranslations[i] || `مثال کاربردی برای «${richTranslation.split('،')[0]}»`,
          source: 'Dictionary'
        });
      }
    }

    // Ensure at least 2 usage example sentences on every card back
    if (finalTatoeba.length < 2) {
      const firstMeaning = richTranslation.split('،')[0].trim();
      const synthEn = `Mastering how "${clean}" is used in context makes your speaking much more natural.`;
      const synthFa = `یادگیری کاربرد «${clean}» (به معنی ${firstMeaning}) در بافت جمله، گفتار شما را بسیار طبیعی‌تر می‌کند.`;
      finalTatoeba.push({ en: synthEn, fa: synthFa, source: 'Usage Example' });
    }

    const payload = {
      word: clean,
      lemma: grammarMeta.lemma,
      translation: richTranslation,
      pos,
      phonetic: phonetic || (clean.includes(' ') ? '' : `/${clean}/`),
      audioUrl,
      posGroups,
      definitions,
      synonyms: synonyms.slice(0, 6),
      examples: finalTatoeba.map((x) => x.en),
      tatoebaExamples: finalTatoeba,
      contextSentence,
      contextTranslation: contextTrans,
      aiExplanation: grammarMeta.summaryFa,
      cefr: grammarMeta.cefr,
      freqTag: grammarMeta.freqTag,
      rank: grammarMeta.rank,
      collocation: grammarMeta.collocation,
      externalDictionaries: [
        { code: 'AB', name: 'Abadis (آبادیس)', url: `https://abadis.ir/entofa/${encodeURIComponent(clean)}/` },
        { code: 'FA', name: 'FastDic (فست‌دیک)', url: `https://fastdic.com/word/${encodeURIComponent(clean)}` },
        { code: 'Re', name: 'Reverso Context', url: `https://context.reverso.net/translation/english-persian/${encodeURIComponent(clean)}` },
        { code: 'Ca', name: 'Cambridge Dictionary', url: `https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(clean)}` },
        { code: 'Gl', name: 'Glosbe Persian', url: `https://glosbe.com/en/fa/${encodeURIComponent(clean)}` }
      ]
    };

    wordCache.set(cacheKey, payload);
    return payload;
  }

  const hoverCache = new Map();
  async function quickHoverLookup(word, phrase, sourceLang = 'en', targetLang = 'fa') {
    const cleanWord = String(word || '').trim().toLowerCase();
    const cleanPhrase = String(phrase || '').trim();
    const key = `${sourceLang}:${targetLang}:${cleanWord}|${cleanPhrase.toLowerCase()}`;
    if (hoverCache.has(key)) return hoverCache.get(key);

    const fetchMeanings = async (queryText) => {
      if (!queryText) return [];
      const lower = queryText.toLowerCase().trim();
      const localMap = globalThis.LTConstants && globalThis.LTConstants.PHRASAL_AND_COLLOCATION_MAP;
      if (localMap && localMap[lower] && localMap[lower].fa) {
        return localMap[lower].fa.split('/').map((s) => s.trim()).filter(Boolean).slice(0, 5);
      }
      const localMulti = globalThis.LTConstants && typeof globalThis.LTConstants.lookupInstantLocalMultiPos === 'function'
        ? globalThis.LTConstants.lookupInstantLocalMultiPos(lower)
        : null;
      const seedTerms = localMulti && Array.isArray(localMulti.wordMeanings) ? [...localMulti.wordMeanings] : [];

      try {
        const lemma = globalThis.LTConstants && typeof globalThis.LTConstants.lemmatizeWord === 'function'
          ? globalThis.LTConstants.lemmatizeWord(lower)
          : lower;
        const gtxUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&dt=bd&dj=1&q=${encodeURIComponent(queryText)}`;
        const lemmaUrl = lemma && lemma !== lower && !lower.includes(' ')
          ? `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&dt=bd&dj=1&q=${encodeURIComponent(lemma)}`
          : '';
        const [res, lemmaRes] = await Promise.all([
          fetchWithTimeout(gtxUrl, 900).catch(() => null),
          lemmaUrl ? fetchWithTimeout(lemmaUrl, 900).catch(() => null) : Promise.resolve(null)
        ]);
        const collectFromRes = async (r) => {
          if (!r || !r.ok) return;
          const data = await r.json();
          const primary = (data.sentences || []).map((s) => s.trans || '').join('').trim();
          if (isValidPersianTranslation(primary, lower) && !seedTerms.includes(primary)) {
            seedTerms.push(primary);
          }
          if (Array.isArray(data.dict)) {
            for (const g of data.dict) {
              if (Array.isArray(g.terms)) {
                for (const t of g.terms) {
                  const cleanT = String(t || '').trim();
                  if (isValidPersianTranslation(cleanT, lower) && !seedTerms.includes(cleanT)) {
                    seedTerms.push(cleanT);
                  }
                }
              }
            }
          }
        };
        await collectFromRes(res);
        await collectFromRes(lemmaRes);
        if (seedTerms.length > 0) return seedTerms.slice(0, 6);
      } catch (_e) {
        // fallback
      }
      if (seedTerms.length > 0) return seedTerms.slice(0, 6);
      const fallback = await translateSentence(queryText, sourceLang, targetLang);
      if (isValidPersianTranslation(fallback, lower)) return [fallback];
      return [`نام خاص / اصطلاح («${queryText}»)`];
    };

    const [wordMeanings, phraseMeanings] = await Promise.all([
      fetchMeanings(cleanWord),
      cleanPhrase && cleanPhrase.toLowerCase() !== cleanWord ? fetchMeanings(cleanPhrase) : Promise.resolve([])
    ]);

    const result = {
      word: cleanWord,
      wordMeanings,
      phrase: cleanPhrase || '',
      phraseMeanings
    };
    hoverCache.set(key, result);
    return result;
  }

  /**
   * Universal Multi-Provider AI Caller from the extension background worker.
   * Supports OpenRouter, OpenAI, DeepSeek, Groq, Google Gemini Direct, and any OpenAI-compatible Base URL.
   * Works on YouTube directly with ZERO dependency on AI Studio preview server.
   */
  async function invokeAiFromExtension(promptText, opts = {}, cfgOverride = null) {
    const expectJson = typeof opts === 'boolean' ? opts : Boolean(opts && opts.expectJson);
    const maxTokens = (typeof opts === 'object' && opts && opts.maxTokens) || 950;
    const timeoutMs = (typeof opts === 'object' && opts && opts.timeoutMs) || 18000;
    const temperature = (typeof opts === 'object' && opts && opts.temperature !== undefined) ? opts.temperature : 0.25;
    const systemPrompt = (typeof opts === 'object' && opts && opts.systemPrompt) || '';

    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings, cfgOverride);

    if (!aiCfg.apiKey) {
      return {
        ok: false,
        text: '',
        hasKey: false,
        badge: 'بدون کلید AI',
        error: 'کلید API هوش مصنوعی در تنظیمات اکستنشن ثبت نشده است.'
      };
    }
    if (!aiCfg.baseUrl || !aiCfg.model) {
      return {
        ok: false,
        text: '',
        hasKey: true,
        badge: aiCfg.badge,
        error: 'آدرس Base URL یا نام مدل (Model) ناقص است.'
      };
    }

    const startedAt = Date.now();
    try {
      if (aiCfg.provider === 'gemini') {
        const cleanBase = aiCfg.baseUrl.replace(/\/models\/.*$/, '');
        const geminiUrl = `${cleanBase}/models/${encodeURIComponent(aiCfg.model)}:generateContent?key=${encodeURIComponent(aiCfg.apiKey)}`;
        const fullText = systemPrompt ? `${systemPrompt}\n\n${promptText}` : promptText;
        const bodyPayload = {
          contents: [{ parts: [{ text: fullText }] }],
          generationConfig: Object.assign(
            { temperature, maxOutputTokens: maxTokens },
            expectJson ? { responseMimeType: 'application/json' } : {}
          )
        };
        const res = await fetchWithTimeout(geminiUrl, timeoutMs, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload)
        });
        if (!res.ok) {
          const errTxt = await res.text().catch(() => '');
          return {
            ok: false,
            text: '',
            hasKey: true,
            badge: aiCfg.badge,
            error: `خطای ${aiCfg.providerLabel} (کد ${res.status}): ${String(errTxt || '').slice(0, 120)}`
          };
        }
        const data = await res.json();
        const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        if (!text) {
          return { ok: false, text: '', hasKey: true, badge: aiCfg.badge, error: 'پاسخ خالی از Gemini دریافت شد.' };
        }
        return { ok: true, text, hasKey: true, badge: aiCfg.badge, latencyMs: Date.now() - startedAt, usedUserKey: true };
      }

      // OpenAI-compatible protocol
      const endpoint = /\/chat\/completions$/i.test(aiCfg.baseUrl)
        ? aiCfg.baseUrl
        : `${aiCfg.baseUrl}/chat/completions`;
      const messages = [];
      if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
      messages.push({ role: 'user', content: promptText });

      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiCfg.apiKey}`
      };
      if (aiCfg.provider === 'openrouter') {
        headers['HTTP-Referer'] = 'https://cunt-academy.netlify.app/';
        headers['X-Title'] = 'Cunt Academy Extension';
      }

      const doReq = (withJsonFmt) => {
        const body = { model: aiCfg.model, messages, temperature, max_tokens: maxTokens };
        if (withJsonFmt) body.response_format = { type: 'json_object' };
        return fetchWithTimeout(endpoint, timeoutMs, {
          method: 'POST',
          headers,
          body: JSON.stringify(body)
        });
      };

      let res = await doReq(expectJson);
      if (!res.ok && expectJson && (res.status === 400 || res.status === 422)) {
        res = await doReq(false);
      }

      if (!res.ok) {
        const errTxt = await res.text().catch(() => '');
        return {
          ok: false,
          text: '',
          hasKey: true,
          badge: aiCfg.badge,
          error: `خطای ${aiCfg.providerLabel} (کد ${res.status}): ${String(errTxt || '').slice(0, 120)}`
        };
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      const text = Array.isArray(content)
        ? content.map((p) => p?.text || '').join('').trim()
        : String(content || '').trim();
      if (!text) {
        return { ok: false, text: '', hasKey: true, badge: aiCfg.badge, error: `پاسخ خالی از ${aiCfg.model}` };
      }
      return { ok: true, text, hasKey: true, badge: aiCfg.badge, latencyMs: Date.now() - startedAt, usedUserKey: true };
    } catch (err) {
      const msg = err && err.name === 'AbortError'
        ? `اتمام زمان انتظار پاسخ از ${aiCfg.providerLabel}`
        : String(err?.message || err);
      return { ok: false, text: '', hasKey: true, badge: aiCfg.badge, error: msg };
    }
  }

  /**
   * Contextual Word/Phrase Analyzer for YouTube Extension Dictionary Drawer.
   */
  const aiExplainCache = new Map();

  async function analyzeContextualAi(wordOrPhrase, contextSentence = '', sourceLang = 'en', targetLang = 'fa') {
    const clean = String(wordOrPhrase || '').trim().toLowerCase();
    const cleanCtx = String(contextSentence || '').trim();
    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    const cacheKey = `${clean}::${cleanCtx.slice(0, 64)}::${aiCfg.apiKey ? `${aiCfg.provider}:${aiCfg.model}` : 'nokey'}`;
    if (aiExplainCache.has(cacheKey)) return aiExplainCache.get(cacheKey);

    const dictData = await lookupWordComplete(clean, cleanCtx, sourceLang, targetLang);
    let sentenceTranslationFa = dictData?.contextTranslation || (cleanCtx ? await translateSentence(cleanCtx, sourceLang, targetLang, false) : '');
    let posInSentence = dictData?.pos || (clean.includes(' ') ? 'phrasal verb / idiom' : 'word');
    let contextualMeaningFa = dictData?.translation || clean;
    let mnemonicFa = '';
    let aiError = '';

    let allMeaningsByPos = Array.isArray(dictData?.posGroups) && dictData.posGroups.length > 0
      ? dictData.posGroups.slice(0, 4).map((g) => ({
          pos: g.pos || posInSentence,
          meaningsFa: Array.isArray(g.terms) ? g.terms.slice(0, 6) : [contextualMeaningFa]
        }))
      : [{ pos: posInSentence, meaningsFa: [contextualMeaningFa] }];

    const grammarMeta = globalThis.LTConstants
      ? globalThis.LTConstants.buildContextualGrammarAnalysis(clean, cleanCtx, {
          pos: posInSentence,
          translation: contextualMeaningFa
        })
      : { summaryFa: `نقش دستوری: ${posInSentence} — معنی در این بافت: «${contextualMeaningFa}»` };

    let grammarNuanceFa = grammarMeta.summaryFa;

    const prompt = `You are an expert English-to-Persian linguist and YouTube subtitle coach.
Analyze the English word or phrase "${clean}" inside this exact video subtitle sentence:
"${cleanCtx || clean}"

Return ONLY valid JSON with these exact keys in natural Persian:
{
  "contextualMeaningFa": "معنی دقیق و طبیعی این کلمه در همین جمله (کوتاه و دقیق)",
  "posInSentence": "نقش دستوری دقیق در این جمله (مثلاً noun, verb, adjective, idiom)",
  "sentenceTranslationFa": "ترجمه روان و محاوره‌ای کل جمله زیرنویس به فارسی",
  "grammarNuanceFa": "توضیح کامل و کاربردی درباره اینکه چرا گوینده از این واژه استفاده کرده، بار معنایی آن (رسمی/عامیانه) و ساختار گرامری آن در این جمله",
  "mnemonicFa": "یک ترفند تصویرسازی ذهنی یا ریشه‌شناسی جذاب برای حفظ کردن سریع این واژه"
}`;

    const aiRes = await invokeAiFromExtension(prompt, {
      expectJson: true,
      maxTokens: 900,
      timeoutMs: 18000,
      systemPrompt: 'Return strictly valid JSON with Persian explanations.'
    });

    if (aiRes.ok && aiRes.text) {
      const parsed = parseJsonSafeFromAi(aiRes.text, false);
      if (parsed) {
        if (parsed.contextualMeaningFa) contextualMeaningFa = parsed.contextualMeaningFa;
        if (parsed.posInSentence) posInSentence = parsed.posInSentence;
        if (parsed.sentenceTranslationFa) sentenceTranslationFa = parsed.sentenceTranslationFa;
        if (parsed.grammarNuanceFa) grammarNuanceFa = parsed.grammarNuanceFa;
        if (parsed.mnemonicFa) mnemonicFa = parsed.mnemonicFa;
      } else {
        grammarNuanceFa = aiRes.text;
      }
    } else {
      aiError = aiRes.error || '';
      const primarySense = contextualMeaningFa.split('،')[0].trim();
      grammarNuanceFa = `در این جمله («${cleanCtx || clean}»)، واژه «${clean}» در نقش ${posInSentence} به معنی «${primarySense}» ثبت شده است.`;
      mnemonicFa = '';
    }

    const aiPayload = {
      contextualMeaningFa,
      posInSentence,
      sentenceTranslationFa,
      grammarNuanceFa,
      mnemonicFa,
      allMeaningsByPos,
      allMeaningsFa: allMeaningsByPos,
      usedLiveAi: Boolean(aiRes.ok),
      usedLiveGemini: Boolean(aiRes.ok),
      modelUsed: aiRes.ok ? aiRes.badge : 'دیکشنری محلی (بدون AI)',
      aiError
    };

    if (aiRes.ok) aiExplainCache.set(cacheKey, aiPayload);
    return aiPayload;
  }

  /**
   * Interactive Q&A about a subtitle word/phrase right inside the Dictionary Drawer!
   */
  async function askWordQuestionAi(wordOrPhrase, contextSentence = '', question = '', history = []) {
    const clean = String(wordOrPhrase || '').trim();
    const cleanCtx = String(contextSentence || '').trim();
    const userQ = String(question || '').trim() || 'توضیح بیشتری درباره کاربرد این کلمه بده';

    const dictData = await lookupWordComplete(clean, cleanCtx, 'en', 'fa');
    const historyText = Array.isArray(history) && history.length > 0
      ? history.slice(-6).map((h) => `${h.role === 'user' ? 'کاربر' : 'دستیار'}: ${h.text}`).join('\n')
      : '';

    const prompt = `شما یک استاد حرفه‌ای آموزش زبان انگلیسی به فارسی‌زبانان هستید.
کاربر در حال تماشای یک ویدیو در یوتیوب است و روی کلمه/عبارت "${clean}" در این جمله زیرنویس کلیک کرده است:
جمله زیرنویس: "${cleanCtx || clean}"
ترجمه جمله: "${dictData?.contextTranslation || ''}"
معانی ثبت‌شده در دیکشنری: "${dictData?.translation || ''}"

${historyText ? `سابقه گفتگوی قبلی:\n${historyText}\n` : ''}
سوال جدید کاربر: "${userQ}"

لطفاً یک پاسخ دقیق، کاربردی و خوش‌خوان به زبان فارسی (همراه با مثال انگلیسی و ترجمه فارسی در صورت نیاز) بنویسید.`;

    const aiRes = await invokeAiFromExtension(prompt, {
      expectJson: false,
      temperature: 0.35,
      maxTokens: 900,
      timeoutMs: 18000
    });
    if (aiRes.ok && aiRes.text) {
      return {
        ok: true,
        answerFa: aiRes.text.trim(),
        usedLiveAi: true,
        usedLiveGemini: true,
        modelUsed: aiRes.badge
      };
    }

    const reasonLine = aiRes.hasKey
      ? `⚠️ خطا در اتصال به ${aiRes.badge}: ${aiRes.error || 'نامشخص'}`
      : 'کلید API هوش مصنوعی ثبت نشده است. با دکمه 🔑 بالا یا در پاپ‌آپ اکستنشن کلید OpenRouter، OpenAI، DeepSeek، Groq یا Gemini خود را وارد کنید.';

    const primaryMeaning = (dictData?.translation || clean).split('،')[0].trim();
    return {
      ok: true,
      answerFa: `${reasonLine}\n\nمعنی سریع دیکشنری محلی برای «${clean}»: ${primaryMeaning}`,
      usedLiveAi: false,
      usedLiveGemini: false,
      modelUsed: 'دیکشنری محلی (بدون AI)',
      aiError: aiRes.error || ''
    };
  }

  const actionApi = ext && (ext.action || ext.browserAction);
  if (actionApi && actionApi.onClicked) {
    actionApi.onClicked.addListener(() => {
      const url = ext.runtime.getURL('src/dashboard/dashboard.html');
      ext.tabs.create({ url });
    });
  }

  /**
   * Automatically injects Cunt Academy content scripts & CSS into any already-open YouTube tabs
   * when the extension is loaded or reloaded in Zen Browser, Firefox, or Chrome!
   */
  function injectIntoExistingYouTubeTabs() {
    if (!ext || !ext.tabs || typeof ext.tabs.query !== 'function') return;
    const jsFiles = [
      'src/shared/constants.js',
      'src/shared/persian-utils.js',
      'src/shared/db.js',
      'src/content/subtitle-parser.js',
      'src/content/main-world-loader.js',
      'src/content/content-main.js'
    ];
    const handleTabs = (tabs) => {
      if (!Array.isArray(tabs)) return;
      for (const tab of tabs) {
        if (!tab || !tab.id) continue;
        try {
          if (ext.scripting && typeof ext.scripting.insertCSS === 'function') {
            ext.scripting.insertCSS({
              target: { tabId: tab.id },
              files: ['src/content/content-styles.css']
            }).catch(() => {});
            ext.scripting.executeScript({
              target: { tabId: tab.id },
              files: jsFiles
            }).catch(() => {});
          } else if (typeof ext.tabs.insertCSS === 'function' && typeof ext.tabs.executeScript === 'function') {
            ext.tabs.insertCSS(tab.id, { file: 'src/content/content-styles.css' });
            for (const file of jsFiles) {
              ext.tabs.executeScript(tab.id, { file });
            }
          }
        } catch (_e) {
          // ignore tab injection error
        }
      }
    };
    try {
      let called = false;
      const maybePromise = ext.tabs.query({ url: '*://*.youtube.com/*' }, (tabs) => {
        if (!called) {
          called = true;
          handleTabs(tabs);
        }
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise
          .then((tabs) => {
            if (!called) {
              called = true;
              handleTabs(tabs);
            }
          })
          .catch(() => {});
      }
    } catch (_err) {
      // ignore
    }
  }

  if (ext && ext.runtime && ext.runtime.onInstalled) {
    ext.runtime.onInstalled.addListener(() => {
      injectIntoExistingYouTubeTabs();
    });
  }
  setTimeout(injectIntoExistingYouTubeTabs, 150);

  if (ext && ext.runtime && ext.runtime.onMessage) {
    ext.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !message.type) return false;

      (async () => {
        try {
          switch (message.type) {
            case 'LT_TRANSLATE_SENTENCE': {
              const translation = await translateSentence(
                message.text,
                message.sourceLang || 'en',
                message.targetLang || 'fa'
              );
              sendResponse({ ok: true, translation });
              break;
            }

            case 'LT_TRANSLATE_BATCH': {
              const list = Array.isArray(message.texts) ? message.texts : [];
              const translations = await translateBatchWithAi(
                list,
                message.sourceLang || 'en',
                message.targetLang || 'fa'
              );
              sendResponse({ ok: true, translations });
              break;
            }

            case 'LT_QUICK_HOVER_LOOKUP': {
              const hoverData = await quickHoverLookup(
                message.word,
                message.phrase || '',
                message.sourceLang || 'en',
                message.targetLang || 'fa'
              );
              sendResponse({ ok: true, data: hoverData });
              break;
            }

            case 'LT_LOOKUP_WORD': {
              const data = await lookupWordComplete(
                message.word,
                message.contextSentence || '',
                message.sourceLang || 'en',
                message.targetLang || 'fa'
              );
              sendResponse({ ok: true, data });
              break;
            }

            case 'LT_AI_CONTEXTUAL_EXPLAIN': {
              const aiData = await analyzeContextualAi(
                message.word,
                message.contextSentence || '',
                message.sourceLang || 'en',
                message.targetLang || 'fa'
              );
              sendResponse({ ok: true, data: aiData });
              break;
            }

            case 'LT_ASK_WORD_AI': {
              const qaData = await askWordQuestionAi(
                message.word,
                message.contextSentence || '',
                message.question || '',
                Array.isArray(message.history) ? message.history : []
              );
              sendResponse({ ok: true, data: qaData });
              break;
            }

            case 'LT_SAVE_GEMINI_KEY': {
              const cleanKey = String(message.geminiApiKey || '').trim();
              await globalThis.LTDatabase.saveSettings({ geminiApiKey: cleanKey });
              aiExplainCache.clear();
              sentenceCache.clear();
              sendResponse({ ok: true, hasKey: Boolean(cleanKey) });
              break;
            }

            case 'LT_SAVE_AI_CONFIG': {
              const incomingAi = message.aiConfig && typeof message.aiConfig === 'object' ? message.aiConfig : {};
              const savedSettings = await globalThis.LTDatabase.saveSettings({ aiConfig: incomingAi });
              aiExplainCache.clear();
              sentenceCache.clear();
              sendResponse({ ok: true, aiConfig: savedSettings.aiConfig });
              break;
            }

            case 'LT_TEST_AI_CONFIG': {
              const testRes = await invokeAiFromExtension(
                'Reply strictly with: OK',
                { expectJson: false, maxTokens: 12, temperature: 0, timeoutMs: 12000 },
                message.aiConfig || null
              );
              if (testRes.ok && message.aiConfig) {
                const updatedAi = Object.assign({}, message.aiConfig, { verified: true });
                await globalThis.LTDatabase.saveSettings({ aiConfig: updatedAi });
                aiExplainCache.clear();
                sentenceCache.clear();
              }
              sendResponse({
                ok: Boolean(testRes.ok),
                latencyMs: testRes.latencyMs || 0,
                badge: testRes.badge || '',
                error: testRes.error || ''
              });
              break;
            }

            case 'LT_GET_SETTINGS': {
              const settings = await globalThis.LTDatabase.getSettings();
              sendResponse({ ok: true, settings });
              break;
            }

            case 'LT_GET_ALL_CARDS': {
              const cards = await globalThis.LTDatabase.getAllCards();
              sendResponse({ ok: true, cards });
              break;
            }

            case 'LT_SAVE_CARD': {
              const saved = await globalThis.LTDatabase.saveCard(message.card);
              sendResponse({ ok: true, card: saved });
              break;
            }

            case 'LT_UPDATE_CARD_BACK': {
              const updatedBack = await globalThis.LTDatabase.updateCardBack(message.id || message.word, message.patch || {});
              sendResponse({ ok: true, card: updatedBack });
              break;
            }

            case 'LT_DELETE_CARD': {
              await globalThis.LTDatabase.deleteCard(message.id || message.word);
              sendResponse({ ok: true });
              break;
            }

            case 'LT_REVIEW_CARD': {
              const gradeOrBool = message.grade !== undefined ? message.grade : Boolean(message.remembered);
              const updated = await globalThis.LTDatabase.reviewCard(message.id || message.word, gradeOrBool);
              sendResponse({ ok: true, card: updated });
              break;
            }

            case 'LT_SAVE_SENTENCE': {
              const savedSentence = await globalThis.LTDatabase.saveSentence(message.sentence);
              sendResponse({ ok: true, sentence: savedSentence });
              break;
            }

            case 'LT_GET_SAVED_SENTENCES': {
              const sentences = await globalThis.LTDatabase.getAllSavedSentences();
              sendResponse({ ok: true, sentences });
              break;
            }

            case 'LT_WEB_BRIDGE_PULL': {
              const [cards, cloudAccount, settings] = await Promise.all([
                globalThis.LTDatabase.getAllCards(),
                globalThis.LTDatabase.getCloudAccount(),
                globalThis.LTDatabase.getSettings()
              ]);
              sendResponse({
                ok: true,
                cards,
                cloudAccount,
                geminiApiKey: (settings && settings.geminiApiKey) || '',
                aiConfig: (settings && settings.aiConfig) || null
              });
              break;
            }

            case 'LT_WEB_BRIDGE_PUSH': {
              if (Array.isArray(message.cards) && message.cards.length > 0 && globalThis.LTDatabase.mergeWebsiteCards) {
                await globalThis.LTDatabase.mergeWebsiteCards(message.cards);
              }
              if (message.cloudAccount && message.cloudAccount.email && globalThis.LTDatabase.connectCloudSyncToken) {
                await globalThis.LTDatabase.connectCloudSyncToken(message.cloudAccount.email).catch(() => {});
              }
              if (message.aiConfig && typeof message.aiConfig === 'object') {
                await globalThis.LTDatabase.saveSettings({ aiConfig: message.aiConfig });
                aiExplainCache.clear();
                sentenceCache.clear();
              } else if (message.geminiApiKey !== undefined && message.geminiApiKey !== '') {
                await globalThis.LTDatabase.saveSettings({ geminiApiKey: String(message.geminiApiKey).trim() });
                aiExplainCache.clear();
                sentenceCache.clear();
              }
              sendResponse({ ok: true });
              break;
            }

            case 'LT_OPEN_DASHBOARD': {
              const tabPath = message.tab ? `?tab=${encodeURIComponent(message.tab)}` : '';
              const url = ext.runtime.getURL(`src/dashboard/dashboard.html${tabPath}`);
              await ext.tabs.create({ url });
              sendResponse({ ok: true });
              break;
            }

            default:
              sendResponse({ ok: false, error: `Unknown message type: ${message.type}` });
          }
        } catch (err) {
          sendResponse({ ok: false, error: String(err?.message || err) });
        }
      })();

      return true;
    });
  }
})();
