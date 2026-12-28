/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  LeitnerCard,
  SavedSentence,
  LanguageReactorSettings,
  AnkiGrade,
  DEFAULT_LR_SETTINGS,
  INITIAL_SEED_CARDS,
  INITIAL_SAVED_SENTENCES,
  gradeAnkiCard,
  updateCardBackContent,
  computePhrasePumpPipelineCounts,
  computeAnkiDeckCounts,
  groupCardsByVideo,
  DAY_MS,
} from './utils/linguatubeLogic';
import { PlayerSimulatorView } from './components/PlayerSimulatorView';
import { LeitnerCenterView, PortalSubView } from './components/LeitnerCenterView';
import { ExtensionPackageView } from './components/ExtensionPackageView';
import { CloudAccountModal } from './components/CloudAccountModal';
import { BrandLogo } from './components/BrandLogo';
import { DuoPracticeView } from './components/DuoPracticeView';
import { VideoVocabularyView } from './components/VideoVocabularyView';
import {
  auth,
  User,
  AppAccountUser,
  onAuthStateChanged,
  signInWithGoogleAccount,
  signOutGoogleAccount,
  ensureUserProfileDoc,
  upsertCloudCard,
  deleteCloudCard,
  upsertCloudSentence,
  deleteCloudSentence,
  subscribeUserCloudData,
  sanitizeFirestoreId,
  getStoredDirectSession,
  clearStoredDirectSession,
  signInOrRegisterDirectEmailAccount,
  signInWithCloudSyncToken,
  convertExtensionCardToWebCard,
  generateExtensionSyncToken,
} from './firebase';
import {
  PlayCircle,
  Target,
  Layers,
  BookOpen,
  Film,
  Headphones,
  SlidersHorizontal,
  Puzzle,
  Sparkles,
  Cloud,
  Sun,
  Moon,
  Flame,
  Zap,
  Bookmark,
  PanelRightOpen,
  Menu,
  X,
} from 'lucide-react';
import {
  GeminiConnectionConfig,
  loadGeminiConfig,
  setStoredUserGeminiApiKey,
} from './services/geminiService';
import {
  AiProviderConfig,
  formatAiModelBadge,
  hasConfiguredAiKey,
  loadAiProviderConfig,
  sanitizeAiConfigForSync,
  saveAiProviderConfig,
} from './services/aiProviderService';

const CARDS_STORAGE_KEY = 'cunt_academy_cards_v5';
const SENTENCES_STORAGE_KEY = 'cunt_academy_sentences_v5';
const SETTINGS_STORAGE_KEY = 'cunt_academy_settings_v5';

export type MainNavSection =
  | 'media'
  | 'videos'
  | 'duopractice'
  | 'phrasepump'
  | 'saved'
  | 'drills'
  | 'settings'
  | 'extension';

