import React, { useState } from 'react';
import bannerConsoleImg from '../assets/images/practice_banner_console_1798588252956.jpg';
import frogMascotImg from '../assets/images/doodle_practice_mascot_cheer_1798588253531.jpg';
import sketchConsoleImg from '../assets/images/doodle_sketch_gameboy_clean_1798588764613.jpg';
import trophyPicnicImg from '../assets/images/doodle_practice_trophy_picnic_1798588253485.jpg';

const toPersianDigits = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

const FROG_PEP_TALKS_FA = [
  'قورباغک با هدفونش کنار تو نشسته! با کلیدهای ۱ تا ۴ یا کلیک روی کارت‌ها امتیاز جمع کن.',
  'هر جفت درست یا جمله مرتب‌شده ۱۵ امتیاز XP می‌ده و کارت رو توی جعبه لایتنر جلو می‌بره!',
  'روی آیکون بلندگو بزن تا تلفظ طبیعی انگلیسی رو بشنوی و گوش‌هات هم تمرین کنن.',
  'اگر سوالی سخت بود نگران نباش — دکمه «راهنمای هوشمند» یه سرنخ بامزه برات می‌سازه!',
];

interface PracticeHeroBannerProps {
  currentIdx: number;
  totalQuestions: number;
  progressPercent: number;
  hearts: number;
  correctCount: number;
  onExit: () => void;
}

/** Delicate inline SVG divider with mini heart, sparkle stars, and D-pad mark */
export const GameSparkleDivider: React.FC = () => (
  <div className="flex items-center gap-3 py-0.5 select-none" aria-hidden="true">
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
    <span className="px-2.5 py-0.5 bg-[var(--practice-paper)] border border-dotted border-[var(--separator-strong)] inline-flex items-center">
      <svg
        width="108"
        height="20"
        viewBox="0 0 108 20"
        fill="none"
        className="shrink-0"
        style={{ color: 'var(--practice-ink)' }}
      >
        <path d="M2 10H22M86 10H106" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" />
        {/* Tiny four-point sparkle star */}
        <path d="M28 5L28.7 7.2L30.9 7.9L28.7 8.6L28 10.8L27.3 8.6L25.1 7.9L27.3 7.2L28 5Z" fill="currentColor" />
        {/* Mini pixel D-pad */}
        <path
          d="M39 8H42V5H45V8H48V11H45V14H42V11H39V8Z"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinejoin="miter"
        />
        {/* Tiny heart center */}
        <path
          d="M54 13.5C54 13.5 49.5 10.5 49.5 7.8C49.5 6.4 50.6 5.4 51.9 5.4C52.9 5.4 53.6 6 54 6.7C54.4 6 55.1 5.4 56.1 5.4C57.4 5.4 58.5 6.4 58.5 7.8C58.5 10.5 54 13.5 54 13.5Z"
          fill="var(--practice-peach)"
        />
        {/* Twin retro buttons */}
        <circle cx="64.5" cy="11.5" r="2.2" stroke="var(--practice-mint)" strokeWidth="1.2" />
        <circle cx="70" cy="8.5" r="2.2" stroke="var(--practice-mint)" strokeWidth="1.2" />
        {/* Right sparkle */}
        <path d="M79 8L79.7 10.1L81.8 10.8L79.7 11.5L79 13.6L78.3 11.5L76.2 10.8L78.3 10.1L79 8Z" fill="currentColor" />
      </svg>
    </span>
    <span className="flex-1 border-t border-dotted border-[var(--separator-strong)]" />
  </div>
);

/** Tiny corner sparkle & clover doodle next to the display heading */
const TinyJoyDoodle: React.FC = () => (
  <svg
    width="28"
    height="20"
    viewBox="0 0 28 20"
    fill="none"
    aria-hidden="true"
    className="shrink-0 opacity-90"
  >
    <path
      d="M8 2L9.2 5.8L13 7L9.2 8.2L8 12L6.8 8.2L3 7L6.8 5.8L8 2Z"
      fill="var(--practice-ink)"
    />
    <path
      d="M20 7.5C20 7.5 16.4 5.1 16.4 3.2C16.4 2.1 17.3 1.4 18.2 1.4C19 1.4 19.6 1.9 20 2.5C20.4 1.9 21 1.4 21.8 1.4C22.7 1.4 23.6 2.1 23.6 3.2C23.6 5.1 20 7.5 20 7.5Z"
      fill="var(--practice-peach)"
    />
    <circle cx="19" cy="14" r="2.1" fill="var(--practice-mint)" />
    <circle cx="23.5" cy="12" r="1.2" fill="var(--practice-ink)" opacity="0.8" />
  </svg>
);

