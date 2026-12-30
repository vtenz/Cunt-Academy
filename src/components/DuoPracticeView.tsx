import React, { useState, useMemo, useEffect } from 'react';
import {
  LeitnerCard,
  AnkiGrade,
  buildDuoPracticeLesson,
  gradeDuoWordBankAnswer,
  toPersianDigits,
} from '../utils/linguatubeLogic';
import { requestOnDemandGeminiCoachTip } from '../services/geminiService';
import {
  PracticeHeroBanner,
  GameSparkleDivider,
  PracticeSideSketch,
  PracticeTrophyMascot,
} from './PracticeArcadeArt';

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
        setSheetMessageFa('آفرین! هر ۵ جفت کلمه را بدون نقص پیدا کردید!');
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
        setSheetMessageFa('عالی بود! معنی دقیق کلمه را درست تشخیص دادید!');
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
        setSheetMessageFa('فوق‌العاده! ساختار جمله را کاملاً درست چیدید!');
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
        className="max-w-2xl mx-auto py-8 px-4 space-y-6 text-center pb-16"
        dir="rtl"
      >
        <div className="practice-hero-frame ribo-rope p-7 sm:p-9 space-y-6 relative">
          <span className="practice-tape practice-tape-left" aria-hidden="true" />
          <span className="practice-tape practice-tape-right" aria-hidden="true" />

          <PracticeTrophyMascot />

          <div className="space-y-2">
            <div
              className="text-[11px] font-mono tracking-[0.14em] uppercase"
              style={{ color: 'var(--practice-ink)' }}
              dir="ltr"
            >
              stage clear · picnic reward unlocked!
            </div>
            <h2 className="text-[28px] font-bold tracking-[-0.015em] text-[var(--label-heading)]">
              هورا! تمرین با موفقیت تمام شد
            </h2>
            <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed max-w-md mx-auto">
              همهٔ ستاره‌های این نوبت جمع شدند و وضعیت کلمات در جعبه لایتنر به‌روزرسانی شد.
            </p>
          </div>

          <GameSparkleDivider />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="practice-prompt-box p-4 space-y-1">
              <div className="text-[11px] font-semibold text-[var(--label-secondary)]">
                امتیاز دریافتی
              </div>
              <div
                className="text-[22px] font-bold font-mono tabular-nums"
                style={{ color: 'var(--practice-ink)' }}
                dir="ltr"
              >
                +{earnedXp} XP
              </div>
            </div>

            <div className="practice-prompt-box p-4 space-y-1">
              <div className="text-[11px] font-semibold text-[var(--label-secondary)]">
                درصد دقت
              </div>
              <div
                className="text-[22px] font-bold font-mono tabular-nums"
                style={{ color: 'var(--practice-mint)' }}
                dir="ltr"
              >
                {accuracy}%
              </div>
            </div>

            <div className="practice-prompt-box p-4 space-y-1">
              <div className="text-[11px] font-semibold text-[var(--label-secondary)]">
                قلب‌های باقی‌مانده
              </div>
              <div
                className="text-[22px] font-bold font-mono tabular-nums"
                style={{ color: 'var(--practice-peach)' }}
                dir="ltr"
              >
                ♥ {hearts} / 5
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              data-testid="duo-restart-btn"
              onClick={handleRestartLesson}
              className="practice-cta-btn px-6 h-10 text-[13.5px]"
            >
              شروع یک دور شاد دیگر ★
            </button>
            <button
              type="button"
              onClick={onExit}
              className="ribo-bevel-btn px-5 h-10 text-[13px]"
            >
              بازگشت به اتاق مطالعه
            </button>
          </div>
        </div>
      </div>
    );
  }

  const modeBadgeLabel =
    currentQuestion.type === 'match_pairs'
      ? { fa: 'جفت‌سازی کلمات', en: 'MATCH PAIRS' }
      : currentQuestion.type === 'multiple_choice'
        ? { fa: 'چهارگزینه‌ای سریع', en: 'QUICK QUIZ' }
        : { fa: 'جمله‌سازی با کارت', en: 'WORD BANK' };

  return (
    <div
      data-testid="duo-practice-view"
      className="max-w-4xl mx-auto space-y-4 pb-16"
      dir="rtl"
    >
      {/* 1. Bespoke Cozy Arcade Nook Masthead */}
      <PracticeHeroBanner
        currentIdx={currentIdx}
        totalQuestions={questions.length}
        progressPercent={progressPercent}
        hearts={hearts}
        correctCount={correctCount}
        onExit={onExit}
      />

      <GameSparkleDivider />

      {/* 2. Tactile Game Question Stage Card */}
      <div className="practice-stage-card p-5 sm:p-7 space-y-5">
        <span className="practice-tape-mini" aria-hidden="true" />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="text-[11px] font-mono px-2 py-0.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] tabular-nums"
                style={{ color: 'var(--practice-ink)' }}
                dir="ltr"
              >
                {modeBadgeLabel.en}
              </span>
              <span
                className="text-[12px] font-semibold tabular-nums"
                style={{ color: 'var(--practice-mint)' }}
              >
                سوال {toPersianDigits(currentIdx + 1)} از {toPersianDigits(questions.length)} · {modeBadgeLabel.fa}
              </span>
            </div>

            <h2 className="text-[19px] sm:text-[21px] font-bold tracking-[-0.01em] text-[var(--label-heading)] leading-snug">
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
            className="ribo-bevel-btn px-3 h-8 text-[11.5px] shrink-0"
          >
            <span aria-hidden="true">✦</span>
            <span>{aiCoachLoading ? 'در حال نوشتن سرنخ...' : 'راهنمای هوشمند AI'}</span>
          </button>
        </div>

        {aiCoachData && (
          <div
            data-testid="duo-gemini-coach-box"
            className="practice-note p-4 space-y-1.5"
          >
            <span className="practice-pin" aria-hidden="true" />
            <div
              className="text-[12px] font-bold"
              style={{ color: 'var(--practice-ink)' }}
            >
              سرنخ یادگیری برای{' '}
              <span className="font-mono" dir="ltr">
                “{currentQuestion.targetWordEn}”
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--label-primary)] leading-relaxed">
              {aiCoachData.mnemonicFa}
            </p>
            <p className="text-[11.5px] text-[var(--label-secondary)] leading-relaxed">
              {aiCoachData.usageTipFa}
            </p>
            <div
              className="pt-1 text-[13px] font-semibold font-mono"
              style={{ color: 'var(--practice-mint)' }}
              dir="ltr"
            >
              &ldquo;{aiCoachData.miniExampleEn}&rdquo;
            </div>
          </div>
        )}

        {/* QUESTION TYPE 1: MATCH PAIRS */}
        {currentQuestion.type === 'match_pairs' && currentQuestion.matchPairs && (
          <div
            data-testid="duo-question-match-pairs"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1"
          >
            <div className="space-y-2.5" dir="ltr">
              <div
                className="text-[10.5px] font-mono tracking-[0.1em] uppercase text-center"
                style={{ color: 'var(--practice-ink)' }}
              >
                English Cards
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
                    className={`w-full py-3 px-4 text-[14px] font-semibold practice-option-btn flex items-center justify-between gap-2 ${
                      isMatched
                        ? 'is-matched'
                        : isWrong
                          ? 'is-wrong'
                          : isSelected
                            ? 'is-selected'
                            : ''
                    }`}
                  >
                    <span className="font-mono">{pair.wordEn}</span>
                    <span className="opacity-80 shrink-0 inline-flex items-center">
                      {isMatched ? (
                        <span className="text-xs">✓</span>
                      ) : (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5" dir="rtl">
              <div
                className="text-[11px] font-semibold text-center"
                style={{ color: 'var(--practice-mint)' }}
              >
                کارت‌های معنی فارسی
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
                    className={`w-full py-3 px-4 text-[14px] font-semibold practice-option-btn flex items-center justify-between gap-2 ${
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
                    <span className="text-xs opacity-85 shrink-0">
                      {isMatched ? '★' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* QUESTION TYPE 2: MULTIPLE CHOICE */}
        {currentQuestion.type === 'multiple_choice' && (
          <div data-testid="duo-question-multiple-choice" className="space-y-5">
            <div className="practice-prompt-box p-4 sm:p-5 flex items-start gap-4">
              <button
                type="button"
                onClick={() => speakEnglish(currentQuestion.targetWordEn)}
                className="practice-cta-btn w-12 h-12 shrink-0 flex items-center justify-center"
                title="تلفظ صوتی"
                aria-label="پخش تلفظ صوتی"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              </button>

              <div className="flex-1 min-w-0 space-y-1.5" dir="ltr">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-[23px] font-bold tracking-[-0.015em] text-[var(--label-heading)] font-mono">
                    {currentQuestion.targetWordEn}
                  </span>
                  {currentQuestion.targetPhonetic && (
                    <span
                      className="text-[12px] font-mono px-1.5 py-0.5 bg-[var(--bg-surface-secondary)] border border-dotted border-[var(--separator)]"
                      style={{ color: 'var(--practice-ink)' }}
                    >
                      {currentQuestion.targetPhonetic}
                    </span>
                  )}
                </div>
                <p className="text-[14px] text-[var(--label-secondary)] leading-relaxed">
                  &ldquo;{currentQuestion.contextSentenceEn}&rdquo;
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                    className={`p-4 text-right practice-option-btn flex items-center justify-between gap-3 ${
                      showCorrectHighlight
                        ? 'is-matched'
                        : showWrongHighlight
                          ? 'is-wrong'
                          : isSelected
                            ? 'is-selected'
                            : ''
                    }`}
                  >
                    <span className="text-[14px] font-semibold leading-snug">
                      {opt.textFa}
                    </span>
                    <span
                      dir="ltr"
                      className="practice-keycap w-7 h-7 flex items-center justify-center tabular-nums shrink-0"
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
            <div className="practice-prompt-box p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div
                  className="text-[11px] font-semibold"
                  style={{ color: 'var(--practice-ink)' }}
                >
                  معنی جمله / عبارت هدف
                </div>
                <div className="text-[16px] font-bold text-[var(--label-heading)]">
                  «{currentQuestion.promptSubText}»
                </div>
              </div>
              <button
                type="button"
                onClick={() => speakEnglish((currentQuestion.targetTokens || []).join(' '))}
                className="ribo-bevel-btn px-3.5 h-9 text-[12px] shrink-0"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
                <span>شنیدن جمله</span>
              </button>
            </div>

            <div
              dir="ltr"
              className="practice-word-slot min-h-[78px] p-4 flex flex-wrap items-center gap-2.5"
            >
              {pickedBankIndices.length === 0 ? (
                <span
                  className="text-[12.5px] text-[var(--label-tertiary)] w-full text-center"
                  dir="rtl"
                >
                  روی کارت‌های کلمه در پایین کلیک کنید تا جمله اینجا چیده شود...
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
                      className="practice-option-btn is-selected px-3.5 py-2 text-[14px] font-mono"
                    >
                      {token}
                    </button>
                  );
                })
              )}
            </div>

            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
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
                    className={`practice-option-btn px-4 py-2 text-[14px] font-mono font-semibold ${
                      isUsed ? 'opacity-30 cursor-default shadow-none' : ''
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

      {/* 3. Cheerful Bottom Action & Feedback Sheet */}
      <div
        data-testid="duo-bottom-sheet"
        className={`practice-feedback-bar p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition-colors ${
          sheetState === 'correct'
            ? 'is-correct'
            : sheetState === 'wrong'
              ? 'is-wrong'
              : ''
        }`}
      >
        {sheetState === 'idle' ? (
          <>
            <button
              type="button"
              onClick={handleContinueNext}
              className="ribo-bevel-btn px-4 h-10 text-[12.5px]"
            >
              رد کردن این سوال
            </button>

            <button
              type="button"
              data-testid="duo-check-btn"
              disabled={!canClickCheck}
              onClick={handleCheckAnswer}
              className="practice-cta-btn px-7 h-10 text-[13.5px]"
            >
              بررسی پاسخ ★
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-11 h-11 border-2 flex items-center justify-center text-xl font-bold shrink-0"
                style={{
                  backgroundColor:
                    sheetState === 'correct' ? 'var(--practice-mint)' : 'var(--practice-peach)',
                  borderColor: '#1b2824',
                  color: '#1b2824',
                  boxShadow: '2px 2px 0 rgba(0,0,0,0.3)',
                }}
              >
                {sheetState === 'correct' ? '★' : '✕'}
              </div>
              <div className="min-w-0">
                <div className="text-[15.5px] font-bold">
                  {sheetState === 'correct'
                    ? 'آفرین! پاسخ درست است'
                    : 'اشکالی نداره — دوباره مرورش می‌کنیم'}
                </div>
                <div className="text-[13px] opacity-90">{sheetMessageFa}</div>
              </div>
            </div>

            <button
              type="button"
              data-testid="duo-continue-btn"
              onClick={handleContinueNext}
              className="practice-cta-btn px-7 h-10 text-[13.5px]"
            >
              ادامه ←
            </button>
          </>
        )}
      </div>

      {/* 4. Cozy Ink-Sketched Pocket Console Field Note */}
      <PracticeSideSketch />
    </div>
  );
};
