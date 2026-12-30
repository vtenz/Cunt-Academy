import React, { useEffect, useState } from 'react';
import type { AiFlashcardDraft } from '../services/aiProviderLogic';
import { RichFlashcardBack } from './RichFlashcardBack';

interface AiFlashcardPreviewModalProps {
  open: boolean;
  word: string;
  loading: boolean;
  latencyMs?: number | null;
  providerBadge?: string;
  error: string | null;
  draft: AiFlashcardDraft | null;
  alreadySaved?: boolean;
  onClose: () => void;
  onRegenerate: () => void;
  onOpenSettings?: () => void;
  onConfirmSave: (opts: {
    draft: AiFlashcardDraft;
    translationFa: string;
    customNotesFa: string;
  }) => void;
}

export const AiFlashcardPreviewModal: React.FC<AiFlashcardPreviewModalProps> = ({
  open,
  word,
  loading,
  latencyMs,
  providerBadge,
  error,
  draft,
  alreadySaved = false,
  onClose,
  onRegenerate,
  onOpenSettings,
  onConfirmSave,
}) => {
  const [previewSide, setPreviewSide] = useState<'back' | 'front'>('back');
  const [editing, setEditing] = useState<boolean>(false);
  const [customMeaning, setCustomMeaning] = useState<string>('');
  const [customNotes, setCustomNotes] = useState<string>('');

  useEffect(() => {
    if (draft) {
      setCustomMeaning(draft.primaryMeaningFa);
      setCustomNotes('');
      setPreviewSide('back');
      setEditing(false);
    }
  }, [draft]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const effectiveMeaning = customMeaning.trim() || draft?.primaryMeaningFa || '';

  return (
    <div
      data-testid="ai-flashcard-preview-modal"
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[var(--backdrop-dim)] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`پیش‌نمایش فلش‌کارت هوش مصنوعی برای ${word}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl ribo-frame overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Newspaper Masthead Header */}
        <div className="px-6 py-3.5 bg-[var(--bg-surface-secondary)] border-b border-[var(--separator-strong)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--label-primary)] flex flex-wrap items-center gap-2">
              <span>پیش‌نمایش فلش‌کارت هوش مصنوعی</span>
              <span dir="ltr" className="text-[var(--accent-blue)] font-mono text-[14px]">
                &ldquo;{word}&rdquo;
              </span>
            </h3>
            <p className="text-[12px] text-[var(--label-secondary)] mt-0.5 tabular-nums">
              {loading
                ? `در حال طراحی کامل پشت کارت${providerBadge ? ` با ${providerBadge}` : ''}...`
                : draft
                  ? `ساخته‌شده با ${draft.aiBadge}${latencyMs && latencyMs >= 100 ? ` در ${(latencyMs / 1000).toFixed(1)} ثانیه` : ''} — قبل از ذخیره، بررسی یا ویرایش کنید`
                  : 'قبل از افزودن به کلمات ذخیره‌شده، نتیجه را تایید می‌کنید.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پیش‌نمایش فلش‌کارت"
            className="w-8 h-8 rounded-full bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)] text-[var(--label-secondary)] hover:text-[var(--label-primary)] text-xs font-semibold shrink-0 cursor-pointer flex items-center justify-center transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Body (Crisp Opaque Reading Area) */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {loading && (
            <div data-testid="ai-flashcard-loading" className="space-y-4 py-4">
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="text-[15px] font-semibold text-[var(--label-primary)]">
                  در حال ساخت فلش‌کارت حرفه‌ای برای «{word}»
                </div>
                <p className="text-[13px] text-[var(--label-secondary)] max-w-md leading-relaxed">
                  در یک درخواست واحد، معنی دقیق در بافت جمله، نقش‌های دستوری، مثال‌های واقعی، هم‌نشینی‌ها و ترفند حفظ طراحی می‌شود.
                </p>
              </div>
              <div className="space-y-2.5 pt-2">
                <div className="h-24 hig-skeleton" />
                <div className="h-16 hig-skeleton" />
                <div className="h-20 hig-skeleton" />
              </div>
            </div>
          )}

          {!loading && error && (
            <div
              data-testid="ai-flashcard-error"
              className="rounded-[16px] bg-[var(--status-red-tint)] p-6 space-y-3 text-center"
            >
              <div className="text-[15px] font-semibold text-[var(--status-red-text)]">
                امکان طراحی فلش‌کارت با هوش مصنوعی نبود
              </div>
              <p className="text-[13px] text-[var(--label-primary)] leading-relaxed max-w-md mx-auto">
                {error}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {onOpenSettings && /کلید|API/i.test(error) && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    className="hig-btn-tinted px-4 h-9 text-[13px]"
                  >
                    باز کردن تنظیمات AI
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="hig-btn-primary px-4 h-9 text-[13px]"
                >
                  تلاش دوباره
                </button>
              </div>
            </div>
          )}

          {!loading && !error && draft && (
            <>
              {/* Segmented Side Switch + Subtle Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="hig-segmented">
                  <button
                    type="button"
                    data-testid="preview-side-back-btn"
                    onClick={() => setPreviewSide('back')}
                    className={`hig-segmented-btn ${previewSide === 'back' ? 'is-active' : ''}`}
                  >
                    پشت کارت
                  </button>
                  <button
                    type="button"
                    data-testid="preview-side-front-btn"
                    onClick={() => setPreviewSide('front')}
                    className={`hig-segmented-btn ${previewSide === 'front' ? 'is-active' : ''}`}
                  >
                    روی کارت
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="preview-edit-toggle-btn"
                    onClick={() => setEditing((v) => !v)}
                    className="hig-btn-subtle px-3 h-8 text-[12px]"
                  >
                    {editing ? 'بستن ویرایش' : 'ویرایش معنی / یادداشت'}
                  </button>
                  <button
                    type="button"
                    data-testid="preview-regenerate-btn"
                    onClick={onRegenerate}
                    className="hig-btn-subtle px-3 h-8 text-[12px]"
                    title="درخواست دوباره از AI برای طراحی متفاوت"
                  >
                    بازطراحی
                  </button>
                </div>
              </div>

              {/* Optional Quick Inline Edit before Confirm */}
              {editing && (
                <div className="rounded-[14px] bg-[var(--bg-surface-secondary)] border border-[var(--separator)] p-4 space-y-3 text-[13px]">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--label-secondary)] mb-1">
                      معنی اصلی فارسی پشت کارت:
                    </label>
                    <input
                      type="text"
                      data-testid="preview-edit-meaning-input"
                      value={customMeaning}
                      onChange={(e) => setCustomMeaning(e.target.value)}
                      className="w-full hig-input font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--label-secondary)] mb-1">
                      یادداشت شخصی اختیاری:
                    </label>
                    <input
                      type="text"
                      data-testid="preview-edit-notes-input"
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="مثلاً: این کلمه رو زیاد توی پادکست می‌شنوم..."
                      className="w-full hig-input"
                    />
                  </div>
                </div>
              )}

              {/* Card Front vs Full Rich Back Preview */}
              {previewSide === 'front' ? (
                <div
                  data-testid="ai-flashcard-front-preview"
                  className="rounded-[18px] border border-[var(--separator)] bg-[var(--bg-surface-secondary)] p-8 min-h-[220px] flex flex-col items-center justify-center text-center space-y-3"
                >
                  <span className="text-[12px] font-medium text-[var(--label-secondary)]">
                    روی کارت (هنگام مرور ابتدا این را می‌بینید)
                  </span>
                  <div dir="ltr" className="text-[32px] font-bold tracking-[-0.02em] text-[var(--label-primary)]">
                    {draft.word}
                  </div>
                  <div dir="ltr" className="text-[13px] font-mono text-[var(--label-secondary)] flex items-center gap-2">
                    <span>{draft.phonetic}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-primary)] border border-[var(--separator)] text-[11px]">
                      {draft.cefr}
                    </span>
                  </div>
                  {draft.contextSentenceEn && (
                    <p
                      dir="ltr"
                      className="text-[14px] text-[var(--label-secondary)] max-w-lg leading-relaxed pt-2"
                    >
                      &ldquo;{draft.contextSentenceEn}&rdquo;
                    </p>
                  )}
                </div>
              ) : (
                <RichFlashcardBack
                  data={{
                    word: draft.word,
                    lemma: draft.lemma,
                    phonetic: draft.phonetic,
                    cefr: draft.cefr,
                    translationFa: effectiveMeaning,
                    englishDefinition: draft.englishDefinition,
                    posEntries: draft.posEntries,
                    contextSentenceEn: draft.contextSentenceEn,
                    contextSentenceFa: draft.contextSentenceFa,
                    examples: draft.examples,
                    customNotesFa: customNotes.trim() || undefined,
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
                  }}
                />
              )}
            </>
          )}
        </div>

        {/* Sheet Footer */}
        <div className="px-6 py-3 bg-[var(--bg-surface-secondary)] border-t border-[var(--separator-strong)] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="ai-flashcard-cancel-btn"
            onClick={onClose}
            className="hig-btn-subtle px-4 h-9 text-[13px]"
          >
            انصراف
          </button>

          <button
            type="button"
            data-testid="ai-flashcard-confirm-save-btn"
            disabled={loading || !draft}
            onClick={() => {
              if (!draft) return;
              onConfirmSave({
                draft,
                translationFa: effectiveMeaning,
                customNotesFa: customNotes.trim(),
              });
            }}
            className="hig-btn-primary px-5 h-9 text-[13px]"
          >
            {alreadySaved
              ? 'به‌روزرسانی فلش‌کارت ذخیره‌شده'
              : 'افزودن به فلش‌کارت‌ها'}
          </button>
        </div>
      </div>
    </div>
  );
};
