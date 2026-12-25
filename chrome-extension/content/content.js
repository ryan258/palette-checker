"use strict";
(() => {
  // content/color-utils.js
  function rgbToHex(rgbStr) {
    const match = rgbStr.match(
      /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+)?\s*\)/
    );
    if (!match) return null;
    const r = parseInt(match[1], 10);
    const g = parseInt(match[2], 10);
    const b = parseInt(match[3], 10);
    if (r > 255 || g > 255 || b > 255) return null;
    return "#" + r.toString(16).padStart(2, "0") + g.toString(16).padStart(2, "0") + b.toString(16).padStart(2, "0");
  }
  function isTransparent(rgbStr) {
    if (!rgbStr || rgbStr === "transparent") return true;
    const match = rgbStr.match(
      /rgba\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*([\d.]+)\s*\)/
    );
    return match !== null && parseFloat(match[1]) === 0;
  }
  function parseRGBA(str) {
    if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
    const match = str.match(
      /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/
    );
    if (!match) return null;
    return {
      r: parseInt(match[1], 10),
      g: parseInt(match[2], 10),
      b: parseInt(match[3], 10),
      a: match[4] !== void 0 ? parseFloat(match[4]) : 1
    };
  }
  function compositeOver(fg, bg) {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a === 0) return { r: 255, g: 255, b: 255, a: 1 };
    return {
      r: Math.round((fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a),
      g: Math.round((fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a),
      b: Math.round((fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a),
      a
    };
  }
  function componentsToHex(color) {
    return "#" + color.r.toString(16).padStart(2, "0") + color.g.toString(16).padStart(2, "0") + color.b.toString(16).padStart(2, "0");
  }
  function hexToRgb(hex) {
    const match = /^#([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!match) return null;
    return {
      r: parseInt(match[1], 16) / 255,
      g: parseInt(match[2], 16) / 255,
      b: parseInt(match[3], 16) / 255
    };
  }
  function getRelativeLuminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return 0;
    const processChannel = (channel) => channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    return 0.2126 * processChannel(rgb.r) + 0.7152 * processChannel(rgb.g) + 0.0722 * processChannel(rgb.b);
  }
  function getContrastRatio(textHex, bgHex) {
    const l1 = getRelativeLuminance(textHex);
    const l2 = getRelativeLuminance(bgHex);
    const lightest = Math.max(l1, l2);
    const darkest = Math.min(l1, l2);
    return (lightest + 0.05) / (darkest + 0.05);
  }

  // content/dom-utils.js
  function isChromaCheckOwnedNode(node) {
    if (!node) return false;
    if (node.nodeType === Node.TEXT_NODE) {
      return isChromaCheckOwnedNode(node.parentElement);
    }
    if (!(node instanceof Element)) return false;
    if (node.id?.startsWith("chromacheck")) return true;
    return Boolean(node.closest('[id^="chromacheck"]'));
  }
  function isVisible(el) {
    if (isChromaCheckOwnedNode(el)) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && parseFloat(style.opacity) > 0 && el.offsetWidth > 0 && el.offsetHeight > 0;
  }
  function getStyleHost(rootNode) {
    if (rootNode instanceof ShadowRoot) return rootNode;
    return document.head || document.documentElement;
  }
  function isContentVisible(el) {
    if (isChromaCheckOwnedNode(el)) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none") return false;
    if (style.visibility === "hidden") return false;
    if (parseFloat(style.opacity) === 0) return false;
    if (el.offsetWidth === 0 && el.offsetHeight === 0) return false;
    if (style.clip === "rect(0px, 0px, 0px, 0px)") return false;
    if (style.clipPath === "inset(50%)") return false;
    const textIndent = parseInt(style.textIndent, 10);
    if (!isNaN(textIndent) && textIndent <= -999 && style.overflow === "hidden")
      return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    return true;
  }
  var REPLACED_MEDIA = /* @__PURE__ */ new Set(["IMG", "PICTURE", "VIDEO", "CANVAS", "IFRAME", "WOW-IMAGE"]);
  function renderItem(node) {
    const style = window.getComputedStyle(node);
    return {
      node,
      background: parseRGBA(style.backgroundColor),
      hasBackgroundImage: Boolean(style.backgroundImage && style.backgroundImage !== "none") || REPLACED_MEDIA.has(node.tagName),
      opacity: parseFloat(style.opacity),
      animated: Boolean(style.animationName && style.animationName !== "none")
    };
  }
  function paintedStackBelow(el) {
    if (typeof document.elementsFromPoint !== "function") return null;
    let rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const { scrollX, scrollY } = window;
    const offscreen = rect.top + rect.height / 2 < 0 || rect.top + rect.height / 2 >= window.innerHeight;
    if (offscreen) {
      window.scrollTo({
        left: scrollX,
        top: scrollY + rect.top + rect.height / 2 - window.innerHeight / 2,
        behavior: "instant"
      });
      rect = el.getBoundingClientRect();
    }
    try {
      const x = Math.min(Math.max(rect.left + rect.width / 2, 0), window.innerWidth - 1);
      const y = Math.min(Math.max(rect.top + rect.height / 2, 0), window.innerHeight - 1);
      const stack = document.elementsFromPoint(x, y).filter((node) => !isChromaCheckOwnedNode(node));
      const anchor = stack.findIndex((node) => node === el || node.contains(el));
      return anchor === -1 ? null : { anchor: stack[anchor], below: stack.slice(anchor + 1) };
    } finally {
      if (offscreen) window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
    }
  }
  function buildRenderChain(el) {
    const chain = [];
    let current = el;
    while (current) {
      chain.push(renderItem(current));
      current = current.parentElement;
    }
    const painted = paintedStackBelow(el);
    const anchorIndex = painted ? chain.findIndex((item) => item.node === painted.anchor) : -1;
    if (anchorIndex === -1) return chain;
    return chain.slice(0, anchorIndex + 1).concat(painted.below.map((node) => {
      const item = renderItem(node);
      if (node.contains(el)) return item;
      const opacity = Number.isFinite(item.opacity) ? Math.max(0, Math.min(1, item.opacity)) : 1;
      return { ...item, background: item.background && { ...item.background, a: item.background.a * opacity }, opacity: 1 };
    }));
  }
  function getBackdropsForChain(chain) {
    const backdrops = new Array(chain.length + 1);
    backdrops[chain.length] = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = chain.length - 1; i >= 0; i--) {
      const bg = chain[i].background;
      backdrops[i] = bg && bg.a > 0 ? compositeOver(bg, backdrops[i + 1]) : backdrops[i + 1];
    }
    return backdrops;
  }
  function applyOpacity(color, opacity, backdrop) {
    return compositeOver(
      {
        r: color.r,
        g: color.g,
        b: color.b,
        a: color.a * opacity
      },
      backdrop
    );
  }
  function getRenderedPair(el, textRGBA) {
    const chain = buildRenderChain(el);
    const backdrops = getBackdropsForChain(chain);
    let background = backdrops[0];
    let text = compositeOver(textRGBA, background);
    const hasBackgroundImage = chain.some((item) => item.hasBackgroundImage);
    for (let i = 0; i < chain.length; i++) {
      const opacity = Number.isFinite(chain[i].opacity) ? Math.max(0, Math.min(1, chain[i].opacity)) : 1;
      if (opacity >= 1) continue;
      if (opacity === 0 && chain[i].animated) continue;
      const outsideBackdrop = backdrops[i + 1];
      background = applyOpacity(background, opacity, outsideBackdrop);
      text = applyOpacity(text, opacity, outsideBackdrop);
    }
    return { text, background, hasBackgroundImage };
  }
  function getMinimalSelector(el) {
    if (el.id) return "#" + CSS.escape(el.id);
    const parts = [];
    let current = el;
    while (current && current !== document.body && current !== document.documentElement) {
      let piece = current.tagName.toLowerCase();
      if (current.id) {
        parts.unshift("#" + CSS.escape(current.id));
        break;
      }
      if (current.className && typeof current.className === "string") {
        const classes = current.className.trim().split(/\s+/).filter((c) => c && !c.startsWith("chromacheck"));
        if (classes.length > 0) {
          piece += "." + classes.slice(0, 2).map((c) => CSS.escape(c)).join(".");
        }
      }
      const parent = current.parentElement;
      if (parent) {
        const sameTag = [...parent.children].filter(
          (s) => s.tagName === current.tagName
        );
        if (sameTag.length > 1) {
          const idx = sameTag.indexOf(current) + 1;
          piece += ":nth-of-type(" + idx + ")";
        }
      }
      parts.unshift(piece);
      current = current.parentElement;
      if (parts.length >= 4) break;
    }
    return parts.join(" > ") || el.tagName.toLowerCase();
  }
  function queryAllDeep(selector, root = document.documentElement) {
    const results = [];
    const seen = /* @__PURE__ */ new Set();
    const stack = [root];
    while (stack.length > 0) {
      const node = stack.pop();
      if (!node) continue;
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.matches(selector) && !seen.has(node)) {
          seen.add(node);
          results.push(node);
        }
        if (node.shadowRoot) {
          stack.push(node.shadowRoot);
        }
      }
      const children = node.children || [];
      for (let i = children.length - 1; i >= 0; i -= 1) {
        stack.push(children[i]);
      }
    }
    return results;
  }

  // content/extraction.js
  var PICKER_STATE_KEY = "chromacheckPickerState";
  var TRACKED_ID_ATTR = "data-chromacheck-id";
  var TRACKED_PLACEHOLDER_ID_ATTR = "data-chromacheck-ph-id";
  var PREVIEW_TARGET_ATTR = "data-chromacheck-preview-target";
  var trackedElements = /* @__PURE__ */ new Map();
  function clearTrackedAttributes() {
    trackedElements.clear();
    queryAllDeep(
      `[${TRACKED_ID_ATTR}], [${TRACKED_PLACEHOLDER_ID_ATTR}]`
    ).forEach((node) => {
      node.removeAttribute(TRACKED_ID_ATTR);
      node.removeAttribute(TRACKED_PLACEHOLDER_ID_ATTR);
    });
  }
  function trackElement(id, el, attrName = TRACKED_ID_ATTR) {
    if (!id || !el) return;
    el.setAttribute(attrName, id);
    trackedElements.set(id, el);
  }
  function resolveTrackedElement(id) {
    if (!id) return null;
    const tracked = trackedElements.get(id);
    if (tracked?.isConnected) return tracked;
    const selector = `[${TRACKED_ID_ATTR}="${CSS.escape(id)}"], [${TRACKED_PLACEHOLDER_ID_ATTR}="${CSS.escape(id)}"]`;
    const resolved = queryAllDeep(selector)[0] || null;
    if (resolved) {
      trackedElements.set(id, resolved);
      return resolved;
    }
    trackedElements.delete(id);
    return null;
  }
  function extractColors() {
    const colorCounts = /* @__PURE__ */ new Map();
    const elements = queryAllDeep("*");
    for (const el of elements) {
      if (!isVisible(el)) continue;
      const style = window.getComputedStyle(el);
      const fgRgb = style.color;
      if (!isTransparent(fgRgb)) {
        const hex = rgbToHex(fgRgb);
        if (hex) colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
      }
      const bgRgb = style.backgroundColor;
      if (!isTransparent(bgRgb)) {
        const hex = rgbToHex(bgRgb);
        if (hex) colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
      }
      const borderColor = style.borderColor;
      if (borderColor && !isTransparent(borderColor)) {
        const hex = rgbToHex(borderColor);
        if (hex && style.borderWidth !== "0px") {
          colorCounts.set(hex, (colorCounts.get(hex) || 0) + 1);
        }
      }
    }
    const sorted = [...colorCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([hex, count]) => ({ hex, count }));
    return sorted;
  }
  var tokenCache = null;
  function buildTokenMap() {
    if (tokenCache) return tokenCache;
    tokenCache = /* @__PURE__ */ new Map();
    const probes = [];
    try {
      [...document.styleSheets].forEach((sheet) => {
        try {
          [...sheet.cssRules].forEach((rule) => {
            if (rule.type === 1 && rule.selectorText === ":root") {
              for (let i = 0; i < rule.style.length; i++) {
                const prop = rule.style[i];
                if (prop.startsWith("--")) {
                  const value = rule.style.getPropertyValue(prop).trim();
                  const dummy = document.createElement("div");
                  dummy.style.backgroundColor = value;
                  if (dummy.style.backgroundColor) {
                    probes.push({ prop, dummy });
                  }
                }
              }
            }
          });
        } catch (e) {
        }
      });
      if (probes.length) {
        const container = document.createElement("div");
        container.id = "chromacheck-token-probe";
        container.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;overflow:hidden;";
        for (const { dummy } of probes) container.appendChild(dummy);
        document.body.appendChild(container);
        for (const { prop, dummy } of probes) {
          const computedStr = window.getComputedStyle(dummy).backgroundColor;
          const hex = rgbToHex(computedStr);
          if (hex) {
            if (!tokenCache.has(hex) || tokenCache.get(hex).length > prop.length) {
              tokenCache.set(hex.toLowerCase(), prop);
            }
          }
        }
        document.body.removeChild(container);
      }
    } catch (e) {
    }
    return tokenCache;
  }
  function getDirectText(el) {
    let text = "";
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        text += node.textContent;
      }
    }
    return text.trim();
  }
  function isInlineTextTarget(el, style) {
    if (el.tagName.toLowerCase() !== "a") return false;
    if (style.display !== "inline") return false;
    const text = getDirectText(el) || el.textContent?.trim() || "";
    if (!text) return false;
    return Boolean(
      el.closest(
        "p, li, blockquote, dd, dt, figcaption, caption, th, td, label"
      )
    );
  }
  function extractElementPairs() {
    clearTrackedAttributes();
    tokenCache = null;
    const pairs = [];
    const processed = /* @__PURE__ */ new Set();
    const tokenMap = buildTokenMap();
    let idCounter = 0;
    function walkNodes(rootNode) {
      if (rootNode.nodeType === Node.ELEMENT_NODE) {
        if (isChromaCheckOwnedNode(rootNode)) return;
        if (rootNode.shadowRoot) {
          walkNodes(rootNode.shadowRoot);
        }
      }
      for (const node of rootNode.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (node.textContent.trim().length > 0) {
            const el = node.parentElement;
            if (el && !processed.has(el)) {
              processed.add(el);
              if (isContentVisible(el)) {
                processTextElement(el);
              }
            }
          }
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          walkNodes(node);
        }
      }
    }
    function processTextElement(el) {
      const directText = getDirectText(el);
      if (!directText) return;
      const style = window.getComputedStyle(el);
      const textRGBA = parseRGBA(style.color);
      if (textRGBA && textRGBA.a > 0) {
        const renderedPair = getRenderedPair(el, textRGBA);
        const textColor = componentsToHex(renderedPair.text);
        const bgColor = componentsToHex(renderedPair.background);
        {
          const id = String(idCounter++);
          trackElement(id, el);
          pairs.push({
            id,
            textColor,
            textColorToken: tokenMap.get(textColor),
            bgColor,
            bgColorToken: tokenMap.get(bgColor),
            foregroundProperty: "color",
            selector: getMinimalSelector(el),
            textPreview: directText.slice(0, 60),
            tagName: el.tagName.toLowerCase(),
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            hasBackgroundImage: Boolean(renderedPair.hasBackgroundImage),
            type: "text"
          });
        }
      }
    }
    walkNodes(document.body);
    queryAllDeep("p a, li a, blockquote a, dd a, dt a").forEach((linkEl) => {
      const parentEl = linkEl.parentElement;
      if (!parentEl || !isVisible(linkEl)) return;
      const linkStyle = window.getComputedStyle(linkEl);
      const parentStyle = window.getComputedStyle(parentEl);
      if (!linkStyle.textDecorationLine.includes("underline")) {
        const linkRGBA = parseRGBA(linkStyle.color);
        const parentRGBA = parseRGBA(parentStyle.color);
        if (linkRGBA && linkRGBA.a > 0 && parentRGBA && parentRGBA.a > 0) {
          const renderedLink = getRenderedPair(linkEl, linkRGBA);
          const renderedParent = getRenderedPair(parentEl, parentRGBA);
          const linkColorHex = componentsToHex(renderedLink.text);
          const parentColorHex = componentsToHex(renderedParent.text);
          const id = linkEl.getAttribute(TRACKED_ID_ATTR) || String(idCounter++);
          trackElement(id, linkEl);
          pairs.push({
            id,
            textColor: linkColorHex,
            bgColor: parentColorHex,
            foregroundProperty: "color",
            selector: getMinimalSelector(linkEl),
            textPreview: `Link missing underline needs 3:1 against text`,
            tagName: "a",
            fontSize: linkStyle.fontSize,
            fontWeight: linkStyle.fontWeight,
            hasBackgroundImage: Boolean(renderedLink.hasBackgroundImage),
            type: "link-contrast"
          });
        }
      }
    });
    queryAllDeep("svg, path, circle, rect, polygon").forEach((svgEl) => {
      if (processed.has(svgEl)) return;
      if (!isContentVisible(svgEl)) return;
      const style = window.getComputedStyle(svgEl);
      const fill = style.fill;
      const stroke = style.stroke;
      let targetColor = "none";
      let foregroundProperty = "color";
      if (fill && fill !== "none" && fill !== "rgba(0, 0, 0, 0)") {
        targetColor = fill;
        foregroundProperty = "fill";
      } else if (stroke && stroke !== "none" && stroke !== "rgba(0, 0, 0, 0)") {
        targetColor = stroke;
        foregroundProperty = "stroke";
      }
      if (targetColor === "none") return;
      const rgba = parseRGBA(targetColor);
      if (!rgba || rgba.a === 0) return;
      const renderedPair = getRenderedPair(svgEl, rgba);
      const fgHex = componentsToHex(renderedPair.text);
      const bgHex = componentsToHex(renderedPair.background);
      if (fgHex === bgHex) return;
      const id = String(idCounter++);
      trackElement(id, svgEl);
      pairs.push({
        id,
        textColor: fgHex,
        textColorToken: tokenMap.get(fgHex),
        bgColor: bgHex,
        bgColorToken: tokenMap.get(bgHex),
        foregroundProperty,
        selector: getMinimalSelector(svgEl),
        textPreview: `<${svgEl.tagName.toLowerCase()}>\u200B icon or graphic`,
        tagName: svgEl.tagName.toLowerCase(),
        fontSize: "24px",
        // Assume large for graphical objects in WCAG 2.1 mapping
        fontWeight: "400",
        hasBackgroundImage: Boolean(renderedPair.hasBackgroundImage),
        type: "non-text"
      });
    });
    queryAllDeep(
      "input, textarea, select, button, .border, [style*='border']"
    ).forEach((el) => {
      if (!isContentVisible(el)) return;
      const style = window.getComputedStyle(el);
      const borderDirs = ["Top", "Right", "Bottom", "Left"];
      for (const dir of borderDirs) {
        if (parseFloat(style[`border${dir}Width`]) > 0 && style[`border${dir}Style`] !== "none") {
          const borderRgba = parseRGBA(style[`border${dir}Color`]);
          if (borderRgba && borderRgba.a > 0) {
            const renderedPair = getRenderedPair(
              el.parentElement || el,
              borderRgba
            );
            const fgHex = componentsToHex(renderedPair.text);
            const bgHex = componentsToHex(renderedPair.background);
            if (fgHex !== bgHex) {
              const id = el.getAttribute(TRACKED_ID_ATTR) || String(idCounter++);
              trackElement(id, el);
              pairs.push({
                id,
                textColor: fgHex,
                textColorToken: tokenMap.get(fgHex),
                bgColor: bgHex,
                bgColorToken: tokenMap.get(bgHex),
                foregroundProperty: `border-${dir.toLowerCase()}-color`,
                selector: getMinimalSelector(el),
                textPreview: `Border Contrast (${dir})`,
                tagName: el.tagName.toLowerCase(),
                fontSize: "24px",
                // Map graphical to large text equivalent logic
                fontWeight: "400",
                hasBackgroundImage: Boolean(renderedPair.hasBackgroundImage),
                type: "non-text"
              });
              break;
            }
          }
        }
      }
      if (["input", "textarea"].includes(el.tagName.toLowerCase()) && el.placeholder) {
        const phStyle = window.getComputedStyle(el, "::placeholder");
        const phRgba = parseRGBA(phStyle.color);
        if (phRgba && phRgba.a > 0) {
          const renderedPair = getRenderedPair(el, phRgba);
          const fgHex = componentsToHex(renderedPair.text);
          const bgHex = componentsToHex(renderedPair.background);
          const id = String(idCounter++);
          trackElement(id, el, TRACKED_PLACEHOLDER_ID_ATTR);
          pairs.push({
            id,
            textColor: fgHex,
            textColorToken: tokenMap.get(fgHex),
            bgColor: bgHex,
            bgColorToken: tokenMap.get(bgHex),
            foregroundProperty: "color",
            selector: `${getMinimalSelector(el)}::placeholder`,
            textPreview: `Placeholder text`,
            tagName: el.tagName.toLowerCase(),
            fontSize: phStyle.fontSize || style.fontSize,
            fontWeight: phStyle.fontWeight || style.fontWeight,
            hasBackgroundImage: Boolean(renderedPair.hasBackgroundImage),
            type: "placeholder"
          });
        }
      }
    });
    queryAllDeep(
      "button, a[href], input:not([type='hidden']), select, textarea, [role='button'], [role='link']"
    ).forEach((el) => {
      if (!isContentVisible(el)) return;
      if (el.disabled || el.getAttribute("aria-disabled") === "true") return;
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (isInlineTextTarget(el, style)) return;
      if (rect.width > 0 && rect.height > 0 && (rect.width < 24 || rect.height < 24)) {
        const id = el.getAttribute(TRACKED_ID_ATTR) || String(idCounter++);
        trackElement(id, el);
        pairs.push({
          id,
          textColor: "#ff0000",
          // Placeholder fail colors for non-color failures
          bgColor: "#ff0000",
          selector: getMinimalSelector(el),
          textPreview: `Target Size: ${Math.round(rect.width)}x${Math.round(rect.height)}px (Min 24x24px)`,
          tagName: el.tagName.toLowerCase(),
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
          type: "target-size"
        });
      }
    });
    return pairs;
  }

  // content/picker.js
  var pickerActive = false;
  var overlay = null;
  var tooltip = null;
  function createPickerOverlay() {
    overlay = document.createElement("div");
    overlay.id = "chromacheck-picker-overlay";
    overlay.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:2147483646;cursor:crosshair;";
    document.body.appendChild(overlay);
    tooltip = document.createElement("div");
    tooltip.id = "chromacheck-picker-tooltip";
    tooltip.style.cssText = "position:fixed;z-index:2147483647;background:#0f172a;color:#f8fafc;padding:8px 12px;border-radius:8px;font:12px/1.4 monospace;pointer-events:none;display:none;border:1px solid rgba(255,255,255,0.2);box-shadow:0 4px 12px rgba(0,0,0,0.4);";
    document.body.appendChild(tooltip);
  }
  function removePickerOverlay() {
    if (overlay) overlay.remove();
    if (tooltip) tooltip.remove();
    overlay = null;
    tooltip = null;
  }
  function getEffectiveBg(el) {
    let current = el;
    while (current) {
      const bg = window.getComputedStyle(current).backgroundColor;
      if (!isTransparent(bg)) return bg;
      current = current.parentElement;
    }
    return "rgb(255, 255, 255)";
  }
  function getPickerSnapshot(target) {
    const style = window.getComputedStyle(target);
    const textRGBA = parseRGBA(style.color);
    const renderedPair = textRGBA && textRGBA.a > 0 ? getRenderedPair(target, textRGBA) : null;
    return {
      fg: renderedPair && componentsToHex(renderedPair.text) || rgbToHex(style.color),
      bg: renderedPair && componentsToHex(renderedPair.background) || rgbToHex(getEffectiveBg(target)),
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      selector: getMinimalSelector(target),
      tagName: target.tagName.toLowerCase()
    };
  }
  function handlePickerMove(e) {
    overlay.style.pointerEvents = "none";
    const target = document.elementFromPoint(e.clientX, e.clientY);
    overlay.style.pointerEvents = "";
    if (!target) return;
    const pickerSnapshot = getPickerSnapshot(target);
    const fg = pickerSnapshot.fg || "N/A";
    const bg = pickerSnapshot.bg || "N/A";
    tooltip.style.display = "block";
    tooltip.style.left = e.clientX + 16 + "px";
    tooltip.style.top = e.clientY + 16 + "px";
    tooltip.textContent = "";
    const preview = document.createElement("span");
    preview.style.cssText = "padding:2px 6px;border-radius:3px;";
    preview.style.color = fg;
    preview.style.backgroundColor = bg;
    preview.textContent = "Aa";
    tooltip.appendChild(preview);
    tooltip.appendChild(document.createTextNode(` Text: ${fg.toUpperCase()}`));
    tooltip.appendChild(document.createElement("br"));
    const swatch = document.createElement("span");
    swatch.style.cssText = "display:inline-block;width:10px;height:10px;border:1px solid rgba(255,255,255,0.3);border-radius:2px;";
    swatch.style.backgroundColor = bg;
    tooltip.appendChild(swatch);
    tooltip.appendChild(document.createTextNode(` Bg: ${bg.toUpperCase()}`));
  }
  function handlePickerClick(e) {
    e.preventDefault();
    e.stopPropagation();
    overlay.style.pointerEvents = "none";
    const target = document.elementFromPoint(e.clientX, e.clientY);
    overlay.style.pointerEvents = "";
    if (!target) return;
    const pickerSnapshot = getPickerSnapshot(target);
    chrome.storage.local.set({
      [PICKER_STATE_KEY]: {
        status: "picked",
        ...pickerSnapshot,
        url: window.location.href,
        updatedAt: Date.now()
      }
    });
    stopPicker();
  }
  function handlePickerKeydown(e) {
    if (e.key === "Escape") {
      stopPicker();
      chrome.storage.local.set({
        [PICKER_STATE_KEY]: {
          status: "idle",
          url: window.location.href,
          updatedAt: Date.now()
        }
      });
    }
  }
  function startPicker() {
    if (pickerActive) return;
    pickerActive = true;
    createPickerOverlay();
    overlay.addEventListener("mousemove", handlePickerMove);
    overlay.addEventListener("click", handlePickerClick);
    document.addEventListener("keydown", handlePickerKeydown);
  }
  function stopPicker() {
    if (!pickerActive) return;
    pickerActive = false;
    if (overlay) {
      overlay.removeEventListener("mousemove", handlePickerMove);
      overlay.removeEventListener("click", handlePickerClick);
    }
    document.removeEventListener("keydown", handlePickerKeydown);
    removePickerOverlay();
  }

  // content/simulation.js
  var activeHighlight = null;
  var activeHighlightState = null;
  var highlightTimer = null;
  var previewFixState = null;
  var originalDocFilter = null;
  var originalDocFilterPriority = null;
  var docFilterCaptured = false;
  function clearHighlight() {
    if (!activeHighlight) return;
    if (activeHighlightState) {
      if (activeHighlightState.outline) {
        activeHighlight.style.setProperty(
          "outline",
          activeHighlightState.outline,
          activeHighlightState.outlinePriority
        );
      } else {
        activeHighlight.style.removeProperty("outline");
      }
      if (activeHighlightState.outlineOffset) {
        activeHighlight.style.setProperty(
          "outline-offset",
          activeHighlightState.outlineOffset,
          activeHighlightState.outlineOffsetPriority
        );
      } else {
        activeHighlight.style.removeProperty("outline-offset");
      }
    } else {
      activeHighlight.style.removeProperty("outline");
      activeHighlight.style.removeProperty("outline-offset");
    }
    activeHighlight = null;
    activeHighlightState = null;
  }
  function clearPreviewFix() {
    if (!previewFixState) return;
    previewFixState.styleEl?.remove();
    previewFixState.targetEl?.removeAttribute(PREVIEW_TARGET_ATTR);
    previewFixState = null;
  }
  function applyPreviewFix(id, selector, prop, val) {
    clearPreviewFix();
    const target = resolveTrackedElement(id);
    const property = prop || "color";
    if (target) {
      const style2 = document.createElement("style");
      style2.id = "chromacheck-preview-fix";
      target.setAttribute(PREVIEW_TARGET_ATTR, id);
      const targetSelector = `[${PREVIEW_TARGET_ATTR}="${CSS.escape(id)}"]`;
      const previewSelector = selector && selector.includes("::placeholder") ? `${targetSelector}::placeholder` : targetSelector;
      style2.textContent = `
      ${previewSelector} { ${property}: ${val} !important; }
      ${targetSelector} {
        outline: 3px solid ${val} !important;
        outline-offset: 2px !important;
      }
    `;
      getStyleHost(target.getRootNode()).appendChild(style2);
      previewFixState = { styleEl: style2, targetEl: target };
      return true;
    }
    if (!selector) return false;
    const style = document.createElement("style");
    style.id = "chromacheck-preview-fix";
    const outlineSelector = selector.includes("::") ? selector.replace(/::[a-zA-Z-]+$/, "") : selector;
    style.textContent = `
    ${selector} { ${property}: ${val} !important; }
    ${outlineSelector} {
      outline: 3px solid ${val} !important;
      outline-offset: 2px !important;
    }
  `;
    getStyleHost(document).appendChild(style);
    previewFixState = { styleEl: style, targetEl: null };
    return true;
  }
  function highlightElement(id) {
    clearHighlight();
    if (highlightTimer) clearTimeout(highlightTimer);
    const el = resolveTrackedElement(id);
    if (!el) return false;
    activeHighlightState = {
      outline: el.style.getPropertyValue("outline") || "",
      outlinePriority: el.style.getPropertyPriority("outline") || "",
      outlineOffset: el.style.getPropertyValue("outline-offset") || "",
      outlineOffsetPriority: el.style.getPropertyPriority("outline-offset") || ""
    };
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.style.outline = "3px solid #38bdf8";
    el.style.outlineOffset = "3px";
    activeHighlight = el;
    highlightTimer = setTimeout(() => {
      if (activeHighlight === el) {
        clearHighlight();
      }
    }, 3e3);
    return true;
  }
  var IS_MAC = /Macintosh|Mac OS/.test(navigator.userAgent);
  var SHORTCUT_PREFIX = IS_MAC ? "\u2325\u21E7" : "Alt+Shift+";
  var CVD_OPTIONS = [
    { type: "none", label: "Normal", shortcut: "0", desc: "No simulation \u2014 original page colors" },
    { type: "protanopia", label: "P", shortcut: "1", desc: "Protanopia \u2014 red-blind, no red cones (~1% of males)" },
    { type: "protanomaly", label: "Pw", shortcut: "2", desc: "Protanomaly \u2014 red-weak, reduced red sensitivity (~1% of males)" },
    { type: "deuteranopia", label: "D", shortcut: "3", desc: "Deuteranopia \u2014 green-blind, no green cones (~1% of males)" },
    { type: "deuteranomaly", label: "Dw", shortcut: "4", desc: "Deuteranomaly \u2014 green-weak, most common CVD (~5% of males)" },
    { type: "tritanopia", label: "T", shortcut: "5", desc: "Tritanopia \u2014 blue-blind, no blue cones (very rare, <0.01%)" },
    { type: "tritanomaly", label: "Tw", shortcut: "6", desc: "Tritanomaly \u2014 blue-weak, reduced blue sensitivity (very rare)" },
    { type: "achromatopsia", label: "Mono", shortcut: "7", desc: "Achromatopsia \u2014 total color blindness, greyscale only (~0.003%)" },
    { type: "achromatomaly", label: "Low", shortcut: "8", desc: "Achromatomaly \u2014 partial color blindness, severely desaturated" }
  ];
  var LOW_VISION_OPTIONS = {
    none: { label: "Off", filter: "" },
    "low-acuity": { label: "Low Acuity", filter: "blur(2px) saturate(0.92)" },
    "contrast-loss": {
      label: "Contrast Loss",
      filter: "blur(0.6px) contrast(0.68) saturate(0.82) brightness(1.03)"
    },
    "field-loss": { label: "Field Loss", filter: "" }
  };
  var visionState = {
    cvdMode: "none",
    lowVisionMode: "none",
    splitView: false,
    divider: 0.5
  };
  var cvdToolbar = null;
  var cvdToolbarStyle = null;
  var cvdPip = null;
  var cvdShortcutBound = false;
  var splitOverlay = null;
  var splitPane = null;
  var splitIframe = null;
  var splitHandle = null;
  var splitMask = null;
  var fullPageMask = null;
  var splitPointerId = null;
  function nextFrame() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }
  function ensureCvdToolbar() {
    if (!document.body) return;
    bindSimulationShortcut();
    if (!cvdToolbarStyle) {
      cvdToolbarStyle = document.createElement("style");
      cvdToolbarStyle.id = "chromacheck-cvd-toolbar-style";
      cvdToolbarStyle.textContent = `
      #chromacheck-cvd-toolbar {
        position: fixed;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483645;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 8px 10px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.25);
        background: rgba(2, 6, 23, 0.88);
        color: #e2e8f0;
        box-shadow: 0 12px 30px rgba(2, 6, 23, 0.35);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font: 11px/1.2 ui-monospace, SFMono-Regular, monospace;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      #chromacheck-cvd-toolbar.chromacheck-collapsed {
        pointer-events: none;
        opacity: 0;
        transform: translateX(-50%) translateY(-8px);
      }
      #chromacheck-cvd-toolbar .chromacheck-toolbar-label {
        color: #94a3b8;
        margin-right: 4px;
      }
      #chromacheck-cvd-toolbar button {
        position: relative;
        min-width: 30px;
        min-height: 28px;
        padding: 0 8px;
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.92);
        color: inherit;
        cursor: pointer;
      }
      #chromacheck-cvd-toolbar button[data-active="true"] {
        border-color: rgba(56, 189, 248, 0.6);
        background: rgba(56, 189, 248, 0.18);
        color: #d6f3ff;
      }
      #chromacheck-cvd-toolbar .chromacheck-toolbar-close {
        min-width: 22px;
        min-height: 22px;
        padding: 0;
        margin-left: 2px;
        font-size: 13px;
        line-height: 1;
        opacity: 0.5;
        border: none;
        background: transparent;
      }
      #chromacheck-cvd-toolbar .chromacheck-toolbar-close:hover {
        opacity: 1;
      }
      #chromacheck-cvd-pip {
        position: fixed;
        top: 16px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2147483645;
        display: none;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 1px solid rgba(148, 163, 184, 0.25);
        background: rgba(2, 6, 23, 0.88);
        color: #e2e8f0;
        box-shadow: 0 6px 18px rgba(2, 6, 23, 0.35);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        cursor: pointer;
        font-size: 14px;
        transition: opacity 0.2s ease, transform 0.2s ease;
      }
      #chromacheck-cvd-pip:hover {
        border-color: rgba(56, 189, 248, 0.5);
        background: rgba(56, 189, 248, 0.18);
      }
      #chromacheck-cvd-pip.chromacheck-visible {
        display: flex;
      }
      #chromacheck-split-view {
        position: fixed;
        inset: 0;
        z-index: 2147483644;
        pointer-events: none;
      }
      #chromacheck-split-view iframe {
        position: absolute;
        top: 0;
        height: 100vh;
        border: 0;
        pointer-events: none;
        background: white;
      }
      #chromacheck-split-pane {
        position: absolute;
        top: 0;
        bottom: 0;
        right: 0;
        overflow: hidden;
        border-left: 1px solid rgba(56, 189, 248, 0.45);
        box-shadow: -18px 0 28px rgba(2, 6, 23, 0.16);
      }
      #chromacheck-split-handle {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 18px;
        margin-left: -9px;
        pointer-events: auto;
        cursor: col-resize;
      }
      #chromacheck-split-handle::before {
        content: "";
        position: absolute;
        left: 8px;
        top: 0;
        bottom: 0;
        width: 2px;
        background: rgba(56, 189, 248, 0.88);
      }
      .chromacheck-split-chip {
        position: absolute;
        top: 16px;
        padding: 6px 10px;
        border-radius: 999px;
        background: rgba(2, 6, 23, 0.84);
        color: #e2e8f0;
        font: 11px/1.2 ui-monospace, SFMono-Regular, monospace;
        border: 1px solid rgba(148, 163, 184, 0.24);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      #chromacheck-chip-normal { left: 16px; }
      #chromacheck-chip-simulated { right: 16px; }
      .chromacheck-field-loss-mask {
        position: absolute;
        inset: 0;
        pointer-events: none;
        background: radial-gradient(circle at center, transparent 16%, rgba(2, 6, 23, 0.88) 52%, rgba(2, 6, 23, 0.96) 78%);
      }
    `;
      document.documentElement.appendChild(cvdToolbarStyle);
    }
    if (cvdToolbar) return;
    cvdToolbar = document.createElement("div");
    cvdToolbar.id = "chromacheck-cvd-toolbar";
    cvdToolbar.innerHTML = `
    <span class="chromacheck-toolbar-label">${IS_MAC ? "\u2325\u21E7" : "Alt+Shift"}</span>
    ${CVD_OPTIONS.map(
      (option) => `
        <button
          type="button"
          data-cvd-type="${option.type}"
          data-active="${option.type === visionState.cvdMode}"
          title="${option.desc} [${SHORTCUT_PREFIX}${option.shortcut}]"
        >
          ${option.label}
        </button>
      `
    ).join("")}
    <button type="button" class="chromacheck-toolbar-close" title="Hide toolbar">\xD7</button>
  `;
    cvdToolbar.addEventListener("click", (event) => {
      if (event.target.closest(".chromacheck-toolbar-close")) {
        cvdToolbar.classList.add("chromacheck-collapsed");
        cvdPip?.classList.add("chromacheck-visible");
        return;
      }
      const button = event.target.closest("button[data-cvd-type]");
      if (!button) return;
      applyColorBlindnessMode(button.dataset.cvdType, true);
    });
    document.body.appendChild(cvdToolbar);
    if (!cvdPip) {
      cvdPip = document.createElement("button");
      cvdPip.type = "button";
      cvdPip.id = "chromacheck-cvd-pip";
      cvdPip.title = "Show CVD simulation toolbar";
      cvdPip.setAttribute("aria-label", "Show CVD simulation toolbar");
      cvdPip.textContent = "\u{1F441}";
      cvdPip.addEventListener("click", () => {
        cvdToolbar?.classList.remove("chromacheck-collapsed");
        cvdPip.classList.remove("chromacheck-visible");
      });
      document.body.appendChild(cvdPip);
    }
  }
  function syncCvdToolbar() {
    if (!cvdToolbar) return;
    cvdToolbar.querySelectorAll("button[data-cvd-type]").forEach((button) => {
      button.dataset.active = String(
        button.dataset.cvdType === visionState.cvdMode
      );
    });
    if (visionState.cvdMode === "none" && visionState.lowVisionMode === "none") {
      cvdToolbar.classList.remove("chromacheck-collapsed");
      cvdPip?.classList.remove("chromacheck-visible");
    }
  }
  function getCombinedVisionFilter() {
    const filters = [];
    if (visionState.cvdMode && visionState.cvdMode !== "none") {
      filters.push(`url(#chromacheck-${visionState.cvdMode})`);
    }
    const lowVision = LOW_VISION_OPTIONS[visionState.lowVisionMode] || LOW_VISION_OPTIONS.none;
    if (lowVision.filter) {
      filters.push(lowVision.filter);
    }
    return filters.join(" ").trim();
  }
  function getVisionLabel() {
    const parts = [];
    if (visionState.cvdMode && visionState.cvdMode !== "none") {
      parts.push(visionState.cvdMode);
    }
    if (visionState.lowVisionMode && visionState.lowVisionMode !== "none" && LOW_VISION_OPTIONS[visionState.lowVisionMode]) {
      parts.push(LOW_VISION_OPTIONS[visionState.lowVisionMode].label);
    }
    return parts.join(" + ") || "Simulated";
  }
  function removeFullPageMask() {
    if (fullPageMask) {
      fullPageMask.remove();
      fullPageMask = null;
    }
  }
  function ensureFullPageMask() {
    if (fullPageMask || !document.body) return;
    fullPageMask = document.createElement("div");
    fullPageMask.className = "chromacheck-field-loss-mask";
    fullPageMask.id = "chromacheck-field-loss-mask";
    document.body.appendChild(fullPageMask);
  }
  function syncSplitScroll() {
    if (!splitIframe?.contentWindow) return;
    try {
      splitIframe.contentWindow.scrollTo(window.scrollX, window.scrollY);
    } catch {
    }
  }
  function syncSplitLayout() {
    if (!splitOverlay || !splitPane || !splitIframe || !splitHandle) return;
    const divider = Math.max(0.15, Math.min(0.85, visionState.divider));
    const viewportWidth = window.innerWidth;
    const dividerX = Math.round(viewportWidth * divider);
    splitPane.style.left = `${dividerX}px`;
    splitPane.style.width = `${viewportWidth - dividerX}px`;
    splitIframe.style.left = `${-dividerX}px`;
    splitIframe.style.width = `${viewportWidth}px`;
    splitHandle.style.left = `${dividerX}px`;
  }
  function destroySplitView() {
    window.removeEventListener("resize", syncSplitLayout);
    window.removeEventListener("scroll", syncSplitScroll, true);
    splitOverlay?.remove();
    splitOverlay = null;
    splitPane = null;
    splitIframe = null;
    splitHandle = null;
    splitMask = null;
    splitPointerId = null;
  }
  function ensureSplitView() {
    if (splitOverlay || !document.body) return;
    splitOverlay = document.createElement("div");
    splitOverlay.id = "chromacheck-split-view";
    splitOverlay.innerHTML = `
    <div id="chromacheck-chip-normal" class="chromacheck-split-chip">Normal</div>
    <div id="chromacheck-chip-simulated" class="chromacheck-split-chip">${getVisionLabel()}</div>
    <div id="chromacheck-split-pane">
      <iframe title="ChromaCheck split view" aria-hidden="true"></iframe>
      <div class="chromacheck-field-loss-mask" style="display:none"></div>
    </div>
    <div id="chromacheck-split-handle" aria-hidden="true"></div>
  `;
    document.body.appendChild(splitOverlay);
    splitPane = splitOverlay.querySelector("#chromacheck-split-pane");
    splitIframe = splitPane.querySelector("iframe");
    splitHandle = splitOverlay.querySelector("#chromacheck-split-handle");
    splitMask = splitPane.querySelector(".chromacheck-field-loss-mask");
    splitIframe.src = window.location.href;
    splitIframe.addEventListener("load", syncSplitScroll);
    splitHandle.addEventListener("pointerdown", (event) => {
      splitPointerId = event.pointerId;
      splitHandle.setPointerCapture(splitPointerId);
    });
    splitHandle.addEventListener("pointermove", (event) => {
      if (splitPointerId !== event.pointerId) return;
      visionState.divider = event.clientX / window.innerWidth;
      syncSplitLayout();
    });
    splitHandle.addEventListener("pointerup", () => {
      splitPointerId = null;
    });
    splitHandle.addEventListener("pointercancel", () => {
      splitPointerId = null;
    });
    window.addEventListener("resize", syncSplitLayout);
    window.addEventListener("scroll", syncSplitScroll, true);
    syncSplitLayout();
  }
  function applyVisionPresentation(shouldBroadcast = false) {
    const hasSimulation = visionState.cvdMode && visionState.cvdMode !== "none" || visionState.lowVisionMode && visionState.lowVisionMode !== "none";
    const combinedFilter = getCombinedVisionFilter();
    if (hasSimulation && !docFilterCaptured) {
      originalDocFilter = document.documentElement.style.getPropertyValue("filter") || "";
      originalDocFilterPriority = document.documentElement.style.getPropertyPriority("filter") || "";
      docFilterCaptured = true;
    }
    removeFullPageMask();
    if (!hasSimulation) {
      if (docFilterCaptured) {
        if (originalDocFilter) {
          document.documentElement.style.setProperty(
            "filter",
            originalDocFilter,
            originalDocFilterPriority
          );
        } else {
          document.documentElement.style.removeProperty("filter");
        }
        docFilterCaptured = false;
        originalDocFilter = null;
        originalDocFilterPriority = null;
      }
      destroySplitView();
      destroyCvdToolbar();
    } else if (visionState.splitView) {
      ensureCvdToolbar();
      syncCvdToolbar();
      if (originalDocFilter) {
        document.documentElement.style.setProperty(
          "filter",
          originalDocFilter,
          originalDocFilterPriority
        );
      } else {
        document.documentElement.style.removeProperty("filter");
      }
      ensureSplitView();
      splitIframe.style.filter = combinedFilter;
      splitOverlay.querySelector("#chromacheck-chip-simulated").textContent = getVisionLabel();
      splitMask.style.display = visionState.lowVisionMode === "field-loss" ? "block" : "none";
      syncSplitLayout();
      syncSplitScroll();
    } else {
      ensureCvdToolbar();
      syncCvdToolbar();
      destroySplitView();
      document.documentElement.style.filter = combinedFilter;
      if (visionState.lowVisionMode === "field-loss") {
        ensureFullPageMask();
      }
    }
    if (shouldBroadcast) {
      chrome.runtime.sendMessage({
        action: "cvdModeChanged",
        type: visionState.cvdMode
      });
    }
  }
  function setVisionState(nextState = {}, shouldBroadcast = false) {
    if (typeof nextState.cvdMode === "string") {
      visionState.cvdMode = nextState.cvdMode;
    }
    if (typeof nextState.lowVisionMode === "string") {
      visionState.lowVisionMode = nextState.lowVisionMode;
    }
    if (typeof nextState.splitView === "boolean") {
      visionState.splitView = nextState.splitView;
    }
    applyVisionPresentation(shouldBroadcast);
  }
  function applyColorBlindnessMode(type, shouldBroadcast = false) {
    setVisionState({ cvdMode: type || "none" }, shouldBroadcast);
  }
  function handleSimulationShortcut(event) {
    if (!event.altKey || !event.shiftKey) return;
    if (event.metaKey || event.ctrlKey) return;
    if (event.target instanceof HTMLElement && (event.target.closest("input, textarea, select") || event.target.isContentEditable)) {
      return;
    }
    const nextOption = CVD_OPTIONS.find(
      (option) => option.shortcut === event.key
    );
    if (!nextOption) return;
    event.preventDefault();
    applyColorBlindnessMode(nextOption.type, true);
  }
  function bindSimulationShortcut() {
    if (cvdShortcutBound) return;
    document.addEventListener("keydown", handleSimulationShortcut, true);
    cvdShortcutBound = true;
  }
  function unbindSimulationShortcut() {
    if (!cvdShortcutBound) return;
    document.removeEventListener("keydown", handleSimulationShortcut, true);
    cvdShortcutBound = false;
  }
  function destroyCvdToolbar() {
    cvdToolbar?.remove();
    cvdPip?.remove();
    cvdToolbarStyle?.remove();
    cvdToolbar = null;
    cvdPip = null;
    cvdToolbarStyle = null;
    unbindSimulationShortcut();
  }
  function initColorBlindnessFilters() {
    if (document.getElementById("chromacheck-color-blind-filters")) {
      return;
    }
    const svgStr = `
    <svg xmlns="http://www.w3.org/2000/svg" style="display:none;" id="chromacheck-color-blind-filters">
      <defs>
        <filter id="chromacheck-protanopia">
          <feColorMatrix type="matrix" values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-protanomaly">
          <feColorMatrix type="matrix" values="0.817 0.183 0 0 0  0.333 0.667 0 0 0  0 0.125 0.875 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-deuteranopia">
          <feColorMatrix type="matrix" values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-deuteranomaly">
          <feColorMatrix type="matrix" values="0.8 0.2 0 0 0  0.258 0.742 0 0 0  0 0.142 0.858 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-tritanopia">
          <feColorMatrix type="matrix" values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-tritanomaly">
          <feColorMatrix type="matrix" values="0.967 0.033 0 0 0  0 0.733 0.267 0 0  0 0.183 0.817 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-achromatopsia">
          <feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" />
        </filter>
        <filter id="chromacheck-achromatomaly">
          <feColorMatrix type="matrix" values="0.618 0.320 0.062 0 0  0.163 0.775 0.062 0 0  0.163 0.320 0.516 0 0  0 0 0 1 0" />
        </filter>
      </defs>
    </svg>
  `;
    const div = document.createElement("div");
    div.innerHTML = svgStr;
    document.body.appendChild(div.firstElementChild);
  }

  // content/focus-audit.js
  function parseShadowColor(boxShadow) {
    if (!boxShadow || boxShadow === "none") return null;
    const matches = boxShadow.match(/rgba?\([^)]+\)/g);
    return matches?.[matches.length - 1] || null;
  }
  function captureFocusStyles(el) {
    const style = window.getComputedStyle(el);
    return {
      outlineColor: style.outlineColor,
      outlineWidth: parseFloat(style.outlineWidth) || 0,
      outlineStyle: style.outlineStyle,
      borderColor: style.borderTopColor,
      borderWidth: parseFloat(style.borderTopWidth) || 0,
      borderStyle: style.borderTopStyle,
      boxShadow: style.boxShadow
    };
  }
  function getFocusIndicator(before, after) {
    if (after.outlineWidth > 0 && after.outlineStyle !== "none" && (after.outlineColor !== before.outlineColor || after.outlineWidth !== before.outlineWidth || after.outlineStyle !== before.outlineStyle) && !isTransparent(after.outlineColor)) {
      return { color: after.outlineColor, property: "outline-color" };
    }
    const afterShadowColor = parseShadowColor(after.boxShadow);
    if (after.boxShadow !== before.boxShadow && afterShadowColor && !isTransparent(afterShadowColor)) {
      return { color: afterShadowColor, property: "box-shadow" };
    }
    if (after.borderWidth > 0 && after.borderStyle !== "none" && (after.borderColor !== before.borderColor || after.borderWidth !== before.borderWidth || after.borderStyle !== before.borderStyle) && !isTransparent(after.borderColor)) {
      return { color: after.borderColor, property: "border-color" };
    }
    return null;
  }
  async function auditFocusIndicators() {
    const selectors = [
      "a[href]",
      "button",
      "input:not([type='hidden'])",
      "select",
      "textarea",
      "summary",
      "[tabindex]:not([tabindex='-1'])",
      "[role='button']",
      "[role='link']",
      "[role='checkbox']",
      "[role='radio']",
      "[role='switch']",
      "[role='tab']"
    ];
    const focusables = queryAllDeep(selectors.join(",")).filter((el) => {
      if (!isContentVisible(el)) return false;
      if (el.disabled) return false;
      return true;
    });
    const seen = /* @__PURE__ */ new Set();
    const pairs = [];
    const previousActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    for (let index = 0; index < focusables.length; index += 1) {
      const el = focusables[index];
      const selector = getMinimalSelector(el);
      if (seen.has(selector)) continue;
      seen.add(selector);
      const before = captureFocusStyles(el);
      try {
        el.focus({ preventScroll: true });
      } catch {
        continue;
      }
      await nextFrame();
      if (document.activeElement !== el) continue;
      const after = captureFocusStyles(el);
      const indicator = getFocusIndicator(before, after);
      if (!indicator) {
        const id2 = el.getAttribute(TRACKED_ID_ATTR) || `focus-${String(index)}`;
        trackElement(id2, el);
        pairs.push({
          id: id2,
          textColor: "#ff0000",
          bgColor: "#ff0000",
          foregroundProperty: "outline-color",
          selector,
          textPreview: "Missing visible focus indicator",
          tagName: el.tagName.toLowerCase(),
          fontSize: "24px",
          fontWeight: "400",
          type: "focus-indicator",
          focusProblem: "missing"
        });
        continue;
      }
      const indicatorRgba = parseRGBA(indicator.color);
      if (!indicatorRgba || indicatorRgba.a === 0) continue;
      const outerPair = getRenderedPair(el.parentElement || el, indicatorRgba);
      const innerPair = getRenderedPair(el, indicatorRgba);
      if (!outerPair || !innerPair) continue;
      const outerText = componentsToHex(outerPair.text);
      const outerBg = componentsToHex(outerPair.background);
      const innerText = componentsToHex(innerPair.text);
      const innerBg = componentsToHex(innerPair.background);
      const outerRatio = getContrastRatio(outerText, outerBg);
      const innerRatio = getContrastRatio(innerText, innerBg);
      const useOuter = outerRatio <= innerRatio;
      const id = el.getAttribute(TRACKED_ID_ATTR) || `focus-${String(index)}`;
      trackElement(id, el);
      pairs.push({
        id,
        textColor: useOuter ? outerText : innerText,
        bgColor: useOuter ? outerBg : innerBg,
        foregroundProperty: indicator.property,
        selector,
        textPreview: `Focus indicator ${indicator.property}`,
        tagName: el.tagName.toLowerCase(),
        fontSize: "24px",
        fontWeight: "400",
        hasBackgroundImage: Boolean(outerPair?.hasBackgroundImage || innerPair?.hasBackgroundImage),
        type: "focus-indicator"
      });
    }
    if (previousActive) {
      try {
        previousActive.focus({ preventScroll: true });
      } catch {
      }
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    return pairs;
  }

  // content/theme-audit.js
  function collectThemeSignals() {
    const selectors = [];
    const notes = [];
    let prefersDark = false;
    let forcedColors = false;
    function readRules(rules) {
      [...rules].forEach((rule) => {
        if (rule.selectorText) {
          selectors.push(rule.selectorText);
        }
        if (rule.media?.mediaText) {
          const text = rule.media.mediaText;
          if (text.includes("prefers-color-scheme")) prefersDark = true;
          if (text.includes("forced-colors")) forcedColors = true;
        }
        if (rule.cssRules?.length) {
          readRules(rule.cssRules);
        }
      });
    }
    try {
      [...document.styleSheets].forEach((sheet) => {
        try {
          if (sheet.cssRules?.length) {
            readRules(sheet.cssRules);
          }
        } catch {
        }
      });
    } catch {
    }
    if (prefersDark) {
      notes.push(
        "Detected prefers-color-scheme rules. Theme audit toggles matching root hooks where available."
      );
    }
    if (forcedColors) {
      notes.push(
        "Detected forced-colors rules. Native Windows High Contrast emulation is reported but not overridden from the content script."
      );
    }
    return { selectors, notes, prefersDark };
  }
  function detectThemeCandidates() {
    const { selectors, notes, prefersDark } = collectThemeSignals();
    const candidates = [];
    const seen = /* @__PURE__ */ new Set();
    function addCandidate(label, target, kind, key, value, note) {
      const id = `${target}:${kind}:${key}:${value}`;
      if (seen.has(id)) return;
      seen.add(id);
      candidates.push({ label, target, kind, key, value, note, mode: value });
    }
    const selectorText = selectors.join("\n");
    const checks = [
      {
        test: /\.dark\b/i,
        label: "Root .dark",
        target: "documentElement",
        kind: "class",
        key: "dark",
        value: "dark",
        note: "class toggle"
      },
      {
        test: /\.dark-mode\b/i,
        label: "Root .dark-mode",
        target: "documentElement",
        kind: "class",
        key: "dark-mode",
        value: "dark",
        note: "class toggle"
      },
      {
        test: /body\.dark-mode\b/i,
        label: "Body .dark-mode",
        target: "body",
        kind: "class",
        key: "dark-mode",
        value: "dark",
        note: "class toggle"
      },
      {
        test: /body\.dark\b/i,
        label: "Body .dark",
        target: "body",
        kind: "class",
        key: "dark",
        value: "dark",
        note: "class toggle"
      },
      {
        test: /\[data-theme=['"]?dark/i,
        label: "data-theme=dark",
        target: "documentElement",
        kind: "attr",
        key: "data-theme",
        value: "dark",
        note: "attribute toggle"
      },
      {
        test: /\[data-theme=['"]?light/i,
        label: "data-theme=light",
        target: "documentElement",
        kind: "attr",
        key: "data-theme",
        value: "light",
        note: "attribute toggle"
      },
      {
        test: /\[data-color-mode=['"]?dark/i,
        label: "data-color-mode=dark",
        target: "documentElement",
        kind: "attr",
        key: "data-color-mode",
        value: "dark",
        note: "attribute toggle"
      },
      {
        test: /\[data-color-mode=['"]?light/i,
        label: "data-color-mode=light",
        target: "documentElement",
        kind: "attr",
        key: "data-color-mode",
        value: "light",
        note: "attribute toggle"
      },
      {
        test: /\[data-mode=['"]?dark/i,
        label: "data-mode=dark",
        target: "documentElement",
        kind: "attr",
        key: "data-mode",
        value: "dark",
        note: "attribute toggle"
      },
      {
        test: /\[data-mode=['"]?light/i,
        label: "data-mode=light",
        target: "documentElement",
        kind: "attr",
        key: "data-mode",
        value: "light",
        note: "attribute toggle"
      },
      {
        test: /\[data-theme=['"]?high-contrast/i,
        label: "data-theme=high-contrast",
        target: "documentElement",
        kind: "attr",
        key: "data-theme",
        value: "high-contrast",
        note: "high contrast attribute"
      },
      {
        test: /\[data-contrast=['"]?(more|high)/i,
        label: "data-contrast=more",
        target: "documentElement",
        kind: "attr",
        key: "data-contrast",
        value: "more",
        note: "contrast preference attribute"
      },
      {
        test: /\.high-contrast\b/i,
        label: "Root .high-contrast",
        target: "documentElement",
        kind: "class",
        key: "high-contrast",
        value: "high-contrast",
        note: "high contrast class"
      }
    ];
    checks.forEach((entry) => {
      if (entry.test.test(selectorText)) {
        addCandidate(
          entry.label,
          entry.target,
          entry.kind,
          entry.key,
          entry.value,
          entry.note
        );
      }
    });
    if (prefersDark) {
      addCandidate(
        "color-scheme dark",
        "documentElement",
        "style",
        "color-scheme",
        "dark",
        "color-scheme hint"
      );
      addCandidate(
        "color-scheme light",
        "documentElement",
        "style",
        "color-scheme",
        "light",
        "color-scheme hint"
      );
    }
    return { candidates, notes };
  }
  function applyThemeCandidate(candidate) {
    const target = candidate.target === "body" ? document.body : document.documentElement;
    if (!target) return () => {
    };
    const previous = {
      className: target.className,
      attrValue: candidate.kind === "attr" ? target.getAttribute(candidate.key) : null,
      styleValue: candidate.kind === "style" ? target.style.getPropertyValue(candidate.key) : "",
      stylePriority: candidate.kind === "style" ? target.style.getPropertyPriority(candidate.key) : ""
    };
    if (candidate.kind === "class") {
      target.classList.remove("dark", "light");
      target.classList.add(candidate.key);
    } else if (candidate.kind === "attr") {
      target.setAttribute(candidate.key, candidate.value);
    } else if (candidate.kind === "style") {
      target.style.setProperty(candidate.key, candidate.value, "important");
    }
    return () => {
      if (candidate.kind === "class") {
        target.className = previous.className;
      } else if (candidate.kind === "attr") {
        if (previous.attrValue === null) {
          target.removeAttribute(candidate.key);
        } else {
          target.setAttribute(candidate.key, previous.attrValue);
        }
      } else if (candidate.kind === "style") {
        if (previous.styleValue) {
          target.style.setProperty(candidate.key, previous.styleValue, previous.stylePriority);
        } else {
          target.style.removeProperty(candidate.key);
        }
      }
    };
  }
  async function auditThemes() {
    const { candidates, notes } = detectThemeCandidates();
    if (!candidates.length) {
      return { variants: [], notes };
    }
    const variants = [
      {
        label: "Current theme",
        mode: "current",
        note: "live page",
        palette: extractColors(),
        pairs: extractElementPairs()
      }
    ];
    for (const candidate of candidates.slice(0, 6)) {
      const restore = applyThemeCandidate(candidate);
      try {
        await nextFrame();
        variants.push({
          label: candidate.label,
          mode: candidate.mode,
          note: candidate.note,
          palette: extractColors(),
          pairs: extractElementPairs()
        });
      } finally {
        restore();
        await nextFrame();
      }
    }
    return { variants, notes };
  }

  // content/mutation.js
  var mutationTimer = null;
  function isChromaCheckNode(node) {
    if (!node) return false;
    if (node.nodeType === Node.TEXT_NODE) {
      return isChromaCheckNode(node.parentElement);
    }
    if (!(node instanceof Element)) return false;
    if (node.id?.startsWith("chromacheck")) return true;
    if (node.hasAttribute(TRACKED_ID_ATTR) || node.hasAttribute(TRACKED_PLACEHOLDER_ID_ATTR) || node.hasAttribute(PREVIEW_TARGET_ATTR)) {
      return true;
    }
    return Boolean(
      node.closest(
        `[id^="chromacheck"], [${TRACKED_ID_ATTR}], [${TRACKED_PLACEHOLDER_ID_ATTR}], [${PREVIEW_TARGET_ATTR}]`
      )
    );
  }
  function hasExternalMutation(records) {
    return records.some((record) => {
      if (record.type === "childList") {
        return [...record.addedNodes, ...record.removedNodes].some(
          (node) => !isChromaCheckNode(node)
        );
      }
      return !isChromaCheckNode(record.target);
    });
  }
  var mutationObserver = new MutationObserver((records) => {
    if (!hasExternalMutation(records)) return;
    if (mutationTimer) clearTimeout(mutationTimer);
    mutationTimer = setTimeout(() => {
      chrome.runtime.sendMessage({ action: "onPageMutation" });
    }, 2e3);
  });
  function startMutationObserver() {
    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["style", "class"]
    });
  }
  function stopMutationObserver() {
    mutationObserver.disconnect();
  }

  // content/message-handler.js
  var CHROMACHECK_ERROR_KEY = "__chromacheckError";
  function buildActionError(code, error) {
    return {
      [CHROMACHECK_ERROR_KEY]: {
        code,
        message: error && typeof error.message === "string" && error.message.trim() ? error.message.trim() : String(error || "Unknown error")
      }
    };
  }
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.action === "getPageContext") {
      sendResponse({
        title: document.title,
        url: window.location.href
      });
      return false;
    }
    if (message.action === "extractColors") {
      try {
        sendResponse({ colors: extractColors() });
      } catch (error) {
        sendResponse({
          colors: [],
          ...buildActionError("extract-colors-failed", error)
        });
      }
      return false;
    }
    if (message.action === "startPicker") {
      startPicker();
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "stopPicker") {
      stopPicker();
      chrome.storage.local.set({
        [PICKER_STATE_KEY]: {
          status: "idle",
          url: window.location.href,
          updatedAt: Date.now()
        }
      });
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "startMutationObserver") {
      startMutationObserver();
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "stopMutationObserver") {
      stopMutationObserver();
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "setVisionState") {
      setVisionState(
        {
          cvdMode: message.cvdMode,
          lowVisionMode: message.lowVisionMode,
          splitView: message.splitView
        },
        false
      );
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "simulateColorBlindness") {
      setVisionState({ cvdMode: message.type || "none" }, false);
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "extractElementPairs") {
      try {
        sendResponse({ pairs: extractElementPairs() });
      } catch (error) {
        sendResponse({
          pairs: [],
          ...buildActionError("extract-pairs-failed", error)
        });
      }
      return false;
    }
    if (message.action === "auditFocusIndicators") {
      auditFocusIndicators().then((pairs) => sendResponse({ pairs })).catch(
        (error) => sendResponse({
          pairs: [],
          ...buildActionError("focus-audit-failed", error)
        })
      );
      return true;
    }
    if (message.action === "auditThemes") {
      auditThemes().then((result) => sendResponse(result)).catch(
        (error) => sendResponse({
          variants: [],
          notes: [],
          ...buildActionError("theme-audit-failed", error)
        })
      );
      return true;
    }
    if (message.action === "previewFix") {
      sendResponse({
        ok: applyPreviewFix(
          message.id,
          message.selector,
          message.prop,
          message.val
        )
      });
      return false;
    }
    if (message.action === "revertPreviewFix") {
      clearPreviewFix();
      sendResponse({ ok: true });
      return false;
    }
    if (message.action === "highlightElement") {
      sendResponse({ ok: highlightElement(message.id) });
      return false;
    }
    if (message.action === "logWarnings") {
      const warnings = message.warnings;
      if (warnings && warnings.length > 0) {
        console.group(
          `%c\u{1F3A8} ChromaCheck: Found ${warnings.length} contrast issues`,
          "color: #ef4444; font-weight: bold; font-size: 1.1em;"
        );
        warnings.forEach((w) => {
          const m = w.type === "apca" ? `Score: ${w.apcaScore} | Level: ${w.apcaLevel}` : `Ratio: ${w.wcagRatio} | Level: ${w.wcagLevel}`;
          console.warn(
            `%c[${w.type.toUpperCase()}]%c ${w.selector}
   %c${m}`,
            "color: #ef4444; font-weight: bold;",
            "color: inherit; font-weight: bold;",
            "color: gray;"
          );
        });
        console.groupEnd();
      }
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });

  // content/index.js
  globalThis.__chromacheckContent = {
    extractElementPairs,
    extractColors,
    auditFocusIndicators
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initColorBlindnessFilters, {
      once: true
    });
  } else {
    initColorBlindnessFilters();
  }
})();
