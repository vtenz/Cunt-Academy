import React, { useState, useEffect } from 'react';
import {
  Cloud,
  LogIn,
  LogOut,
  Copy,
  Check,
  RefreshCw,
  Globe,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ShieldCheck,
  Mail,
  UserPlus,
  X,
  Cpu,
  Eye,
  EyeOff,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { User, AppAccountUser, generateExtensionSyncToken } from '../firebase';
import { LeitnerCard } from '../utils/linguatubeLogic';
import {
  AI_PROVIDER_LIST,
  AI_PROVIDER_PRESETS,
  AiProviderConfig,
  AiProviderId,
  formatAiModelBadge,
  hasConfiguredAiKey,
  loadAiProviderConfig,
  sanitizeAiConfigForSync,
  saveAiProviderConfig,
  testAiProviderConnection,
  clearAiProviderKey,
} from '../services/aiProviderService';
import { GeminiConnectionConfig, loadGeminiConfig } from '../services/geminiService';

export const PUBLIC_SHARED_APP_URL = 'https://cunt-academy.netlify.app/';

interface CloudAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | AppAccountUser | null;
  cards?: LeitnerCard[];
  authLoading: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  syncError: string | null;
  cardsCount: number;
  sentencesCount: number;
  extensionBridgeConnected?: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignInDirectEmail: (email: string, password: string, displayName?: string) => Promise<void>;
  onSignInSyncToken: (token: string) => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onForcePushLocalToCloud: () => Promise<void>;
  onGeminiConfigChange?: (cfg: GeminiConnectionConfig) => void;
  onAiConfigChange?: (cfg: AiProviderConfig) => void;
}

