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
import { StudyRoomHome } from './components/StudyRoomHome';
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
const DELETED_CARDS_STORAGE_KEY = 'linguatube_deleted_cards_v1';
const DELETED_SENTENCES_STORAGE_KEY = 'linguatube_deleted_sentences_v1';
const MAX_TOMBSTONES = 1000;
const TOMBSTONE_TTL_MS = 90 * DAY_MS;

function canonicalDeletionKey(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^word_+/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pruneTombstones(rawMap: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!rawMap || typeof rawMap !== 'object') return out;
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  const entries = Object.entries(rawMap as Record<string, unknown>)
    .filter(([k, ts]) => Boolean(k) && Number(ts) > cutoff)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, MAX_TOMBSTONES);
  for (const [k, ts] of entries) {
    out[k] = Number(ts);
  }
  return out;
}

function getCardAliasKeys(card: { id?: string; word?: string }): string[] {
  const set = new Set<string>();
  const idRaw = String(card.id || '').trim().toLowerCase();
  const wordRaw = String(card.word || '').trim().toLowerCase();
  const idNorm = canonicalDeletionKey(idRaw);
  const wordNorm = canonicalDeletionKey(wordRaw);
  if (idRaw) set.add(idRaw);
  if (wordRaw) {
    set.add(wordRaw);
    set.add(`word_${wordRaw.replace(/[^a-z0-9]/gi, '_')}`);
  }
  if (idNorm) set.add(idNorm);
  if (wordNorm) set.add(wordNorm);
  return Array.from(set);
}

function getMatchingTombstoneTs(
  item: { id?: string; word?: string },
  tombstones: Record<string, number>
): number {
  let maxTs = 0;
  for (const key of getCardAliasKeys(item)) {
    const ts = Number(tombstones[key] || 0);
    if (ts > maxTs) maxTs = ts;
  }
  return maxTs;
}

function getCardTimestamp(card: { lastReviewedAt?: number; createdAt?: number }): number {
  return Math.max(Number(card.lastReviewedAt || 0), Number(card.createdAt || 0));
}

export type MainNavSection =
  | 'room'
  | 'media'
  | 'videos'
  | 'duopractice'
  | 'phrasepump'
  | 'saved'
  | 'drills'
  | 'settings'
  | 'extension';

