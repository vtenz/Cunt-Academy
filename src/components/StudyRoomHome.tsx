import React, { useState } from 'react';
import { MainNavSection } from '../App';
import studyRoomDeskImg from '../assets/images/study_room_desk_1798583908034.jpg';

interface StudyRoomHomeProps {
  cardsCount: number;
  dueTodayCount: number;
  learnedCount: number;
  videoGroupsCount: number;
  sentencesCount: number;
  streakDays: number;
  userXp: number;
  duoTheme: 'light' | 'dark';
  extensionBridgeConnected: boolean;
  authUserEmail?: string | null;
  aiConfigured: boolean;
  aiBadgeText: string;
  onNavigate: (section: MainNavSection) => void;
  onToggleTheme: () => void;
  onOpenCloudModal: () => void;
  onOpenLeitnerPopup: () => void;
}

interface RoomHotspot {
  id: string;
  shortLabelFa: string;
  titleFa: string;
  subtitleFa: string;
  englishTag: string;
  style: React.CSSProperties;
  badgeText?: string;
  badgeVariant?: 'amber' | 'sage' | 'sky';
  onClick: () => void;
  testId: string;
}

export const StudyRoomHome: React.FC<StudyRoomHomeProps> = ({
  cardsCount,
  dueTodayCount,
  learnedCount,
  videoGroupsCount,
  sentencesCount,
  streakDays,
  userXp,
  duoTheme,
  extensionBridgeConnected,
  authUserEmail,
  aiConfigured,
  aiBadgeText,
  onNavigate,
  onToggleTheme,
  onOpenCloudModal,
  onOpenLeitnerPopup,
}) => {
  const [showAllLabels, setShowAllLabels] = useState(false);
  const [showSitemapModal, setShowSitemapModal] = useState(false);
  const [showNewsModal, setShowNewsModal] = useState(false);
  const [hoveredItem, setHoveredItem] = useState<RoomHotspot | null>(null);

  // Pixel-aligned coordinates measured directly from /assets/ribo/study-room.jpg
  const hotspots: RoomHotspot[] = [
    {
      id: 'crt-studio',
      testId: 'room-hotspot-studio',
      shortLabelFa: 'ویدیو و زیرنویس',
      titleFa: 'استودیوی ویدیو و زیرنویس دوزبانه',
      subtitleFa: 'پلیر یوتیوب، هایلایت کارائوکه و ترجمه یکجای AI',
      englishTag: 'MEDIA STUDIO',
      style: { left: '25%', top: '27%', width: '26%', height: '45%' },
      onClick: () => onNavigate('media'),
    },
    {
      id: 'vhs-shelf',
      testId: 'room-hotspot-videos',
      shortLabelFa: 'قفسه ویدیوها',
      titleFa: 'قفسه ویدیوها و لغات هر ویدیو',
      subtitleFa: 'تفکیک خودکار لغات و جملات ذخیره‌شده بر اساس هر ویدیو',
      englishTag: 'VIDEO SHELF',
      badgeText: `${videoGroupsCount}`,
      badgeVariant: 'sky',
      style: { left: '0%', top: '8%', width: '22%', height: '24%' },
      onClick: () => onNavigate('videos'),
    },
    {
      id: 'field-notebook',
      testId: 'room-hotspot-bank',
      shortLabelFa: 'دفترچه لغات',
      titleFa: 'دفترچه لغات ذخیره‌شده',
      subtitleFa: 'بانک لغات، ویرایش پشت کارت، فیلتر و خروجی Anki',
      englishTag: 'NOTEBOOK',
      badgeText: `${cardsCount}`,
      badgeVariant: 'sage',
      style: { left: '14%', top: '73%', width: '28%', height: '24%' },
      onClick: () => onNavigate('saved'),
    },
    {
      id: 'leitner-box',
      testId: 'room-hotspot-leitner',
      shortLabelFa: 'لایتنر Anki',
      titleFa: 'جعبه فلش‌کارت Anki / لایتنر',
      subtitleFa: 'مرور فاصله‌دار SM-2 با زمان‌بندی هوشمند',
      englishTag: 'LEITNER BOX',
      badgeText: dueTodayCount > 0 ? `${dueTodayCount} آماده` : '✓',
      badgeVariant: 'amber',
      style: { left: '55%', top: '43%', width: '17%', height: '29%' },
      onClick: () => onNavigate('phrasepump'),
    },
    {
      id: 'cassette-dictation',
      testId: 'room-hotspot-dictation',
      shortLabelFa: 'شنیداری و دیکته',
      titleFa: 'ضبط صوت — شنیداری و دیکته',
      subtitleFa: 'تمرین گوش دادن و تایپ جملات واقعی ویدیوها',
      englishTag: 'DICTATION',
      style: { left: '72%', top: '56%', width: '27%', height: '20%' },
      onClick: () => onNavigate('drills'),
    },
    {
      id: 'handheld-practice',
      testId: 'room-hotspot-practice',
      shortLabelFa: 'تمرین',
      titleFa: 'کنسول تمرین تعاملی',
      subtitleFa: 'آزمون‌های چندگزینه‌ای، مچ‌کردن و ساخت جمله',
      englishTag: 'PRACTICE',
      badgeText: `${userXp} XP`,
      badgeVariant: 'sage',
      style: { left: '77%', top: '80%', width: '11.5%', height: '14%' },
      onClick: () => onNavigate('duopractice'),
    },
    {
      id: 'banker-lamp',
      testId: 'room-hotspot-settings',
      shortLabelFa: 'تنظیمات',
      titleFa: 'چراغ مطالعه — تنظیمات زیرنویس و AI',
      subtitleFa: 'ظاهر زیرنویس، کلیدها، رنگ لغات و پرووایدر هوش مصنوعی',
      englishTag: 'SETTINGS',
      style: { left: '11%', top: '41%', width: '14%', height: '30%' },
      onClick: () => onNavigate('settings'),
    },
    {
      id: 'night-window',
      testId: 'room-hotspot-extension',
      shortLabelFa: 'اکستنشن',
      titleFa: 'پنجره اکستنشن یوتیوب',
      subtitleFa: 'نصب افزونه مرورگر، راهنما و پل همگام‌سازی زنده',
      englishTag: 'EXTENSION',
      badgeText: extensionBridgeConnected ? '● متصل' : '○ نصب',
      badgeVariant: extensionBridgeConnected ? 'sage' : 'amber',
      style: { left: '29%', top: '2%', width: '41%', height: '24%' },
      onClick: () => onNavigate('extension'),
    },
    {
      id: 'corkboard-news',
      testId: 'room-hotspot-news',
      shortLabelFa: 'گزارش روز',
      titleFa: 'تخته اعلانات و گزارش روزانه',
      subtitleFa: 'خلاصه امروز، وضعیت همگام‌سازی و دسترسی سریع به بخش‌ها',
      englishTag: 'BULLETIN',
      style: { left: '76%', top: '3%', width: '24%', height: '43%' },
      onClick: () => setShowNewsModal(true),
    },
    {
      id: 'potted-fern',
      testId: 'room-hotspot-theme',
      shortLabelFa: duoTheme === 'dark' ? 'تم روز' : 'تم شب',
      titleFa: duoTheme === 'dark' ? 'روشن کردن چراغ اتاق (تم روشن)' : 'تاریک کردن اتاق (تم شب)',
      subtitleFa: 'تغییر بین تم شب تیل و کاغذ گیاه‌شناسی روز',
      englishTag: 'THEME',
      style: { left: '0%', top: '34%', width: '10.5%', height: '39%' },
      onClick: onToggleTheme,
    },
    {
      id: 'ceramic-teacup',
      testId: 'room-hotspot-cloud',
      shortLabelFa: 'کلود',
      titleFa: 'فنجان چای — اکانت و همگام‌سازی کلود',
      subtitleFa: authUserEmail ? `متصل: ${authUserEmail}` : 'ورود، Firebase Sync و کلید هوش مصنوعی',
      englishTag: 'SYNC',
      style: { left: '89.5%', top: '79%', width: '10%', height: '16%' },
      onClick: onOpenCloudModal,
    },
  ];

  return (
    <div
      data-testid="study-room-home"
      className="min-h-screen ribo-bg-room flex flex-col items-center justify-between px-3 py-3 sm:px-5 sm:py-4 select-none relative overflow-x-hidden"
    >
      {/* Top ribo.zone style laboratory intro line */}
      <header className="w-full max-w-[1160px] flex flex-wrap items-center justify-between gap-3 mb-2 z-20">
        <div className="ribo-rope px-4 py-2 flex items-center gap-3">
          <div className="text-left" dir="ltr">
            <h1 className="ribo-display-title text-[24px] sm:text-[28px] leading-none">
              You find yourself in the study room...
            </h1>
            <p className="text-[12px] text-[var(--label-secondary)] mt-1 leading-snug" dir="rtl">
              روی وسایل روی میز کلیک کنید تا وارد بخش مربوطه شوید، یا{' '}
              <button
                type="button"
                onClick={() => setShowSitemapModal(true)}
                className="ribo-link font-bold"
              >
                نقشه سایت (sitemap)
              </button>{' '}
              را باز کنید.
            </p>
          </div>
        </div>

        {/* Quiet utility actions matching ribo.zone */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="room-toggle-labels-btn"
            onClick={() => setShowAllLabels((v) => !v)}
            className="ribo-bevel-btn"
            title="نمایش یا مخفی کردن برچسب همه وسایل میز"
          >
            <span>{showAllLabels ? '👁 مخفی‌سازی برچسب‌ها' : '🏷 نمایش برچسب میز'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewsModal(true)}
            className="ribo-bevel-btn"
          >
            <span>📰 گزارش روز</span>
          </button>
          <button
            type="button"
            data-testid="room-theme-toggle-btn"
            onClick={onToggleTheme}
            className="ribo-bevel-btn"
          >
            <span>{duoTheme === 'dark' ? '☀ تم روز' : '☾ تم شب'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenCloudModal}
            className="ribo-bevel-btn"
          >
            <span>{authUserEmail ? `● ${authUserEmail.split('@')[0]}` : '☁ ورود'}</span>
          </button>
        </div>
      </header>

      {/* MAIN INTERACTIVE ILLUSTRATED DESK SCENE */}
      <main className="w-full max-w-[1160px] flex-1 flex flex-col items-center justify-center z-10">
        <div
          className="relative w-full ribo-rope p-1 sm:p-1.5"
          style={{ maxWidth: '1080px' }}
        >
          <div className="relative w-full aspect-[16/9] overflow-hidden bg-[#162525]">
            <img
              src={studyRoomDeskImg}
              alt="اتاق مطالعه تعاملی Cunt Academy"
              draggable={false}
              className="w-full h-full object-cover block"
              style={{
                imageRendering: 'pixelated',
                filter:
                  duoTheme === 'light'
                    ? 'brightness(1.06) sepia(0.08) contrast(0.98)'
                    : 'brightness(0.94) contrast(1.03)',
              }}
            />

            {/* Subtle warm desk lamp flicker/glow overlay */}
            <div
              className="pointer-events-none absolute rounded-full"
              style={{
                left: '11%',
                top: '42%',
                width: '18%',
                height: '30%',
                background:
                  'radial-gradient(circle, rgba(230,207,139,0.22) 0%, rgba(230,207,139,0) 70%)',
              }}
            />

            {/* Interactive Hotspots for Every Object on the Desk */}
            {hotspots.map((spot) => (
              <button
                key={spot.id}
                type="button"
                data-testid={spot.testId}
                aria-label={`${spot.titleFa} — ${spot.subtitleFa}`}
                style={spot.style}
                onClick={spot.onClick}
                onMouseEnter={() => setHoveredItem(spot)}
                onMouseLeave={() => setHoveredItem((cur) => (cur?.id === spot.id ? null : cur))}
                onFocus={() => setHoveredItem(spot)}
                onBlur={() => setHoveredItem((cur) => (cur?.id === spot.id ? null : cur))}
                className={`ribo-hotspot ${showAllLabels ? 'is-labels-shown' : ''}`}
              >
                {spot.badgeText && (
                  <span
                    className={`ribo-hotspot-badge ribo-bob ${
                      spot.badgeVariant === 'sage'
                        ? 'is-sage'
                        : spot.badgeVariant === 'sky'
                          ? 'is-sky'
                          : ''
                    }`}
                  >
                    {spot.badgeText}
                  </span>
                )}
                <span className="ribo-hotspot-label text-[11.5px] px-2 py-1" dir="rtl">
                  <span className="block text-[9px] tracking-widest text-[var(--accent-blue)] font-mono leading-tight" dir="ltr">
                    {spot.englishTag}
                  </span>
                  <span className="font-bold leading-tight">{spot.shortLabelFa}</span>
                </span>
              </button>
            ))}

            {/* Small pixel moth decorative silhouette on corkboard corner */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 14"
              className="pointer-events-none absolute right-[1.5%] top-[1.5%] w-7 h-4 opacity-80"
              style={{ imageRendering: 'pixelated' }}
            >
              <path
                d="M11 2h2v10h-2zM2 4h3v2h2v1h2v1h2v2H9v1H6v1H3v-1H2V9H1V6h1zM22 4h-3v2h-2v1h-2v1h-2v2h2v1h3v1h3v-1h1V9h1V6h-1z"
                fill="#b2d7c1"
              />
              <path d="M4 6h2v2H4zM18 6h2v2h-2z" fill="#162525" />
            </svg>
          </div>
        </div>

        {/* Live Inspector / Desk Caption Bar below the artwork */}
        <div
          className="w-full max-w-[1080px] mt-2.5 ribo-double-dotted px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          dir="rtl"
        >
          {hoveredItem ? (
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 bg-[var(--chip-active-bg)] text-[var(--chip-active-text)] border border-[var(--separator-strong)] font-mono text-[10.5px] font-bold" dir="ltr">
                {hoveredItem.englishTag}
              </span>
              <span className="font-bold text-[var(--label-heading)]">{hoveredItem.titleFa}</span>
              <span className="text-[var(--label-secondary)]">— {hoveredItem.subtitleFa}</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 text-[var(--label-secondary)]">
              <span>▸ موس را روی وسایل میز ببرید یا کلیک کنید</span>
              <span className="hidden sm:inline text-[var(--label-tertiary)]">|</span>
              <span className="tabular-nums">🔥 {streakDays} روز متوالی</span>
              <span className="tabular-nums">📚 {cardsCount} لغت ({learnedCount} مسلط)</span>
              <span className="tabular-nums">🗂 {dueTodayCount} مرور امروز</span>
              <span className="tabular-nums hidden md:inline">🎬 {videoGroupsCount} ویدیو</span>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] font-mono shrink-0" dir="ltr">
            <span className={aiConfigured ? 'text-[var(--status-green-text)]' : 'text-[var(--label-tertiary)]'}>
              AI: {aiConfigured ? aiBadgeText : 'OFF'}
            </span>
            <span className="text-[var(--separator)]">·</span>
            <span className="text-[var(--label-secondary)]">v2.0</span>
          </div>
        </div>

        {/* Compact Quick-Jump Shelf (handy for mobile & fast navigation — ribo.zone style dotted links) */}
        <nav
          aria-label="دسترسی سریع اتاق‌ها"
          className="w-full max-w-[1080px] mt-2.5 ribo-panel flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-4 py-2 text-[12px]"
          dir="rtl"
        >
          {[
            { label: 'ویدیو و زیرنویس', nav: 'media' as MainNavSection, icon: '📺' },
            { label: `لغات ویدیوها (${videoGroupsCount})`, nav: 'videos' as MainNavSection, icon: '📼' },
            { label: `بانک لغات (${cardsCount})`, nav: 'saved' as MainNavSection, icon: '📓' },
            { label: `فلش‌کارت Anki (${dueTodayCount})`, nav: 'phrasepump' as MainNavSection, icon: '🗃' },
            { label: 'شنیداری و دیکته', nav: 'drills' as MainNavSection, icon: '🎧' },
            { label: 'تمرین تعاملی', nav: 'duopractice' as MainNavSection, icon: '🎮' },
            { label: 'تنظیمات', nav: 'settings' as MainNavSection, icon: '🏮' },
            { label: 'اکستنشن یوتیوب', nav: 'extension' as MainNavSection, icon: '🧩' },
          ].map((link) => (
            <button
              key={link.nav}
              type="button"
              onClick={() => onNavigate(link.nav)}
              className="ribo-link inline-flex items-center gap-1 font-medium text-[12px]"
            >
              <span>{link.icon}</span>
              <span>{link.label}</span>
            </button>
          ))}
        </nav>
      </main>

      {/* Bottom quiet footer credit */}
      <footer className="w-full max-w-[1160px] mt-2 flex items-center justify-between text-[11px] z-10 px-1">
        <span dir="ltr" className="font-mono px-2.5 py-1 ribo-double-dotted text-[var(--label-secondary)]">
          cunt academy · field notes desk
        </span>
        <button
          type="button"
          onClick={onOpenLeitnerPopup}
          className="ribo-corner-widget px-3 py-1.5 text-[11.5px] font-bold flex items-center gap-2 cursor-pointer hover:-rotate-1 transition-transform"
        >
          <span className="text-[var(--status-green)]">▸</span>
          <span className="ribo-display-title text-[15px] leading-none">
            Leitner ({dueTodayCount})
          </span>
        </button>
      </footer>

      {/* Authentic ribo.zone Newspaper Masthead Daily Bulletin Modal (#news) */}
      {showNewsModal && (
        <div
          className="fixed inset-0 z-50 bg-[var(--backdrop-dim)] flex items-center justify-center p-4"
          onClick={() => setShowNewsModal(false)}
        >
          <div
            className="w-full max-w-[620px] ribo-rope p-4 sm:p-5 max-h-[88vh] overflow-y-auto"
            style={{ backgroundColor: duoTheme === 'dark' ? '#243c3c' : '#f6f4ec' }}
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <h2 className="ribo-display-title text-[36px] sm:text-[42px] text-center tracking-widest">
              STUDY BULLETIN
            </h2>
            <div className="border-y border-[var(--separator-strong)] text-center py-1.5 my-3 text-[11.5px] font-mono text-[var(--label-secondary)]" dir="ltr">
              CUNT ACADEMY · {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4 text-center">
              <div className="p-2.5 border border-dotted border-[var(--separator)]">
                <div className="text-[22px] font-bold tabular-nums text-[var(--status-green-text)]">{cardsCount}</div>
                <div className="text-[11px] text-[var(--label-secondary)]">لغت ذخیره‌شده</div>
              </div>
              <div className="p-2.5 border border-dotted border-[var(--separator)]">
                <div className="text-[22px] font-bold tabular-nums text-[var(--status-orange-text)]">{dueTodayCount}</div>
                <div className="text-[11px] text-[var(--label-secondary)]">کارت آماده مرور</div>
              </div>
              <div className="p-2.5 border border-dotted border-[var(--separator)]">
                <div className="text-[22px] font-bold tabular-nums text-[var(--accent-blue)]">{sentencesCount}</div>
                <div className="text-[11px] text-[var(--label-secondary)]">جمله نمونه</div>
              </div>
            </div>

            <div className="space-y-2 text-[12.5px] leading-relaxed text-[var(--label-primary)] border-t border-[var(--separator-strong)] pt-3">
              <p>
                • روی <strong>مانیتور CRT</strong> بزنید تا ویدیوهای یوتیوب را با زیرنویس دوزبانه و دیکشنری چندمعنایی باز کنید.
              </p>
              <p>
                • روی <strong>دفترچه روی میز</strong> بزنید تا تمام لغات ذخیره‌شده را فیلتر، ویرایش یا به Anki خروجی بگیرید.
              </p>
              <p>
                • روی <strong>جعبه چوبی لایتنر</strong> بزنید تا مرور فاصله‌دار روزانه را انجام دهید.
              </p>
              <p>
                • روی <strong>قفسه نوارهای VHS</strong> بزنید تا کلمات هر ویدیو را به تفکیک ببینید.
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-[var(--separator-strong)] flex flex-wrap items-center justify-around gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewsModal(false);
                  onNavigate('phrasepump');
                }}
                className="ribo-link text-[13px] font-bold"
              >
                شروع مرور امروز ({dueTodayCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewsModal(false);
                  onOpenCloudModal();
                }}
                className="ribo-link text-[13px]"
              >
                تنظیمات کلود و AI
              </button>
              <button
                type="button"
                onClick={() => setShowNewsModal(false)}
                className="ribo-bevel-btn"
              >
                بستن روزنامه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sitemap Directory Modal (ribo.zone/map style tree) */}
      {showSitemapModal && (
        <div
          className="fixed inset-0 z-50 bg-[var(--backdrop-dim)] flex items-center justify-center p-4"
          onClick={() => setShowSitemapModal(false)}
        >
          <div
            className="w-full max-w-[520px] ribo-double-dotted p-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-dotted border-[var(--separator-strong)] mb-3">
              <h2 className="ribo-display-title text-[24px]">Sitemap / نقشه اتاق‌ها</h2>
              <button
                type="button"
                onClick={() => setShowSitemapModal(false)}
                className="ribo-bevel-btn"
              >
                بستن
              </button>
            </div>
            <ul className="space-y-2 text-[13px] list-none p-0 m-0">
              {[
                { label: '📺 استودیوی ویدیو و زیرنویس (مانیتور CRT)', nav: 'media' as MainNavSection },
                { label: `📼 قفسه ویدیوها و لغات هر ویدیو (${videoGroupsCount})`, nav: 'videos' as MainNavSection },
                { label: `📓 دفترچه بانک لغات (${cardsCount})`, nav: 'saved' as MainNavSection },
                { label: `🗃 جعبه فلش‌کارت Anki / لایتنر (${dueTodayCount} آماده)`, nav: 'phrasepump' as MainNavSection },
                { label: '🎧 آزمایشگاه شنیداری و دیکته (ضبط صوت)', nav: 'drills' as MainNavSection },
                { label: '🎮 کنسول تمرین تعاملی', nav: 'duopractice' as MainNavSection },
                { label: '🏮 تنظیمات زیرنویس و AI (چراغ مطالعه)', nav: 'settings' as MainNavSection },
                { label: '🧩 اکستنشن یوتیوب و راهنمای نصب (پنجره)', nav: 'extension' as MainNavSection },
              ].map((item) => (
                <li key={item.nav} className="border-b border-dotted border-[var(--separator)] pb-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSitemapModal(false);
                      onNavigate(item.nav);
                    }}
                    className="ribo-link text-right w-full"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
