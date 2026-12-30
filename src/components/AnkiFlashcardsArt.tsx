import React, { useState } from 'react';
import bannerLeitnerImg from '../assets/images/anki_banner_leitnerbox_1798586405125.jpg';
import bunnyCardsImg from '../assets/images/doodle_anki_bunny_cards_1798586406271.jpg';
import sketchCardboxImg from '../assets/images/doodle_sketch_cardbox_1798586406945.jpg';
import starJarCelebrateImg from '../assets/images/doodle_anki_star_celebrate_1798586406449.jpg';

const toPersianDigits = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const BUNNY_NOTES_FA = [
  'روی کارت کلیک کن یا کلید Space را بزن تا پشت کارت با ترجمه و تلفظ برگردد!',
  'هر بار که Good یا Easy را بزنی، جغد کوچولو کارت را به تب بعدی (فردا، ۴ روز، ۱۰ روز) می‌برد.',
  'اگر کارت را بلد نبودی، دکمه Again هیچ ایرادی ندارد — چند دقیقه بعد دوباره می‌آید!',
  'می‌توانی با دکمه‌های ۱ تا ۴ کیبورد هم سریع و راحت مثل AnkiDroid مرور کنی.',
];

interface AnkiHeroBannerProps {
  newCount: number;
  learningCount: number;
  reviewDueCount: number;
  todayReviewedCount: number;
  remainingQueueCount: number;
}

/** Delicate inline SVG divider with twinkling stars & miniature index-card mark */
export const ConstellationCardDivider: React.FC = () => (
  <div className="flex items-center gap-3 py-1 select-none" aria-hidden="true">
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
    <span className="px-2 py-0.5 bg-[var(--bg-surface-primary)] border border-dotted border-[var(--separator)] inline-flex items-center">
      <svg
        width="102"
        height="20"
        viewBox="0 0 102 20"
        fill="none"
        className="shrink-0"
        style={{ color: 'var(--anki-ink)' }}
      >
        <path d="M2 10H24M78 10H100" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
        {/* Tiny four-point constellation stars */}
        <path d="M29 5L29.6 7L31.6 7.6L29.6 8.2L29 10.2L28.4 8.2L26.4 7.6L28.4 7L29 5Z" fill="currentColor" />
        <circle cx="34" cy="14" r="1.1" fill="currentColor" />
        {/* Mini ruled index card with folder tab */}
        <path
          d="M40 6H48L50 4H62V16H40V6Z"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <line x1="43" y1="9.5" x2="59" y2="9.5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.85" />
        <line x1="43" y1="12.5" x2="55" y2="12.5" stroke="currentColor" strokeWidth="0.9" strokeOpacity="0.65" />
        {/* Right constellation dots */}
        <circle cx="67" cy="6" r="1.1" fill="currentColor" />
        <path d="M73 9.5L73.6 11.4L75.5 12L73.6 12.6L73 14.5L72.4 12.6L70.5 12L72.4 11.4L73 9.5Z" fill="currentColor" />
      </svg>
    </span>
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
  </div>
);

/** Tiny corner sparkle & tab doodle for card headers */
export const TinyStarCornerDoodle: React.FC = () => (
  <svg
    width="26"
    height="18"
    viewBox="0 0 26 18"
    fill="none"
    aria-hidden="true"
    className="shrink-0 opacity-85"
    style={{ color: 'var(--anki-ink)' }}
  >
    <path d="M8 2L9.1 5.6L12.7 6.7L9.1 7.8L8 11.4L6.9 7.8L3.3 6.7L6.9 5.6L8 2Z" fill="currentColor" />
    <path d="M19 8L19.7 10.3L22 11L19.7 11.7L19 14L18.3 11.7L16 11L18.3 10.3L19 8Z" fill="currentColor" opacity="0.8" />
    <circle cx="17" cy="4" r="1" fill="currentColor" opacity="0.7" />
    <circle cx="4" cy="14" r="0.9" fill="currentColor" opacity="0.6" />
  </svg>
);

