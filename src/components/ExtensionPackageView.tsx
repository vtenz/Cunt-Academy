import React, { useState } from 'react';
import {
  Download,
  Copy,
  Check,
  FileCode,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Cloud,
  Globe,
  LogIn,
  KeyRound,
} from 'lucide-react';
import { User, AppAccountUser, generateExtensionSyncToken } from '../firebase';
import { PUBLIC_SHARED_APP_URL } from './CloudAccountModal';
import { BrandLogo } from './BrandLogo';
import {
  loadAiProviderConfig,
  sanitizeAiConfigForSync,
} from '../services/aiProviderService';

const EXTENSION_FILES_PREVIEW: Record<string, { title: string; path: string; code: string }> = {
  manifestZen: {
    title: 'manifest.json (Zen / Firefox v4.7 Popup + AI)',
    path: 'linguatube-pro/manifest.json',
    code: `{
  "manifest_version": 2,
  "name": "Cunt Academy — Language Reactor & Trancy 1:1 Free Edition",
  "version": "4.7.0",
  "browser_specific_settings": {
    "gecko": {
      "id": "linguatube-pro@zenbrowser.ext",
      "strict_min_version": "109.0"
    }
  },
  "browser_action": {
    "default_title": "Cunt Academy — جعبه لایتنر AnkiDroid و ورود به سایت",
    "default_popup": "src/popup/popup.html"
  }
}`,
  },
  manifestChrome: {
    title: 'manifest.json (Chrome / Edge v4.7 Popup + AI)',
    path: 'linguatube-pro/manifest.chrome.json',
    code: `{
  "manifest_version": 3,
  "name": "Cunt Academy — Language Reactor & Trancy 1:1 Free Edition",
  "version": "4.7.0",
  "action": {
    "default_title": "Cunt Academy — جعبه لایتنر AnkiDroid و ورود به سایت",
    "default_popup": "src/popup/popup.html"
  },
  "background": {
    "service_worker": "background-sw.js"
  }
}`,
  },
  featuresV4: {
    title: 'v4.7 Lexa AI + Toolbar Leitner Popup',
    path: 'linguatube-pro/src/popup/popup.js',
    code: `// Cunt Academy v4.7 — Lexa AI (Gemini) Dictionary + Compact Toolbar Leitner Popup:
// 1. ✨ Lexa AI (Gemini) Contextual Explanation inside the YouTube Extension Dictionary Drawer
// 2. 📦 Compact Toolbar Leitner & AnkiDroid Popup (src/popup/popup.html) with direct Website link at bottom
// 3. 🛡 Custom Cunt Academy Emblem Logo across Website, Extension Icons (48/96/128), Popup & YouTube Bar`,
  },
};

interface ExtensionPackageViewProps {
  user?: User | AppAccountUser | null;
  onOpenCloudModal?: () => void;
  onSignInGoogle?: () => Promise<void>;
}

