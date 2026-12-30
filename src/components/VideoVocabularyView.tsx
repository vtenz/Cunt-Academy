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
import {
  VideoShelfHeroArt,
  FilmReelDivider,
  SketchArrowNote,
  CinemaCornerSketches,
  TinyCinemaCornerDoodle,
} from './VideoShelfArt';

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
    <div data-testid="video-vocabulary-view" className="space-y-6 pt-1 scroll-mt-24">
      {/* Bespoke Midnight Tape Library Masthead + Sleeping Cat Shelf + Headphone Cat Mascot */}
      <VideoShelfHeroArt
        videoCount={videoGroups.length}
        totalCards={cards.length}
        knownCount={cards.filter((c) => c.status === 'known').length}
        learningCount={cards.filter((c) => c.status === 'learning').length}
        onOpenNewStudio={() => onOpenVideoInStudio('')}
        onStartDuoPractice={onStartDuoPractice}
      />

      {/* Video Decks Overview Grid (Media-first 16:9 tape cards) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1" dir="rtl">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[15px] font-semibold text-[var(--label-heading)] tabular-nums">
              ویدیوهای دارای لغت ذخیره‌شده ({toPersianDigits(videoGroups.length)})
            </h2>
            <SketchArrowNote />
          </div>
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-1">
          {videoGroups.map((group, groupIdx) => {
            const isSelected =
              activeVideoFilter !== 'all' &&
              activeVideoFilter.toLowerCase() === group.videoId.toLowerCase();
            const showThumb = group.thumbnailUrl && !brokenThumbs[group.videoId];

            return (
              <div
                key={group.videoId}
                data-testid={`video-deck-card-${group.videoId}`}
                className={`group ribo-shelf-card relative p-3 pt-4 flex flex-col justify-between gap-3 ${
                  isSelected ? 'ring-2 ring-[var(--accent-blue)]' : ''
                }`}
              >
                {/* Tiny warm masking tape strip pinning each VHS deck card */}
                <span className="cinema-tape-mini" aria-hidden="true" />
                <div className="space-y-2.5">
                  {/* 16:9 Media Thumbnail */}
                  <div
                    onClick={() =>
                      handleSetVideoFilter(isSelected ? 'all' : group.videoId)
                    }
                    className="relative aspect-video rounded-[2px] border border-[var(--separator-strong)] overflow-hidden bg-[var(--bg-surface-secondary)] cursor-pointer flex items-center justify-center"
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
                    <div className="absolute top-2 left-2">
                      <span className="cinema-reel-tag tabular-nums">
                        REEL {String(groupIdx + 1).padStart(2, '0')}
                      </span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-2.5 flex items-end justify-between">
                      <span className="text-[11px] font-mono text-white/85 tabular-nums">
                        {group.videoId}
                      </span>
                      <span
                        className="text-[11px] font-bold text-[#f4f7f5] bg-[#162727] border border-[#b2d7c1]/70 px-2 py-0.5 rounded-[2px] tabular-nums"
                        dir="rtl"
                      >
                        {toPersianDigits(group.totalWords)} لغت
                      </span>
                    </div>
                  </div>

                  {/* Two-line Video Caption + Authentic ribo.zone/recs inline ▸ more details */}
                  <div className="px-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[13.5px] font-bold text-[var(--label-heading)] line-clamp-2 leading-snug">
                        {group.videoTitle}
                      </h3>
                    </div>
                    <details className="ribo-recs-details">
                      <summary className="text-[11px]" dir="ltr">
                        <span>more info</span>
                      </summary>
                      <div
                        className="mt-1.5 px-2.5 py-2 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-primary)] text-[11px] text-[var(--label-secondary)] tabular-nums"
                        dir="rtl"
                      >
                        <div className="flex items-center justify-between gap-4 py-0.5 border-b border-dotted border-[var(--separator)]">
                          <span>در حال یادگیری:</span>
                          <strong className="text-[var(--status-orange-text)]">{toPersianDigits(group.learningCount)}</strong>
                        </div>
                        <div className="flex items-center justify-between gap-4 py-0.5 border-b border-dotted border-[var(--separator)]">
                          <span>تثبیت‌شده:</span>
                          <strong className="text-[var(--status-green-text)]">{toPersianDigits(group.knownCount)}</strong>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-0.5">
                          <span>عبارات / اصطلاحات:</span>
                          <strong className="text-[var(--accent-blue)]">{toPersianDigits(group.phrasesCount)}</strong>
                        </div>
                      </div>
                    </details>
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
                      className="hig-btn-subtle h-8 px-2.5 inline-flex items-center justify-center text-[12px] whitespace-nowrap"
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

      {/* Hand-drawn film-reel divider & ink sketchbook margin strip */}
      <FilmReelDivider />
      <CinemaCornerSketches
        videoCount={videoGroups.length}
        totalCards={cards.length}
        phrasesCount={cards.filter((c) => c.isPhrase).length}
      />

      {/* Authentic ribo.zone/recs <fieldset> Filter & Search Bar */}
      <div className="ribo-double-dotted p-3.5 flex flex-wrap items-end justify-between gap-3" dir="rtl">
        <fieldset className="ribo-fieldset shrink-0">
          <legend>filter by status:</legend>
          <div className="flex flex-wrap gap-1.5">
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
                className={`ribo-chip whitespace-nowrap ${
                  statusFilter === tab.id ? 'is-active' : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="search"
            data-testid="video-vocab-search-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجوی لغت، معنی، جمله یا نام ویدیو..."
            className="w-full px-3 py-2 text-[12.5px]"
          />
        </div>
      </div>

      {/* Detailed Video Sections — ribo.zone/links double-dotted binder */}
      <div className="space-y-6">
        {visibleGroups.map((group) => (
          <section
            key={group.videoId}
            data-testid={`video-group-section-${group.videoId}`}
            className="ribo-double-dotted p-4 sm:p-5 space-y-4 scroll-mt-24"
          >
            {/* Video Section Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dotted border-[var(--separator-strong)]">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="pt-1">
                  <TinyCinemaCornerDoodle />
                </div>
                <div className="space-y-0.5 min-w-0">
                  <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-[var(--label-heading)]">
                    {group.videoTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--label-secondary)] tabular-nums" dir="rtl">
                    <span>{toPersianDigits(group.filteredCards.length)} لغت ذخیره‌شده</span>
                    <span aria-hidden="true">·</span>
                    <span dir="ltr" className="font-mono">{group.videoId}</span>
                  </div>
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
                    className="rounded-[2px] bg-[var(--bg-surface-primary)] border border-dotted border-[var(--separator-strong)] p-3.5 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-3">
                      {/* Card Top Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => speakWord(card.word)}
                            aria-label={`تلفظ صوتی ${card.word}`}
                            className="w-8 h-8 rounded-[2px] bg-[var(--bg-surface-secondary)] border border-[var(--separator-strong)] text-[var(--label-heading)] hover:border-[var(--accent-blue)] flex items-center justify-center text-xs shrink-0 transition-transform active:scale-95"
                          >
                            🔊
                          </button>
                          <div className="min-w-0">
                            <div className="text-[16px] font-semibold text-[var(--label-heading)] leading-tight flex flex-wrap items-center gap-1.5">
                              <span>{card.word}</span>
                              {card.aiCard && (
                                <span
                                  className="px-1.5 py-0.5 rounded-[2px] bg-[var(--accent-tint)] border border-[var(--accent-blue)]/40 text-[var(--label-heading)] text-[10px] font-mono font-semibold"
                                  title="طراحی‌شده با هوش مصنوعی"
                                >
                                  AI
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] font-mono text-[var(--label-secondary)] tabular-nums">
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
                            className="hig-btn-subtle px-2.5 h-7 text-[11px] font-mono tabular-nums whitespace-nowrap bg-[var(--bg-surface-secondary)]"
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
                            className={`px-2.5 h-7 rounded-[2px] border text-[11px] font-medium whitespace-nowrap transition-colors ${
                              card.status === 'known'
                                ? 'bg-[var(--status-green-tint)] border-[var(--status-green-text)]/40 text-[var(--status-green-text)]'
                                : 'bg-[var(--status-orange-tint)] border-[var(--status-orange-text)]/40 text-[var(--status-orange-text)]'
                            }`}
                          >
                            {card.status === 'known' ? 'Known' : 'Learning'}
                          </button>
                        </div>
                      </div>

                      {/* Primary Persian Meaning (Opaque Crisp Surface) */}
                      <div
                        dir="rtl"
                        className="px-3 py-2 rounded-[2px] bg-[var(--bg-surface-secondary)] border border-[var(--separator)] text-[14.5px] font-semibold text-[var(--label-heading)]"
                      >
                        {card.translationFa}
                      </div>

                      {/* Context Sentence */}
                      {card.contextSentenceEn && (
                        <div className="px-3 py-2 rounded-[2px] bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator)] space-y-1">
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
                          className="px-3 py-2 rounded-[2px] bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator)] space-y-2 text-[12px]"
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
                          className="p-3 rounded-[2px] bg-[var(--bg-surface-secondary)] border border-[var(--accent-blue)] space-y-2 text-[12px]"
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
                          className="h-7 px-2.5 rounded-[2px] border border-[var(--status-red-text)]/40 bg-[var(--status-red-tint)] text-[var(--status-red-text)] text-[11px] font-medium transition-transform active:scale-95"
                          title="مرور مجدد فوری"
                        >
                          Again
                        </button>
                        <button
                          type="button"
                          onClick={() => onGradeCard(card.id, 'good')}
                          className="h-7 px-2.5 rounded-[2px] border border-[var(--status-green-text)]/40 bg-[var(--status-green-tint)] text-[var(--status-green-text)] text-[11px] font-medium transition-transform active:scale-95"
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