export default function App() {
  const [activeNav, setActiveNav] = useState<MainNavSection>('room');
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
  const [deleteToast, setDeleteToast] = useState<string | null>(null);
  const deleteToastTimerRef = useRef<number | null>(null);

  const showDeleteToast = (msg: string) => {
    setDeleteToast(msg);
    if (deleteToastTimerRef.current) {
      window.clearTimeout(deleteToastTimerRef.current);
    }
    deleteToastTimerRef.current = window.setTimeout(() => {
      setDeleteToast(null);
      deleteToastTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', duoTheme);
    document.documentElement.classList.toggle('dark', duoTheme === 'dark');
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
        if (Array.isArray(parsed)) return parsed;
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
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_SAVED_SENTENCES;
  });

  const [deletedCards, setDeletedCards] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(DELETED_CARDS_STORAGE_KEY);
      return raw ? pruneTombstones(JSON.parse(raw)) : {};
    } catch {
      return {};
    }
  });

  const [deletedSentences, setDeletedSentences] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(DELETED_SENTENCES_STORAGE_KEY);
      return raw ? pruneTombstones(JSON.parse(raw)) : {};
    } catch {
      return {};
    }
  });

  const cardsRef = useRef<LeitnerCard[]>(cards);
  cardsRef.current = cards;
  const sentencesRef = useRef<SavedSentence[]>(savedSentences);
  sentencesRef.current = savedSentences;
  const settingsRef = useRef<LanguageReactorSettings>(settings);
  settingsRef.current = settings;
  const deletedCardsRef = useRef<Record<string, number>>(deletedCards);
  deletedCardsRef.current = deletedCards;
  const deletedSentencesRef = useRef<Record<string, number>>(deletedSentences);
  deletedSentencesRef.current = deletedSentences;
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

  useEffect(() => {
    try {
      localStorage.setItem(DELETED_CARDS_STORAGE_KEY, JSON.stringify(deletedCards));
    } catch {
      // ignore
    }
  }, [deletedCards]);

  useEffect(() => {
    try {
      localStorage.setItem(DELETED_SENTENCES_STORAGE_KEY, JSON.stringify(deletedSentences));
    } catch {
      // ignore
    }
  }, [deletedSentences]);

  // Helper to merge extension cards & deletion tombstones without resurrecting deleted cards
  const mergeIncomingExtensionCards = (
    rawList: Array<Record<string, unknown>> | undefined,
    incomingDeletedMap?: Record<string, unknown>
  ) => {
    const mergedDeleted = pruneTombstones(deletedCardsRef.current);
    let tombstonesChanged = false;
    if (incomingDeletedMap && typeof incomingDeletedMap === 'object') {
      for (const [rawKey, rawTs] of Object.entries(incomingDeletedMap)) {
        const ts = Number(rawTs || 0);
        if (!ts) continue;
        const lowerKey = rawKey.trim().toLowerCase();
        const normKey = canonicalDeletionKey(rawKey);
        if (lowerKey && ts > (mergedDeleted[lowerKey] || 0)) {
          mergedDeleted[lowerKey] = ts;
          tombstonesChanged = true;
        }
        if (normKey && ts > (mergedDeleted[normKey] || 0)) {
          mergedDeleted[normKey] = ts;
          tombstonesChanged = true;
        }
      }
    }
    const finalDeleted = pruneTombstones(mergedDeleted);
    if (tombstonesChanged) {
      deletedCardsRef.current = finalDeleted;
      setDeletedCards(finalDeleted);
    }

    const hasIncomingCards = Array.isArray(rawList) && rawList.length > 0;
    if (!hasIncomingCards && !tombstonesChanged) return;

    setCards((prev) => {
      const byWord = new Map<string, LeitnerCard>();
      let changed = false;

      for (const c of prev) {
        const tombTs = getMatchingTombstoneTs(c, finalDeleted);
        if (tombTs > 0 && tombTs >= getCardTimestamp(c)) {
          changed = true;
          if (auth.currentUser) {
            deleteCloudCard(auth.currentUser.uid, c.id).catch(() => {});
          }
          continue;
        }
        byWord.set(c.word.toLowerCase(), c);
      }

      if (hasIncomingCards && rawList) {
        for (const raw of rawList) {
          const converted = convertExtensionCardToWebCard(raw);
          if (!converted) continue;
          const tombTs = getMatchingTombstoneTs(converted, finalDeleted);
          const incomingTs = getCardTimestamp(converted);
          if (tombTs > 0 && tombTs >= incomingTs) {
            continue;
          }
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

      if (data.type === 'EXTENSION_DELETE_ACK') {
        return;
      }

      if (data.type === 'EXTENSION_SYNC_PAYLOAD' || data.type === 'EXT_STATE_PUSH') {
        const bag = data.payload && typeof data.payload === 'object' ? data.payload : data;
        const extCards = bag.cards || data.cards;
        const extDeletedCards = bag.deletedCards || data.deletedCards;
        const cloudAccount = bag.cloudAccount || data.cloudAccount;
        const incomingAi = bag.aiConfig || data.aiConfig;
        const incomingGeminiKey = bag.geminiApiKey || data.geminiApiKey;

        if ((Array.isArray(extCards) && extCards.length > 0) || (extDeletedCards && typeof extDeletedCards === 'object')) {
          mergeIncomingExtensionCards(Array.isArray(extCards) ? extCards : [], extDeletedCards);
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

  // Push website state changes (including deletion tombstones) to extension bridge
  useEffect(() => {
    try {
      const syncAi = sanitizeAiConfigForSync(aiConfig);
      window.postMessage(
        {
          source: 'CUNT_ACADEMY_WEBSITE',
          type: 'PUSH_WEBSITE_STATE',
          cards: cards.slice(0, 250),
          deletedCards: deletedCardsRef.current,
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
  }, [cards, deletedCards, authUser, aiConfig, geminiConfig]);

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
              initialCloudSeededRef.current[user.uid] = true;
              const tombstones = deletedCardsRef.current;
              const activeCloudCards: LeitnerCard[] = [];
              for (const c of cloudCards) {
                const tombTs = getMatchingTombstoneTs(c, tombstones);
                if (tombTs > 0 && tombTs >= getCardTimestamp(c)) {
                  deleteCloudCard(user.uid, c.id).catch(() => {});
                  continue;
                }
                activeCloudCards.push(c);
              }
              setCards(activeCloudCards);
              setSyncStatus('synced');
            } else if (!initialCloudSeededRef.current[user.uid]) {
              initialCloudSeededRef.current[user.uid] = true;
              const tombstones = deletedCardsRef.current;
              const localToPush = cardsRef.current.filter((c) => {
                const tombTs = getMatchingTombstoneTs(c, tombstones);
                return !(tombTs > 0 && tombTs >= getCardTimestamp(c));
              });
              for (const c of localToPush) {
                await upsertCloudCard(user.uid, c);
              }
              setSyncStatus('synced');
            } else {
              setCards([]);
              setSyncStatus('synced');
            }
          },
          async (cloudSentences) => {
            if (cloudSentences.length > 0) {
              initialCloudSeededRef.current[`sent_${user.uid}`] = true;
              const tombstones = deletedSentencesRef.current;
              const activeCloudSentences: SavedSentence[] = [];
              for (const s of cloudSentences) {
                const tombTs = Number(tombstones[s.id] || 0);
                if (tombTs > 0 && tombTs >= Number(s.createdAt || 0)) {
                  deleteCloudSentence(user.uid, s.id).catch(() => {});
                  continue;
                }
                activeCloudSentences.push(s);
              }
              setSavedSentences(activeCloudSentences);
            } else if (!initialCloudSeededRef.current[`sent_${user.uid}`]) {
              initialCloudSeededRef.current[`sent_${user.uid}`] = true;
              const tombstones = deletedSentencesRef.current;
              for (const s of sentencesRef.current) {
                const tombTs = Number(tombstones[s.id] || 0);
                if (tombTs > 0 && tombTs >= Number(s.createdAt || 0)) continue;
                await upsertCloudSentence(user.uid, s);
              }
            } else {
              setSavedSentences([]);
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
        if (Array.isArray(parsed)) {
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
          deletedCards: deletedCardsRef.current,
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

    // Clear any prior deletion tombstones if the user intentionally re-saves this word
    const clearKeys = getCardAliasKeys({ id, word: cleanWord });
    const nextDeleted = { ...deletedCardsRef.current };
    let clearedTombstone = false;
    for (const k of clearKeys) {
      if (k in nextDeleted) {
        delete nextDeleted[k];
        clearedTombstone = true;
      }
    }
    if (clearedTombstone) {
      deletedCardsRef.current = nextDeleted;
      setDeletedCards(nextDeleted);
    }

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
    const now = Date.now();
    const nextDeleted = pruneTombstones({ ...deletedSentencesRef.current, [sentenceId]: now });
    deletedSentencesRef.current = nextDeleted;
    setDeletedSentences(nextDeleted);
    setSavedSentences((prev) => prev.filter((s) => s.id !== sentenceId));
    if (auth.currentUser) {
      deleteCloudSentence(auth.currentUser.uid, sentenceId).catch(() => {});
    }
    showDeleteToast('جمله با موفقیت حذف شد.');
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

  const executeCardsDeletion = (targets: LeitnerCard[], rawFallbackKeys: string[] = []) => {
    const now = Date.now();
    const keySet = new Set<string>();
    const cloudIdSet = new Set<string>();

    for (const raw of rawFallbackKeys) {
      const lower = String(raw || '').trim().toLowerCase();
      const norm = canonicalDeletionKey(raw);
      if (lower) {
        keySet.add(lower);
        cloudIdSet.add(sanitizeFirestoreId(raw, 'word'));
      }
      if (norm) keySet.add(norm);
    }

    for (const card of targets) {
      for (const alias of getCardAliasKeys(card)) {
        keySet.add(alias);
      }
      if (card.id) cloudIdSet.add(card.id);
      if (card.word) {
        cloudIdSet.add(
          sanitizeFirestoreId(
            `word_${card.word.trim().toLowerCase().replace(/[^a-z0-9]/gi, '_')}`,
            'word'
          )
        );
      }
    }

    const keys = Array.from(keySet);
    if (keys.length === 0) return;

    const nextDeletedMap = { ...deletedCardsRef.current };
    for (const k of keys) {
      nextDeletedMap[k] = now;
    }
    const prunedDeleted = pruneTombstones(nextDeletedMap);
    deletedCardsRef.current = prunedDeleted;
    setDeletedCards(prunedDeleted);

    setCards((prev) =>
      prev.filter((c) => {
        const aliases = getCardAliasKeys(c);
        return !aliases.some((a) => keySet.has(a));
      })
    );

    if (auth.currentUser) {
      for (const cid of cloudIdSet) {
        deleteCloudCard(auth.currentUser.uid, cid).catch(() => {});
      }
    }

    try {
      window.postMessage(
        {
          source: 'CUNT_ACADEMY_WEBSITE',
          type: 'DELETE_WEBSITE_CARDS',
          keys,
          deletedAt: now,
        },
        window.location.origin
      );
    } catch {
      // ignore
    }
  };

  const handleDeleteCard = (cardId: string) => {
    const targetNorm = canonicalDeletionKey(cardId);
    const matching = cardsRef.current.filter((c) => {
      if (c.id === cardId) return true;
      const aliases = getCardAliasKeys(c);
      return aliases.includes(cardId.trim().toLowerCase()) || (Boolean(targetNorm) && aliases.includes(targetNorm));
    });
    executeCardsDeletion(matching, [cardId]);
    const label = matching[0]?.word || cardId;
    showDeleteToast(`«${label}» حذف شد.`);
  };

  const handleDeleteVideoGroup = (videoId: string) => {
    const targetVid = String(videoId || '').trim().toLowerCase();
    if (!targetVid) return;

    const targetCards = cardsRef.current.filter(
      (c) => String(c.videoId || 'general').trim().toLowerCase() === targetVid
    );
    const targetSentences = sentencesRef.current.filter(
      (s) => String(s.videoId || 'general').trim().toLowerCase() === targetVid
    );

    if (targetCards.length > 0) {
      executeCardsDeletion(targetCards);
    }

    if (targetSentences.length > 0) {
      const now = Date.now();
      const nextDelSent = { ...deletedSentencesRef.current };
      const sentIds = new Set<string>();
      for (const s of targetSentences) {
        sentIds.add(s.id);
        nextDelSent[s.id] = now;
      }
      const prunedSent = pruneTombstones(nextDelSent);
      deletedSentencesRef.current = prunedSent;
      setDeletedSentences(prunedSent);
      setSavedSentences((prev) => prev.filter((s) => !sentIds.has(s.id)));
      if (auth.currentUser) {
        for (const sid of sentIds) {
          deleteCloudSentence(auth.currentUser.uid, sid).catch(() => {});
        }
      }
    }

    if (initialVideoFilterId && initialVideoFilterId.toLowerCase() === targetVid) {
      setInitialVideoFilterId(null);
    }

    showDeleteToast(
      `ویدیو و ${targetCards.length} لغت${targetSentences.length > 0 ? ` و ${targetSentences.length} جمله` : ''} حذف شدند.`
    );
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

  const roomBackdropClass =
    activeNav === 'room'
      ? 'ribo-bg-room'
      : activeNav === 'saved'
        ? 'ribo-bg-wordlog'
        : activeNav === 'videos'
          ? 'ribo-bg-videoshelf'
          : activeNav === 'phrasepump'
            ? 'ribo-bg-anki'
            : activeNav === 'duopractice'
              ? 'ribo-bg-practice'
              : activeNav === 'settings' || activeNav === 'extension'
                ? 'ribo-bg-graph'
                : 'ribo-bg-botanical';

  if (activeNav === 'room') {
    const activeDeck = cards.filter((c) => c.status !== 'ignored');
    const filteredDeck =
      popupBoxFilter === 0
        ? activeDeck.filter((c) => c.box < 6)
        : activeDeck.filter((c) => c.box === popupBoxFilter);
    const dueDeck = filteredDeck.filter((c) => c.nextReviewAt <= Date.now() || c.box === 1);
    const currentPopupCard = dueDeck[0] || filteredDeck[0] || null;

    return (
      <div dir="ltr" data-theme={duoTheme} className="min-h-screen">
        <StudyRoomHome
          cardsCount={cards.length}
          dueTodayCount={ankiCounts.totalDueToday}
          learnedCount={pipelineCounts.learnedCount}
          videoGroupsCount={videoGroupsCount}
          sentencesCount={savedSentences.length}
          streakDays={streakDays}
          userXp={userXp}
          duoTheme={duoTheme}
          extensionBridgeConnected={extensionBridgeConnected}
          authUserEmail={authUser?.email || null}
          aiConfigured={hasConfiguredAiKey(aiConfig)}
          aiBadgeText={formatAiModelBadge(aiConfig)}
          onNavigate={(section) => setActiveNav(section)}
          onToggleTheme={() => setDuoTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onOpenCloudModal={() => setCloudModalOpen(true)}
          onOpenLeitnerPopup={() => {
            setToolbarPopupOpen((prev) => !prev);
            setPopupFlipped(false);
          }}
        />

        {/* Live Leitner Popover available directly inside the Study Room */}
        {toolbarPopupOpen && (
          <div
            data-testid="toolbar-leitner-popup-drawer"
            dir="rtl"
            className="fixed bottom-14 right-4 z-50 w-[360px] max-w-[calc(100vw-2rem)] ribo-rope overflow-hidden flex flex-col p-0"
          >
            <div className="px-4 py-2.5 border-b border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
              <div className="flex items-center gap-2" dir="ltr">
                <BrandLogo size={24} />
                <span className="text-[12.5px] font-bold duo-text-main">Leitner Quick Review</span>
              </div>
              <button
                type="button"
                onClick={() => setToolbarPopupOpen(false)}
                className="ribo-bevel-btn px-2 py-0.5 text-xs"
              >
                ×
              </button>
            </div>
            <div className="p-4 space-y-3 bg-[var(--bg-surface-primary)] max-h-[360px] overflow-y-auto">
              {currentPopupCard ? (
                <div className="space-y-3">
                  <div className="text-center" dir="ltr">
                    <div className="text-[19px] font-bold duo-text-main">{currentPopupCard.word}</div>
                    <div className="text-[11px] duo-text-muted">{currentPopupCard.phonetic}</div>
                  </div>
                  {!popupFlipped ? (
                    <button
                      type="button"
                      onClick={() => setPopupFlipped(true)}
                      className="duo-btn hig-btn-primary w-full py-2 text-xs"
                    >
                      نمایش معنی
                    </button>
                  ) : (
                    <div className="space-y-2 pt-2 border-t border-dotted border-[var(--separator)]">
                      <div className="text-center font-bold text-[15px] text-[var(--accent-blue)]">
                        {currentPopupCard.translationFa}
                      </div>
                      <div className="grid grid-cols-4 gap-1" dir="ltr">
                        {(['again', 'hard', 'good', 'easy'] as AnkiGrade[]).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => {
                              handleGradeCard(currentPopupCard.id, g);
                              setPopupFlipped(false);
                            }}
                            className="ribo-bevel-btn text-[11px] capitalize py-1"
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center text-xs duo-text-muted py-4">
                  همه کارت‌ها مرور شده‌اند!
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setToolbarPopupOpen(false);
                  setActiveNav('phrasepump');
                }}
                className="ribo-link text-xs w-full text-center block pt-1"
              >
                باز کردن جعبه کامل فلش‌کارت →
              </button>
            </div>
          </div>
        )}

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

  return (
    <div
      dir="ltr"
      data-theme={duoTheme}
      className={`min-h-screen ${roomBackdropClass} p-2.5 sm:p-4 lg:p-6`}
    >
      <div className="max-w-[1460px] mx-auto flex flex-col lg:flex-row gap-4 lg:gap-5 items-stretch lg:items-start">
      {/* MOBILE SIDEBAR BACKDROP */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[var(--backdrop-dim)] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* COZY FRAMED LEFT NAVIGATION BOX (ribo_bugs_subpage style) */}
      <aside
        className={`fixed lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] inset-y-0 left-0 z-50 w-60 shrink-0 ribo-frame flex flex-col justify-between p-3.5 select-none transition-transform duration-200 overflow-y-auto ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-4">
          {/* Brand Header inside framed box */}
          <div className="flex items-center justify-between pb-3 border-b border-[var(--separator-strong)]">
            <div
              onClick={() => {
                setActiveNav('room');
                setMobileNavOpen(false);
              }}
              className="flex items-center gap-2 cursor-pointer"
              title="بازگشت به اتاق مطالعه"
            >
              <BrandLogo size={32} showWordmark={true} subtitle="field notes · v2" />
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

          {/* Account & Sync Inset Row */}
          <button
            type="button"
            data-testid="sidebar-cloud-account-btn"
            onClick={() => setCloudModalOpen(true)}
            className="w-full text-left p-2.5 rounded-[2px] border border-dotted border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] hover:border-solid hover:border-[var(--accent-blue)] transition-colors cursor-pointer"
          >
            {authUser ? (
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-[2px] border border-[var(--separator-strong)] bg-[var(--status-green)] text-[#162525] font-bold flex items-center justify-center text-xs shrink-0">
                  {(authUser.displayName || authUser.email || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold duo-text-main truncate">
                    اکانت متصل است
                  </div>
                  <div className="text-[11px] duo-text-muted truncate tabular-nums">
                    {authUser.email}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2" dir="rtl">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud className="w-4 h-4 text-[var(--accent-blue)] shrink-0" strokeWidth={1.75} />
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold duo-text-main truncate">
                      ورود و همگام‌سازی
                    </div>
                    <div className="text-[11px] duo-text-muted truncate">
                      کارت‌ها و کلید هوش مصنوعی
                    </div>
                  </div>
                </div>
              </div>
            )}
          </button>

          {/* Main Navigation */}
          <nav className="space-y-1">
            <button
              type="button"
              data-testid="nav-room"
              onClick={() => {
                setActiveNav('room');
                setMobileNavOpen(false);
              }}
              className="w-full text-right mb-2 px-2.5 py-1.5 ribo-bevel-btn justify-between text-[11.5px]"
            >
              <span>← اتاق مطالعه</span>
              <span className="font-mono text-[10px] opacity-80">HOME</span>
            </button>

            <button
              type="button"
              data-testid="nav-media"
              onClick={() => {
                setActiveNav('media');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'media' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <PlayCircle className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>ویدیو و زیرنویس</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-duopractice"
              onClick={() => {
                setActiveNav('duopractice');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'duopractice' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Target className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>تمرین تعاملی</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-phrasepump"
              onClick={() => {
                setActiveNav('phrasepump');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'phrasepump' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Layers className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>فلش‌کارت Anki</span>
              </span>
              <span
                data-testid="sidebar-anki-due-badge"
                className="text-[11px] font-medium tabular-nums text-[var(--label-secondary)]"
              >
                {ankiCounts.totalDueToday}
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-saved"
              onClick={() => {
                setActiveNav('saved');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'saved' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>بانک لغات</span>
              </span>
              <span className="text-[11px] font-medium tabular-nums text-[var(--label-secondary)]">
                {cards.length}
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-videos"
              onClick={() => {
                setActiveNav('videos');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'videos' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Film className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>لغات ویدیوها</span>
              </span>
              <span
                data-testid="sidebar-videos-count-badge"
                className="text-[11px] font-medium tabular-nums text-[var(--label-secondary)]"
              >
                {videoGroupsCount}
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-drills"
              onClick={() => {
                setActiveNav('drills');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'drills' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Headphones className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>شنیداری و دیکته</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-settings"
              onClick={() => {
                setActiveNav('settings');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'settings' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <SlidersHorizontal className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>تنظیمات زیرنویس</span>
              </span>
            </button>

            <button
              type="button"
              data-testid="nav-extension"
              onClick={() => {
                setActiveNav('extension');
                setMobileNavOpen(false);
              }}
              className={`duo-nav-item ${activeNav === 'extension' ? 'is-active' : ''}`}
            >
              <span className="flex items-center gap-2.5">
                <Puzzle className="w-[17px] h-[17px] shrink-0" strokeWidth={1.75} />
                <span>اکستنشن یوتیوب</span>
              </span>
            </button>
          </nav>
        </div>

        {/* Bottom Quiet Extension Status */}
        <div className="pt-3 mt-3 border-t border-dotted border-[var(--separator)] space-y-2">
          <div className="px-1.5 py-0.5 text-[11px] font-medium flex items-center justify-between duo-text-muted">
            <span>extension bridge</span>
            <span
              className={
                extensionBridgeConnected
                  ? 'text-[var(--status-green-text)] font-bold'
                  : 'text-[var(--label-tertiary)]'
              }
            >
              {extensionBridgeConnected ? '● متصل' : '○ آفلاین'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveNav('extension')}
            className="duo-btn duo-btn-neutral w-full py-1.5 px-3 text-xs"
          >
            <Puzzle className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>راهنمای نصب</span>
          </button>
        </div>
      </aside>

      {/* MAIN VIEWPORT CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 gap-4">
        {/* NEWSPAPER / MASTHEAD TOP HEADER BAR */}
        <header className="sticky top-3 min-h-[54px] px-4 py-2 ribo-rope ribo-sticky-bar flex flex-wrap items-center justify-between gap-3 z-30">
          {/* Left: Return-to-Desk + Mobile Menu + Unboxed Tabular Stats */}
          <div className="flex items-center gap-3 text-[12.5px]">
            <button
              type="button"
              onClick={() => setActiveNav('room')}
              className="ribo-bevel-btn text-[11px] px-2 py-1"
              title="بازگشت به میز مطالعه"
            >
              ⌂ میز مطالعه
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden duo-btn duo-btn-neutral p-2"
              aria-label="باز کردن منو"
            >
              <Menu className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <div className="flex items-center gap-2.5 duo-text-muted font-medium">
              <span
                data-testid="duo-stat-streak"
                className="inline-flex items-center gap-1 whitespace-nowrap"
                title="روزهای متوالی تمرین"
              >
                <Flame className="w-3.5 h-3.5 text-[var(--status-orange)]" strokeWidth={1.75} />
                <span className="tabular-nums duo-text-main font-semibold">{streakDays}</span>
                <span className="hidden sm:inline">روز</span>
              </span>
              <span aria-hidden="true" className="text-[var(--label-tertiary)]">·</span>
              <button
                type="button"
                data-testid="duo-stat-gems"
                onClick={() => setActiveNav('saved')}
                className="inline-flex items-center gap-1 hover:text-[var(--label-primary)] transition-colors whitespace-nowrap cursor-pointer"
                title="تعداد لغات ذخیره‌شده"
              >
                <Bookmark className="w-3.5 h-3.5 text-[var(--accent-blue)]" strokeWidth={1.75} />
                <span className="tabular-nums duo-text-main font-semibold">{cards.length}</span>
                <span className="hidden sm:inline">لغت</span>
              </button>
              <span aria-hidden="true" className="text-[var(--label-tertiary)]">·</span>
              <button
                type="button"
                data-testid="duo-stat-xp"
                onClick={() => setActiveNav('duopractice')}
                className="inline-flex items-center gap-1 hover:text-[var(--label-primary)] transition-colors whitespace-nowrap cursor-pointer"
                title="امتیاز تجربه (XP)"
              >
                <Zap className="w-3.5 h-3.5 text-[var(--status-green)]" strokeWidth={1.75} />
                <span className="tabular-nums duo-text-main font-semibold">{userXp} XP</span>
              </button>
            </div>
          </div>

          {/* Right: Quiet Utilities + Single Primary Filled CTA */}
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              data-testid="header-gemini-status-btn"
              onClick={() => setCloudModalOpen(true)}
              className="duo-btn duo-btn-neutral px-3 py-1.5 text-xs"
              title="تنظیم پرووایدر و کلید API هوش مصنوعی دلخواه"
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${
                  hasConfiguredAiKey(aiConfig) && aiConfig.verified
                    ? 'text-[var(--status-green)]'
                    : 'text-[var(--label-secondary)]'
                }`}
                strokeWidth={1.75}
              />
              <span dir="ltr" className="max-w-[140px] truncate">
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
              <PanelRightOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span className="tabular-nums">لایتنر ({ankiCounts.totalDueToday})</span>
            </button>

            <button
              type="button"
              data-testid="header-cloud-account-btn"
              onClick={() => setCloudModalOpen(true)}
              className="duo-btn duo-btn-neutral px-3 py-1.5 text-xs"
            >
              <Cloud
                className={`w-3.5 h-3.5 ${
                  authUser ? 'text-[var(--accent-blue)]' : 'text-[var(--label-secondary)]'
                }`}
                strokeWidth={1.75}
              />
              <span className="max-w-[120px] truncate hidden sm:inline">
                {authUser ? authUser.email : 'ورود'}
              </span>
            </button>

            <button
              type="button"
              data-testid="duo-theme-toggle-btn"
              onClick={() => setDuoTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="duo-btn duo-btn-neutral w-8 h-8 p-0"
              title={duoTheme === 'light' ? 'تغییر به تم تاریک' : 'تغییر به تم روشن'}
              aria-label="تغییر تم"
            >
              {duoTheme === 'light' ? (
                <Moon className="w-4 h-4" strokeWidth={1.75} />
              ) : (
                <Sun className="w-4 h-4" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              data-testid="header-start-duo-practice-btn"
              onClick={() => setActiveNav('duopractice')}
              className="duo-btn hig-btn-primary px-3.5 py-1.5 text-xs"
            >
              <Target className="w-3.5 h-3.5" strokeWidth={2} />
              <span>شروع تمرین</span>
            </button>
          </div>

          {/* COMPACT FROSTED GLASS TOOLBAR LEITNER POPOVER */}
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
                className="fixed bottom-16 right-4 z-50 w-[372px] max-w-[calc(100vw-2rem)] ribo-frame overflow-hidden flex flex-col"
              >
                {/* Newspaper Masthead Popover Header */}
                <div className="px-4 py-2.5 border-b border-[var(--separator-strong)] bg-[var(--bg-surface-secondary)] flex items-center justify-between">
                  <div className="flex items-center gap-2.5" dir="ltr">
                    <BrandLogo size={28} />
                    <div>
                      <div className="text-[12.5px] font-semibold duo-text-main leading-tight">
                        Cunt Academy
                      </div>
                      <div className="text-[11px] duo-text-muted leading-tight">
                        {authUser ? 'همگام‌سازی فعال' : 'مرور سریع لایتنر'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setToolbarPopupOpen(false)}
                    className="duo-btn duo-btn-neutral w-7 h-7 p-0 text-xs"
                    aria-label="بستن"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                </div>

                {/* Inset Tabular Counters */}
                <div className="grid grid-cols-4 gap-2 px-4 py-3 border-b duo-border-color text-center">
                  <div>
                    <div className="text-[15px] font-semibold tabular-nums text-[var(--accent-blue)]">
                      {ankiCounts.newCount}
                    </div>
                    <div className="text-[10.5px] duo-text-muted">جدید</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold tabular-nums text-[var(--status-orange-text)]">
                      {ankiCounts.learningCount}
                    </div>
                    <div className="text-[10.5px] duo-text-muted">یادگیری</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold tabular-nums text-[var(--status-green-text)]">
                      {ankiCounts.reviewDueCount}
                    </div>
                    <div className="text-[10.5px] duo-text-muted">مرور</div>
                  </div>
                  <div>
                    <div className="text-[15px] font-semibold tabular-nums duo-text-main">
                      {pipelineCounts.learnedCount}
                    </div>
                    <div className="text-[10.5px] duo-text-muted">مسلط</div>
                  </div>
                </div>

                {/* Segmented Box Filter */}
                <div className="px-4 py-2.5 border-b duo-border-color flex flex-wrap items-center gap-1">
                  {[
                    { box: 0, label: `همه (${activeDeck.length})` },
                    { box: 1, label: '۱' },
                    { box: 2, label: '۲' },
                    { box: 3, label: '۳' },
                    { box: 4, label: '۴' },
                    { box: 5, label: '۵' },
                  ].map((item) => (
                    <button
                      key={item.box}
                      type="button"
                      onClick={() => {
                        setPopupBoxFilter(item.box);
                        setPopupFlipped(false);
                      }}
                      className={`hig-segmented-btn tabular-nums px-2.5 py-1 text-[11px] ${
                        popupBoxFilter === item.box ? 'is-active' : ''
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Opaque Reading Area for Active Flashcard */}
                <div className="p-4 space-y-3 bg-[var(--bg-surface-primary)] max-h-[380px] overflow-y-auto">
                  {currentPopupCard ? (
                    <div className="p-4 rounded-[14px] bg-[var(--bg-surface-secondary)] space-y-3">
                      <div className="flex items-center justify-between text-[11px] duo-text-muted">
                        <span className="font-medium tabular-nums">
                          جعبه {currentPopupCard.box} · {currentPopupCard.cefr}
                        </span>
                        <span dir="ltr" className="tabular-nums">
                          {currentPopupCard.freqTag}
                        </span>
                      </div>

                      <div className="text-center py-2" dir="ltr">
                        <div className="text-[20px] font-semibold tracking-[-0.015em] duo-text-main">
                          {currentPopupCard.word}
                        </div>
                        <div className="text-[12px] duo-text-muted mt-0.5">
                          {currentPopupCard.phonetic}
                        </div>
                      </div>

                      {currentPopupCard.contextSentenceEn && (
                        <div
                          dir="ltr"
                          className="p-3 rounded-[10px] bg-[var(--bg-surface-primary)] text-[12.5px] leading-relaxed text-center duo-text-main"
                        >
                          {currentPopupCard.contextSentenceEn}
                        </div>
                      )}

                      {!popupFlipped ? (
                        <button
                          type="button"
                          data-testid="popup-show-answer-btn"
                          onClick={() => setPopupFlipped(true)}
                          className="duo-btn hig-btn-primary w-full py-2.5 text-[13px]"
                        >
                          نمایش پشت کارت
                        </button>
                      ) : (
                        <div className="space-y-3 pt-3 border-t duo-border-color">
                          <div className="text-center text-[16px] font-semibold text-[var(--accent-blue)]">
                            {currentPopupCard.translationFa}
                          </div>

                          {currentPopupCard.posEntries && currentPopupCard.posEntries.length > 0 && (
                            <div className="p-3 rounded-[10px] bg-[var(--bg-surface-primary)] space-y-1.5 text-[12px]">
                              {currentPopupCard.posEntries.map((pe, idx) => (
                                <div key={idx} className="flex items-baseline justify-between gap-2">
                                  <span className="font-medium duo-text-main">{pe.terms.join('، ')}</span>
                                  <span dir="ltr" className="text-[11px] duo-text-muted shrink-0">
                                    {pe.pos}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {currentPopupCard.aiExplanationFa && (
                            <div className="p-3 rounded-[10px] bg-[var(--bg-surface-primary)] text-[12px] leading-relaxed duo-text-main">
                              {currentPopupCard.aiExplanationFa}
                            </div>
                          )}

                          {(currentPopupCard.contextSentenceFa ||
                            (currentPopupCard.tatoebaExamples &&
                              currentPopupCard.tatoebaExamples.length > 0)) && (
                            <div className="p-3 rounded-[10px] bg-[var(--bg-surface-primary)] space-y-2 text-[12px]">
                              {currentPopupCard.contextSentenceEn && (
                                <div className="space-y-0.5">
                                  <div dir="ltr" className="text-left font-medium duo-text-main">
                                    {currentPopupCard.contextSentenceEn}
                                  </div>
                                  {currentPopupCard.contextSentenceFa && (
                                    <div className="duo-text-muted">{currentPopupCard.contextSentenceFa}</div>
                                  )}
                                </div>
                              )}
                              {currentPopupCard.tatoebaExamples?.slice(0, 2).map((ex, i) => (
                                <div key={i} className="space-y-0.5 pt-2 border-t duo-border-color">
                                  <div dir="ltr" className="text-left font-medium duo-text-main">
                                    {ex.en}
                                  </div>
                                  {ex.fa && <div className="duo-text-muted">{ex.fa}</div>}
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
                              className="duo-btn duo-btn-red py-2 text-[11px] tabular-nums"
                            >
                              Again
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'hard');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn duo-btn-orange py-2 text-[11px] tabular-nums"
                            >
                              Hard
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'good');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn hig-btn-tinted py-2 text-[11px] tabular-nums"
                            >
                              Good
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleGradeCard(currentPopupCard.id, 'easy');
                                setPopupFlipped(false);
                              }}
                              className="duo-btn duo-btn-neutral py-2 text-[11px] tabular-nums"
                            >
                              Easy
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="py-8 text-center space-y-1">
                      <div className="text-[14px] font-semibold duo-text-main">
                        همه کارت‌ها مرور شدند
                      </div>
                      <div className="text-[12px] duo-text-muted">
                        این جعبه فعلاً کارت سررسید ندارد.
                      </div>
                    </div>
                  )}
                </div>

                {/* Popover Footer */}
                <div className="p-3 border-t duo-border-color flex items-center gap-2">
                  <a
                    href="https://cunt-academy.netlify.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="popup-direct-website-link"
                    className="duo-btn hig-btn-tinted flex-1 py-2 px-3 text-[12px]"
                  >
                    ورود به سایت اصلی ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      setToolbarPopupOpen(false);
                      setActiveNav('phrasepump');
                    }}
                    className="duo-btn duo-btn-neutral py-2 px-3 text-[12px]"
                  >
                    پنل کامل
                  </button>
                </div>
              </div>
            );
          })()}
        </header>

        {/* Active View Content */}
        <main className="flex-1 w-full pb-14">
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
              onDeleteVideoGroup={handleDeleteVideoGroup}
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

      {/* Tiny Floating Lower-Right Corner Widget (like ▸ BUG MUSIC in ribo_bugs_subpage.png) */}
      <button
        type="button"
        onClick={() => {
          setToolbarPopupOpen((prev) => !prev);
          setPopupFlipped(false);
        }}
        data-testid="floating-corner-leitner-widget"
        className="fixed bottom-4 right-4 z-40 ribo-corner-widget px-3.5 py-2 text-[11.5px] font-bold tracking-wider uppercase flex items-center gap-2 cursor-pointer transition-transform hover:-rotate-1"
        title="مرور سریع لایتنر و وضعیت همگام‌سازی"
      >
        <span className="text-[var(--status-green)]">▸</span>
        <span className="ribo-display-title text-[16px] leading-none">
          Leitner ({ankiCounts.totalDueToday})
        </span>
        <span
          className={`w-2 h-2 rounded-none ${
            extensionBridgeConnected ? 'bg-[var(--status-green)]' : 'bg-[var(--status-orange)]'
          }`}
        />
      </button>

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

      {deleteToast && (
        <div
          role="status"
          dir="rtl"
          data-testid="delete-toast"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 ribo-corner-widget text-[var(--label-primary)] text-[12.5px] font-semibold flex items-center gap-2"
        >
          <span>{deleteToast}</span>
        </div>
      )}
      </div>
    </div>
  );
}
