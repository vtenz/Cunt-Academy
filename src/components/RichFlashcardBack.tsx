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
      className={`w-full text-right ${compact ? 'space-y-3' : 'space-y-3.5'}`}
    >
      {/* 1. Hero Header: Primary Persian Meaning + Word Meta */}
      <div className="rounded-[16px] bg-[var(--bg-surface-secondary)] border border-[var(--separator)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0" dir="ltr">
            <button
              type="button"
              onClick={() => speak(data.word)}
              aria-label={`پخش تلفظ ${data.word}`}
              className="w-8 h-8 rounded-full bg-[var(--accent-tint)] text-[var(--accent-blue)] hover:brightness-95 flex items-center justify-center text-xs shrink-0 cursor-pointer transition-all"
            >
              🔊
            </button>
            <div className="min-w-0">
              <div className="text-[18px] font-bold tracking-[-0.015em] text-[var(--label-primary)] leading-tight truncate">
                {data.word}
              </div>
              <div className="text-[12px] font-mono text-[var(--label-secondary)] flex flex-wrap items-center gap-1.5">
                {data.phonetic && <span>{data.phonetic}</span>}
                {data.lemma && data.lemma.toLowerCase() !== data.word.toLowerCase() && (
                  <span className="text-[var(--label-tertiary)]">← {data.lemma}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {data.cefr && (
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-primary)] border border-[var(--separator)] text-[var(--label-secondary)] text-[11px] font-mono font-medium tabular-nums"
              >
                {data.cefr}
              </span>
            )}
            {ai?.registerFa && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--bg-surface-primary)] border border-[var(--separator)] text-[var(--label-secondary)] text-[11px] font-medium">
                {ai.registerFa}
              </span>
            )}
            {ai?.aiBadge && (
              <span
                dir="ltr"
                className="px-2 py-0.5 rounded-full bg-[var(--accent-tint)] text-[var(--accent-blue)] text-[11px] font-mono font-medium"
              >
                AI · {ai.aiBadge}
              </span>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--separator)]">
          <div className="text-[11px] font-medium text-[var(--label-secondary)] mb-1">
            معنی دقیق در این دیالوگ
          </div>
          <div
            data-testid="rich-card-primary-meaning"
            className={`${compact ? 'text-[20px]' : 'text-[24px]'} font-bold tracking-[-0.015em] text-[var(--label-primary)] leading-snug`}
          >
            {data.translationFa}
          </div>
        </div>

        {data.englishDefinition && (
          <p
            dir="ltr"
            className="text-left text-[13px] text-[var(--label-secondary)] leading-relaxed pt-2 border-t border-[var(--separator)] italic"
          >
            {data.englishDefinition}
          </p>
        )}
      </div>

      {/* 2. Contextual Nuance */}
      {ai?.contextualNuanceFa && (
        <div
          data-testid="rich-card-nuance"
          className="rounded-[14px] bg-[var(--accent-tint)] p-3.5 space-y-1"
        >
          <div className="text-[12px] font-semibold text-[var(--accent-blue)]">
            چرا در این جمله این معنی را می‌دهد؟
          </div>
          <p className="text-[13px] text-[var(--label-primary)] leading-relaxed">{ai.contextualNuanceFa}</p>
        </div>
      )}

      {/* 3. Multi-POS Meanings Breakdown */}
      {data.posEntries && data.posEntries.length > 0 && (
        <div
          data-testid="flashcard-back-pos-groups"
          className="rounded-[14px] bg-[var(--bg-surface-primary)] border border-[var(--separator)] overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-[var(--separator)] text-[12px] font-semibold text-[var(--label-secondary)]">
            معانی مختلف به تفکیک نقش دستوری
          </div>
          <div>
            {data.posEntries.map((pe, idx) => (
              <div
                key={idx}
                className="flex items-baseline justify-between gap-3 px-4 py-2.5 border-b last:border-b-0 border-[var(--separator)] text-[13px]"
              >
                <span className="text-[var(--label-primary)] font-medium leading-relaxed">
                  {pe.terms.join('، ')}
                </span>
                <span
                  dir="auto"
                  className="px-2 py-0.5 rounded-[6px] bg-[var(--bg-surface-secondary)] text-[var(--label-secondary)] font-mono text-[11px] font-medium shrink-0"
                >
                  {pe.pos}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Usage Examples */}
      {(data.contextSentenceEn || extraExamples.length > 0) && (
        <div
          data-testid="flashcard-back-usage-examples"
          className="rounded-[14px] bg-[var(--bg-surface-primary)] border border-[var(--separator)] overflow-hidden"
        >
          <div className="px-4 py-2.5 border-b border-[var(--separator)] text-[12px] font-semibold text-[var(--label-secondary)]">
            جمله‌های کاربردی در بافت واقعی
          </div>

          <div className="divide-y divide-[var(--separator)]">
            {data.contextSentenceEn && (
              <div className="px-4 py-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--accent-blue)]">دیالوگ ویدیو</span>
                  <button
                    type="button"
                    onClick={() => speak(data.contextSentenceEn || '')}
                    aria-label="پخش جمله ویدیو"
                    className="w-7 h-7 rounded-full bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)] text-[11px] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    🔊
                  </button>
                </div>
                <div dir="ltr" className="text-left text-[13px] text-[var(--label-primary)] font-medium leading-relaxed">
                  &ldquo;{data.contextSentenceEn}&rdquo;
                </div>
                {data.contextSentenceFa && (
                  <div className="text-[13px] font-medium text-[var(--label-secondary)] leading-relaxed">
                    {data.contextSentenceFa}
                  </div>
                )}
              </div>
            )}

            {extraExamples.slice(0, 3).map((ex, idx) => {
              const tag = 'contextTag' in ex ? ex.contextTag : undefined;
              return (
                <div key={idx} className="px-4 py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--label-secondary)]">
                      {tag ? `مثال ${idx + 1} · ${tag}` : `مثال کاربردی ${idx + 1}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => speak(ex.en)}
                      aria-label={`پخش مثال ${idx + 1}`}
                      className="w-7 h-7 rounded-full bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)] text-[11px] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      🔊
                    </button>
                  </div>
                  <div dir="ltr" className="text-left text-[13px] text-[var(--label-primary)] font-medium leading-relaxed">
                    &ldquo;{ex.en}&rdquo;
                  </div>
                  {ex.fa && (
                    <div className="text-[13px] font-medium text-[var(--label-secondary)] leading-relaxed">
                      {ex.fa}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. Natural Collocations */}
      {ai?.collocations && ai.collocations.length > 0 && (
        <div
          data-testid="rich-card-collocations"
          className="rounded-[14px] bg-[var(--bg-surface-primary)] border border-[var(--separator)] p-3.5 space-y-2.5"
        >
          <div className="text-[12px] font-semibold text-[var(--label-secondary)]">
            هم‌نشینی‌های پرکاربرد (Collocations)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ai.collocations.map((col, idx) => (
              <div
                key={idx}
                className="rounded-[10px] bg-[var(--bg-surface-secondary)] px-3 py-2 flex flex-col gap-0.5"
              >
                <span dir="ltr" className="text-left text-[12px] font-semibold text-[var(--label-primary)] font-mono">
                  {col.phrase}
                </span>
                {col.meaningFa && (
                  <span className="text-[12px] text-[var(--label-secondary)]">{col.meaningFa}</span>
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
            <div className="rounded-[12px] bg-[var(--bg-surface-secondary)] p-3 space-y-1">
              <div className="text-[11px] font-semibold text-[var(--status-green-text)]">مترادف‌ها</div>
              <div dir="ltr" className="text-left text-[12px] text-[var(--label-primary)] font-mono leading-relaxed">
                {ai.synonyms.join(' · ')}
              </div>
            </div>
          )}
          {ai?.antonyms && ai.antonyms.length > 0 && (
            <div className="rounded-[12px] bg-[var(--bg-surface-secondary)] p-3 space-y-1">
              <div className="text-[11px] font-semibold text-[var(--status-red-text)]">متضادها</div>
              <div dir="ltr" className="text-left text-[12px] text-[var(--label-primary)] font-mono leading-relaxed">
                {ai.antonyms.join(' · ')}
              </div>
            </div>
          )}
          {ai?.wordFamily && ai.wordFamily.length > 0 && (
            <div className="rounded-[12px] bg-[var(--bg-surface-secondary)] p-3 space-y-1">
              <div className="text-[11px] font-semibold text-[var(--accent-blue)]">خانواده کلمه</div>
              <div dir="ltr" className="text-left text-[12px] text-[var(--label-primary)] font-mono leading-relaxed">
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
          className="rounded-[12px] bg-[var(--status-orange-tint)] px-3.5 py-2.5 text-[13px] text-[var(--label-primary)] leading-relaxed"
        >
          <span className="font-semibold text-[var(--status-orange-text)] ml-1.5">اشتباه رایج:</span>
          {ai.commonMistakeFa}
        </div>
      )}

      {ai?.mnemonicFa && (
        <div
          data-testid="rich-card-mnemonic"
          className="rounded-[12px] bg-[var(--bg-surface-secondary)] px-3.5 py-2.5 text-[13px] text-[var(--label-primary)] leading-relaxed"
        >
          <span className="font-semibold text-[var(--accent-blue)] ml-1.5">ترفند حفظ سریع:</span>
          {ai.mnemonicFa}
        </div>
      )}

      {!hasRichAi && data.aiExplanationFa && (
        <div className="rounded-[12px] bg-[var(--bg-surface-secondary)] px-3.5 py-2.5 text-[13px] text-[var(--label-primary)] leading-relaxed whitespace-pre-line">
          {data.aiExplanationFa}
        </div>
      )}

      {/* 8. User's Editable Custom Notes */}
      {data.customNotesFa && (
        <div
          data-testid="flashcard-back-custom-notes"
          className="rounded-[12px] bg-[var(--status-orange-tint)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--status-orange-text)] leading-relaxed"
        >
          یادداشت شما: {data.customNotesFa}
        </div>
      )}
    </div>
  );
};
