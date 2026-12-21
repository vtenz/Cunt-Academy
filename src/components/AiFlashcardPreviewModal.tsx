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
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`پیش‌نمایش فلش‌کارت هوش مصنوعی برای ${word}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-[#131F24] border-2 border-b-4 border-[#37464F] rounded-3xl overflow-hidden flex flex-col max-h-[90vh] shadow-2xl"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#0B1218] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-white flex flex-wrap items-center gap-2">
              <span>پیش‌نمایش فلش‌کارت هوش مصنوعی</span>
              <span dir="ltr" className="text-emerald-300 font-mono text-sm">
                &ldquo;{word}&rdquo;
              </span>
            </h3>
            <p className="text-[11px] font-bold text-slate-400 mt-0.5">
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
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-black shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {loading && (
            <div data-testid="ai-flashcard-loading" className="space-y-3 py-6">
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-300 text-lg animate-pulse">
                  ✦
                </div>
                <div className="text-sm font-black text-white">
                  در حال ساخت فلش‌کارت حرفه‌ای برای «{word}»...
                </div>
                <p className="text-xs text-slate-400 max-w-md leading-relaxed">
                  در یک درخواست واحد، معنی دقیق در بافت جمله، همه نقش‌های دستوری، مثال‌های واقعی، هم‌نشینی‌ها، مترادف‌ها و ترفند حفظ طراحی می‌شود.
                </p>
              </div>
              <div className="space-y-2 pt-2">
                <div className="h-24 rounded-2xl bg-white/5 animate-pulse" />
                <div className="h-16 rounded-xl bg-white/5 animate-pulse" />
                <div className="h-20 rounded-xl bg-white/5 animate-pulse" />
              </div>
            </div>
          )}

          {!loading && error && (
            <div
              data-testid="ai-flashcard-error"
              className="rounded-2xl bg-rose-950/50 border border-rose-500/40 p-5 space-y-3 text-center"
            >
              <div className="text-sm font-black text-rose-200">
                امکان طراحی فلش‌کارت با هوش مصنوعی نبود
              </div>
              <p className="text-xs text-rose-100/90 leading-relaxed max-w-md mx-auto">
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
                    className="duo-btn duo-btn-blue px-4 py-2 text-xs"
                  >
                    باز کردن تنظیمات AI
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="duo-btn duo-btn-purple px-4 py-2 text-xs"
                >
                  تلاش دوباره
                </button>
              </div>
            </div>
          )}

          {!loading && !error && draft && (
            <>
              {/* Preview Side Toggle + Quick Edit Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="preview-side-back-btn"
                    onClick={() => setPreviewSide('back')}
                    className={`duo-btn px-3.5 py-1.5 text-xs ${
                      previewSide === 'back' ? 'duo-btn-green' : 'duo-btn-neutral'
                    }`}
                  >
                    پشت کارت (جزئیات کامل)
                  </button>
                  <button
                    type="button"
                    data-testid="preview-side-front-btn"
                    onClick={() => setPreviewSide('front')}
                    className={`duo-btn px-3.5 py-1.5 text-xs ${
                      previewSide === 'front' ? 'duo-btn-blue' : 'duo-btn-neutral'
                    }`}
                  >
                    روی کارت
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="preview-edit-toggle-btn"
                    onClick={() => setEditing((v) => !v)}
                    className="duo-btn duo-btn-neutral px-3 py-1.5 text-xs"
                  >
                    {editing ? 'بستن ویرایش' : 'ویرایش معنی / یادداشت'}
                  </button>
                  <button
                    type="button"
                    data-testid="preview-regenerate-btn"
                    onClick={onRegenerate}
                    className="duo-btn duo-btn-neutral px-3 py-1.5 text-xs"
                    title="درخواست دوباره از AI برای طراحی متفاوت"
                  >
                    بازطراحی
                  </button>
                </div>
              </div>

              {/* Optional Quick Inline Edit before Confirm */}
              {editing && (
                <div className="rounded-2xl bg-[#0B0D14] border border-amber-500/40 p-3.5 space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-amber-300 mb-1">
                      معنی اصلی فارسی پشت کارت:
                    </label>
                    <input
                      type="text"
                      data-testid="preview-edit-meaning-input"
                      value={customMeaning}
                      onChange={(e) => setCustomMeaning(e.target.value)}
                      className="w-full bg-[#141C24] border border-white/20 rounded-xl px-3 py-2 text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      یادداشت شخصی اختیاری (زیر پشت کارت اضافه می‌شود):
                    </label>
                    <input
                      type="text"
                      data-testid="preview-edit-notes-input"
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="مثلاً: این کلمه رو زیاد توی پادکست می‌شنوم..."
                      className="w-full bg-[#141C24] border border-white/20 rounded-xl px-3 py-2 text-amber-200 font-semibold"
                    />
                  </div>
                </div>
              )}

              {/* Card Front vs Full Rich Back Preview */}
              {previewSide === 'front' ? (
                <div
                  data-testid="ai-flashcard-front-preview"
                  className="rounded-2xl border border-indigo-400/35 bg-gradient-to-br from-[#162030] via-[#121926] to-[#0B1018] p-8 min-h-[220px] flex flex-col items-center justify-center text-center space-y-3"
                >
                  <span className="text-[11px] font-bold text-indigo-300 tracking-wide">
                    روی کارت (هنگام مرور ابتدا این را می‌بینید)
                  </span>
                  <div dir="ltr" className="text-3xl font-black text-white">
                    {draft.word}
                  </div>
                  <div dir="ltr" className="text-xs font-mono text-sky-300 flex items-center gap-2">
                    <span>{draft.phonetic}</span>
                    <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/30 text-[10px]">
                      {draft.cefr}
                    </span>
                  </div>
                  {draft.contextSentenceEn && (
                    <p
                      dir="ltr"
                      className="text-sm text-slate-300 max-w-lg leading-relaxed pt-2"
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

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-[#0B1218] border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            data-testid="ai-flashcard-cancel-btn"
            onClick={onClose}
            className="duo-btn duo-btn-neutral px-4 py-2 text-xs"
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
            className="duo-btn duo-btn-green px-5 py-2.5 text-xs disabled:opacity-50"
          >
            {alreadySaved
              ? 'تایید و به‌روزرسانی فلش‌کارت ذخیره‌شده'
              : 'تایید و افزودن به فلش‌کارت‌ها'}
          </button>
        </div>
      </div>
    </div>
  );
};
