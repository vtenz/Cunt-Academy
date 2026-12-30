import React, { useState } from 'react';
import bannerNotebookImg from '../assets/images/wordlog_banner_notebook_1798585334892.jpg';
import bookwormMascotImg from '../assets/images/doodle_bookworm_mascot_1798585337306.jpg';
import waxSealStampImg from '../assets/images/doodle_wax_seal_stamp_1798585337652.jpg';
import inkPenFlowerImg from '../assets/images/doodle_ink_pen_flower_1798585337533.jpg';

const toPersianDigits = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const BOOKWORM_TIPS_FA = [
  'هر کلمه رو با جملهٔ واقعی خودش مرور کن تا توی حافظه بمونه.',
  'روزی پنج تا کارت جدید با کیفیت، خیلی بهتر از پنجاه تا کارت عجله‌ایه.',
  'روی [+] هر ردیف بزن تا یادداشت و دیالوگ ویدیوش آروم باز شه.',
  'کلماتی که کاملاً بلدی رو بگذار روی Known تا دفترچه‌ت خلوت‌تر و قشنگ‌تر شه.',
];

interface WordLogHeaderArtProps {
  totalWords: number;
  knownCount: number;
  learningCount: number;
  dueTodayCount: number;
  sentencesCount: number;
}

/** Tiny handcrafted pressed-fern inline SVG divider (no external assets) */
export const PressedLeafDivider: React.FC = () => (
  <div className="flex items-center gap-3 py-1 select-none" aria-hidden="true">
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
    <svg
      width="56"
      height="16"
      viewBox="0 0 56 16"
      fill="none"
      className="text-[var(--accent-blue)] shrink-0 opacity-85"
    >
      <path
        d="M4 8H21M35 8H52"
        stroke="currentColor"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <path
        d="M28 2.5C25.5 5 24 7 24 8.5C24 10.5 25.8 12.5 28 13.5C30.2 12.5 32 10.5 32 8.5C32 7 30.5 5 28 2.5Z"
        fill="var(--accent-tint)"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path d="M28 4.5V12.5" stroke="currentColor" strokeWidth="1" />
      <circle cx="20" cy="8" r="1.4" fill="var(--status-orange-text)" />
      <circle cx="36" cy="8" r="1.4" fill="var(--status-orange-text)" />
    </svg>
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
  </div>
);

