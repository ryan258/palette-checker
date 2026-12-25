/**
 * ChromaCheck - Shared contrast calculation functions.
 * Extracted from the main palette-checker app.
 * Pure functions only - no DOM, no state, no side effects.
 */

function isValidHex(hex) {
  return /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(hex);
}

function expandHex(hex) {
  if (hex.length === 4) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return hex;
}

function hexToRgb(hex) {
  if (!isValidHex(hex)) return null;
  const expanded = expandHex(hex);
  return {
    r: parseInt(expanded.slice(1, 3), 16) / 255,
    g: parseInt(expanded.slice(3, 5), 16) / 255,
    b: parseInt(expanded.slice(5, 7), 16) / 255,
  };
}

function getRelativeLuminance(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const processChannel = (c) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return (
    0.2126 * processChannel(rgb.r) +
    0.7152 * processChannel(rgb.g) +
    0.0722 * processChannel(rgb.b)
  );
}

function getContrastRatio(textHex, bgHex) {
  const l1 = getRelativeLuminance(textHex);
  const l2 = getRelativeLuminance(bgHex);
  const lightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return (lightest + 0.05) / (darkest + 0.05);
}

function getComplianceLevel(ratio) {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "AA Large";
  return "Fail";
}

function formatContrastRatio(ratio) {
  return `${ratio.toFixed(2)}:1`;
}

// APCA 0.0.98G
const APCA_RCO = 0.2126729;
const APCA_GCO = 0.7151522;
const APCA_BCO = 0.072175;

function calcAPCA(textHex, bgHex) {
  const textRgb = hexToRgb(textHex);
  const bgRgb = hexToRgb(bgHex);
  if (!textRgb || !bgRgb) return 0;

  let yTxt =
    Math.pow(textRgb.r, 2.4) * APCA_RCO +
    Math.pow(textRgb.g, 2.4) * APCA_GCO +
    Math.pow(textRgb.b, 2.4) * APCA_BCO;
  let yBg =
    Math.pow(bgRgb.r, 2.4) * APCA_RCO +
    Math.pow(bgRgb.g, 2.4) * APCA_GCO +
    Math.pow(bgRgb.b, 2.4) * APCA_BCO;

  if (yTxt < 0.022) yTxt += Math.pow(0.022 - yTxt, 1.414);
  if (yBg < 0.022) yBg += Math.pow(0.022 - yBg, 1.414);

  if (Math.abs(yBg - yTxt) < 0.0005) return 0;

  let sapc;
  if (yBg > yTxt) {
    sapc = (Math.pow(yBg, 0.56) - Math.pow(yTxt, 0.57)) * 1.14;
    return sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
  }
  sapc = (Math.pow(yBg, 0.65) - Math.pow(yTxt, 0.62)) * 1.14;
  return sapc > -0.1 ? 0 : (sapc + 0.027) * 100;
}

function getAPCAComplianceLevel(lc, fontSize, fontWeight) {
  const absLc = Math.abs(lc);
  const size = parseFloat(fontSize) || 16;
  const weight = parseInt(fontWeight, 10) || 400;

  // APCA Lookup approximations (simplified for Bronze/Silver mapping)
  // Bronze: readable, Silver: preferred
  if (absLc >= 90) return "AAA"; // Generic catch-all for very high contrast
  if (absLc >= 60) return "AA"; // Silver body text minimum (all font sizes)

  if (size >= 24 || (size >= 18 && weight >= 700)) {
    if (absLc >= 45) return "AA Large"; // Silver large text
  }

  return "Fail";
}

function getLevelRank(level) {
  switch (level) {
    case "Fail":
      return 0;
    case "AA Large":
      return 1;
    case "AA":
      return 2;
    case "AAA":
      return 3;
    default:
      return 0;
  }
}

function formatAPCAScore(lc) {
  const sign = lc > 0 ? "+" : "";
  return `Lc ${sign}${lc.toFixed(1)}`;
}

