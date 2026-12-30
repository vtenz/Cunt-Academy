import React, { useState, useMemo, useEffect } from 'react';
import {
  LeitnerCard,
  SavedSentence,
  LanguageReactorSettings,
  AnkiGrade,
  WORD_COLOR_PRESETS,
  computePhrasePumpPipelineCounts,
  computeAnkiDeckCounts,
  computeAnkiNextIntervals,
  getDueAnkiQueue,
  normalizeForQuizComparison,
  toPersianDigits,
  formatTimestamp,
  DAY_MS,
} from '../utils/linguatubeLogic';
import { requestOnDemandGeminiCoachTip } from '../services/geminiService';
import {
  AiFlashcardDraft,
  aiFlashcardDraftToLeitnerCardPatch,
  designFlashcardWithAi,
  formatAiModelBadge,
  hasConfiguredAiKey,
  loadAiProviderConfig,
} from '../services/aiProviderService';
import { RichFlashcardBack } from './RichFlashcardBack';
import { AiFlashcardPreviewModal } from './AiFlashcardPreviewModal';
import {
  WordLogHeaderArt,
  WordLogQuickAddIcon,
  WordLogEmptyMascot,
  WordLogSidebarStickers,
  PressedLeafDivider,
  TinyBookmarkRibbon,
} from './WordLogHeaderArt';
import {
  AnkiHeroBanner,
  ConstellationCardDivider,
  AnkiSidebarAlmanacArt,
  AnkiStarJarPlaque,
  AnkiFinishedMascot,
} from './AnkiFlashcardsArt';

export type PortalSubView = 'phrasepump' | 'saved' | 'drills' | 'settings';
export type PracticeStudioMode = 'flashcards' | 'cloze' | 'dictation' | 'builder' | 'match';

interface LeitnerCenterViewProps {
  activeSubView: PortalSubView;
  onChangeSubView: (view: PortalSubView) => void;
  cards: LeitnerCard[];
  savedSentences: SavedSentence[];
  settings: LanguageReactorSettings;
  onUpdateSettings: (patch: Partial<LanguageReactorSettings>) => void;
  onGradeCard: (cardId: string, grade: AnkiGrade) => void;
  onUpdateCardBack: (
    cardId: string,
    patch: {
      translationFa?: string;
      customNotesFa?: string;
      contextSentenceEn?: string;
      contextSentenceFa?: string;
      aiExplanationFa?: string;
      miniMeaningsFa?: string[];
      posEntries?: LeitnerCard['posEntries'];
      tatoebaExamples?: LeitnerCard['tatoebaExamples'];
      englishDefinition?: string;
      phonetic?: string;
      cefr?: string;
      lemma?: string;
      aiCard?: LeitnerCard['aiCard'];
    }
  ) => void;
  onUpdateCardStatus: (cardId: string, status: 'learning' | 'known' | 'ignored') => void;
  onDeleteCard: (cardId: string) => void;
  onDeleteSentence: (sentenceId: string) => void;
  onAddCard: (cardInput: Partial<LeitnerCard> & { word: string; translationFa: string }) => void;
  onBulkImport: (imported: LeitnerCard[]) => void;
}

