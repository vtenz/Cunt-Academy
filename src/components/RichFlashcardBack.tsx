import React from 'react';
import type { AiFlashcardMeta, PosEntry, TatoebaExample } from '../utils/linguatubeLogic';

export interface RichFlashcardBackData {
  word: string;
  lemma?: string;
  phonetic?: string;
  cefr?: string;
  freqTag?: string;
  translationFa: string;
  englishDefinition?: string;
  posEntries?: PosEntry[];
  contextSentenceEn?: string;
  contextSentenceFa?: string;
  examples?: Array<{ en: string; fa: string; contextTag?: string } | TatoebaExample>;
  customNotesFa?: string;
  aiExplanationFa?: string;
  aiCard?: AiFlashcardMeta;
}

interface RichFlashcardBackProps {
  data: RichFlashcardBackData;
  onSpeak?: (text: string) => void;
  compact?: boolean;
}

export const RichFlashcardBack: React.FC<RichFlashcardBackProps> = ({
  data,
  onSpeak,
  compact = false,
}) => {
  const ai = data.aiCard;
  const hasRichAi = Boolean(
    ai &&
      (ai.contextualNuanceFa ||
        ai.mnemonicFa ||
        ai.commonMistakeFa ||
        (ai.collocations && ai.collocations.length > 0) ||
        (ai.synonyms && ai.synonyms.length > 0) ||
        (ai.antonyms && ai.antonyms.length > 0) ||
        (ai.wordFamily && ai.wordFamily.length > 0))
  );

  const speak = (text: string) => {
    if (!text) return;
    if (onSpeak) {
      onSpeak(text);
      return;
    }
    try {
      if ('speechSynthesis' in window) {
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

  const extraExamples = (data.examples || []).filter(
    (ex) =>
      ex &&
      ex.en &&
      ex.en.trim().toLowerCase() !== (data.contextSentenceEn || '').trim().toLowerCase()
  );

  return (
    <div
      data-testid="rich-flashcard-back"
      onClick={(e) => e.stopPropagation()}
      dir="rtl"
      className={`w-full text-right ${compact ? 'space-y-2.5' : 'space-y-3'}`}
    >
      {/* 1. Hero Header: Primary Persian Meaning + Word Meta */}
      <div className="rounded-2xl bg-gradient-to-br from-emerald-950/80 via-[#0F1E22] to-[#0B141A] border border-emerald-500/35 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0" dir="ltr">
            <button
              type="button"
              onClick={() => speak(data.word)}
              aria-label={`پخش تلفظ ${data.word}`}
              className="w-8 h-8 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-emerald-200 flex items-center justify-center text-xs shrink-0 cursor-pointer"
            >
              🔊
            </button>
            <div className="min-w-0">
              <div className="text-lg font-black text-white leading-tight truncate">
                {data.word}
              </div>
              <div className="text-[11px] font-mono text-sky-300 flex flex-wrap items-center gap-1.5">
                {data.phonetic && <span>{data.phonetic}</span>}
                {data.lemma && data.lemma.toLowerCase() !== data.word.toLowerCase() && (
                  <span className="text-slate-400">← {data.lemma}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {data.cefr && (
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-200 text-[10px] font-mono font-bold"
              >
                {data.cefr}
              </span>
            )}
            {ai?.registerFa && (
              <span className="px-2 py-0.5 rounded-lg bg-violet-500/20 border border-violet-400/30 text-violet-200 text-[10px] font-bold">
                {ai.registerFa}
              </span>
            )}
            {ai?.aiBadge && (
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[10px] font-mono font-bold"
              >
                AI · {ai.aiBadge}
              </span>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-emerald-500/20">
          <div className="text-[10.5px] font-bold text-emerald-300/85 mb-0.5">
            معنی دقیق در این دیالوگ
          </div>
          <div
            data-testid="rich-card-primary-meaning"
            className={`${compact ? 'text-xl' : 'text-2xl'} font-black text-emerald-300 leading-snug`}
          >
            {data.translationFa}
          </div>
        </div>

        {data.englishDefinition && (
          <p
            dir="ltr"
            className="text-left text-xs text-slate-300/95 leading-relaxed pt-1 border-t border-white/10 italic"
          >
            {data.englishDefinition}
          </p>
        )}
      </div>

      {/* 2. Contextual Nuance ("Why this meaning here?") */}
      {ai?.contextualNuanceFa && (
        <div
          data-testid="rich-card-nuance"
          className="rounded-xl bg-sky-950/45 border border-sky-500/30 p-3 space-y-1"
        >
          <div className="text-[11px] font-black text-sky-300">
            چرا در این جمله این معنی را می‌دهد؟
          </div>
          <p className="text-xs text-slate-100 leading-relaxed">{ai.contextualNuanceFa}</p>
        </div>
      )}

      {/* 3. Multi-POS Meanings Breakdown */}
      {data.posEntries && data.posEntries.length > 0 && (
        <div
          data-testid="flashcard-back-pos-groups"
          className="rounded-xl bg-[#0B0D14]/90 border border-white/15 p-3 space-y-1.5"
        >
          <div className="text-[11px] font-black text-sky-300">
            معانی مختلف به تفکیک نقش دستوری
          </div>
          <div className="divide-y divide-white/5">
            {data.posEntries.map((pe, idx) => (
              <div
                key={idx}
                className="flex items-baseline justify-between gap-3 py-1.5 first:pt-0.5 last:pb-0.5 text-xs"
              >
                <span className="text-slate-100 font-bold leading-relaxed">
                  {pe.terms.join('، ')}
                </span>
                <span
                  dir="auto"
                  className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[10px] font-bold shrink-0"
                >
                  {pe.pos}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Usage Examples (Video Context + Natural Everyday Sentences) */}
      {(data.contextSentenceEn || extraExamples.length > 0) && (
        <div
          data-testid="flashcard-back-usage-examples"
          className="rounded-xl bg-violet-950/35 border border-violet-500/30 p-3 space-y-2"
        >
          <div className="text-[11px] font-black text-violet-300">
            جمله‌های کاربردی در بافت واقعی
          </div>

          {data.contextSentenceEn && (
            <div className="p-2.5 rounded-lg bg-[#0B0D14]/85 border border-white/10 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-amber-300">دیالوگ ویدیو</span>
                <button
                  type="button"
                  onClick={() => speak(data.contextSentenceEn || '')}
                  aria-label="پخش جمله ویدیو"
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-sky-300 cursor-pointer"
                >
                  🔊
                </button>
              </div>
              <div dir="ltr" className="text-left text-xs text-slate-100 font-semibold leading-relaxed">
                &ldquo;{data.contextSentenceEn}&rdquo;
              </div>
              {data.contextSentenceFa && (
                <div className="text-xs font-bold text-amber-200/95 leading-relaxed">
                  {data.contextSentenceFa}
                </div>
              )}
            </div>
          )}

          {extraExamples.slice(0, 3).map((ex, idx) => {
            const tag = 'contextTag' in ex ? ex.contextTag : undefined;
            return (
              <div
                key={idx}
                className="p-2.5 rounded-lg bg-[#0B0D14]/85 border border-white/10 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-violet-300">
                    {tag ? `مثال ${idx + 1} · ${tag}` : `مثال کاربردی ${idx + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => speak(ex.en)}
                    aria-label={`پخش مثال ${idx + 1}`}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-sky-300 cursor-pointer"
                  >
                    🔊
                  </button>
                </div>
                <div dir="ltr" className="text-left text-xs text-slate-100 font-semibold leading-relaxed">
                  &ldquo;{ex.en}&rdquo;
                </div>
                {ex.fa && (
                  <div className="text-xs font-bold text-amber-200/95 leading-relaxed">
                    {ex.fa}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Natural Collocations */}
      {ai?.collocations && ai.collocations.length > 0 && (
        <div
          data-testid="rich-card-collocations"
          className="rounded-xl bg-[#0B0D14]/85 border border-teal-500/30 p-3 space-y-2"
        >
          <div className="text-[11px] font-black text-teal-300">
            هم‌نشینی‌های پرکاربرد (Collocations)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {ai.collocations.map((col, idx) => (
              <div
                key={idx}
                className="rounded-lg bg-teal-500/10 border border-teal-400/25 px-2.5 py-1.5 flex flex-col gap-0.5"
              >
                <span dir="ltr" className="text-left text-xs font-bold text-teal-200 font-mono">
                  {col.phrase}
                </span>
                {col.meaningFa && (
                  <span className="text-[11px] text-slate-200 font-semibold">{col.meaningFa}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. Synonyms / Antonyms / Word Family */}
      {((ai?.synonyms && ai.synonyms.length > 0) ||
        (ai?.antonyms && ai.antonyms.length > 0) ||
        (ai?.wordFamily && ai.wordFamily.length > 0)) && (
        <div
          data-testid="rich-card-lexical-map"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {ai?.synonyms && ai.synonyms.length > 0 && (
            <div className="rounded-xl bg-[#0B0D14]/85 border border-emerald-500/25 p-2.5 space-y-1">
              <div className="text-[10.5px] font-black text-emerald-300">مترادف‌ها</div>
              <div dir="ltr" className="text-left text-[11px] text-slate-100 font-mono leading-relaxed">
                {ai.synonyms.join(' · ')}
              </div>
            </div>
          )}
          {ai?.antonyms && ai.antonyms.length > 0 && (
            <div className="rounded-xl bg-[#0B0D14]/85 border border-rose-500/25 p-2.5 space-y-1">
              <div className="text-[10.5px] font-black text-rose-300">متضادها</div>
              <div dir="ltr" className="text-left text-[11px] text-slate-100 font-mono leading-relaxed">
                {ai.antonyms.join(' · ')}
              </div>
            </div>
          )}
          {ai?.wordFamily && ai.wordFamily.length > 0 && (
            <div className="rounded-xl bg-[#0B0D14]/85 border border-indigo-500/25 p-2.5 space-y-1">
              <div className="text-[10.5px] font-black text-indigo-300">خانواده کلمه</div>
              <div dir="ltr" className="text-left text-[11px] text-slate-100 font-mono leading-relaxed">
                {ai.wordFamily.join(' · ')}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 7. Common Mistake + Mnemonic Hook */}
      {ai?.commonMistakeFa && (
        <div
          data-testid="rich-card-mistake"
          className="rounded-xl bg-amber-950/40 border border-amber-500/35 p-3 text-xs text-amber-100 leading-relaxed"
        >
          <span className="font-black text-amber-300 ml-1">اشتباه رایج:</span>
          {ai.commonMistakeFa}
        </div>
      )}

      {ai?.mnemonicFa && (
        <div
          data-testid="rich-card-mnemonic"
          className="rounded-xl bg-indigo-950/45 border border-indigo-400/35 p-3 text-xs text-indigo-100 leading-relaxed"
        >
          <span className="font-black text-indigo-300 ml-1">ترفند حفظ سریع:</span>
          {ai.mnemonicFa}
        </div>
      )}

      {/* Fallback AI Explanation for legacy cards synced before aiCard metadata */}
      {!hasRichAi && data.aiExplanationFa && (
        <div className="rounded-xl bg-indigo-950/40 border border-indigo-500/30 p-3 text-xs text-slate-100 leading-relaxed whitespace-pre-line">
          {data.aiExplanationFa}
        </div>
      )}

      {/* 8. User's Editable Custom Notes */}
      {data.customNotesFa && (
        <div
          data-testid="flashcard-back-custom-notes"
          className="rounded-xl bg-amber-500/15 border border-amber-500/35 px-3.5 py-2 text-xs font-bold text-amber-200 leading-relaxed"
        >
          یادداشت شما: {data.customNotesFa}
        </div>
      )}
    </div>
  );
};
