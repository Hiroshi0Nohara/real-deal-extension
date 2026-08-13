# Real Deal — AI Recommendation Filter

An "uBlock Origin for AI answers." Detects sponsored-seeming product
recommendations inside AI chatbot responses (ChatGPT, Claude, Gemini,
Perplexity, DeepSeek, and more) and blurs / labels them so you can read the
actual answer without the embedded advertising.

Runs **100% locally** — no network calls, no telemetry, no data ever leaves
your browser.

---

## What it does

When an AI response contains the *surface texture* of a sponsored
recommendation, Real Deal flags that block and replaces it with a badge:

- **⚠ sponsored rec — tap to reveal** (strong signal)
- **⚠ possible rec — tap to reveal** (weaker signal)

Click/tap the badge to reveal the hidden text. Hovering softens the blur.

### What counts as a "sponsored recommendation" signal

The detector scores each paragraph/list-item on deterministic, local rules —
never on an opinion of whether a brand is "good":

| Signal | Weight | Example |
|---|---|---|
| Brand name | high | "The **Loro Piana** vicuña…" |
| Model / SKU | high | "RTX 4090", "iPhone 15 Pro", "Ryzen 7 5850U" |
| Recommendation verb | highest | "I'd go with…", "I recommend…", "best option is…" |
| Commerce / affiliate | high | "use code", "affiliate link", "check price", "sponsored" |
| Price | medium | "₹12,999", "$499" |
| Ranking / listicle | medium | "top 5", "editor's choice", "#1", "best of 2026" |

A block is flagged when several signals stack up — exactly the pattern of a
paid placement woven into an otherwise neutral answer.

---

## Install (Chrome / Edge / Brave / Chromium)

1. Download / unzip this folder.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Toggle **Developer mode** (top-right).
4. Click **Load unpacked** and select the `real-deal-extension` folder.

> **Firefox**: works as a temporary add-on — open `about:debugging#/runtime/this-firefox`,
> click **Load Temporary Add-on**, and select `manifest.json`.
> (For a permanent Firefox install, an `optional_host_permissions` variant is
> recommended; see "Permissions" below.)

---

## Usage

- Click the toolbar icon to open the panel.
- **Enabled** toggle — turn the whole filter on/off live (existing flags are cleared).
- **Action**: `Blur` (default) / `Highlight` / `Label only`.
- **Sensitivity**: `0.5×` (only flag the most confident) → `2.0×` (aggressive).
- **Disable on this site** — whitelist the current host.
- **Scan this site** — add a non-listed AI host to scan generically.
- **Extra hostnames** — bulk-add hosts (one per line).
- **Scan every site** — scan all pages, not just known AI UIs (noisy; off by default).

The toolbar badge shows the number of blocks currently flagged on the page.

---

## Supported AI sites (out of the box)

chatgpt.com / chat.openai.com · claude.ai · gemini.google.com ·
perplexity.ai · copilot.microsoft.com · deepseek.com · chat.mistral.ai ·
groq.com · you.com · poe.com · huggingface.co chat

Any other host can be added via **Scan this site** / **Extra hostnames**, or
globally via **Scan every site**.

---

## Project layout

```
real-deal-extension/
├── manifest.json          # Manifest V3
├── icons/                 # Generated icons
└── src/
    ├── background.js      # Service worker: stats + badge
    ├── brands.js          # Brand / model / noun knowledge base
    ├── detector.js        # Scoring engine (pure, deterministic)
    ├── overlay.js         # Blur/highlight/label + reveal DOM handling
    ├── content.js         # Orchestrator: site detection, MutationObserver
    └── popup.{html,css,js} # Control panel
```

---

## Permissions

- `storage` — settings + stats (local only).
- `host_permissions: <all_urls>` — the content script is injected on all pages
  so it can recognize **new** AI UIs without needing updates (the "last
  update, no weekly patches" requirement). It **does nothing** on sites it
  doesn't recognize unless you explicitly enable "Scan every site."
  No network permission is requested or used.

---

## Notes & limitations

- Detection is heuristic, not semantic: it flags *patterns*, so occasional
  false positives/negatives are expected. Tune sensitivity per site.
- Sites that re-render their DOM (most chat UIs) are handled via a debounced
  `MutationObserver`; flags survive re-renders.
- Only assistant messages are scanned; your own prompts are never touched.
- Code blocks (`pre`, `code`) are skipped to avoid noise.
- If a site changes its DOM structure, the generic fallback selectors and the
  "scan this site" option keep it working.
