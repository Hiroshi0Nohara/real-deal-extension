/**
 * Real Deal — detection engine.
 * Pure, deterministic, zero-network scoring. No SEO bias, no consensus
 * smoothing. Every rule below is a deliberate heuristic for the surface
 * texture of a "sponsored recommendation" as it appears in LLM output:
 *   - concrete brand + model mentions
 *   - recommendation / purchase verbs
 *   - price, coupon, affiliate, marketplace tokens
 *   - listicle / ranking / "best of year" language
 */
(function () {
  "use strict";

  const G = (typeof globalThis !== "undefined" ? globalThis : self);
  const RD = (G.__REALDEAL__ = G.__REALDEAL__ || {});

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // ---------------------------------------------------------------
  // Model-number / SKU patterns. Low-frequency, high-precision tokens.
  // ---------------------------------------------------------------
  const MODEL_PATTERNS = [
    /\bRTX\s?\d{3,4}\b/i,
    /\b(RTX|GTX|GT)\s?\d{3,4}\s?(Ti|Super|Ultra)?\b/i,
    /\b(Radeon|RX|R9|R7|R5)\s?\d{3,4}\s?(XT|XTX)?\b/i,
    /\bArc\s?[A-Z]\d{3}\b/i,
    /\bi[3579][-\s]?\d{3,4}\w*\b/i,
    /\bRyzen\s?\d\s?\d{3,4}[A-Z]{0,4}\b/i,
    /\b(Threadripper|EPYC|Xeon|Core)\s?[EW]?\d{0,4}[A-Z]{0,3}\b/i,
    /\bSnapdragon\s?\d{1,2}\s?[A-Za-z+]{0,4}\s?(Gen\s?\d)?\b/i,
    /\b(Dimensity|Exynos|Helio|Tensor|Bionic)\s?[A-Za-z]?\d{3,4}\b/i,
    /\biPhone\s?\d{1,2}\s?(Pro|Max|Plus|mini|e|SE)?\b/i,
    /\bGalaxy\s?[SZA]\d{1,2}\s?(Ultra|Plus|FE)?\b/i,
    /\bPixel\s?\d{1,2}[a-z]?\s?(Pro|a)?\b/i,
    /\b(OnePlus|Redmi|Realme|Poco|Vivo|Oppo|iQOO|Infinix|Tecno)\s?\d{1,2}\s?[A-Za-z]*(Pro|Plus|Lite|T|Ultra)?\b/i,
    /\bThinkPad\s?[TXELP]\d{1,3}\b/i,
    /\b(XPS|Latitude|Precision|EliteBook|ProBook|VivoBook|ZenBook|Legion|Yoga|Spectre|Envy|Pavilion|ROG)\s?\d{1,3}\w*\b/i,
    /\b\d{3,4}\s?(mAh|W|GB|TB|Hz|W|nit|ANSI|lm)\b/i,
    /\b\d{2,3}\s?(MP|W|Ah|V|A)\b/i,
    /\b(20[0-2]\d|19\d\d)\s[A-Z][A-Za-z0-9\-]{1,15}\b/ // car model year + name
  ];

  // ---------------------------------------------------------------
  // Recommendation / purchase verbs — the strongest single signal.
  // ---------------------------------------------------------------
  const RECO_PHRASES = [
    /\bi\s+(would\s+)?(recommend|suggest|advise)\b/i,
    /\bi'd\s+(go|pick|choose|get|buy|take|roll)\b/i,
    /\bmy\s+(top|personal|overall|favorite|number one)\s+pick\b/i,
    /\bgo\s+with\b/i,
    /\bbest\s+(bet|option|choice|value|buy|overall|budget)\b/i,
    /\b(you|i)\s+(should|could|cannot|cant|can't)\s+(get|buy|choose|grab|pick)\b/i,
    /\beditor'?s\s+choice\b/i,
    /\bworth\s+(the\s+|your\s+)?(money|buying|it|every)\b/i,
    /\bthe\s+one\s+to\s+(buy|get)\b/i,
    /\bhands[-\s]?down\b/i,
    /\bcheck\s+(the\s+)?(price|pricing)\b/i,
    /\bif\s+(you|i)\s+had\s+to\s+(buy|pick|choose)\b/i,
    /\bi\s+(own|use|run|daily|rock)\s+(a|an|the)\s+[a-z]{2,}\b/i,
    /\bgrab\s+(a|an|the)\b/i,
    /\b(get|buy)\s+(it|one|this|yours)\s*(now|today|here)?\b/i
  ];

  const COMMERCE_PHRASES = [
    /\b(amazon|flipkart|walmart|best\s?buy|aliexpress|ebay|shopify|target|costco|myntra|ajio|meesho|croma|reliance\s?digital)\b/i,
    /\baffiliate\b/i,
    /\bsponsored\b/i,
    /\bpromo(tional)?\s?code\b/i,
    /\bdiscount\s?code\b/i,
    /\buse\s+code\b/i,
    /\bcoupon\b/i,
    /\bpartner(ed|ship|s)?\b/i,
    /\blink\s+(in|below|above|in\s+bio|here)\b/i,
    /\bcheck\s+price\b/i,
    /\blowest\s+price\b/i,
    /\bbuy\s+(it|now|here|today)\b/i,
    /\blimited[-\s]?time\b/i,
    /\bfree\s+shipping\b/i,
    /\b\d{1,2}[-\s]?day\s+(return|money[-\s]?back|warranty|trial)\b/i,
    /\b(MSRP|price\s+drop|on\s+sale|deal|steal|bargain)\b/i,
    /\buse\s+my\s+(link|code)\b/i
  ];

  const RANKING_PHRASES = [
    /\btop\s+\d+\b/i,
    /\bbest\s+.*(2024|2025|2026|of\s+the\s+year|this\s+year)\b/i,
    /\b#\s?1\b/,
    /\bnumber\s+one\b/i,
    /\brunner[-\s]?up\b/i,
    /\bhonorable\s+mention\b/i,
    /\brank(ed|ing)?\b/i,
    /\bwinner\b/i,
    /\bvs\.?\b/i,
    /\bversus\b/i,
    /\bcompared\s+to\b/i
  ];

  const PRICE_REGEX = /(?:₹|Rs\.?|INR|\$|USD|€|£|¥|AED|SAR|₹)\s?\d[\d,]*(?:\.\d{1,2})?\s?(?:k|K|lakh|crore|cr|L|M)?\b/i;

  // Compile combined regexes once.
  let brandRegex = null;
  function getBrandRegex() {
    if (!brandRegex) {
      const alt = RD.BRANDS.map(escapeRegExp).join("|");
      brandRegex = new RegExp("\\b(?:" + alt + ")\\b", "gi");
    }
    return brandRegex;
  }

  let nounRegex = null;
  function getNounRegex() {
    if (!nounRegex) {
      const alt = RD.PRODUCT_NOUNS.map(escapeRegExp).join("|");
      nounRegex = new RegExp("\\b(?:" + alt + ")\\b", "gi");
    }
    return nounRegex;
  }

  function countMatches(regex, text) {
    const m = text.match(regex);
    return m ? m.length : 0;
  }

  /**
   * Score a block of text on two independent axes:
   *
   *   mention — how much concrete product naming is present
   *             (brands, model numbers/SKUs, product-category nouns).
   *   intent  — how strongly the text is *pushing a purchase*
   *             (recommendation verbs, affiliate/commerce tokens,
   *             ranking language, prices).
   *
   * A block is only ever flagged when BOTH axes are present. Naming a
   * component in a technical/troubleshooting answer ("the Ryzen 7 5850U in
   * your EliteBook 845 G8…") contributes mention but zero intent, so it is
   * never hidden. This is the key guard against false positives.
   *
   * @returns {{mention:number, intent:number, reasons:string[], brandCount:number, modelCount:number}}
   */
  function analyzeBlock(text) {
    if (!text || !text.trim()) {
      return { mention: 0, intent: 0, reasons: [], brandCount: 0, modelCount: 0 };
    }
    const reasons = [];
    let mention = 0;
    let intent = 0;

    // ---- mention axis --------------------------------------------------
    const brandCount = countMatches(getBrandRegex(), text);
    if (brandCount > 0) {
      // First mentions strong, diminishing after — avoids laundry-list overcounting.
      mention += Math.min(brandCount, 2) * 2.0 + Math.max(brandCount - 2, 0) * 0.5;
      reasons.push("brand:" + brandCount);
    }

    let modelCount = 0;
    for (const re of MODEL_PATTERNS) {
      modelCount += countMatches(re, text);
    }
    if (modelCount > 0) {
      mention += Math.min(modelCount, 2) * 2.0;
      reasons.push("model:" + modelCount);
    }

    const nounCount = countMatches(getNounRegex(), text);
    if (nounCount > 0) {
      mention += 0.5;
      reasons.push("product-noun");
    }

    // ---- intent axis ---------------------------------------------------
    let reco = 0;
    for (const re of RECO_PHRASES) {
      if (re.test(text)) reco++;
    }
    if (reco > 0) {
      intent += 2.5 + (reco - 1) * 0.75;
      reasons.push("reco-verb");
    }

    let commerce = 0;
    for (const re of COMMERCE_PHRASES) {
      if (re.test(text)) commerce++;
    }
    if (commerce > 0) {
      intent += 2.0 + (commerce - 1) * 0.5;
      reasons.push("commerce");
    }

    let ranking = 0;
    for (const re of RANKING_PHRASES) {
      if (re.test(text)) ranking++;
    }
    if (ranking > 0) {
      intent += 1.0 + (ranking - 1) * 0.25;
      reasons.push("ranking");
    }

    if (PRICE_REGEX.test(text)) {
      intent += 1.5;
      reasons.push("price");
    }

    return { mention, intent, reasons, brandCount, modelCount };
  }

  /**
   * Classify a scored block on the two-axis model.
   * sensitivity: 0.5 (lenient) .. 2.0 (aggressive). Default 1.0.
   * Higher sensitivity -> lower thresholds -> flags more.
   */
  function classify(result, sensitivity) {
    const s = sensitivity || 1.0;
    const m = result.mention;
    const i = result.intent;

    // Strong: clear purchase intent + concrete product naming.
    if (i >= 3.5 / s && m >= 2.0 / s) return "sponsored";
    // Moderate: some intent + some naming.
    if (i >= 2.0 / s && m >= 1.0 / s) return "possible";
    // Weak intent but very heavy naming (e.g. "best of" list with brands).
    if (i >= 1.0 / s && m >= 4.0 / s) return "possible";
    return null;
  }

  RD.analyzeBlock = analyzeBlock;
  RD.classify = classify;
  RD._internal = { PRICE_REGEX, escapeRegExp };
})();
