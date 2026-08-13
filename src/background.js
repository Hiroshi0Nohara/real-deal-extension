/**
 * Real Deal — background service worker.
 * Aggregates stats from content scripts, drives the toolbar badge,
 * and serves recent snippets to the popup. No network, no telemetry.
 */
(function () {
  "use strict";

  const STORE_KEY = "rdStats";

  function getStore() {
    return new Promise(function (resolve) {
      chrome.storage.local.get(STORE_KEY, function (r) {
        resolve(r[STORE_KEY] || {
          sponsored: 0,
          possible: 0,
          reveals: 0,
          recent: []
        });
      });
    });
  }

  function saveStore(store) {
    return new Promise(function (resolve) {
      const obj = {};
      obj[STORE_KEY] = store;
      chrome.storage.local.set(obj, resolve);
    });
  }

  function updateBadge(store) {
    const n = store.sponsored + store.possible;
    if (n <= 0) {
      chrome.action.setBadgeText({ text: "" });
      return;
    }
    chrome.action.setBadgeBackgroundColor({ color: "#b91c1c" });
    chrome.action.setBadgeText({ text: String(n > 999 ? "999+" : n) });
  }

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    if (msg.type === "rd-stats") {
      getStore().then(function (store) {
        store.sponsored = msg.stats.sponsored || 0;
        store.possible = msg.stats.possible || 0;
        // Prepend new snippets, keep last 30.
        (msg.snippets || []).forEach(function (s) {
          store.recent.unshift({
            severity: s.severity,
            text: s.text,
            host: msg.host || "",
            ts: Date.now()
          });
        });
        store.recent = store.recent.slice(0, 30);
        updateBadge(store);
        saveStore(store);
      });
      return;
    }

    if (msg.type === "rd-reveal") {
      getStore().then(function (store) {
        if (msg.revealed === false) store.reveals += 1; // a re-hide counts as an interaction, but only count un-reveals as "reveal"
        saveStore(store);
      });
      return;
    }

    if (msg.type === "rd-reset") {
      const empty = { sponsored: 0, possible: 0, reveals: 0, recent: [] };
      updateBadge(empty);
      saveStore(empty).then(function () { sendResponse({ ok: true }); });
      return true; // async response
    }

    if (msg.type === "rd-getStats") {
      getStore().then(function (store) {
        sendResponse(store);
      });
      return true; // async response
    }
  });

  chrome.runtime.onInstalled.addListener(function () {
    chrome.storage.sync.get(["enabled", "sensitivity", "mode"], function (items) {
      const sets = {};
      if (typeof items.enabled === "undefined") sets.enabled = true;
      if (typeof items.sensitivity === "undefined") sets.sensitivity = 1.0;
      if (typeof items.mode === "undefined") sets.mode = "blur";
      if (Object.keys(sets).length) chrome.storage.sync.set(sets);
    });
  });
})();
