/**
 * Cunt Academy v5.1 — Portal Controller (`dashboard.js`)
 * Includes consistent FA/EN interface switcher (persisted in localStorage),
 * Manual-Flip 3D Flashcards (AnkiDroid SM-2), Cloze, Speed Match, Saved Table, Drills, and Settings.
 */
(function () {
  'use strict';

  const Constants = globalThis.LTConstants;
  const Database = globalThis.LTDatabase;
  const ext = (Constants && Constants.getExtApi)
    ? Constants.getExtApi()
    : (typeof browser !== 'undefined' ? browser : null);

  const UI_LANG_KEY = 'lt_dashboard_ui_lang';

  const I18N = {
    fa: {
      pageTitle: 'Cunt Academy — فلش‌کارت، واژگان ذخیره‌شده و تنظیمات زیرنویس',
      pairLabel: 'انگلیسی → فارسی (FA)',
      navPhrasePump: 'استودیوی مرور و فلش‌کارت',
      navSaved: 'واژگان و جمله‌های ذخیره‌شده',
      navDrills: 'تمرین شنیداری و جمله‌سازی',
      navSettings: 'تنظیمات زیرنویس و اکستنشن',
      ctaOpenSite: '🌐 ورود به سایت Cunt Academy ↗',
      btnSeedDemo: '+ افزودن واژگان نمونه',
      btnExportJson: '⬇ پشتیبان‌گیری JSON',
      heroTitle: 'استودیوی مرور Cunt Academy',
      heroSub: 'فلش‌کارت سه‌بعدی دستی، تمرین جای‌خالی و تطبیق سریع عبارات',
      modeFlashcard: '🃏 فلش‌کارت دستی',
      modeCloze: '🪭 جای‌خالی',
      modeMatch: '🧩 تطبیق سریع',
      statReviewedToday: 'مرور امروز',
      statDue: 'سررسید مرور',
      statTotal: 'کل واژگان ذخیره‌شده',
      heatmapTitle: 'نقشه فعالیت',
      heatmapRange: '۸ هفته اخیر',
      heatmapSub: 'روند روزانه مرور فلش‌کارت و لغات ذخیره‌شده از یوتیوب',
      pipeMarkedTitle: 'نشانه برای یادگیری',
      pipeMarkedSub: 'کلمات، افعال عبارتی و اصطلاحاتی که هنگام تماشای یوتیوب ذخیره کرده‌اید.',
      pipeSuggestedTitle: 'پیشنهاد سطح‌بندی CEFR',
      pipeSuggestedSub: 'واژگان و هم‌نشینی‌های پرکاربرد متناسب با سطح دایره لغات شما.',
      pipeArrow1: '↓ ⚡ تکرار با فاصله (جعبه‌های ۲ تا ۴) ↓',
      pipeLearningTitle: 'در حال یادگیری',
      pipeLearningSub: 'واژگان فعال در بازه‌های مرور ۲، ۴ و ۸ روزه.',
      pipeArrow2: '↓ ✓ تثبیت بلندمدت ↓',
      pipeLearnedTitle: 'تثبیت‌شده و مسلط',
      pipeLearnedSub: 'کلمات تثبیت‌شده که در همه زیرنویس‌های یوتیوب با رنگ سبز مشخص می‌شوند.',
      tabAll: 'همه موارد',
      tabWords: 'کلمات تکی',
      tabPhrases: 'عبارات و افعال عبارتی',
      tabSentences: 'جمله‌های ذخیره‌شده',
      searchPlaceholder: 'جستجوی کلمه، عبارت یا ترجمه...',
      filterAll: 'همه وضعیت‌ها',
      filterLearning: '📖 در حال یادگیری',
      filterKnown: '✓ تثبیت‌شده',
      filterIgnored: '⊘ نادیده‌گرفته‌شده',
      btnExportCsv: '📤 خروجی CSV',
      colStatus: 'وضعیت',
      colTerm: 'کلمه / عبارت',
      colMeaning: 'معنی فارسی',
      colContext: 'جمله داخل ویدیو',
      colLevel: 'سطح',
      colSource: 'منبع',
      colActions: 'عملیات',
      drillsTitle: '🎙 تمرین شنیداری و تکرار جملات واقعی',
      drillsSub: 'تلفظ جمله‌های واقعی ویدیو را بشنوید و با معنی فارسی تمرین کنید.',
      cloudConnected: 'متصل به اکانت جیمیل:',
      cloudConnectedSub: 'تمام کلمات ذخیره‌شده در یوتیوب و فلش‌کارت‌های AnkiDroid با اکانت ابری شما همگام‌سازی می‌شوند.',
      openMainSite: '🌐 باز کردن سایت اصلی',
      syncNow: '🔄 همگام‌سازی فوری',
      syncing: 'در حال همگام‌سازی...',
      syncError: 'خطا در سینک',
      disconnect: 'خروج',
      cloudConnectTitle: '☁ اتصال اکستنشن به اکانت ابری جیمیل (همگام‌سازی روی همه دستگاه‌ها)',
      cloudConnectDescPrefix: 'در',
      cloudConnectLinkText: 'سایت اصلی Cunt Academy',
      cloudConnectDescSuffix: 'با جیمیل وارد شوید، «کد اتصال اکستنشن» را کپی کنید و اینجا قرار دهید:',
      cloudTokenPlaceholder: 'کد اتصال اکستنشن را اینجا بچسبانید...',
      connectBtn: 'اتصال به جیمیل',
      connecting: 'در حال اتصال...',
      invalidToken: 'کد نامعتبر',
      emptyVocabMsg: 'هنوز هیچ کلمه‌ای ذخیره نشده است! روی کلمات یا عبارات زیرنویس یوتیوب کلیک کنید یا واژگان نمونه را اضافه کنید.',
      addSampleWords: '+ افزودن واژگان و افعال عبارتی نمونه',
      deckDoneTitle: 'تبریک! مرورهای امروز این دسته به پایان رسید',
      deckDoneBody: 'طبق الگوریتم AnkiDroid SM-2، کارت‌های امروز به روزهای آینده منتقل شدند. نزدیک‌ترین کارت بعدی تا {days} روز دیگر سررسید می‌شود.',
      customStudyBtn: '⚡ مطالعه سفارشی / مرور زودتر ({count} کارت)',
      addMoreSamples: '+ افزودن کلمات نمونه جدید',
      phraseLabel: '🔗 فعل عبارتی / اصطلاح',
      wordLabel: '📖 کلمه',
      intervalLabel: 'بازه',
      easeLabel: 'سهولت',
      editBackBtn: '✏️ ویرایش پشت کارت',
      speakBtn: '🔊 پخش تلفظ',
      flipTitle: 'برای برگرداندن کارت کلیک کنید',
      frontHint: 'روی کارت • برای دیدن معنی کلیک کنید',
      backHint: 'پشت کارت • معنی فارسی و یادداشت',
      editBackHeader: '✏️ ویرایش معنی فارسی و یادداشت شخصی پشت کارت:',
      editFaPlaceholder: 'ترجمه فارسی...',
      editNotesPlaceholder: 'یادداشت شخصی، مترادف یا نکته گرامری...',
      cancelBtn: 'انصراف',
      saveChangesBtn: 'ذخیره تغییرات',
      revealBtn: '👁 نمایش پاسخ پشت کارت',
      gradeAgain: 'دوباره',
      gradeHard: 'سخت',
      gradeGood: 'خوب',
      gradeEasy: 'آسان',
      matchTitle: '🧩 تطبیق سریع — روی واژه انگلیسی و سپس معنی فارسی آن بزنید',
      matchReset: '↻ چیدمان مجدد',
      stageLabel: 'مرحله',
      clozeFail: 'فراموش کردم (بازگشت به مرحله ۱)',
      clozePass: '✓ یادم بود (ارتقا به مرحله بعد)',
      clozeReveal: 'نمایش پاسخ و تلفظ',
      noSentences: 'هنوز جمله‌ای ذخیره نشده است. هنگام تماشای یوتیوب کلید «S» را بزنید!',
      sentenceBadge: 'جمله',
      noMatchingSaved: 'مورد مطابقی در واژگان ذخیره‌شده یافت نشد.',
      statusLearningOpt: '📖 در حال یادگیری (جعبه {box})',
      statusKnownOpt: '✓ بلدم',
      statusIgnoredOpt: '⊘ نادیده',
      phraseBadge: 'عبارت',
      defaultSource: 'یوتیوب',
      drillsEmpty: 'ابتدا کلمات یا عبارات را از یوتیوب ذخیره کنید یا از نوار کناری روی «+ افزودن واژگان نمونه» بزنید.',
      drillHeader: 'تمرین یادآوری فعال و سایه‌خوانی #{num}',
      drillListen: '🔊 پخش صدای جمله',
      drillNext: 'تمرین بعدی ←',
      settingsHeader: '⚙ تنظیمات زیرنویس و اکستنشن Cunt Academy',
      setKaraoke: 'هایلایت کلمه‌به‌کلمه هم‌زمان با گوینده (کارائوکه)',
      setHoverPause: 'توقف خودکار پایان خط هنگام نگه داشتن موس',
      setHidePlaybar: 'مخفی‌سازی نوار کنترل یوتیوب تا حرکت موس به پایین',
      setAutoPause: 'توقف خودکار پس از هر خط زیرنویس',
      setBgOpacity: 'شفافیت پس‌زمینه زیرنویس ({val}%)',
      setTextStyle: 'سبک نمایش متن زیرنویس',
      styleShadow: 'سایه نرم',
      styleOutline: 'دورخط واضح',
      styleRaised: 'برجسته سه‌بعدی',
      styleNetflix: 'سینمایی ضخیم',
      styleNone: 'ساده و مینیمال'
    },
    en: {
      pageTitle: 'Cunt Academy — Flashcards, Saved Vocabulary & Subtitle Settings',
      pairLabel: 'English → Persian (FA)',
      navPhrasePump: 'Review Studio & Flashcards',
      navSaved: 'Saved Words & Sentences',
      navDrills: 'Listening & Speaking Drills',
      navSettings: 'Subtitle & Extension Settings',
      ctaOpenSite: '🌐 Open Cunt Academy Site ↗',
      btnSeedDemo: '+ Add Sample Vocabulary',
      btnExportJson: '⬇ Export JSON Backup',
      heroTitle: 'Cunt Academy Review Studio',
      heroSub: 'Manual-flip 3D flashcards, cloze recall, and speed matching',
      modeFlashcard: '🃏 Manual Flashcards',
      modeCloze: '🪭 Cloze Recall',
      modeMatch: '🧩 Speed Match',
      statReviewedToday: 'Reviewed Today',
      statDue: 'Due Now',
      statTotal: 'Total Saved',
      heatmapTitle: 'Activity Heatmap',
      heatmapRange: 'Last 8 Weeks',
      heatmapSub: 'Daily flashcard reviews and words saved from YouTube',
      pipeMarkedTitle: 'Marked to Learn',
      pipeMarkedSub: 'Words, phrasal verbs, and idioms saved while watching YouTube.',
      pipeSuggestedTitle: 'CEFR Suggestions',
      pipeSuggestedSub: 'High-frequency words and collocations matched to your level.',
      pipeArrow1: '↓ ⚡ Spaced Repetition (Boxes 2–4) ↓',
      pipeLearningTitle: 'Currently Learning',
      pipeLearningSub: 'Active items on 2-, 4-, and 8-day review intervals.',
      pipeArrow2: '↓ ✓ Long-Term Mastery ↓',
      pipeLearnedTitle: 'Mastered',
      pipeLearnedSub: 'Mastered vocabulary highlighted green across YouTube subtitles.',
      tabAll: 'All Items',
      tabWords: 'Single Words',
      tabPhrases: 'Phrases & Phrasal Verbs',
      tabSentences: 'Saved Sentences',
      searchPlaceholder: 'Search word, phrase, or translation...',
      filterAll: 'All Statuses',
      filterLearning: '📖 Learning',
      filterKnown: '✓ Mastered',
      filterIgnored: '⊘ Ignored',
      btnExportCsv: '📤 Export CSV',
      colStatus: 'Status',
      colTerm: 'Word / Phrase',
      colMeaning: 'Persian Meaning',
      colContext: 'Video Context',
      colLevel: 'Level',
      colSource: 'Source',
      colActions: 'Actions',
      drillsTitle: '🎙 Listening & Shadowing Drills',
      drillsSub: 'Listen to real video sentences and practice with Persian meanings.',
      cloudConnected: 'Connected Gmail:',
      cloudConnectedSub: 'All saved YouTube words and AnkiDroid flashcards sync with your cloud account.',
      openMainSite: '🌐 Open Main Site',
      syncNow: '🔄 Sync Now',
      syncing: 'Syncing...',
      syncError: 'Sync error',
      disconnect: 'Sign Out',
      cloudConnectTitle: '☁ Connect Extension to Gmail Cloud Sync (Cross-Device)',
      cloudConnectDescPrefix: 'Sign in on',
      cloudConnectLinkText: 'Cunt Academy',
      cloudConnectDescSuffix: ', copy your Extension Sync Token, and paste it here:',
      cloudTokenPlaceholder: 'Paste your extension sync token here...',
      connectBtn: 'Connect Gmail',
      connecting: 'Connecting...',
      invalidToken: 'Invalid token',
      emptyVocabMsg: 'No saved words yet! Click any word or phrase in YouTube subtitles or add sample vocabulary.',
      addSampleWords: '+ Add Sample Words & Phrasal Verbs',
      deckDoneTitle: 'Great job! Deck finished for today',
      deckDoneBody: 'With AnkiDroid SM-2 scheduling, today’s cards were moved ahead. Next card is due in {days} day(s).',
      customStudyBtn: '⚡ Custom Study / Review Ahead ({count} cards)',
      addMoreSamples: '+ Add More Sample Words',
      phraseLabel: '🔗 Phrasal Verb / Phrase',
      wordLabel: '📖 Word',
      intervalLabel: 'Interval',
      easeLabel: 'Ease',
      editBackBtn: '✏️ Edit Back',
      speakBtn: '🔊 Speak Audio',
      flipTitle: 'Click to flip card',
      frontHint: 'Front • Click to reveal meaning',
      backHint: 'Back • Persian meaning & notes',
      editBackHeader: '✏️ Edit Persian meaning & personal notes:',
      editFaPlaceholder: 'Persian translation...',
      editNotesPlaceholder: 'Personal notes, synonyms, or grammar tips...',
      cancelBtn: 'Cancel',
      saveChangesBtn: 'Save Changes',
      revealBtn: '👁 Show Answer',
      gradeAgain: 'Again',
      gradeHard: 'Hard',
      gradeGood: 'Good',
      gradeEasy: 'Easy',
      matchTitle: '🧩 Speed Match — Pair each English term with its Persian meaning',
      matchReset: '↻ Shuffle',
      stageLabel: 'Box',
      clozeFail: 'Forgot (Reset to Box 1)',
      clozePass: '✓ Remembered (Next Box)',
      clozeReveal: 'Reveal Answer & Audio',
      noSentences: 'No saved sentences yet. Press "S" while watching YouTube!',
      sentenceBadge: 'Sentence',
      noMatchingSaved: 'No matching saved vocabulary items.',
      statusLearningOpt: '📖 Learning (Box {box})',
      statusKnownOpt: '✓ Known',
      statusIgnoredOpt: '⊘ Ignore',
      phraseBadge: 'PHRASE',
      defaultSource: 'YouTube',
      drillsEmpty: 'Save words or phrases from YouTube first, or click "+ Add Sample Vocabulary" in the sidebar.',
      drillHeader: 'Active Recall & Shadowing Drill #{num}',
      drillListen: '🔊 Play Sentence Audio',
      drillNext: 'Next Drill →',
      settingsHeader: '⚙ Cunt Academy Subtitle & Extension Settings',
      setKaraoke: 'Word-by-word karaoke highlight synced with speaker',
      setHoverPause: 'Auto-pause at end of cue while hovering',
      setHidePlaybar: 'Auto-hide YouTube controls until mouse moves down',
      setAutoPause: 'Auto-pause after every subtitle line',
      setBgOpacity: 'Subtitle background opacity ({val}%)',
      setTextStyle: 'Subtitle text style',
      styleShadow: 'Soft Shadow',
      styleOutline: 'Crisp Outline',
      styleRaised: 'Raised 3D',
      styleNetflix: 'Cinema Bold',
      styleNone: 'Minimal / None'
    }
  };

  function getSavedUiLang() {
    try {
      const saved = localStorage.getItem(UI_LANG_KEY);
      if (saved === 'en' || saved === 'fa') return saved;
    } catch (_e) {
      // ignore
    }
    return 'fa';
  }

  const state = {
    uiLang: getSavedUiLang(),
    activeNav: 'phrasepump',
    practiceMode: 'flashcard', // 'flashcard' | 'cloze' | 'match'
    cards: [],
    sentences: [],
    dueCards: [],
    reviewHistory: {},
    settings: Object.assign({}, Constants.DEFAULT_SETTINGS),
    pumpIndex: 0,
    pumpRevealed: false,
    matchedIds: [],
    selectedMatchEn: null,
    savedTypeFilter: 'all',
    savedStatusFilter: 'all',
    savedSearch: '',
    drillIndex: 0,
    builtWords: []
  };

  function t(key, vars) {
    const dict = I18N[state.uiLang] || I18N.fa;
    let str = dict[key] || I18N.fa[key] || key;
    if (vars && typeof vars === 'object') {
      for (const k of Object.keys(vars)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]));
      }
    }
    return str;
  }

  function applyStaticTranslations() {
    const lang = state.uiLang === 'en' ? 'en' : 'fa';
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.title = t('pageTitle');

    document.querySelectorAll('[data-ui-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-ui-lang') === lang);
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
  }

  function setUiLang(nextLang) {
    const normalized = nextLang === 'en' ? 'en' : 'fa';
    state.uiLang = normalized;
    try {
      localStorage.setItem(UI_LANG_KEY, normalized);
    } catch (_e) {
      // ignore
    }
    applyStaticTranslations();
    renderCloudSyncBanner();
    renderPhrasePumpView();
    renderSavedItemsView();
    renderDrillsView();
    renderPortalSettingsView();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeRegExp(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function speakText(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    } catch (_e) {
      // ignore
    }
  }

  async function refreshPortalData() {
    const [cards, sentences, dueCards, reviewHistory, settings, cloudAccount] = await Promise.all([
      Database.getAllCards(),
      Database.getAllSavedSentences(),
      Database.getDueCards(),
      Database.getReviewHistory(),
      Database.getSettings(),
      Database.getCloudAccount ? Database.getCloudAccount() : Promise.resolve(null)
    ]);

    state.cards = cards;
    state.sentences = sentences;
    state.dueCards = dueCards;
    state.reviewHistory = reviewHistory || {};
    state.settings = settings;
    state.cloudAccount = cloudAccount;

    applyStaticTranslations();
    renderCloudSyncBanner();
    renderPhrasePumpView();
    renderSavedItemsView();
    renderDrillsView();
    renderPortalSettingsView();
  }

  function renderCloudSyncBanner() {
    const container = document.getElementById('lr-cloud-sync-content');
    if (!container) return;
    const publicAppUrl = 'https://cunt-academy.netlify.app/';
    const bannerDir = state.uiLang === 'fa' ? 'rtl' : 'ltr';
    if (state.cloudAccount && state.cloudAccount.email) {
      container.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;" dir="${bannerDir}">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:18px;">☁</span>
            <div>
              <div style="font-size:13px;font-weight:800;color:#4ADE80;">
                ${escapeHtml(t('cloudConnected'))} <span dir="ltr" style="color:#fff;">${escapeHtml(state.cloudAccount.email)}</span>
              </div>
              <div style="font-size:11px;color:#CBD5E1;">
                ${escapeHtml(t('cloudConnectedSub'))}
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <a href="${publicAppUrl}" target="_blank" rel="noreferrer" class="lr-action-btn" style="text-decoration:none;">${escapeHtml(t('openMainSite'))}</a>
            <button type="button" class="lr-btn-purple" id="lr-cloud-sync-now-btn" style="background:#10B981;">${escapeHtml(t('syncNow'))}</button>
            <button type="button" class="lr-action-btn" id="lr-cloud-disconnect-btn">${escapeHtml(t('disconnect'))}</button>
          </div>
        </div>
      `;
      container.querySelector('#lr-cloud-sync-now-btn')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.textContent = t('syncing');
        try {
          await Database.syncWithCloudAccount();
          await refreshPortalData();
        } catch (err) {
          btn.textContent = err.message || t('syncError');
        }
      });
      container.querySelector('#lr-cloud-disconnect-btn')?.addEventListener('click', async () => {
        await Database.disconnectCloudAccount();
        await refreshPortalData();
      });
    } else {
      container.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;" dir="${bannerDir}">
          <div style="flex:1;min-width:220px;">
            <div style="font-size:13px;font-weight:800;color:#FDE047;">
              ${escapeHtml(t('cloudConnectTitle'))}
            </div>
            <div style="font-size:11.5px;color:#CBD5E1;margin-top:2px;">
              ${escapeHtml(t('cloudConnectDescPrefix'))} <a href="${publicAppUrl}" target="_blank" rel="noreferrer" style="color:#4ADE80;text-decoration:underline;">${escapeHtml(t('cloudConnectLinkText'))}</a> ${escapeHtml(t('cloudConnectDescSuffix'))}
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:260px;">
            <input type="text" id="lr-cloud-token-input" dir="ltr" placeholder="${escapeHtml(t('cloudTokenPlaceholder'))}" style="flex:1;min-width:0;background:#0B0D14;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:8px 10px;font-size:11.5px;font-family:inherit;" />
            <button type="button" class="lr-btn-purple" id="lr-cloud-connect-btn" style="background:#10B981;">${escapeHtml(t('connectBtn'))}</button>
          </div>
        </div>
      `;
      container.querySelector('#lr-cloud-connect-btn')?.addEventListener('click', async (e) => {
        const input = container.querySelector('#lr-cloud-token-input');
        const btn = e.currentTarget;
        if (!input || !input.value.trim()) return;
        btn.textContent = t('connecting');
        try {
          await Database.connectCloudSyncToken(input.value.trim());
          await refreshPortalData();
        } catch (err) {
          btn.textContent = err.message || t('invalidToken');
        }
      });
    }
  }

  if (ext && ext.storage && ext.storage.onChanged) {
    ext.storage.onChanged.addListener(() => {
      refreshPortalData();
    });
  }

  function renderPhrasePumpView() {
    const todayKey = new Date().toISOString().slice(0, 10);
    const todayReviewed = state.reviewHistory[todayKey] || 0;
    const goal = state.settings.dailyReviewGoal || 20;

    const markedList = state.cards.filter((c) => c.status === 'learning' && (c.leitnerBox || 1) === 1);
    const learningNowList = state.cards.filter((c) => c.status === 'learning' && c.leitnerBox >= 2 && c.leitnerBox <= 4);
    const learnedList = state.cards.filter((c) => c.status === 'known' || c.leitnerBox >= 5);

    document.getElementById('pump-reviewed-today').textContent = `${todayReviewed} / ${goal}`;
    document.getElementById('pump-due-count').textContent = String(state.dueCards.length);
    document.getElementById('pump-total-count').textContent = String(state.cards.length);

    document.getElementById('pipe-marked-count').textContent = String(markedList.length);
    document.getElementById('pipe-learning-count').textContent = String(learningNowList.length);
    document.getElementById('pipe-learned-count').textContent = String(learnedList.length);

    const heatmapEl = document.getElementById('lr-heatmap-grid');
    if (heatmapEl) {
      const cells = [];
      const now = Date.now();
      for (let i = 55; i >= 0; i--) {
        const dKey = new Date(now - i * 86400000).toISOString().slice(0, 10);
        const count = state.reviewHistory[dKey] || 0;
        const lv = count === 0 ? '' : count < 5 ? 'lv-1' : count < 12 ? 'lv-2' : 'lv-3';
        cells.push(`<div class="lr-heat-cell ${lv}" title="${dKey}: ${count}"></div>`);
      }
      heatmapEl.innerHTML = cells.join('');
    }

    const sessionArea = document.getElementById('pump-session-area');
    if (!sessionArea) return;

    if (state.cards.length === 0) {
      sessionArea.innerHTML = `
        <div style="text-align:center;padding:22px 0;">
          <p style="color:#94A3B8;margin-bottom:14px;font-size:13px;">${escapeHtml(t('emptyVocabMsg'))}</p>
          <button type="button" class="lr-btn-purple" id="pump-empty-seed-btn">${escapeHtml(t('addSampleWords'))}</button>
        </div>
      `;
      sessionArea.querySelector('#pump-empty-seed-btn')?.addEventListener('click', seedDemoVocabulary);
      return;
    }

    const queue = state.customStudyAhead ? state.cards.filter((c) => c.status !== 'ignored') : state.dueCards;
    if (queue.length === 0) {
      const futureCards = state.cards
        .filter((c) => c.status !== 'ignored' && (c.nextReviewAt || 0) > Date.now())
        .sort((a, b) => (a.nextReviewAt || 0) - (b.nextReviewAt || 0));
      const nextDays = futureCards[0]
        ? Math.max(1, Math.round(((futureCards[0].nextReviewAt || Date.now()) - Date.now()) / 86400000))
        : 1;

      sessionArea.innerHTML = `
        <div style="text-align:center;padding:28px 16px;">
          <div style="font-size:36px;margin-bottom:10px;">🎉</div>
          <h3 style="font-size:20px;font-weight:800;color:#4ADE80;margin-bottom:8px;">${escapeHtml(t('deckDoneTitle'))}</h3>
          <p style="color:#CBD5E1;font-size:14px;max-width:520px;margin:0 auto 16px;">
            ${escapeHtml(t('deckDoneBody', { days: nextDays }))}
          </p>
          <div style="display:flex;justify-content:center;flex-wrap:wrap;gap:12px;">
            <button type="button" class="lr-action-btn" id="anki-custom-study-btn">${escapeHtml(t('customStudyBtn', { count: futureCards.length }))}</button>
            <button type="button" class="lr-btn-purple" id="pump-empty-seed-btn">${escapeHtml(t('addMoreSamples'))}</button>
          </div>
        </div>
      `;
      sessionArea.querySelector('#anki-custom-study-btn')?.addEventListener('click', () => {
        state.customStudyAhead = true;
        state.pumpIndex = 0;
        renderPhrasePumpView();
      });
      sessionArea.querySelector('#pump-empty-seed-btn')?.addEventListener('click', seedDemoVocabulary);
      return;
    }

    const activeCard = queue[state.pumpIndex % queue.length];
    const intervals = Constants && typeof Constants.computeAnkiNextIntervals === 'function'
      ? Constants.computeAnkiNextIntervals(activeCard)
      : { againLabel: '< 10m', hardLabel: '1d', goodLabel: '1d', easyLabel: '4d' };

    if (state.practiceMode === 'flashcard') {
      sessionArea.innerHTML = `
        <div>
          <div class="lr-fc-meta-bar">
            <div class="lr-fc-meta-info">
              <span>${escapeHtml(activeCard.type === 'phrase' ? t('phraseLabel') : t('wordLabel'))}</span>
              <span>•</span>
              <span dir="ltr">${escapeHtml(t('intervalLabel'))}: ${activeCard.intervalDays || 0}d</span>
              <span>•</span>
              <span dir="ltr">${escapeHtml(t('easeLabel'))}: ${Math.round((activeCard.easeFactor || 2.5) * 100)}%</span>
              <span class="lr-cefr-badge" dir="ltr">${escapeHtml(activeCard.cefr || 'B1')}</span>
            </div>
            <div class="lr-fc-actions">
              ${state.pumpRevealed ? `<button type="button" class="lr-action-btn" id="fc-edit-back-btn">${escapeHtml(t('editBackBtn'))}</button>` : ''}
              <button type="button" class="lr-action-btn" id="fc-speak-btn">${escapeHtml(t('speakBtn'))}</button>
            </div>
          </div>

          <div class="ca-flashcard-surface" id="fc-flip-card" title="${escapeHtml(t('flipTitle'))}">
            ${
              !state.pumpRevealed
                ? `
                  <div style="font-size:11px;color:#94A3B8;margin-bottom:10px;">${escapeHtml(t('frontHint'))}</div>
                  <div dir="ltr" style="font-size:28px;font-weight:800;color:#FFFFFF;margin-bottom:8px;unicode-bidi:plaintext;">${escapeHtml(activeCard.word)}</div>
                  <div dir="ltr" style="font-size:14px;color:#38BDF8;margin-bottom:14px;">${escapeHtml(activeCard.phonetic || '')}</div>
                  <div dir="ltr" style="font-size:14px;color:#CBD5E1;max-width:520px;unicode-bidi:plaintext;">"${escapeHtml(activeCard.contextSentence || '')}"</div>
                `
                : `
                  <div style="font-size:11px;color:#10B981;margin-bottom:10px;">${escapeHtml(t('backHint'))}</div>
                  <div dir="ltr" style="font-size:24px;font-weight:800;color:#FFFFFF;margin-bottom:6px;unicode-bidi:plaintext;">${escapeHtml(activeCard.word)}</div>
                  <div dir="rtl" style="font-size:22px;font-weight:800;color:#4ADE80;margin-bottom:10px;unicode-bidi:plaintext;">${escapeHtml(activeCard.translation)}</div>
                  ${activeCard.customNotes ? `<div dir="rtl" style="font-size:14px;color:#86EFAC;background:rgba(16,185,129,0.12);padding:6px 12px;border-radius:8px;margin-bottom:10px;">📝 ${escapeHtml(activeCard.customNotes)}</div>` : ''}
                  <div dir="rtl" style="font-size:14px;color:#FDE047;margin-bottom:8px;">${escapeHtml(activeCard.contextTranslation || '')}</div>
                  ${activeCard.aiExplanation ? `<div dir="rtl" style="font-size:12px;color:#C4B5FD;">${escapeHtml(activeCard.aiExplanation)}</div>` : ''}
                `
            }
          </div>

          ${
            state.editingBack
              ? `
                <div style="background:#161926;border:1px solid rgba(16,185,129,0.4);border-radius:10px;padding:12px;margin-top:12px;">
                  <div style="font-size:12px;color:#4ADE80;font-weight:700;margin-bottom:8px;">${escapeHtml(t('editBackHeader'))}</div>
                  <input type="text" id="fc-edit-fa-input" dir="rtl" value="${escapeHtml(activeCard.translation || '')}" placeholder="${escapeHtml(t('editFaPlaceholder'))}" style="width:100%;background:#0B0D14;color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:8px;margin-bottom:8px;" />
                  <input type="text" id="fc-edit-notes-input" dir="rtl" value="${escapeHtml(activeCard.customNotes || '')}" placeholder="${escapeHtml(t('editNotesPlaceholder'))}" style="width:100%;background:#0B0D14;color:#fde047;border:1px solid rgba(255,255,255,0.2);border-radius:8px;padding:8px;margin-bottom:8px;" />
                  <div style="display:flex;justify-content:flex-end;gap:8px;">
                    <button type="button" class="lr-action-btn" id="fc-cancel-edit-btn">${escapeHtml(t('cancelBtn'))}</button>
                    <button type="button" class="lr-btn-purple" id="fc-save-edit-btn" style="background:#10B981;">${escapeHtml(t('saveChangesBtn'))}</button>
                  </div>
                </div>
              `
              : ''
          }

          ${
            !state.pumpRevealed
              ? `
                <div style="display:flex;gap:10px;margin-top:14px;">
                  <button type="button" class="lr-btn-purple" id="fc-flip-btn" style="flex:1;">${escapeHtml(t('revealBtn'))}</button>
                </div>
              `
              : `
                <div style="display:grid;grid-template-columns:repeat(4, minmax(0, 1fr));gap:10px;margin-top:14px;">
                  <button type="button" class="lr-action-btn" data-anki-grade="again" style="border-color:#EF4444;color:#FCA5A5;display:flex;flex-direction:column;align-items:center;padding:10px;">
                    <span style="font-size:11px;opacity:0.85;" dir="ltr">${escapeHtml(intervals.againLabel)}</span>
                    <strong style="font-size:13px;margin-top:2px;">${escapeHtml(t('gradeAgain'))}</strong>
                  </button>
                  <button type="button" class="lr-action-btn" data-anki-grade="hard" style="border-color:#F59E0B;color:#FDE68A;display:flex;flex-direction:column;align-items:center;padding:10px;">
                    <span style="font-size:11px;opacity:0.85;" dir="ltr">${escapeHtml(intervals.hardLabel)}</span>
                    <strong style="font-size:13px;margin-top:2px;">${escapeHtml(t('gradeHard'))}</strong>
                  </button>
                  <button type="button" class="lr-action-btn" data-anki-grade="good" style="border-color:#10B981;color:#86EFAC;display:flex;flex-direction:column;align-items:center;padding:10px;">
                    <span style="font-size:11px;opacity:0.85;" dir="ltr">${escapeHtml(intervals.goodLabel)}</span>
                    <strong style="font-size:13px;margin-top:2px;">${escapeHtml(t('gradeGood'))}</strong>
                  </button>
                  <button type="button" class="lr-action-btn" data-anki-grade="easy" style="border-color:#38BDF8;color:#BAE6FD;display:flex;flex-direction:column;align-items:center;padding:10px;">
                    <span style="font-size:11px;opacity:0.85;" dir="ltr">${escapeHtml(intervals.easyLabel)}</span>
                    <strong style="font-size:13px;margin-top:2px;">${escapeHtml(t('gradeEasy'))}</strong>
                  </button>
                </div>
              `
          }
        </div>
      `;

      const toggleFlip = () => {
        state.pumpRevealed = !state.pumpRevealed;
        state.editingBack = false;
        if (state.pumpRevealed) speakText(activeCard.word);
        renderPhrasePumpView();
      };

      sessionArea.querySelector('#fc-flip-card')?.addEventListener('click', toggleFlip);
      sessionArea.querySelector('#fc-flip-btn')?.addEventListener('click', toggleFlip);
      sessionArea.querySelector('#fc-speak-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        speakText(activeCard.contextSentence || activeCard.word);
      });
      sessionArea.querySelector('#fc-edit-back-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        state.editingBack = !state.editingBack;
        renderPhrasePumpView();
      });
      sessionArea.querySelector('#fc-cancel-edit-btn')?.addEventListener('click', () => {
        state.editingBack = false;
        renderPhrasePumpView();
      });
      sessionArea.querySelector('#fc-save-edit-btn')?.addEventListener('click', async () => {
        const nextFa = sessionArea.querySelector('#fc-edit-fa-input')?.value?.trim() || activeCard.translation;
        const nextNotes = sessionArea.querySelector('#fc-edit-notes-input')?.value?.trim() || '';
        await Database.updateCardBack(activeCard.id, { translation: nextFa, customNotes: nextNotes });
        state.editingBack = false;
        await refreshPortalData();
      });
      sessionArea.querySelectorAll('[data-anki-grade]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const grade = btn.getAttribute('data-anki-grade');
          state.pumpRevealed = false;
          state.editingBack = false;
          if (state.customStudyAhead) state.pumpIndex += 1;
          await Database.reviewCard(activeCard.id, grade);
          await refreshPortalData();
        });
      });
      return;
    }

    if (state.practiceMode === 'match') {
      const subset = queue.slice(0, 5);
      sessionArea.innerHTML = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <span style="font-size:12px;color:#10B981;font-weight:700;">${escapeHtml(t('matchTitle'))}</span>
            <button type="button" class="lr-action-btn" id="match-reset-btn">${escapeHtml(t('matchReset'))}</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${subset
                .map((c) => {
                  const done = state.matchedIds.includes(c.id);
                  const active = state.selectedMatchEn === c.id;
                  return `<button type="button" class="lr-action-btn" data-match-en="${escapeHtml(c.id)}" ${done ? 'disabled' : ''} style="padding:12px;text-align:left;opacity:${done ? '0.35' : '1'};border-color:${active ? '#7C5CFC' : 'rgba(255,255,255,0.12)'};">${escapeHtml(c.word)}</button>`;
                })
                .join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${subset
                .slice()
                .reverse()
                .map((c) => {
                  const done = state.matchedIds.includes(c.id);
                  return `<button type="button" class="lr-action-btn" dir="rtl" data-match-fa="${escapeHtml(c.id)}" ${done ? 'disabled' : ''} style="padding:12px;text-align:right;opacity:${done ? '0.35' : '1'};color:#FDE047;">${escapeHtml(c.translation)}</button>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;

      sessionArea.querySelector('#match-reset-btn')?.addEventListener('click', () => {
        state.matchedIds = [];
        state.selectedMatchEn = null;
        renderPhrasePumpView();
      });
      sessionArea.querySelectorAll('[data-match-en]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedMatchEn = btn.getAttribute('data-match-en');
          renderPhrasePumpView();
        });
      });
      sessionArea.querySelectorAll('[data-match-fa]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const targetId = btn.getAttribute('data-match-fa');
          if (state.selectedMatchEn && state.selectedMatchEn === targetId) {
            state.matchedIds.push(targetId);
            state.selectedMatchEn = null;
            await Database.reviewCard(targetId, true);
            await refreshPortalData();
          } else {
            state.selectedMatchEn = null;
            renderPhrasePumpView();
          }
        });
      });
      return;
    }

    const clozeSentence = activeCard.contextSentence
      ? activeCard.contextSentence.replace(new RegExp(escapeRegExp(activeCard.word), 'gi'), ' [ _____ ] ')
      : `Contextual usage of [ ${activeCard.word} ]`;

    sessionArea.innerHTML = `
      <div>
        <div class="lr-fc-meta-bar">
          <div class="lr-fc-meta-info" style="color:#4ade80;">
            <span>${escapeHtml(t('stageLabel'))} ${activeCard.leitnerBox || 1}</span>
            <span class="lr-cefr-badge" dir="ltr">${escapeHtml(activeCard.cefr || 'B1')}</span>
          </div>
          <button type="button" class="lr-action-btn" id="pump-speak-btn">${escapeHtml(t('speakBtn'))}</button>
        </div>
        <div dir="ltr" style="font-size:18px;font-weight:700;margin-bottom:8px;text-align:left;unicode-bidi:plaintext;">
          ${state.pumpRevealed ? escapeHtml(activeCard.contextSentence || activeCard.word) : escapeHtml(clozeSentence)}
        </div>
        <div style="font-size:15px;color:#fde047;margin-bottom:14px;" dir="rtl">
          ${escapeHtml(activeCard.contextTranslation || activeCard.translation)}
        </div>

        ${
          state.pumpRevealed
            ? `
          <div style="padding:12px;background:#161924;border-radius:8px;margin-bottom:14px;">
            <div style="font-size:20px;font-weight:800;color:#fff;"><span dir="ltr">${escapeHtml(activeCard.word)}</span> <span dir="ltr" style="font-size:13px;color:#38bdf8;">${escapeHtml(activeCard.phonetic || '')}</span> — <span dir="rtl" style="color:#4ade80;">${escapeHtml(activeCard.translation)}</span></div>
            ${activeCard.aiExplanation ? `<div dir="rtl" style="font-size:12px;color:#d8b4fe;margin-top:6px;">${escapeHtml(activeCard.aiExplanation)}</div>` : ''}
          </div>
          <div style="display:flex;gap:10px;">
            <button type="button" class="lr-action-btn" id="pump-grade-fail" style="flex:1;border-color:#ef4444;color:#fca5a5;">${escapeHtml(t('clozeFail'))}</button>
            <button type="button" class="lr-btn-purple" id="pump-grade-pass" style="flex:1;background:#16a34a;">${escapeHtml(t('clozePass'))}</button>
          </div>`
            : `<button type="button" class="lr-btn-purple" id="pump-reveal-btn" style="width:100%;">${escapeHtml(t('clozeReveal'))}</button>`
        }
      </div>
    `;

    sessionArea.querySelector('#pump-speak-btn')?.addEventListener('click', () => {
      speakText(activeCard.contextSentence || activeCard.word);
    });
    sessionArea.querySelector('#pump-reveal-btn')?.addEventListener('click', () => {
      state.pumpRevealed = true;
      speakText(activeCard.word);
      renderPhrasePumpView();
    });
    sessionArea.querySelector('#pump-grade-fail')?.addEventListener('click', async () => {
      state.pumpRevealed = false;
      await Database.reviewCard(activeCard.id, false);
      await refreshPortalData();
    });
    sessionArea.querySelector('#pump-grade-pass')?.addEventListener('click', async () => {
      state.pumpRevealed = false;
      state.pumpIndex += 1;
      await Database.reviewCard(activeCard.id, true);
      await refreshPortalData();
    });
  }

  function renderSavedItemsView() {
    const tbody = document.getElementById('saved-table-body');
    if (!tbody) return;

    if (state.savedTypeFilter === 'sentence') {
      tbody.innerHTML = state.sentences.length === 0
        ? `<tr><td colspan="7" style="text-align:center;color:#a1a1aa;">${escapeHtml(t('noSentences'))}</td></tr>`
        : state.sentences
            .map(
              (s) => `
          <tr>
            <td><span class="dot purple"></span> ${escapeHtml(t('sentenceBadge'))}</td>
            <td dir="ltr" style="text-align:left;unicode-bidi:plaintext;"><strong>${escapeHtml(s.text)}</strong></td>
            <td dir="rtl">${escapeHtml(s.translation)}</td>
            <td>—</td>
            <td>—</td>
            <td>${escapeHtml(s.videoTitle || t('defaultSource'))}</td>
            <td><button type="button" class="lr-action-btn" data-del-sent="${escapeHtml(s.id)}">🗑</button></td>
          </tr>`
            )
            .join('');
      tbody.querySelectorAll('[data-del-sent]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await Database.deleteSavedSentence(btn.getAttribute('data-del-sent'));
          await refreshPortalData();
        });
      });
      return;
    }

    const q = state.savedSearch.toLowerCase().trim();
    const filtered = state.cards.filter((c) => {
      if (state.savedTypeFilter === 'word' && c.type === 'phrase') return false;
      if (state.savedTypeFilter === 'phrase' && c.type !== 'phrase') return false;
      if (state.savedStatusFilter !== 'all' && c.status !== state.savedStatusFilter) return false;
      if (q) {
        const hay = `${c.word} ${c.translation} ${c.contextSentence}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    tbody.innerHTML = filtered.length === 0
      ? `<tr><td colspan="7" style="text-align:center;color:#a1a1aa;">${escapeHtml(t('noMatchingSaved'))}</td></tr>`
      : filtered
          .map(
            (c) => `
        <tr>
          <td>
            <select data-row-status="${escapeHtml(c.id)}" style="background:#0B0D14;color:#fff;border:1px solid #3f3f46;border-radius:6px;padding:4px 6px;font-family:inherit;">
              <option value="learning" ${c.status === 'learning' ? 'selected' : ''}>${escapeHtml(t('statusLearningOpt', { box: c.leitnerBox || 1 }))}</option>
              <option value="known" ${c.status === 'known' ? 'selected' : ''}>${escapeHtml(t('statusKnownOpt'))}</option>
              <option value="ignored" ${c.status === 'ignored' ? 'selected' : ''}>${escapeHtml(t('statusIgnoredOpt'))}</option>
            </select>
          </td>
          <td dir="ltr" style="text-align:left;unicode-bidi:plaintext;">
            <button type="button" class="lr-action-btn" data-speak-word="${escapeHtml(c.word)}">🔊</button>
            <strong style="margin-left:6px;">${escapeHtml(c.word)}</strong>
            ${c.type === 'phrase' ? `<span style="margin-left:6px;font-size:10px;background:rgba(124,92,252,0.25);color:#C4B5FD;padding:2px 6px;border-radius:4px;">${escapeHtml(t('phraseBadge'))}</span>` : ''}
          </td>
          <td dir="rtl" style="color:#fde047;font-weight:600;">${escapeHtml(c.translation)}</td>
          <td dir="ltr" style="text-align:left;unicode-bidi:plaintext;">${escapeHtml(c.contextSentence || '—')}</td>
          <td dir="ltr" style="white-space:nowrap;">${escapeHtml(c.cefr || 'B1')} (${escapeHtml(c.freqTag || 'tag 2k')})</td>
          <td>${escapeHtml(c.videoTitle || t('defaultSource'))}</td>
          <td><button type="button" class="lr-action-btn" data-del-card="${escapeHtml(c.id)}">🗑</button></td>
        </tr>`
          )
          .join('');

    tbody.querySelectorAll('[data-speak-word]').forEach((btn) => {
      btn.addEventListener('click', () => speakText(btn.getAttribute('data-speak-word')));
    });

    tbody.querySelectorAll('[data-row-status]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        const id = sel.getAttribute('data-row-status');
        const card = await Database.getCardByWord(id);
        if (card) {
          await Database.saveCard(Object.assign({}, card, { status: sel.value }));
          await refreshPortalData();
        }
      });
    });

    tbody.querySelectorAll('[data-del-card]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await Database.deleteCard(btn.getAttribute('data-del-card'));
        await refreshPortalData();
      });
    });
  }

  function renderDrillsView() {
    const box = document.getElementById('drills-stage-box');
    if (!box) return;
    const pool = state.cards.length > 0 ? state.cards : [];
    if (!pool.length) {
      box.innerHTML = `<p style="margin-top:16px;color:#94A3B8;">${escapeHtml(t('drillsEmpty'))}</p>`;
      return;
    }
    const item = pool[state.drillIndex % pool.length];
    box.innerHTML = `
      <div style="background:#121521;border:1px solid rgba(124,92,252,0.3);border-radius:14px;padding:22px;margin-top:16px;">
        <div style="font-size:12px;color:#A78BFA;font-weight:700;margin-bottom:8px;">${escapeHtml(t('drillHeader', { num: (state.drillIndex % pool.length) + 1 }))}</div>
        <h3 dir="ltr" style="font-size:20px;margin-bottom:8px;text-align:left;unicode-bidi:plaintext;">${escapeHtml(item.contextSentence || `Use "${item.word}" in context`)}</h3>
        <p dir="rtl" style="color:#fde047;font-size:15px;margin-bottom:14px;">${escapeHtml(item.contextTranslation || item.translation)}</p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <button type="button" class="lr-btn-purple" id="drill-listen-btn">${escapeHtml(t('drillListen'))}</button>
          <button type="button" class="lr-action-btn" id="drill-next-btn">${escapeHtml(t('drillNext'))}</button>
        </div>
      </div>
    `;
    box.querySelector('#drill-listen-btn')?.addEventListener('click', () => speakText(item.contextSentence || item.word));
    box.querySelector('#drill-next-btn')?.addEventListener('click', () => {
      state.drillIndex += 1;
      renderDrillsView();
    });
  }

  function renderPortalSettingsView() {
    const container = document.getElementById('portal-settings-container');
    if (!container) return;
    const s = state.settings;

    container.innerHTML = `
      <div style="background:#121521;border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:24px;max-width:860px;">
        <h2 style="margin-bottom:16px;font-size:17px;">${escapeHtml(t('settingsHeader'))}</h2>
        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:20px;">
          <div>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;font-size:13px;">
              <span>${escapeHtml(t('setKaraoke'))}</span>
              <input type="checkbox" id="ps-karaoke" ${s.wordByWordHighlight !== false ? 'checked' : ''} />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;font-size:13px;">
              <span>${escapeHtml(t('setHoverPause'))}</span>
              <input type="checkbox" id="ps-hoverpause" ${s.hoverPauseAtCueEnd !== false ? 'checked' : ''} />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;font-size:13px;">
              <span>${escapeHtml(t('setHidePlaybar'))}</span>
              <input type="checkbox" id="ps-hide-playbar" ${s.hidePlaybackBar ? 'checked' : ''} />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;font-size:13px;">
              <span>${escapeHtml(t('setAutoPause'))}</span>
              <input type="checkbox" id="ps-autopause" ${s.autoPausePerCue ? 'checked' : ''} />
            </label>
          </div>
          <div>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;font-size:13px;">
              <span>${escapeHtml(t('setBgOpacity', { val: s.subtitleBgOpacity ?? 75 }))}</span>
              <input type="range" id="ps-opacity" min="0" max="100" value="${s.subtitleBgOpacity ?? 75}" />
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px;font-size:13px;">
              <span>${escapeHtml(t('setTextStyle'))}</span>
              <select id="ps-text-style" style="background:#0B0D14;color:#fff;padding:6px 10px;border-radius:6px;border:1px solid rgba(255,255,255,0.18);font-family:inherit;">
                <option value="shadow" ${s.subtitleTextStyle === 'shadow' ? 'selected' : ''}>${escapeHtml(t('styleShadow'))}</option>
                <option value="outline" ${s.subtitleTextStyle === 'outline' ? 'selected' : ''}>${escapeHtml(t('styleOutline'))}</option>
                <option value="raised" ${s.subtitleTextStyle === 'raised' ? 'selected' : ''}>${escapeHtml(t('styleRaised'))}</option>
                <option value="netflix" ${s.subtitleTextStyle === 'netflix' ? 'selected' : ''}>${escapeHtml(t('styleNetflix'))}</option>
                <option value="none" ${s.subtitleTextStyle === 'none' ? 'selected' : ''}>${escapeHtml(t('styleNone'))}</option>
              </select>
            </label>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#ps-karaoke')?.addEventListener('change', async (e) => {
      await Database.saveSettings({ wordByWordHighlight: e.target.checked });
      await refreshPortalData();
    });
    container.querySelector('#ps-hoverpause')?.addEventListener('change', async (e) => {
      await Database.saveSettings({ hoverPauseAtCueEnd: e.target.checked });
      await refreshPortalData();
    });
    container.querySelector('#ps-hide-playbar')?.addEventListener('change', async (e) => {
      await Database.saveSettings({ hidePlaybackBar: e.target.checked });
      await refreshPortalData();
    });
    container.querySelector('#ps-autopause')?.addEventListener('change', async (e) => {
      await Database.saveSettings({ autoPausePerCue: e.target.checked });
      await refreshPortalData();
    });
    container.querySelector('#ps-opacity')?.addEventListener('input', async (e) => {
      await Database.saveSettings({ subtitleBgOpacity: Number(e.target.value) });
      await refreshPortalData();
    });
    container.querySelector('#ps-text-style')?.addEventListener('change', async (e) => {
      await Database.saveSettings({ subtitleTextStyle: e.target.value });
      await refreshPortalData();
    });
  }

  async function seedDemoVocabulary() {
    const samples = [
      {
        word: 'going through',
        type: 'phrase',
        translation: 'پشت سر گذاشتن، تجربه کردن، عبور کردن از',
        pos: 'phrasal verb',
        phonetic: '/ˈɡoʊɪŋ θruː/',
        contextSentence: 'We are going through a revolution right now in language learning.',
        contextTranslation: 'ما همین الان در حال پشت سر گذاشتن یک انقلاب در یادگیری زبان هستیم.',
        aiExplanation: 'عبارت فعلی چندکلمه‌ای (Phrasal Verb • B1)',
        videoTitle: 'Cunt Academy — Language Reactor Showcase',
        status: 'learning',
        leitnerBox: 1
      },
      {
        word: 'most people',
        type: 'phrase',
        translation: 'اکثر مردم، بیشتر افراد',
        pos: 'collocation',
        phonetic: '/moʊst ˈpiːpəl/',
        contextSentence: 'Now most people will probably fall somewhere in between.',
        contextTranslation: 'حالا اکثر مردم احتمالاً جایی در این میان قرار می‌گیرند.',
        aiExplanation: 'هم‌نشینی پرتکرار (Collocation • A2)',
        videoTitle: 'Cunt Academy — Language Reactor Showcase',
        status: 'learning',
        leitnerBox: 2
      },
      {
        word: 'revolution',
        type: 'word',
        translation: 'انقلاب، دگرگونی بنیادین، چرخش',
        pos: 'noun',
        phonetic: '/ˌrevəˈluːʃən/',
        contextSentence: 'We are going through a revolution right now.',
        contextTranslation: 'ما همین الان در حال تجربه یک انقلاب هستیم.',
        aiExplanation: 'اسم (سطح B1 • tag 1k)',
        videoTitle: 'Cunt Academy — Language Reactor Showcase',
        status: 'learning',
        leitnerBox: 1
      },
      {
        word: 'figure out',
        type: 'phrase',
        translation: 'سر درآوردن، فهمیدن، کشف کردن راه حل',
        pos: 'phrasal verb',
        phonetic: '/ˈfɪɡjər aʊt/',
        contextSentence: 'You can quickly figure out the exact meaning of any phrasal verb.',
        contextTranslation: 'می‌توانید به سرعت معنی دقیق هر فعل عبارتی را بفهمید.',
        aiExplanation: 'فعل عبارتی جدایی‌پذیر (Phrasal Verb • B1)',
        videoTitle: 'Cunt Academy — Trancy Showcase',
        status: 'learning',
        leitnerBox: 3
      }
    ];

    for (const item of samples) {
      await Database.saveCard(item);
    }
    await refreshPortalData();
  }

  function bindEvents() {
    document.querySelectorAll('[data-ui-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setUiLang(btn.getAttribute('data-ui-lang'));
      });
    });

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeNav = btn.getAttribute('data-nav');
        document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.lr-view').forEach((v) => v.classList.toggle('active', v.id === `view-${state.activeNav}`));
      });
    });

    document.querySelectorAll('[data-practice-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.practiceMode = btn.getAttribute('data-practice-mode');
        state.pumpRevealed = false;
        document.querySelectorAll('[data-practice-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        renderPhrasePumpView();
      });
    });

    document.querySelectorAll('[data-saved-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.savedTypeFilter = btn.getAttribute('data-saved-type');
        document.querySelectorAll('[data-saved-type]').forEach((b) => b.classList.toggle('active', b === btn));
        renderSavedItemsView();
      });
    });

    document.getElementById('saved-search-input')?.addEventListener('input', (e) => {
      state.savedSearch = e.target.value;
      renderSavedItemsView();
    });

    document.getElementById('saved-status-filter')?.addEventListener('change', (e) => {
      state.savedStatusFilter = e.target.value;
      renderSavedItemsView();
    });

    document.getElementById('lr-seed-demo-btn')?.addEventListener('click', seedDemoVocabulary);

    document.getElementById('lr-export-json-btn')?.addEventListener('click', async () => {
      const data = await Database.exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cunt-academy-backup.json';
      a.click();
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    applyStaticTranslations();
    bindEvents();
    await refreshPortalData();
  });
})();
