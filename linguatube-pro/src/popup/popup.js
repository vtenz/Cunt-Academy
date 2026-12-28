/**
 * Cunt Academy v4.7 — Compact Toolbar Popup Controller (`src/popup/popup.js`)
 * Provides:
 * 1. Authentic AnkiDroid SM-2 & 5-Box Leitner Flashcard Review right in the browser corner popup
 * 2. Inline Back-of-Card Customization (Edit Persian Meaning & Personal Notes)
 * 3. Quick Word/Phrase Adder + Saved Vocabulary Search
 * 4. Direct Website Link at the bottom + Cloud Account Sync
 */
(function () {
  'use strict';

  const Constants = globalThis.LTConstants;
  const Database = globalThis.LTDatabase;
  const ext = Constants && Constants.getExtApi ? Constants.getExtApi() : (typeof browser !== 'undefined' ? browser : null);

  const DEFAULT_WEBSITE_URL = 'https://cunt-academy.netlify.app/';

  const DEMO_SEED_CARDS = [
    {
      id: 'going through',
      word: 'going through',
      lemma: 'go through',
      type: 'phrase',
      pos: 'phrasal verb',
      phonetic: '/ˈɡoʊɪŋ θruː/',
      translation: 'پشت سر گذاشتن، تجربه کردن، بررسی کردن',
      customNotes: 'فعل عبارتی پرتکرار در مکالمات روزمره و ویدیوها',
      contextSentence: 'We are going through a revolution right now with most people learning faster.',
      contextTranslation: 'ما همین الان در حال پشت سر گذاشتن یک انقلاب هستیم و اکثر مردم سریع‌تر یاد می‌گیرند.',
      aiExplanation: 'نقش دستوری: phrasal verb — معنی دقیق در این دیالوگ: «پشت سر گذاشتن / تجربه کردن یک دوره»',
      cefr: 'B1',
      freqTag: 'tag 2k',
      status: 'learning',
      ankiState: 'new',
      intervalDays: 0,
      box: 1,
      leitnerBox: 1,
      easeFactor: 2.5,
      nextReviewAt: Date.now() - 60000
    },
    {
      id: 'revolution',
      word: 'revolution',
      lemma: 'revolution',
      type: 'word',
      pos: 'noun',
      phonetic: '/ˌrevəˈluːʃən/',
      translation: 'انقلاب، دگرگونی بنیادین، تحول عظیم',
      customNotes: '',
      contextSentence: 'We are going through a revolution right now.',
      contextTranslation: 'ما همین الان در حال تجربه یک تحول عظیم هستیم.',
      aiExplanation: 'نقش دستوری: noun (سطح B1 • tag 2k) — به معنی تحول بنیادین در فناوری یا جامعه',
      cefr: 'B1',
      freqTag: 'tag 2k',
      status: 'learning',
      ankiState: 'learning',
      intervalDays: 1,
      box: 2,
      leitnerBox: 2,
      easeFactor: 2.5,
      nextReviewAt: Date.now() - 30000
    },
    {
      id: 'come up with',
      word: 'come up with',
      lemma: 'come up with',
      type: 'phrase',
      pos: 'phrasal verb',
      phonetic: '/kʌm ʌp wɪð/',
      translation: 'ابداع کردن، به ذهن رسیدن، ارائه دادن (ایده/راه‌حل)',
      customNotes: 'معمولاً همراه با an idea / a prompt / a plan می‌آید',
      contextSentence: 'When you come up with a detailed prompt, this resilient generator creates art.',
      contextTranslation: 'وقتی یک پرامپت دقیق ابداع می‌کنید، این مولد مقاوم هنر خلق می‌کند.',
      aiExplanation: 'نقش دستوری: phrasal verb — ارائه کردن یا خلق یک ایده یا راه‌حل جدید',
      cefr: 'B2',
      freqTag: 'tag 3k',
      status: 'learning',
      ankiState: 'review',
      intervalDays: 4,
      box: 3,
      leitnerBox: 3,
      easeFactor: 2.5,
      nextReviewAt: Date.now() - 10000
    }
  ];

  const state = {
    activeTab: 'review',
    cards: [],
    selectedBoxFilter: 'due', // 'due' | 'cram' | 1 | 2 | 3 | 4 | 5 | 6
    currentCardIndex: 0,
    isAnswerShown: false,
    isEditingBack: false,
    searchQuery: '',
    websiteUrl: DEFAULT_WEBSITE_URL,
    cloudAccount: null,
    geminiApiKey: '',
    aiConfig: {
      provider: 'openrouter',
      apiKey: '',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'google/gemini-2.5-flash',
      enabledForSubtitles: true,
      enabledForDictionary: true,
      verified: false
    }
  };

  function getAiPreset(provider) {
    const presets = (Constants && Constants.AI_PROVIDER_PRESETS) || {};
    return presets[provider] || presets.openrouter || {
      label: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      defaultModel: 'google/gemini-2.5-flash',
      placeholder: 'sk-or-v1-...'
    };
  }

  function formatAiBadge(aiCfg) {
    if (!aiCfg || !String(aiCfg.apiKey || '').trim()) return '';
    const preset = getAiPreset(aiCfg.provider);
    const rawModel = String(aiCfg.model || preset.defaultModel || '').trim();
    const shortModel = rawModel.includes('/') ? rawModel.split('/').pop() : rawModel;
    return shortModel ? `${preset.label} · ${shortModel}` : preset.label;
  }

  function syncAiFormInputs(aiCfg) {
    const providerEl = document.getElementById('popup-ai-provider-select');
    const keyEl = document.getElementById('popup-gemini-key-input');
    const modelEl = document.getElementById('popup-ai-model-input');
    const baseUrlEl = document.getElementById('popup-ai-baseurl-input');
    const subToggle = document.getElementById('popup-ai-sub-toggle');
    const dictToggle = document.getElementById('popup-ai-dict-toggle');
    const preset = getAiPreset(aiCfg.provider || 'openrouter');

    if (providerEl) providerEl.value = aiCfg.provider || 'openrouter';
    if (keyEl) {
      keyEl.value = aiCfg.apiKey || '';
      keyEl.placeholder = preset.placeholder || 'sk-... / AIzaSy...';
    }
    if (modelEl) {
      modelEl.value = aiCfg.model || preset.defaultModel || '';
      modelEl.placeholder = preset.defaultModel || 'Model name';
    }
    if (baseUrlEl) {
      baseUrlEl.value = aiCfg.baseUrl || preset.baseUrl || '';
      baseUrlEl.placeholder = preset.baseUrl || 'https://api.example.com/v1';
    }
    if (subToggle) subToggle.checked = aiCfg.enabledForSubtitles !== false;
    if (dictToggle) dictToggle.checked = aiCfg.enabledForDictionary !== false;
  }

  function sendExtRuntimeMsg(message) {
    if (!ext || !ext.runtime || typeof ext.runtime.sendMessage !== 'function') {
      return Promise.resolve({ ok: false, error: 'ارتباط با background اکستنشن برقرار نشد.' });
    }
    return new Promise((resolve) => {
      let settled = false;
      try {
        const maybePromise = ext.runtime.sendMessage(message, (resp) => {
          if (!settled) {
            settled = true;
            resolve(resp || { ok: false });
          }
        });
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise
            .then((resp) => {
              if (!settled) {
                settled = true;
                resolve(resp || { ok: false });
              }
            })
            .catch((err) => {
              if (!settled) {
                settled = true;
                resolve({ ok: false, error: String((err && err.message) || err || 'خطای ارتباط با اکستنشن') });
              }
            });
        }
      } catch (err) {
        if (!settled) {
          settled = true;
          resolve({ ok: false, error: String((err && err.message) || err || 'خطای ارتباط با اکستنشن') });
        }
      }
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function speakText(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch (_e) {
      // ignore
    }
  }

  async function loadAllState() {
    let cards = await Database.getAllCards();
    if (!cards || cards.length === 0) {
      for (const item of DEMO_SEED_CARDS) {
        await Database.saveCard(item);
      }
      cards = await Database.getAllCards();
    }
    state.cards = cards;
    state.cloudAccount = await Database.getCloudAccount();
    const settings = await Database.getSettings();
    if (settings && settings.publicWebsiteUrl && !settings.publicWebsiteUrl.includes('run.app')) {
      state.websiteUrl = settings.publicWebsiteUrl;
    } else {
      state.websiteUrl = DEFAULT_WEBSITE_URL;
    }
    const rawAi = (settings && settings.aiConfig && typeof settings.aiConfig === 'object') ? settings.aiConfig : {};
    const legacyKey = (settings && settings.geminiApiKey) ? String(settings.geminiApiKey).trim() : '';
    const effectiveProvider = rawAi.provider || (legacyKey && !rawAi.apiKey ? 'gemini' : 'openrouter');
    const preset = getAiPreset(effectiveProvider);
    state.aiConfig = {
      provider: effectiveProvider,
      apiKey: String(rawAi.apiKey !== undefined ? rawAi.apiKey : legacyKey).trim(),
      baseUrl: String(rawAi.baseUrl || preset.baseUrl || '').trim(),
      model: String(rawAi.model || preset.defaultModel || '').trim(),
      enabledForSubtitles: rawAi.enabledForSubtitles !== false,
      enabledForDictionary: rawAi.enabledForDictionary !== false,
      verified: Boolean(rawAi.verified && String(rawAi.apiKey || legacyKey).trim())
    };
    state.geminiApiKey = state.aiConfig.apiKey;
    syncAiFormInputs(state.aiConfig);
    const keyStatusEl = document.getElementById('popup-gemini-key-status');
    if (keyStatusEl) {
      if (state.aiConfig.apiKey) {
        const badge = formatAiBadge(state.aiConfig);
        keyStatusEl.textContent = state.aiConfig.verified
          ? `متصل و تاییدشده به ${badge} — فعال برای ترجمه زیرنویس و دیکشنری.`
          : `کلید ${badge} ذخیره شده است؛ برای تایید دکمه «تست و ذخیره اتصال AI» را بزنید.`;
      } else {
        keyStatusEl.textContent = 'کلید API ثبت نشده است. تا زمانی که کلید وارد نکنید از دیکشنری/ترجمه رایگان استفاده می‌شود.';
      }
    }
    await updateFooterWebsiteLink();
    updateCloudHeaderBadge();
    renderAll();
  }

  async function buildSyncedWebsiteUrl() {
    const base = (state.websiteUrl || DEFAULT_WEBSITE_URL).replace(/#.*$/, '').replace(/\/?$/, '/');
    if (Database.generatePopupSyncToken) {
      try {
        const syncToken = await Database.generatePopupSyncToken();
        if (syncToken) {
          return `${base}#ca_sync=${encodeURIComponent(syncToken)}`;
        }
      } catch (_e) {
        // fallback to base URL
      }
    }
    return base;
  }

  async function updateFooterWebsiteLink() {
    const linkEl = document.getElementById('popup-open-website-link');
    const inputEl = document.getElementById('popup-site-url-input');
    const syncedHref = await buildSyncedWebsiteUrl();
    if (linkEl) linkEl.href = syncedHref;
    if (inputEl && (!inputEl.value || inputEl.value.includes('run.app'))) {
      inputEl.value = state.websiteUrl || DEFAULT_WEBSITE_URL;
    }
  }

  function updateCloudHeaderBadge() {
    const labelEl = document.getElementById('popup-cloud-label');
    const statusBox = document.getElementById('popup-cloud-status-box');
    const hasAi = Boolean(state.aiConfig && state.aiConfig.apiKey);
    const aiBadge = hasAi ? ` • ${getAiPreset(state.aiConfig.provider).label}` : '';
    if (state.cloudAccount && state.cloudAccount.email) {
      if (labelEl) labelEl.textContent = `${state.cloudAccount.email.split('@')[0]}${aiBadge}`;
      if (statusBox) {
        statusBox.textContent = `متصل به: ${state.cloudAccount.email} (${state.cards.length} کارت آماده سینک با سایت)`;
      }
    } else {
      if (labelEl) labelEl.textContent = hasAi ? `سینک${aiBadge}` : 'سینک / AI';
      if (statusBox) {
        statusBox.textContent = `آماده اتصال — جیمیل، کد اتصال سایت یا کلید AI دلخواه خود را وارد کنید (${state.cards.length} کارت).`;
      }
    }
  }

  function getFilteredReviewQueue() {
    const now = Date.now();
    const activeCards = state.cards.filter((c) => c.status !== 'ignored');

    if (state.selectedBoxFilter === 'cram') {
      return activeCards;
    }
    if (typeof state.selectedBoxFilter === 'number') {
      return activeCards.filter((c) => Number(c.box || c.leitnerBox || 1) === state.selectedBoxFilter);
    }
    // Default: 'due' (AnkiDroid cards due right now)
    return activeCards
      .filter((c) => (c.nextReviewAt || 0) <= now)
      .sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
  }

  function renderAll() {
    const now = Date.now();
    const activeCards = state.cards.filter((c) => c.status !== 'ignored');
    const dueCards = activeCards.filter((c) => (c.nextReviewAt || 0) <= now);
    let newCount = 0;
    let learningCount = 0;
    let reviewCount = 0;
    for (const c of dueCards) {
      const explicitState = c.ankiState;
      if (explicitState === 'learning' || explicitState === 'relearning') {
        learningCount += 1;
      } else if ((explicitState || 'new') === 'new' || Number(c.reviewCount || 0) === 0) {
        newCount += 1;
      } else {
        reviewCount += 1;
      }
    }
    const masteredCount = activeCards.filter((c) => Number(c.box || c.leitnerBox || 1) >= 5 || c.status === 'known').length;

    document.getElementById('tab-due-badge').textContent = String(dueCards.length);
    document.getElementById('tab-total-badge').textContent = String(state.cards.length);
    document.getElementById('count-new').textContent = String(newCount);
    document.getElementById('count-learning').textContent = String(learningCount);
    document.getElementById('count-review').textContent = String(reviewCount);
    document.getElementById('count-mastered').textContent = String(masteredCount);

    renderMiniLeitnerBar(activeCards, dueCards.length);
    renderReviewStage();
    renderLeitnerBoxesTab(activeCards);
    renderSavedWordsTab();
  }

  function renderMiniLeitnerBar(activeCards, dueCount) {
    const bar = document.getElementById('mini-leitner-filter-bar');
    if (!bar) return;

    const boxCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    for (const c of activeCards) {
      const b = Math.min(6, Math.max(1, Number(c.box || c.leitnerBox || 1)));
      boxCounts[b] = (boxCounts[b] || 0) + 1;
    }

    const items = [
      { key: 'due', label: `⚡ موعد امروز (${dueCount})` },
      { key: 1, label: `جعبه ۱ (${boxCounts[1]})` },
      { key: 2, label: `جعبه ۲ (${boxCounts[2]})` },
      { key: 3, label: `جعبه ۳ (${boxCounts[3]})` },
      { key: 4, label: `جعبه ۴ (${boxCounts[4]})` },
      { key: 5, label: `جعبه ۵ (${boxCounts[5]})` },
      { key: 6, label: `★ تثبیت‌شده (${boxCounts[6]})` }
    ];

    bar.innerHTML = items
      .map(
        (it) =>
          `<button type="button" class="ca-mini-box-chip ${state.selectedBoxFilter === it.key ? 'active' : ''}" data-box-filter="${it.key}">${escapeHtml(it.label)}</button>`
      )
      .join('');

    bar.querySelectorAll('[data-box-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.getAttribute('data-box-filter');
        state.selectedBoxFilter = raw === 'due' || raw === 'cram' ? raw : Number(raw);
        state.currentCardIndex = 0;
        state.isAnswerShown = false;
        state.isEditingBack = false;
        renderAll();
      });
    });
  }

  function getRichBackDataForCard(card) {
    const localHit = Constants && typeof Constants.lookupInstantLocalMultiPos === 'function'
      ? Constants.lookupInstantLocalMultiPos(card.word)
      : null;

    const posGroups = (Array.isArray(card.posGroups) && card.posGroups.length > 0)
      ? card.posGroups
      : (localHit && Array.isArray(localHit.posGroups) && localHit.posGroups.length > 0)
        ? localHit.posGroups
        : [{ pos: card.pos || 'word', meanings: [card.translation || card.word] }];

    const usageExamples = [];
    if (card.contextSentence) {
      usageExamples.push({
        en: card.contextSentence,
        fa: card.contextTranslation || ''
      });
    }
    if (Array.isArray(card.tatoebaExamples)) {
      for (const ex of card.tatoebaExamples) {
        if (ex && ex.en && !usageExamples.some((u) => u.en.toLowerCase() === ex.en.toLowerCase())) {
          usageExamples.push({ en: ex.en, fa: ex.fa || '' });
        }
      }
    }
    if (usageExamples.length < 2 && localHit && Array.isArray(localHit.tatoebaExamples)) {
      for (const ex of localHit.tatoebaExamples) {
        if (ex && ex.en && !usageExamples.some((u) => u.en.toLowerCase() === ex.en.toLowerCase())) {
          usageExamples.push({ en: ex.en, fa: ex.fa || '' });
        }
      }
    }

    return {
      posGroups: posGroups.slice(0, 4),
      usageExamples: usageExamples.slice(0, 3)
    };
  }

  function renderReviewStage() {
    const stage = document.getElementById('popup-card-stage');
    if (!stage) return;

    const queue = getFilteredReviewQueue();
    if (queue.length === 0) {
      stage.innerHTML = `
        <div class="ca-empty-stage">
          <div class="ca-empty-title">🎉 تمام کارت‌های این بخش مرور شدند!</div>
          <p class="ca-empty-sub">
            طبق الگوریتم AnkiDroid SM-2، کارت‌های پاسخ داده‌شده به روزهای آینده (1d, 4d, 10d...) منتقل شدند تا حافظه بلندمدت شما تقویت شود.
          </p>
          <button type="button" id="popup-start-cram-btn" class="ca-show-answer-btn">
            🔄 مرور آزاد همه کارت‌ها (${state.cards.length} کارت)
          </button>
        </div>
      `;
      stage.querySelector('#popup-start-cram-btn')?.addEventListener('click', () => {
        state.selectedBoxFilter = 'cram';
        state.currentCardIndex = 0;
        state.isAnswerShown = false;
        renderAll();
      });
      return;
    }

    if (state.currentCardIndex >= queue.length) {
      state.currentCardIndex = 0;
    }
    const card = queue[state.currentCardIndex];
    const boxNum = Math.min(6, Math.max(1, Number(card.box || card.leitnerBox || 1)));
    const intervals = Constants.computeAnkiNextIntervals(card);
    const richBack = getRichBackDataForCard(card);

    stage.innerHTML = `
      <div class="ca-flashcard">
        <div class="ca-card-top-meta">
          <span class="ca-box-tag">${boxNum === 6 ? '★ Mastered (جعبه ۶)' : `📦 جعبه لایتنر ${boxNum}`}</span>
          <span dir="ltr">${escapeHtml(card.cefr || 'B1')} • ${state.currentCardIndex + 1} / ${queue.length}</span>
        </div>

        <div class="ca-card-front">
          <div class="ca-word-row" dir="ltr">
            <strong class="ca-word-en">${escapeHtml(card.word)}</strong>
            <button type="button" class="ca-speak-btn" id="popup-speak-word-btn" title="تلفظ صوتی">🔊</button>
          </div>
          ${card.phonetic ? `<div class="ca-phonetic" dir="ltr">${escapeHtml(card.phonetic)}</div>` : ''}
          ${
            card.contextSentence
              ? `<div class="ca-context-en">"${escapeHtml(card.contextSentence)}"</div>`
              : ''
          }
        </div>

        ${
          !state.isAnswerShown
            ? `<button type="button" id="popup-show-answer-btn" class="ca-show-answer-btn">
                 👁 نمایش پشت کارت (معانی کامل + جملات کاربردی)
               </button>`
            : `
              <div class="ca-card-back">
                <div class="ca-back-header">
                  <div class="ca-meaning-fa">${escapeHtml(card.translation || card.word)}</div>
                  <button type="button" id="popup-toggle-edit-back" class="ca-edit-back-btn">✏️ ویرایش پشت کارت</button>
                </div>

                <!-- MULTI-POS MEANINGS ON CARD BACK -->
                <div style="margin:6px 0;padding:7px 9px;background:rgba(15,23,42,0.55);border:1px solid rgba(148,163,184,0.18);border-radius:9px;">
                  <div style="font-size:10px;font-weight:800;color:#94a3b8;margin-bottom:4px;">📚 معانی مختلف به تفکیک نقش دستوری:</div>
                  ${richBack.posGroups
                    .map(
                      (g) => `
                        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:2px 0;font-size:11.5px;">
                          <span dir="rtl" style="color:#f8fafc;font-weight:700;">${escapeHtml((g.meanings || []).join('، '))}</span>
                          <span dir="ltr" style="color:#34d399;font-size:10px;font-weight:800;text-transform:lowercase;flex-shrink:0;">${escapeHtml(g.pos || 'word')}</span>
                        </div>
                      `
                    )
                    .join('')}
                </div>

                ${
                  card.customNotes
                    ? `<div class="ca-notes-fa">📝 ${escapeHtml(card.customNotes)}</div>`
                    : ''
                }

                ${
                  card.aiExplanation
                    ? `<div class="ca-ai-note">✨ ${escapeHtml(card.aiExplanation)}</div>`
                    : ''
                }

                <!-- USAGE EXAMPLE SENTENCES AT BOTTOM OF FLASHCARD BACK -->
                ${
                  richBack.usageExamples.length > 0
                    ? `
                      <div style="margin:6px 0 8px;padding:7px 9px;background:rgba(30,27,75,0.45);border:1px solid rgba(139,92,246,0.25);border-radius:9px;">
                        <div style="font-size:10px;font-weight:800;color:#c4b5fd;margin-bottom:4px;">💬 جملات نمونه کاربردی با این معنی:</div>
                        ${richBack.usageExamples
                          .map(
                            (ex) => `
                              <div style="padding:3px 0;border-bottom:1px dashed rgba(148,163,184,0.12);">
                                <div dir="ltr" style="font-size:11px;color:#e2e8f0;text-align:left;line-height:1.35;">• "${escapeHtml(ex.en)}"</div>
                                ${ex.fa ? `<div dir="rtl" style="font-size:10.5px;color:#fde047;margin-top:2px;line-height:1.35;">${escapeHtml(ex.fa)}</div>` : ''}
                              </div>
                            `
                          )
                          .join('')}
                      </div>
                    `
                    : ''
                }

                ${
                  state.isEditingBack
                    ? `
                      <div class="ca-inline-edit-box">
                        <input type="text" id="popup-edit-fa-input" value="${escapeHtml(card.translation || '')}" placeholder="معنی فارسی دلخواه..." />
                        <input type="text" id="popup-edit-note-input" value="${escapeHtml(card.customNotes || '')}" placeholder="یادداشت شخصی پشت کارت..." />
                        <button type="button" id="popup-save-back-btn" class="ca-btn-emerald">💾 ذخیره تغییرات پشت کارت</button>
                      </div>
                    `
                    : ''
                }

                <div class="ca-anki-grade-grid">
                  <button type="button" class="ca-grade-btn again" data-grade="again">
                    <span class="ca-grade-ivl">&lt;10m</span>
                    <span class="ca-grade-lbl">Again</span>
                    <span class="ca-grade-fa">فراموش کردم</span>
                  </button>
                  <button type="button" class="ca-grade-btn hard" data-grade="hard">
                    <span class="ca-grade-ivl">${intervals.hardDays}d</span>
                    <span class="ca-grade-lbl">Hard</span>
                    <span class="ca-grade-fa">سخت بود</span>
                  </button>
                  <button type="button" class="ca-grade-btn good" data-grade="good">
                    <span class="ca-grade-ivl">${intervals.goodDays}d</span>
                    <span class="ca-grade-lbl">Good</span>
                    <span class="ca-grade-fa">خوب بلدم</span>
                  </button>
                  <button type="button" class="ca-grade-btn easy" data-grade="easy">
                    <span class="ca-grade-ivl">${intervals.easyDays}d</span>
                    <span class="ca-grade-lbl">Easy</span>
                    <span class="ca-grade-fa">خیلی آسان</span>
                  </button>
                </div>
              </div>
            `
        }
      </div>
    `;

    stage.querySelector('#popup-speak-word-btn')?.addEventListener('click', () => {
      speakText(card.word);
    });

    stage.querySelector('#popup-show-answer-btn')?.addEventListener('click', () => {
      state.isAnswerShown = true;
      speakText(card.word);
      renderReviewStage();
    });

    stage.querySelector('#popup-toggle-edit-back')?.addEventListener('click', () => {
      state.isEditingBack = !state.isEditingBack;
      renderReviewStage();
    });

    stage.querySelector('#popup-save-back-btn')?.addEventListener('click', async () => {
      const nextFa = stage.querySelector('#popup-edit-fa-input')?.value?.trim() || card.translation;
      const nextNote = stage.querySelector('#popup-edit-note-input')?.value?.trim() || '';
      await Database.updateCardBack(card.id || card.word, {
        translation: nextFa,
        customNotes: nextNote
      });
      state.isEditingBack = false;
      await loadAllState();
    });

    stage.querySelectorAll('[data-grade]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const grade = btn.getAttribute('data-grade');
        await Database.reviewCard(card.id || card.word, grade);
        state.isAnswerShown = false;
        state.isEditingBack = false;
        await loadAllState();
      });
    });
  }

  function renderLeitnerBoxesTab(activeCards) {
    const grid = document.getElementById('popup-leitner-boxes-grid');
    if (!grid) return;

    const boxesMeta = [
      { box: 1, title: 'جعبه ۱ — کلمات جدید و در حال یادگیری', sub: 'مرور فوری / روزانه (New & Relearning)' },
      { box: 2, title: 'جعبه ۲ — فاصله زمانی ۱ تا ۲ روز', sub: 'تثبیت اولیه در حافظه کوتاه‌مدت' },
      { box: 3, title: 'جعبه ۳ — فاصله زمانی ۴ روز', sub: 'مرور میان‌مدت AnkiDroid SM-2' },
      { box: 4, title: 'جعبه ۴ — فاصله زمانی ۸ تا ۱۰ روز', sub: 'انتقال به حافظه بلندمدت' },
      { box: 5, title: 'جعبه ۵ — فاصله زمانی ۱۶ روز', sub: 'آستانه تسلط کامل' },
      { box: 6, title: '★ جعبه ۶ — تثبیت‌شده (Mastered)', sub: 'فاصله ۳۰+ روز (کلمات سبز Known)' }
    ];

    grid.innerHTML = boxesMeta
      .map((meta) => {
        const count = activeCards.filter((c) => Number(c.box || c.leitnerBox || 1) === meta.box).length;
        return `
          <div class="ca-leitner-box-card" data-open-box="${meta.box}">
            <div>
              <div class="ca-box-info-title">${escapeHtml(meta.title)}</div>
              <div class="ca-box-info-sub">${escapeHtml(meta.sub)}</div>
            </div>
            <span class="ca-box-count-pill">${count} کارت</span>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-open-box]').forEach((row) => {
      row.addEventListener('click', () => {
        state.selectedBoxFilter = Number(row.getAttribute('data-open-box'));
        state.currentCardIndex = 0;
        state.isAnswerShown = false;
        switchTab('review');
        renderAll();
      });
    });
  }

  function renderSavedWordsTab() {
    const listEl = document.getElementById('popup-words-list');
    if (!listEl) return;

    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.cards.filter((c) => {
      if (!q) return true;
      return (
        String(c.word || '').toLowerCase().includes(q) ||
        String(c.translation || '').toLowerCase().includes(q) ||
        String(c.customNotes || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="ca-empty-sub" style="text-align:center;padding:18px 0;">کلمه‌ای یافت نشد. با دکمه + بالای پنجره کلمه جدید اضافه کنید.</div>`;
      return;
    }

    listEl.innerHTML = filtered
      .slice(0, 60)
      .map(
        (c) => `
          <div class="ca-word-item">
            <button type="button" class="ca-speak-btn" data-speak-word="${escapeHtml(c.word)}">🔊</button>
            <div class="ca-word-item-left">
              <div class="ca-word-item-en">${escapeHtml(c.word)}</div>
              <div class="ca-word-item-fa">${escapeHtml(c.translation || '')}</div>
            </div>
            <span class="ca-box-tag">B${Number(c.box || c.leitnerBox || 1)}</span>
            <button type="button" class="ca-btn-ghost" data-del-word="${escapeHtml(c.id || c.word)}" title="حذف">✕</button>
          </div>
        `
      )
      .join('');

    listEl.querySelectorAll('[data-speak-word]').forEach((btn) => {
      btn.addEventListener('click', () => speakText(btn.getAttribute('data-speak-word')));
    });

    listEl.querySelectorAll('[data-del-word]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-del-word');
        await Database.deleteCard(id);
        await loadAllState();
      });
    });
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.ca-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    document.querySelectorAll('.ca-popup-view').forEach((view) => {
      view.classList.toggle('active', view.id === `popup-view-${tabName}`);
    });
  }

  function bindEvents() {
    document.querySelectorAll('.ca-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchTab(btn.getAttribute('data-tab'));
      });
    });

    document.getElementById('popup-cloud-btn')?.addEventListener('click', () => {
      switchTab(state.activeTab === 'cloud' ? 'review' : 'cloud');
    });

    const qaBox = document.getElementById('popup-quick-add-box');
    document.getElementById('popup-add-word-toggle')?.addEventListener('click', () => {
      qaBox?.classList.toggle('hidden');
    });
    document.getElementById('qa-cancel-btn')?.addEventListener('click', () => {
      qaBox?.classList.add('hidden');
    });
    document.getElementById('qa-save-btn')?.addEventListener('click', async () => {
      const wordEn = document.getElementById('qa-word-en')?.value?.trim();
      const wordFa = document.getElementById('qa-word-fa')?.value?.trim();
      const noteFa = document.getElementById('qa-word-note')?.value?.trim() || '';
      if (!wordEn || !wordFa) return;
      await Database.saveCard({
        id: wordEn.toLowerCase(),
        word: wordEn.toLowerCase(),
        translation: wordFa,
        customNotes: noteFa,
        status: 'learning',
        ankiState: 'new',
        intervalDays: 0,
        box: 1,
        leitnerBox: 1,
        nextReviewAt: Date.now() - 1000
      });
      document.getElementById('qa-word-en').value = '';
      document.getElementById('qa-word-fa').value = '';
      document.getElementById('qa-word-note').value = '';
      qaBox?.classList.add('hidden');
      state.selectedBoxFilter = 'due';
      await loadAllState();
    });

    document.getElementById('popup-word-search')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value || '';
      renderSavedWordsTab();
    });

    document.getElementById('popup-connect-token-btn')?.addEventListener('click', async () => {
      const raw = document.getElementById('popup-sync-token-input')?.value?.trim();
      const statusBox = document.getElementById('popup-cloud-status-box');
      if (!raw) return;
      try {
        if (statusBox) statusBox.textContent = 'در حال اتصال و همگام‌سازی کلمات...';
        await Database.connectCloudSyncToken(raw);
        await loadAllState();
        if (statusBox) {
          statusBox.textContent = `✓ متصل شد! تمام ${state.cards.length} کارت شما همگام‌سازی شدند.`;
        }
      } catch (err) {
        if (statusBox) statusBox.textContent = `خطا: ${err.message || err}`;
      }
    });

    document.getElementById('popup-sync-now-btn')?.addEventListener('click', async () => {
      const statusBox = document.getElementById('popup-cloud-status-box');
      const raw = document.getElementById('popup-sync-token-input')?.value?.trim();
      try {
        if (statusBox) statusBox.textContent = 'در حال همگام‌سازی و آماده‌سازی انتقال کلمات به سایت...';
        if (raw && (!state.cloudAccount || !state.cloudAccount.email)) {
          await Database.connectCloudSyncToken(raw);
        } else if (state.cloudAccount) {
          await Database.syncWithCloudAccount();
        }
        await loadAllState();
        const syncedUrl = await buildSyncedWebsiteUrl();
        if (ext && ext.tabs && typeof ext.tabs.create === 'function') {
          ext.tabs.create({ url: syncedUrl });
        } else {
          window.open(syncedUrl, '_blank');
        }
        if (statusBox) {
          statusBox.textContent = `✓ تمام ${state.cards.length} کلمه اکستنشن به سایت Cunt Academy منتقل شدند!`;
        }
      } catch (err) {
        if (statusBox) statusBox.textContent = `خطا: ${err.message || err}`;
      }
    });

    document.getElementById('popup-copy-ext-token-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const statusBox = document.getElementById('popup-cloud-status-box');
      if (!Database.generatePopupSyncToken) return;
      try {
        const token = await Database.generatePopupSyncToken();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(token);
        }
        btn.textContent = '✓ کد سینک کلمات کپی شد!';
        if (statusBox) {
          statusBox.textContent = `✓ کد سینک حاوی ${state.cards.length} کلمه کپی شد؛ می‌توانید در بخش «همگام‌سازی» سایت Paste کنید.`;
        }
        setTimeout(() => {
          btn.textContent = '📋 کپی کد سینک کلمات اکستنشن (برای قرار دادن در سایت)';
        }, 2500);
      } catch (_err) {
        // ignore
      }
    });

    document.getElementById('popup-ai-provider-select')?.addEventListener('change', (e) => {
      const nextProvider = String(e.target.value || 'openrouter');
      const preset = getAiPreset(nextProvider);
      const modelEl = document.getElementById('popup-ai-model-input');
      const baseUrlEl = document.getElementById('popup-ai-baseurl-input');
      const keyEl = document.getElementById('popup-gemini-key-input');
      if (modelEl) {
        modelEl.value = preset.defaultModel || '';
        modelEl.placeholder = preset.defaultModel || 'Model name';
      }
      if (baseUrlEl) {
        baseUrlEl.value = preset.baseUrl || '';
        baseUrlEl.placeholder = preset.baseUrl || 'https://api.example.com/v1';
      }
      if (keyEl) {
        keyEl.placeholder = preset.placeholder || 'sk-... / AIzaSy...';
      }
    });

    document.getElementById('popup-save-gemini-key-btn')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const providerVal = document.getElementById('popup-ai-provider-select')?.value || 'openrouter';
      const preset = getAiPreset(providerVal);
      const keyVal = document.getElementById('popup-gemini-key-input')?.value?.trim() || '';
      const modelVal = document.getElementById('popup-ai-model-input')?.value?.trim() || preset.defaultModel || '';
      const baseUrlVal = document.getElementById('popup-ai-baseurl-input')?.value?.trim() || preset.baseUrl || '';
      const enabledForSubtitles = document.getElementById('popup-ai-sub-toggle')?.checked !== false;
      const enabledForDictionary = document.getElementById('popup-ai-dict-toggle')?.checked !== false;
      const keyStatusEl = document.getElementById('popup-gemini-key-status');

      const nextAiConfig = {
        provider: providerVal,
        apiKey: keyVal,
        baseUrl: baseUrlVal,
        model: modelVal,
        enabledForSubtitles,
        enabledForDictionary,
        verified: false
      };

      if (btn) btn.disabled = true;
      try {
        await Database.saveSettings({
          aiConfig: nextAiConfig,
          geminiApiKey: providerVal === 'gemini' ? keyVal : ''
        });
        await sendExtRuntimeMsg({ type: 'LT_SAVE_AI_CONFIG', aiConfig: nextAiConfig });
        state.aiConfig = nextAiConfig;
        state.geminiApiKey = keyVal;

        if (!keyVal) {
          await updateFooterWebsiteLink();
          updateCloudHeaderBadge();
          if (keyStatusEl) {
            keyStatusEl.textContent = 'کلید API پاک شد؛ ترجمه و دیکشنری به حالت رایگان/محلی برگشتند.';
          }
          return;
        }

        if (keyStatusEl) {
          keyStatusEl.textContent = `در حال تست اتصال واقعی به ${formatAiBadge(nextAiConfig)}...`;
        }
        const testRes = await sendExtRuntimeMsg({
          type: 'LT_TEST_AI_CONFIG',
          aiConfig: nextAiConfig
        });

        if (testRes && testRes.ok) {
          state.aiConfig = Object.assign({}, nextAiConfig, { verified: true });
          const ms = testRes.latencyMs ? ` (${testRes.latencyMs}ms)` : '';
          if (keyStatusEl) {
            keyStatusEl.textContent = `متصل و تاییدشده به ${testRes.badge || formatAiBadge(nextAiConfig)}${ms} — آماده در یوتیوب و سایت!`;
          }
        } else {
          state.aiConfig = Object.assign({}, nextAiConfig, { verified: false });
          const reason = (testRes && testRes.error) ? testRes.error : 'پاسخ معتبری دریافت نشد.';
          if (keyStatusEl) {
            keyStatusEl.textContent = `کلید ذخیره شد اما تست ناموفق بود: ${reason}`;
          }
        }

        await updateFooterWebsiteLink();
        updateCloudHeaderBadge();
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById('popup-save-site-url-btn')?.addEventListener('click', async () => {
      const val = document.getElementById('popup-site-url-input')?.value?.trim();
      if (val && /^https?:\/\//i.test(val)) {
        state.websiteUrl = val;
        await Database.saveSettings({ publicWebsiteUrl: val });
        await updateFooterWebsiteLink();
      }
    });

    document.getElementById('popup-open-portal-btn')?.addEventListener('click', () => {
      if (ext && ext.runtime && ext.tabs) {
        const url = ext.runtime.getURL('src/dashboard/dashboard.html');
        ext.tabs.create({ url });
      } else {
        window.open('../dashboard/dashboard.html', '_blank');
      }
    });
  }

  bindEvents();
  loadAllState();
})();