/** Cozy Lantern Arcade & Sunlit Picnic masthead for Interactive Practice */
export const PracticeHeroBanner: React.FC<PracticeHeroBannerProps> = ({
  currentIdx,
  totalQuestions,
  progressPercent,
  hearts,
  correctCount,
  onExit,
}) => {
  const [tipIdx, setTipIdx] = useState(0);
  const [bannerErr, setBannerErr] = useState(false);
  const [frogErr, setFrogErr] = useState(false);

  const clampedHearts = Math.max(0, Math.min(5, hearts));
  const liveXp = correctCount * 15;

  return (
    <section
      className="practice-hero-frame ribo-rope p-3.5 sm:p-4 relative"
      aria-label="میز تمرین تعاملی و بازی‌های زبانی"
    >
      {/* Diagonal peach & mint striped masking-tape strips */}
      <span className="practice-tape practice-tape-left" aria-hidden="true" />
      <span className="practice-tape practice-tape-right" aria-hidden="true" />

      <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_1fr] gap-3.5 items-stretch py-0.5">
        {/* LEFT: Panoramic Cozy Handheld Console & Waving Frog Desk Nook */}
        <div className="practice-banner relative overflow-hidden min-h-[188px] flex items-end">
          {!bannerErr ? (
            <img
              src={bannerConsoleImg}
              alt="میز چوبی دنج با کنسول دستی قدیمی، گلدان توت‌فرنگی، ماگ هات‌چاکلت، برچسب‌های گیاهی و قورباغه کوچک بامزه"
              referrerPolicy="no-referrer"
              onError={() => setBannerErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-[center_45%]"
              style={{ imageRendering: 'pixelated' }}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#162a26] via-[#213a34] to-[#2e3128]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1917]/95 via-[#0b1917]/48 to-transparent" />
          <div className="relative z-10 w-full px-3.5 py-2.5 flex items-end justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono tracking-[0.14em] uppercase text-[#ffe4c2]" dir="ltr">
                cozy arcade nook · play desk
              </div>
              <div className="text-[12px] font-bold text-[#fffaf2]" dir="rtl">
                باغچهٔ بازی و تمرین شاد لغات امروز
              </div>
            </div>
            <span
              className="text-[10.5px] font-mono px-2 py-0.5 bg-[#122422]/95 border border-[#f2be8c]/80 text-[#ffe6c4] tabular-nums shrink-0"
              dir="ltr"
            >
              STAGE {String(currentIdx + 1).padStart(2, '0')}/{String(Math.max(1, totalQuestions)).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* RIGHT: PLAY DESK Title + Interactive Frog Mascot + Pinned Note + Hearts/XP + Striped Progress */}
        <div className="flex flex-col justify-between gap-2.5 py-0.5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="ribo-big-italic text-[34px] sm:text-[42px] leading-none" dir="ltr">
                  PLAY DESK
                </h1>
                <TinyJoyDoodle />
              </div>
              <p className="text-[11.5px] text-[var(--label-secondary)] leading-relaxed" dir="rtl">
                تمرین زنده با جفت‌سازی، چهارگزینه‌ای و جمله‌سازی؛ هر پاسخ درست یک ستاره و{' '}
                <span className="font-mono font-semibold" dir="ltr">+XP</span> به حساب تو اضافه می‌کند.
              </p>
            </div>

            {/* Interactive Cheering Frog Mascot Sticker */}
            <button
              type="button"
              onClick={() => setTipIdx((i) => (i + 1) % FROG_PEP_TALKS_FA.length)}
              className="practice-sticker shrink-0 w-[84px] h-[84px] p-1 group cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--practice-ink)]"
              title="کلیک کن تا قورباغک هم‌تیمی یه نکته شاد دیگه بگه"
              aria-label="دریافت نکته تشویقی از قورباغک هم‌تیمی"
            >
              {!frogErr ? (
                <img
                  src={frogMascotImg}
                  alt="قورباغک پیکسلی خوشحال با شبدر روی سر و هدفون کرم که ستاره طلایی بالا گرفته"
                  referrerPolicy="no-referrer"
                  onError={() => setFrogErr(true)}
                  className="w-full h-full object-cover scale-[1.22] transition-transform duration-150 group-hover:scale-[1.3] group-hover:rotate-3"
                  style={{ imageRendering: 'pixelated' }}
                />
              ) : (
                <div className="w-full h-full bg-[#182a2a] flex items-center justify-center text-2xl">
                  🐸
                </div>
              )}
            </button>
          </div>

          {/* Pinned Handwritten-Style Team-Buddy Note */}
          <button
            type="button"
            onClick={() => setTipIdx((i) => (i + 1) % FROG_PEP_TALKS_FA.length)}
            className="practice-note w-full text-right px-3 py-1.5 text-[11px] leading-relaxed cursor-pointer transition-colors"
            dir="rtl"
          >
            <span className="practice-pin" aria-hidden="true" />
            <span className="font-bold ml-1.5" style={{ color: 'var(--practice-ink)' }}>
              یادداشت هم‌تیمی:
            </span>
            <span className="text-[var(--label-primary)]">{FROG_PEP_TALKS_FA[tipIdx]}</span>
          </button>

          {/* Compact Playful HUD Strip: Exit + Pixel Hearts + XP Counter */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div
                data-testid="duo-hearts-badge"
                className="practice-heart-tray flex items-center gap-1.5 px-2.5 h-8 shrink-0"
                title="قلب‌های باقی‌مانده"
                dir="ltr"
              >
                <span className="flex items-center gap-0.5 text-[13px] leading-none" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      style={{
                        color: idx < clampedHearts ? 'var(--practice-peach)' : 'var(--separator)',
                        opacity: idx < clampedHearts ? 1 : 0.45,
                      }}
                    >
                      ♥
                    </span>
                  ))}
                </span>
                <span
                  className="font-mono text-[12px] font-bold tabular-nums pl-1 border-l border-dotted border-[var(--separator-strong)]"
                  style={{ color: 'var(--practice-peach)' }}
                >
                  {hearts}
                </span>
              </div>

              <div
                className="flex items-center gap-1.5 px-2.5 h-8 border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] font-mono text-[11.5px] font-bold tabular-nums"
                dir="ltr"
                style={{ color: 'var(--practice-ink)' }}
              >
                <span>★</span>
                <span>+{liveXp} XP</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onExit}
              title="خروج از تمرین"
              className="ribo-bevel-btn px-2.5 h-8 text-[11px] shrink-0"
              dir="rtl"
            >
              <span>بازگشت</span>
              <span aria-hidden="true">✕</span>
            </button>
          </div>

          {/* Handmade Candy/Botanical Striped Progress Track with Hopping Star */}
          <div className="space-y-1">
            <div
              className="flex items-center justify-between text-[11px] text-[var(--label-secondary)] tabular-nums"
              dir="rtl"
            >
              <span>مسیر مرحلهٔ امروز:</span>
              <span className="font-semibold" style={{ color: 'var(--practice-mint)' }}>
                سوال {toPersianDigits(currentIdx + 1)} از {toPersianDigits(totalQuestions)}
                <span className="mx-1.5 opacity-55">·</span>
                <span dir="ltr" className="font-mono inline-block">
                  {Math.max(8, progressPercent)}%
                </span>
              </span>
            </div>
            <div className="practice-progress-track" dir="ltr">
              <div
                data-testid="duo-progress-bar-fill"
                className="practice-progress-fill"
                style={{ width: `${Math.max(8, progressPercent)}%` }}
              >
                <span className="practice-progress-star" aria-hidden="true">
                  ★
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/** Fine-line ink-sketched vintage pocket console with clovers & music notes (crisp auto rendering!) */
export const PracticeSideSketch: React.FC = () => {
  const [err, setErr] = useState(false);

  return (
    <div className="practice-note p-3 flex items-center gap-3.5" dir="rtl">
      <span className="practice-tape-mini" aria-hidden="true" />
      {!err && (
        <div className="practice-sticker w-[82px] h-[82px] p-0.5 shrink-0 rotate-[-2deg] hover:rotate-0 transition-transform duration-150">
          <img
            src={sketchConsoleImg}
            alt="طرح مرکبی دستی از کنسول دستی قدیمی با قلب روی صفحه، شاخه‌های شبدر، نت موسیقی و تاس چوبی"
            referrerPolicy="no-referrer"
            onError={() => setErr(true)}
            className="w-full h-full object-cover scale-[1.15]"
            style={{ imageRendering: 'auto' }}
          />
        </div>
      )}
      <div className="min-w-0 space-y-1">
        <div
          className="text-[10px] font-mono tracking-[0.1em] uppercase"
          style={{ color: 'var(--practice-ink)' }}
          dir="ltr"
        >
          pocket field-notes · keys 1–4
        </div>
        <p className="text-[11.5px] text-[var(--label-secondary)] leading-relaxed">
          می‌توانی بدون موس و خیلی سریع با کلیدهای{' '}
          <span className="font-mono font-semibold text-[var(--label-primary)]" dir="ltr">
            1 2 3 4
          </span>{' '}
          گزینه را انتخاب کنی و با{' '}
          <span className="font-mono font-semibold text-[var(--label-primary)]" dir="ltr">
            Enter
          </span>{' '}
          بررسی یا ادامه بدهی!
        </p>
      </div>
    </div>
  );
};

/** Joyful golden star trophy, strawberry shortcake & smiling sprout celebration sticker */
export const PracticeTrophyMascot: React.FC = () => {
  const [err, setErr] = useState(false);

  if (err) {
    return (
      <div className="w-20 h-20 mx-auto bg-[var(--status-green-tint)] border-2 border-[var(--practice-ink)] flex items-center justify-center text-4xl">
        🏆
      </div>
    );
  }

  return (
    <div className="practice-sticker w-[156px] h-[156px] p-1 mx-auto rotate-[-1.5deg] relative">
      <span className="practice-tape-mini" aria-hidden="true" />
      <img
        src={trophyPicnicImg}
        alt="جام طلایی ستاره‌دار با روبان سبز و هلویی کنار کیک توت‌فرنگی و گلدان جوانه خندان"
        referrerPolicy="no-referrer"
        onError={() => setErr(true)}
        className="w-full h-full object-cover scale-[1.12]"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
};
