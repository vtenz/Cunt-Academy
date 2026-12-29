import React, { useState, useMemo } from 'react';
import {
  LeitnerCard,
  SavedSentence,
  AnkiGrade,
  groupCardsByVideo,
  formatTimestamp,
  toPersianDigits,
} from '../utils/linguatubeLogic';
import { RichFlashcardBack } from './RichFlashcardBack';

interface VideoVocabularyViewProps {
  cards: LeitnerCard[];
  savedSentences: SavedSentence[];
  selectedVideoId?: string | null;
  onSelectVideoId?: (videoId: string | null) => void;
  onOpenVideoInStudio: (videoId: string, videoTitle?: string, timestampSec?: number) => void;
  onStartDuoPractice: () => void;
  onGradeCard: (cardId: string, grade: AnkiGrade) => void;
  onUpdateCardStatus: (cardId: string, status: 'learning' | 'known' | 'ignored') => void;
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
  onDeleteCard: (cardId: string) => void;
  onDeleteVideoGroup?: (videoId: string) => void;
}

export const VideoVocabularyView: React.FC<VideoVocabularyViewProps> = ({
  cards,
  savedSentences,
  selectedVideoId,
  onSelectVideoId,
  onOpenVideoInStudio,
  onStartDuoPractice,
  onGradeCard,
  onUpdateCardStatus,
  onUpdateCardBack,
  onDeleteCard,
  onDeleteVideoGroup,
}) => {
  const [internalVideoFilter, setInternalVideoFilter] = useState<string>('all');
  const activeVideoFilter =
    selectedVideoId !== undefined && selectedVideoId !== null
      ? selectedVideoId
      : internalVideoFilter;

  const handleSetVideoFilter = (vid: string) => {
    setInternalVideoFilter(vid);
    if (onSelectVideoId) {
      onSelectVideoId(vid === 'all' ? null : vid);
    }
  };

  const [statusFilter, setStatusFilter] = useState<'all' | 'learning' | 'known' | 'phrases'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editTranslationFa, setEditTranslationFa] = useState<string>('');
  const [editNotesFa, setEditNotesFa] = useState<string>('');
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<string | null>(null);

  const handleConfirmDeleteVideo = (e: React.MouseEvent, videoId: string) => {
    e.stopPropagation();
    if (!onDeleteVideoGroup) return;
    if (confirmDeleteVideoId === videoId) {
      onDeleteVideoGroup(videoId);
      setConfirmDeleteVideoId(null);
    } else {
      setConfirmDeleteVideoId(videoId);
    }
  };

  const videoGroups = useMemo(
    () => groupCardsByVideo(cards, savedSentences),
    [cards, savedSentences]
  );

  const visibleGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videoGroups
      .filter((g) => {
        if (activeVideoFilter !== 'all' && g.videoId.toLowerCase() !== activeVideoFilter.toLowerCase()) {
          return false;
        }
        return true;
      })
      .map((g) => {
        const filteredCards = g.cards.filter((c) => {
          if (statusFilter === 'learning' && (c.status === 'known' || c.status === 'ignored')) {
            return false;
          }
          if (statusFilter === 'known' && c.status !== 'known' && c.box < 6) {
            return false;
          }
          if (statusFilter === 'phrases' && !c.isPhrase && !/\s+/.test(c.word)) {
            return false;
          }
          if (q) {
            const hay = `${c.word} ${c.translationFa} ${c.contextSentenceEn || ''} ${c.customNotesFa || ''} ${g.videoTitle}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
        return {
          ...g,
          filteredCards,
        };
      })
      .filter((g) => g.filteredCards.length > 0 || activeVideoFilter !== 'all');
  }, [videoGroups, activeVideoFilter, statusFilter, searchQuery]);

  const speakWord = (text: string) => {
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

  const startEditingCard = (card: LeitnerCard) => {
    setEditingCardId(card.id);
    setEditTranslationFa(card.translationFa || '');
    setEditNotesFa(card.customNotesFa || '');
  };

  const saveCardEdit = (cardId: string) => {
    onUpdateCardBack(cardId, {
      translationFa: editTranslationFa,
      customNotesFa: editNotesFa,
    });
    setEditingCardId(null);
  };

  return (
    <div data-testid="video-vocabulary-view" className="space-y-6">
      {/* Top Header Strip — Calm Apple HIG layout */}
      <div className="duo-card p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1" dir="rtl">
          <h1 className="text-[24px] font-bold tracking-[-0.018em] text-[var(--label-primary)] leading-tight">
            لغات به تفکیک ویدیو
          </h1>
          <p className="text-[13px] text-[var(--label-secondary)]">
            مشاهده تمام کلمات و اصطلاحات ذخیره‌شده برای هر ویدیوی یوتیوب با پرش مستقیم به ثانیه دقیق.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0" dir="rtl">
          <div className="text-[13px] text-[var(--label-secondary)] tabular-nums">
            <span className="font-semibold text-[var(--label-primary)]">{toPersianDigits(videoGroups.length)}</span> ویدیو
            <span className="mx-2 text-[var(--label-tertiary)]">·</span>
            <span className="font-semibold text-[var(--label-primary)]">{toPersianDigits(cards.length)}</span> لغت
          </div>

          <button
            type="button"
            data-testid="video-vocab-open-studio-btn"
            onClick={() => onOpenVideoInStudio('')}
            className="hig-btn-subtle px-3.5 h-9 text-[13px] whitespace-nowrap"
          >
            لود لینک جدید
          </button>

          <button
            type="button"
            onClick={onStartDuoPractice}
            className="hig-btn-primary px-4 h-9 text-[13px] whitespace-nowrap"
          >
            شروع تمرین
          </button>
        </div>
      </div>

      {/* Video Decks Overview Grid (Media-first 16:9 cards) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1" dir="rtl">
          <h2 className="text-[15px] font-semibold text-[var(--label-primary)] tabular-nums">
            ویدیوهای دارای لغت ذخیره‌شده ({toPersianDigits(videoGroups.length)})
          </h2>
          {activeVideoFilter !== 'all' && (
            <button
              type="button"
              onClick={() => handleSetVideoFilter('all')}
              className="hig-btn-tinted px-3 h-8 text-[12px]"
            >
              نمایش همه ویدیوها
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {videoGroups.map((group) => {
            const isSelected =
              activeVideoFilter !== 'all' &&
              activeVideoFilter.toLowerCase() === group.videoId.toLowerCase();
            const showThumb = group.thumbnailUrl && !brokenThumbs[group.videoId];

            return (
              <div
                key={group.videoId}
                data-testid={`video-deck-card-${group.videoId}`}
                className={`group duo-card p-3 flex flex-col justify-between gap-3 transition-all ${
                  isSelected ? 'ring-2 ring-[var(--accent-blue)]' : ''
                }`}
              >
                <div className="space-y-2.5">
                  {/* 16:9 Media Thumbnail */}
                  <div
                    onClick={() =>
                      handleSetVideoFilter(isSelected ? 'all' : group.videoId)
                    }
                    className="relative aspect-video rounded-[12px] overflow-hidden bg-[var(--bg-surface-secondary)] cursor-pointer flex items-center justify-center"
                  >
                    {showThumb ? (
                      <img
                        src={group.thumbnailUrl}
                        alt={group.videoTitle}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenThumbs((prev) => ({ ...prev, [group.videoId]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#2C2C2E] to-[#1C1C1E] flex flex-col items-center justify-center p-4 text-center">
                        <span className="text-[13px] font-semibold text-white/90 line-clamp-2">
                          {group.videoTitle}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-2.5 flex items-end justify-between">
                      <span className="text-[11px] font-mono text-white/80 tabular-nums">
                        {group.videoId}
                      </span>
                      <span
                        className="text-[11px] font-semibold text-white bg-black/65 backdrop-blur-md px-2 py-0.5 rounded-full tabular-nums"
                        dir="rtl"
                      >
                        {toPersianDigits(group.totalWords)} لغت
                      </span>
                    </div>
                  </div>

                  {/* Two-line Video Metadata */}
                  <div className="px-1 space-y-1">
                    <h3 className="text-[14px] font-semibold text-[var(--label-primary)] line-clamp-2 leading-snug">
                      {group.videoTitle}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[var(--label-secondary)] tabular-nums" dir="rtl">
                      <span>{toPersianDigits(group.learningCount)} یادگیری</span>
                      <span aria-hidden="true">·</span>
                      <span>{toPersianDigits(group.knownCount)} تثبیت‌شده</span>
                      <span aria-hidden="true">·</span>
                      <span>{toPersianDigits(group.phrasesCount)} عبارت</span>
                    </div>
                  </div>
                </div>

                {/* Clean Card Footer Actions */}
                <div className="flex items-center gap-2 pt-2.5 px-1 border-t border-[var(--separator)]" dir="rtl">
                  <button
                    type="button"
                    data-testid={`filter-video-btn-${group.videoId}`}
                    onClick={() =>
                      handleSetVideoFilter(isSelected ? 'all' : group.videoId)
                    }
                    className={`flex-1 h-8 px-3 text-[12px] whitespace-nowrap ${
                      isSelected ? 'hig-btn-primary' : 'hig-btn-tinted'
                    }`}
                  >
                    {isSelected ? 'در حال نمایش' : `مشاهده ${toPersianDigits(group.totalWords)} لغت`}
                  </button>

                  <button
                    type="button"
                    data-testid={`open-studio-video-btn-${group.videoId}`}
                    onClick={() => onOpenVideoInStudio(group.videoId, group.videoTitle)}
                    className="hig-btn-subtle h-8 px-2.5 text-[12px] whitespace-nowrap"
                    title="باز کردن و پخش این ویدیو در استودیو سایت"
                  >
                    پخش
                  </button>

                  {group.isRealYouTubeId && (
                    <a
                      href={group.youtubeWatchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hig-btn-subtle h-8 px-2.5 text-[12px] whitespace-nowrap"
                      title="باز کردن ویدیو در یوتیوب"
                    >
                      ↗
                    </a>
                  )}

                  {onDeleteVideoGroup && (
                    confirmDeleteVideoId === group.videoId ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          data-testid={`confirm-delete-video-btn-${group.videoId}`}
                          onClick={(e) => handleConfirmDeleteVideo(e, group.videoId)}
                          className="hig-btn-destructive h-8 px-2.5 text-[11px] font-semibold whitespace-nowrap"
                        >
                          تأیید حذف
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteVideoId(null);
                          }}
                          className="hig-btn-subtle h-8 px-2 text-[11px] whitespace-nowrap"
                          aria-label="انصراف از حذف ویدیو"
                        >
                          لغو
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`delete-video-btn-${group.videoId}`}
                        onClick={(e) => handleConfirmDeleteVideo(e, group.videoId)}
                        className="hig-btn-subtle h-8 px-2.5 text-[12px] text-[var(--status-red-text)] hover:bg-[var(--status-red-tint)] whitespace-nowrap"
                        title="حذف این ویدیو و همه لغات ذخیره‌شده آن"
                        aria-label={`حذف ویدیو ${group.videoTitle}`}
                      >
                        حذف ویدیو
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="duo-card p-3 flex flex-wrap items-center justify-between gap-3" dir="rtl">
        <div className="hig-segmented flex-wrap">
          {(
            [
              { id: 'all', label: 'همه' },
              { id: 'learning', label: 'در حال یادگیری' },
              { id: 'known', label: 'تثبیت‌شده' },
              { id: 'phrases', label: 'عبارات' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`hig-segmented-btn whitespace-nowrap ${
                statusFilter === tab.id ? 'is-active' : ''
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md">
          <input
            type="search"
            data-testid="video-vocab-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی لغت، معنی، جمله یا نام ویدیو..."
            className="w-full hig-input text-[13px]"
          />
        </div>
      </div>

      {/* Detailed Video Sections & Word Cards */}
      <div className="space-y-6">
        {visibleGroups.map((group) => (
          <section
            key={group.videoId}
            data-testid={`video-group-section-${group.videoId}`}
            className="duo-card p-5 space-y-4"
          >
            {/* Video Section Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[var(--separator)]">
              <div className="space-y-0.5 min-w-0">
                <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--label-primary)]">
                  {group.videoTitle}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--label-secondary)] tabular-nums" dir="rtl">
                  <span>{toPersianDigits(group.filteredCards.length)} لغت ذخیره‌شده</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="font-mono">{group.videoId}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2" dir="rtl">
                <button
                  type="button"
                  onClick={() => onOpenVideoInStudio(group.videoId, group.videoTitle)}
                  className="hig-btn-tinted px-3.5 h-8 text-[12px] whitespace-nowrap"
                >
                  پخش در استودیو
                </button>
                {group.isRealYouTubeId && (
                  <a
                    href={group.youtubeWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hig-btn-subtle px-3 h-8 text-[12px] whitespace-nowrap"
                  >
                    یوتیوب ↗
                  </a>
                )}
                {onDeleteVideoGroup && (
                  confirmDeleteVideoId === group.videoId ? (
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => handleConfirmDeleteVideo(e, group.videoId)}
                        className="hig-btn-destructive px-3 h-8 text-[12px] font-semibold whitespace-nowrap"
                      >
                        تأیید حذف
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteVideoId(null);
                        }}
                        className="hig-btn-subtle px-2.5 h-8 text-[12px] whitespace-nowrap"
                      >
                        لغو
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleConfirmDeleteVideo(e, group.videoId)}
                      className="hig-btn-subtle px-3 h-8 text-[12px] text-[var(--status-red-text)] hover:bg-[var(--status-red-tint)] whitespace-nowrap"
                      title="حذف کامل همه لغات و جملات این ویدیو"
                      aria-label={`حذف همه لغات ویدیو ${group.videoTitle}`}
                    >
                      حذف همه
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Cards Grid for this Video */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {group.filteredCards.map((card) => {
                const isExpanded = Boolean(expandedCardIds[card.id]);
                const isEditing = editingCardId === card.id;
                const tsSec = Math.max(0, Math.round(card.videoTimestampSec || 0));

                return (
                  <div
                    key={card.id}
                    data-testid={`video-word-card-${card.word}`}
                    className="rounded-[16px] bg-[var(--bg-surface-secondary)] border border-[var(--separator)] p-4 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-3">
                      {/* Card Top Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => speakWord(card.word)}
                            aria-label={`تلفظ صوتی ${card.word}`}
                            className="w-8 h-8 rounded-full bg-[var(--accent-tint)] text-[var(--accent-blue)] flex items-center justify-center text-xs shrink-0 transition-transform active:scale-95"
                          >
                            🔊
                          </button>
                          <div className="min-w-0">
                            <div className="text-[17px] font-semibold text-[var(--label-primary)] leading-tight flex flex-wrap items-center gap-1.5">
                              <span>{card.word}</span>
                              {card.aiCard && (
                                <span
                                  className="px-1.5 py-0.5 rounded-full bg-[var(--accent-tint)] text-[var(--accent-blue)] text-[10px] font-mono font-semibold"
                                  title="طراحی‌شده با هوش مصنوعی"
                                >
                                  AI
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] font-mono text-[var(--label-secondary)] tabular-nums">
                              {card.phonetic} · {card.cefr || 'B1'} · جعبه {card.box}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenVideoInStudio(group.videoId, group.videoTitle, tsSec)
                            }
                            className="hig-btn-subtle px-2.5 h-7 text-[11px] font-mono tabular-nums whitespace-nowrap bg-[var(--bg-surface-primary)]"
                            title="پخش دقیق این لحظه از ویدیو در استودیو سایت"
                          >
                            {formatTimestamp(tsSec)}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateCardStatus(
                                card.id,
                                card.status === 'known' ? 'learning' : 'known'
                              )
                            }
                            className={`px-2.5 h-7 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors ${
                              card.status === 'known'
                                ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)]'
                                : 'bg-[var(--status-orange-tint)] text-[var(--status-orange-text)]'
                            }`}
                          >
                            {card.status === 'known' ? 'Known' : 'Learning'}
                          </button>
                        </div>
                      </div>

                      {/* Primary Persian Meaning (Opaque Crisp Surface) */}
                      <div
                        dir="rtl"
                        className="px-3.5 py-2.5 rounded-[12px] bg-[var(--bg-surface-primary)] border border-[var(--separator)] text-[15px] font-semibold text-[var(--label-primary)]"
                      >
                        {card.translationFa}
                      </div>

                      {/* Context Sentence */}
                      {card.contextSentenceEn && (
                        <div className="px-3.5 py-2.5 rounded-[12px] bg-[var(--bg-surface-primary)] border border-[var(--separator)] space-y-1">
                          <div className="text-[11px] text-[var(--label-secondary)] tabular-nums" dir="rtl">
                            دیالوگ ویدیو · {formatTimestamp(tsSec)}
                          </div>
                          <div className="text-[13px] font-medium text-[var(--label-primary)] leading-relaxed">
                            &ldquo;{card.contextSentenceEn}&rdquo;
                          </div>
                          {card.contextSentenceFa && (
                            <div dir="rtl" className="text-[12px] text-[var(--label-secondary)] leading-relaxed">
                              {card.contextSentenceFa}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Expandable Full Back-of-Card Details */}
                      {isExpanded && card.aiCard ? (
                        <RichFlashcardBack
                          compact
                          data={{
                            word: card.word,
                            lemma: card.lemma,
                            phonetic: card.phonetic,
                            cefr: card.cefr,
                            freqTag: card.freqTag,
                            translationFa: card.translationFa,
                            englishDefinition: card.englishDefinition,
                            posEntries: card.posEntries,
                            contextSentenceEn: card.contextSentenceEn,
                            contextSentenceFa: card.contextSentenceFa,
                            examples: card.tatoebaExamples,
                            customNotesFa: card.customNotesFa,
                            aiExplanationFa: card.aiExplanationFa,
                            aiCard: card.aiCard,
                          }}
                          onSpeak={speakWord}
                        />
                      ) : (isExpanded || (card.posEntries && card.posEntries.length > 0)) && (
                        <div
                          dir="rtl"
                          className="px-3.5 py-2.5 rounded-[12px] bg-[var(--bg-surface-primary)] border border-[var(--separator)] space-y-2 text-[12px]"
                        >
                          {card.posEntries && card.posEntries.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold text-[var(--label-secondary)]">
                                معانی به تفکیک نقش دستوری
                              </div>
                              {card.posEntries.map((pe, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-baseline justify-between gap-2"
                                >
                                  <span className="font-medium text-[var(--label-primary)]">
                                    {pe.terms.join('، ')}
                                  </span>
                                  <span
                                    dir="ltr"
                                    className="font-mono text-[10px] text-[var(--label-secondary)] shrink-0"
                                  >
                                    {pe.pos}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {isExpanded &&
                            card.tatoebaExamples &&
                            card.tatoebaExamples.length > 0 && (
                              <div className="pt-2 border-t border-[var(--separator)] space-y-1.5">
                                <div className="text-[11px] font-semibold text-[var(--label-secondary)]">
                                  مثال‌های بیشتر
                                </div>
                                {card.tatoebaExamples.map((ex, i) => (
                                  <div key={i} className="space-y-0.5">
                                    <div dir="ltr" className="text-left text-[12px] text-[var(--label-primary)]">
                                      • &ldquo;{ex.en}&rdquo;
                                    </div>
                                    {ex.fa && (
                                      <div className="text-[12px] text-[var(--label-secondary)]">
                                        {ex.fa}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                          {card.customNotesFa && (
                            <div className="pt-1.5 border-t border-[var(--separator)] text-[12px] text-[var(--accent-blue)]">
                              یادداشت: {card.customNotesFa}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Inline Editor */}
                      {isEditing && (
                        <div
                          dir="rtl"
                          className="p-3 rounded-[12px] bg-[var(--bg-surface-primary)] border border-[var(--accent-blue)] space-y-2 text-[12px]"
                        >
                          <input
                            type="text"
                            value={editTranslationFa}
                            onChange={(e) => setEditTranslationFa(e.target.value)}
                            placeholder="معنی فارسی پشت کارت..."
                            className="w-full hig-input"
                          />
                          <input
                            type="text"
                            value={editNotesFa}
                            onChange={(e) => setEditNotesFa(e.target.value)}
                            placeholder="یادداشت شخصی..."
                            className="w-full hig-input"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => saveCardEdit(card.id)}
                              className="hig-btn-primary px-3 h-8 text-[12px]"
                            >
                              ذخیره تغییرات
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCardId(null)}
                              className="hig-btn-subtle px-3 h-8 text-[12px]"
                            >
                              انصراف
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Footer Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--separator)] text-[11px]" dir="rtl">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedCardIds((prev) => ({
                              ...prev,
                              [card.id]: !prev[card.id],
                            }))
                          }
                          className="hig-btn-subtle h-7 px-2.5 text-[11px] bg-[var(--bg-surface-primary)]"
                        >
                          {isExpanded ? 'بستن جزئیات' : 'جزئیات و مثال‌ها'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditingCard(card)}
                          className="hig-btn-subtle h-7 px-2.5 text-[11px] bg-[var(--bg-surface-primary)]"
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteCard(card.id);
                          }}
                          title="حذف این لغت"
                          aria-label={`حذف لغت ${card.word}`}
                          className="hig-btn-subtle h-7 px-2 text-[11px] text-[var(--status-red-text)] hover:bg-[var(--status-red-tint)] bg-[var(--bg-surface-primary)]"
                        >
                          حذف
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5" dir="ltr">
                        <button
                          type="button"
                          onClick={() => onGradeCard(card.id, 'again')}
                          className="h-7 px-2.5 rounded-[7px] bg-[var(--status-red-tint)] text-[var(--status-red-text)] text-[11px] font-medium transition-transform active:scale-95"
                          title="مرور مجدد فوری"
                        >
                          Again
                        </button>
                        <button
                          type="button"
                          onClick={() => onGradeCard(card.id, 'good')}
                          className="h-7 px-2.5 rounded-[7px] bg-[var(--status-green-tint)] text-[var(--status-green-text)] text-[11px] font-medium transition-transform active:scale-95"
                          title="ثبت مرور موفق"
                        >
                          Good
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
