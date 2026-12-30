import React, { useState } from 'react';
import bannerVhsImg from '../assets/images/videoshelf_banner_vhs_1798585869953.jpg';
import cinemaCatImg from '../assets/images/doodle_cinema_cat_1798585870507.jpg';
import sketchProjectorImg from '../assets/images/doodle_sketch_projector_1798585870879.jpg';
import sketchTicketMothImg from '../assets/images/doodle_sketch_ticket_moth_1798585870445.jpg';

const toPersianDigits = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const PROJECTIONIST_NOTES_FA = [
  'روی تایم‌کد هر کلمه بزن تا مستقیم بپری به همون لحظهٔ ویدیو!',
  'هر نوار ویدیو، دفترچهٔ کوچیکِ خودش رو داره — کلمات رو با دیالوگ اصلیش بخون.',
  'گوشه‌گوشهٔ این قفسه پر از لحظه‌هاییه که موقع تماشا ذخیره کردی.',
  'روی «more info» هر کارت بزن تا خلاصهٔ وضعیت لغات اون ویدیو باز شه.',
];

interface VideoShelfHeroArtProps {
  videoCount: number;
  totalCards: number;
  knownCount: number;
  learningCount: number;
  onOpenExtensionPage?: () => void;
  onStartDuoPractice: () => void;
}

/** Vintage 35mm film perforation strip rendered purely with CSS */
export const FilmSprocketStrip: React.FC = () => (
  <div className="cinema-sprockets" aria-hidden="true" />
);

/** Hand-drawn SVG film-reel, crescent moon & twinkling star divider */
export const FilmReelDivider: React.FC = () => (
  <div className="flex items-center gap-3 py-1 select-none" aria-hidden="true">
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
    <span className="px-2 py-0.5 bg-[var(--bg-surface-primary)] border border-dotted border-[var(--separator)] inline-flex items-center">
      <svg
        width="92"
        height="20"
        viewBox="0 0 96 20"
        fill="none"
        className="shrink-0"
        style={{ color: 'var(--cinema-ink)' }}
      >
        <path d="M2 10H26M70 10H94" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
        {/* Mini hand-sketched film frame */}
        <rect x="33" y="4" width="30" height="12" rx="1" stroke="currentColor" strokeWidth="1.2" />
        <line x1="39" y1="4" x2="39" y2="16" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 1.5" />
        <line x1="57" y1="4" x2="57" y2="16" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 1.5" />
        {/* Tiny crescent moon inside center frame */}
        <path
          d="M49.5 6.8C47.7 7.1 46.5 8.5 46.5 10.2C46.5 12 47.9 13.4 49.7 13.4C50.4 13.4 51 13.2 51.5 12.8C50.8 12.9 50.1 12.7 49.6 12.2C48.5 11.2 48.5 9.3 49.6 8.2C49.9 7.8 50.3 7.5 50.7 7.3C50.3 7 49.9 6.8 49.5 6.8Z"
          fill="currentColor"
        />
        {/* Tiny sketched sparkle stars */}
        <path d="M28 5L28.6 6.8L30.4 7.4L28.6 8L28 9.8L27.4 8L25.6 7.4L27.4 6.8L28 5Z" fill="currentColor" />
        <circle cx="67" cy="13" r="1.2" fill="currentColor" />
        <circle cx="64" cy="6" r="1" fill="currentColor" />
      </svg>
    </span>
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
  </div>
);

/** Cute hand-drawn curved arrow + handwritten margin note beside shelf heading */
export const SketchArrowNote: React.FC = () => (
  <div
    className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-[var(--bg-surface-primary)] border border-dotted border-[var(--separator-strong)] text-[11px] select-none"
    style={{ color: 'var(--cinema-ink)' }}
    dir="rtl"
  >
    <svg width="26" height="14" viewBox="0 0 30 16" fill="none" aria-hidden="true" className="shrink-0">
      <path
        d="M27 3C20 2 11 4 5 11"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeDasharray="2 2"
      />
      <path
        d="M4 7.5L4.8 11.6L9 11"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <span className="font-mono text-[10.5px] italic tracking-wide">
      روی هر نوار بزن تا لغاتش بیاد پایین
    </span>
  </div>
);

/** Subtle star & reel corner doodle inside each video group section */
export const TinyCinemaCornerDoodle: React.FC = () => (
  <svg
    width="26"
    height="18"
    viewBox="0 0 26 18"
    fill="none"
    aria-hidden="true"
    className="shrink-0 opacity-80"
    style={{ color: 'var(--cinema-ink)' }}
  >
    <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="9" cy="9" r="1.4" fill="currentColor" />
    <circle cx="9" cy="5.5" r="0.9" fill="currentColor" />
    <circle cx="9" cy="12.5" r="0.9" fill="currentColor" />
    <circle cx="5.5" cy="9" r="0.9" fill="currentColor" />
    <circle cx="12.5" cy="9" r="0.9" fill="currentColor" />
    <path d="M21 2L21.7 4.2L23.9 4.9L21.7 5.6L21 7.8L20.3 5.6L18.1 4.9L20.3 4.2L21 2Z" fill="currentColor" />
    <circle cx="22.5" cy="13" r="1" fill="currentColor" />
  </svg>
);

