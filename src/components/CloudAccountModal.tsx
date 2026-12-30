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
      className="fixed inset-0 z-50 bg-[var(--backdrop-dim)] flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl ribo-frame overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Newspaper Masthead Header */}
        <div className="px-6 py-3.5 bg-[var(--bg-surface-secondary)] border-b border-[var(--separator-strong)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[2px] border-2 border-[var(--separator-strong)] bg-[var(--status-green)] text-[#162525] flex items-center justify-center shrink-0">
              {activeTab === 'ai' ? <Cpu className="w-[18px] h-[18px]" strokeWidth={1.75} /> : <Cloud className="w-[18px] h-[18px]" strokeWidth={1.75} />}
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--label-primary)] truncate">
                هوش مصنوعی و همگام‌سازی
              </h2>
              <p className="text-[12px] text-[var(--label-secondary)] truncate">
                اتصال مستقیم مرورگر و اکستنشن به پرووایدر AI و حساب ابری
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            data-testid="close-cloud-modal-btn"
            className="w-8 h-8 rounded-full bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)] text-[var(--label-secondary)] hover:text-[var(--label-primary)] flex items-center justify-center transition-colors shrink-0"
            aria-label="بستن"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Apple Segmented Control Tab Bar */}
        <div className="px-6 pt-4 pb-2 shrink-0">
          <div className="hig-segmented w-full">
            <button
              type="button"
              onClick={() => setActiveTab('ai')}
              className={`hig-segmented-btn flex-1 justify-center ${activeTab === 'ai' ? 'is-active' : ''}`}
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>هوش مصنوعی (API Key)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sync')}
              className={`hig-segmented-btn flex-1 justify-center ${activeTab === 'sync' ? 'is-active' : ''}`}
            >
              <Cloud className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>حساب و سینک اکستنشن</span>
              {extensionBridgeConnected && (
                <span className="w-2 h-2 rounded-full bg-[var(--status-green)]" title="پل ارتباطی اکستنشن فعال است" />
              )}
            </button>
          </div>
        </div>

        <div className="px-6 py-4 space-y-5 overflow-y-auto flex-1">
          {activeTab === 'ai' && (
            <div data-testid="gemini-connection-section" className="space-y-4">
              {/* Honest Status Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[var(--label-primary)]">
                  پرووایدر هوش مصنوعی
                </span>
                <span
                  data-testid="gemini-verified-badge"
                  className={`inline-flex items-center gap-1.5 text-[12px] font-medium px-2.5 py-1 rounded-full ${
                    !hasKey
                      ? 'bg-[var(--status-orange-tint)] text-[var(--status-orange-text)]'
                      : aiCfg.verified
                        ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)]'
                        : aiCfg.lastError
                          ? 'bg-[var(--status-red-tint)] text-[var(--status-red-text)]'
                          : 'bg-[var(--accent-tint)] text-[var(--accent-blue)]'
                  }`}
                >
                  {aiCfg.verified ? (
                    <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                  )}
                  <span className="tabular-nums">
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
                      className={`p-3 rounded-[12px] border text-left transition-all ${
                        selected
                          ? 'border-[var(--accent-blue)] bg-[var(--accent-tint)]'
                          : 'border-[var(--separator)] bg-[var(--bg-surface-secondary)] hover:bg-[var(--bg-surface-tertiary)]'
                      }`}
                    >
                      <div className={`text-[13px] font-semibold ${selected ? 'text-[var(--accent-blue)]' : 'text-[var(--label-primary)]'}`}>
                        {preset.shortLabel}
                      </div>
                      <div className="text-[11px] font-mono text-[var(--label-secondary)] truncate mt-0.5">
                        {preset.defaultModel || 'Any OpenAI API'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Provider Hint */}
              <div className="px-4 py-3 rounded-[12px] bg-[var(--bg-surface-secondary)] flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--label-secondary)]">
                <span className="leading-relaxed">{activePreset.noteFa}</span>
                {activePreset.docsUrl && (
                  <a
                    href={activePreset.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent-blue)] font-medium hover:underline shrink-0"
                  >
                    <span>دریافت کلید {activePreset.shortLabel}</span>
                    <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                  </a>
                )}
              </div>

              {/* Inset Grouped Credentials */}
              <div className="hig-inset-group">
                <div className="px-4 py-3 space-y-2 border-b border-[var(--separator)]">
                  <label className="block text-[12px] font-medium text-[var(--label-secondary)]">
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
                        className="w-full hig-input pl-10 font-mono text-[13px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((p) => !p)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--label-secondary)] hover:text-[var(--accent-blue)]"
                        aria-label="نمایش یا مخفی‌سازی کلید"
                      >
                        {showApiKey ? <EyeOff className="w-4 h-4" strokeWidth={1.75} /> : <Eye className="w-4 h-4" strokeWidth={1.75} />}
                      </button>
                    </div>
                    {hasKey && (
                      <button
                        type="button"
                        onClick={handleClearAiKey}
                        className="hig-btn-destructive px-3 h-9"
                        title="پاک کردن کلید API"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-3" dir="ltr">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-medium text-[var(--label-secondary)]">Model Name</label>
                    <input
                      type="text"
                      value={modelDraft}
                      onChange={(e) => setModelDraft(e.target.value)}
                      placeholder={activePreset.defaultModel || 'e.g. gpt-4o-mini'}
                      className="w-full hig-input font-mono text-[12px]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-medium text-[var(--label-secondary)]">Base URL</label>
                    <input
                      type="url"
                      value={baseUrlDraft}
                      onChange={(e) => setBaseUrlDraft(e.target.value)}
                      placeholder={activePreset.baseUrl || 'https://api.example.com/v1'}
                      className="w-full hig-input font-mono text-[12px]"
                    />
                  </div>
                </div>

                {activePreset.suggestedModels.length > 0 && (
                  <div className="px-4 pb-3 flex flex-wrap items-center gap-1.5" dir="ltr">
                    <span className="text-[11px] text-[var(--label-tertiary)] font-medium mr-1">Suggested:</span>
                    {activePreset.suggestedModels.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModelDraft(m)}
                        className={`px-2 py-1 rounded-[7px] text-[11px] font-mono transition-colors ${
                          modelDraft === m
                            ? 'bg-[var(--accent-tint)] text-[var(--accent-blue)] font-semibold'
                            : 'bg-[var(--bg-surface-secondary)] text-[var(--label-secondary)] hover:text-[var(--label-primary)]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Inset Grouped Feature Toggles */}
              <div className="hig-inset-group">
                <div className="hig-inset-row">
                  <div>
                    <div className="text-[13px] font-medium text-[var(--label-primary)]">
                      ترجمه یکجای زیرنویس با AI
                    </div>
                    <div className="text-[11px] text-[var(--label-secondary)]">
                      نمایش دکمه ترجمه کل زیرنویس ویدیو در یک درخواست
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={subToggleDraft}
                    onClick={() => setSubToggleDraft((v) => !v)}
                    className={`hig-toggle ${subToggleDraft ? 'is-on' : ''}`}
                    aria-label="دکمه ترجمه یکجای زیرنویس با AI"
                  >
                    <span className="hig-toggle-thumb" />
                  </button>
                </div>
                <div className="hig-inset-row">
                  <div>
                    <div className="text-[13px] font-medium text-[var(--label-primary)]">
                      دکمه‌های تحلیل و فلش‌کارت حرفه‌ای AI
                    </div>
                    <div className="text-[11px] text-[var(--label-secondary)]">
                      کلیک اولیه روی کلمه همیشه از دیکشنری رایگان استفاده می‌کند
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dictToggleDraft}
                    onClick={() => setDictToggleDraft((v) => !v)}
                    className={`hig-toggle ${dictToggleDraft ? 'is-on' : ''}`}
                    aria-label="دکمه‌های تحلیل و فلش‌کارت حرفه‌ای AI"
                  >
                    <span className="hig-toggle-thumb" />
                  </button>
                </div>
              </div>

              {/* Single Primary Action Button */}
              <button
                type="button"
                onClick={handleSaveAndTestAi}
                disabled={aiTesting}
                data-testid="verify-gemini-key-btn"
                className="w-full hig-btn-primary h-10 text-[14px]"
              >
                <Sparkles className="w-4 h-4" strokeWidth={1.75} />
                <span>
                  {aiTesting
                    ? 'در حال ارسال درخواست تست واقعی...'
                    : 'تست واقعی و ذخیره اتصال'}
                </span>
              </button>

              {/* Honest Verification Message */}
              <div
                data-testid="gemini-status-message"
                className={`px-4 py-3 rounded-[12px] text-[13px] font-medium flex flex-wrap items-center justify-between gap-2 ${
                  !hasKey
                    ? 'bg-[var(--status-orange-tint)] text-[var(--status-orange-text)]'
                    : aiCfg.verified
                      ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)]'
                      : aiCfg.lastError
                        ? 'bg-[var(--status-red-tint)] text-[var(--status-red-text)]'
                        : 'bg-[var(--accent-tint)] text-[var(--accent-blue)]'
                }`}
              >
                <span className="leading-relaxed">{aiNotice || aiCfg.statusMessageFa}</span>
                {hasKey && (
                  <span dir="ltr" className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10">
                    {formatAiModelBadge(aiCfg)}
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2 text-[12px] text-[var(--label-secondary)] px-1">
                <ShieldCheck className="w-4 h-4 text-[var(--status-green-text)] shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>
                  کلید شما فقط در مرورگر و اکستنشن خودتان ذخیره می‌شود و درخواست‌ها مستقیم به سرویس انتخابی ارسال می‌شوند.
                </span>
              </div>
            </div>
          )}

          {activeTab === 'sync' && (
            <div className="space-y-5">
              {/* Account & Bridge Section */}
              <div className="hig-inset-group">
                <div className="px-4 py-3 border-b border-[var(--separator)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--label-primary)]">
                    <Mail className="w-4 h-4 text-[var(--accent-blue)]" strokeWidth={1.75} />
                    <span>حساب کاربری و پل اکستنشن</span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                      extensionBridgeConnected
                        ? 'bg-[var(--status-green-tint)] text-[var(--status-green-text)]'
                        : 'bg-[var(--bg-surface-secondary)] text-[var(--label-secondary)]'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${extensionBridgeConnected ? 'bg-[var(--status-green)]' : 'bg-[var(--label-tertiary)]'}`} />
                    {extensionBridgeConnected ? 'اکستنشن متصل است' : 'منتظر اکستنشن'}
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  {!user ? (
                    <>
                      <form onSubmit={handleDirectEmailSubmit} className="space-y-3">
                        <div className="text-[12px] text-[var(--label-secondary)]">
                          ورود سریع با آدرس ایمیل برای همگام‌سازی خودکار با اکستنشن:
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
                            className="hig-input font-mono text-[12px]"
                          />
                          <input
                            type="text"
                            value={nameInput}
                            onChange={(e) => setNameInput(e.target.value)}
                            placeholder="نام نمایشی (اختیاری)"
                            data-testid="direct-name-input"
                            className="hig-input text-[12px]"
                          />
                          <input
                            type="password"
                            dir="ltr"
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder="رمز عبور (اختیاری)"
                            data-testid="direct-password-input"
                            className="hig-input font-mono text-[12px]"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={authLoading}
                          data-testid="direct-email-submit-btn"
                          className="w-full hig-btn-primary h-10 text-[13px]"
                        >
                          <UserPlus className="w-4 h-4" strokeWidth={1.75} />
                          <span>ورود و فعال‌سازی همگام‌سازی</span>
                        </button>
                      </form>

                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={onSignInGoogle}
                        data-testid="modal-google-signin-btn"
                        className="w-full hig-btn-subtle h-9 text-[13px]"
                      >
                        <LogIn className="w-4 h-4" strokeWidth={1.75} />
                        <span>
                          {authLoading ? 'در حال اتصال به گوگل...' : 'ورود با Google Sign-In'}
                        </span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[var(--accent-blue)] text-white font-semibold flex items-center justify-center text-[15px] shrink-0">
                            {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold text-[var(--label-primary)] truncate">
                              {user.displayName || 'کاربر Cunt Academy'}
                            </div>
                            <div dir="ltr" className="text-[12px] font-mono text-[var(--label-secondary)] truncate">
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
                            className="hig-btn-primary h-9 px-3.5 text-[13px]"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} strokeWidth={1.75} />
                            <span>{syncStatus === 'syncing' ? 'در حال سینک...' : 'همگام‌سازی'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={onSignOutGoogle}
                            data-testid="signout-account-btn"
                            className="hig-btn-destructive h-9 px-3 text-[13px]"
                          >
                            <LogOut className="w-3.5 h-3.5" strokeWidth={1.75} />
                            <span>خروج</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[var(--separator)] text-[13px]">
                        <div className="px-3 py-2.5 rounded-[10px] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                          <span className="text-[var(--label-secondary)]">فلش‌کارت‌ها</span>
                          <strong className="text-[var(--label-primary)] font-semibold tabular-nums">{cardsCount}</strong>
                        </div>
                        <div className="px-3 py-2.5 rounded-[10px] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                          <span className="text-[var(--label-secondary)]">جملات ذخیره‌شده</span>
                          <strong className="text-[var(--label-primary)] font-semibold tabular-nums">{sentencesCount}</strong>
                        </div>
                      </div>
                    </>
                  )}

                  {syncError && (
                    <div className="px-3.5 py-2.5 rounded-[10px] bg-[var(--status-red-tint)] text-[var(--status-red-text)] text-[12px]">
                      {syncError}
                    </div>
                  )}
                  {tokenSuccessMsg && (
                    <div className="px-3.5 py-2.5 rounded-[10px] bg-[var(--status-green-tint)] text-[var(--status-green-text)] text-[12px] font-medium">
                      {tokenSuccessMsg}
                    </div>
                  )}
                </div>
              </div>

              {/* Permanent Sync Code */}
              <div className="hig-inset-group">
                <div className="px-4 py-3 border-b border-[var(--separator)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--label-primary)]">
                    <KeyRound className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} />
                    <span>کد همگام‌سازی دائمی</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTokenPaste((prev) => !prev)}
                    className="text-[12px] font-medium text-[var(--accent-blue)] hover:underline"
                  >
                    {showTokenPaste ? 'بستن' : 'وارد کردن کد از اکستنشن'}
                  </button>
                </div>

                <div className="p-4 space-y-3">
                  {user ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        dir="ltr"
                        value={extensionSyncToken}
                        data-testid="extension-sync-token-input"
                        className="flex-1 hig-input font-mono text-[12px] select-all"
                      />
                      <button
                        type="button"
                        onClick={handleCopySyncKey}
                        data-testid="copy-extension-sync-key-btn"
                        className="hig-btn-tinted h-9 px-3.5 text-[13px] shrink-0"
                      >
                        {copiedSyncKey ? <Check className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
                        <span>{copiedSyncKey ? 'کپی شد' : 'کپی کد'}</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-[12px] text-[var(--label-secondary)]">
                      برای تولید کد انتقال خودکار کارت‌ها و تنظیمات AI به اکستنشن، ابتدا وارد شوید.
                    </p>
                  )}

                  {showTokenPaste && (
                    <form onSubmit={handleSyncTokenSubmit} className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        dir="ltr"
                        value={syncTokenInput}
                        onChange={(e) => setSyncTokenInput(e.target.value)}
                        placeholder="Paste sync code from extension..."
                        data-testid="paste-sync-token-input"
                        className="flex-1 hig-input font-mono text-[12px]"
                      />
                      <button
                        type="submit"
                        data-testid="submit-sync-token-btn"
                        className="hig-btn-tinted h-9 px-3.5 text-[13px] shrink-0"
                      >
                        دریافت
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Official Public Domain */}
              <div className="hig-inset-group">
                <div className="px-4 py-3 flex items-center gap-2 border-b border-[var(--separator)] text-[13px] font-semibold text-[var(--label-primary)]">
                  <Globe className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} />
                  <span>آدرس رسمی سایت</span>
                </div>
                <div className="p-4 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    dir="ltr"
                    value={canonicalDomain}
                    data-testid="public-domain-input"
                    className="flex-1 hig-input font-mono text-[12px] text-[var(--accent-blue)] select-all"
                  />
                  <button
                    type="button"
                    onClick={handleCopyDomain}
                    data-testid="copy-public-domain-btn"
                    className="hig-btn-subtle h-9 px-3.5 text-[13px] shrink-0"
                  >
                    {copiedDomain ? <Check className="w-3.5 h-3.5 text-[var(--status-green-text)]" strokeWidth={1.75} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />}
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
