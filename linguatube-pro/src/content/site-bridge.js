/**
 * Cunt Academy v5.1 — Hardened Bidirectional Website <-> Extension Bridge (`site-bridge.js`)
 * - Restricted to explicit trusted website origins (no wildcard `*` postMessage targets).
 * - Never auto-broadcasts raw `geminiApiKey` or `aiConfig.apiKey` on page load or storage change.
 * - Synchronizes saved vocabulary cards, account identity, and AI config metadata cleanly.
 */
(function () {
  'use strict';

  const ALLOWED_EXACT_ORIGINS = new Set([
    'https://cunt-academy.netlify.app',
    'https://ais-dev-kpvvaywqip7q5ueoy2ov3t-258196294078.us-east1.run.app',
    'https://ais-pre-kpvvaywqip7q5ueoy2ov3t-258196294078.us-east1.run.app'
  ]);

  function isAllowedOrigin(origin) {
    if (!origin || typeof origin !== 'string') return false;
    if (ALLOWED_EXACT_ORIGINS.has(origin)) return true;
    try {
      const parsed = new URL(origin);
      if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
        return true;
      }
    } catch (_e) {
      return false;
    }
    return false;
  }

  const pageOrigin = window.location.origin;
  if (!isAllowedOrigin(pageOrigin)) {
    return;
  }

  const Constants = globalThis.LTConstants;
  const ext = Constants && typeof Constants.getExtApi === 'function'
    ? Constants.getExtApi()
    : (typeof browser !== 'undefined' ? browser : null);

  if (!ext || !ext.runtime || typeof ext.runtime.sendMessage !== 'function') {
    return;
  }

  function postToPage(message) {
    if (!isAllowedOrigin(pageOrigin)) return;
    window.postMessage(message, pageOrigin);
  }

  function sanitizeAiConfigForBroadcast(rawAiConfig) {
    if (!rawAiConfig || typeof rawAiConfig !== 'object') return null;
    return {
      provider: rawAiConfig.provider || 'openrouter',
      baseUrl: rawAiConfig.baseUrl || '',
      model: rawAiConfig.model || '',
      enabledForSubtitles: rawAiConfig.enabledForSubtitles !== false,
      enabledForDictionary: rawAiConfig.enabledForDictionary !== false,
      verified: Boolean(rawAiConfig.verified),
      hasApiKey: Boolean(rawAiConfig.apiKey || rawAiConfig.hasApiKey)
    };
  }

  function sendToBackground(payload) {
    return new Promise((resolve) => {
      try {
        let settled = false;
        const maybePromise = ext.runtime.sendMessage(payload, (resp) => {
          if (!settled) {
            settled = true;
            resolve(resp || null);
          }
        });
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise
            .then((resp) => {
              if (!settled) {
                settled = true;
                resolve(resp || null);
              }
            })
            .catch(() => {
              if (!settled) {
                settled = true;
                resolve(null);
              }
            });
        }
      } catch (_e) {
        resolve(null);
      }
    });
  }

  async function pullFromExtensionAndPostToWebsite(includeSecret) {
    const res = await sendToBackground({
      type: 'LT_WEB_BRIDGE_PULL',
      includeSecret: Boolean(includeSecret)
    });
    if (res && res.ok) {
      const safeAi = includeSecret
        ? (res.aiConfig || null)
        : sanitizeAiConfigForBroadcast(res.aiConfig);
      const syncBody = {
        cards: Array.isArray(res.cards) ? res.cards : [],
        deletedCards: res.deletedCards && typeof res.deletedCards === 'object' ? res.deletedCards : {},
        cloudAccount: res.cloudAccount || null,
        hasAiKey: Boolean(res.hasAiKey || (res.aiConfig && (res.aiConfig.apiKey || res.aiConfig.hasApiKey))),
        aiConfig: safeAi
      };
      if (includeSecret && res.geminiApiKey) {
        syncBody.geminiApiKey = res.geminiApiKey;
      }
      postToPage(
        Object.assign(
          {
            source: 'CUNT_ACADEMY_EXTENSION',
            type: 'EXTENSION_SYNC_PAYLOAD',
            payload: syncBody
          },
          syncBody
        )
      );
    }
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window) return;
    if (!isAllowedOrigin(event.origin) || event.origin !== pageOrigin) return;
    const data = event.data;
    if (!data || data.source !== 'CUNT_ACADEMY_WEBSITE') return;

    if (data.type === 'REQUEST_EXTENSION_SYNC' || data.type === 'WEB_REQUEST_SYNC') {
      await pullFromExtensionAndPostToWebsite(Boolean(data.includeSecret));
    } else if (data.type === 'DELETE_WEBSITE_CARDS') {
      const keys = Array.isArray(data.keys) ? data.keys : [];
      const delRes = await sendToBackground({
        type: 'LT_WEB_BRIDGE_DELETE_CARDS',
        keys,
        deletedAt: Number(data.deletedAt) || Date.now()
      });
      if (delRes && delRes.ok) {
        postToPage({
          source: 'CUNT_ACADEMY_EXTENSION',
          type: 'EXTENSION_DELETE_ACK',
          ok: true,
          deletedCount: Number(delRes.deletedCount || 0)
        });
      }
    } else if (data.type === 'PUSH_WEBSITE_STATE' || data.type === 'WEB_STATE_PUSH') {
      const src = data.payload && typeof data.payload === 'object' ? data.payload : data;
      const cards = Array.isArray(src.cards) ? src.cards : (Array.isArray(data.cards) ? data.cards : []);
      const deletedCards = src.deletedCards || data.deletedCards || null;
      const cloudAccount = src.cloudAccount || src.user || data.cloudAccount || null;
      const aiConfig = src.aiConfig || data.aiConfig || null;
      const geminiApiKey = src.geminiApiKey || data.geminiApiKey || '';
      const pushRes = await sendToBackground({
        type: 'LT_WEB_BRIDGE_PUSH',
        cards,
        deletedCards,
        cloudAccount,
        aiConfig,
        geminiApiKey
      });
      if (pushRes && pushRes.ok) {
        postToPage({
          source: 'CUNT_ACADEMY_EXTENSION',
          type: 'EXTENSION_BRIDGE_ACK',
          ok: true,
          cardsCount: cards.length,
          hasAiKey: Boolean((aiConfig && aiConfig.apiKey) || geminiApiKey)
        });
      }
    }
  });

  // Live metadata push when extension storage changes while website tab is open (never broadcasts raw secrets)
  if (ext.storage && ext.storage.onChanged) {
    let debounceTimer = null;
    ext.storage.onChanged.addListener((changes, areaName) => {
      if (areaName && areaName !== 'local') return;
      if (
        changes &&
        (changes.lt_user_settings_v3 ||
          changes.lt_saved_cards_v3 ||
          changes.lt_deleted_cards_v1 ||
          changes.lt_cloud_account_v1)
      ) {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          pullFromExtensionAndPostToWebsite(false);
        }, 250);
      }
    });
  }

  // Announce presence on page load WITHOUT broadcasting API keys or private credentials
  postToPage({
    source: 'CUNT_ACADEMY_EXTENSION',
    type: 'EXTENSION_BRIDGE_READY',
    ok: true
  });
})();