export const VideoShelfHeroArt: React.FC<VideoShelfHeroArtProps> = ({
  videoCount,
  totalCards,
  knownCount,
  learningCount,
  onOpenExtensionPage,
  onStartDuoPractice,
}) => {
  const [noteIdx, setNoteIdx] = useState(0);
  const [bannerErr, setBannerErr] = useState(false);
  const [catErr, setCatErr] = useState(false);

  return (
    <section
      className="cinema-hero-frame ribo-rope p-3.5 sm:p-4 relative"
      aria-label="معرفی قفسه ویدیوها"
    >
      {/* Cute warm amber masking-tape strips on corners */}
      <span className="cinema-tape cinema-tape-left" aria-hidden="true" />
      <span className="cinema-tape cinema-tape-right" aria-hidden="true" />

      <FilmSprocketStrip />

      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-4 items-stretch py-3">
        {/* LEFT: Cozy Attic VHS Shelf + Sleeping Cat Panoramic Illustration */}
        <div className="cinema-banner relative overflow-hidden min-h-[210px] flex items-end">
          {!bannerErr ? (
            <img
              src={bannerVhsImg}
              alt="تصویر پیکسلی قفسه چوبی نوارهای VHS زیر شیروانی با مانیتور قدیمی پرستاره، ریسه نور و گربه خوابیده"
              referrerPolicy="no-referrer"
              onError={() => setBannerErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#132629] via-[#1c3535] to-[#28221e]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c181a]/88 via-transparent to-transparent" />
          <div className="relative z-10 w-full px-3.5 py-2.5 flex items-end justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#e6d5af]">
                midnight tape library · reel archive
              </div>
              <div className="text-[12px] font-semibold text-[#f7f3e8]" dir="rtl">
                قفسهٔ نوارهای شبانه و لغات جمع‌آوری‌شده از ویدیوها
              </div>
            </div>
            <span
              className="text-[10.5px] font-mono px-2 py-0.5 bg-[#122224]/92 border border-[#e0c794]/70 text-[#f3e6c8] tabular-nums shrink-0"
              dir="ltr"
            >
              {String(videoCount).padStart(2, '0')} REELS
            </span>
          </div>
        </div>

        {/* RIGHT: Giant Italic Masthead + Cute Headphone Cat Mascot + Sticky Note + Actions */}
        <div className="flex flex-col justify-between gap-3 py-0.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <h1 className="ribo-big-italic text-[36px] sm:text-[46px] leading-none">
                VIDEO SHELF
              </h1>
              <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed" dir="rtl">
                هر ویدیو مثل یک نوارِ خاطره‌انگیز اینجاست؛ با تمام کلمات، جمله‌ها و پرش مستقیم به ثانیهٔ دقیقش.
              </p>
            </div>

            {/* Interactive Cute Headphone Cat Mascot Sticker */}
            <button
              type="button"
              onClick={() => setNoteIdx((i) => (i + 1) % PROJECTIONIST_NOTES_FA.length)}
              className="cinema-sticker shrink-0 w-[90px] h-[90px] p-1 group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-blue)]"
              title="کلیک کن تا گربه آپاراتچی یه نکتهٔ دیگه بگه"
              aria-label="دریافت نکته کوتاه از گربه آپاراتچی"
            >
              {!catErr ? (
                <img
                  src={cinemaCatImg}
                  alt="گربه پیکسلی بامزه با هدفون برنجی روی نوار VHS و حلقه فیلم"
                  referrerPolicy="no-referrer"
                  onError={() => setCatErr(true)}
                  className="w-full h-full object-cover scale-[1.2] transition-transform duration-150 group-hover:scale-[1.28] group-hover:rotate-3"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <div className="w-full h-full bg-[#142626] flex items-center justify-center text-2xl">
                  📼
                </div>
              )}
            </button>
          </div>

          {/* Cute pinned handwritten-feel projectionist sticky note */}
          <button
            type="button"
            onClick={() => setNoteIdx((i) => (i + 1) % PROJECTIONIST_NOTES_FA.length)}
            className="cinema-sketch-note w-full text-right px-3 py-2 text-[11.5px] leading-relaxed cursor-pointer transition-colors"
            dir="rtl"
          >
            <span className="cinema-pin" aria-hidden="true" />
            <span className="font-bold ml-1.5" style={{ color: 'var(--cinema-ink)' }}>
              یادداشت آپاراتچی:
            </span>
            <span className="text-[var(--label-primary)]">
              {PROJECTIONIST_NOTES_FA[noteIdx]}
            </span>
          </button>

          {/* Compact stats + primary actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5" dir="rtl">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--label-secondary)] tabular-nums">
              <span>
                <strong className="text-[var(--label-heading)]">{toPersianDigits(videoCount)}</strong> نوار
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[var(--label-heading)]">{toPersianDigits(totalCards)}</strong> لغت
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[var(--status-green-text)]">{toPersianDigits(knownCount)}</strong> مسلط
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-[var(--status-orange-text)]">{toPersianDigits(learningCount)}</strong> در مرور
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenExtensionPage && (
                <button
                  type="button"
                  data-testid="video-vocab-open-extension-btn"
                  onClick={onOpenExtensionPage}
                  className="ribo-bevel-btn px-3 h-8 text-[11.5px] whitespace-nowrap"
                >
                  اکستنشن یوتیوب
                </button>
              )}
              <button
                type="button"
                onClick={onStartDuoPractice}
                className="hig-btn-primary px-3.5 h-8 text-[11.5px] whitespace-nowrap"
              >
                شروع تمرین
              </button>
            </div>
          </div>
        </div>
      </div>

      <FilmSprocketStrip />
    </section>
  );
};

/** Hand-drawn ink sketchbook strip between the shelf cards and the word binders */
export const CinemaCornerSketches: React.FC<{
  videoCount: number;
  totalCards: number;
  phrasesCount: number;
}> = ({ videoCount, totalCards, phrasesCount }) => {
  const [projErr, setProjErr] = useState(false);
  const [ticketErr, setTicketErr] = useState(false);

  return (
    <div className="ribo-double-dotted p-4 relative overflow-hidden">
      <div className="flex flex-col md:flex-row items-center gap-4">
        {/* Left: Crisp Ink-Sketched 8mm Projector with Moth & Stars */}
        {!projErr && (
          <div className="cinema-sticker w-[108px] h-[108px] p-1 shrink-0 rotate-[-2deg] hover:rotate-0 transition-transform duration-150">
            <img
              src={sketchProjectorImg}
              alt="طرح مرکبی پروژکتور قدیمی ۸ میلی‌متری با ستاره‌های ریز و شب‌پره"
              referrerPolicy="no-referrer"
              onError={() => setProjErr(true)}
              className="w-full h-full object-cover scale-[1.16]"
              style={{ imageRendering: 'auto' }}
            />
          </div>
        )}

        {/* Middle: Balanced Sketchbook Screening Note */}
        <div
          className="flex-1 min-w-0 space-y-1.5 text-center md:text-right md:px-5 md:border-x md:border-dotted md:border-[var(--separator-strong)]"
          dir="rtl"
        >
          <div
            className="text-[10.5px] font-mono tracking-wider uppercase"
            style={{ color: 'var(--cinema-ink)' }}
            dir="ltr"
          >
            sketchbook margin · night screening
          </div>
          <p className="text-[13px] font-semibold text-[var(--label-heading)]">
            پیشنهاد دنج برای مرور ویدیوها
          </p>
          <p className="text-[11.5px] text-[var(--label-secondary)] leading-relaxed">
            از بین <strong className="text-[var(--label-heading)]">{toPersianDigits(videoCount)}</strong> ویدیو،{' '}
            <strong className="text-[var(--label-heading)]">{toPersianDigits(totalCards)}</strong> نمونه و{' '}
            <strong className="text-[var(--accent-blue)]">{toPersianDigits(phrasesCount)}</strong> عبارت واقعی جمع‌آوری کرده‌ای. روی تایم‌کد بزن و دوباره با صدای خودِ ویدیو گوش بده!
          </p>
        </div>

        {/* Right: Scalloped Vintage Ticket Stub + Luna Moth Sketch */}
        <div className="flex items-center gap-3.5 shrink-0">
          <div className="text-left hidden sm:block space-y-0.5 font-mono text-[10.5px] text-[var(--label-secondary)] tabular-nums" dir="ltr">
            <div className="font-bold" style={{ color: 'var(--cinema-ink)' }}>ADMIT ONE</div>
            <div>REELS: {String(videoCount).padStart(2, '0')}</div>
            <div>WORDS: {String(totalCards).padStart(3, '0')}</div>
            <div>PHRASES: {String(phrasesCount).padStart(2, '0')}</div>
          </div>
          {!ticketErr && (
            <div className="cinema-sticker w-[108px] h-[108px] p-1 shrink-0 rotate-[2deg] hover:rotate-0 transition-transform duration-150">
              <img
                src={sketchTicketMothImg}
                alt="طرح دستی بلیط سینمای قدیمی همراه با شب‌پره، هلال ماه و ستاره‌ها"
                referrerPolicy="no-referrer"
                onError={() => setTicketErr(true)}
                className="w-full h-full object-cover scale-[1.12]"
                style={{ imageRendering: 'auto' }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
