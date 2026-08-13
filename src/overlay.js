/**
 * Real Deal — overlay.
 * Applies blur / highlight / label + reveal to flagged DOM blocks.
 * Idempotent and mutation-safe.
 */
(function () {
  "use strict";

  const G = (typeof globalThis !== "undefined" ? globalThis : self);
  const RD = (G.__REALDEAL__ = G.__REALDEAL__ || {});

  const WRAP_CLASS = "rd-wrap";
  const FLAG_CLASS = "rd-flag";
  const REVEALED_CLASS = "rd-revealed";
  const BADGE_CLASS = "rd-badge";
  const STYLE_ID = "rd-style";

  let injected = false;

  function injectStyle() {
    if (injected || document.getElementById(STYLE_ID)) return;
    injected = true;
    const css = `
      .rd-wrap{position:relative;display:block;}
      .rd-wrap .rd-flag{cursor:pointer;transition:filter .18s ease,background .18s ease;}
      .rd-wrap .rd-flag.rd-mode-blur{filter:blur(7px) saturate(0.85);}
      .rd-wrap .rd-flag.rd-mode-blur.rd-revealed{filter:none;}
      .rd-wrap .rd-flag.rd-mode-highlight{background:rgba(234,88,12,.13);outline:2px dashed #ea580c;outline-offset:2px;}
      .rd-wrap .rd-flag.rd-mode-label{filter:none;}
      .rd-badge{position:absolute;top:-1px;left:0;z-index:99999;
        display:inline-flex;align-items:center;gap:4px;
        font:600 10px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;
        letter-spacing:.02em;color:#fff;padding:1px 7px;border-radius:3px;
        border:none;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.35);}
      .rd-badge:hover{filter:brightness(1.1);}
      .rd-badge.rd-sponsored{background:#b91c1c;}
      .rd-badge.rd-possible{background:#b45309;}
      .rd-wrap:hover .rd-flag.rd-mode-blur{filter:blur(3px) saturate(0.9);}
    `;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  function isFlagged(el) {
    return !!el.dataset.rdFlagged;
  }

  /**
   * Wrap + flag a block element with a severity badge.
   * mode: "blur" | "highlight" | "label"
   * @returns {boolean} true if flagged
   */
  function flag(el, severity, snippet, mode) {
    if (!el || el.nodeType !== 1 || isFlagged(el)) return false;
    if (el.classList.contains(WRAP_CLASS) || el.classList.contains(BADGE_CLASS)) return false;
    if (el.closest && el.closest(".rd-wrap")) return false;

    const m = mode || "blur";
    injectStyle();

    const wrap = document.createElement("div");
    wrap.className = WRAP_CLASS;
    wrap.dataset.rd = "1";

    const badge = document.createElement("button");
    badge.type = "button";
    badge.className = BADGE_CLASS + (severity === "sponsored" ? " rd-sponsored" : " rd-possible");
    const sponsored = severity === "sponsored";
    badge.textContent = sponsored
      ? "⚠ sponsored rec — tap to reveal"
      : "⚠ possible rec — tap to reveal";
    if (m === "highlight") badge.textContent = sponsored ? "⚠ sponsored rec" : "⚠ possible rec";
    if (m === "label") badge.textContent = sponsored ? "⚠ sponsored" : "⚠ possible";
    badge.title = (snippet || "").slice(0, 300);

    el.parentNode.insertBefore(wrap, el);
    wrap.appendChild(badge);
    wrap.appendChild(el);

    el.classList.add(FLAG_CLASS);
    el.classList.add("rd-mode-" + m);
    if (sponsored) el.classList.add("rd-sponsored");
    else el.classList.add("rd-possible");
    el.dataset.rdFlagged = "1";
    el.dataset.rdSeverity = severity;
    el.dataset.rdSnippet = (snippet || "").slice(0, 500);

    badge.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      el.classList.toggle(REVEALED_CLASS);
      const revealed = el.classList.contains(REVEALED_CLASS);
      if (m === "blur") {
        badge.textContent = revealed ? "shown" : (el.dataset.rdSeverity === "sponsored" ? "⚠ sponsored rec — tap to reveal" : "⚠ possible rec — tap to reveal");
      }
      if (RD.onReveal) RD.onReveal(revealed, el.dataset.rdSeverity);
    });

    return true;
  }

  /** Unwrap and clean all flags (used when disabling live). */
  function clearAll() {
    const wraps = Array.prototype.slice.call(document.querySelectorAll("." + WRAP_CLASS));
    wraps.forEach(function (w) {
      const flagged = w.querySelector("." + FLAG_CLASS);
      if (flagged) {
        flagged.classList.remove(FLAG_CLASS, "rd-sponsored", "rd-possible", REVEALED_CLASS,
          "rd-mode-blur", "rd-mode-highlight", "rd-mode-label");
        delete flagged.dataset.rdFlagged;
        delete flagged.dataset.rdSeverity;
        delete flagged.dataset.rdSnippet;
        while (flagged.firstChild) w.parentNode.insertBefore(flagged.firstChild, w);
        w.parentNode.removeChild(flagged);
      }
      const badge = w.querySelector("." + BADGE_CLASS);
      if (badge) badge.remove();
      w.remove();
    });
  }

  RD.overlay = { flag, clearAll, isFlagged };
})();