/** Tiny pixel-feel corner sparkle SVG for journal accents */
export const TinyBookmarkRibbon: React.FC<{ active?: boolean }> = ({ active }) => (
  <svg
    width="12"
    height="16"
    viewBox="0 0 12 16"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 ${active ? 'text-[var(--status-green-text)]' : 'text-[var(--label-tertiary)]'}`}
  >
    <path
      d="M2 1H10V15L6 11.5L2 15V1Z"
      fill={active ? 'currentColor' : 'transparent'}
      fillOpacity={active ? 0.35 : 0}
      stroke="currentColor"
      strokeWidth="1.2"
    />
  </svg>
);

export const WordLogHeaderArt: React.FC<WordLogHeaderArtProps> = ({
  totalWords,
  knownCount,
  learningCount,
  dueTodayCount,
  sentencesCount,
}) => {
  const [tipIndex, setTipIndex] = useState(0);
  const [bannerError, setBannerError] = useState(false);
  const [mascotError, setMascotError] = useState(false);

  const safeTotal = Math.max(1, totalWords);
  const knownPct = Math.round((knownCount / safeTotal) * 100);
  const learningPct = Math.round((learningCount / safeTotal) * 100);

  return (
    <section
      className="wordlog-hero-frame ribo-rope p-3.5 sm:p-4 relative"
      aria-label="معرفی دفترچه لغات"
    >
      {/* Cute diagonal paper washi tape strips on top corners */}
      <span className="wordlog-washi wordlog-washi-left" aria-hidden="true" />
      <span className="wordlog-washi wordlog-washi-right" aria-hidden="true" />

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 items-stretch">
        {/* LEFT: Panoramic Pixel-Dithered Open Field Notebook Illustration */}
        <div className="wordlog-banner relative overflow-hidden min-h-[195px] flex items-end">
          {!bannerError ? (
            <img
              src={bannerNotebookImg}
              alt="تصویر پیکسلی دفترچه لغات باز روی میز چوبی خزه‌دار همراه با سرخس خشک و پروانه شب‌پره"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#1d3030] via-[#244038] to-[#152522]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0f1d1c]/85 via-transparent to-transparent" />
          <div className="relative z-10 w-full px-3.5 py-2.5 flex items-end justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#c9e3d2]">
                pressed herbarium · field journal
              </div>
              <div className="text-[12px] font-semibold text-[#f3f5ec]" dir="rtl">
                دفترچهٔ شخصی کلمات و یادداشت‌های میدانی
              </div>
            </div>
            <span
              className="text-[10.5px] font-mono px-2 py-0.5 bg-[#132522]/90 border border-[#b2d7c1]/60 text-[#d9efe1] tabular-nums shrink-0"
              dir="ltr"
            >
              NO. {String(totalWords).padStart(3, '0')}
            </span>
          </div>
        </div>

        {/* RIGHT: Giant Italic Masthead + Cute Bookworm Librarian + Real Mastery Ink Meter */}
        <div className="flex flex-col justify-between gap-3 py-0.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <h1 className="ribo-big-italic text-[36px] sm:text-[46px] leading-none">
                WORD LOG
              </h1>
              <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed" dir="rtl">
                هر واژه مثل یک نمونهٔ گیاهی خشک‌شده اینجا نگهداری می‌شود؛ با جمله، تلفظ و یادداشت دست‌نویس خودش.
              </p>
            </div>

            {/* Interactive Cute Bookworm Mascot Sticker */}
            <button
              type="button"
              onClick={() => setTipIndex((i) => (i + 1) % BOOKWORM_TIPS_FA.length)}
              className="wordlog-sticker shrink-0 w-[86px] h-[86px] p-1 group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-blue)]"
              title="کلیک کن تا کرم کتاب‌خون یه نکتهٔ کوچولوی دیگه بگه"
              aria-label="دریافت نکته کوتاه از کتابدار کوچک دفترچه"
            >
              {!mascotError ? (
                <img
                  src={bookwormMascotImg}
                  alt="تصویر پیکسلی کرم کتاب‌خون عینکی با جوانه سبز روی سرش پشت دفترچه باز"
                  referrerPolicy="no-referrer"
                  onError={() => setMascotError(true)}
                  className="w-full h-full object-cover scale-[1.32] transition-transform duration-150 group-hover:scale-[1.4] group-hover:-rotate-3"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <div className="w-full h-full bg-[#142626] flex items-center justify-center text-2xl">
                  📖
                </div>
              )}
            </button>
          </div>

          {/* Cute clickable Bookworm Margin Note */}
          <button
            type="button"
            onClick={() => setTipIndex((i) => (i + 1) % BOOKWORM_TIPS_FA.length)}
            className="wordlog-margin-note w-full text-right px-3 py-2 text-[11.5px] leading-relaxed cursor-pointer transition-colors hover:border-[var(--accent-blue)]"
            dir="rtl"
          >
            <span className="font-bold text-[var(--status-green-text)] ml-1.5">
              یادداشت کتابدار:
            </span>
            <span className="text-[var(--label-primary)]">
              {BOOKWORM_TIPS_FA[tipIndex]}
            </span>
          </button>

          {/* Compact Real Stats + Handmade Ink Progress Meter */}
          <div className="space-y-2 pt-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums" dir="rtl">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[var(--label-secondary)]">
                <span>
                  <strong className="text-[var(--label-heading)]">{toPersianDigits(totalWords)}</strong> واژه
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--status-green-text)]">{toPersianDigits(knownCount)}</strong> مسلط
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--status-orange-text)]">{toPersianDigits(dueTodayCount)}</strong> آماده مرور
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[var(--accent-blue)]">{toPersianDigits(sentencesCount)}</strong> جمله
                </span>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--status-green-text)]" dir="ltr">
                {knownPct}% mastered
              </span>
            </div>

            <div className="wordlog-ink-meter" aria-label={`درصد تسلط: ${knownPct} درصد`}>
              <div
                className="wordlog-ink-fill-known"
                style={{ width: `${knownPct}%` }}
                title={`تثبیت‌شده: ${knownCount}`}
              />
              <div
                className="wordlog-ink-fill-learning"
                style={{ width: `${Math.min(100 - knownPct, learningPct)}%` }}
                title={`در حال یادگیری: ${learningCount}`}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export const WordLogQuickAddIcon: React.FC = () => (
  <div className="w-8 h-8 overflow-hidden rounded-[2px] border border-[var(--separator-strong)] bg-[#142626] shrink-0">
    <img
      src={inkPenFlowerImg}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover scale-[1.55]"
      style={{ imageRendering: 'pixelated' }}
    />
  </div>
);

export const WordLogEmptyMascot: React.FC<{ onReset: () => void }> = ({ onReset }) => (
  <div className="ribo-double-dotted py-8 px-4 flex flex-col items-center gap-3 text-center">
    <div className="wordlog-sticker w-24 h-24 p-1">
      <img
        src={bookwormMascotImg}
        alt="کرم کتاب‌خون کوچک"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover scale-[1.3]"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
    <p className="text-[12.5px] font-semibold text-[var(--label-heading)]" dir="rtl">
      این برگ از دفترچه خالی است — چیزی با این فیلتر پیدا نشد.
    </p>
    <button
      type="button"
      onClick={onReset}
      className="ribo-bevel-btn px-3.5 py-1.5 text-[11.5px]"
    >
      نمایش همهٔ واژه‌ها
    </button>
  </div>
);

export const WordLogSidebarStickers: React.FC<{
  knownCount: number;
  totalWords: number;
}> = ({ knownCount, totalWords }) => {
  const [stampError, setStampError] = useState(false);
  const [inkError, setInkError] = useState(false);

  return (
    <div className="space-y-3">
      {/* Collected Moth Postage Stamp Plaque */}
      <div className="ribo-double-dotted p-3 text-center space-y-2 relative">
        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--label-tertiary)] border-b border-dotted border-[var(--separator)] pb-1">
          <span>specimen stamp</span>
          <span>series i</span>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-0.5">
          {!stampError && (
            <div className="wordlog-sticker w-[92px] h-[92px] p-1 rotate-[-2deg] hover:rotate-0 transition-transform duration-150">
              <img
                src={waxSealStampImg}
                alt="تمبر پستی قدیمی با نقاشی شب‌پره و اسطوخودوس"
                referrerPolicy="no-referrer"
                onError={() => setStampError(true)}
                className="w-full h-full object-cover scale-[1.12]"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
          )}
          {!inkError && (
            <div className="wordlog-sticker w-[76px] h-[76px] p-1 rotate-[3deg] hover:rotate-0 transition-transform duration-150">
              <img
                src={inkPenFlowerImg}
                alt="جوهر‌دان شیشه‌ای با قلم چوبی و برگ سرخس و دو کرم شب‌تاب"
                referrerPolicy="no-referrer"
                onError={() => setInkError(true)}
                className="w-full h-full object-cover scale-[1.48]"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>
          )}
        </div>
        <p className="text-[11px] text-[var(--label-secondary)] leading-snug tabular-nums" dir="rtl">
          <strong className="text-[var(--label-heading)]">{toPersianDigits(knownCount)}</strong> از{' '}
          <strong className="text-[var(--label-heading)]">{toPersianDigits(totalWords)}</strong> واژه در این آرشیو تثبیت شده.
        </p>
      </div>
    </div>
  );
};