function normalizeStandard(standard = "WCAG21") {
  switch (standard) {
    case "WCAG22":
    case "APCA":
      return standard;
    default:
      return "WCAG21";
  }
}

function shouldIncludeIssueType(type, standard = "WCAG21") {
  const activeStandard = normalizeStandard(standard);

  switch (type) {
    case "target-size":
    case "focus-indicator":
      return activeStandard === "WCAG22";
    case "link-contrast":
      return activeStandard !== "APCA";
    default:
      return true;
  }
}

function getContextualComplianceLevel(ratio, fontSize, fontWeight) {
  const size = parseFloat(fontSize);
  const weight = parseInt(fontWeight, 10) || 400;

  // WCAG 2.1 / 2.2 rules
  const isLarge = size >= 24 || (size >= 18.66 && weight >= 700);

  if (isLarge) {
    if (ratio >= 4.5) return "AAA";
    if (ratio >= 3) return "AA Large";
    return "Fail";
  }

  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  return "Fail";
}

// Phase 3: Color Suggestion Math

function hexToHsl(hex) {
  const rgb = hexToRgb(hex);
  if (!rgb) return { h: 0, s: 0, l: 0 };

  const r = rgb.r;
  const g = rgb.g;
  const b = rgb.b;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h,
    s,
    l = (max + min) / 2;

  if (max === min) {
    h = s = 0; // achromatic
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h, s, l };
}

