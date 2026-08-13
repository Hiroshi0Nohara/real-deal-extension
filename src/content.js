/**
 * Real Deal — content script orchestrator.
 * Detects AI chat UIs, scans assistant messages for sponsored
 * recommendations, flags them via the overlay, and reports stats.
 *
 * 100% local. No network I/O. No data exfiltration.
 */
(function () {
  "use strict";

  const G = (typeof globalThis !== "undefined" ? globalThis : self);
  const RD = (G.__REALDEAL__ = G.__REALDEAL__ || {});

  if (RD.__contentLoaded) return; // guard double-injection
  RD.__contentLoaded = true;

  const DEFAULTS = {
    enabled: true,
    sensitivity: 1.0,
    mode: "blur", // blur | highlight | label
    blockAllSites: false,
    whitelist: [],   // hostnames where the filter is disabled
    extraSites: []   // additional hostnames to scan generically
  };

  // ---------------------------------------------------------------
  // AI-site knowledge. Assistant selectors are matched in order;
  // the first that resolves on the page wins.
  // ---------------------------------------------------------------
  const SITE_CONFIG = [
    { host: /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$|openai\.com/, assistant: ['[data-message-author-role="assistant"]'] },
    { host: /(^|\.)claude\.ai$|(^|\.)claude\.com$/, assistant: ['.font-claude-message', '[data-testid="assistant-message"]'] },
    { host: /(^|\.)gemini\.google\.com$|bard\.google\.com/, assistant: ['model-response', '.model-response-text'] },
    { host: /(^|\.)perplexity\.ai$/, assistant: ['[data-testid="assistant-message"]', '.prose'] },
    { host: /copilot\.microsoft\.com/, assistant: ['.ac-container', '[data-content="ai-message"]'] },
    { host: /(^|\.)deepseek\.com$/, assistant: ['.ds-markdown', '[data-role="assistant"]'] },
    { host: /(^|\.)mistral\.ai$|chat\.mistral/, assistant: ['.prose', '[data-role="assistant"]'] },
    { host: /(^|\.)groq\.com$/, assistant: ['.prose'] },
    { host: /(^|\.)you\.com$/, assistant: ['.prose', '[data-testid="assistant-message"]'] },
    { host: /(^|\.)poe\.com$/, assistant: ['.Message_botMessageBubble'] },
    { host: /(^|\.)huggingface\.co$/ , assistant: ['.prose'] }
  ];

  // Generic selectors used for "extra sites" and "all sites" modes.
  const GENERIC_ASSISTANT = ['[data-message-author-role="assistant"]', 'model-response', '.font-claude-message', '.prose', '[data-role="assistant"]'];

  // Block-level children that carry a "unit" of recommendation text.
  const BLOCK_SELECTOR = "p, li, h1, h2, h3, h4, td, th, blockquote, .markdown > *, .prose > *";

  // Skip inside these (code, our own chrome, user input).
  const SKIP_SELECTOR = "pre, code, .rd-wrap, [data-rd], input, textarea";

  let settings = Object.assign({}, DEFAULTS);
  let observer = null;
  let timer = null;
  let stats = { sponsored: 0, possible: 0, total: 0 };
  let activeSite = null; // {assistant:[...]} or null when generic

  // ---------------------------------------------------------------
  // Settings
  // ---------------------------------------------------------------
  function loadSettings() {
    return new Promise(function (resolve) {
      try {
        chrome.storage.sync.get(DEFAULTS, function (items) {
          settings = Object.assign({}, DEFAULTS, items || {});
          resolve(settings);
        });
      } catch (e) {
        settings = Object.assign({}, DEFAULTS);
        resolve(settings);
      }
    });
  }

  chrome.storage.onChanged.addListener(function (changes, area) {
    if (area !== "sync") return;
    let changed = false;
    for (const k in DEFAULTS) {
      if (changes[k]) { settings[k] = changes[k].newValue; changed = true; }
    }
    if (!changed) return;
    if (!settings.enabled) {
      RD.overlay.clearAll();
      stopObserver();
    } else {
      activeSite = resolveActiveSite();
      if (!activeSite) { RD.overlay.clearAll(); stopObserver(); return; }
      startObserver();
      scheduleScan();
    }
  });

  // ---------------------------------------------------------------
  // Site resolution
  // ---------------------------------------------------------------
  function resolveActiveSite() {
    const host = location.hostname;
    if (settings.whitelist.indexOf(host) !== -1) return null;

    for (const cfg of SITE_CONFIG) {
      if (cfg.host.test(host)) return { assistant: cfg.assistant };
    }
    if (settings.extraSites.indexOf(host) !== -1) return { assistant: GENERIC_ASSISTANT };
    if (settings.blockAllSites) return { assistant: GENERIC_ASSISTANT };
    return null;
  }

  // ---------------------------------------------------------------
  // Scanning
  // ---------------------------------------------------------------
  function textOf(el) {
    return (el.innerText || el.textContent || "").trim();
  }

  function getBlocks(assistantEl) {
    const blocks = [];
    const candidates = assistantEl.querySelectorAll(BLOCK_SELECTOR);
    if (candidates.length) {
      for (const c of candidates) {
        if (c.closest && c.closest(SKIP_SELECTOR)) continue;
        if (RD.overlay.isFlagged(c)) continue;
        blocks.push(c);
      }
    } else {
      // No block structure — treat the container itself as one block.
      blocks.push(assistantEl);
    }
    return blocks;
  }

  function findAssistantRoots() {
    if (!activeSite) return [];
    const out = [];
    for (const sel of activeSite.assistant) {
      try {
        const nodes = document.querySelectorAll(sel);
        if (nodes.length) {
          for (const n of nodes) out.push(n);
          break; // first selector that matches wins
        }
      } catch (e) { /* invalid selector — ignore */ }
    }
    return out;
  }

  function scan() {
    if (!settings.enabled || !activeSite) return;
    const roots = findAssistantRoots();
    if (!roots.length) return;

    let newSponsored = 0, newPossible = 0, snippets = [];

    for (const root of roots) {
      const blocks = getBlocks(root);
      for (const el of blocks) {
        if (RD.overlay.isFlagged(el)) continue;
        if (el.closest && el.closest("[data-message-author-role='user']")) continue; // skip user turns
        const text = textOf(el);
        if (text.length < 8) continue;
        const result = RD.analyzeBlock(text);
        const severity = RD.classify(result, settings.sensitivity);
        if (!severity) continue;

        const flagged = RD.overlay.flag(el, severity, text, settings.mode);
        if (flagged) {
          if (severity === "sponsored") newSponsored++;
          else newPossible++;
          snippets.push({ severity, text: text.slice(0, 200) });
        }
      }
    }

    if (newSponsored || newPossible) {
      stats.sponsored += newSponsored;
      stats.possible += newPossible;
      stats.total = stats.sponsored + stats.possible;
      reportStats(snippets);
    }
  }

  function scheduleScan() {
    if (timer) return;
    timer = setTimeout(function () {
      timer = null;
      scan();
    }, 350);
  }

  // ---------------------------------------------------------------
  // Mutation observation
  // ---------------------------------------------------------------
  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(function (mutations) {
      let relevant = false;
      for (const m of mutations) {
        // Ignore mutations caused by our own overlay chrome.
        if (m.target && m.target.closest && m.target.closest(".rd-wrap")) continue;
        for (const n of (m.addedNodes || [])) {
          if (n.nodeType === 1 && (n.classList && (n.classList.contains("rd-wrap") || n.classList.contains("rd-badge")))) continue;
          relevant = true;
          break;
        }
        if (relevant) break;
      }
      if (relevant) scheduleScan();
    });
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function stopObserver() {
    if (observer) { observer.disconnect(); observer = null; }
    if (timer) { clearTimeout(timer); timer = null; }
  }

  // ---------------------------------------------------------------
  // Stats reporting (to background, for badge + popup)
  // ---------------------------------------------------------------
  let lastReport = 0;
  function reportStats(snippets) {
    try {
      chrome.runtime.sendMessage({
        type: "rd-stats",
        stats: stats,
        snippets: snippets || [],
        host: location.hostname
      });
    } catch (e) { /* background may not be ready */ }
  }

  // Reveal callback — notify background for aggregate "reveals" count.
  RD.onReveal = function (revealed, severity) {
    try {
      chrome.runtime.sendMessage({ type: "rd-reveal", revealed, severity });
    } catch (e) {}
  };

  // ---------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------
  function boot() {
    if (!document.body) { setTimeout(boot, 100); return; }
    loadSettings().then(function () {
      if (!settings.enabled) return;
      activeSite = resolveActiveSite();
      if (!activeSite) return;
      startObserver();
      scheduleScan();
      // Initial scan after layout settles.
      setTimeout(scan, 700);
      setTimeout(scan, 1800);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
