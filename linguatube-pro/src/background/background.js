/**
 * LinguaTube Reactor Pro v3.0 — Background Service Worker (`browser.*` API for Firefox & Zen Browser)
 * High-Accuracy 100% Free Multi-Source Dictionary, Tatoeba Parallel Examples, and Contextual Analyzer.
 */
(function () {
  'use strict';

  const ext = (globalThis.LTConstants && globalThis.LTConstants.getExtApi)
    ? globalThis.LTConstants.getExtApi()
    : (typeof browser !== 'undefined' ? browser : null);

  // Trusted origins for website bridge & message sender validation
  const TRUSTED_EXACT_SITE_ORIGINS = new Set([
    'https://cunt-academy.netlify.app',
    'https://ais-dev-kpvvaywqip7q5ueoy2ov3t-258196294078.us-east1.run.app',
    'https://ais-pre-kpvvaywqip7q5ueoy2ov3t-258196294078.us-east1.run.app'
  ]);

  function isTrustedSiteOriginUrl(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return false;
    try {
      const parsed = new URL(urlStr);
      if (TRUSTED_EXACT_SITE_ORIGINS.has(parsed.origin)) return true;
      if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
        return true;
      }
    } catch (_e) {
      return false;
    }
    return false;
  }

  function isInternalExtensionSender(sender) {
    if (!sender) return false;
    if (ext && ext.runtime && sender.id && sender.id !== ext.runtime.id) return false;
    const extBase = ext && ext.runtime && typeof ext.runtime.getURL === 'function' ? ext.runtime.getURL('') : '';
    const senderUrl = String(sender.url || sender.origin || '');
    if (extBase && senderUrl.startsWith(extBase)) return true;
    return !sender.tab && Boolean(ext && ext.runtime && sender.id === ext.runtime.id);
  }

  function isTrustedYouTubeSender(sender) {
    if (!sender || !sender.url) return false;
    if (ext && ext.runtime && sender.id && sender.id !== ext.runtime.id) return false;
    try {
      const parsed = new URL(sender.url);
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        /(^|\.)youtube\.com$/i.test(parsed.hostname);
    } catch (_e) {
      return false;
    }
  }

  function isTrustedBridgeSender(sender) {
    if (!sender) return false;
    if (ext && ext.runtime && sender.id && sender.id !== ext.runtime.id) return false;
    const candidate = sender.origin || sender.url || '';
    return isTrustedSiteOriginUrl(candidate);
  }

  // Persistent translation cache (in-memory hot Map + ext.storage.session + IndexedDB fallback)
  // Prevents re-billing AI API calls when a service worker wakes from sleep.
  const CACHE_DB_NAME = 'lt_translation_cache_v1';
  const CACHE_STORE_NAME = 'entries';
  let cacheDbPromise = null;

  function openCacheDb() {
    if (cacheDbPromise) return cacheDbPromise;
    if (typeof indexedDB === 'undefined') {
      cacheDbPromise = Promise.resolve(null);
      return cacheDbPromise;
    }
    cacheDbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(CACHE_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(CACHE_STORE_NAME)) {
            db.createObjectStore(CACHE_STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_e) {
        resolve(null);
      }
    });
    return cacheDbPromise;
  }

  function idbGet(key) {
    return openCacheDb().then((db) => {
      if (!db) return undefined;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(CACHE_STORE_NAME, 'readonly');
          const req = tx.objectStore(CACHE_STORE_NAME).get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(undefined);
        } catch (_e) {
          resolve(undefined);
        }
      });
    });
  }

  function idbSet(key, value) {
    return openCacheDb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(CACHE_STORE_NAME, 'readwrite');
        tx.objectStore(CACHE_STORE_NAME).put(value, key);
      } catch (_e) {
        // ignore quota/private-mode errors
      }
    });
  }

  function idbDelete(key) {
    return openCacheDb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(CACHE_STORE_NAME, 'readwrite');
        tx.objectStore(CACHE_STORE_NAME).delete(key);
      } catch (_e) {
        // ignore
      }
    });
  }

  function createPersistentCache(namespace, maxEntries = 500) {
    const map = new Map();
    const sessionKey = `lt_scache_${namespace}`;
    const hasSession = Boolean(ext && ext.storage && ext.storage.session);
    let persistTimer = null;

    function schedulePersistSnapshot() {
      if (persistTimer) return;
      persistTimer = setTimeout(() => {
        persistTimer = null;
        try {
          const entries = Array.from(map.entries()).slice(-maxEntries);
          if (hasSession) {
            const payload = {};
            payload[sessionKey] = entries;
            ext.storage.session.set(payload).catch(() => {});
          }
          idbSet(`snap::${namespace}`, entries);
        } catch (_e) {
          // ignore
        }
      }, 180);
    }

    const hydratedPromise = (async () => {
      try {
        let entries = null;
        if (hasSession) {
          const bag = await ext.storage.session.get(sessionKey).catch(() => null);
          if (bag && Array.isArray(bag[sessionKey])) entries = bag[sessionKey];
        }
        if (!entries) {
          const idbEntries = await idbGet(`snap::${namespace}`);
          if (Array.isArray(idbEntries)) entries = idbEntries;
        }
        if (entries) {
          for (const pair of entries) {
            if (Array.isArray(pair) && pair.length === 2 && !map.has(pair[0])) {
              map.set(pair[0], pair[1]);
            }
          }
        }
      } catch (_e) {
        // ignore
      }
    })();

    return {
      has(key) {
        return map.has(key);
      },
      get(key) {
        return map.get(key);
      },
      async getAsync(key) {
        if (map.has(key)) return map.get(key);
        await hydratedPromise;
        if (map.has(key)) return map.get(key);
        const direct = await idbGet(`${namespace}::${key}`);
        if (direct !== undefined) {
          map.set(key, direct);
          return direct;
        }
        return undefined;
      },
      set(key, value) {
        if (map.has(key)) map.delete(key);
        map.set(key, value);
        while (map.size > maxEntries) {
          const oldest = map.keys().next().value;
          map.delete(oldest);
        }
        if (namespace === 'whole_video_ai') {
          idbSet(`${namespace}::${key}`, value);
        }
        schedulePersistSnapshot();
      },
      clear() {
        const oldKeys = Array.from(map.keys());
        map.clear();
        if (persistTimer) {
          clearTimeout(persistTimer);
          persistTimer = null;
        }
        if (hasSession) {
          ext.storage.session.remove(sessionKey).catch(() => {});
        }
        idbDelete(`snap::${namespace}`);
        if (namespace === 'whole_video_ai') {
          for (const k of oldKeys) idbDelete(`${namespace}::${k}`);
        }
      }
    };
  }

  const wordCache = createPersistentCache('word', 600);
  const sentenceCache = createPersistentCache('sentence', 1500);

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

  async function translateSentence(text, sourceLang = 'en', targetLang = 'fa', allowAi = false) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    const useAi = Boolean(allowAi) && Boolean(aiCfg.apiKey && aiCfg.enabledForSubtitles);
    const cacheKey = `${useAi ? `ai:${aiCfg.provider}:${aiCfg.model}` : 'gtx'}:${sourceLang}:${targetLang}:${clean}`;
    const cachedSentence = await sentenceCache.getAsync(cacheKey);
    if (cachedSentence !== undefined) return cachedSentence;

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

  const wholeVideoAiCache = createPersistentCache('whole_video_ai', 150);
  const VIDEO_AI_STORAGE_PREFIX = 'lt_ai_vid_v1_';
  const VIDEO_AI_INDEX_KEY = 'lt_ai_vid_index_v1';
  const VIDEO_AI_MAX_VIDEOS = 150;
  const videoAiMemMap = new Map();

  function normalizeSubLineKey(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/\r?\n+/g, ' ')
      .replace(/\|\|/g, '|')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function hashSubLineList(lines) {
    const joined = (Array.isArray(lines) ? lines : []).map((l) => normalizeSubLineKey(l)).join('\n');
    let h = 2166136261;
    for (let i = 0; i < joined.length; i++) {
      h ^= joined.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `${(Array.isArray(lines) ? lines.length : 0)}:${(h >>> 0).toString(36)}`;
  }

  async function extLocalGet(key) {
    if (!ext || !ext.storage || !ext.storage.local) return undefined;
    try {
      const maybe = ext.storage.local.get(key);
      if (maybe && typeof maybe.then === 'function') {
        const bag = await maybe;
        return bag ? bag[key] : undefined;
      }
      return await new Promise((resolve) => {
        ext.storage.local.get(key, (items) => resolve(items ? items[key] : undefined));
      });
    } catch (_e) {
      return undefined;
    }
  }

  async function extLocalSet(key, value) {
    if (!ext || !ext.storage || !ext.storage.local) return;
    try {
      const payload = {};
      payload[key] = value;
      const maybe = ext.storage.local.set(payload);
      if (maybe && typeof maybe.then === 'function') {
        await maybe;
      }
    } catch (_e) {
      // ignore quota errors
    }
  }

  async function extLocalRemove(key) {
    if (!ext || !ext.storage || !ext.storage.local) return;
    try {
      const maybe = ext.storage.local.remove(key);
      if (maybe && typeof maybe.then === 'function') {
        await maybe;
      }
    } catch (_e) {
      // ignore
    }
  }

  function matchStoredWholeVideoAi(entry, cleanList) {
    if (!entry || !Array.isArray(entry.translations) || !cleanList.length) return null;
    const normList = cleanList.map((l) => normalizeSubLineKey(l));
    const nonEmptyCount = normList.filter(Boolean).length;
    if (nonEmptyCount === 0) return null;
    const expectedHash = hashSubLineList(cleanList);

    if (entry.hash === expectedHash && entry.translations.length === cleanList.length) {
      const filled = entry.translations.filter((t) => typeof t === 'string' && t.trim().length > 0).length;
      if (filled > 0) {
        return Object.assign({}, entry, {
          ok: true,
          translations: entry.translations,
          translatedCount: filled,
          totalLines: cleanList.length,
          fromCache: true,
          apiCallsUsed: 0,
          latencyMs: 0,
          matchMode: 'exact'
        });
      }
    }

    if (Array.isArray(entry.lines) && entry.lines.length === entry.translations.length) {
      const lookup = new Map();
      for (let i = 0; i < entry.lines.length; i++) {
        const k = normalizeSubLineKey(entry.lines[i]);
        const fa = String(entry.translations[i] || '').trim();
        if (k && fa && !lookup.has(k)) {
          lookup.set(k, fa);
        }
      }
      if (lookup.size > 0) {
        let matched = 0;
        const mapped = normList.map((k) => {
          const hit = k ? (lookup.get(k) || '') : '';
          if (hit) matched += 1;
          return hit;
        });
        if (matched > 0 && (matched / nonEmptyCount >= 0.55 || matched >= 3)) {
          return Object.assign({}, entry, {
            ok: true,
            translations: mapped,
            translatedCount: matched,
            totalLines: cleanList.length,
            fromCache: true,
            apiCallsUsed: 0,
            latencyMs: 0,
            matchMode: 'line_map'
          });
        }
      }
    }
    return null;
  }

  async function savePermanentWholeVideoAi(videoId, cleanList, result) {
    if (!videoId || !cleanList.length || !result || !Array.isArray(result.translations)) return;
    const entry = {
      videoId,
      hash: hashSubLineList(cleanList),
      lines: cleanList,
      translations: result.translations,
      badge: result.badge || 'AI',
      translatedCount: result.translatedCount || result.translations.filter(Boolean).length,
      totalLines: cleanList.length,
      dedupSavedCount: result.dedupSavedCount || 0,
      realignedCount: result.realignedCount || 0,
      repairedCount: result.repairedCount || 0,
      savedAt: Date.now()
    };
    videoAiMemMap.set(videoId, entry);
    idbSet(`whole_video_ai::vid::${videoId}`, entry);
    await extLocalSet(`${VIDEO_AI_STORAGE_PREFIX}${videoId}`, entry);
    try {
      const idxRaw = await extLocalGet(VIDEO_AI_INDEX_KEY);
      const list = Array.isArray(idxRaw) ? idxRaw.filter((id) => id && id !== videoId) : [];
      list.unshift(videoId);
      if (list.length > VIDEO_AI_MAX_VIDEOS) {
        const overflow = list.slice(VIDEO_AI_MAX_VIDEOS);
        for (const oldId of overflow) {
          videoAiMemMap.delete(oldId);
          idbDelete(`whole_video_ai::vid::${oldId}`);
          await extLocalRemove(`${VIDEO_AI_STORAGE_PREFIX}${oldId}`);
        }
      }
      await extLocalSet(VIDEO_AI_INDEX_KEY, list.slice(0, VIDEO_AI_MAX_VIDEOS));
    } catch (_e) {
      // ignore index errors
    }
  }

  async function getPermanentWholeVideoAi(videoId, cleanList, legacyKey = '') {
    if (!videoId || !cleanList.length) return null;
    // 1. Hot in-memory lookup
    if (videoAiMemMap.has(videoId)) {
      const hitMem = matchStoredWholeVideoAi(videoAiMemMap.get(videoId), cleanList);
      if (hitMem) return hitMem;
    }
    // 2. Permanent extension local storage (survives browser restarts & worker sleep!)
    const localEntry = await extLocalGet(`${VIDEO_AI_STORAGE_PREFIX}${videoId}`);
    if (localEntry) {
      videoAiMemMap.set(videoId, localEntry);
      const hitLocal = matchStoredWholeVideoAi(localEntry, cleanList);
      if (hitLocal) return hitLocal;
    }
    // 3. IndexedDB fallback
    const idbEntry = await idbGet(`whole_video_ai::vid::${videoId}`);
    if (idbEntry) {
      videoAiMemMap.set(videoId, idbEntry);
      extLocalSet(`${VIDEO_AI_STORAGE_PREFIX}${videoId}`, idbEntry);
      const hitIdb = matchStoredWholeVideoAi(idbEntry, cleanList);
      if (hitIdb) return hitIdb;
    }
    // 4. Legacy v2 cache fallback (preserve older translations created before this fix)
    if (legacyKey) {
      const legacy = await wholeVideoAiCache.getAsync(legacyKey);
      if (legacy && Array.isArray(legacy.translations) && legacy.translations.length === cleanList.length) {
        return Object.assign({}, legacy, { ok: true, fromCache: true, apiCallsUsed: 0, latencyMs: 0, matchMode: 'legacy' });
      }
    }
    return null;
  }

  const ONE_SHOT_MAX_CHARS = 12000;
  const ONE_SHOT_MAX_LINES = 140;
  const MAX_REPAIR_ITEMS = 60;
  const PERSIAN_ARABIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩';

  function normalizeIdxDigits(raw) {
    return String(raw || '').replace(/[۰-۹٠-٩]/g, (ch) => {
      const pos = PERSIAN_ARABIC_DIGITS.indexOf(ch);
      return pos === -1 ? ch : String(pos % 10);
    });
  }

  function sanitizeLineForBatch(raw) {
    return String(raw || '')
      .replace(/\r?\n+/g, ' ')
      .replace(/\|\|/g, '|')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractAnchorTokens(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\u00C0-\u024F\u0600-\u06FF']+/gi, ' ')
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/^'+|'+$/g, ''))
      .filter(Boolean);
  }

  function buildCueAnchor(text) {
    const tokens = extractAnchorTokens(text);
    if (tokens.length === 0) return 'tag';
    if (tokens.length === 1) return tokens[0].slice(0, 14);
    return `${tokens[0].slice(0, 10)}..${tokens[tokens.length - 1].slice(0, 10)}`;
  }

  function computeAnchorMatchScore(returnedAnchor, sourceText) {
    const retClean = String(returnedAnchor || '').trim().toLowerCase();
    if (!retClean) return 0;

    const expected = buildCueAnchor(sourceText);
    const normRet = retClean.replace(/\s*\.{2,}\s*|\s*…\s*|\s+-\s+|\s+/g, '..');
    if (normRet === expected) return 1.0;

    const srcTokens = extractAnchorTokens(sourceText);
    const retTokens = extractAnchorTokens(retClean);
    if (!srcTokens.length || !retTokens.length) return 0;

    if (srcTokens.length === 1) {
      const r0 = retTokens[0].slice(0, 14);
      if (r0 === srcTokens[0].slice(0, 14)) return 1.0;
      if (srcTokens[0].startsWith(r0) || r0.startsWith(srcTokens[0])) return 0.85;
      return 0;
    }

    const srcFirst = srcTokens[0].slice(0, 10);
    const srcLast = srcTokens[srcTokens.length - 1].slice(0, 10);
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

  function isSuspiciouslyBloatedTranslation(sourceText, translationFa) {
    const src = sanitizeLineForBatch(sourceText);
    const fa = String(translationFa || '').trim();
    if (!src || !fa) return false;

    const enWords = Math.max(1, extractAnchorTokens(src).length);
    const enLen = src.length;
    const faWords = fa.split(/\s+/).filter(Boolean).length;
    const faLen = fa.length;

    if (enWords <= 4 && enLen <= 28) {
      if (faWords >= Math.max(8, enWords * 3 + 1)) return true;
      if (faLen >= Math.max(60, enLen * 4.2)) return true;
    } else if (enWords <= 8) {
      if (faWords >= enWords * 2.7 + 4 && faLen >= enLen * 3.2 + 25) return true;
    } else if (faWords >= enWords * 2.5 + 6 && faLen >= enLen * 3.0 + 40) {
      return true;
    }
    return false;
  }

  function buildOneShotAnchorPrompt(batch, sourceLang, targetLang) {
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

  function parseAnchoredOneShotResponse(rawText, batch) {
    const translations = {};
    const rejectedIds = [];
    let verifiedCount = 0;
    let realignedCount = 0;

    if (!Array.isArray(batch) || !batch.length) {
      return { translations, verifiedCount, realignedCount, rejectedIds };
    }
    let text = String(rawText || '').trim();
    if (!text) return { translations, verifiedCount, realignedCount, rejectedIds };

    const fence = text.match(/```(?:text|txt|json|markdown)?\s*([\s\S]*?)```/i);
    if (fence && fence[1]) text = fence[1].trim();

    const byId = new Map();
    const posById = new Map();
    for (let i = 0; i < batch.length; i++) {
      byId.set(batch[i].index, batch[i]);
      posById.set(batch[i].index, i);
    }

    const rawLines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const twoColumnCandidates = [];
    let threeColumnHits = 0;

    for (const line of rawLines) {
      const m3 = line.match(/^\[?([0-9۰-۹٠-٩]+)\]?\s*\|\|\s*([^|]*?)\s*\|\|\s*(.+)$/);
      if (m3) {
        threeColumnHits += 1;
        const declaredId = Number(normalizeIdxDigits(m3[1]));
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

          let bestNeighbor = null;
          let bestScore = 0;
          const deltas = [-1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6];
          for (const d of deltas) {
            const nPos = (declaredPos || 0) + d;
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

          if (directScore >= 0.4 && !isSuspiciouslyBloatedTranslation(declaredItem.text, val)) {
            translations[declaredId] = val;
            continue;
          }

          rejectedIds.push(declaredId);
          continue;
        }

        let matchedItem = null;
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

      const m2 = line.match(/^\[?([0-9۰-۹٠-٩]+)\]?\s*(?:\|\||\||::|:|\)|\.)\s*(.+)$/);
      if (m2) {
        const idx = Number(normalizeIdxDigits(m2[1]));
        const val = m2[2].replace(/^\|\s*/, '').replace(/^["'«]|["'»]$/g, '').trim();
        if (Number.isInteger(idx) && byId.has(idx) && val) {
          twoColumnCandidates.push({ idx, val });
        }
      }
    }

    if (threeColumnHits === 0 && twoColumnCandidates.length > 0) {
      for (const c of twoColumnCandidates) {
        if (!(c.idx in translations)) {
          translations[c.idx] = c.val;
        }
      }
    }

    if (Object.keys(translations).length === 0) {
      const jsonArr = parseJsonSafeFromAi(rawText, true);
      if (Array.isArray(jsonArr) && jsonArr.length === batch.length) {
        for (let i = 0; i < batch.length; i++) {
          const val = String(jsonArr[i] || '').trim();
          if (val) translations[batch[i].index] = val;
        }
      }
    }

    return { translations, verifiedCount, realignedCount, rejectedIds };
  }

  function findLinesNeedingRepair(allOriginLines, originToUnique, uniqueLines, uniqueTranslations) {
    const firstOriginPos = new Map();
    for (let i = 0; i < originToUnique.length; i++) {
      const uid = originToUnique[i];
      if (uid >= 0 && !firstOriginPos.has(uid)) {
        firstOriginPos.set(uid, i);
      }
    }

    const flagged = [];
    for (const u of uniqueLines) {
      const fa = uniqueTranslations[u.index] || '';
      const originIdx = firstOriginPos.has(u.index) ? firstOriginPos.get(u.index) : -1;
      const prevText = originIdx > 0 ? sanitizeLineForBatch(allOriginLines[originIdx - 1]) : '';
      const nextText =
        originIdx >= 0 && originIdx + 1 < allOriginLines.length
          ? sanitizeLineForBatch(allOriginLines[originIdx + 1])
          : '';

      if (!fa) {
        flagged.push({
          index: u.index,
          text: u.text,
          anchor: buildCueAnchor(u.text),
          prevText,
          nextText,
          reason: 'missing'
        });
      } else if (isSuspiciouslyBloatedTranslation(u.text, fa)) {
        flagged.push({
          index: u.index,
          text: u.text,
          anchor: buildCueAnchor(u.text),
          prevText,
          nextText,
          reason: 'bloated'
        });
      }
    }
    return flagged;
  }

  function buildRepairBatchPrompt(items, sourceLang, targetLang) {
    const langLabel =
      targetLang === 'fa'
        ? 'concise, natural spoken Persian (فارسی کوتاه و محاوره‌ای)'
        : targetLang;
    const blocks = items.map((item) => {
      const ctxParts = [];
      if (item.prevText) ctxParts.push(`(context prev, DO NOT translate: "${item.prevText}")`);
      if (item.nextText) ctxParts.push(`(context next, DO NOT translate: "${item.nextText}")`);
      const ctxNote = ctxParts.length ? `  ${ctxParts.join(' ')}` : '';
      return `${item.index}||${item.anchor}||${item.text}${ctxNote}`;
    }).join('\n');

    return `Re-translate ONLY the ${items.length} standalone subtitle fragments below from ${sourceLang} into ${langLabel}.
Each line failed strict sync/length checks (either missing or accidentally included words from the next line).

CRITICAL RULES:
- Use prev/next ONLY to understand meaning. NEVER include words from prev or next in your translation!
- Translate ONLY the exact fragment printed between the second || and any "(context ...)" note.
- Output STRICTLY one line per ID:
  ID||ANCHOR||concise_Persian_translation
- No markdown, quotes, explanations, or extra blank lines.

ITEMS:
${blocks}`;
  }

  async function translateWholeVideoWithAi(list, sourceLang = 'en', targetLang = 'fa', opts = {}) {
    const cleanList = (Array.isArray(list) ? list : []).map((t) => sanitizeLineForBatch(t));
    if (!cleanList.length) {
      return { ok: true, translations: [], apiCallsUsed: 0, translatedCount: 0, totalLines: 0, dedupSavedCount: 0, realignedCount: 0, repairedCount: 0, badge: '', fromCache: false };
    }
    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    if (!aiCfg.apiKey) {
      return {
        ok: false,
        hasKey: false,
        translations: [],
        badge: 'بدون کلید AI',
        error: 'کلید API هوش مصنوعی ثبت نشده است. از پاپ‌آپ اکستنشن یا سایت کلید خود را وارد کنید.'
      };
    }

    const videoId = String((opts && opts.videoId) || '').trim();
    const forceRefresh = Boolean(opts && opts.forceRefresh);
    const cacheKey = `v2::${videoId}::${aiCfg.provider}::${aiCfg.model}::${cleanList.length}`;
    if (videoId && !forceRefresh) {
      const cached = await getPermanentWholeVideoAi(videoId, cleanList, cacheKey);
      if (cached) {
        return cached;
      }
    }

    // Deduplicate identical lines within the video so each unique line is sent only once
    const uniqueLines = [];
    const seen = new Map();
    const originToUnique = [];
    let duplicateCount = 0;
    for (let i = 0; i < cleanList.length; i++) {
      const line = cleanList[i];
      if (!line) {
        originToUnique.push(-1);
        continue;
      }
      const dk = line.toLowerCase();
      if (seen.has(dk)) {
        originToUnique.push(seen.get(dk));
        duplicateCount += 1;
      } else {
        const uid = uniqueLines.length;
        seen.set(dk, uid);
        uniqueLines.push({ index: uid, text: line });
        originToUnique.push(uid);
      }
    }

    // Pack into zero-drift anchored batches (1 request for typical 5–10 min videos)
    const batches = [];
    let current = [];
    let currentChars = 0;
    for (const item of uniqueLines) {
      const anchor = buildCueAnchor(item.text);
      const cost = String(item.index).length + 2 + anchor.length + 2 + item.text.length + 1;
      if (current.length >= ONE_SHOT_MAX_LINES || (current.length > 0 && currentChars + cost > ONE_SHOT_MAX_CHARS)) {
        batches.push(current);
        current = [];
        currentChars = 0;
      }
      current.push(item);
      currentChars += cost;
    }
    if (current.length > 0) batches.push(current);

    const uniqueTranslations = {};
    const startedAt = Date.now();
    let apiCallsUsed = 0;
    let realignedCount = 0;
    let repairedCount = 0;
    let lastBadge = aiCfg.badge;

    for (const batch of batches) {
      const prompt = buildOneShotAnchorPrompt(batch, sourceLang, targetLang);
      const maxTokens = Math.min(8192, Math.max(800, batch.length * 64));
      const aiRes = await invokeAiFromExtension(prompt, {
        expectJson: false,
        temperature: 0.15,
        maxTokens,
        timeoutMs: 65000,
        systemPrompt:
          'You are a precision time-synced subtitle translator. NEVER borrow words from the next line or merge adjacent cues. Output strictly ID||ANCHOR||translation lines verbatim with zero commentary.'
      }, aiCfg);

      if (!aiRes.ok) {
        return {
          ok: false,
          hasKey: true,
          translations: [],
          badge: aiRes.badge || aiCfg.badge,
          error: aiRes.error || 'خطا در دریافت ترجمه یکجا از AI.'
        };
      }
      apiCallsUsed += 1;
      lastBadge = aiRes.badge || lastBadge;
      const parsed = parseAnchoredOneShotResponse(aiRes.text, batch);
      realignedCount += parsed.realignedCount;
      for (const [k, v] of Object.entries(parsed.translations)) {
        const uid = Number(k);
        if (Number.isInteger(uid) && v) {
          uniqueTranslations[uid] = v;
        }
      }
    }

    // Targeted single repair pass ONLY for missing or bloated short-fragment lines
    const repairQueue = findLinesNeedingRepair(cleanList, originToUnique, uniqueLines, uniqueTranslations);
    if (repairQueue.length > 0 && repairQueue.length <= MAX_REPAIR_ITEMS) {
      const repairPrompt = buildRepairBatchPrompt(repairQueue, sourceLang, targetLang);
      const repairMaxTokens = Math.min(4096, Math.max(400, repairQueue.length * 56));
      const repairRes = await invokeAiFromExtension(repairPrompt, {
        expectJson: false,
        temperature: 0.1,
        maxTokens: repairMaxTokens,
        timeoutMs: 45000,
        systemPrompt:
          'Repair only the requested subtitle fragments without borrowing words from surrounding context. Output strictly ID||ANCHOR||translation lines.'
      }, aiCfg);
      if (repairRes && repairRes.ok) {
        apiCallsUsed += 1;
        lastBadge = repairRes.badge || lastBadge;
        const repairParsed = parseAnchoredOneShotResponse(
          repairRes.text,
          repairQueue.map((q) => ({ index: q.index, text: q.text }))
        );
        for (const item of repairQueue) {
          const candidate = repairParsed.translations[item.index];
          if (!candidate) continue;
          const prevVal = uniqueTranslations[item.index] || '';
          if (item.reason === 'missing' || candidate.length < prevVal.length) {
            uniqueTranslations[item.index] = candidate;
            repairedCount += 1;
          }
        }
      }
    }

    const translations = originToUnique.map((uid) => (uid >= 0 ? (uniqueTranslations[uid] || '') : ''));
    const translatedCount = translations.filter(Boolean).length;
    if (translatedCount === 0) {
      return {
        ok: false,
        hasKey: true,
        translations: [],
        badge: lastBadge,
        error: 'پاسخ AI قابل تفکیک به خطوط زیرنویس نبود. مدل دیگری امتحان کنید.'
      };
    }

    translations.forEach((tr, i) => {
      if (tr && cleanList[i] && isValidPersianTranslation(tr, cleanList[i])) {
        sentenceCache.set(`ai:v2:${aiCfg.provider}:${aiCfg.model}:${sourceLang}:${targetLang}:${cleanList[i]}`, tr);
      }
    });

    const result = {
      ok: true,
      translations,
      badge: lastBadge,
      apiCallsUsed,
      translatedCount,
      totalLines: cleanList.length,
      dedupSavedCount: duplicateCount,
      realignedCount,
      repairedCount,
      latencyMs: Date.now() - startedAt,
      fromCache: false
    };
    if (videoId) {
      wholeVideoAiCache.set(cacheKey, result);
      await savePermanentWholeVideoAi(videoId, cleanList, result);
    }
    return result;
  }

  async function translateBatchWithAi(list, sourceLang = 'en', targetLang = 'fa', allowAi = false) {
    const cleanList = (Array.isArray(list) ? list : []).map((t) => String(t || '').trim());
    if (!cleanList.length) return [];
    if (allowAi) {
      const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
      const aiCfg = resolveEffectiveAiConfig(settings);
      if (aiCfg.apiKey && aiCfg.enabledForSubtitles && cleanList.length > 1) {
        const whole = await translateWholeVideoWithAi(cleanList, sourceLang, targetLang, {});
        if (whole.ok && Array.isArray(whole.translations) && whole.translations.length === cleanList.length) {
          return whole.translations;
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
    const cachedWord = await wordCache.getAsync(cacheKey);
    if (cachedWord !== undefined) return cachedWord;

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
      contextSentence ? translateSentence(contextSentence, sourceLang, targetLang, false) : Promise.resolve('')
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
        extraEnExamples.map((enEx) => translateSentence(enEx, sourceLang, targetLang, false).catch(() => ''))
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

  const hoverCache = createPersistentCache('hover', 600);
  async function quickHoverLookup(word, phrase, sourceLang = 'en', targetLang = 'fa') {
    const cleanWord = String(word || '').trim().toLowerCase();
    const cleanPhrase = String(phrase || '').trim();
    const key = `${sourceLang}:${targetLang}:${cleanWord}|${cleanPhrase.toLowerCase()}`;
    const cachedHover = await hoverCache.getAsync(key);
    if (cachedHover !== undefined) return cachedHover;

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
      const fallback = await translateSentence(queryText, sourceLang, targetLang, false);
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
  const aiExplainCache = createPersistentCache('ai_explain', 300);

  async function analyzeContextualAi(wordOrPhrase, contextSentence = '', sourceLang = 'en', targetLang = 'fa') {
    const clean = String(wordOrPhrase || '').trim().toLowerCase();
    const cleanCtx = String(contextSentence || '').trim();
    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    const cacheKey = `${clean}::${cleanCtx.slice(0, 64)}::${aiCfg.apiKey ? `${aiCfg.provider}:${aiCfg.model}` : 'nokey'}`;
    const cachedAi = await aiExplainCache.getAsync(cacheKey);
    if (cachedAi !== undefined) return cachedAi;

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
   * Pro AI Flashcard Designer for YouTube Extension (single JSON call with Preview & Confirm).
   */
  async function designFlashcardWithAi(wordOrPhrase, contextSentence = '', contextTranslation = '', videoTitle = '') {
    const clean = String(wordOrPhrase || '').trim().toLowerCase();
    if (!clean) {
      return { ok: false, error: 'کلمه‌ای برای ساخت فلش‌کارت انتخاب نشده است.' };
    }
    const cleanCtx = String(contextSentence || '').trim();
    const cleanCtxFa = String(contextTranslation || '').trim();
    const cleanTitle = String(videoTitle || '').trim();

    const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
    const aiCfg = resolveEffectiveAiConfig(settings);
    if (!aiCfg.apiKey) {
      return {
        ok: false,
        error: 'کلید API هوش مصنوعی ثبت نشده است. از دکمه تنظیمات AI در بالای دیکشنری کلید خود را وارد کنید.'
      };
    }

    const prompt = `You are a world-class English-to-Persian lexicographer and flashcard designer for advanced language learners.
Design ONE ultra-clear, deeply accurate, beautifully organized study flashcard for the English word or phrase: "${clean}"

Context from the YouTube video:
${cleanTitle ? `- Video title: "${cleanTitle}"\n` : ''}- Subtitle sentence (EN): "${cleanCtx || clean}"
${cleanCtxFa ? `- Rough subtitle translation (fix if inaccurate): "${cleanCtxFa}"\n` : ''}
CRITICAL ACCURACY RULES:
- Prioritize the TRUE contextual meaning in that exact sentence.
- Write natural, fluent modern Persian (فارسی روان و دقیق، نه تحت‌اللفظی).
- Include ALL important distinct meanings grouped by part of speech.
- Give 2–3 natural everyday English example sentences with accurate Persian translations.

Return ONLY valid JSON with these exact keys:
{
  "lemma": "base dictionary form",
  "phonetic": "IPA transcription",
  "cefr": "A1 | A2 | B1 | B2 | C1 | C2",
  "registerFa": "لحن و سطح کاربرد (مثلاً: روزمره / نیمه‌رسمی / عامیانه)",
  "primaryMeaningFa": "دقیق‌ترین معنی فارسی دقیقاً در همین جمله (۱ تا ۴ کلمه)",
  "contextualNuanceFa": "توضیح کوتاه و شفاف درباره بار معنایی در این دیالوگ",
  "englishDefinition": "Concise learner-friendly English definition",
  "contextSentenceFa": "ترجمه روان و طبیعی کل جمله زیرنویس به فارسی",
  "posEntries": [{ "pos": "noun/verb/adj/idiom", "terms": ["معنی اول", "معنی دوم"] }],
  "examples": [{ "en": "Natural example sentence", "fa": "ترجمه فارسی روان", "contextTag": "روزمره" }],
  "collocations": [{ "phrase": "natural collocation", "meaningFa": "معنی فارسی" }],
  "synonyms": ["syn1", "syn2"],
  "antonyms": ["ant1"],
  "wordFamily": ["related form (pos)"],
  "commonMistakeFa": "اشتباه رایج فارسی‌زبانان با این کلمه یا خالی",
  "mnemonicFa": "یک ترفند کوتاه و جذاب برای حفظ دائمی کلمه"
}`;

    const startedAt = Date.now();
    const aiRes = await invokeAiFromExtension(prompt, {
      expectJson: true,
      maxTokens: 1500,
      temperature: 0.25,
      timeoutMs: 32000,
      systemPrompt: 'Respond strictly with valid JSON containing accurate English-to-Persian flashcard fields.'
    });

    if (!aiRes.ok || !aiRes.text) {
      return { ok: false, error: aiRes.error || 'پاسخی از هوش مصنوعی دریافت نشد.' };
    }

    const parsed = parseJsonSafeFromAi(aiRes.text, false);
    if (!parsed || typeof parsed !== 'object' || !String(parsed.primaryMeaningFa || parsed.translationFa || '').trim()) {
      return { ok: false, error: 'خروجی AI برای ساخت فلش‌کارت قابل خواندن نبود. لطفاً دوباره امتحان کنید.' };
    }

    const primaryMeaningFa = String(parsed.primaryMeaningFa || parsed.translationFa).trim();
    const posGroups = Array.isArray(parsed.posEntries)
      ? parsed.posEntries
          .filter((p) => p && Array.isArray(p.terms) && p.terms.length > 0)
          .slice(0, 5)
          .map((p) => ({ pos: String(p.pos || 'word').trim(), terms: p.terms.map((t) => String(t).trim()).filter(Boolean).slice(0, 6) }))
      : [{ pos: clean.includes(' ') ? 'phrase' : 'word', terms: [primaryMeaningFa] }];

    const examples = Array.isArray(parsed.examples)
      ? parsed.examples
          .filter((e) => e && String(e.en || '').trim())
          .slice(0, 4)
          .map((e) => ({
            en: String(e.en).trim(),
            fa: String(e.fa || '').trim(),
            contextTag: String(e.contextTag || '').trim(),
            source: 'Corpus'
          }))
      : [];

    const collocations = Array.isArray(parsed.collocations)
      ? parsed.collocations
          .slice(0, 5)
          .map((c) => typeof c === 'string'
            ? { phrase: c.trim(), meaningFa: '' }
            : { phrase: String(c?.phrase || '').trim(), meaningFa: String(c?.meaningFa || '').trim() })
          .filter((c) => c.phrase)
      : [];

    return {
      ok: true,
      data: {
        word: clean,
        lemma: String(parsed.lemma || clean).trim().toLowerCase() || clean,
        phonetic: String(parsed.phonetic || `/${clean}/`).trim(),
        cefr: String(parsed.cefr || 'B2').trim().toUpperCase(),
        registerFa: String(parsed.registerFa || '').trim(),
        primaryMeaningFa,
        contextualNuanceFa: String(parsed.contextualNuanceFa || '').trim(),
        englishDefinition: String(parsed.englishDefinition || '').trim(),
        contextSentenceEn: cleanCtx,
        contextSentenceFa: String(parsed.contextSentenceFa || cleanCtxFa).trim(),
        posGroups,
        examples,
        collocations,
        synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms.map((s) => String(s).trim()).filter(Boolean).slice(0, 5) : [],
        antonyms: Array.isArray(parsed.antonyms) ? parsed.antonyms.map((s) => String(s).trim()).filter(Boolean).slice(0, 4) : [],
        wordFamily: Array.isArray(parsed.wordFamily) ? parsed.wordFamily.map((s) => String(s).trim()).filter(Boolean).slice(0, 5) : [],
        commonMistakeFa: String(parsed.commonMistakeFa || '').trim(),
        mnemonicFa: String(parsed.mnemonicFa || '').trim(),
        aiBadge: aiRes.badge || aiCfg.badge || 'AI',
        latencyMs: Date.now() - startedAt,
        generatedAt: Date.now()
      }
    };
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
    ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (!message || !message.type) return false;

      const isInternal = isInternalExtensionSender(sender);
      const isYouTube = isTrustedYouTubeSender(sender);
      const isBridge = isTrustedBridgeSender(sender);
      const isBridgeMsg =
        message.type === 'LT_WEB_BRIDGE_PULL' ||
        message.type === 'LT_WEB_BRIDGE_PUSH' ||
        message.type === 'LT_WEB_BRIDGE_DELETE_CARDS';

      if (isBridgeMsg) {
        if (!isInternal && !isBridge) {
          sendResponse({ ok: false, error: 'Unauthorized bridge origin' });
          return false;
        }
      } else if (!isInternal && !isYouTube) {
        sendResponse({ ok: false, error: 'Unauthorized message sender' });
        return false;
      }

      (async () => {
        try {
          switch (message.type) {
            case 'LT_TRANSLATE_SENTENCE': {
              const translation = await translateSentence(
                message.text,
                message.sourceLang || 'en',
                message.targetLang || 'fa',
                Boolean(message.allowAi)
              );
              sendResponse({ ok: true, translation });
              break;
            }

            case 'LT_TRANSLATE_BATCH': {
              const list = Array.isArray(message.texts) ? message.texts : [];
              const translations = await translateBatchWithAi(
                list,
                message.sourceLang || 'en',
                message.targetLang || 'fa',
                Boolean(message.allowAi)
              );
              sendResponse({ ok: true, translations });
              break;
            }

            case 'LT_GET_WHOLE_VIDEO_AI': {
              const videoId = String(message.videoId || '').trim();
              const list = Array.isArray(message.texts) ? message.texts.map((t) => sanitizeLineForBatch(t)) : [];
              if (!videoId || !list.length) {
                sendResponse({ ok: false, found: false });
                break;
              }
              const settings = globalThis.LTDatabase ? await globalThis.LTDatabase.getSettings() : {};
              const aiCfg = resolveEffectiveAiConfig(settings);
              const legacyKey = `v2::${videoId}::${aiCfg.provider}::${aiCfg.model}::${list.length}`;
              const saved = await getPermanentWholeVideoAi(videoId, list, legacyKey);
              if (saved) {
                sendResponse(Object.assign({}, saved, { ok: true, found: true }));
              } else {
                sendResponse({ ok: true, found: false });
              }
              break;
            }

            case 'LT_TRANSLATE_WHOLE_VIDEO_AI': {
              const list = Array.isArray(message.texts) ? message.texts : [];
              const wholeRes = await translateWholeVideoWithAi(
                list,
                message.sourceLang || 'en',
                message.targetLang || 'fa',
                {
                  videoId: message.videoId || '',
                  forceRefresh: Boolean(message.forceRefresh)
                }
              );
              sendResponse(wholeRes);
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

            case 'LT_DESIGN_AI_FLASHCARD': {
              const cardRes = await designFlashcardWithAi(
                message.word,
                message.contextSentence || '',
                message.contextTranslation || '',
                message.videoTitle || ''
              );
              sendResponse(cardRes);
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
              const [cards, cloudAccount, settings, deletedCards] = await Promise.all([
                globalThis.LTDatabase.getAllCards(),
                globalThis.LTDatabase.getCloudAccount(),
                globalThis.LTDatabase.getSettings(),
                globalThis.LTDatabase.getDeletedCards ? globalThis.LTDatabase.getDeletedCards() : Promise.resolve({})
              ]);
              const rawAi = (settings && settings.aiConfig) || null;
              const allowSecret = Boolean(message.includeSecret) && (isInternal || isBridge);
              const safeAiConfig = rawAi
                ? {
                    provider: rawAi.provider || 'openrouter',
                    baseUrl: rawAi.baseUrl || '',
                    model: rawAi.model || '',
                    enabledForSubtitles: rawAi.enabledForSubtitles !== false,
                    enabledForDictionary: rawAi.enabledForDictionary !== false,
                    verified: Boolean(rawAi.verified),
                    hasApiKey: Boolean(rawAi.apiKey),
                    ...(allowSecret && rawAi.apiKey ? { apiKey: rawAi.apiKey } : {})
                  }
                : null;
              const resp = {
                ok: true,
                cards,
                deletedCards: deletedCards || {},
                cloudAccount,
                hasAiKey: Boolean((rawAi && rawAi.apiKey) || (settings && settings.geminiApiKey)),
                aiConfig: safeAiConfig
              };
              if (allowSecret && settings && settings.geminiApiKey) {
                resp.geminiApiKey = settings.geminiApiKey;
              }
              sendResponse(resp);
              break;
            }

            case 'LT_WEB_BRIDGE_DELETE_CARDS': {
              const keys = Array.isArray(message.keys) ? message.keys : [];
              let deletedCount = 0;
              if (keys.length > 0 && globalThis.LTDatabase.deleteCardsBatch) {
                deletedCount = await globalThis.LTDatabase.deleteCardsBatch(keys, message.deletedAt || Date.now());
              }
              sendResponse({ ok: true, deletedCount });
              break;
            }

            case 'LT_WEB_BRIDGE_PUSH': {
              const hasIncomingCards = Array.isArray(message.cards) && message.cards.length > 0;
              const hasIncomingDeleted = message.deletedCards && typeof message.deletedCards === 'object' && Object.keys(message.deletedCards).length > 0;
              if ((hasIncomingCards || hasIncomingDeleted) && globalThis.LTDatabase.mergeWebsiteCards) {
                await globalThis.LTDatabase.mergeWebsiteCards(
                  Array.isArray(message.cards) ? message.cards : [],
                  message.deletedCards || null
                );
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