export const CloudAccountModal: React.FC<CloudAccountModalProps> = ({
  isOpen,
  onClose,
  user,
  cards = [],
  authLoading,
  syncStatus,
  syncError,
  cardsCount,
  sentencesCount,
  extensionBridgeConnected = false,
  onSignInGoogle,
  onSignInDirectEmail,
  onSignInSyncToken,
  onSignOutGoogle,
  onForcePushLocalToCloud,
  onGeminiConfigChange,
  onAiConfigChange,
}) => {
  const [activeTab, setActiveTab] = useState<'ai' | 'sync'>('ai');
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [copiedSyncKey, setCopiedSyncKey] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [syncTokenInput, setSyncTokenInput] = useState('');
  const [showTokenPaste, setShowTokenPaste] = useState(false);
  const [tokenSuccessMsg, setTokenSuccessMsg] = useState<string | null>(null);

  // Universal Multi-Provider AI State
  const [aiCfg, setAiCfg] = useState<AiProviderConfig>(() => loadAiProviderConfig());
  const [providerDraft, setProviderDraft] = useState<AiProviderId>(() => loadAiProviderConfig().provider);
  const [apiKeyDraft, setApiKeyDraft] = useState<string>(() => loadAiProviderConfig().apiKey);
  const [modelDraft, setModelDraft] = useState<string>(() => loadAiProviderConfig().model);
  const [baseUrlDraft, setBaseUrlDraft] = useState<string>(() => loadAiProviderConfig().baseUrl);
  const [subToggleDraft, setSubToggleDraft] = useState<boolean>(
    () => loadAiProviderConfig().enabledForSubtitles
  );
  const [dictToggleDraft, setDictToggleDraft] = useState<boolean>(
    () => loadAiProviderConfig().enabledForDictionary
  );
  const [showApiKey, setShowApiKey] = useState(false);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const latest = loadAiProviderConfig();
      setAiCfg(latest);
      setProviderDraft(latest.provider);
      setApiKeyDraft(latest.apiKey);
      setModelDraft(latest.model);
      setBaseUrlDraft(latest.baseUrl);
      setSubToggleDraft(latest.enabledForSubtitles);
      setDictToggleDraft(latest.enabledForDictionary);
      setAiNotice(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activePreset = AI_PROVIDER_PRESETS[providerDraft] || AI_PROVIDER_PRESETS.openrouter;
  const canonicalDomain = PUBLIC_SHARED_APP_URL;
  const hasKey = hasConfiguredAiKey(aiCfg);
  const extensionSyncToken = user
    ? generateExtensionSyncToken(
        user,
        cards,
        aiCfg.provider === 'gemini' ? aiCfg.apiKey : '',
        sanitizeAiConfigForSync(aiCfg)
      )
    : '';

  const pushStateToExtensionBridge = (cfg: AiProviderConfig) => {
    try {
      window.postMessage(
        {
          source: 'CUNT_ACADEMY_WEBSITE',
          type: 'PUSH_WEBSITE_STATE',
          cards: cards.slice(0, 250),
          cloudAccount: user
            ? { uid: user.uid, email: user.email, displayName: user.displayName }
            : null,
          geminiApiKey: cfg.provider === 'gemini' ? cfg.apiKey : '',
          aiConfig: sanitizeAiConfigForSync(cfg),
        },
        window.location.origin
      );
    } catch {
      // ignore
    }
  };

  const handleSelectProvider = (nextProvider: AiProviderId) => {
    const preset = AI_PROVIDER_PRESETS[nextProvider];
    setProviderDraft(nextProvider);
    setBaseUrlDraft(preset.baseUrl);
    setModelDraft(preset.defaultModel);
    setAiNotice(null);
  };

  const handleSaveAndTestAi = async () => {
    setAiTesting(true);
    setAiNotice(null);
    try {
      const candidate = {
        provider: providerDraft,
        apiKey: apiKeyDraft.trim(),
        baseUrl: baseUrlDraft.trim() || activePreset.baseUrl,
        model: modelDraft.trim() || activePreset.defaultModel,
        enabledForSubtitles: subToggleDraft,
        enabledForDictionary: dictToggleDraft,
      };
      const tested = await testAiProviderConnection(candidate);
      setAiCfg(tested);
      onAiConfigChange?.(tested);
      onGeminiConfigChange?.(loadGeminiConfig());
      pushStateToExtensionBridge(tested);
      if (!tested.apiKey) {
        setAiNotice('کلید API خالی بود؛ حالت رایگان/محلی فعال شد.');
      } else if (tested.verified) {
        setAiNotice(
          `اتصال به ${formatAiModelBadge(tested)} با موفقیت تایید و با اکستنشن همگام‌سازی شد.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const saved = saveAiProviderConfig({
        provider: providerDraft,
        apiKey: apiKeyDraft.trim(),
        baseUrl: baseUrlDraft.trim() || activePreset.baseUrl,
        model: modelDraft.trim() || activePreset.defaultModel,
        enabledForSubtitles: subToggleDraft,
        enabledForDictionary: dictToggleDraft,
        verified: false,
        lastError: msg,
      });
      setAiCfg(saved);
      onAiConfigChange?.(saved);
      onGeminiConfigChange?.(loadGeminiConfig());
    } finally {
      setAiTesting(false);
    }
  };

  const handleClearAiKey = () => {
    const cleared = clearAiProviderKey();
    setAiCfg(cleared);
    setApiKeyDraft('');
    onAiConfigChange?.(cleared);
    onGeminiConfigChange?.(loadGeminiConfig());
    pushStateToExtensionBridge(cleared);
    setAiNotice('کلید API از سایت و اکستنشن پاک شد.');
  };

  const handleCopyDomain = () => {
    navigator.clipboard?.writeText(canonicalDomain);
    setCopiedDomain(true);
    setTimeout(() => setCopiedDomain(false), 2200);
  };

  const handleCopySyncKey = () => {
    if (!extensionSyncToken) return;
    navigator.clipboard?.writeText(extensionSyncToken);
    setCopiedSyncKey(true);
    setTimeout(() => setCopiedSyncKey(false), 2500);
  };

  const handleDirectEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSignInDirectEmail(emailInput, passwordInput || 'cunt_academy_default', nameInput);
  };

  const handleSyncTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncTokenInput.trim()) return;
    await onSignInSyncToken(syncTokenInput);
    setSyncTokenInput('');
    const latest = loadAiProviderConfig();
    setAiCfg(latest);
    setProviderDraft(latest.provider);
    setApiKeyDraft(latest.apiKey);
    setModelDraft(latest.model);
    setBaseUrlDraft(latest.baseUrl);
    setTokenSuccessMsg('اکانت، تنظیمات AI و فلش‌کارت‌های کد سینک با موفقیت وارد شدند.');
    setTimeout(() => setTokenSuccessMsg(null), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl duo-card overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 duo-surface-secondary border-b duo-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              {activeTab === 'ai' ? <Cpu className="w-5 h-5" /> : <Cloud className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold duo-text-main truncate">
                تنظیمات هوش مصنوعی اختصاصی و همگام‌سازی اکستنشن
              </h2>
              <p className="text-[11px] duo-text-muted truncate">
                اتصال مستقیم مرورگر و اکستنشن یوتیوب به هر پرووایدر دلخواه (بدون وابستگی به سرور Preview)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-cloud-modal-btn"
            className="duo-btn duo-btn-neutral p-2"
            aria-label="بستن"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean Tab Bar */}
        <div className="px-6 pt-3 pb-0 duo-surface-main border-b duo-border flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'ai'
                ? 'border-indigo-500 text-indigo-500'
                : 'border-transparent duo-text-muted hover:text-[var(--duo-text-main)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>هوش مصنوعی (BYO API Key)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sync')}
            className={`px-3.5 py-2.5 text-xs font-bold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === 'sync'
                ? 'border-indigo-500 text-indigo-500'
                : 'border-transparent duo-text-muted hover:text-[var(--duo-text-main)]'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>اکانت و سینک اکستنشن</span>
            {extensionBridgeConnected && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="پل ارتباطی اکستنشن فعال است" />
            )}
          </button>
        </div>

        <div className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
          {activeTab === 'ai' && (
            <div data-testid="gemini-connection-section" className="space-y-3">
              {/* Honest Status Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold duo-text-main flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-indigo-500" />
                  <span>پرووایدر هوش مصنوعی دلخواه خود را انتخاب کنید:</span>
                </div>
                <span
                  data-testid="gemini-verified-badge"
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 border ${
                    !hasKey
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                      : aiCfg.verified
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                        : aiCfg.lastError
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                          : 'bg-sky-500/10 border-sky-500/30 text-sky-500'
                  }`}
                >
                  {aiCfg.verified ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {!hasKey
                      ? 'کلید API ثبت نشده'
                      : aiCfg.verified
                        ? `متصل · ${formatAiModelBadge(aiCfg)}`
                        : aiCfg.lastError
                          ? 'خطا در اتصال'
                          : 'ذخیره‌شده (تست نشده)'}
                  </span>
                </span>
              </div>

              {/* Provider Selector Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" dir="ltr">
                {AI_PROVIDER_LIST.map((preset) => {
                  const selected = providerDraft === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectProvider(preset.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-indigo-500 bg-indigo-500/10 duo-text-main'
                          : 'duo-border duo-surface-secondary duo-text-muted hover:border-indigo-400/50'
                      }`}
                    >
                      <div className="text-xs font-bold duo-text-main">{preset.shortLabel}</div>
                      <div className="text-[10px] font-mono duo-text-muted truncate mt-0.5">
                        {preset.defaultModel || 'Any OpenAI API'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Provider Hint */}
              <div className="p-3.5 rounded-xl duo-card-subtle flex flex-wrap items-center justify-between gap-2 text-[11px] duo-text-muted">
                <span className="leading-relaxed">{activePreset.noteFa}</span>
                {activePreset.docsUrl && (
                  <a
                    href={activePreset.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-500 font-bold hover:underline shrink-0"
                  >
                    <span>دریافت کلید {activePreset.shortLabel}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {/* API Key Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold duo-text-main">
                  کلید API ({activePreset.shortLabel})
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showApiKey ? 'text' : 'password'}
                      dir="ltr"
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                      placeholder={activePreset.keyPlaceholder}
                      data-testid="extension-gemini-key-sync-input"
                      className="w-full duo-surface-main border duo-border rounded-xl px-3.5 py-2.5 pl-10 text-xs font-mono duo-text-main focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowApiKey((p) => !p)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 duo-text-muted hover:text-indigo-500"
                      aria-label="نمایش یا مخفی‌سازی کلید"
                    >
                      {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {hasKey && (
                    <button
                      type="button"
                      onClick={handleClearAiKey}
                      className="duo-btn duo-btn-neutral p-2.5 text-rose-500 hover:border-rose-500/40"
                      title="پاک کردن کلید API"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Model & Base URL Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" dir="ltr">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold duo-text-main">Model Name</label>
                  <input
                    type="text"
                    value={modelDraft}
                    onChange={(e) => setModelDraft(e.target.value)}
                    placeholder={activePreset.defaultModel || 'e.g. gpt-4o-mini'}
                    className="w-full duo-surface-main border duo-border rounded-xl px-3 py-2 text-xs font-mono duo-text-main focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold duo-text-main">Base URL</label>
                  <input
                    type="url"
                    value={baseUrlDraft}
                    onChange={(e) => setBaseUrlDraft(e.target.value)}
                    placeholder={activePreset.baseUrl || 'https://api.example.com/v1'}
                    className="w-full duo-surface-main border duo-border rounded-xl px-3 py-2 text-xs font-mono duo-text-main focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Quick Model Suggestions */}
              {activePreset.suggestedModels.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" dir="ltr">
                  <span className="text-[10px] duo-text-muted font-semibold mr-1">Suggestions:</span>
                  {activePreset.suggestedModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModelDraft(m)}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-mono transition-colors ${
                        modelDraft === m
                          ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 font-bold'
                          : 'duo-border duo-surface-secondary duo-text-muted hover:text-[var(--duo-text-main)]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              {/* Feature Toggles */}
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-5 text-xs font-semibold duo-text-main">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={subToggleDraft}
                      onChange={(e) => setSubToggleDraft(e.target.checked)}
                      className="accent-indigo-500 w-4 h-4 rounded"
                    />
                    <span>دکمه ترجمه یکجای زیرنویس با AI</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dictToggleDraft}
                      onChange={(e) => setDictToggleDraft(e.target.checked)}
                      className="accent-indigo-500 w-4 h-4 rounded"
                    />
                    <span>دکمه‌های تحلیل و فلش‌کارت حرفه‌ای AI</span>
                  </label>
                </div>
                <p className="text-[11px] duo-text-muted leading-relaxed">
                  کلیک روی کلمه، هاور و ترجمه سریع اولیه همیشه از دیکشنری رایگان استفاده می‌کنند تا سهمیه API Key شما فقط با زدن دکمه‌های AI مصرف شود.
                </p>
              </div>

              {/* Test & Save Action */}
              <button
                type="button"
                onClick={handleSaveAndTestAi}
                disabled={aiTesting}
                data-testid="verify-gemini-key-btn"
                className="w-full duo-btn duo-btn-purple py-2.5 px-4 text-xs"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {aiTesting
                    ? 'در حال ارسال درخواست تست واقعی...'
                    : 'تست واقعی و ذخیره اتصال (همگام با اکستنشن)'}
                </span>
              </button>

              {/* Honest Verification Message */}
              <div
                data-testid="gemini-status-message"
                className={`p-3.5 rounded-xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
                  !hasKey
                    ? 'bg-amber-500/10 border-amber-500/25 text-amber-500'
                    : aiCfg.verified
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500'
                      : aiCfg.lastError
                        ? 'bg-rose-500/10 border-rose-500/25 text-rose-500'
                        : 'bg-sky-500/10 border-sky-500/25 text-sky-500'
                }`}
              >
                <span className="leading-relaxed">{aiNotice || aiCfg.statusMessageFa}</span>
                {hasKey && (
                  <span dir="ltr" className="font-mono text-[10px] px-2 py-0.5 rounded-md border border-current/25">
                    {formatAiModelBadge(aiCfg)}
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2 text-[11px] duo-text-muted pt-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>
                  کلید شما فقط در مرورگر و اکستنشن خودتان ذخیره می‌شود و درخواست‌ها مستقیم به سرویس انتخابی ارسال می‌شوند؛ بنابراین روی Netlify، لوکال و یوتیوب دقیقاً یکسان کار می‌کند.
                </span>
              </div>
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="space-y-4">
              {/* Account & Bridge Section */}
              <div className="p-4 duo-card-subtle space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold duo-text-main">
                    <Mail className="w-4 h-4 text-sky-500" />
                    <span>اکانت و وضعیت پل ارتباطی اکستنشن</span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${
                      extensionBridgeConnected
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                        : 'duo-border duo-text-muted'
                    }`}
                  >
                    {extensionBridgeConnected ? 'اکستنشن متصل است' : 'منتظر اکستنشن'}
                  </span>
                </div>

                {!user ? (
                  <div className="space-y-3">
                    <form
                      onSubmit={handleDirectEmailSubmit}
                      className="p-3.5 rounded-xl duo-surface-main border duo-border space-y-3"
                    >
                      <div className="text-xs font-bold duo-text-main">
                        ورود سریع با آدرس ایمیل (سازگار با Netlify و اکستنشن):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="email"
                          required
                          dir="ltr"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="you@gmail.com"
                          data-testid="direct-email-input"
                          className="duo-surface-secondary border duo-border rounded-xl px-3 py-2 text-xs font-mono duo-text-main focus:outline-none focus:border-indigo-500"
                        />
                        <input
                          type="text"
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="نام نمایشی (اختیاری)"
                          data-testid="direct-name-input"
                          className="duo-surface-secondary border duo-border rounded-xl px-3 py-2 text-xs duo-text-main focus:outline-none focus:border-indigo-500"
                        />
                        <input
                          type="password"
                          dir="ltr"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="رمز عبور (اختیاری)"
                          data-testid="direct-password-input"
                          className="duo-surface-secondary border duo-border rounded-xl px-3 py-2 text-xs font-mono duo-text-main focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={authLoading}
                        data-testid="direct-email-submit-btn"
                        className="w-full duo-btn duo-btn-green py-2.5 px-4 text-xs"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>ورود و فعال‌سازی همگام‌سازی</span>
                      </button>
                    </form>

                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={onSignInGoogle}
                      data-testid="modal-google-signin-btn"
                      className="w-full duo-btn duo-btn-neutral py-2.5 px-4 text-xs"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>
                        {authLoading ? 'در حال اتصال به گوگل...' : 'ورود با پنجره گوگل (Google Sign-In)'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl duo-surface-main border duo-border flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
                          {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold duo-text-main truncate">
                            {user.displayName || 'کاربر Cunt Academy'}
                          </div>
                          <div dir="ltr" className="text-[11px] font-mono text-emerald-500 truncate">
                            {user.email}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onForcePushLocalToCloud}
                          disabled={syncStatus === 'syncing'}
                          data-testid="sync-now-modal-btn"
                          className="duo-btn duo-btn-green px-3 py-2 text-xs"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                          <span>{syncStatus === 'syncing' ? 'در حال سینک...' : 'همگام‌سازی الان'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={onSignOutGoogle}
                          data-testid="signout-account-btn"
                          className="duo-btn duo-btn-neutral px-3 py-2 text-xs text-rose-500"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>خروج</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl duo-surface-main border duo-border flex items-center justify-between">
                        <span className="duo-text-muted">فلش‌کارت‌ها</span>
                        <strong className="text-emerald-500 font-mono">{cardsCount}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl duo-surface-main border duo-border flex items-center justify-between">
                        <span className="duo-text-muted">جملات ذخیره‌شده</span>
                        <strong className="text-sky-500 font-mono">{sentencesCount}</strong>
                      </div>
                    </div>
                  </div>
                )}

                {syncError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs">
                    {syncError}
                  </div>
                )}
                {tokenSuccessMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs font-semibold">
                    {tokenSuccessMsg}
                  </div>
                )}
              </div>

              {/* Permanent Sync Code */}
              <div className="p-4 duo-card-subtle space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold duo-text-main">
                    <KeyRound className="w-4 h-4 text-amber-500" />
                    <span>کد همگام‌سازی دائمی (شامل تنظیمات AI و کارت‌ها)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTokenPaste((prev) => !prev)}
                    className="text-[11px] font-bold text-indigo-500 hover:underline"
                  >
                    {showTokenPaste ? 'بستن' : 'وارد کردن کد از اکستنشن'}
                  </button>
                </div>

                {user ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      dir="ltr"
                      value={extensionSyncToken}
                      data-testid="extension-sync-token-input"
                      className="flex-1 duo-surface-main border duo-border rounded-xl px-3 py-2 text-xs font-mono text-amber-500 select-all focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopySyncKey}
                      data-testid="copy-extension-sync-key-btn"
                      className="duo-btn duo-btn-yellow px-3.5 py-2 text-xs shrink-0"
                    >
                      {copiedSyncKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSyncKey ? 'کپی شد' : 'کپی کد'}</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-xs duo-text-muted">
                    برای تولید کد انتقال خودکار کارت‌ها و تنظیمات AI به اکستنشن، ابتدا با ایمیل وارد شوید.
                  </p>
                )}

                {showTokenPaste && (
                  <form
                    onSubmit={handleSyncTokenSubmit}
                    className="p-3 rounded-xl duo-surface-main border duo-border flex items-center gap-2"
                  >
                    <input
                      type="text"
                      dir="ltr"
                      value={syncTokenInput}
                      onChange={(e) => setSyncTokenInput(e.target.value)}
                      placeholder="Paste sync code from extension..."
                      data-testid="paste-sync-token-input"
                      className="flex-1 duo-surface-secondary border duo-border rounded-lg px-3 py-2 text-xs font-mono duo-text-main focus:outline-none"
                    />
                    <button
                      type="submit"
                      data-testid="submit-sync-token-btn"
                      className="duo-btn duo-btn-green px-3.5 py-2 text-xs shrink-0"
                    >
                      دریافت
                    </button>
                  </form>
                )}
              </div>

              {/* Official Public Domain */}
              <div className="p-4 duo-card-subtle space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold duo-text-main">
                  <Globe className="w-4 h-4 text-emerald-500" />
                  <span>آدرس رسمی سایت</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={canonicalDomain}
                    data-testid="public-domain-input"
                    className="flex-1 duo-surface-main border duo-border rounded-xl px-3 py-2 text-xs font-mono text-sky-500 select-all focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyDomain}
                    data-testid="copy-public-domain-btn"
                    className="duo-btn duo-btn-neutral px-3.5 py-2 text-xs shrink-0"
                  >
                    {copiedDomain ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDomain ? 'کپی شد' : 'کپی'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