export const LeitnerCenterView: React.FC<LeitnerCenterViewProps> = ({
  activeSubView,
  onChangeSubView,
  cards,
  savedSentences,
  settings,
  onUpdateSettings,
  onGradeCard,
  onUpdateCardBack,
  onUpdateCardStatus,
  onDeleteCard,
  onDeleteSentence,
  onAddCard,
}) => {
  // 5-Mode Practice Studio State
  const [practiceMode, setPracticeMode] = useState<PracticeStudioMode>('flashcards');
  const [pumpRevealed, setPumpRevealed] = useState<boolean>(false);
  const [pumpIndex, setPumpIndex] = useState<number>(0);
  const [todayReviewedCount, setTodayReviewedCount] = useState<number>(0);
  const [selectedStageFilter, setSelectedStageFilter] = useState<'all' | 'marked' | 'learning_now' | 'learned'>('all');
  const [customStudyAhead, setCustomStudyAhead] = useState<boolean>(false);
  const [lastGradedFeedback, setLastGradedFeedback] = useState<string | null>(null);

  // Back of Flashcard Inline Editor State
  const [isEditingCardBack, setIsEditingCardBack] = useState<boolean>(false);
  const [editBackTranslationFa, setEditBackTranslationFa] = useState<string>('');
  const [editBackCustomNotesFa, setEditBackCustomNotesFa] = useState<string>('');
  const [editBackContextFa, setEditBackContextFa] = useState<string>('');
  const [flashcardAiLoadingId, setFlashcardAiLoadingId] = useState<string | null>(null);
  const [flashcardAiGeneratedMap, setFlashcardAiGeneratedMap] = useState<Record<string, string>>({});

  // Upgrade existing flashcard back with AI + Preview & Confirm Modal
  const [upgradeModalCard, setUpgradeModalCard] = useState<LeitnerCard | null>(null);
  const [upgradeLoading, setUpgradeLoading] = useState<boolean>(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [upgradeDraft, setUpgradeDraft] = useState<AiFlashcardDraft | null>(null);
  const [upgradeLatencyMs, setUpgradeLatencyMs] = useState<number | null>(null);
  const [upgradeBadge, setUpgradeBadge] = useState<string>('');

  // Saved Table Row Editor State
  const [editingSavedRowId, setEditingSavedRowId] = useState<string | null>(null);
  const [savedRowTranslationFa, setSavedRowTranslationFa] = useState<string>('');
  const [savedRowNotesFa, setSavedRowNotesFa] = useState<string>('');

  // Sentence Builder (Word Scramble) State
  const [builderSelectedIndices, setBuilderSelectedIndices] = useState<number[]>([]);
  const [builderFeedback, setBuilderFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Speed Match State
  const [selectedMatchEnId, setSelectedMatchEnId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);

  // Saved Items tab state
  const [savedTabType, setSavedTabType] = useState<'all' | 'words' | 'phrases' | 'sentences'>('all');
  const [savedStatusFilter, setSavedStatusFilter] = useState<'all' | 'learning' | 'known' | 'ignored'>('all');
  const [savedFreqFilter, setSavedFreqFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [newWordEn, setNewWordEn] = useState<string>('');
  const [newWordFa, setNewWordFa] = useState<string>('');
  const [newWordContext, setNewWordContext] = useState<string>('');

  // Dictation / FSI Drills state
  const [drillIndex, setDrillIndex] = useState<number>(0);
  const [drillInput, setDrillInput] = useState<string>('');
  const [drillFeedback, setDrillFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const now = Date.now();
  const pipeline = useMemo(() => computePhrasePumpPipelineCounts(cards, now), [cards, now]);
  const ankiCounts = useMemo(() => computeAnkiDeckCounts(cards, now), [cards, now]);

  // Strict AnkiDroid Due-Only Queue: cards scheduled for 1d / 4d / 10d leave this queue immediately!
  const pumpQueue = useMemo(
    () => getDueAnkiQueue(cards, now, selectedStageFilter, customStudyAhead),
    [cards, now, selectedStageFilter, customStudyAhead]
  );

  const activePumpCard = pumpQueue.length > 0 ? pumpQueue[pumpIndex % pumpQueue.length] : null;
  const ankiNextPreview = useMemo(
    () => (activePumpCard ? computeAnkiNextIntervals(activePumpCard) : null),
    [activePumpCard]
  );

  const openCardBackEditor = (card: LeitnerCard) => {
    setEditBackTranslationFa(card.translationFa || '');
    setEditBackCustomNotesFa(card.customNotesFa || '');
    setEditBackContextFa(card.contextSentenceFa || '');
    setIsEditingCardBack(true);
  };

  const handleSaveCardBackEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePumpCard) return;
    onUpdateCardBack(activePumpCard.id, {
      translationFa: editBackTranslationFa,
      customNotesFa: editBackCustomNotesFa,
      contextSentenceFa: editBackContextFa,
    });
    setIsEditingCardBack(false);
    setLastGradedFeedback(`✓ معنی و یادداشت پشت کارت «${activePumpCard.word}» ذخیره شد`);
    setTimeout(() => setLastGradedFeedback(null), 3000);
  };

  const handleOpenUpgradeWithAi = async (card: LeitnerCard) => {
    const cfg = loadAiProviderConfig();
    setUpgradeModalCard(card);
    setUpgradeBadge(hasConfiguredAiKey(cfg) ? formatAiModelBadge(cfg) : '');
    setUpgradeError(null);
    setUpgradeDraft(null);
    setUpgradeLatencyMs(null);
    setUpgradeLoading(true);
    try {
      const res = await designFlashcardWithAi(
        {
          word: card.word,
          contextSentenceEn: card.contextSentenceEn,
          contextSentenceFa: card.contextSentenceFa,
          videoTitle: card.videoTitle,
          currentMeaningFa: card.translationFa,
          fallbackPhonetic: card.phonetic,
          fallbackCefr: card.cefr,
        },
        cfg
      );
      setUpgradeDraft(res.draft);
      setUpgradeLatencyMs(res.latencyMs);
      setUpgradeBadge(res.badge);
    } catch (err) {
      setUpgradeError(err instanceof Error ? err.message : String(err));
    } finally {
      setUpgradeLoading(false);
    }
  };

  const handleConfirmUpgradeCard = ({
    draft,
    translationFa,
    customNotesFa,
  }: {
    draft: AiFlashcardDraft;
    translationFa: string;
    customNotesFa: string;
  }) => {
    if (!upgradeModalCard) return;
    const patch = aiFlashcardDraftToLeitnerCardPatch(draft, {
      translationFa,
      customNotesFa: customNotesFa || upgradeModalCard.customNotesFa,
    });
    onUpdateCardBack(upgradeModalCard.id, {
      translationFa: patch.translationFa,
      customNotesFa: patch.customNotesFa,
      contextSentenceFa: patch.contextSentenceFa,
      aiExplanationFa: patch.aiExplanationFa,
      miniMeaningsFa: patch.miniMeaningsFa,
      posEntries: patch.posEntries,
      tatoebaExamples: patch.tatoebaExamples,
      englishDefinition: patch.englishDefinition,
      phonetic: patch.phonetic,
      cefr: patch.cefr,
      lemma: patch.lemma,
      aiCard: patch.aiCard,
    });
    setUpgradeModalCard(null);
    setLastGradedFeedback(`پشت کارت «${draft.word}» با طراحی حرفه‌ای AI به‌روزرسانی شد`);
    setTimeout(() => setLastGradedFeedback(null), 3500);
  };

  const speakText = (text: string) => {
    try {
      if ('speechSynthesis' in window && text) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US';
        u.rate = 0.95;
        window.speechSynthesis.speak(u);
      }
    } catch {
      // ignore
    }
  };

  const handlePumpGrade = (grade: AnkiGrade) => {
    if (!activePumpCard || !ankiNextPreview) return;
    const labelMap: Record<string, string> = {
      again: ankiNextPreview.againLabel,
      wrong: ankiNextPreview.againLabel,
      hard: ankiNextPreview.hardLabel,
      good: ankiNextPreview.goodLabel,
      correct: ankiNextPreview.goodLabel,
      easy: ankiNextPreview.easyLabel,
    };
    const intervalChosen = labelMap[grade] || ankiNextPreview.goodLabel;
    const wordGraded = activePumpCard.word;

    onGradeCard(activePumpCard.id, grade);
    setPumpRevealed(false);
    setIsEditingCardBack(false);
    setBuilderSelectedIndices([]);
    setBuilderFeedback('idle');
    setDrillInput('');
    setDrillFeedback('idle');
    setTodayReviewedCount((c) => c + 1);
    setPumpIndex(0);

    if (grade === 'again' || grade === 'wrong') {
      setLastGradedFeedback(`↻ کارت «${wordGraded}» به حالت بازآموزی (< 10m) برگشت`);
    } else {
      setLastGradedFeedback(
        `✓ کارت «${wordGraded}» زمان‌بندی شد برای ${intervalChosen} و از صف مرور امروز خارج شد`
      );
    }
    setTimeout(() => setLastGradedFeedback(null), 3500);
  };

  // Manual Spacebar Flip + Anki 1/2/3/4 Shortcuts (ONLY when user presses key, NO automatic timer!)
  useEffect(() => {
    if (activeSubView !== 'phrasepump' || practiceMode !== 'flashcards') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setPumpRevealed((prev) => {
          const next = !prev;
          if (next && activePumpCard) speakText(activePumpCard.word);
          return next;
        });
      } else if (pumpRevealed && activePumpCard) {
        if (e.key === '1') {
          e.preventDefault();
          handlePumpGrade('again');
        } else if (e.key === '2') {
          e.preventDefault();
          handlePumpGrade('hard');
        } else if (e.key === '3') {
          e.preventDefault();
          handlePumpGrade('good');
        } else if (e.key === '4') {
          e.preventDefault();
          handlePumpGrade('easy');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Scrambled words for Mode 4: Phrase & Sentence Builder
  const builderWordTiles = useMemo(() => {
    if (!activePumpCard) return [];
    const rawSentence = activePumpCard.contextSentenceEn || activePumpCard.word;
    const words = rawSentence
      .replace(/[.!?]+$/g, '')
      .split(/\s+/)
      .filter(Boolean);
    return words.map((w, idx) => ({ word: w, origIndex: idx })).sort((a, b) => {
      const hashA = (a.word.charCodeAt(0) * 17 + a.origIndex * 31) % 97;
      const hashB = (b.word.charCodeAt(0) * 17 + b.origIndex * 31) % 97;
      return hashA - hashB;
    });
  }, [activePumpCard]);

  const filteredSavedCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((c) => {
      if (savedTabType === 'words' && c.isPhrase) return false;
      if (savedTabType === 'phrases' && !c.isPhrase) return false;
      if (savedStatusFilter !== 'all' && (c.status || 'learning') !== savedStatusFilter) return false;
      if (savedFreqFilter !== 'all' && (c.freqTag || 'tag 3k') !== savedFreqFilter) return false;
      if (q) {
        const hay = `${c.word} ${c.translationFa} ${c.customNotesFa || ''} ${c.contextSentenceEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cards, savedTabType, savedStatusFilter, savedFreqFilter, searchQuery]);

  const handleExportSavedCsv = () => {
    const header =
      'Word,Type,AnkiState,IntervalDays,EaseFactor,CEFR,Frequency,Persian Translation,Personal Notes,Context Sentence,Video Source';
    const rows = cards.map((c) =>
      [
        `"${c.word.replace(/"/g, '""')}"`,
        c.isPhrase ? 'Phrase/Idiom' : 'Word',
        c.ankiState || 'review',
        c.intervalDays ?? 0,
        c.easeFactor ?? 2.5,
        c.cefr || 'B1',
        c.freqTag || 'tag 3k',
        `"${c.translationFa.replace(/"/g, '""')}"`,
        `"${(c.customNotesFa || '').replace(/"/g, '""')}"`,
        `"${(c.contextSentenceEn || '').replace(/"/g, '""')}"`,
        `"${(c.videoTitle || '').replace(/"/g, '""')}"`,
      ].join(',')
    );
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cunt-academy-ankidroid-deck.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Top Portal Sub-Navigation Bar — authentic ribo.zone/free beveled file-folder tabs */}
      <div className="ribo-folder-tabs justify-between gap-2 pb-0">
        <div className="flex flex-wrap items-end gap-1.5">
          <button
            type="button"
            data-testid="portal-tab-phrasepump"
            onClick={() => onChangeSubView('phrasepump')}
            className={`ribo-folder-tab inline-flex items-center gap-1.5 ${
              activeSubView === 'phrasepump' ? 'is-active' : ''
            }`}
          >
            <span>⚡</span>
            <span>
              AnkiDroid Flashcards &amp; Practice ({toPersianDigits(ankiCounts.totalDueToday)} مرور امروز)
            </span>
          </button>

          <button
            type="button"
            data-testid="portal-tab-saved"
            onClick={() => onChangeSubView('saved')}
            className={`ribo-folder-tab inline-flex items-center gap-1.5 ${
              activeSubView === 'saved' ? 'is-active' : ''
            }`}
          >
            <span>📓</span>
            <span className="tabular-nums">Saved Words &amp; Back Editor ({toPersianDigits(cards.length)})</span>
          </button>

          <button
            type="button"
            data-testid="portal-tab-drills"
            onClick={() => onChangeSubView('drills')}
            className={`ribo-folder-tab inline-flex items-center gap-1.5 ${
              activeSubView === 'drills' ? 'is-active' : ''
            }`}
          >
            <span>🎧</span>
            <span>Shadowing &amp; Active Recall Lab</span>
          </button>

          <button
            type="button"
            data-testid="portal-tab-settings"
            onClick={() => onChangeSubView('settings')}
            className={`ribo-folder-tab inline-flex items-center gap-1.5 ${
              activeSubView === 'settings' ? 'is-active' : ''
            }`}
          >
            <span>🏮</span>
            <span>Settings (Subtitles &amp; Word Colors)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportSavedCsv}
          className="ribo-bevel-btn mb-1.5 px-3 py-1.5 text-xs"
        >
          📤 Export Anki CSV
        </button>
      </div>

      {/* =====================================================================
          SUB-VIEW 1: ANKIDROID SM-2 FLASHCARDS + 5-MODE PRACTICE STUDIO
         ===================================================================== */}
      {activeSubView === 'phrasepump' && (
        <div className="space-y-5 pt-1">
          {/* Bespoke Starlight Wooden Leitner Box Banner + Sleepy Owl + Bunny Librarian + 3-Counter Strip */}
          <AnkiHeroBanner
            newCount={ankiCounts.newCount}
            learningCount={ankiCounts.learningCount}
            reviewDueCount={ankiCounts.reviewDueCount}
            todayReviewedCount={todayReviewedCount}
            remainingQueueCount={pumpQueue.length}
          />

          <ConstellationCardDivider />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left (8 Cols): Ruled Index-Card Study Stage */}
            <div
              data-testid="phrasepump-hero-card"
              className="lg:col-span-8 anki-hero-frame ribo-double-dotted p-4 sm:p-5 flex flex-col justify-between space-y-4 relative"
            >
              {lastGradedFeedback && (
                <div
                  dir="rtl"
                  data-testid="anki-schedule-toast"
                  className="px-3.5 py-2 bg-[var(--status-green-tint)] border border-dashed border-[var(--status-green)] text-[var(--status-green-text)] text-xs font-bold flex flex-wrap items-center justify-between gap-2"
                >
                  <span>✦ {lastGradedFeedback}</span>
                  <span className="text-[11px] font-mono font-bold tabular-nums">
                    باقی‌مانده امروز: {toPersianDigits(pumpQueue.length)} کارت
                  </span>
                </div>
              )}

              {/* 5 Practice Mode File-Tab Selector Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'flashcards', icon: '🃏', label: '۱. فلش‌کارت آنکی (Anki SM-2)' },
                      { id: 'cloze', icon: '🪭', label: '۲. جای خالی (PhrasePump Cloze)' },
                      { id: 'dictation', icon: '🎧', label: '۳. دیکته شنیداری (Dictation)' },
                      { id: 'builder', icon: '🧱', label: '۴. جمله‌ساز (Word Scramble)' },
                      { id: 'match', icon: '🧩', label: '۵. تطبیق سریع (Speed Match)' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      data-testid={`mode-btn-${m.id}`}
                      onClick={() => {
                        setPracticeMode(m.id);
                        setPumpRevealed(false);
                        setIsEditingCardBack(false);
                        setBuilderSelectedIndices([]);
                        setBuilderFeedback('idle');
                        setDrillInput('');
                        setDrillFeedback('idle');
                      }}
                      className={`anki-mode-tab ${practiceMode === m.id ? 'is-active' : ''}`}
                    >
                      <span>{m.icon}</span>
                      <span dir="rtl">{m.label}</span>
                    </button>
                  ))}
                </div>

                {customStudyAhead && (
                  <button
                    type="button"
                    onClick={() => setCustomStudyAhead(false)}
                    className="duo-btn duo-btn-orange px-3 py-1 text-[11px]"
                  >
                    خروج از مطالعه زودتر از موعد
                  </button>
                )}
              </div>

              {/* ACTIVE PRACTICE STAGE OR ANKIDROID CONGRATULATIONS SCREEN */}
              {activePumpCard && ankiNextPreview ? (
                <div className="space-y-4">
                  {/* Top Card Meta Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2 border-b border-dotted border-[var(--separator-strong)]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 border border-dotted border-[var(--separator-strong)] bg-[var(--accent-tint)] text-[var(--accent-blue)] font-semibold tabular-nums text-[11px]">
                        {activePumpCard.ankiState === 'new'
                          ? 'New Card (کارت جدید)'
                          : activePumpCard.ankiState === 'relearning' || activePumpCard.ankiState === 'learning'
                            ? 'Learning (< 1d)'
                            : `Review • فاصله فعلی: ${toPersianDigits(activePumpCard.intervalDays || 1)} روز`}{' '}
                        • Ease {Math.round((activePumpCard.easeFactor || 2.5) * 100)}%
                      </span>
                      <span className="px-2 py-0.5 border border-dotted border-[var(--separator)] bg-[var(--bg-surface-secondary)] text-[var(--label-secondary)] font-mono text-[11px]">
                        {activePumpCard.cefr || 'B1'} • {activePumpCard.freqTag || 'tag 2k'}
                      </span>
                      {activePumpCard.isPhrase && (
                        <span className="px-2 py-0.5 border border-dotted border-[var(--status-green)] bg-[var(--status-green-tint)] text-[var(--status-green-text)] font-bold text-[11px]">
                          🔗 Phrasal Verb / Idiom
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="edit-card-back-btn"
                        onClick={() => {
                          setPumpRevealed(true);
                          openCardBackEditor(activePumpCard);
                        }}
                        className="ribo-bevel-btn px-2.5 py-1 text-[11px] font-semibold"
                        style={{ color: 'var(--status-orange-text)' }}
                      >
                        ✏️ ویرایش پشت کارت
                      </button>
                      <button
                        type="button"
                        onClick={() => speakText(activePumpCard.contextSentenceEn || activePumpCard.word)}
                        className="ribo-bevel-btn px-2.5 py-1 text-[11px] font-semibold"
                        style={{ color: 'var(--accent-blue)' }}
                      >
                        🔊 پخش تلفظ
                      </button>
                    </div>
                  </div>

                  {/* MODE 1: ANKIDROID MANUAL-FLIP RULED INDEX CARD + INLINE BACK EDITOR + 4 SM-2 STAMPS */}
                  {practiceMode === 'flashcards' && (
                    <div className="space-y-4">
                      <div
                        data-testid="manual-flip-flashcard"
                        onClick={() => {
                          if (isEditingCardBack) return;
                          const next = !pumpRevealed;
                          setPumpRevealed(next);
                          if (next) speakText(activePumpCard.word);
                        }}
                        className="anki-index-card cursor-pointer select-none px-6 pt-12 pb-7 min-h-[268px] flex flex-col items-center justify-center text-center transition-colors"
                      >
                        <span className="anki-tape-mini" aria-hidden="true" />
                        <span
                          className="absolute top-2 left-3.5 text-[10px] font-mono tracking-[0.12em] uppercase"
                          style={{ color: 'var(--anki-ink)' }}
                        >
                          {!pumpRevealed ? 'index card · front' : isEditingCardBack ? 'editing · back' : 'index card · back'}
                        </span>
                        <span className="absolute top-2 right-3.5 text-[10px] font-mono text-[var(--label-secondary)] tabular-nums">
                          NO. {String(Math.max(1, todayReviewedCount + 1)).padStart(3, '0')}
                        </span>

                        {!pumpRevealed ? (
                          <>
                            <span
                              className="text-[11px] font-semibold mb-3 px-2 py-0.5 border border-dotted border-[var(--separator)] bg-[var(--bg-surface-secondary)]"
                              style={{ color: 'var(--anki-ink)' }}
                              dir="rtl"
                            >
                              برای دیدن پشت کارت کلیک کن یا کلید Space را بزن
                            </span>
                            <div
                              data-testid="flashcard-front-word"
                              className="text-3xl md:text-4xl font-black text-[var(--label-heading)] mb-1.5 tracking-tight"
                            >
                              {activePumpCard.word}
                            </div>
                            <div className="text-xs font-mono text-[var(--accent-blue)] mb-5">
                              {activePumpCard.phonetic}
                            </div>
                            <p className="text-[14px] text-[var(--label-secondary)] max-w-xl leading-7 border-t border-dotted border-[var(--separator)] pt-3">
                              &ldquo;{activePumpCard.contextSentenceEn}&rdquo;
                            </p>
                          </>
                        ) : isEditingCardBack ? (
                          <form
                            onClick={(e) => e.stopPropagation()}
                            onSubmit={handleSaveCardBackEdit}
                            dir="rtl"
                            data-testid="card-back-editor-form"
                            className="w-full max-w-xl text-right space-y-3 bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator-strong)] p-4"
                          >
                            <div className="flex items-center justify-between border-b border-dotted border-[var(--separator)] pb-2">
                              <span className="text-xs font-extrabold text-[var(--status-orange-text)]">
                                ✏️ ویرایش معنی و توضیحات پشت فلش‌کارت ({activePumpCard.word})
                              </span>
                              <button
                                type="button"
                                onClick={() => setIsEditingCardBack(false)}
                                className="text-[var(--label-secondary)] hover:text-[var(--label-primary)] text-xs cursor-pointer"
                              >
                                ✕ انصراف
                              </button>
                            </div>

                            <div>
                              <label className="block text-[11px] text-[var(--label-secondary)] mb-1">
                                معنی فارسی پشت کارت (می‌توانید چند معنی یا معنی دلخواه خودتان را بنویسید):
                              </label>
                              <input
                                type="text"
                                data-testid="edit-back-translation-input"
                                value={editBackTranslationFa}
                                onChange={(e) => setEditBackTranslationFa(e.target.value)}
                                className="w-full bg-[var(--bg-surface-primary)] border border-[var(--separator-strong)] px-3 py-2 text-xs text-[var(--label-primary)] font-bold"
                                placeholder="معنی فارسی..."
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-[var(--label-secondary)] mb-1">
                                یادداشت شخصی / نکات گرامری یا هم‌نشینی (نمایش در پشت کارت):
                              </label>
                              <textarea
                                rows={2}
                                data-testid="edit-back-notes-input"
                                value={editBackCustomNotesFa}
                                onChange={(e) => setEditBackCustomNotesFa(e.target.value)}
                                className="w-full bg-[var(--bg-surface-primary)] border border-[var(--separator-strong)] px-3 py-2 text-xs text-[var(--status-orange-text)]"
                                placeholder="مثلاً: در این ویدیو به معنی ... به کار رفته است"
                              />
                            </div>

                            <div>
                              <label className="block text-[11px] text-[var(--label-secondary)] mb-1">
                                ترجمه فارسی جمله نمونه:
                              </label>
                              <input
                                type="text"
                                value={editBackContextFa}
                                onChange={(e) => setEditBackContextFa(e.target.value)}
                                className="w-full bg-[var(--bg-surface-primary)] border border-[var(--separator-strong)] px-3 py-1.5 text-xs text-[var(--label-primary)]"
                              />
                            </div>

                            <div className="flex justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setIsEditingCardBack(false)}
                                className="ribo-bevel-btn px-3 py-1.5 text-xs"
                              >
                                لغو
                              </button>
                              <button
                                type="submit"
                                data-testid="save-card-back-btn"
                                className="hig-btn-primary px-4 py-1.5 text-xs font-bold"
                              >
                                💾 ذخیره تغییرات پشت کارت
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="w-full max-w-2xl mx-auto space-y-3">
                            <RichFlashcardBack
                              data={{
                                word: activePumpCard.word,
                                lemma: activePumpCard.lemma,
                                phonetic: activePumpCard.phonetic,
                                cefr: activePumpCard.cefr,
                                freqTag: activePumpCard.freqTag,
                                translationFa: activePumpCard.translationFa,
                                englishDefinition: activePumpCard.englishDefinition,
                                posEntries: activePumpCard.posEntries,
                                contextSentenceEn: activePumpCard.contextSentenceEn,
                                contextSentenceFa: activePumpCard.contextSentenceFa,
                                examples: activePumpCard.tatoebaExamples,
                                customNotesFa: activePumpCard.customNotesFa,
                                aiExplanationFa:
                                  flashcardAiGeneratedMap[activePumpCard.id] ||
                                  activePumpCard.aiExplanationFa,
                                aiCard: activePumpCard.aiCard,
                              }}
                              onSpeak={speakText}
                            />

                            {/* Action Row: Upgrade / Redesign Back with AI (Preview & Confirm) */}
                            <div
                              dir="rtl"
                              onClick={(e) => e.stopPropagation()}
                              className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-dotted border-[var(--separator)]"
                            >
                              <button
                                type="button"
                                data-testid="flashcard-upgrade-ai-btn"
                                onClick={() => handleOpenUpgradeWithAi(activePumpCard)}
                                className="duo-btn duo-btn-purple px-3.5 py-1.5 text-xs"
                              >
                                {activePumpCard.aiCard
                                  ? '✦ بازطراحی پشت کارت با AI'
                                  : '✦ ارتقای حرفه‌ای پشت کارت با AI (پیش‌نمایش)'}
                              </button>
                              <button
                                type="button"
                                data-testid="flashcard-ask-gemini-btn"
                                disabled={flashcardAiLoadingId === activePumpCard.id}
                                onClick={async () => {
                                  setFlashcardAiLoadingId(activePumpCard.id);
                                  try {
                                    const res = await requestOnDemandGeminiCoachTip({
                                      word: activePumpCard.word,
                                      translationFa: activePumpCard.translationFa,
                                      contextSentenceEn: activePumpCard.contextSentenceEn,
                                      contextSentenceFa: activePumpCard.contextSentenceFa,
                                    });
                                    const fullNote = `${res.mnemonicFa} — ${res.usageTipFa}`;
                                    setFlashcardAiGeneratedMap((prev) => ({
                                      ...prev,
                                      [activePumpCard.id]: fullNote,
                                    }));
                                    onUpdateCardBack(activePumpCard.id, {
                                      aiExplanationFa: fullNote,
                                    });
                                  } catch (err) {
                                    setFlashcardAiGeneratedMap((prev) => ({
                                      ...prev,
                                      [activePumpCard.id]:
                                        err instanceof Error ? `⚠️ ${err.message}` : 'خطا در ارتباط با AI',
                                    }));
                                  } finally {
                                    setFlashcardAiLoadingId(null);
                                  }
                                }}
                                className="ribo-bevel-btn px-3.5 py-1.5 text-xs"
                              >
                                {flashcardAiLoadingId === activePumpCard.id
                                  ? 'در حال دریافت نکته...'
                                  : 'دریافت نکته کوتاه حفظ'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Authentic AnkiDroid Bottom Action Bar: Show Answer OR 4 High-Contrast SM-2 Stamps */}
                      {!pumpRevealed ? (
                        <button
                          type="button"
                          data-testid="pump-reveal-btn"
                          onClick={() => {
                            setPumpRevealed(true);
                            speakText(activePumpCard.word);
                          }}
                          className="w-full hig-btn-primary py-3 text-sm font-bold tracking-wide"
                        >
                          نمایش پاسخ (Show Answer • Space)
                        </button>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <button
                            type="button"
                            data-testid="anki-btn-again"
                            onClick={() => handlePumpGrade('again')}
                            className="anki-grade-btn anki-grade-again"
                            dir="ltr"
                          >
                            <span className="text-[11px] font-mono opacity-90 tabular-nums">
                              {ankiNextPreview.againLabel}
                            </span>
                            <span className="text-xs font-black">
                              Again · دوباره (1)
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid="anki-btn-hard"
                            onClick={() => handlePumpGrade('hard')}
                            className="anki-grade-btn anki-grade-hard"
                            dir="ltr"
                          >
                            <span className="text-[11px] font-mono opacity-90 tabular-nums">
                              {ankiNextPreview.hardLabel}
                            </span>
                            <span className="text-xs font-black">
                              Hard · سخت (2)
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid="anki-btn-good"
                            onClick={() => handlePumpGrade('good')}
                            className="anki-grade-btn anki-grade-good"
                            dir="ltr"
                          >
                            <span
                              data-testid="anki-good-interval-label"
                              className="text-[11px] font-mono opacity-90 tabular-nums"
                            >
                              {ankiNextPreview.goodLabel}
                            </span>
                            <span className="text-xs font-black">
                              Good · خوب (3)
                            </span>
                          </button>

                          <button
                            type="button"
                            data-testid="anki-btn-easy"
                            onClick={() => handlePumpGrade('easy')}
                            className="anki-grade-btn anki-grade-easy"
                            dir="ltr"
                          >
                            <span
                              data-testid="anki-easy-interval-label"
                              className="text-[11px] font-mono opacity-90 tabular-nums"
                            >
                              {ankiNextPreview.easyLabel}
                            </span>
                            <span className="text-xs font-black">
                              Easy · آسان (4)
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* MODE 2: PHRASEPUMP CONTEXTUAL CLOZE */}
                  {practiceMode === 'cloze' && (
                    <div className="anki-index-card px-5 pt-12 pb-6 space-y-4">
                      <span className="anki-tape-mini" aria-hidden="true" />
                      <span
                        className="absolute top-2 left-3.5 text-[10px] font-mono tracking-[0.12em] uppercase"
                        style={{ color: 'var(--anki-ink)' }}
                      >
                        cloze card · fill the blank
                      </span>
                      <div className="text-base md:text-lg font-bold text-[var(--label-heading)] leading-relaxed">
                        {pumpRevealed
                          ? activePumpCard.contextSentenceEn || activePumpCard.word
                          : (activePumpCard.contextSentenceEn || activePumpCard.word).replace(
                              new RegExp(activePumpCard.word, 'gi'),
                              ' [ _____ ] '
                            )}
                      </div>

                      <div dir="rtl" className="text-sm font-semibold text-[var(--status-orange-text)]">
                        {activePumpCard.contextSentenceFa || activePumpCard.translationFa}
                      </div>

                      {pumpRevealed ? (
                        <div className="pt-3 border-t border-dotted border-[var(--separator-strong)] space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator)] p-3">
                            <div>
                              <span className="text-lg font-extrabold text-[var(--status-green-text)]">
                                {activePumpCard.word}
                              </span>
                              <span className="text-xs font-mono text-[var(--label-secondary)] ml-2">
                                {activePumpCard.phonetic}
                              </span>
                            </div>
                            <div dir="rtl" className="text-sm font-bold text-[var(--label-primary)]">
                              {activePumpCard.translationFa}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handlePumpGrade('again')}
                              className="anki-grade-btn anki-grade-again py-2"
                            >
                              <span className="text-xs font-bold">Again ({ankiNextPreview.againLabel})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePumpGrade('hard')}
                              className="anki-grade-btn anki-grade-hard py-2"
                            >
                              <span className="text-xs font-bold">Hard ({ankiNextPreview.hardLabel})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePumpGrade('good')}
                              className="anki-grade-btn anki-grade-good py-2"
                            >
                              <span className="text-xs font-bold">Good ({ankiNextPreview.goodLabel})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePumpGrade('easy')}
                              className="anki-grade-btn anki-grade-easy py-2"
                            >
                              <span className="text-xs font-bold">Easy ({ankiNextPreview.easyLabel})</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid="pump-reveal-btn"
                          onClick={() => {
                            setPumpRevealed(true);
                            speakText(activePumpCard.word);
                          }}
                          className="w-full hig-btn-primary py-2.5 text-xs font-bold"
                        >
                          نمایش پاسخ و تلفظ ({activePumpCard.word})
                        </button>
                      )}
                    </div>
                  )}

                  {/* MODE 3: LISTENING & DICTATION LAB */}
                  {practiceMode === 'dictation' && (
                    <div className="anki-index-card px-5 pt-12 pb-6 space-y-4">
                      <span className="anki-tape-mini" aria-hidden="true" />
                      <span
                        className="absolute top-2 left-3.5 text-[10px] font-mono tracking-[0.12em] uppercase"
                        style={{ color: 'var(--anki-ink)' }}
                      >
                        dictation · listen &amp; spell
                      </span>
                      <div dir="rtl" className="text-sm font-bold text-[var(--status-orange-text)]">
                        معنی عبارت: «{activePumpCard.translationFa}» — در جمله: «{activePumpCard.contextSentenceFa}»
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={drillInput}
                          onChange={(e) => {
                            setDrillInput(e.target.value);
                            setDrillFeedback('idle');
                          }}
                          placeholder={`تایپ املای انگلیسی واژه یا عبارت (${activePumpCard.word.length} حرف)...`}
                          className="flex-1 min-w-[200px] bg-[var(--bg-surface-secondary)] border border-[var(--separator-strong)] px-3.5 py-2 text-xs text-[var(--label-primary)]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const ok =
                              normalizeForQuizComparison(drillInput) ===
                              normalizeForQuizComparison(activePumpCard.word);
                            setDrillFeedback(ok ? 'correct' : 'wrong');
                            speakText(activePumpCard.word);
                          }}
                          className="hig-btn-primary px-4 py-2 text-xs font-bold"
                        >
                          بررسی املا
                        </button>
                      </div>
                      {drillFeedback !== 'idle' && (
                        <div
                          className={`p-3 border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                            drillFeedback === 'correct'
                              ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)] border-[var(--status-green)]'
                              : 'bg-[var(--status-red-tint)] text-[var(--status-red-text)] border-[var(--status-red)]'
                          }`}
                        >
                          <span>
                            {drillFeedback === 'correct'
                              ? `✓ عالی! املای صحیح: "${activePumpCard.word}"`
                              : `پاسخ صحیح: "${activePumpCard.word}"`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handlePumpGrade(drillFeedback === 'correct' ? 'good' : 'again')}
                            className="ribo-bevel-btn px-3 py-1 text-xs"
                          >
                            ثبت در آنکی و کارت بعدی →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* MODE 4: PHRASE & SENTENCE BUILDER (Word Tile Scramble) */}
                  {practiceMode === 'builder' && (
                    <div className="anki-index-card px-5 pt-12 pb-6 space-y-4">
                      <span className="anki-tape-mini" aria-hidden="true" />
                      <span
                        className="absolute top-2 left-3.5 text-[10px] font-mono tracking-[0.12em] uppercase"
                        style={{ color: 'var(--anki-ink)' }}
                      >
                        sentence builder · tile scramble
                      </span>
                      <div dir="rtl" className="text-sm font-bold text-[var(--status-orange-text)]">
                        کلمات درهم‌ریخته زیر را به ترتیب صحیح انگلیسی بچینید: «{activePumpCard.contextSentenceFa || activePumpCard.translationFa}»
                      </div>

                      <div className="min-h-[48px] p-3 bg-[var(--bg-surface-secondary)] border border-dashed border-[var(--separator-strong)] flex flex-wrap items-center gap-1.5" dir="ltr">
                        {builderSelectedIndices.length === 0 ? (
                          <span className="text-xs text-[var(--label-secondary)] w-full text-right" dir="rtl">
                            روی کاشی‌های کلمات پایین کلیک کنید تا جمله ساخته شود...
                          </span>
                        ) : (
                          builderSelectedIndices.map((tileIdx, pos) => (
                            <button
                              key={pos}
                              type="button"
                              onClick={() =>
                                setBuilderSelectedIndices((prev) => prev.filter((_, i) => i !== pos))
                              }
                              className="anki-mode-tab is-active text-xs"
                            >
                              {builderWordTiles[tileIdx]?.word}
                            </button>
                          ))
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {builderWordTiles.map((tile, idx) => {
                          const used = builderSelectedIndices.includes(idx);
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={used}
                              onClick={() => {
                                setBuilderSelectedIndices((prev) => [...prev, idx]);
                                setBuilderFeedback('idle');
                              }}
                              className={`anki-mode-tab ${used ? 'opacity-30 pointer-events-none' : ''}`}
                            >
                              {tile.word}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBuilderSelectedIndices([]);
                            setBuilderFeedback('idle');
                          }}
                          className="ribo-bevel-btn px-3 py-1.5 text-xs"
                        >
                          پاک کردن چیدمان
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const assembled = builderSelectedIndices
                                .map((i) => builderWordTiles[i]?.word)
                                .join(' ');
                              const target = (activePumpCard.contextSentenceEn || activePumpCard.word).replace(
                                /[.!?]+$/g,
                                ''
                              );
                              const ok =
                                normalizeForQuizComparison(assembled) ===
                                normalizeForQuizComparison(target);
                              setBuilderFeedback(ok ? 'correct' : 'wrong');
                              if (ok) speakText(activePumpCard.contextSentenceEn || activePumpCard.word);
                            }}
                            className="hig-btn-primary px-4 py-1.5 text-xs font-bold"
                          >
                            بررسی جمله
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePumpGrade('good')}
                            className="ribo-bevel-btn px-3 py-1.5 text-xs font-semibold"
                            style={{ color: 'var(--accent-blue)' }}
                            dir="rtl"
                          >
                            ثبت Good و کارت بعدی ←
                          </button>
                        </div>
                      </div>

                      {builderFeedback !== 'idle' && (
                        <div
                          className={`p-2.5 border text-xs font-bold ${
                            builderFeedback === 'correct'
                              ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)] border-[var(--status-green)]'
                              : 'bg-[var(--status-red-tint)] text-[var(--status-red-text)] border-[var(--status-red)]'
                          }`}
                        >
                          {builderFeedback === 'correct'
                            ? `✓ آفرین! جمله کامل: "${activePumpCard.contextSentenceEn}"`
                            : `ترتیب صحیح: "${activePumpCard.contextSentenceEn}"`}
                        </div>
                      )}
                    </div>
                  )}

                  {/* MODE 5: SYNAPSE SPEED MATCH */}
                  {practiceMode === 'match' && (
                    <div className="anki-index-card px-5 pt-12 pb-6 space-y-4">
                      <span className="anki-tape-mini" aria-hidden="true" />
                      <span
                        className="absolute top-2 left-3.5 text-[10px] font-mono tracking-[0.12em] uppercase"
                        style={{ color: 'var(--anki-ink)' }}
                      >
                        speed match · pair the slips
                      </span>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--status-green-text)] font-bold" dir="rtl">
                          ابتدا روی واژه انگلیسی و سپس روی معنی فارسی آن کلیک کنید:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setMatchedIds([]);
                            setSelectedMatchEnId(null);
                          }}
                          className="ribo-bevel-btn px-2.5 py-1 text-xs"
                        >
                          ↻ چیدمان مجدد
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                          {cards.slice(0, 5).map((c) => {
                            const done = matchedIds.includes(c.id);
                            const selected = selectedMatchEnId === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                disabled={done}
                                onClick={() => setSelectedMatchEnId(c.id)}
                                className={`w-full text-left px-3.5 py-2.5 text-xs font-bold border transition-all cursor-pointer ${
                                  done
                                    ? 'opacity-35 bg-[var(--status-green-tint)] border-[var(--status-green)] text-[var(--status-green-text)]'
                                    : selected
                                      ? 'bg-[#d8c2d8] border-[#1c1520] text-[#1c1520] shadow-[2px_2px_0_rgba(0,0,0,0.3)]'
                                      : 'bg-[var(--bg-surface-secondary)] border-dotted border-[var(--separator-strong)] text-[var(--label-primary)] hover:border-[var(--anki-ink)]'
                                }`}
                              >
                                {c.word}
                              </button>
                            );
                          })}
                        </div>
                        <div className="space-y-2">
                          {cards
                            .slice(0, 5)
                            .reverse()
                            .map((c) => {
                              const done = matchedIds.includes(c.id);
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  dir="rtl"
                                  disabled={done}
                                  onClick={() => {
                                    if (selectedMatchEnId === c.id) {
                                      setMatchedIds((prev) => [...prev, c.id]);
                                      setSelectedMatchEnId(null);
                                      speakText(c.word);
                                      onGradeCard(c.id, 'good');
                                    } else {
                                      setSelectedMatchEnId(null);
                                    }
                                  }}
                                  className={`w-full text-right px-3.5 py-2.5 text-xs font-bold border transition-all cursor-pointer ${
                                    done
                                      ? 'opacity-35 bg-[var(--status-green-tint)] border-[var(--status-green)] text-[var(--status-green-text)]'
                                      : 'bg-[var(--bg-surface-secondary)] border-dotted border-[var(--separator-strong)] text-[var(--status-orange-text)] hover:border-[var(--anki-ink)]'
                                  }`}
                                >
                                  {c.translationFa}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* AUTHENTIC ANKIDROID DECK FINISHED SCREEN (Star Jar Celebration!) */
                <div
                  data-testid="anki-deck-finished-screen"
                  dir="rtl"
                  className="anki-index-card px-6 py-9 text-center space-y-4 my-auto"
                >
                  <AnkiFinishedMascot />
                  <h3 className="text-xl font-black text-[var(--label-heading)]">
                    تبریک! مرورهای امروز این دسته (Deck) به پایان رسید!
                  </h3>
                  <p className="text-xs text-[var(--label-secondary)] max-w-lg mx-auto leading-relaxed">
                    دقیقاً مطابق استاندارد <strong>AnkiDroid</strong>، کارت‌هایی که امروز پاسخ دادید بر اساس ضریب تسلط شما به{' '}
                    <span className="text-[var(--status-green-text)] font-bold">فردا (1d)</span>،{' '}
                    <span className="text-[var(--accent-blue)] font-bold">۴ روز دیگر (4d)</span> یا{' '}
                    <span className="text-[var(--accent-blue)] font-bold">۱۰+ روز آینده</span> منتقل شدند و دیگر بی‌مورد در همین جلسه جلوی چشمتان تکرار نمی‌شوند.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-xs">
                    <div className="px-3.5 py-2 bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator-strong)] text-[var(--label-secondary)] tabular-nums">
                      کارت‌های زمان‌بندی‌شده برای روزهای آینده:{' '}
                      <strong className="text-[var(--status-green-text)] font-mono">
                        {toPersianDigits(ankiCounts.scheduledFutureCount)} کارت
                      </strong>
                    </div>
                    {ankiCounts.nextDueTimestampMs && (
                      <div className="px-3.5 py-2 bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator-strong)] text-[var(--label-secondary)] tabular-nums">
                        نزدیک‌ترین مرور بعدی:{' '}
                        <strong className="text-[var(--accent-blue)]">
                          {Math.max(
                            1,
                            Math.round((ankiCounts.nextDueTimestampMs - now) / (60 * 60 * 1000))
                          )}{' '}
                          ساعت دیگر
                        </strong>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                    <button
                      type="button"
                      data-testid="anki-custom-study-ahead-btn"
                      onClick={() => {
                        setCustomStudyAhead(true);
                        setPumpIndex(0);
                      }}
                      className="hig-btn-primary px-4 py-2.5 text-xs font-extrabold"
                    >
                      ⚡ مطالعه سفارشی / مرور زودتر از موعد (Custom Study Ahead)
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeSubView('saved')}
                      className="ribo-bevel-btn px-4 py-2.5 text-xs font-bold"
                    >
                      📚 مدیریت و افزودن کارت جدید
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right (4 Cols): Starlight Deck Almanac & Firefly Star Jar */}
            <aside className="lg:col-span-4 anki-hero-frame ribo-double-dotted p-4 space-y-4 pb-14">
              <div className="flex items-center justify-between border-b border-dotted border-[var(--separator-strong)] pb-2">
                <h3 className="text-sm font-black text-[var(--label-heading)] font-mono uppercase tracking-wide">
                  SM-2 Deck Almanac
                </h3>
                <span
                  className="px-2 py-0.5 bg-[var(--status-green-tint)] border border-dotted border-[var(--status-green)] text-[var(--status-green-text)] text-[10px] font-mono font-bold"
                >
                  SM-2
                </span>
              </div>

              <AnkiSidebarAlmanacArt />

              <div className="space-y-2 text-xs" dir="rtl">
                <div className="p-2.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                  <span className="text-[var(--accent-blue)] font-bold">◆ کارت‌های جدید (New)</span>
                  <span className="font-mono font-black text-[var(--label-heading)] tabular-nums">
                    {toPersianDigits(ankiCounts.newCount)}
                  </span>
                </div>
                <div className="p-2.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                  <span className="text-[var(--status-red-text)] font-bold">◆ در حال یادگیری (&lt; 1d)</span>
                  <span className="font-mono font-black text-[var(--label-heading)] tabular-nums">
                    {toPersianDigits(ankiCounts.learningCount)}
                  </span>
                </div>
                <div className="p-2.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                  <span className="text-[var(--status-green-text)] font-bold">◆ سررسید امروز (Due)</span>
                  <span className="font-mono font-black text-[var(--label-heading)] tabular-nums">
                    {toPersianDigits(ankiCounts.reviewDueCount)}
                  </span>
                </div>
                <div className="p-2.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                  <span className="font-bold" style={{ color: 'var(--anki-ink)' }}>◆ زمان‌بندی روزهای آینده</span>
                  <span className="font-mono font-black text-[var(--label-heading)] tabular-nums">
                    {toPersianDigits(ankiCounts.scheduledFutureCount)}
                  </span>
                </div>
              </div>

              {/* Quiet Pixel Activity Quilt (56 days) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-[var(--label-secondary)] uppercase tracking-wider">
                  <span>review quilt · 56 days</span>
                  <span>today</span>
                </div>
                <div className="grid grid-cols-14 gap-1 p-2.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)]">
                  {Array.from({ length: 56 }).map((_, idx) => {
                    const intensity = (idx * 7 + todayReviewedCount) % 5;
                    const bgStyle =
                      idx === 55
                        ? 'var(--status-orange)'
                        : intensity === 0
                          ? 'var(--bg-surface-tertiary)'
                          : intensity === 1
                            ? 'rgba(216, 194, 216, 0.35)'
                            : intensity === 2
                              ? 'rgba(178, 215, 193, 0.55)'
                              : 'var(--status-green)';
                    return (
                      <div
                        key={idx}
                        className="aspect-square border border-[var(--separator)]/30"
                        style={{ backgroundColor: bgStyle }}
                        title={`Day ${idx + 1}: ${intensity * 4} reviews`}
                      />
                    );
                  })}
                </div>
              </div>

              <AnkiStarJarPlaque
                todayReviewedCount={todayReviewedCount}
                matureCount={pipeline.learnedCount}
              />

              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs tabular-nums">
                <div className="p-2 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)]">
                  <span className="text-[var(--label-secondary)] font-mono block text-[10px]">Today</span>
                  <strong className="text-[var(--status-green-text)] text-sm font-black">{todayReviewedCount}</strong>
                </div>
                <div className="p-2 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)]">
                  <span className="text-[var(--label-secondary)] font-mono block text-[10px]">Mature</span>
                  <strong className="text-[var(--accent-blue)] text-sm font-black">{pipeline.learnedCount}</strong>
                </div>
                <div className="p-2 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)]">
                  <span className="text-[var(--label-secondary)] font-mono block text-[10px]">Lines</span>
                  <strong className="text-sm font-black" style={{ color: 'var(--anki-ink)' }}>
                    {savedSentences.length}
                  </strong>
                </div>
              </div>
            </aside>
          </div>

          {/* Bottom: 3-Stage Retention Pipeline Index Tabs */}
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-3 pb-10">
            <button
              type="button"
              onClick={() => setSelectedStageFilter('all')}
              className={`anki-stage-filter ${selectedStageFilter === 'all' ? 'is-active' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-bold text-[var(--label-heading)] tabular-nums">
                  همه کارت‌های موعد امروز ({ankiCounts.totalDueToday})
                </h4>
                <span className="text-[10px] font-mono text-[var(--status-green-text)]">Anki Due</span>
              </div>
              <p className="text-[11px] text-[var(--label-secondary)]" dir="rtl">
                فقط کارت‌هایی که زمان مرورشان فرا رسیده است.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedStageFilter('marked')}
              className={`anki-stage-filter ${selectedStageFilter === 'marked' ? 'is-active' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-bold text-[var(--label-heading)] tabular-nums" dir="ltr">
                  New &amp; Relearning ({pipeline.markedCount})
                </h4>
                <span className="text-[10px] font-mono text-[var(--status-orange-text)]" dir="ltr">Step 1</span>
              </div>
              <p className="text-[11px] text-[var(--label-secondary)]" dir="rtl">
                واژه‌های جدید یا نیازمند تکرار فوری <span dir="ltr" className="font-mono inline-block">(&lt; 10m)</span>.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedStageFilter('learning_now')}
              className={`anki-stage-filter ${selectedStageFilter === 'learning_now' ? 'is-active' : ''}`}
            >
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-xs font-bold text-[var(--label-heading)] tabular-nums" dir="ltr">
                  Graduated Review ({pipeline.learningNowCount})
                </h4>
                <span className="text-[10px] font-mono" style={{ color: 'var(--anki-ink)' }} dir="ltr">
                  1d → 4d → 10d
                </span>
              </div>
              <p className="text-[11px] text-[var(--label-secondary)]" dir="rtl">
                کارت‌های وارد شده به چرخه مرور چندروزه آنکی.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-VIEW 2: SAVED WORDS, PHRASAL VERBS & BACK-OF-CARD EDITOR
         ===================================================================== */}
      {activeSubView === 'saved' && (
        <div className="space-y-6 pt-1" data-testid="saved-words-field-log">
          {/* Bespoke Pressed-Herbarium Field Journal Masthead + Bookworm Mascot + Ink Meter */}
          <WordLogHeaderArt
            totalWords={cards.length}
            knownCount={cards.filter((c) => c.status === 'known').length}
            learningCount={cards.filter((c) => c.status === 'learning').length}
            dueTodayCount={cards.filter((c) => c.status !== 'ignored' && (c.nextReviewAt || 0) <= now).length}
            sentencesCount={savedSentences.length}
          />

          {/* 2-Column ribo.zone/blog Field Log Layout (Entries + Sticky <fieldset> Filter Sidebar) */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_278px] gap-5 items-start">
            {/* MAIN COLUMN: Quick Add Box + Leaf Divider + Dotted Field Log Rows */}
            <div className="space-y-4 min-w-0 order-2 lg:order-1">
              {/* Quick Add Word or Multi-Word Phrasal Verb Form (stitched lace frame + washi tape) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newWordEn.trim() || !newWordFa.trim()) return;
                  onAddCard({
                    word: newWordEn.trim(),
                    isPhrase: /\s+/.test(newWordEn.trim()),
                    translationFa: newWordFa.trim(),
                    contextSentenceEn:
                      newWordContext.trim() || `Contextual example with ${newWordEn.trim()}.`,
                    status: 'learning',
                    box: 1,
                  });
                  setNewWordEn('');
                  setNewWordFa('');
                  setNewWordContext('');
                }}
                className="ribo-rope p-3.5 space-y-2.5 text-xs relative"
              >
                <span className="wordlog-washi wordlog-washi-right" aria-hidden="true" />
                <div className="flex items-center justify-between border-b border-dotted border-[var(--separator)] pb-1.5" dir="rtl">
                  <div className="flex items-center gap-2">
                    <WordLogQuickAddIcon />
                    <span className="font-bold text-[var(--label-heading)]">
                      + ثبت واژه یا عبارت جدید در دفترچه
                    </span>
                  </div>
                  <span className="font-mono text-[10.5px] text-[var(--accent-blue)]" dir="ltr">
                    NEW ENTRY
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newWordEn}
                    onChange={(e) => setNewWordEn(e.target.value)}
                    placeholder="واژه یا عبارت انگلیسی..."
                    className="px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    dir="rtl"
                    value={newWordFa}
                    onChange={(e) => setNewWordFa(e.target.value)}
                    placeholder="معنی فارسی (پشت کارت)..."
                    className="px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newWordContext}
                    onChange={(e) => setNewWordContext(e.target.value)}
                    placeholder="جمله نمونه (اختیاری)..."
                    className="px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between gap-2" dir="rtl">
                  <span className="text-[11px] text-[var(--label-tertiary)] tabular-nums">
                    در حال نمایش: {toPersianDigits(savedTabType === 'sentences' ? savedSentences.length : filteredSavedCards.length)} مورد
                  </span>
                  <button
                    type="submit"
                    className="hig-btn-primary px-4 py-1.5 whitespace-nowrap"
                  >
                    + افزودن کارت جدید به Anki
                  </button>
                </div>
              </form>

              <PressedLeafDivider />

              {/* Dotted Field Log Entries (ribo.zone/blog: 92px | 1fr | auto) */}
              {savedTabType === 'sentences' ? (
                <div className="space-y-3" data-testid="saved-sentences-log">
                  {savedSentences.length === 0 ? (
                    <div className="ribo-double-dotted p-8 text-center text-xs text-[var(--label-secondary)]">
                      هنوز جمله‌ای ذخیره نشده است.
                    </div>
                  ) : (
                    savedSentences.map((s) => (
                      <article key={s.id} className="ribo-list-row">
                        <div className="space-y-1">
                          <div className="font-mono text-[11.5px] font-bold text-[var(--accent-blue)] tabular-nums">
                            {formatTimestamp(s.timestampSec)}
                          </div>
                          <div className="text-[10px] font-mono text-[var(--label-tertiary)] uppercase">
                            sentence
                          </div>
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <div className="text-[13.5px] font-semibold text-[var(--label-heading)] leading-snug" dir="ltr">
                            {s.sentenceEn}
                          </div>
                          <div className="text-[12.5px] font-medium text-[var(--status-orange-text)] leading-relaxed" dir="rtl">
                            {s.sentenceFa}
                          </div>
                          <div className="text-[10.5px] text-[var(--label-tertiary)] truncate font-mono" dir="ltr">
                            source: {s.videoTitle}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteSentence(s.id);
                            }}
                            title="حذف جمله"
                            aria-label="حذف جمله"
                            className="ribo-bevel-btn px-2 py-1 text-[var(--status-red-text)] text-xs"
                          >
                            🗑
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-3" data-testid="saved-words-log-list">
                  {filteredSavedCards.length === 0 ? (
                    <WordLogEmptyMascot
                      onReset={() => {
                        setSearchQuery('');
                        setSavedStatusFilter('all');
                        setSavedFreqFilter('all');
                        setSavedTabType('all');
                      }}
                    />
                  ) : (
                    filteredSavedCards.map((c) => {
                      const isDueNow = (c.nextReviewAt || 0) <= now;
                      const daysLeft = Math.max(
                        1,
                        Math.round(((c.nextReviewAt || now) - now) / DAY_MS)
                      );
                      const isRowEditing = editingSavedRowId === c.id;
                      const hasExtraDetails = Boolean(
                        c.contextSentenceEn ||
                          c.customNotesFa ||
                          c.aiExplanationFa ||
                          (c.tatoebaExamples && c.tatoebaExamples.length > 0)
                      );

                      return (
                        <article
                          key={c.id}
                          className={`ribo-list-row wordlog-entry-card ${isDueNow ? 'is-due' : ''}`}
                        >
                          {/* Column 1 (Date / Schedule / Frequency tag like ribo.zone/blog) */}
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <TinyBookmarkRibbon active={isDueNow} />
                              <div
                                className={`text-[10.5px] font-mono font-bold tabular-nums leading-tight ${
                                  isDueNow
                                    ? 'text-[var(--status-green-text)]'
                                    : 'text-[var(--accent-blue)]'
                                }`}
                              >
                                {isDueNow ? 'DUE NOW' : `IN ${daysLeft}D`}
                              </div>
                            </div>
                            <div className="text-[10px] font-mono text-[var(--label-secondary)] tabular-nums">
                              {c.cefr || 'B1'} · {c.freqTag || 'tag 2k'}
                            </div>
                            <select
                              aria-label={`وضعیت ${c.word}`}
                              value={c.status || 'learning'}
                              onChange={(e) =>
                                onUpdateCardStatus(
                                  c.id,
                                  e.target.value as 'learning' | 'known' | 'ignored'
                                )
                              }
                              className="w-full px-1.5 py-0.5 text-[10.5px] font-medium"
                            >
                              <option value="learning">Active</option>
                              <option value="known">Known</option>
                              <option value="ignored">Ignore</option>
                            </select>
                          </div>

                          {/* Column 2 (Title + Persian Meaning + Inline [+]/[↑] Accordion Notes) */}
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2" dir="ltr">
                              <button
                                type="button"
                                onClick={() => speakText(c.word)}
                                className="ribo-bevel-btn px-1.5 py-0.5 text-[11px]"
                                title={`تلفظ صوتی ${c.word}`}
                              >
                                🔊
                              </button>
                              <strong className="text-[15px] text-[var(--label-heading)] tracking-tight">
                                {c.word}
                              </strong>
                              {c.phonetic && (
                                <span className="text-[11px] font-mono text-[var(--label-tertiary)]">
                                  {c.phonetic}
                                </span>
                              )}
                              {c.isPhrase && (
                                <span className="px-1.5 py-0.5 bg-[var(--accent-tint)] border border-dotted border-[var(--accent-blue)] text-[var(--accent-blue)] text-[9.5px] font-mono font-bold">
                                  PHRASE
                                </span>
                              )}
                              {c.aiCard && (
                                <span className="px-1.5 py-0.5 bg-[var(--status-green-tint)] border border-dotted border-[var(--status-green)] text-[var(--status-green-text)] text-[9.5px] font-mono font-bold">
                                  AI
                                </span>
                              )}
                            </div>

                            {isRowEditing ? (
                              <div className="space-y-2 pt-1" dir="rtl">
                                <input
                                  type="text"
                                  value={savedRowTranslationFa}
                                  onChange={(e) => setSavedRowTranslationFa(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs font-bold"
                                  placeholder="معنی فارسی پشت کارت..."
                                />
                                <input
                                  type="text"
                                  value={savedRowNotesFa}
                                  onChange={(e) => setSavedRowNotesFa(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-[11.5px]"
                                  placeholder="یادداشت شخصی پشت کارت..."
                                />
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onUpdateCardBack(c.id, {
                                        translationFa: savedRowTranslationFa,
                                        customNotesFa: savedRowNotesFa,
                                      });
                                      setEditingSavedRowId(null);
                                    }}
                                    className="hig-btn-primary px-3 py-1 text-[11px]"
                                  >
                                    ذخیره
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSavedRowId(null)}
                                    className="ribo-bevel-btn px-3 py-1 text-[11px]"
                                  >
                                    لغو
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div
                                  dir="rtl"
                                  className="text-[13.5px] font-bold text-[var(--status-orange-text)] leading-relaxed"
                                >
                                  {c.translationFa}
                                </div>

                                {hasExtraDetails && (
                                  <details className="ribo-details mt-1">
                                    <summary dir="rtl">
                                      <span className="truncate">
                                        {c.customNotesFa
                                          ? 'یادداشت، مثال و توضیحات پشت کارت'
                                          : 'جمله نمونه و جزئیات کارت'}
                                      </span>
                                    </summary>
                                    <div className="p-2.5 space-y-2 text-[11.5px]">
                                      {c.contextSentenceEn && (
                                        <div className="space-y-0.5">
                                          <div dir="ltr" className="text-[var(--label-primary)] leading-relaxed">
                                            &ldquo;{c.contextSentenceEn}&rdquo;
                                          </div>
                                          {c.contextSentenceFa && (
                                            <div dir="rtl" className="text-[var(--label-secondary)]">
                                              {c.contextSentenceFa}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                      {c.customNotesFa && (
                                        <div dir="rtl" className="pt-1.5 border-t border-dotted border-[var(--separator)] text-[var(--label-primary)] leading-relaxed">
                                          📝 {c.customNotesFa}
                                        </div>
                                      )}
                                      {c.aiExplanationFa && (
                                        <div dir="rtl" className="pt-1.5 border-t border-dotted border-[var(--separator)] text-[var(--label-secondary)] leading-relaxed">
                                          {c.aiExplanationFa}
                                        </div>
                                      )}
                                    </div>
                                  </details>
                                )}
                              </>
                            )}
                          </div>

                          {/* Column 3 (Compact Beveled Actions) */}
                          <div className="flex sm:flex-col items-center sm:items-end gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSavedRowId(c.id);
                                setSavedRowTranslationFa(c.translationFa);
                                setSavedRowNotesFa(c.customNotesFa || '');
                              }}
                              className="ribo-bevel-btn px-2.5 py-1 text-[11px] text-[var(--status-orange-text)]"
                              title="ویرایش پشت کارت"
                            >
                              ✏️ ویرایش
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteCard(c.id);
                              }}
                              title="حذف لغت"
                              aria-label={`حذف لغت ${c.word}`}
                              className="ribo-bevel-btn px-2 py-1 text-[11px] text-[var(--status-red-text)]"
                            >
                              🗑 حذف
                            </button>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* STICKY RIGHT <fieldset> FILTER SIDEBAR (ribo.zone/blog style!) */}
            <aside className="space-y-3 pb-14 lg:sticky lg:top-20 order-1 lg:order-2">
              <div className="ribo-double-dotted p-3 space-y-3">
                <div className="text-[11.5px] font-mono text-[var(--label-secondary)] border-b border-dotted border-[var(--separator)] pb-1.5 flex items-center justify-between">
                  <span>filter by...</span>
                  <span className="tabular-nums text-[var(--accent-blue)]">
                    {cards.length} items
                  </span>
                </div>

                {/* Search Input */}
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی واژه، معنی یا یادداشت..."
                  className="w-full px-2.5 py-1.5 text-xs"
                  dir="rtl"
                />

                {/* <fieldset>: Entry Type */}
                <fieldset className="ribo-fieldset">
                  <legend>type:</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${cards.length})` },
                        { id: 'words', label: `Words (${cards.filter((c) => !c.isPhrase).length})` },
                        { id: 'phrases', label: `Phrases (${cards.filter((c) => c.isPhrase).length})` },
                        { id: 'sentences', label: `Sentences (${savedSentences.length})` },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSavedTabType(t.id)}
                        className={`ribo-chip flex-1 justify-center whitespace-nowrap ${
                          savedTabType === t.id ? 'is-active' : ''
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {/* <fieldset>: Learning Status */}
                <fieldset className="ribo-fieldset">
                  <legend>status:</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'all' },
                        { id: 'learning', label: 'learning' },
                        { id: 'known', label: 'known' },
                        { id: 'ignored', label: 'ignored' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSavedStatusFilter(st.id)}
                        className={`ribo-chip flex-1 justify-center ${
                          savedStatusFilter === st.id ? 'is-active' : ''
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {/* <fieldset>: Frequency / CEFR Tag */}
                <fieldset className="ribo-fieldset">
                  <legend>frequency:</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'all', label: 'any' },
                      { id: 'tag 1k', label: '1k · A1' },
                      { id: 'tag 2k', label: '2k · A2' },
                      { id: 'tag 3k', label: '3k · B1' },
                      { id: 'tag 4k', label: '4k · B2' },
                      { id: 'tag 5k', label: '5k · B2+' },
                      { id: 'tag 8k', label: '8k · C1' },
                    ].map((fq) => (
                      <button
                        key={fq.id}
                        type="button"
                        onClick={() => setSavedFreqFilter(fq.id)}
                        className={`ribo-chip whitespace-nowrap ${
                          savedFreqFilter === fq.id ? 'is-active' : ''
                        }`}
                      >
                        {fq.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              {/* Cute Moth Postage Stamp & Inkwell Collector Plaque */}
              <WordLogSidebarStickers
                knownCount={cards.filter((c) => c.status === 'known').length}
                totalWords={cards.length}
              />
            </aside>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-VIEW 3: SHADOWING & ACTIVE RECALL DRILLS
         ===================================================================== */}
      {activeSubView === 'drills' && (
        <div className="bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded-2xl p-6 max-w-3xl mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-[var(--label-primary)]">
                🎙 Shadowing &amp; Contextual Phrasal Verb Recall Lab
              </h2>
              <p className="text-xs text-[var(--label-secondary)] mt-0.5" dir="rtl">
                تمرین مکالمه، شادوئینگ صوتی و بازخوانی فعال افعال عبارتی و جملات ویدیو
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[var(--accent-tint)] text-[var(--accent-blue)] text-xs font-semibold tabular-nums">
              Drill #{(drillIndex % Math.max(1, cards.length)) + 1} / {cards.length}
            </span>
          </div>

          {cards.length > 0 && (
            <div className="bg-[var(--bg-surface-secondary)] border border-[var(--separator)] rounded-xl p-5 space-y-4">
              {(() => {
                const drillCard = cards[drillIndex % cards.length];
                return (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-400">
                        Target {drillCard.isPhrase ? 'Phrasal Verb / Idiom' : 'Word'}: {drillCard.cefr || 'B1'}
                      </span>
                      <button
                        type="button"
                        onClick={() => speakText(drillCard.contextSentenceEn || drillCard.word)}
                        className="px-3 py-1 rounded-lg bg-[var(--accent-blue)] hover:brightness-105 text-white text-xs font-bold"
                      >
                        🔊 Shadow Native Sentence
                      </button>
                    </div>

                    <div dir="rtl" className="text-base font-bold text-[var(--status-orange-text)]">
                      معنی جمله: «{drillCard.contextSentenceFa || drillCard.translationFa}»
                    </div>

                    <div className="text-sm text-[var(--label-primary)]">
                      جمله انگلیسی:{' '}
                      <span className="font-mono text-[var(--label-primary)]">
                        {(drillCard.contextSentenceEn || drillCard.word).replace(
                          new RegExp(drillCard.word, 'gi'),
                          ' [ _____ ] '
                        )}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={drillInput}
                        onChange={(e) => {
                          setDrillInput(e.target.value);
                          setDrillFeedback('idle');
                        }}
                        placeholder={`Type the missing English expression (${drillCard.word.length} chars)...`}
                        className="flex-1 bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded-lg px-3 py-2 text-xs text-[var(--label-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const ok =
                            normalizeForQuizComparison(drillInput) ===
                            normalizeForQuizComparison(drillCard.word);
                          setDrillFeedback(ok ? 'correct' : 'wrong');
                          if (ok) speakText(drillCard.contextSentenceEn || drillCard.word);
                        }}
                        className="px-4 py-2 rounded-lg bg-[var(--status-green)] hover:brightness-105 text-white text-xs font-bold"
                      >
                        Check Answer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrillInput('');
                          setDrillFeedback('idle');
                          setDrillIndex((i) => i + 1);
                        }}
                        className="px-3 py-2 rounded-lg bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)] text-[var(--label-primary)] text-xs font-semibold"
                      >
                        Next →
                      </button>
                    </div>

                    {drillFeedback !== 'idle' && (
                      <div
                        className={`p-3 rounded-lg text-xs font-bold ${
                          drillFeedback === 'correct'
                            ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)] border border-[var(--separator)]'
                            : 'bg-rose-500/20 text-[var(--status-red-text)] border border-rose-500/40'
                        }`}
                      >
                        {drillFeedback === 'correct'
                          ? `✓ عالی! عبارت صحیح: "${drillCard.word}" — ${drillCard.contextSentenceEn}`
                          : `پاسخ صحیح: "${drillCard.word}"`}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-VIEW 4: COMPLETE LANGUAGE REACTOR + TRANCY SETTINGS
         ===================================================================== */}
      {activeSubView === 'settings' && (
        <div
          data-testid="lr-full-settings-view"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6 bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded-2xl p-6 text-xs"
        >
          {/* Left Column: LANGUAGE REACTOR & TRANCY SUBTITLE SETTINGS */}
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--accent-blue)] mb-3">
                SUBTITLE &amp; TRANCY KARAOKE SETTINGS
              </h3>
              <div className="space-y-3 bg-[var(--bg-surface-secondary)] p-4 rounded-xl border border-[var(--separator)]">
                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)] font-semibold">
                    Word-by-Word Speaker Highlighting (برجسته‌سازی کلمه به کلمه Trancy)
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.wordByWordHighlight}
                    onChange={(e) => onUpdateSettings({ wordByWordHighlight: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)] font-semibold">
                    Hover Hold Auto-Pause at End of Current Cue (مکث دقیق در پایان خط فعلی هنگام هاور)
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.hoverPauseAtCueEnd}
                    onChange={(e) => onUpdateSettings({ hoverPauseAtCueEnd: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">
                    Subtitle background opacity ({settings.subtitleBgOpacity}%)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.subtitleBgOpacity}
                    onChange={(e) => onUpdateSettings({ subtitleBgOpacity: Number(e.target.value) })}
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Right click action</span>
                  <select
                    value={settings.rightClickAction}
                    onChange={(e) =>
                      onUpdateSettings({
                        rightClickAction: e.target.value as LanguageReactorSettings['rightClickAction'],
                      })
                    }
                    className="bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded px-2.5 py-1 text-[var(--label-primary)]"
                  >
                    <option value="toggle_known_learning">Toggle known / learning</option>
                    <option value="save_known">Mark as Known</option>
                    <option value="save_learning">Mark as Learning</option>
                    <option value="none">Disabled</option>
                  </select>
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Show machine translation (Persian)</span>
                  <input
                    type="checkbox"
                    checked={settings.showMachineTranslation}
                    onChange={(e) => onUpdateSettings({ showMachineTranslation: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Show mini dictionary on hover (#1b6b85 popup)</span>
                  <input
                    type="checkbox"
                    checked={settings.showMiniDictionary}
                    onChange={(e) => onUpdateSettings({ showMiniDictionary: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">
                    Hide YouTube playback bar (only show when mouse enters bottom bar)
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.hidePlaybackBar}
                    onChange={(e) => onUpdateSettings({ hidePlaybackBar: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Auto-speak word on click (TTS)</span>
                  <input
                    type="checkbox"
                    checked={settings.speakWordOnClick}
                    onChange={(e) => onUpdateSettings({ speakWordOnClick: e.target.checked })}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right Column: VOCABULARY HIGHLIGHTING + WORD COLORS + EXAMPLE TEXT PREVIEW */}
          <div className="space-y-5">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--accent-blue)] mb-3">
                VOCABULARY LEVEL &amp; WORD HUNTING COLORS
              </h3>
              <div className="space-y-4 bg-[var(--bg-surface-secondary)] p-4 rounded-xl border border-[var(--separator)]">
                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Set vocabulary level (Local CEFR Rank)</span>
                  <select
                    value={settings.vocabLevel}
                    onChange={(e) => onUpdateSettings({ vocabLevel: Number(e.target.value) })}
                    className="bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded px-2.5 py-1 text-[var(--label-primary)]"
                  >
                    <option value={1000}>A1 Beginner (1,000 words)</option>
                    <option value={2500}>B1 Intermediate (2,500 words)</option>
                    <option value={4500}>B2 Upper-Intermediate (4,500 words)</option>
                    <option value={7000}>C1 Advanced (7,000 words)</option>
                  </select>
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Vocabulary highlighting style</span>
                  <select
                    value={settings.vocabularyHighlighting}
                    onChange={(e) =>
                      onUpdateSettings({
                        vocabularyHighlighting: e.target
                          .value as LanguageReactorSettings['vocabularyHighlighting'],
                      })
                    }
                    className="bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded px-2.5 py-1 text-[var(--label-primary)]"
                  >
                    <option value="Disabled">Disabled (Clean White)</option>
                    <option value="Underline">Underline</option>
                    <option value="Text">Text</option>
                    <option value="Background">Background</option>
                    <option value="Blur">Blur</option>
                  </select>
                </label>

                <label className="flex items-center justify-between">
                  <span className="text-[var(--label-primary)]">Word Hunting Color Preset</span>
                  <select
                    value={settings.wordColorPreset}
                    onChange={(e) => {
                      const key = e.target.value as 'default-lr' | 'kevin-hunting';
                      if (WORD_COLOR_PRESETS[key]) {
                        onUpdateSettings({
                          wordColorPreset: key,
                          wordColors: { ...WORD_COLOR_PRESETS[key].colors },
                        });
                      }
                    }}
                    className="bg-[var(--bg-surface-primary)] border border-[var(--separator)] rounded px-2.5 py-1 text-[var(--label-primary)]"
                  >
                    <option value="default-lr">Default LR (Green / Orange / Purple)</option>
                    <option value="kevin-hunting">
                      Kevin&apos;s Word Hunting (Green / Red / Blackout)
                    </option>
                  </select>
                </label>

                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                  {(
                    [
                      { key: 'known', label: 'Known' },
                      { key: 'suggested', label: 'Suggested' },
                      { key: 'learning', label: 'Learn' },
                      { key: 'ignored', label: "Don't learn" },
                      { key: 'special', label: 'Special' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex flex-col items-center gap-1 p-2 rounded-lg bg-[var(--bg-surface-primary)] border border-[var(--separator)]"
                    >
                      <span className="text-[10px] text-[var(--label-secondary)]">{item.label}</span>
                      <input
                        type="color"
                        value={settings.wordColors[item.key]}
                        onChange={(e) =>
                          onUpdateSettings({
                            wordColorPreset: 'custom',
                            wordColors: {
                              ...settings.wordColors,
                              [item.key]: e.target.value,
                            },
                          })
                        }
                        className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
                      />
                    </label>
                  ))}
                </div>

                {/* Live EXAMPLE TEXT Preview */}
                <div className="p-3.5 rounded-xl bg-[var(--bg-surface-primary)] border border-[var(--separator)] space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--label-secondary)]">
                    EXAMPLE TEXT:
                  </div>
                  <p className="text-sm leading-relaxed text-[var(--label-primary)]">
                    <span
                      style={{
                        backgroundColor: `${settings.wordColors.known}38`,
                        borderBottom: `2px solid ${settings.wordColors.known}`,
                      }}
                      className="px-1.5 py-0.5 rounded mx-0.5"
                    >
                      The first night I went to sleep
                    </span>{' '}
                    on the{' '}
                    <span
                      style={{
                        backgroundColor: `${settings.wordColors.suggested}38`,
                        borderBottom: `2px solid ${settings.wordColors.suggested}`,
                      }}
                      className="px-1.5 py-0.5 rounded mx-0.5"
                    >
                      sand
                    </span>
                    , a thousand miles from any{' '}
                    <span
                      style={{
                        backgroundColor: `${settings.wordColors.learning}38`,
                        borderBottom: `2px solid ${settings.wordColors.learning}`,
                      }}
                      className="px-1.5 py-0.5 rounded mx-0.5"
                    >
                      inhabited
                    </span>{' '}
                    country.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AiFlashcardPreviewModal
        open={Boolean(upgradeModalCard)}
        word={upgradeModalCard?.word || ''}
        loading={upgradeLoading}
        latencyMs={upgradeLatencyMs}
        providerBadge={upgradeBadge}
        error={upgradeError}
        draft={upgradeDraft}
        alreadySaved
        onClose={() => setUpgradeModalCard(null)}
        onRegenerate={() => {
          if (upgradeModalCard) handleOpenUpgradeWithAi(upgradeModalCard);
        }}
        onOpenSettings={() => onChangeSubView('settings')}
        onConfirmSave={handleConfirmUpgradeCard}
      />
    </div>
  );
};
