/**
 * Cunt Academy v5.0 — Unified Bidirectional Website <-> Extension Bridge (`site-bridge.js`)
 * Synchronizes saved vocabulary cards, account identity, and full multi-provider AI config
 * (`aiConfig`) cleanly between the browser extension and the website (Netlify / localhost / AI Studio).
 */
(function () {
  'use strict';

  const Constants = globalThis.LTConstants;
  const ext = Constants && typeof Constants.getExtApi === 'function'
    ? Constants.getExtApi()
    : (typeof browser !== 'undefined' ? browser : null);

  if (!ext || !ext.runtime || typeof ext.runtime.sendMessage !== 'function') {
    return;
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

  async function pullFromExtensionAndPostToWebsite() {
    const res = await sendToBackground({ type: 'LT_WEB_BRIDGE_PULL' });
    if (res && res.ok) {
      const syncBody = {
        cards: Array.isArray(res.cards) ? res.cards : [],
        cloudAccount: res.cloudAccount || null,
        geminiApiKey: res.geminiApiKey || '',
        aiConfig: res.aiConfig || null
      };
      window.postMessage(
        Object.assign(
          {
            source: 'CUNT_ACADEMY_EXTENSION',
            type: 'EXTENSION_SYNC_PAYLOAD',
            payload: syncBody
          },
          syncBody
        ),
        '*'
      );
    }
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== 'CUNT_ACADEMY_WEBSITE') return;

    if (data.type === 'REQUEST_EXTENSION_SYNC' || data.type === 'WEB_REQUEST_SYNC') {
      await pullFromExtensionAndPostToWebsite();
    } else if (data.type === 'PUSH_WEBSITE_STATE' || data.type === 'WEB_STATE_PUSH') {
      const src = data.payload && typeof data.payload === 'object' ? data.payload : data;
      const cards = Array.isArray(src.cards) ? src.cards : (Array.isArray(data.cards) ? data.cards : []);
      const cloudAccount = src.cloudAccount || src.user || data.cloudAccount || null;
      const aiConfig = src.aiConfig || data.aiConfig || null;
      const geminiApiKey = src.geminiApiKey || data.geminiApiKey || '';
      const pushRes = await sendToBackground({
        type: 'LT_WEB_BRIDGE_PUSH',
        cards,
        cloudAccount,
        aiConfig,
        geminiApiKey
      });
      if (pushRes && pushRes.ok) {
        window.postMessage(
          {
            source: 'CUNT_ACADEMY_EXTENSION',
            type: 'EXTENSION_BRIDGE_ACK',
            ok: true,
            cardsCount: cards.length,
            hasAiKey: Boolean((aiConfig && aiConfig.apiKey) || geminiApiKey)
          },
          '*'
        );
      }
    }
  });

  // Live push when user edits AI config or cards inside extension popup while website tab is open
  if (ext.storage && ext.storage.onChanged) {
    let debounceTimer = null;
    ext.storage.onChanged.addListener((changes, areaName) => {
      if (areaName && areaName !== 'local') return;
      if (changes && (changes.lt_user_settings_v3 || changes.lt_saved_cards_v3 || changes.lt_cloud_account_v1)) {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          pullFromExtensionAndPostToWebsite();
        }, 250);
      }
    });
  }

  // Announce extension presence and sync immediately on page load
  pullFromExtensionAndPostToWebsite();
})();
