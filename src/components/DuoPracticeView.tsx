import React, { useState, useMemo, useEffect } from 'react';
import {
  LeitnerCard,
  AnkiGrade,
  buildDuoPracticeLesson,
  gradeDuoWordBankAnswer,
  toPersianDigits,
} from '../utils/linguatubeLogic';
import { requestOnDemandGeminiCoachTip } from '../services/geminiService';

interface DuoPracticeViewProps {
  cards: LeitnerCard[];
  onGradeCard: (cardId: string, grade: AnkiGrade) => void;
  onEarnXp: (xpDelta: number) => void;
  onExit: () => void;
}

interface AiCoachResponse {
  mnemonicFa: string;
  usageTipFa: string;
  miniExampleEn: string;
  miniExampleFa: string;
}

export const DuoPracticeView: React.FC<DuoPracticeViewProps> = ({
  cards,
  onGradeCard,
  onEarnXp,
  onExit,
}) => {
  const questions = useMemo(() => buildDuoPracticeLesson(cards), [cards]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [hearts, setHearts] = useState<number>(5);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [totalAnswered, setTotalAnswered] = useState<number>(0);
  const [lessonFinished, setLessonFinished] = useState<boolean>(false);

  // Match Pairs State
  const [selectedEnId, setSelectedEnId] = useState<string | null>(null);
  const [selectedFaId, setSelectedFaId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [wrongPairFlash, setWrongPairFlash] = useState<boolean>(false);

  // Multiple Choice State
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(null);

  // Word Bank State
  const [pickedBankIndices, setPickedBankIndices] = useState<number[]>([]);

  // Bottom Sheet Feedback State
  const [sheetState, setSheetState] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [sheetMessageFa, setSheetMessageFa] = useState<string>('');

  // Gemini AI Coach State
  const [aiCoachLoading, setAiCoachLoading] = useState<boolean>(false);
  const [aiCoachData, setAiCoachData] = useState<AiCoachResponse | null>(null);

  const currentQuestion = questions[currentIdx] || questions[0];
  const progressPercent = lessonFinished
    ? 100
    : Math.round((currentIdx / Math.max(1, questions.length)) * 100);

  const resetQuestionState = () => {
    setSelectedEnId(null);
    setSelectedFaId(null);
    setMatchedPairIds([]);
    setWrongPairFlash(false);
    setSelectedOptionIdx(null);
    setPickedBankIndices([]);
    setSheetState('idle');
    setSheetMessageFa('');
    setAiCoachData(null);
  };

  const speakEnglish = (text: string) => {
    try {
      if ('speechSynthesis' in window && text) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = 0.95;
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // ignore
    }
  };

  // Handle Match Pairs Selection
  useEffect(() => {
    if (!selectedEnId || !selectedFaId) return;
    if (selectedEnId === selectedFaId) {
      const nextMatched = [...matchedPairIds, selectedEnId];
      setMatchedPairIds(nextMatched);
      setSelectedEnId(null);
      setSelectedFaId(null);
      const matchedItem = currentQuestion.matchPairs?.find((p) => p.id === selectedEnId);
      if (matchedItem) speakEnglish(matchedItem.wordEn);

      // Automatically trigger correct state if all 5 pairs are matched
      if (
        currentQuestion.matchPairs &&
        nextMatched.length === currentQuestion.matchPairs.length
      ) {
        setSheetState('correct');
        setSheetMessageFa('آفرین! هر ۵ جفت کلمه را بدون نقص پیدا کردید! (Awesome!)');
        setCorrectCount((c) => c + 1);
        setTotalAnswered((t) => t + 1);
        onEarnXp(15);
      }
    } else {
      setWrongPairFlash(true);
      setHearts((h) => Math.max(1, h - 1));
      const timer = setTimeout(() => {
        setSelectedEnId(null);
        setSelectedFaId(null);
        setWrongPairFlash(false);
      }, 550);
      return () => clearTimeout(timer);
    }
  }, [selectedEnId, selectedFaId, matchedPairIds, currentQuestion, onEarnXp]);

  // Keyboard shortcuts 1, 2, 3, 4 and Enter
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lessonFinished) return;
      if (currentQuestion.type === 'multiple_choice' && sheetState === 'idle') {
        if (['1', '2', '3', '4'].includes(e.key)) {
          setSelectedOptionIdx(Number(e.key));
        }
      }
      if (e.key === 'Enter') {
        if (sheetState !== 'idle') {
          handleContinueNext();
        } else if (canClickCheck) {
          handleCheckAnswer();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  const canClickCheck = useMemo(() => {
    if (!currentQuestion || sheetState !== 'idle') return false;
    if (currentQuestion.type === 'match_pairs') {
      return (
        Boolean(currentQuestion.matchPairs) &&
        matchedPairIds.length === currentQuestion.matchPairs!.length
      );
    }
    if (currentQuestion.type === 'multiple_choice') {
      return selectedOptionIdx !== null;
    }
    if (currentQuestion.type === 'word_bank') {
      return pickedBankIndices.length > 0;
    }
    return false;
  }, [currentQuestion, sheetState, matchedPairIds.length, selectedOptionIdx, pickedBankIndices.length]);

  const handleCheckAnswer = () => {
    if (!currentQuestion || sheetState !== 'idle') return;

    if (currentQuestion.type === 'multiple_choice') {
      const isRight = selectedOptionIdx === currentQuestion.correctOptionIndex;
      setTotalAnswered((t) => t + 1);
      if (isRight) {
        setSheetState('correct');
        setSheetMessageFa('عالی بود! معنی دقیق کلمه را درست تشخیص دادید! (Awesome!)');
        setCorrectCount((c) => c + 1);
        onGradeCard(currentQuestion.cardId, 'good');
        onEarnXp(10);
        speakEnglish(currentQuestion.targetWordEn);
      } else {
        setSheetState('wrong');
        setSheetMessageFa(`پاسخ صحیح: «${currentQuestion.targetMeaningFa}»`);
        setHearts((h) => Math.max(1, h - 1));
        onGradeCard(currentQuestion.cardId, 'again');
      }
    } else if (currentQuestion.type === 'word_bank') {
      const bank = currentQuestion.bankTokens || [];
      const target = currentQuestion.targetTokens || [];
      const userTokens = pickedBankIndices.map((i) => bank[i]);
      const isRight = gradeDuoWordBankAnswer(userTokens, target);
      setTotalAnswered((t) => t + 1);
      if (isRight) {
        setSheetState('correct');
        setSheetMessageFa('فوق‌العاده! ساختار جمله را کاملاً درست چیدید! (Perfect!)');
        setCorrectCount((c) => c + 1);
        onGradeCard(currentQuestion.cardId, 'good');
        onEarnXp(15);
        speakEnglish(target.join(' '));
      } else {
        setSheetState('wrong');
        setSheetMessageFa(`جمله صحیح: "${target.join(' ')}"`);
        setHearts((h) => Math.max(1, h - 1));
      }
    }
  };

  const handleContinueNext = () => {
    if (currentIdx + 1 >= questions.length) {
      setLessonFinished(true);
      onEarnXp(20);
    } else {
      setCurrentIdx((idx) => idx + 1);
      resetQuestionState();
    }
  };

  const handleRestartLesson = () => {
    setCurrentIdx(0);
    setHearts(5);
    setCorrectCount(0);
    setTotalAnswered(0);
    setLessonFinished(false);
    resetQuestionState();
  };

  const handleAskGeminiCoach = async () => {
    if (!currentQuestion || aiCoachLoading) return;
    setAiCoachLoading(true);
    try {
      const tip = await requestOnDemandGeminiCoachTip({
        word: currentQuestion.targetWordEn,
        translationFa: currentQuestion.targetMeaningFa,
        contextSentenceEn: currentQuestion.contextSentenceEn,
        contextSentenceFa: currentQuestion.contextSentenceFa,
      });
      setAiCoachData(tip);
    } catch (err) {
      setAiCoachData({
        mnemonicFa:
          err instanceof Error
            ? `⚠️ ${err.message}`
            : `تصور کنید عبارت «${currentQuestion.targetWordEn}» کلید اصلی درک جمله «${currentQuestion.contextSentenceFa}» است.`,
        usageTipFa: `در مکالمات روزمره و ویدیوهای یوتیوب، «${currentQuestion.targetWordEn}» به معنی «${currentQuestion.targetMeaningFa}» بسیار پرکاربرد است.`,
        miniExampleEn: currentQuestion.contextSentenceEn,
        miniExampleFa: currentQuestion.contextSentenceFa,
      });
    } finally {
      setAiCoachLoading(false);
    }
  };

  // LESSON COMPLETED CELEBRATION SCREEN
  if (lessonFinished) {
    const accuracy =
      totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 100;
    const earnedXp = correctCount * 15 + 20;

    return (
      <div
        data-testid="duo-lesson-complete-screen"
        className="max-w-2xl mx-auto py-8 px-4 space-y-6 text-center"
        dir="rtl"
      >
        <div className="duo-card p-8 space-y-6">
          <div className="w-16 h-16 mx-auto rounded-[18px] bg-[var(--status-green-tint)] text-[var(--status-green-text)] flex items-center justify-center text-3xl">
            ✓
          </div>

          <div className="space-y-1.5">
            <h2 className="text-[26px] font-bold tracking-[-0.018em] text-[var(--label-primary)]">
              تمرین با موفقیت کامل شد
            </h2>
            <p className="text-[13px] text-[var(--label-secondary)]">
              لغات ذخیره‌شده شما در جعبه لایتنر و الگوریتم مرور فاصله‌دار به‌روزرسانی شدند.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-[14px] bg-[var(--bg-surface-secondary)] p-4">
              <div className="text-[11px] font-medium text-[var(--label-secondary)]">امتیاز دریافتی</div>
              <div className="text-[22px] font-bold text-[var(--label-primary)] mt-1 tabular-nums" dir="ltr">
                +{earnedXp} XP
              </div>
            </div>

            <div className="rounded-[14px] bg-[var(--bg-surface-secondary)] p-4">
              <div className="text-[11px] font-medium text-[var(--label-secondary)]">درصد دقت</div>
              <div className="text-[22px] font-bold text-[var(--status-green-text)] mt-1 tabular-nums">
                %{toPersianDigits(accuracy)}
              </div>
            </div>

            <div className="rounded-[14px] bg-[var(--bg-surface-secondary)] p-4">
              <div className="text-[11px] font-medium text-[var(--label-secondary)]">قلب‌های باقی‌مانده</div>
              <div className="text-[22px] font-bold text-[var(--status-red-text)] mt-1 tabular-nums" dir="ltr">
                {hearts} / 5
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              data-testid="duo-restart-btn"
              onClick={handleRestartLesson}
              className="hig-btn-primary px-6 h-10 text-[14px]"
            >
              شروع تمرین دیگر
            </button>
            <button
              type="button"
              onClick={onExit}
              className="hig-btn-subtle px-5 h-10 text-[14px]"
            >
              بازگشت به داشبورد
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="duo-practice-view"
      className="max-w-3xl mx-auto space-y-5 pb-8"
      dir="rtl"
    >
      {/* 1. Clean Apple Top Progress Header */}
      <div className="duo-card px-4 py-3 flex items-center gap-4">
        <button
          type="button"
          onClick={onExit}
          title="خروج از تمرین"
          className="w-8 h-8 rounded-full bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)] text-[var(--label-secondary)] hover:text-[var(--label-primary)] flex items-center justify-center text-sm shrink-0 transition-colors"
        >
          ✕
        </button>

        <div className="flex-1 h-2 rounded-full overflow-hidden bg-[var(--bg-surface-tertiary)]">
          <div
            data-testid="duo-progress-bar-fill"
            className="h-full bg-[var(--accent-blue)] rounded-full transition-all duration-300"
            style={{ width: `${Math.max(8, progressPercent)}%` }}
          />
        </div>

        <div
          data-testid="duo-hearts-badge"
          className="flex items-center gap-1.5 px-2.5 h-7 rounded-full bg-[var(--status-red-tint)] text-[var(--status-red-text)] font-semibold text-[13px] tabular-nums shrink-0"
          dir="ltr"
        >
          <span>♥</span>
          <span>{hearts}</span>
        </div>
      </div>

      {/* 2. Question Stage Card */}
      <div className="duo-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[12px] font-medium text-[var(--accent-blue)] tabular-nums">
              سوال {toPersianDigits(currentIdx + 1)} از {toPersianDigits(questions.length)}
            </span>
            <h2 className="text-[20px] font-semibold tracking-[-0.012em] text-[var(--label-primary)] leading-snug">
              {currentQuestion.type === 'match_pairs' &&
                'کلمات انگلیسی را با معنی فارسی درست جفت کنید'}
              {currentQuestion.type === 'multiple_choice' &&
                'معنی درست این کلمه در دیالوگ زیر کدام است؟'}
              {currentQuestion.type === 'word_bank' &&
                (currentQuestion.promptTitleFa ||
                  'با انتخاب کلمات، جمله را بسازید')}
            </h2>
          </div>

          <button
            type="button"
            data-testid="duo-gemini-coach-btn"
            onClick={handleAskGeminiCoach}
            disabled={aiCoachLoading}
            className="hig-btn-tinted px-3.5 h-8 text-[12px] shrink-0"
          >
            <span>{aiCoachLoading ? 'در حال دریافت راهنما...' : 'راهنمای هوشمند AI'}</span>
          </button>
        </div>

        {aiCoachData && (
          <div
            data-testid="duo-gemini-coach-box"
            className="rounded-[14px] bg-[var(--accent-tint)] p-4 space-y-1.5"
          >
            <div className="text-[12px] font-semibold text-[var(--accent-blue)]">
              نکته یادگیری AI برای «{currentQuestion.targetWordEn}»
            </div>
            <p className="text-[13px] text-[var(--label-primary)] leading-relaxed">{aiCoachData.mnemonicFa}</p>
            <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">{aiCoachData.usageTipFa}</p>
            <div className="pt-1 text-[13px] font-medium text-[var(--label-primary)]" dir="ltr">
              &ldquo;{aiCoachData.miniExampleEn}&rdquo;
            </div>
          </div>
        )}

        {/* QUESTION TYPE 1: MATCH PAIRS */}
        {currentQuestion.type === 'match_pairs' && currentQuestion.matchPairs && (
          <div
            data-testid="duo-question-match-pairs"
            className="grid grid-cols-2 gap-4 pt-1"
          >
            <div className="space-y-2.5" dir="ltr">
              <div className="text-[11px] font-medium text-[var(--label-tertiary)] text-center">
                English Words
              </div>
              {currentQuestion.matchPairs.map((pair) => {
                const isMatched = matchedPairIds.includes(pair.id);
                const isSelected = selectedEnId === pair.id;
                const isWrong = isSelected && wrongPairFlash;
                return (
                  <button
                    key={pair.id}
                    type="button"
                    disabled={isMatched}
                    data-testid={`duo-match-en-${pair.id}`}
                    onClick={() => {
                      speakEnglish(pair.wordEn);
                      setSelectedEnId(pair.id);
                    }}
                    className={`w-full py-3 px-4 text-[14px] font-medium duo-chip flex items-center justify-between ${
                      isMatched
                        ? 'is-matched'
                        : isWrong
                          ? 'is-wrong'
                          : isSelected
                            ? 'is-selected'
                            : ''
                    }`}
                  >
                    <span>{pair.wordEn}</span>
                    <span className="text-xs opacity-60">{isMatched ? '✓' : '🔊'}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5" dir="rtl">
              <div className="text-[11px] font-medium text-[var(--label-tertiary)] text-center">
                معنی فارسی
              </div>
              {(currentQuestion.shuffledMeaningsFa || []).map((item) => {
                const isMatched = matchedPairIds.includes(item.id);
                const isSelected = selectedFaId === item.id;
                const isWrong = isSelected && wrongPairFlash;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isMatched}
                    data-testid={`duo-match-fa-${item.id}`}
                    onClick={() => setSelectedFaId(item.id)}
                    className={`w-full py-3 px-4 text-[14px] font-medium duo-chip flex items-center justify-between ${
                      isMatched
                        ? 'is-matched'
                        : isWrong
                          ? 'is-wrong'
                          : isSelected
                            ? 'is-selected'
                            : ''
                    }`}
                  >
                    <span>{item.meaningFa}</span>
                    <span className="text-xs opacity-60">{isMatched ? '✓' : ''}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* QUESTION TYPE 2: MULTIPLE CHOICE */}
        {currentQuestion.type === 'multiple_choice' && (
          <div data-testid="duo-question-multiple-choice" className="space-y-5">
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={() => speakEnglish(currentQuestion.targetWordEn)}
                className="w-12 h-12 rounded-full bg-[var(--accent-tint)] text-[var(--accent-blue)] flex items-center justify-center text-lg shrink-0 transition-transform active:scale-95"
                title="تلفظ صوتی"
              >
                🔊
              </button>

              <div className="rounded-[14px] bg-[var(--bg-surface-secondary)] p-4 flex-1 space-y-1.5" dir="ltr">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-[22px] font-bold tracking-[-0.015em] text-[var(--label-primary)]">
                    {currentQuestion.targetWordEn}
                  </span>
                  <span className="text-[12px] font-mono text-[var(--label-secondary)]">
                    {currentQuestion.targetPhonetic}
                  </span>
                </div>
                <p className="text-[14px] text-[var(--label-secondary)] leading-relaxed">
                  &ldquo;{currentQuestion.contextSentenceEn}&rdquo;
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(currentQuestion.options || []).map((opt) => {
                const isSelected = selectedOptionIdx === opt.index;
                const showCorrectHighlight =
                  sheetState !== 'idle' && opt.index === currentQuestion.correctOptionIndex;
                const showWrongHighlight =
                  sheetState === 'wrong' && isSelected && !opt.isCorrect;

                return (
                  <button
                    key={opt.index}
                    type="button"
                    disabled={sheetState !== 'idle'}
                    data-testid={`duo-mc-option-${opt.index}`}
                    onClick={() => setSelectedOptionIdx(opt.index)}
                    className={`p-4 text-right duo-chip flex items-center justify-between gap-3 ${
                      showCorrectHighlight
                        ? 'is-matched'
                        : showWrongHighlight
                          ? 'is-wrong'
                          : isSelected
                            ? 'is-selected'
                            : ''
                    }`}
                  >
                    <span className="text-[14px] font-medium">{opt.textFa}</span>
                    <span
                      dir="ltr"
                      className="w-6 h-6 rounded-[7px] bg-black/5 dark:bg-white/10 flex items-center justify-center text-[11px] font-mono font-semibold tabular-nums shrink-0"
                    >
                      {opt.index}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* QUESTION TYPE 3: WORD BANK */}
        {currentQuestion.type === 'word_bank' && (
          <div data-testid="duo-question-word-bank" className="space-y-5">
            <div className="rounded-[14px] bg-[var(--bg-surface-secondary)] p-4 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-[var(--label-secondary)]">
                  معنی جمله / عبارت هدف
                </div>
                <div className="text-[16px] font-semibold text-[var(--label-primary)]">
                  «{currentQuestion.promptSubText}»
                </div>
              </div>
              <button
                type="button"
                onClick={() => speakEnglish((currentQuestion.targetTokens || []).join(' '))}
                className="hig-btn-tinted px-3.5 h-9 text-[13px] shrink-0"
              >
                شنیدن جمله
              </button>
            </div>

            <div
              dir="ltr"
              className="min-h-[72px] p-4 rounded-[14px] border border-dashed border-[var(--separator)] bg-[var(--bg-surface-secondary)]/50 flex flex-wrap items-center gap-2"
            >
              {pickedBankIndices.length === 0 ? (
                <span className="text-[13px] text-[var(--label-tertiary)]">
                  روی کلمات پایین کلیک کنید تا جمله اینجا ساخته شود...
                </span>
              ) : (
                pickedBankIndices.map((bankIdx, pos) => {
                  const token = (currentQuestion.bankTokens || [])[bankIdx];
                  return (
                    <button
                      key={`${bankIdx}-${pos}`}
                      type="button"
                      disabled={sheetState !== 'idle'}
                      onClick={() =>
                        setPickedBankIndices((prev) => prev.filter((_, i) => i !== pos))
                      }
                      className="duo-chip is-selected px-3.5 py-2 text-[14px] font-medium"
                    >
                      {token}
                    </button>
                  );
                })
              )}
            </div>

            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {(currentQuestion.bankTokens || []).map((token, idx) => {
                const isUsed = pickedBankIndices.includes(idx);
                return (
                  <button
                    key={`${token}-${idx}`}
                    type="button"
                    disabled={isUsed || sheetState !== 'idle'}
                    data-testid={`duo-wb-chip-${idx}`}
                    onClick={() => {
                      speakEnglish(token);
                      setPickedBankIndices((prev) => [...prev, idx]);
                    }}
                    className={`duo-chip px-4 py-2 text-[14px] font-medium ${
                      isUsed ? 'opacity-30 cursor-default' : ''
                    }`}
                  >
                    {token}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3. Calm Apple Bottom Action Bar / Feedback Sheet */}
      <div
        data-testid="duo-bottom-sheet"
        className="rounded-[18px] border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition-all"
        style={
          sheetState === 'correct'
            ? {
                backgroundColor: 'var(--duo-sheet-correct-bg)',
                borderColor: 'var(--duo-sheet-correct-border)',
                color: 'var(--duo-sheet-correct-text)',
              }
            : sheetState === 'wrong'
              ? {
                  backgroundColor: 'var(--duo-sheet-wrong-bg)',
                  borderColor: 'var(--duo-sheet-wrong-border)',
                  color: 'var(--duo-sheet-wrong-text)',
                }
              : {
                  backgroundColor: 'var(--bg-surface-primary)',
                  borderColor: 'var(--separator)',
                  color: 'var(--label-primary)',
                }
        }
      >
        {sheetState === 'idle' ? (
          <>
            <button
              type="button"
              onClick={handleContinueNext}
              className="hig-btn-subtle px-4 h-10 text-[13px]"
            >
              رد کردن
            </button>

            <button
              type="button"
              data-testid="duo-check-btn"
              disabled={!canClickCheck}
              onClick={handleCheckAnswer}
              className="hig-btn-primary px-7 h-10 text-[14px]"
            >
              بررسی پاسخ
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold text-white shrink-0 ${
                  sheetState === 'correct'
                    ? 'bg-[var(--status-green)]'
                    : 'bg-[var(--status-red)]'
                }`}
              >
                {sheetState === 'correct' ? '✓' : '✕'}
              </div>
              <div>
                <div className="text-[15px] font-semibold">
                  {sheetState === 'correct' ? 'پاسخ درست است' : 'نیاز به مرور بیشتر'}
                </div>
                <div className="text-[13px] opacity-90">{sheetMessageFa}</div>
              </div>
            </div>

            <button
              type="button"
              data-testid="duo-continue-btn"
              onClick={handleContinueNext}
              className="hig-btn-primary px-7 h-10 text-[14px]"
            >
              ادامه
            </button>
          </>
        )}
      </div>
    </div>
  );
};