function hslToHex(h, s, l) {
  let r, g, b;

  if (s === 0) {
    r = g = b = l; // achromatic
  } else {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (x) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function suggestPassingColor(hexToChange, fixedHex, targetRatio = 4.5) {
  const startHsl = hexToHsl(hexToChange);

  // Try lightening
  let lightPassed = null;
  for (let l = Math.max(0, startHsl.l); l <= 1; l += 0.01) {
    const candidate = hslToHex(startHsl.h, startHsl.s, l);
    if (getContrastRatio(candidate, fixedHex) >= targetRatio) {
      lightPassed = candidate;
      break;
    }
  }

  // Try darkening
  let darkPassed = null;
  for (let l = Math.min(1, startHsl.l); l >= 0; l -= 0.01) {
    const candidate = hslToHex(startHsl.h, startHsl.s, l);
    if (getContrastRatio(candidate, fixedHex) >= targetRatio) {
      darkPassed = candidate;
      break;
    }
  }

  if (!lightPassed && !darkPassed) return null; // Unlikely but possible with very low target ratios
  if (!lightPassed) return darkPassed;
  if (!darkPassed) return lightPassed;

  // If both are possible, pick the one closer in original lightness
  const lightDiff = Math.abs(hexToHsl(lightPassed).l - startHsl.l);
  const darkDiff = Math.abs(startHsl.l - hexToHsl(darkPassed).l);
  return lightDiff < darkDiff ? lightPassed : darkPassed;
}

function suggestPassingColorAPCA(
  hexToChange,
  fixedHex,
  targetLc = 60,
  isForeground = true,
) {
  const startHsl = hexToHsl(hexToChange);
  if (!startHsl) return null;

  const scoreFor = (candidate) =>
    Math.abs(
      isForeground
        ? calcAPCA(candidate, fixedHex)
        : calcAPCA(fixedHex, candidate),
    );

  if (scoreFor(hexToChange) >= targetLc) {
    return hexToChange.toLowerCase();
  }

  let lightPassed = null;
  for (let l = Math.max(0, startHsl.l); l <= 1; l += 0.01) {
    const candidate = hslToHex(startHsl.h, startHsl.s, l);
    if (scoreFor(candidate) >= targetLc) {
      lightPassed = candidate;
      break;
    }
  }

  let darkPassed = null;
  for (let l = Math.min(1, startHsl.l); l >= 0; l -= 0.01) {
    const candidate = hslToHex(startHsl.h, startHsl.s, l);
    if (scoreFor(candidate) >= targetLc) {
      darkPassed = candidate;
      break;
    }
  }

  if (!lightPassed && !darkPassed) return null;
  if (!lightPassed) return darkPassed;
  if (!darkPassed) return lightPassed;

  const lightDiff = Math.abs(hexToHsl(lightPassed).l - startHsl.l);
  const darkDiff = Math.abs(startHsl.l - hexToHsl(darkPassed).l);
  return lightDiff < darkDiff ? lightPassed : darkPassed;
}

const fixSuggestionCache = new Map();

function getSuggestedFixes(textHex, bgHex, targetRatio = 4.5, options = {}) {
  const originalText = textHex.toLowerCase();
  const originalBg = bgHex.toLowerCase();
  const useApca = options?.standard === "APCA";
  const targetLc = Number.isFinite(options?.targetLc) ? options.targetLc : 60;
  const cacheKey = useApca
    ? `${originalText}:${originalBg}:APCA:${targetLc}`
    : `${originalText}:${originalBg}:${targetRatio}`;
  if (fixSuggestionCache.has(cacheKey)) {
    return fixSuggestionCache.get(cacheKey);
  }

  const textSuggestion = useApca
    ? suggestPassingColorAPCA(originalText, originalBg, targetLc, true)
    : suggestPassingColor(originalText, originalBg, targetRatio);
  const bgSuggestion = useApca
    ? suggestPassingColorAPCA(originalBg, originalText, targetLc, false)
    : suggestPassingColor(originalBg, originalText, targetRatio);

  const buildOption = (property, original, suggestion, other) => {
    if (!suggestion) return null;

    const beforeRatio = getContrastRatio(originalText, originalBg);
    const nextText = property === "color" ? suggestion : originalText;
    const nextBg = property === "background-color" ? suggestion : originalBg;
    const afterRatio = getContrastRatio(nextText, nextBg);
    const beforeApca = calcAPCA(originalText, originalBg);
    const afterApca = calcAPCA(nextText, nextBg);
    const originalHsl = hexToHsl(original);
    const nextHsl = hexToHsl(suggestion);

    return {
      property,
      original,
      suggestion,
      fixedHex: other,
      beforeRatio,
      afterRatio,
      beforeApca,
      afterApca,
      delta:
        Math.abs(originalHsl.h - nextHsl.h) * 0.25 +
        Math.abs(originalHsl.s - nextHsl.s) * 0.25 +
        Math.abs(originalHsl.l - nextHsl.l) * 0.5,
    };
  };

  const textOption = buildOption(
    "color",
    originalText,
    textSuggestion,
    originalBg,
  );
  const backgroundOption = buildOption(
    "background-color",
    originalBg,
    bgSuggestion,
    originalText,
  );

  let recommended = textOption;
  if (
    backgroundOption &&
    (!recommended || backgroundOption.delta < recommended.delta)
  ) {
    recommended = backgroundOption;
  }

  const result = {
    text: textOption,
    background: backgroundOption,
    recommended,
  };
  if (fixSuggestionCache.size > 500) {
    const firstKey = fixSuggestionCache.keys().next().value;
    fixSuggestionCache.delete(firstKey);
  }
  fixSuggestionCache.set(cacheKey, result);
  return result;
}

function getAPCAMinimumRequirements(lc) {
  const abs = Math.abs(lc);
  if (abs < 15) return "Invisible (Do not use)";
  if (abs < 30) return "Not recommended for text";
  if (abs < 45) return "Large spot text (36px+)";
  if (abs < 60) return "Large text (24px/400 or 18px/700)";
  if (abs < 75) return "Body text (18px/400 or 14px/700)";
  if (abs < 90) return "Small text (14px/400)";
  return "Fluent text (All sizes)";
}

function getAPCAPolarity(lc) {
  if (lc === 0) {
    return {
      key: "neutral",
      label: "Neutral polarity",
      description: "The foreground and background are too close to separate.",
    };
  }

  if (lc > 0) {
    return {
      key: "dark-on-light",
      label: "Dark text on light",
      description:
        "Positive APCA polarity. Dark foreground over a lighter background.",
    };
  }

  return {
    key: "light-on-dark",
    label: "Light text on dark",
    description:
      "Negative APCA polarity. Light foreground over a darker background.",
  };
}

function getAPCARecommendationDetails(lc) {
  const abs = Math.abs(lc);
  const polarity = getAPCAPolarity(lc);
  const minimumText = getAPCAMinimumRequirements(lc);

  let tier = "Unsafe";
  if (abs >= 75) tier = "Gold";
  else if (abs >= 60) tier = "Silver";
  else if (abs >= 45) tier = "Bronze";

  return {
    tier,
    minimumText,
    polarity,
    summary:
      tier === "Unsafe"
        ? `${polarity.label}. Increase contrast before relying on this pair for readable text.`
        : `${polarity.label}. ${tier} guidance: ${minimumText}.`,
  };
}

// Phase 4: Color Blindness Math
const CVD_MATRICES = {
  protanopia: [
    0.567, 0.433, 0, 0, 0, 0.558, 0.442, 0, 0, 0, 0, 0.242, 0.758, 0, 0,
  ],
  protanomaly: [
    0.817, 0.183, 0, 0, 0, 0.333, 0.667, 0, 0, 0, 0, 0.125, 0.875, 0, 0,
  ],
  deuteranopia: [0.625, 0.375, 0, 0, 0, 0.7, 0.3, 0, 0, 0, 0, 0.3, 0.7, 0, 0],
  deuteranomaly: [
    0.8, 0.2, 0, 0, 0, 0.258, 0.742, 0, 0, 0, 0, 0.142, 0.858, 0, 0,
  ],
  tritanopia: [
    0.95, 0.05, 0, 0, 0, 0, 0.433, 0.567, 0, 0, 0, 0.475, 0.525, 0, 0,
  ],
  tritanomaly: [
    0.967, 0.033, 0, 0, 0, 0, 0.733, 0.267, 0, 0, 0, 0.183, 0.817, 0, 0,
  ],
  achromatopsia: [
    0.299, 0.587, 0.114, 0, 0, 0.299, 0.587, 0.114, 0, 0, 0.299, 0.587, 0.114,
    0, 0,
  ],
  achromatomaly: [
    0.618, 0.32, 0.062, 0, 0, 0.163, 0.775, 0.062, 0, 0, 0.163, 0.32, 0.516, 0,
    0,
  ],
};

function simulateCVD(hex, type) {
  if (!type || type === "none" || !CVD_MATRICES[type]) return hex;
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const m = CVD_MATRICES[type];
  const r = rgb.r * 255,
    g = rgb.g * 255,
    b = rgb.b * 255;
  const nr = Math.min(
    255,
    Math.max(0, r * m[0] + g * m[1] + b * m[2] + 255 * m[4]),
  );
  const ng = Math.min(
    255,
    Math.max(0, r * m[5] + g * m[6] + b * m[7] + 255 * m[9]),
  );
  const nb = Math.min(
    255,
    Math.max(0, r * m[10] + g * m[11] + b * m[12] + 255 * m[14]),
  );

  const toHex = (x) => Math.round(x).toString(16).padStart(2, "0");
  return `#${toHex(nr)}${toHex(ng)}${toHex(nb)}`;
}

function buildCombinationsData(colors, settings) {
  const uniqueColors = [...new Set(Array.isArray(colors) ? colors : [])];
  const combinations = [];
  const cvdMode = settings?.cvdMode || "none";

  for (let i = 0; i < uniqueColors.length; i += 1) {
    for (let j = 0; j < uniqueColors.length; j += 1) {
      if (i === j) continue;

      const textHex = uniqueColors[i];
      const bgHex = uniqueColors[j];
      const simText = simulateCVD(textHex, cvdMode);
      const simBg = simulateCVD(bgHex, cvdMode);

      const wcagRatio = getContrastRatio(simText, simBg);
      const wcagLevel = getContextualComplianceLevel(wcagRatio, 16, 400);
      const apcaScore = calcAPCA(simText, simBg);
      const apcaLevel = getAPCAComplianceLevel(apcaScore, 16, 400);

      combinations.push({
        textHex,
        bgHex,
        wcagRatio,
        wcagLevel,
        apcaScore,
        apcaLevel,
      });
    }
  }

  return combinations.sort((a, b) => {
    if (settings?.standard === "APCA") {
      const levelDelta = getLevelRank(a.apcaLevel) - getLevelRank(b.apcaLevel);
      if (levelDelta !== 0) return levelDelta;
      return Math.abs(a.apcaScore) - Math.abs(b.apcaScore);
    }

    const levelDelta = getLevelRank(a.wcagLevel) - getLevelRank(b.wcagLevel);
    if (levelDelta !== 0) return levelDelta;
    return a.wcagRatio - b.wcagRatio;
  });
}

const ISSUE_SC_MAP = {
  text: {
    sc: "1.4.3",
    label: "Text contrast",
    criterion: "WCAG 1.4.3 Contrast (Minimum)",
    level: "AA",
    impact: "Low-vision users may be unable to read the affected text.",
    link: "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",
  },
  placeholder: {
    sc: "1.4.3",
    label: "Placeholder contrast",
    criterion: "WCAG 1.4.3 Contrast (Minimum)",
    level: "AA",
    impact:
      "Low-vision users may be unable to read placeholder hints inside form controls.",
    link: "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",
  },
  "non-text": {
    sc: "1.4.11",
    label: "Non-text contrast",
    criterion: "WCAG 1.4.11 Non-text Contrast",
    level: "AA",
    impact:
      "Low-vision users may be unable to perceive the affected control or visual boundary.",
    link: "https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html",
  },
  "focus-indicator": {
    sc: "2.4.7 / 1.4.11",
    label: "Focus indicator contrast",
    criterion: "WCAG 2.4.7 Focus Visible and WCAG 1.4.11 Non-text Contrast",
    level: "AA",
    impact:
      "Keyboard users may be unable to tell which interactive element currently has focus.",
    link: "https://www.w3.org/WAI/WCAG22/Understanding/focus-visible.html",
  },
  "link-contrast": {
    sc: "1.4.1",
    label: "Link differentiation",
    criterion: "WCAG 1.4.1 Use of Color",
    level: "A",
    impact:
      "Users who do not perceive color differences may be unable to distinguish links from surrounding text.",
    link: "https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html",
  },
  "target-size": {
    sc: "2.5.8",
    label: "Target size",
    criterion: "WCAG 2.5.8 Target Size (Minimum)",
    level: "AA",
    impact:
      "People with limited dexterity may have difficulty activating the affected target without errors.",
    link: "https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html",
  },
};

function getIssueSuccessCriterion(type) {
  return (
    ISSUE_SC_MAP[type] || {
      sc: null,
      label: String(type || "Accessibility issue"),
      criterion: "Review against the configured accessibility standard",
      level: null,
      impact:
        "The affected interface may be difficult for some users to operate or understand.",
      link: null,
    }
  );
}

function shouldAnalyzePair(pair, settings) {
  if (!pair || typeof pair !== "object") return false;
  return shouldIncludeIssueType(pair.type, settings?.standard);
}

function buildIssuesData(pairs, settings) {
  const cvdMode = settings?.cvdMode || "none";
  const issueLimit =
    settings?.issueLimit === null
      ? null
      : Number.isInteger(settings?.issueLimit) && settings.issueLimit >= 0
        ? settings.issueLimit
        : 500;

  const issues = (Array.isArray(pairs) ? pairs : [])
    .filter((pair) => shouldAnalyzePair(pair, settings))
    .map((pair) => {
      const simText = simulateCVD(pair.textColor, cvdMode);
      const simBg = simulateCVD(pair.bgColor, cvdMode);

      let wcagRatio = getContrastRatio(simText, simBg);
      let wcagLevel = getContextualComplianceLevel(
        wcagRatio,
        pair.fontSize,
        pair.fontWeight,
      );
      let apcaScore = calcAPCA(simText, simBg);
      let apcaLevel = getAPCAComplianceLevel(
        apcaScore,
        pair.fontSize,
        pair.fontWeight,
      );

      if (pair.type === "target-size") {
        wcagRatio = 0;
        wcagLevel = "Fail";
        apcaScore = 0;
        apcaLevel = "Fail";
      } else if (
        pair.type === "non-text" ||
        pair.type === "focus-indicator" ||
        pair.type === "link-contrast"
      ) {
        // These criteria use a fixed 3:1 WCAG threshold. "AA Large" is a
        // text-size classification and must not be used for non-text checks.
        wcagLevel = wcagRatio >= 3 ? "AA" : "Fail";
        apcaLevel = Math.abs(apcaScore) >= 45 ? "AA Large" : "Fail";
      }

      return {
        ...pair,
        wcagRatio,
        wcagLevel,
        apcaScore,
        apcaLevel,
        wcagCriterion: getIssueSuccessCriterion(pair.type),
      };
    })
    .sort((a, b) => {
      if (settings?.standard === "APCA") {
        const levelDelta =
          getLevelRank(a.apcaLevel) - getLevelRank(b.apcaLevel);
        if (levelDelta !== 0) return levelDelta;
        return Math.abs(a.apcaScore) - Math.abs(b.apcaScore);
      }

      const levelDelta = getLevelRank(a.wcagLevel) - getLevelRank(b.wcagLevel);
      if (levelDelta !== 0) return levelDelta;
      return a.wcagRatio - b.wcagRatio;
    });

  // The extension intentionally caps the interactive issue list. Batch
  // consumers such as the CLI opt out with issueLimit: null so exported
  // evidence is never silently discarded.
  return issueLimit === null ? issues : issues.slice(0, issueLimit);
}

// --- Shared UI Utilities ---
// Used by sidebar.js, render.js, and other UI consumers.

function parseRGBA(str) {
  if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  var match = str.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/,
  );
  if (!match) return null;
  return {
    r: parseInt(match[1], 10),
    g: parseInt(match[2], 10),
    b: parseInt(match[3], 10),
    a: match[4] !== undefined ? parseFloat(match[4]) : 1,
  };
}

function componentsToHex(color) {
  return (
    "#" +
    Math.round(color.r).toString(16).padStart(2, "0") +
    Math.round(color.g).toString(16).padStart(2, "0") +
    Math.round(color.b).toString(16).padStart(2, "0")
  );
}

function escapeHtml(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getStatusBadgeClass(level) {
  switch (level) {
    case "AAA":
      return "status-aaa";
    case "AA":
      return "status-aa";
    case "AA Large":
      return "status-large";
    default:
      return "status-fail";
  }
}

function getScoreTone(level) {
  return level === "Fail" ? "fail" : "pass";
}

function parseShadowColor(boxShadow) {
  if (!boxShadow || boxShadow === "none") return null;
  var matches = boxShadow.match(/rgba?\([^)]+\)/g);
  return matches ? matches[matches.length - 1] : null;
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    APCA_BCO,
    APCA_GCO,
    APCA_RCO,
    CVD_MATRICES,
    ISSUE_SC_MAP,
    buildCombinationsData,
    buildIssuesData,
    calcAPCA,
    componentsToHex,
    escapeHtml,
    expandHex,
    formatAPCAScore,
    formatContrastRatio,
    getAPCAComplianceLevel,
    getAPCAMinimumRequirements,
    getAPCAPolarity,
    getAPCARecommendationDetails,
    getComplianceLevel,
    getContextualComplianceLevel,
    getContrastRatio,
    getIssueSuccessCriterion,
    getLevelRank,
    getRelativeLuminance,
    getScoreTone,
    getStatusBadgeClass,
    getSuggestedFixes,
    hexToHsl,
    hexToRgb,
    hslToHex,
    isValidHex,
    normalizeStandard,
    parseRGBA,
    parseShadowColor,
    shouldAnalyzePair,
    shouldIncludeIssueType,
    simulateCVD,
    suggestPassingColor,
    suggestPassingColorAPCA,
  };
}