/** Bespoke masthead for the Anki Flashcards Starlight Apothecary room */
export const AnkiHeroBanner: React.FC<AnkiHeroBannerProps> = ({
  newCount,
  learningCount,
  reviewDueCount,
  todayReviewedCount,
  remainingQueueCount,
}) => {
  const [noteIdx, setNoteIdx] = useState(0);
  const [bannerErr, setBannerErr] = useState(false);
  const [bunnyErr, setBunnyErr] = useState(false);

  const totalSession = Math.max(1, todayReviewedCount + remainingQueueCount);
  const progressPct =
    todayReviewedCount === 0 && remainingQueueCount > 0
      ? 6
      : Math.max(8, Math.min(100, Math.round((todayReviewedCount / totalSession) * 100)));

  return (
    <section
      className="anki-hero-frame ribo-rope p-3.5 sm:p-4 relative"
      aria-label="میز جعبه لایتنر و فلش‌کارت‌های آنکی"
    >
      {/* Cute pastel checkered masking-tape corners */}
      <span className="anki-tape anki-tape-left" aria-hidden="true" />
      <span className="anki-tape anki-tape-right" aria-hidden="true" />

      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-3.5 items-stretch py-0.5">
        {/* LEFT: Panoramic Wooden Leitner Box & Sleepy Owl Artwork */}
        <div className="anki-banner relative overflow-hidden min-h-[196px] flex items-end">
          {!bannerErr ? (
            <img
              src={bannerLeitnerImg}
              alt="جعبه چوبی قدیمی لایتنر پر از کارت‌های کاغذی با تب‌های پاستلی، شمع روشن، شاخه اسطوخودوس و جغد خواب‌آلود بامزه"
              referrerPolicy="no-referrer"
              onError={() => setBannerErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-[center_42%]"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#17282b] via-[#223438] to-[#2e2631]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#101c1f]/90 via-transparent to-transparent" />
          <div className="relative z-10 w-full px-3.5 py-2 flex items-end justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#e6d6e6]">
                starlight leitner box · sm-2 desk
              </div>
              <div className="text-[12px] font-semibold text-[#f8f4f0]" dir="rtl">
                جعبهٔ چوبی مرور فاصله‌دار و کارت‌های کاغذی امشب
              </div>
            </div>
            <span
              className="text-[10.5px] font-mono px-2 py-0.5 bg-[#162527]/92 border border-[#d8c2d8]/70 text-[#f3e6f3] tabular-nums shrink-0"
              dir="ltr"
            >
              {String(remainingQueueCount).padStart(2, '0')} TO GO
            </span>
          </div>
        </div>

        {/* RIGHT: Giant Italic Masthead + Cute Bunny Librarian + Margin Note + 3-Counter Strip + Progress */}
        <div className="flex flex-col justify-between gap-2.5 py-0.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="ribo-big-italic text-[34px] sm:text-[42px] leading-none">
                  ANKI BOX
                </h1>
                <TinyStarCornerDoodle />
              </div>
              <p className="text-[11.5px] text-[var(--label-secondary)] leading-relaxed" dir="rtl">
                هر کارت مثل یک برگهٔ یادداشت دنج با خط‌کشی لطیف اینجاست؛ مطابق الگوریتم AnkiDroid مرور شده و تا موعد بعدی در جعبه استراحت می‌کند.
              </p>
            </div>

            {/* Interactive Cute Bunny Librarian Sticker */}
            <button
              type="button"
              onClick={() => setNoteIdx((i) => (i + 1) % BUNNY_NOTES_FA.length)}
              className="anki-sticker shrink-0 w-[84px] h-[84px] p-1 group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-blue)]"
              title="کلیک کن تا خرگوشک کتابدار یه نکتهٔ دیگه بگه"
              aria-label="دریافت نکته کوتاه از خرگوشک کتابدار"
            >
              {!bunnyErr ? (
                <img
                  src={bunnyCardsImg}
                  alt="خرگوشک پیکسلی بامزه با عینک گرد برنجی و شال سبز که دسته فلش‌کارت روبانی را بغل کرده"
                  referrerPolicy="no-referrer"
                  onError={() => setBunnyErr(true)}
                  className="w-full h-full object-cover scale-[1.2] transition-transform duration-150 group-hover:scale-[1.28] group-hover:-rotate-3"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <div className="w-full h-full bg-[#182a2a] flex items-center justify-center text-2xl">
                  🐰
                </div>
              )}
            </button>
          </div>

          {/* Pinned Handwritten-Style Bunny Tip Note */}
          <button
            type="button"
            onClick={() => setNoteIdx((i) => (i + 1) % BUNNY_NOTES_FA.length)}
            className="anki-margin-note w-full text-right px-3 py-1.5 text-[11px] leading-relaxed cursor-pointer transition-colors"
            dir="rtl"
          >
            <span className="anki-pin" aria-hidden="true" />
            <span className="font-bold ml-1.5" style={{ color: 'var(--anki-ink)' }}>
              یادداشت خرگوشک:
            </span>
            <span className="text-[var(--label-primary)]">{BUNNY_NOTES_FA[noteIdx]}</span>
          </button>

          {/* Authentic AnkiDroid 3-Counter Strip (New / Learn / Due) */}
          <div
            data-testid="ankidroid-deck-counters"
            className="grid grid-cols-3 divide-x divide-dotted divide-[var(--separator-strong)] border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)]"
            dir="rtl"
          >
            <div className="px-2 py-1 text-center">
              <span className="block text-[10px] font-semibold text-[var(--label-secondary)]">
                جدید <span className="font-mono text-[9.5px] opacity-80">(New)</span>
              </span>
              <strong
                data-testid="anki-new-count"
                className="text-[var(--accent-blue)] font-mono text-[15px] font-black tabular-nums"
              >
                {newCount}
              </strong>
            </div>
            <div className="px-2 py-1 text-center">
              <span className="block text-[10px] font-semibold text-[var(--label-secondary)]">
                یادگیری <span className="font-mono text-[9.5px] opacity-80">(Learn)</span>
              </span>
              <strong
                data-testid="anki-learning-count"
                className="text-[var(--status-red-text)] font-mono text-[15px] font-black tabular-nums"
              >
                {learningCount}
              </strong>
            </div>
            <div className="px-2 py-1 text-center">
              <span className="block text-[10px] font-semibold text-[var(--label-secondary)]">
                مرور امروز <span className="font-mono text-[9.5px] opacity-80">(Due)</span>
              </span>
              <strong
                data-testid="phrasepump-urgent-count"
                className="text-[var(--status-green-text)] font-mono text-[15px] font-black tabular-nums"
              >
                {reviewDueCount}
              </strong>
            </div>
          </div>

          {/* Handmade Striped Tea-Time Progress Meter */}
          <div className="space-y-1">
            <div
              className="flex items-center justify-between text-[11px] text-[var(--label-secondary)] tabular-nums"
              dir="rtl"
            >
              <span>پیشرفت نوبت مرور امروز در جعبه لایتنر:</span>
              <span className="font-semibold text-[var(--status-green-text)]">
                {toPersianDigits(todayReviewedCount)} انجام شده · {toPersianDigits(remainingQueueCount)} باقی‌مانده
              </span>
            </div>
            <div className="anki-progress-track">
              <div
                className="anki-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/** Fine ink sketch of open wooden index-card box with chamomile for the right Deck Almanac */
export const AnkiSidebarAlmanacArt: React.FC = () => {
  const [err, setErr] = useState(false);

  return (
    <div className="flex items-center gap-3 p-2.5 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)]">
      {!err && (
        <div className="anki-sticker w-[78px] h-[78px] p-0.5 shrink-0 rotate-[-2deg] hover:rotate-0 transition-transform duration-150">
          <img
            src={sketchCardboxImg}
            alt="طرح مرکبی جعبه چوبی فلش‌کارت با شاخه بابونه و ستاره‌های ریز"
            referrerPolicy="no-referrer"
            onError={() => setErr(true)}
            className="w-full h-full object-cover scale-[1.16]"
            style={{ imageRendering: 'auto' }}
          />
        </div>
      )}
      <div className="min-w-0 space-y-1" dir="rtl">
        <div
          className="text-[10px] font-mono tracking-wider uppercase"
          style={{ color: 'var(--anki-ink)' }}
          dir="ltr"
        >
          index-box almanac
        </div>
        <p className="text-[11px] text-[var(--label-secondary)] leading-relaxed">
          هر بار روی Good یا Easy بزنی، فاصلهٔ مرور در ضریب آسانی (Ease Factor) ضرب می‌شود.
        </p>
      </div>
    </div>
  );
};

/** Glowing mason jar of golden fireflies & pastel origami stars rewarding daily reviews */
export const AnkiStarJarPlaque: React.FC<{
  todayReviewedCount: number;
  matureCount: number;
}> = ({ todayReviewedCount, matureCount }) => {
  const [err, setErr] = useState(false);

  return (
    <div className="flex items-center gap-3 p-2.5 border border-dashed border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] relative">
      <span className="anki-tape-mini" aria-hidden="true" />
      {!err && (
        <div className="anki-sticker w-[76px] h-[76px] p-0.5 shrink-0 rotate-[1.5deg] hover:rotate-0 transition-transform duration-150">
          <img
            src={starJarCelebrateImg}
            alt="شیشه کرم‌شب‌تاب و ستاره‌های کاغذی پاستلی با روبان سبز کنار فنجان چای و اسطوخودوس"
            referrerPolicy="no-referrer"
            onError={() => setErr(true)}
            className="w-full h-full object-cover scale-[1.14]"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      )}
      <div className="min-w-0 space-y-1" dir="rtl">
        <div className="text-[11.5px] font-bold text-[var(--label-heading)]">
          شیشهٔ ستاره‌های امروز
        </div>
        <p className="text-[11px] text-[var(--label-secondary)] leading-relaxed tabular-nums">
          تا الان <strong className="text-[var(--status-green-text)]">{toPersianDigits(todayReviewedCount)}</strong> ستاره مرور جمع کردی و{' '}
          <strong className="text-[var(--accent-blue)]">{toPersianDigits(matureCount)}</strong> کارت کاملاً تثبیت شده‌اند!
        </p>
      </div>
    </div>
  );
};

/** Celebration artwork shown when today's Anki deck is finished */
export const AnkiFinishedMascot: React.FC = () => {
  const [err, setErr] = useState(false);

  if (err) {
    return (
      <div className="w-16 h-16 mx-auto bg-[var(--status-green-tint)] border border-dotted border-[var(--status-green)] flex items-center justify-center text-3xl">
        ✨
      </div>
    );
  }

  return (
    <div className="anki-sticker w-[132px] h-[132px] p-1 mx-auto rotate-[-1.5deg] relative">
      <span className="anki-tape-mini" aria-hidden="true" />
      <img
        src={starJarCelebrateImg}
        alt="شیشه کرم‌شب‌تاب و ستاره‌های پاستلی برای جشن پایان مرور امروز"
        referrerPolicy="no-referrer"
        onError={() => setErr(true)}
        className="w-full h-full object-cover scale-[1.12]"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};