export default function App() {
  const [activeNav, setActiveNav] = useState<MainNavSection>('media');
  const [selectedStudioVideo, setSelectedStudioVideo] = useState<{
    videoId: string;
    videoTitle?: string;
    timestampSec?: number;
  } | null>(null);
  const [initialVideoFilterId, setInitialVideoFilterId] = useState<string | null>(null);
  const [duoTheme, setDuoTheme] = useState<'light' | 'dark'>(() => {
    try {
      const savedTheme = localStorage.getItem('cunt_academy_duo_theme');
      if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
    } catch {
      // ignore
    }
    return 'dark';
  });
  const [userXp, setUserXp] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('cunt_academy_duo_xp');
      return raw ? Number(raw) || 340 : 340;
    } catch {
      return 340;
    }
  });
  const [streakDays] = useState<number>(7);
  const [authUser, setAuthUser] = useState<User | AppAccountUser | null>(() =>
    getStoredDirectSession()
  );
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [cloudModalOpen, setCloudModalOpen] = useState<boolean>(false);
  const [toolbarPopupOpen, setToolbarPopupOpen] = useState<boolean>(false);
  const [popupFlipped, setPopupFlipped] = useState<boolean>(false);
  const [popupBoxFilter, setPopupBoxFilter] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [extensionBridgeConnected, setExtensionBridgeConnected] = useState<boolean>(false);
  const [geminiConfig, setGeminiConfig] = useState<GeminiConnectionConfig>(() =>
    loadGeminiConfig()
  );
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(() => loadAiProviderConfig());
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', duoTheme);
    try {
      localStorage.setItem('cunt_academy_duo_theme', duoTheme);
    } catch {
      // ignore
    }
  }, [duoTheme]);

  const handleEarnXp = (delta: number) => {
    setUserXp((prev) => {
      const next = prev + delta;
      try {
        localStorage.setItem('cunt_academy_duo_xp', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const [settings, setSettings] = useState<LanguageReactorSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_LR_SETTINGS,
          ...parsed,
          wordColors: { ...DEFAULT_LR_SETTINGS.wordColors, ...(parsed.wordColors || {}) },
          subtitlePosition: {
            ...DEFAULT_LR_SETTINGS.subtitlePosition,
            ...(parsed.subtitlePosition || {}),
          },
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_LR_SETTINGS;
  });

  const [cards, setCards] = useState<LeitnerCard[]>(() => {
    try {
      const directSession = getStoredDirectSession();
      const acctKey = directSession
        ? `${CARDS_STORAGE_KEY}_${directSession.uid}`
        : CARDS_STORAGE_KEY;
      const raw = localStorage.getItem(acctKey) || localStorage.getItem(CARDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_SEED_CARDS;
  });

  const [savedSentences, setSavedSentences] = useState<SavedSentence[]>(() => {
    try {
      const directSession = getStoredDirectSession();
      const acctKey = directSession
        ? `${SENTENCES_STORAGE_KEY}_${directSession.uid}`
        : SENTENCES_STORAGE_KEY;
      const raw = localStorage.getItem(acctKey) || localStorage.getItem(SENTENCES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_SAVED_SENTENCES;
  });

  const cardsRef = useRef<LeitnerCard[]>(cards);
  cardsRef.current = cards;
  const sentencesRef = useRef<SavedSentence[]>(savedSentences);
  sentencesRef.current = savedSentences;
  const settingsRef = useRef<LanguageReactorSettings>(settings);
  settingsRef.current = settings;
  const initialCloudSeededRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(CARDS_STORAGE_KEY, JSON.stringify(cards));
      if (authUser?.uid) {
        localStorage.setItem(`${CARDS_STORAGE_KEY}_${authUser.uid}`, JSON.stringify(cards));
      }
    } catch {
      // ignore
    }
  }, [cards, authUser]);

  useEffect(() => {
    try {
      localStorage.setItem(SENTENCES_STORAGE_KEY, JSON.stringify(savedSentences));
      if (authUser?.uid) {
        localStorage.setItem(
          `${SENTENCES_STORAGE_KEY}_${authUser.uid}`,
          JSON.stringify(savedSentences)
        );
      }
    } catch {
      // ignore
    }
  }, [savedSentences, authUser]);

  // Helper to merge extension cards into website state without losing existing cards
  const mergeIncomingExtensionCards = (rawList: Array<Record<string, unknown>>) => {
    if (!Array.isArray(rawList) || rawList.length === 0) return;
    setCards((prev) => {
      const byWord = new Map<string, LeitnerCard>();
      for (const c of prev) {
        byWord.set(c.word.toLowerCase(), c);
      }
      let changed = false;
      for (const raw of rawList) {
        const converted = convertExtensionCardToWebCard(raw);
        if (!converted) continue;
        const key = converted.word.toLowerCase();
        const existing = byWord.get(key);
        if (
          !existing ||
          (converted.lastReviewedAt || 0) > (existing.lastReviewedAt || 0)
        ) {
          byWord.set(key, converted);
          changed = true;
        }
      }
      if (!changed) return prev;
      return Array.from(byWord.values()).sort(
        (a, b) => (b.lastReviewedAt || b.createdAt || 0) - (a.lastReviewedAt || a.createdAt || 0)
      );
    });
  };

  // Real-Time Unified Two-Way Bridge with Browser Extension (`site-bridge.js`) & `#ca_sync=` URL Hash
  useEffect(() => {
    const applyIncomingAiConfig = (incomingAi: unknown, incomingLegacyKey: unknown) => {
      if (incomingAi && typeof incomingAi === 'object') {
        const saved = saveAiProviderConfig(incomingAi as Partial<AiProviderConfig>);
        setAiConfig(saved);
        setGeminiConfig(loadGeminiConfig());
      } else if (typeof incomingLegacyKey === 'string' && incomingLegacyKey.trim()) {
        const cur = loadAiProviderConfig();
        if (!cur.apiKey) {
          const saved = saveAiProviderConfig({
            provider: 'gemini',
            apiKey: incomingLegacyKey.trim(),
            verified: false,
          });
          setAiConfig(saved);
          setGeminiConfig(loadGeminiConfig());
        }
      }
    };

    const consumeHashSyncIfPresent = () => {
      try {
        const hash = window.location.hash || '';
        const match = hash.match(/[#&](?:ca_sync|ext_sync)=([^&]+)/);
        if (match && match[1]) {
          const decoded = JSON.parse(decodeURIComponent(atob(decodeURIComponent(match[1]))));
          if (decoded) {
            if (Array.isArray(decoded.cards)) {
              mergeIncomingExtensionCards(decoded.cards);
            }
            applyIncomingAiConfig(decoded.ac || decoded.aiConfig, decoded.gk || decoded.geminiApiKey);
            if (decoded.email && !authUser) {
              const directUser = signInOrRegisterDirectEmailAccount(
                decoded.email,
                'cunt_academy_default',
                decoded.displayName
              );
              setAuthUser(directUser);
            }
            setSyncStatus('synced');
            window.history.replaceState(
              null,
              '',
              window.location.pathname + window.location.search
            );
          }
        }
      } catch {
        // ignore invalid hash
      }
    };

    consumeHashSyncIfPresent();
    window.addEventListener('hashchange', consumeHashSyncIfPresent);

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.source !== 'CUNT_ACADEMY_EXTENSION') return;
      setExtensionBridgeConnected(true);

      if (data.type === 'EXTENSION_SYNC_PAYLOAD' || data.type === 'EXT_STATE_PUSH') {
        const bag = data.payload && typeof data.payload === 'object' ? data.payload : data;
        const extCards = bag.cards || data.cards;
        const cloudAccount = bag.cloudAccount || data.cloudAccount;
        const incomingAi = bag.aiConfig || data.aiConfig;
        const incomingGeminiKey = bag.geminiApiKey || data.geminiApiKey;

        if (Array.isArray(extCards) && extCards.length > 0) {
          mergeIncomingExtensionCards(extCards);
        }
        applyIncomingAiConfig(incomingAi, incomingGeminiKey);
        if (cloudAccount && cloudAccount.email && !authUser) {
          const directUser = signInOrRegisterDirectEmailAccount(
            cloudAccount.email,
            'cunt_academy_default',
            cloudAccount.displayName
          );
          setAuthUser(directUser);
        }
        setSyncStatus('synced');
      }
    };

    window.addEventListener('message', onMessage);
    window.postMessage(
      {
        source: 'CUNT_ACADEMY_WEBSITE',
        type: 'REQUEST_EXTENSION_SYNC',
      },
      window.location.origin
    );

    return () => {
      window.removeEventListener('hashchange', consumeHashSyncIfPresent);
      window.removeEventListener('message', onMessage);
    };
  }, [authUser]);

  // Push website state changes to extension bridge whenever cards, authUser, or aiConfig updates
  useEffect(() => {
    try {
      const syncAi = sanitizeAiConfigForSync(aiConfig);
      window.postMessage(
        {
          source: 'CUNT_ACADEMY_WEBSITE',
          type: 'PUSH_WEBSITE_STATE',
          cards: cards.slice(0, 250),
          cloudAccount: authUser
            ? {
                uid: authUser.uid,
                email: authUser.email,
                displayName: authUser.displayName,
                syncToken: generateExtensionSyncToken(
                  authUser,
                  cards,
                  aiConfig.provider === 'gemini' ? aiConfig.apiKey : '',
                  syncAi
                ),
              }
            : null,
          geminiApiKey: aiConfig.provider === 'gemini' ? aiConfig.apiKey : '',
          aiConfig: syncAi,
        },
        window.location.origin
      );
    } catch {
      // ignore
    }
  }, [cards, authUser, aiConfig, geminiConfig]);

  // Firebase Auth & Real-Time Firestore Subscription (with fallback to direct client session)
  useEffect(() => {
    let unsubscribeSnapshot: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeSnapshot) {
        unsubscribeSnapshot();
        unsubscribeSnapshot = null;
      }

      if (!user) {
        const directSession = getStoredDirectSession();
        setAuthUser(directSession);
        setAuthLoading(false);
        setSyncStatus(directSession ? 'synced' : 'idle');
        return;
      }

      setAuthUser(user);
      setAuthLoading(false);

      try {
        setSyncStatus('syncing');
        setSyncError(null);
        await ensureUserProfileDoc(user, settingsRef.current);

        unsubscribeSnapshot = subscribeUserCloudData(
          user.uid,
          async (cloudCards) => {
            if (cloudCards.length > 0) {
              setCards(cloudCards);
              setSyncStatus('synced');
            } else if (!initialCloudSeededRef.current[user.uid]) {
              initialCloudSeededRef.current[user.uid] = true;
              const localToPush = cardsRef.current;
              for (const c of localToPush) {
                await upsertCloudCard(user.uid, c);
              }
              setSyncStatus('synced');
            }
          },
          async (cloudSentences) => {
            if (cloudSentences.length > 0) {
              setSavedSentences(cloudSentences);
            } else if (!initialCloudSeededRef.current[`sent_${user.uid}`]) {
              initialCloudSeededRef.current[`sent_${user.uid}`] = true;
              for (const s of sentencesRef.current) {
                await upsertCloudSentence(user.uid, s);
              }
            }
          }
        );
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err instanceof Error ? err.message : String(err));
      }
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeSnapshot) unsubscribeSnapshot();
    };
  }, []);

  const handleSignInGoogle = async () => {
    try {
      setAuthLoading(true);
      setSyncError(null);
      await signInWithGoogleAccount();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/unauthorized-domain')) {
        setSyncError(
          'دامین فعلی در لیست Authorized Domains کنسول Firebase ثبت نشده است. می‌توانید همین حالا از فرم «ثبت‌نام / ورود فوری با جیمیل و رمز عبور» در بالای همین پنجره استفاده کنید تا بدون نیاز به تنظیمات دامین وارد اکانت خود شوید.'
        );
      } else {
        setSyncError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignInDirectEmail = async (
    email: string,
    password: string,
    displayName?: string
  ) => {
    try {
      setAuthLoading(true);
      setSyncError(null);
      const sessionUser = signInOrRegisterDirectEmailAccount(email, password, displayName);
      setAuthUser(sessionUser);
      const savedAcctCards = localStorage.getItem(`${CARDS_STORAGE_KEY}_${sessionUser.uid}`);
      if (savedAcctCards) {
        const parsed = JSON.parse(savedAcctCards);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCards(parsed);
        }
      } else {
        localStorage.setItem(
          `${CARDS_STORAGE_KEY}_${sessionUser.uid}`,
          JSON.stringify(cardsRef.current)
        );
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignInSyncToken = async (token: string) => {
    try {
      setAuthLoading(true);
      setSyncError(null);
      const { user, cloudCards, geminiApiKey, aiConfig: incomingAi } = await signInWithCloudSyncToken(token);
      setAuthUser(user);
      if (incomingAi) {
        const savedAi = saveAiProviderConfig(incomingAi as Partial<AiProviderConfig>);
        setAiConfig(savedAi);
        setGeminiConfig(loadGeminiConfig());
      } else if (geminiApiKey) {
        setStoredUserGeminiApiKey(geminiApiKey);
        const savedAi = saveAiProviderConfig({
          provider: 'gemini',
          apiKey: geminiApiKey,
          verified: false,
        });
        setAiConfig(savedAi);
        setGeminiConfig(loadGeminiConfig());
      }
      if (cloudCards.length > 0) {
        mergeIncomingExtensionCards(
          cloudCards as unknown as Array<Record<string, unknown>>
        );
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      clearStoredDirectSession();
      if (auth.currentUser) {
        await signOutGoogleAccount();
      }
      setAuthUser(null);
      setSyncStatus('idle');
      setSyncError(null);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleForcePushLocalToCloud = async () => {
    try {
      setSyncStatus('syncing');
      setSyncError(null);
      if (authUser) {
        localStorage.setItem(`${CARDS_STORAGE_KEY}_${authUser.uid}`, JSON.stringify(cards));
        localStorage.setItem(
          `${SENTENCES_STORAGE_KEY}_${authUser.uid}`,
          JSON.stringify(savedSentences)
        );
      }
      window.postMessage(
        {
          source: 'CUNT_ACADEMY_WEBSITE',
          type: 'PUSH_WEBSITE_STATE',
          cards: cards.slice(0, 250),
          cloudAccount: authUser
            ? {
                uid: authUser.uid,
                email: authUser.email,
                displayName: authUser.displayName,
              }
            : null,
          geminiApiKey: aiConfig.provider === 'gemini' ? aiConfig.apiKey : '',
          aiConfig: sanitizeAiConfigForSync(aiConfig),
        },
        window.location.origin
      );
      window.postMessage(
        {
          source: 'CUNT_ACADEMY_WEBSITE',
          type: 'REQUEST_EXTENSION_SYNC',
        },
        window.location.origin
      );
      if (auth.currentUser) {
        await ensureUserProfileDoc(auth.currentUser, settings);
        for (const c of cards) {
          await upsertCloudCard(auth.currentUser.uid, c);
        }
        for (const s of savedSentences) {
          await upsertCloudSentence(auth.currentUser.uid, s);
        }
      }
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateSettings = (patch: Partial<LanguageReactorSettings>) => {
    setSettings((prev) => {
      const next: LanguageReactorSettings = {
        ...prev,
        ...patch,
        wordColors: {
          ...prev.wordColors,
          ...(patch.wordColors || {}),
        },
        subtitlePosition: {
          ...prev.subtitlePosition,
          ...(patch.subtitlePosition || {}),
        },
      };
      if (auth.currentUser) {
        ensureUserProfileDoc(auth.currentUser, next).catch(() => {});
      }
      return next;
    });
  };

  const handleSaveCard = (
    cardInput: Partial<LeitnerCard> & { word: string; translationFa: string }
  ) => {
    const cleanWord = cardInput.word.trim().toLowerCase();
    if (!cleanWord) return;
    const now = Date.now();
    const id = sanitizeFirestoreId(
      cardInput.id || `word_${cleanWord.replace(/[^a-z0-9]/gi, '_')}`,
      'word'
    );

    setCards((prev) => {
      const existing = prev.find((c) => c.id === id || c.word.toLowerCase() === cleanWord);
      const status = cardInput.status || (cardInput.box === 6 ? 'known' : 'learning');
      const box = status === 'known' ? 6 : cardInput.box ?? 1;
      const pumpStage =
        status === 'known' || box >= 5
          ? 'learned'
          : status === 'ignored'
            ? 'ignored'
            : box >= 2
              ? 'learning_now'
              : 'marked';

      const newCard: LeitnerCard = {
        id: existing ? existing.id : id,
        word: cleanWord,
        lemma: cardInput.lemma || existing?.lemma || cleanWord,
        isPhrase: cardInput.isPhrase ?? /\s+/.test(cleanWord),
        status,
        pumpStage,
        ankiState: status === 'known' ? 'review' : existing?.ankiState || 'new',
        intervalDays: status === 'known' ? 30 : existing?.intervalDays ?? 0,
        learningStep: existing?.learningStep ?? 0,
        customNotesFa:
          cardInput.customNotesFa !== undefined ? cardInput.customNotesFa : existing?.customNotesFa,
        cefr: cardInput.cefr || existing?.cefr || 'B1',
        freqTag: cardInput.freqTag || existing?.freqTag || 'tag 2k',
        rank: cardInput.rank ?? existing?.rank ?? 2200,
        phonetic: cardInput.phonetic || (existing ? existing.phonetic : `/${cleanWord}/`),
        translationFa: cardInput.translationFa,
        miniMeaningsFa: cardInput.miniMeaningsFa || (existing ? existing.miniMeaningsFa : []),
        aiExplanationFa: cardInput.aiExplanationFa || (existing ? existing.aiExplanationFa : ''),
        aiCard: cardInput.aiCard !== undefined ? cardInput.aiCard : existing?.aiCard,
        posEntries: cardInput.posEntries || (existing ? existing.posEntries : []),
        englishDefinition:
          cardInput.englishDefinition || (existing ? existing.englishDefinition : ''),
        tatoebaExamples:
          cardInput.tatoebaExamples || (existing ? existing.tatoebaExamples : []),
        contextSentenceEn:
          cardInput.contextSentenceEn || (existing ? existing.contextSentenceEn : ''),
        contextSentenceFa:
          cardInput.contextSentenceFa || (existing ? existing.contextSentenceFa : ''),
        videoId: cardInput.videoId || 'ai-image-gen-2026',
        videoTitle: cardInput.videoTitle || 'YouTube Dual-Subtitle Video',
        videoTimestampSec: cardInput.videoTimestampSec ?? 0,
        box,
        nextReviewAt: status === 'known' ? now + 30 * DAY_MS : now - 1000,
        lastReviewedAt: now,
        reviewCount: existing ? existing.reviewCount : 0,
        lapseCount: existing ? existing.lapseCount : 0,
        easeFactor: existing ? existing.easeFactor : 2.5,
        createdAt: existing ? existing.createdAt : now,
      };

      if (auth.currentUser) {
        upsertCloudCard(auth.currentUser.uid, newCard).catch(() => {});
      }

      if (existing) {
        return prev.map((c) => (c.id === existing.id ? newCard : c));
      }
      return [newCard, ...prev];
    });
  };

  const handleUpdateCardBack = (
    cardId: string,
    patch: {
      translationFa?: string;
      customNotesFa?: string;
      contextSentenceEn?: string;
      contextSentenceFa?: string;
      aiExplanationFa?: string;
      miniMeaningsFa?: string[];
      posEntries?: LeitnerCard['posEntries'];
      tatoebaExamples?: LeitnerCard['tatoebaExamples'];
      englishDefinition?: string;
      phonetic?: string;
      cefr?: string;
      lemma?: string;
      aiCard?: LeitnerCard['aiCard'];
    }
  ) => {
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const updated = updateCardBackContent(c, patch);
        if (auth.currentUser) {
          upsertCloudCard(auth.currentUser.uid, updated).catch(() => {});
        }
        return updated;
      })
    );
  };

  const handleUpdateCardStatus = (
    cardId: string,
    status: 'learning' | 'known' | 'ignored'
  ) => {
    const now = Date.now();
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const nextBox = status === 'known' ? 6 : 1;
        const updated: LeitnerCard = {
          ...c,
          status,
          box: nextBox,
          ankiState: status === 'known' ? 'review' : 'new',
          intervalDays: status === 'known' ? 30 : 0,
          pumpStage:
            status === 'known' ? 'learned' : status === 'ignored' ? 'ignored' : 'marked',
          nextReviewAt: status === 'known' ? now + 30 * DAY_MS : now - 1000,
        };
        if (auth.currentUser) {
          upsertCloudCard(auth.currentUser.uid, updated).catch(() => {});
        }
        return updated;
      })
    );
  };

  const handleSaveSentence = (sentenceInput: Omit<SavedSentence, 'id' | 'createdAt'>) => {
    setSavedSentences((prev) => {
      const exists = prev.some((s) => s.sentenceEn === sentenceInput.sentenceEn);
      if (exists) return prev;
      const newEntry: SavedSentence = {
        ...sentenceInput,
        id: `sent_${Date.now()}`,
        createdAt: Date.now(),
      };
      if (auth.currentUser) {
        upsertCloudSentence(auth.currentUser.uid, newEntry).catch(() => {});
      }
      return [newEntry, ...prev];
    });
  };

  const handleDeleteSentence = (sentenceId: string) => {
    setSavedSentences((prev) => prev.filter((s) => s.id !== sentenceId));
    if (auth.currentUser) {
      deleteCloudSentence(auth.currentUser.uid, sentenceId).catch(() => {});
    }
  };

  const handleGradeCard = (cardId: string, grade: AnkiGrade) => {
    setCards((prev) =>
      prev.map((c) => {
        if (c.id !== cardId) return c;
        const graded = gradeAnkiCard(c, grade, Date.now());
        if (auth.currentUser) {
          upsertCloudCard(auth.currentUser.uid, graded).catch(() => {});
        }
        return graded;
      })
    );
  };

  const handleDeleteCard = (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
    if (auth.currentUser) {
      deleteCloudCard(auth.currentUser.uid, cardId).catch(() => {});
    }
  };

  const handleBulkImport = (imported: LeitnerCard[]) => {
    const now = Date.now();
    const valid = imported
      .filter((item) => item && item.word && item.translationFa)
      .map((item) => ({
        ...item,
        id: sanitizeFirestoreId(
          item.id || `word_${String(item.word).toLowerCase().replace(/[^a-z0-9]/gi, '_')}`,
          'word'
        ),
        box: Number(item.box) || 1,
        nextReviewAt: Number(item.nextReviewAt) || now - 1000,
      }));
    if (valid.length > 0) {
      setCards(valid);
      if (auth.currentUser) {
        for (const c of valid) {
          upsertCloudCard(auth.currentUser.uid, c).catch(() => {});
        }
      }
    }
  };

  const pipelineCounts = computePhrasePumpPipelineCounts(cards);
  const ankiCounts = computeAnkiDeckCounts(cards);
  const videoGroupsCount = groupCardsByVideo(cards, savedSentences).length;

  const portalSubView: PortalSubView =
    activeNav === 'saved'
      ? 'saved'
      : activeNav === 'drills'
        ? 'drills'
        : activeNav === 'settings'
          ? 'settings'
          : 'phrasepump';

  return (
    <div
      dir="ltr"
      data-theme={duoTheme}
      className="min-h-screen duo-surface-main flex"
    >
      {/* MOBILE SIDEBAR BACKDROP */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* RESPONSIVE SIDEBAR NAVIGATION */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 lg:w-60 shrink-0 duo-surface-main border-r duo-border-color flex flex-col justify-between p-4 select-none transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-4">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-1.5 py-1">
            <div
              onClick={() => {
                setActiveNav('media');
                setMobileNavOpen(false);
              }}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <BrandLogo size={38} showWordmark={true} subtitle="YouTube AI Studio" />
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden duo-btn duo-btn-neutral p-1.5"
              aria-label="بستن منو"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Account & Extension Status Card */}
          <button
            type="button"
            data-testid="sidebar-cloud-account-btn"
            onClick={() => setCloudModalOpen(true)}
            className={`w-full text-left p-2.5 rounded-xl border transition-colors ${
              authUser
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'duo-surface-secondary duo-border-color hover:border-indigo-400/50'
            }`}
          >
            {authUser ? (
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-xs shrink-0">
                  {(authUser.displayName || authUser.email || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-emerald-500 truncate">
                    اکانت متصل است
                  </div>
                  <div className="text-[10px] font-mono duo-text-muted truncate">
                    {authUser.email}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-0.5" dir="rtl">
                <div className="text-xs font-bold flex items-center justify-between duo-text-main">
                  <span className="inline-flex items-center gap-1.5">
                    <Cloud className="w-3.5 h-3.5 text-indigo-500" />
                    ورود و سینک
                  </span>
                  <span className="text-[10px] text-emerald-500 font-semibold">رایگان</span>
                </div>
                <div className="text-[10px] duo-text-muted">
                  همگام‌سازی کارت‌ها و کلید AI
                </div>
              </div>
            )}
          </button>

          {/* Main Navigation */}
          <nav className="space-y-1">
            <button
              type="button"
              data-testid="nav-media"
              onClick={() => setActiveNav('media')}
              className={`duo-nav-item ${activeNav === 'media' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <PlayCircle className="w-4 h-4 shrink-0" />
                <span>ویدیو و زیرنویس</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-duopractice"
              onClick={() => setActiveNav('duopractice')}
              className={`duo-nav-item ${activeNav === 'duopractice' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Target className="w-4 h-4 shrink-0" />
                <span>تمرین تعاملی</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-phrasepump"
              onClick={() => setActiveNav('phrasepump')}
              className={`duo-nav-item ${activeNav === 'phrasepump' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 shrink-0" />
                <span>فلش‌کارت Anki</span>
              </span>
              <span
                data-testid="sidebar-anki-due-badge"
                className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 font-mono text-[10px] font-bold"
              >
                {ankiCounts.totalDueToday}
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-saved"
              onClick={() => setActiveNav('saved')}
              className={`duo-nav-item ${activeNav === 'saved' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>بانک لغات ({cards.length})</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-videos"
              onClick={() => setActiveNav('videos')}
              className={`duo-nav-item ${activeNav === 'videos' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Film className="w-4 h-4 shrink-0" />
                <span>لغات بر اساس ویدیو</span>
              </span>
              <span
                data-testid="sidebar-videos-count-badge"
                className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-500 font-mono text-[10px] font-bold"
              >
                {videoGroupsCount}
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-drills"
              onClick={() => setActiveNav('drills')}
              className={`duo-nav-item ${activeNav === 'drills' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Headphones className="w-4 h-4 shrink-0" />
                <span>شنیداری و دیکته</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-settings"
              onClick={() => setActiveNav('settings')}
              className={`duo-nav-item ${activeNav === 'settings' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>تنظیمات زیرنویس</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-extension"
              onClick={() => setActiveNav('extension')}
              className={`duo-nav-item ${activeNav === 'extension' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Puzzle className="w-4 h-4 shrink-0" />
                <span>اکستنشن یوتیوب</span>
              </span>
            </button>
          </nav>
        </div>

        {/* Bottom Extension Status Strip */}
        <div className="pt-3 border-t duo-border-color space-y-2">
          <div
            className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex items-center justify-between ${
              extensionBridgeConnected
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500'
                : 'duo-surface-secondary duo-border-color duo-text-muted'
            }`}
          >
            <span>پل اکستنشن</span>
            <span>{extensionBridgeConnected ? 'متصل' : 'آفلاین'}</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('extension')}
            className="duo-btn duo-btn-neutral w-full py-2 px-3 text-xs"
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span>راهنمای نصب اکستنشن</span>
          </button>
        </div>
      </aside>

      {/* MAIN VIEWPORT CONTENT */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP STUDIO HEADER */}
        <header className="px-3.5 sm:px-6 py-3 duo-surface-main border-b duo-border-color flex flex-wrap items-center justify-between gap-2.5 relative z-30">
          {/* Left: Mobile Menu + Clean Stats */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden duo-btn duo-btn-neutral p-1.5"
              aria-label="باز کردن منو"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div
              data-testid="duo-stat-streak"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg duo-surface-secondary border duo-border-color font-semibold"
              title="روزهای متوالی تمرین"
            >
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span className="tabular-nums">{streakDays}</span>
              <span className="duo-text-muted">روز</span>
            </div>

            <button
              type="button"
              data-testid="duo-stat-gems"
              onClick={() => setActiveNav('saved')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg duo-surface-secondary border duo-border-color font-semibold hover:border-indigo-400/50 transition-colors"
              title="تعداد لغات ذخیره‌شده"
            >
              <Bookmark className="w-3.5 h-3.5 text-sky-500" />
              <span className="tabular-nums">{cards.length}</span>
              <span className="duo-text-muted">لغت</span>
            </button>

            <button
              type="button"
              data-testid="duo-stat-xp"
              onClick={() => setActiveNav('duopractice')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg duo-surface-secondary border duo-border-color font-semibold hover:border-indigo-400/50 transition-colors"
              title="امتیاز تجربه (XP)"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-500" />
              <span className="tabular-nums">{userXp} XP</span>
            </button>
          </div>

          {/* Right: Actions + Honest AI Badge + Toolbar Popup + Account + Theme */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              data-testid="header-start-duo-practice-btn"
              onClick={() => setActiveNav('duopractice')}
              className="duo-btn duo-btn-green px-3 py-1.5 text-xs"
            >
              <Target className="w-3.5 h-3.5" />
              <span>شروع تمرین</span>
            </button>

            <button
              type="button"
              data-testid="header-gemini-status-btn"
              onClick={() => setCloudModalOpen(true)}
              className={`duo-btn px-3 py-1.5 text-xs ${
                hasConfiguredAiKey(aiConfig) && aiConfig.verified
                  ? 'duo-btn-purple'
                  : 'duo-btn-neutral'
              }`}
              title="تنظیم پرووایدر و کلید API هوش مصنوعی دلخواه"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span dir="ltr">
                {hasConfiguredAiKey(aiConfig)
                  ? formatAiModelBadge(aiConfig)
                  : 'تنظیمات AI'}
              </span>
            </button>

            <button
              type="button"
              data-testid="header-toolbar-popup-btn"
              onClick={() => {
                setToolbarPopupOpen((prev) => !prev);
                setPopupFlipped(false);
              }}
              className="duo-btn duo-btn-neutral px-3 py-1.5 text-xs"
              title="پیش‌نمایش پاپ‌آپ لایتنر"
            >
              <PanelRightOpen className="w-3.5 h-3.5" />
              <span>لایتنر ({ankiCounts.totalDueToday})</span>
            </button>

            <button
              type="button"
              data-testid="header-cloud-account-btn"
              onClick={() => setCloudModalOpen(true)}
              className={`duo-btn px-3 py-1.5 text-xs ${
                authUser ? 'duo-btn-green' : 'duo-btn-neutral'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span className="max-w-[140px] truncate">
                {authUser ? authUser.email : 'ورود / سینک'}
              </span>
            </button>

            <button
              type="button"
              data-testid="duo-theme-toggle-btn"
              onClick={() => setDuoTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="duo-btn duo-btn-neutral p-1.5"
              title={duoTheme === 'light' ? 'تغییر به تم تاریک' : 'تغییر به تم روشن'}
              aria-label="تغییر تم"
            >
              {duoTheme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          {/* COMPACT BROWSER TOOLBAR LEITNER POPUP WIDGET IN TOP-RIGHT CORNER */}
          {toolbarPopupOpen && (() => {
            const activeDeck = cards.filter((c) => c.status !== 'ignored');
            const filteredDeck =
              popupBoxFilter === 0
                ? activeDeck.filter((c) => c.box < 6)
                : activeDeck.filter((c) => c.box === popupBoxFilter);
            const dueDeck = filteredDeck.filter((c) => c.nextReviewAt <= Date.now() || c.box === 1);
            const currentPopupCard = dueDeck[0] || filteredDeck[0] || null;

            return (
              <div
                data-testid="toolbar-leitner-popup-drawer"
                dir="rtl"
                className="fixed top-16 right-6 z-50 w-[395px] duo-card overflow-hidden flex flex-col"
              >
                {/* Popup Header */}
                <div className="px-4 py-3 duo-surface-secondary border-b-2 duo-border-color flex items-center justify-between">
                  <div className="flex items-center gap-2" dir="ltr">
                    <BrandLogo size={28} />
                    <div>
                      <div className="text-[10px] font-black tracking-widest text-[#1CB0F6]">
                        CUNT ACADEMY
                      </div>
                      <div className="text-xs font-extrabold">Leitner &amp; Anki Popup</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-xl bg-[#58CC02] text-white text-[10px] font-black">
                      {authUser ? '☁ سینک فعال' : '☁ آماده سینک'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setToolbarPopupOpen(false)}
                      className="duo-btn duo-btn-neutral w-7 h-7 text-xs font-black"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Anki Counters Strip */}
                <div className="grid grid-cols-4 gap-2 p-3 duo-surface-secondary border-b-2 duo-border-color text-center">
                  <div className="p-1.5 rounded-xl duo-surface-main border-2 duo-border-color">
                    <div className="text-xs font-black font-mono text-[#1CB0F6]">{ankiCounts.newCount}</div>
                    <div className="text-[9px] font-bold duo-text-muted">جدید (New)</div>
                  </div>
                  <div className="p-1.5 rounded-xl duo-surface-main border-2 duo-border-color">
                    <div className="text-xs font-black font-mono text-[#FF9600]">{ankiCounts.learningCount}</div>
                    <div className="text-[9px] font-bold duo-text-muted">در حال یادگیری</div>
                  </div>
                  <div className="p-1.5 rounded-xl duo-surface-main border-2 duo-border-color">
                    <div className="text-xs font-black font-mono text-[#58CC02]">{ankiCounts.reviewDueCount}</div>
                    <div className="text-[9px] font-bold duo-text-muted">مرور امروز</div>
                  </div>
                  <div className="p-1.5 rounded-xl duo-surface-main border-2 duo-border-color">
                    <div className="text-xs font-black font-mono text-[#CE82FF]">{pipelineCounts.learnedCount}</div>
                    <div className="text-[9px] font-bold duo-text-muted">تثبیت‌شده ★</div>
                  </div>
                </div>

                {/* 5-Box Leitner Mini Filter Chips */}
                <div className="px-3 py-2 duo-surface-main border-b-2 duo-border-color flex items-center gap-1.5 overflow-x-auto">
                  {[
                    { box: 0, label: `همه (${activeDeck.length})` },
                    { box: 1, label: 'جعبه ۱' },
                    { box: 2, label: 'جعبه ۲' },
                    { box: 3, label: 'جعبه ۳' },
                    { box: 4, label: 'جعبه ۴' },
                    { box: 5, label: 'جعبه ۵' },
                  ].map((item) => (
                    <button
                      key={item.box}
                      type="button"
                      onClick={() => {
                        setPopupBoxFilter(item.box);
                        setPopupFlipped(false);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black whitespace-nowrap border-2 transition-colors ${
                        popupBoxFilter === item.box
                          ? 'bg-[#1CB0F6] border-[#1899D6] text-white'
                          : 'duo-surface-secondary duo-border-color'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Compact Flashcard Area */}
                <div className="p-3.5 space-y-3 duo-surface-main max-h-[380px] overflow-y-auto">
                  {currentPopupCard ? (
                    <div className="p-4 rounded-2xl duo-surface-secondary border-2 border-b-4 duo-border-color space-y-3">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#CE82FF] text-white font-black">
                          جعبه {currentPopupCard.box} لایتنر
                        </span>
                        <span dir="ltr" className="font-mono font-bold duo-text-muted">
                          {currentPopupCard.cefr} • {currentPopupCard.freqTag}
                        </span>
                      </div>

                      <div className="text-center py-2" dir="ltr">
                        <div className="text-xl font-black">{currentPopupCard.word}</div>
                        <div className="text-xs font-mono duo-text-muted">{currentPopupCard.phonetic}</div>
                      </div>

                      {currentPopupCard.contextSentenceEn && (
                        <div
                          dir="ltr"
                          className="p-2.5 rounded-xl duo-surface-main border-2 duo-border-color text-xs font-bold text-center"
                        >
                          {currentPopupCard.contextSentenceEn}
                        </div>
                      )}

                      {!popupFlipped ? (
                        <button
                          type="button"
                          data-testid="popup-show-answer-btn"
                          onClick={() => setPopupFlipped(true)}
                          className="duo-btn duo-btn-blue w-full py-2.5 text-xs"
                        >
                          👁 نمایش پشت کارت (معانی کامل + جملات کاربردی)
                        </button>
                      ) : (
                        <div className="space-y-2.5 pt-2 border-t-2 duo-border-color">
                          <div className="text-center text-base font-black text-[#58CC02]">
                            {currentPopupCard.translationFa}
                          </div>

                          {/* Multi-POS Meanings on Popup Card Back */}
                          {currentPopupCard.posEntries && currentPopupCard.posEntries.length > 0 && (
                            <div className="p-2.5 rounded-xl duo-surface-main border-2 duo-border-color space-y-1 text-[11px]">
                              <div className="font-black text-[#1CB0F6] text-[10px]">
                                📚 معانی مختلف به تفکیک نقش دستوری:
                              </div>
                              {currentPopupCard.posEntries.map((pe, idx) => (
                                <div key={idx} className="flex items-baseline justify-between gap-2">
                                  <span className="font-bold">{pe.terms.join('، ')}</span>
                                  <span dir="ltr" className="font-mono text-[10px] text-[#58CC02] font-black">
                                    {pe.pos}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {currentPopupCard.aiExplanationFa && (
                            <div className="p-2.5 rounded-xl duo-surface-main border-2 duo-border-color text-[11px] font-bold leading-relaxed">
                              ✨ {currentPopupCard.aiExplanationFa}
                            </div>
                          )}

                          {/* Usage Example Sentences at Bottom of Popup Card Back */}
                          {(currentPopupCard.contextSentenceFa ||
                            (currentPopupCard.tatoebaExamples &&
                              currentPopupCard.tatoebaExamples.length > 0)) && (
                            <div className="p-2.5 rounded-xl duo-surface-main border-2 duo-border-color space-y-1.5 text-[11px]">
                              <div className="font-black text-[#CE82FF] text-[10px]">
                                💬 جملات نمونه کاربردی با این معنی:
                              </div>
                              {currentPopupCard.contextSentenceEn && (
                                <div className="space-y-0.5">
                                  <div dir="ltr" className="text-left font-bold text-[10.5px]">
                                    • &ldquo;{currentPopupCard.contextSentenceEn}&rdquo;
                                  </div>
                                  {currentPopupCard.contextSentenceFa && (
                                    <div className="text-[#FF9600] font-bold text-[10.5px]">
                                      {currentPopupCard.contextSentenceFa}
                                    </div>
                                  )}
                                </div>
                              )}
                              {currentPopupCard.tatoebaExamples?.slice(0, 2).map((ex, i) => (
                                <div key={i} className="space-y-0.5 pt-1 border-t duo-border-color">
                                  <div dir="ltr" className="text-left font-bold text-[10.5px]">
                                    • &ldquo;{ex.en}&rdquo;
                                  </div>
                                  {ex.fa && (
                                    <div className="text-[#FF9600] font-bold text-[10.5px]">
                                      {ex.fa}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="grid grid-cols-4 gap-1.5" dir="ltr">
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'again');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn duo-btn-red py-1.5 text-[10px]"
                            >
                              Again &lt;10m
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'hard');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn duo-btn-orange py-1.5 text-[10px]"
                            >
                              Hard 1d
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'good');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn duo-btn-green py-1.5 text-[10px]"
                            >
                              Good 4d
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'easy');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn duo-btn-blue py-1.5 text-[10px]"
                            >
                              Easy 7d
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 text-center text-xs font-bold duo-text-muted">
                      تمام کارت‌های این جعبه مرور شده‌اند!
                    </div>
                  )}
                </div>

                {/* Bottom Direct Website Link & Full Portal Footer */}
                <div className="p-3 duo-surface-secondary border-t-2 duo-border-color flex items-center gap-2">
                  <a
                    href="https://cunt-academy.netlify.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="popup-direct-website-link"
                    className="duo-btn duo-btn-green flex-1 py-2 px-3 text-[11px] text-center"
                  >
                    🌐 ورود مستقیم به سایت اصلی Cunt Academy ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setToolbarPopupOpen(false);
                      setActiveNav('phrasepump');
                    }}
                    className="duo-btn duo-btn-neutral py-2 px-3 text-[11px]"
                  >
                    🪭 پنل کامل
                  </button>
                </div>
              </div>
            );
          })()}
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-3.5 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'media' && (
            <PlayerSimulatorView
              cards={cards}
              savedSentences={savedSentences}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onSaveCard={handleSaveCard}
              onUpdateCardBack={handleUpdateCardBack}
              onSaveSentence={handleSaveSentence}
              onOpenPhrasePump={() => setActiveNav('phrasepump')}
              onOpenSettingsPage={() => setActiveNav('settings')}
              selectedStudioVideo={selectedStudioVideo}
              onOpenVideoVocabulary={(vidId) => {
                setInitialVideoFilterId(vidId);
                setActiveNav('videos');
              }}
            />
          )}

          {activeNav === 'videos' && (
            <VideoVocabularyView
              cards={cards}
              savedSentences={savedSentences}
              selectedVideoId={initialVideoFilterId}
              onSelectVideoId={(vidId) => setInitialVideoFilterId(vidId)}
              onOpenVideoInStudio={(videoId, videoTitle, timestampSec) => {
                setSelectedStudioVideo({ videoId, videoTitle, timestampSec });
                setActiveNav('media');
              }}
              onStartDuoPractice={() => setActiveNav('duopractice')}
              onGradeCard={handleGradeCard}
              onUpdateCardStatus={handleUpdateCardStatus}
              onUpdateCardBack={handleUpdateCardBack}
              onDeleteCard={handleDeleteCard}
            />
          )}

          {activeNav === 'duopractice' && (
            <DuoPracticeView
              cards={cards}
              onGradeCard={handleGradeCard}
              onEarnXp={handleEarnXp}
              onExit={() => setActiveNav('media')}
            />
          )}

          {(activeNav === 'phrasepump' ||
            activeNav === 'saved' ||
            activeNav === 'drills' ||
            activeNav === 'settings') && (
            <LeitnerCenterView
              activeSubView={portalSubView}
              onChangeSubView={(sub) => setActiveNav(sub)}
              cards={cards}
              savedSentences={savedSentences}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onGradeCard={handleGradeCard}
              onUpdateCardBack={handleUpdateCardBack}
              onUpdateCardStatus={handleUpdateCardStatus}
              onDeleteCard={handleDeleteCard}
              onDeleteSentence={handleDeleteSentence}
              onAddCard={handleSaveCard}
              onBulkImport={handleBulkImport}
            />
          )}

          {activeNav === 'extension' && (
            <ExtensionPackageView
              user={authUser}
              onOpenCloudModal={() => setCloudModalOpen(true)}
              onSignInGoogle={handleSignInGoogle}
            />
          )}
        </main>
      </div>

      {/* Cloud Account, Google Login, Universal BYO AI & Public Domain Modal */}
      <CloudAccountModal
        isOpen={cloudModalOpen}
        onClose={() => setCloudModalOpen(false)}
        user={authUser}
        cards={cards}
        authLoading={authLoading}
        syncStatus={syncStatus}
        syncError={syncError}
        cardsCount={cards.length}
        sentencesCount={savedSentences.length}
        extensionBridgeConnected={extensionBridgeConnected}
        onSignInGoogle={handleSignInGoogle}
        onSignInDirectEmail={handleSignInDirectEmail}
        onSignInSyncToken={handleSignInSyncToken}
        onSignOutGoogle={handleSignOutGoogle}
        onForcePushLocalToCloud={handleForcePushLocalToCloud}
        onGeminiConfigChange={(cfg) => setGeminiConfig(cfg)}
        onAiConfigChange={(cfg) => setAiConfig(cfg)}
      />
    </div>
  );
}