export const ExtensionPackageView: React.FC<ExtensionPackageViewProps> = ({
  user,
  onOpenCloudModal,
  onSignInGoogle,
}) => {
  const [selectedFileKey, setSelectedFileKey] = useState<string>('manifestZen');
  const [copiedZenUrl, setCopiedZenUrl] = useState<boolean>(false);
  const [copiedChromeUrl, setCopiedChromeUrl] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [copiedDomain, setCopiedDomain] = useState<boolean>(false);
  const [copiedSyncKey, setCopiedSyncKey] = useState<boolean>(false);

  const aiCfg = loadAiProviderConfig();
  const syncToken = user
    ? generateExtensionSyncToken(
        user,
        [],
        aiCfg.provider === 'gemini' ? aiCfg.apiKey : '',
        sanitizeAiConfigForSync(aiCfg)
      )
    : '';

  const copyZenDebuggingUrl = () => {
    navigator.clipboard?.writeText('about:debugging#/runtime/this-firefox');
    setCopiedZenUrl(true);
    setTimeout(() => setCopiedZenUrl(false), 2000);
  };

  const copyChromeExtensionsUrl = () => {
    navigator.clipboard?.writeText('chrome://extensions');
    setCopiedChromeUrl(true);
    setTimeout(() => setCopiedChromeUrl(false), 2000);
  };

  const copySelectedCode = () => {
    const file = EXTENSION_FILES_PREVIEW[selectedFileKey];
    if (!file) return;
    navigator.clipboard?.writeText(file.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyPublicDomain = () => {
    navigator.clipboard?.writeText(PUBLIC_SHARED_APP_URL);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2000);
  };

  const copySyncToken = () => {
    if (!syncToken) return;
    navigator.clipboard?.writeText(syncToken);
    setCopiedSyncKey(true);
    setTimeout(() => setCopiedSyncKey(false), 2200);
  };

  const activeFile = EXTENSION_FILES_PREVIEW[selectedFileKey];

  return (
    <div className="space-y-6" dir="rtl">
      {/* 0. Cloud Sync & Domain Overview */}
      <section className="ribo-rope p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[var(--accent-blue)] text-white flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="text-[18px] font-bold tracking-[-0.015em] text-[var(--label-primary)]">
                اکستنشن مرورگر و همگام‌سازی ابری
              </h1>
              <p className="text-[12px] text-[var(--label-secondary)]">
                دسترسی یکپارچه به فلش‌کارت‌ها و تنظیمات AI روی دسکتاپ و یوتیوب
              </p>
            </div>
          </div>
          {onOpenCloudModal && (
            <button
              type="button"
              onClick={onOpenCloudModal}
              className="hig-btn-tinted px-4 h-9 text-[13px]"
            >
              تنظیمات حساب و AI
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px]">
          <div className="p-4 rounded-[14px] bg-[var(--bg-surface-secondary)] space-y-3">
            <div className="font-semibold text-[var(--label-primary)] flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[var(--accent-blue)] shrink-0" strokeWidth={1.75} />
              <span>آدرس رسمی سایت</span>
            </div>
            <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">
              از هر دستگاهی وارد این لینک شوید تا تمام فلش‌کارت‌های شما در دسترس باشد:
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                dir="ltr"
                value={PUBLIC_SHARED_APP_URL}
                className="flex-1 hig-input font-mono text-[12px] text-[var(--accent-blue)] select-all bg-[var(--bg-surface-primary)]"
              />
              <button
                type="button"
                onClick={copyPublicDomain}
                className="hig-btn-subtle h-9 px-3 text-[12px] shrink-0 bg-[var(--bg-surface-primary)]"
              >
                {copiedDomain ? <Check className="w-3.5 h-3.5 text-[var(--status-green-text)]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
                <span>{copiedDomain ? 'کپی شد' : 'کپی'}</span>
              </button>
            </div>
          </div>

          <div className="p-4 rounded-[14px] bg-[var(--bg-surface-secondary)] space-y-3">
            <div className="font-semibold text-[var(--label-primary)] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[var(--accent-blue)] shrink-0" strokeWidth={1.75} />
              <span>اتصال اکستنشن به حساب</span>
            </div>
            {!user ? (
              <div className="space-y-2.5">
                <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">
                  وارد شوید تا کد اتصال اکستنشن ساخته شود و هر کلمه‌ای در یوتیوب مستقیم همگام شود.
                </p>
                {onSignInGoogle && (
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    className="w-full hig-btn-tinted h-9 px-4 text-[13px]"
                  >
                    <LogIn className="w-4 h-4" strokeWidth={1.75} />
                    <span>ورود با Google</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[12px] text-[var(--label-secondary)] leading-relaxed">
                  متصل به <strong dir="ltr" className="text-[var(--label-primary)]">{user.email}</strong>
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={syncToken}
                    className="flex-1 hig-input font-mono text-[12px] select-all bg-[var(--bg-surface-primary)]"
                  />
                  <button
                    type="button"
                    onClick={copySyncToken}
                    className="hig-btn-subtle h-9 px-3 text-[12px] shrink-0 bg-[var(--bg-surface-primary)]"
                  >
                    {copiedSyncKey ? <Check className="w-3.5 h-3.5 text-[var(--status-green-text)]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
                    <span>{copiedSyncKey ? 'کپی شد' : 'کپی کد'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 1. Highlights */}
      <section className="duo-card p-6 space-y-4">
        <div className="flex items-center gap-3 text-[14px] font-semibold text-[var(--label-primary)]">
          <BrandLogo size={32} />
          <Sparkles className="w-4 h-4 shrink-0 text-[var(--accent-blue)]" strokeWidth={1.75} />
          <span>هوش مصنوعی اختصاصی + سینک دوطرفه زنده</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[13px] leading-relaxed">
          <div className="p-4 rounded-[14px] bg-[var(--bg-surface-secondary)] space-y-1">
            <div className="font-semibold text-[var(--label-primary)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--status-green-text)] shrink-0" strokeWidth={1.75} />
              <span>پشتیبانی از هر پرووایدر AI</span>
            </div>
            <p className="text-[12px] text-[var(--label-secondary)]">
              کلید OpenRouter، OpenAI، DeepSeek، Groq، Gemini یا هر API سازگار را یک‌بار وارد کنید تا در سایت و اکستنشن کار کند.
            </p>
          </div>

          <div className="p-4 rounded-[14px] bg-[var(--bg-surface-secondary)] space-y-1">
            <div className="font-semibold text-[var(--label-primary)] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-blue)] shrink-0" strokeWidth={1.75} />
              <span>همگام‌سازی خودکار دوطرفه</span>
            </div>
            <p className="text-[12px] text-[var(--label-secondary)]">
              با باز کردن سایت در همان مرورگر، کارت‌ها، حساب و تنظیمات AI به صورت خودکار با یوتیوب همگام می‌شوند.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Browser Download Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="duo-card p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--accent-blue)]">
                Zen Browser · Firefox
              </span>
              <span dir="ltr" className="text-[11px] font-mono text-[var(--label-secondary)]">
                Manifest V2
              </span>
            </div>

            <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[var(--label-primary)]">
              نصب در Zen Browser و Firefox
            </h2>
            <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
              پکیج <code dir="ltr" className="font-mono text-[var(--label-primary)]">cunt-academy-zen-firefox.xpi</code> آماده بارگذاری در <code dir="ltr">about:debugging</code> است.
            </p>

            <div className="hig-inset-group text-[12px]">
              <div className="px-4 py-3 border-b border-[var(--separator)] text-[var(--label-secondary)]">
                <strong className="text-[var(--label-primary)]">گام ۱:</strong> آدرس{' '}
                <code dir="ltr" className="font-mono text-[var(--accent-blue)]">
                  about:debugging#/runtime/this-firefox
                </code>{' '}
                را باز کنید.
              </div>
              <div className="px-4 py-3 text-[var(--label-secondary)]">
                <strong className="text-[var(--label-primary)]">گام ۲:</strong> روی <strong>Load Temporary Add-on</strong> کلیک کنید و <code dir="ltr" className="font-mono text-[var(--label-primary)]">manifest.json</code> را انتخاب نمایید.
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <a
                href="/cunt-academy-zen-firefox.xpi"
                download="cunt-academy-zen-firefox.xpi"
                data-testid="download-zen-xpi"
                className="flex-1 hig-btn-tinted h-10 px-4 text-[13px]"
              >
                <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>دانلود برای Zen / Firefox (.xpi)</span>
              </a>
              <a
                href="/cunt-academy-zen-firefox.zip"
                download="cunt-academy-zen-firefox.zip"
                className="hig-btn-subtle h-10 px-4 text-[13px]"
              >
                .ZIP
              </a>
            </div>

            <button
              type="button"
              onClick={copyZenDebuggingUrl}
              className="w-full hig-btn-subtle h-9 px-4 text-[12px]"
            >
              {copiedZenUrl ? <Check className="w-3.5 h-3.5 text-[var(--status-green-text)]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
              <span>{copiedZenUrl ? 'آدرس about:debugging کپی شد' : 'کپی آدرس about:debugging'}</span>
            </button>
          </div>
        </section>

        <section className="duo-card p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[var(--accent-blue)]">
                Chrome · Edge · Brave
              </span>
              <span dir="ltr" className="text-[11px] font-mono text-[var(--label-secondary)]">
                Manifest V3
              </span>
            </div>

            <h2 className="text-[18px] font-bold tracking-[-0.015em] text-[var(--label-primary)]">
              نصب دائمی در Google Chrome
            </h2>
            <p className="text-[13px] text-[var(--label-secondary)] leading-relaxed">
              پکیج <code dir="ltr" className="font-mono text-[var(--label-primary)]">cunt-academy-chrome.zip</code> مخصوص کروم، بریو و اج است.
            </p>

            <div className="hig-inset-group text-[12px]">
              <div className="px-4 py-3 border-b border-[var(--separator)] text-[var(--label-secondary)]">
                <strong className="text-[var(--label-primary)]">گام ۱:</strong> پوشه <code dir="ltr" className="font-mono text-[var(--label-primary)]">linguatube-pro</code> را استخراج کنید.
              </div>
              <div className="px-4 py-3 text-[var(--label-secondary)]">
                <strong className="text-[var(--label-primary)]">گام ۲:</strong> در <code dir="ltr" className="font-mono text-[var(--accent-blue)]">chrome://extensions</code> گزینه <strong>Developer mode</strong> و <strong>Load unpacked</strong> را بزنید.
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <a
              href="/cunt-academy-chrome.zip"
              download="cunt-academy-chrome.zip"
              data-testid="download-chrome-zip"
              className="w-full hig-btn-primary h-10 px-4 text-[13px]"
            >
              <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>دانلود برای Google Chrome (.zip)</span>
            </a>

            <button
              type="button"
              onClick={copyChromeExtensionsUrl}
              className="w-full hig-btn-subtle h-9 px-4 text-[12px]"
            >
              {copiedChromeUrl ? <Check className="w-3.5 h-3.5 text-[var(--status-green-text)]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
              <span>{copiedChromeUrl ? 'آدرس chrome://extensions کپی شد' : 'کپی آدرس chrome://extensions'}</span>
            </button>
          </div>
        </section>
      </div>

      {/* 3. Features & Code Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 duo-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--label-primary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--status-green-text)]" strokeWidth={1.75} />
            <span>ویژگی‌های کلیدی اکستنشن</span>
          </div>
          <ul className="space-y-2.5 text-[12px] text-[var(--label-secondary)] leading-relaxed">
            <li><strong className="text-[var(--label-primary)]">سینک ابری:</strong> همگام‌سازی دوطرفه کارت‌ها و تنظیمات بین یوتیوب و سایت.</li>
            <li><strong className="text-[var(--label-primary)]">هاور هوشمند:</strong> تشخیص خودکار اصطلاحات چندکلمه‌ای و مکث خودکار روی خط فعال.</li>
            <li><strong className="text-[var(--label-primary)]">هایلایت کارائوکه:</strong> همگام با صدای گوینده همراه با فونت خوانای فارسی.</li>
            <li><strong className="text-[var(--label-primary)]">کنترل کامل AI:</strong> کلیک اولیه رایگان است و AI فقط با دکمه اختصاصی فراخوانی می‌شود.</li>
          </ul>
        </div>

        <div className="lg:col-span-7 duo-card overflow-hidden flex flex-col">
          <div className="p-3 bg-[var(--bg-surface-secondary)] border-b border-[var(--separator)] flex flex-wrap items-center justify-between gap-2">
            <div className="hig-segmented flex-wrap">
              {Object.entries(EXTENSION_FILES_PREVIEW).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedFileKey(key)}
                  className={`hig-segmented-btn text-[11px] ${
                    selectedFileKey === key ? 'is-active' : ''
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span dir="ltr">{item.title.split(' ')[0]}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={copySelectedCode}
              className="hig-btn-subtle h-7 px-3 text-[11px] bg-[var(--bg-surface-primary)]"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-[var(--status-green-text)]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
              <span>{copiedCode ? 'کپی شد' : 'کپی کد'}</span>
            </button>
          </div>

          <pre
            dir="ltr"
            className="p-5 text-[12px] font-mono text-[var(--label-primary)] bg-[var(--bg-surface-tertiary)] overflow-x-auto leading-relaxed max-h-[280px] border-t border-dotted border-[var(--separator)]"
          >
            <code>{activeFile.code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
