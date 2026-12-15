import { LottieAnimation, LottieLayer, LottieShapeItem } from '../types/tgs';
import { hexToRgb, rgbToHex, ensureLottieUnder50KB } from './tgsConverter';

// Comprehensive CSS 148 Named Colors Map
const CSS_NAMED_COLORS: Record<string, string> = {
  aliceblue: '#F0F8FF',
  antiquewhite: '#FAEBD7',
  aqua: '#00FFFF',
  aquamarine: '#7FFFD4',
  azure: '#F0FFFF',
  beige: '#F5F5DC',
  bisque: '#FFE4C4',
  black: '#000000',
  blanchedalmond: '#FFEBCD',
  blue: '#0000FF',
  blueviolet: '#8A2BE2',
  brown: '#A52A2A',
  burlywood: '#DEB887',
  cadetblue: '#5F9EA0',
  chartreuse: '#7FFF00',
  chocolate: '#D2691E',
  coral: '#FF7F50',
  cornflowerblue: '#6495ED',
  cornsilk: '#FFF8DC',
  crimson: '#DC143C',
  cyan: '#00FFFF',
  darkblue: '#00008B',
  darkcyan: '#008B8B',
  darkgoldenrod: '#B8860B',
  darkgray: '#A9A9A9',
  darkgreen: '#006400',
  darkgrey: '#A9A9A9',
  darkkhaki: '#BDB76B',
  darkmagenta: '#8B008B',
  darkolivegreen: '#556B2F',
  darkorange: '#FF8C00',
  darkorchid: '#9932CC',
  darkred: '#8B0000',
  darksalmon: '#E9967A',
  darkseagreen: '#8FBC8F',
  darkslateblue: '#483D8B',
  darkslategray: '#2F4F4F',
  darkslategrey: '#2F4F4F',
  darkturquoise: '#00CED1',
  darkviolet: '#9400D3',
  deeppink: '#FF1493',
  deepskyblue: '#00BFFF',
  dimgray: '#696969',
  dimgrey: '#696969',
  dodgerblue: '#1E90FF',
  firebrick: '#B22222',
  floralwhite: '#FFFAF0',
  forestgreen: '#228B22',
  fuchsia: '#FF00FF',
  gainsboro: '#DCDCDC',
  ghostwhite: '#F8F8FF',
  gold: '#FFD700',
  goldenrod: '#DAA520',
  gray: '#808080',
  green: '#008000',
  greenyellow: '#ADFF2F',
  grey: '#808080',
  honeydew: '#F0FFF0',
  hotpink: '#FF69B4',
  indianred: '#CD5C5C',
  indigo: '#4B0082',
  ivory: '#FFFFF0',
  khaki: '#F0E68C',
  lavender: '#E6E6FA',
  lavenderblush: '#FFF0F5',
  lawngreen: '#7CFC00',
  lemonchiffon: '#FFFACD',
  lightblue: '#ADD8E6',
  lightcoral: '#F08080',
  lightcyan: '#E0FFFF',
  lightgoldenrodyellow: '#FAFAD2',
  lightgray: '#D3D3D3',
  lightgreen: '#90EE90',
  lightgrey: '#D3D3D3',
  lightpink: '#FFB6C1',
  lightsalmon: '#FFA07A',
  lightseagreen: '#20B2AA',
  lightskyblue: '#87CEFA',
  lightslategray: '#778899',
  lightslategrey: '#778899',
  lightsteelblue: '#B0C4DE',
  lightyellow: '#FFFFE0',
  lime: '#00FF00',
  limegreen: '#32CD32',
  linen: '#FAF0E6',
  magenta: '#FF00FF',
  maroon: '#800000',
  mediumaquamarine: '#66CDAA',
  mediumblue: '#0000CD',
  mediumorchid: '#BA55D3',
  mediumpurple: '#9370DB',
  mediumseagreen: '#3CB371',
  mediumslateblue: '#7B68EE',
  mediumspringgreen: '#00FA9A',
  mediumturquoise: '#48D1CC',
  mediumvioletred: '#C71585',
  midnightblue: '#191970',
  mintcream: '#F5FFFA',
  mistyrose: '#FFE4E1',
  moccasin: '#FFE4B5',
  navajowhite: '#FFDEAD',
  navy: '#000080',
  oldlace: '#FDF5E6',
  olive: '#808000',
  olivedrab: '#6B8E23',
  orange: '#FFA500',
  orangered: '#FF4500',
  orchid: '#DA70D6',
  palegoldenrod: '#EEE8AA',
  palegreen: '#98FB98',
  paleturquoise: '#AFEEEE',
  palevioletred: '#DB7093',
  papayawhip: '#FFEFD5',
  peachpuff: '#FFDAB9',
  peru: '#CD853F',
  pink: '#FFC0CB',
  plum: '#DDA0DD',
  powderblue: '#B0E0E6',
  purple: '#800080',
  rebeccapurple: '#663399',
  red: '#FF0000',
  rosybrown: '#BC8F8F',
  royalblue: '#4169E1',
  saddlebrown: '#8B4513',
  salmon: '#FA8072',
  sandybrown: '#F4A460',
  seagreen: '#2E8B57',
  seashell: '#FFF5EE',
  sienna: '#A0522D',
  silver: '#C0C0C0',
  skyblue: '#87CEEB',
  slateblue: '#6A5ACD',
  slategray: '#708090',
  slategrey: '#708090',
  snow: '#FFFAFA',
  springgreen: '#00FF7F',
  steelblue: '#4682B4',
  tan: '#D2B48C',
  teal: '#008080',
  thistle: '#D8BFD8',
  tomato: '#FF6347',
  turquoise: '#40E0D0',
  violet: '#EE82EE',
  wheat: '#F5DEB3',
  white: '#FFFFFF',
  whitesmoke: '#F5F5F5',
  yellow: '#FFFF00',
  yellowgreen: '#9ACD32',
};

/**
 * Converts HSL values to Hex color string
 */
function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

function parseCssAlpha(val: string | undefined): number {
  if (!val) return 1;
  const trimmed = val.trim();
  if (trimmed.endsWith('%')) {
    return Math.max(0, Math.min(1, parseFloat(trimmed) / 100));
  }
  const n = parseFloat(trimmed);
  return isNaN(n) ? 1 : Math.max(0, Math.min(1, n));
}

export interface ParsedSvgColorAlpha {
  hex: string; // #RRGGBB or 'none'
  alpha: number; // 0..1
}

/**
 * Parses an SVG color string into { hex, alpha }, supporting named colors, #RGB, #RGBA,
 * #RRGGBB, #RRGGBBAA, rgb()/rgba(), hsl()/hsla(), currentColor, var(--x, fallback), and url(#grad).
 */
export function parseSvgColorWithAlpha(
  colorStr: string | null | undefined,
  doc?: Document | null,
  currentColorFallback: string = '#000000',
  cssVars?: Record<string, string>,
  depth: number = 0
): ParsedSvgColorAlpha | null {
  if (!colorStr || depth > 8) return null;
  colorStr = colorStr.trim();
  if (!colorStr) return null;

  // Handle CSS var(--token) and var(--token, fallback)
  if (/^var\(/i.test(colorStr)) {
    const closeIdx = colorStr.lastIndexOf(')');
    const inner = closeIdx > 4 ? colorStr.slice(4, closeIdx).trim() : colorStr.slice(4).trim();
    // Split at top-level comma (not inside nested var(...) or rgb(...))
    let parenDepth = 0;
    let commaIdx = -1;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
      else if (ch === ',' && parenDepth === 0) {
        commaIdx = i;
        break;
      }
    }
    const varName = (commaIdx !== -1 ? inner.slice(0, commaIdx) : inner).trim();
    if (cssVars && varName.startsWith('--') && cssVars[varName] !== undefined) {
      const resolvedVar = parseSvgColorWithAlpha(
        cssVars[varName],
        doc,
        currentColorFallback,
        cssVars,
        depth + 1
      );
      if (resolvedVar) return resolvedVar;
    }
    if (commaIdx !== -1) {
      const innerFallback = inner.slice(commaIdx + 1).trim();
      return parseSvgColorWithAlpha(innerFallback, doc, currentColorFallback, cssVars, depth + 1);
    }
    return { hex: currentColorFallback, alpha: 1 };
  }

  const lower = colorStr.toLowerCase();
  if (lower === 'none' || lower === 'transparent') {
    return { hex: 'none', alpha: 0 };
  }

  if (lower === 'currentcolor') {
    return { hex: currentColorFallback, alpha: 1 };
  }

  if (CSS_NAMED_COLORS[lower]) {
    return { hex: CSS_NAMED_COLORS[lower], alpha: 1 };
  }

  // Handle Hex Colors: #RGB, #RGBA, #RRGGBB, #RRGGBBAA
  if (colorStr.startsWith('#')) {
    const hex = colorStr.slice(1);
    if (hex.length === 3) {
      return {
        hex: ('#' + hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]).toUpperCase(),
        alpha: 1,
      };
    }
    if (hex.length === 4) {
      const a = parseInt(hex[3] + hex[3], 16) / 255;
      if (!isNaN(a) && a <= 0.004) return { hex: 'none', alpha: 0 };
      return {
        hex: ('#' + hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]).toUpperCase(),
        alpha: isNaN(a) ? 1 : a,
      };
    }
    if (hex.length === 8) {
      const a = parseInt(hex.slice(6, 8), 16) / 255;
      if (!isNaN(a) && a <= 0.004) return { hex: 'none', alpha: 0 };
      return {
        hex: ('#' + hex.slice(0, 6)).toUpperCase(),
        alpha: isNaN(a) ? 1 : a,
      };
    }
    if (hex.length >= 6) {
      return { hex: '#' + hex.slice(0, 6).toUpperCase(), alpha: 1 };
    }
  }

  // Handle rgb() and rgba()
  const rgbMatch = colorStr.match(
    /rgba?\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i
  );
  if (rgbMatch) {
    const parseComponent = (v: string) => {
      if (v.endsWith('%')) {
        return Math.round((parseFloat(v) / 100) * 255);
      }
      return Math.round(parseFloat(v));
    };
    const r = Math.min(255, Math.max(0, parseComponent(rgbMatch[1])));
    const g = Math.min(255, Math.max(0, parseComponent(rgbMatch[2])));
    const b = Math.min(255, Math.max(0, parseComponent(rgbMatch[3])));
    const a = parseCssAlpha(rgbMatch[4]);
    if (a <= 0.004) return { hex: 'none', alpha: 0 };
    return { hex: rgbToHex(r / 255, g / 255, b / 255), alpha: a };
  }

  // Handle hsl() and hsla()
  const hslMatch = colorStr.match(
    /hsla?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)%\s*[, ]\s*([\d.]+)%(?:\s*[,/]\s*([\d.]+%?))?\s*\)/i
  );
  if (hslMatch) {
    const h = parseFloat(hslMatch[1]);
    const s = parseFloat(hslMatch[2]);
    const l = parseFloat(hslMatch[3]);
    const a = parseCssAlpha(hslMatch[4]);
    if (a <= 0.004) return { hex: 'none', alpha: 0 };
    return { hex: hslToHex(h, s, l), alpha: a };
  }

  // Handle url(#gradientId) fallback (extracts primary visible stop color hex)
  if (doc && /^url\(/i.test(colorStr)) {
    const idMatch = colorStr.match(/url\(\s*['"]?#?([^'")\s]+)['"]?\s*\)/i);
    if (idMatch && idMatch[1]) {
      const findById = (id: string): Element | null => {
        const cleanId = id.replace(/^#/, '');
        return (
          doc.getElementById(cleanId) ||
          doc.querySelector(`[id="${cleanId.replace(/"/g, '\\"')}"]`)
        );
      };

      const readStopColor = (stopEl: Element): ParsedSvgColorAlpha | null => {
        const styleAttr = stopEl.getAttribute('style');
        if (styleAttr) {
          const m = styleAttr.match(/(?:^|;)\s*stop-color\s*:\s*([^;]+)/i);
          if (m && m[1]) {
            const parsed = parseSvgColorWithAlpha(m[1].replace(/!important/gi, '').trim(), doc, currentColorFallback, cssVars, depth + 1);
            if (parsed && parsed.hex !== 'none') return parsed;
          }
        }
        const cssStop = (stopEl as SVGElement).style?.stopColor;
        if (cssStop) {
          const parsed = parseSvgColorWithAlpha(cssStop, doc, currentColorFallback, cssVars, depth + 1);
          if (parsed && parsed.hex !== 'none') return parsed;
        }
        const attrStop = stopEl.getAttribute('stop-color');
        if (attrStop) {
          const parsed = parseSvgColorWithAlpha(attrStop, doc, currentColorFallback, cssVars, depth + 1);
          if (parsed && parsed.hex !== 'none') return parsed;
        }
        return null;
      };

      let gradEl: Element | null = findById(idMatch[1]);
      const visited = new Set<string>();
      for (let hop = 0; hop < 6 && gradEl; hop++) {
        const stops = Array.from(gradEl.querySelectorAll('stop'));
        if (stops.length > 0) {
          let fallbackStop: ParsedSvgColorAlpha | null = null;
          for (const stopEl of stops) {
            const parsed = readStopColor(stopEl);
            if (!parsed) continue;
            if (!fallbackStop) fallbackStop = parsed;
            const stopOpAttr = stopEl.getAttribute('stop-opacity');
            const styleAttr = stopEl.getAttribute('style') || '';
            const opMatch = styleAttr.match(/(?:^|;)\s*stop-opacity\s*:\s*([^;]+)/i);
            const rawOp = opMatch ? opMatch[1] : stopOpAttr;
            const opVal = rawOp !== null && rawOp !== undefined ? parseFloat(rawOp) : 1;
            if (isNaN(opVal) || opVal > 0.05) {
              return parsed;
            }
          }
          if (fallbackStop) return fallbackStop;
        }

        const nextHref = gradEl.getAttribute('href') || gradEl.getAttribute('xlink:href');
        if (!nextHref) break;
        const nextId = nextHref.replace(/^#/, '');
        if (!nextId || visited.has(nextId)) break;
        visited.add(nextId);
        gradEl = findById(nextId);
      }

      if (gradEl) {
        return { hex: '#24A1DE', alpha: 1 };
      }
    }
  }

  return null;
}

/**
 * Parses SVG color string to hex (#RRGGBB) or returns 'none' for transparent/none, or null if invalid/unspecified
 */
export function parseSvgColor(
  colorStr: string | null | undefined,
  doc?: Document | null,
  currentColorFallback: string = '#000000',
  cssVars?: Record<string, string>
): string | null {
  const res = parseSvgColorWithAlpha(colorStr, doc, currentColorFallback, cssVars);
  return res ? res.hex : null;
}

/**
 * Extracts and parses all CSS styles and CSS custom properties (--var) in <style> tags within the SVG
 */
interface ParsedSvgStyleRules {
  selectors: {
    selector: string;
    fill?: string;
    stroke?: string;
    strokeWidth?: string;
    opacity?: string;
    fillOpacity?: string;
    strokeOpacity?: string;
    color?: string;
    stopColor?: string;
    stopOpacity?: string;
  }[];
  cssVars: Record<string, string>;
}

function extractSvgStyleRules(doc: Document): ParsedSvgStyleRules {
  const result: ParsedSvgStyleRules = { selectors: [], cssVars: {} };
  const styleEls = doc.querySelectorAll('style');

  const splitTopLevelCommas = (selGroup: string): string[] => {
    const out: string[] = [];
    let depth = 0;
    let inQuote: string | null = null;
    let start = 0;
    for (let i = 0; i < selGroup.length; i++) {
      const ch = selGroup[i];
      if (inQuote) {
        if (ch === inQuote && selGroup[i - 1] !== '\\') inQuote = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === '(' || ch === '[') {
        depth++;
      } else if (ch === ')' || ch === ']') {
        depth = Math.max(0, depth - 1);
      } else if (ch === ',' && depth === 0) {
        out.push(selGroup.slice(start, i));
        start = i + 1;
      }
    }
    out.push(selGroup.slice(start));
    return out;
  };

  const parseCssBlockText = (cssText: string) => {
    const len = cssText.length;
    let i = 0;
    while (i < len) {
      while (i < len && /[\s;]/.test(cssText[i])) i++;
      if (i >= len) break;

      // Read header until '{' or ';' (top-level @charset / @import / @namespace statements)
      let headerStart = i;
      let hitSemicolon = false;
      let inQuote: string | null = null;
      while (i < len) {
        const ch = cssText[i];
        if (inQuote) {
          if (ch === inQuote && cssText[i - 1] !== '\\') inQuote = null;
          i++;
          continue;
        }
        if (ch === '"' || ch === "'") {
          inQuote = ch;
          i++;
          continue;
        }
        if (ch === ';') {
          hitSemicolon = true;
          i++;
          break;
        }
        if (ch === '{') {
          break;
        }
        i++;
      }
      if (hitSemicolon || i >= len) continue;

      const header = cssText.slice(headerStart, i).trim();
      i++; // skip '{'

      // Find balanced closing '}'
      const bodyStart = i;
      let depth = 1;
      inQuote = null;
      while (i < len && depth > 0) {
        const ch = cssText[i];
        if (inQuote) {
          if (ch === inQuote && cssText[i - 1] !== '\\') inQuote = null;
        } else if (ch === '"' || ch === "'") {
          inQuote = ch;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) break;
        }
        i++;
      }
      const body = cssText.slice(bodyStart, i);
      if (i < len && cssText[i] === '}') i++;

      if (!header) continue;
      if (header.startsWith('@')) {
        const lowerHdr = header.toLowerCase();
        // Unwrap conditional grouping rules (@media, @supports, @layer, @document)
        if (
          lowerHdr.startsWith('@media') ||
          lowerHdr.startsWith('@supports') ||
          lowerHdr.startsWith('@layer') ||
          lowerHdr.startsWith('@document')
        ) {
          parseCssBlockText(body);
        }
        // Skip @keyframes, @font-face, @property, etc.
        continue;
      }

      const declObj: Record<string, string> = {};
      const declPairs = body.split(';');
      for (const pair of declPairs) {
        const colonIdx = pair.indexOf(':');
        if (colonIdx > 0) {
          const rawProp = pair.slice(0, colonIdx).trim();
          const val = pair.slice(colonIdx + 1).replace(/!important/gi, '').trim();
          if (rawProp.startsWith('--') && val) {
            result.cssVars[rawProp] = val;
          } else {
            declObj[rawProp.toLowerCase()] = val;
          }
        }
      }

      const individualSelectors = splitTopLevelCommas(header);
      for (const sel of individualSelectors) {
        const trimmedSel = sel.trim();
        if (trimmedSel) {
          result.selectors.push({
            selector: trimmedSel,
            fill: declObj['fill'],
            stroke: declObj['stroke'],
            strokeWidth: declObj['stroke-width'],
            opacity: declObj['opacity'],
            fillOpacity: declObj['fill-opacity'],
            strokeOpacity: declObj['stroke-opacity'],
            color: declObj['color'],
            stopColor: declObj['stop-color'],
            stopOpacity: declObj['stop-opacity'],
          });
        }
      }
    }
  };

  styleEls.forEach((st) => {
    const rawText = st.textContent || '';
    const cleanCss = rawText
      .replace(/<!\[CDATA\[/gi, '')
      .replace(/\]\]>/gi, '')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    parseCssBlockText(cleanCss);
  });

  return result;
}

export interface SvgGradientStop {
  offset: number;
  hex: string;
  opacity: number;
}

export interface ParsedSvgGradient {
  type: 'linear' | 'radial';
  gradientUnits: 'objectBoundingBox' | 'userSpaceOnUse';
  gradientTransformStr: string | null;
  x1Raw: string | null;
  y1Raw: string | null;
  x2Raw: string | null;
  y2Raw: string | null;
  cxRaw: string | null;
  cyRaw: string | null;
  rRaw: string | null;
  fxRaw: string | null;
  fyRaw: string | null;
  stops: SvgGradientStop[];
}

export interface ResolvedSvgStyle {
  fillHex: string | null;
  strokeHex: string | null;
  strokeWidth: number;
  fillOpacity: number;
  strokeOpacity: number;
  fillGradient?: ParsedSvgGradient | null;
  strokeGradient?: ParsedSvgGradient | null;
}

export function resolveElementSvgStyle(
  elem: Element,
  doc: Document,
  cssRules: ParsedSvgStyleRules,
  scale: number = 1
): ResolvedSvgStyle {
  const tagName = elem.tagName.toLowerCase();

  // Merge <style> CSS custom properties with inline --var overrides along ancestor chain (root -> element)
  const mergedCssVars: Record<string, string> = { ...(cssRules.cssVars || {}) };
  const chainEls: Element[] = [];
  let vCur: Element | null = elem;
  while (vCur && vCur !== doc.documentElement.parentElement) {
    chainEls.unshift(vCur);
    vCur = vCur.parentElement;
  }
  for (const ce of chainEls) {
    const sAttr = ce.getAttribute('style');
    if (sAttr && sAttr.includes('--')) {
      for (const pair of sAttr.split(';')) {
        const cIdx = pair.indexOf(':');
        if (cIdx > 0) {
          const pName = pair.slice(0, cIdx).trim();
          if (pName.startsWith('--')) {
            const pVal = pair.slice(cIdx + 1).replace(/!important/gi, '').trim();
            if (pVal) mergedCssVars[pName] = pVal;
          }
        }
      }
    }
  }

  // Helper to extract a property value using cascade: inline style -> presentation attr -> CSS rules
  const getExplicitProp = (el: Element, prop: string): string | null => {
    const propLower = prop.toLowerCase();

    // 1. Direct inline style attribute parsing (e.g. style="fill: #ff0000; stroke: #000")
    const styleAttr = el.getAttribute('style');
    if (styleAttr) {
      const declPairs = styleAttr.split(';');
      for (const pair of declPairs) {
        const colonIdx = pair.indexOf(':');
        if (colonIdx > 0) {
          const pName = pair.slice(0, colonIdx).trim().toLowerCase();
          if (pName === propLower) {
            const pVal = pair.slice(colonIdx + 1).replace(/!important/gi, '').trim();
            if (pVal) return pVal;
          }
        }
      }
    }

    // 2. CSSStyleDeclaration if available
    const htmlEl = el as HTMLElement;
    if (htmlEl.style && typeof htmlEl.style.getPropertyValue === 'function') {
      const val = htmlEl.style.getPropertyValue(prop);
      if (val && val.trim()) return val.trim();
    }

    // 3. Presentation attribute (e.g. fill="#ff0000")
    const attrVal = el.getAttribute(prop);
    if (attrVal && attrVal.trim()) return attrVal.trim();

    // 4. Matched CSS rules from <style> tags (highest specificity + last source rule wins)
    const classAttr = el.getAttribute('class') || '';
    const classList = classAttr.split(/\s+/).filter(Boolean);
    const idAttr = el.getAttribute('id') || el.getAttribute('data-orig-id') || '';
    const elTag = el.tagName.toLowerCase();
    const camelProp = propLower.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

    let matchedRuleVal: string | null = null;
    let bestSpecificity = -1;

    for (const rule of cssRules.selectors) {
      const rulePropVal =
        (rule as any)[camelProp] ||
        (rule as any)[propLower];
      if (!rulePropVal || !rulePropVal.trim()) continue;

      const sel = rule.selector.trim();
      let specificity = -1;

      if (sel.startsWith('#') && !/[\s>+~.\[:]/.test(sel.slice(1))) {
        if (idAttr === sel.slice(1)) specificity = 100;
      } else if (sel.startsWith('.') && !/[\s>+~#[:]/.test(sel.slice(1))) {
        const requiredClasses = sel.slice(1).split('.').filter(Boolean);
        if (requiredClasses.length > 0 && requiredClasses.every((cls) => classList.includes(cls))) {
          specificity = 10 * requiredClasses.length;
        }
      } else if (sel === '*') {
        specificity = 0;
      } else if (/^[a-zA-Z0-9_-]+$/.test(sel)) {
        if (sel.toLowerCase() === elTag) specificity = 1;
      } else if (sel.includes('.') && !sel.startsWith('.') && !/[\s>+~#[:]/.test(sel)) {
        const [tagPart, ...classParts] = sel.split('.');
        if (
          tagPart.toLowerCase() === elTag &&
          classParts.length > 0 &&
          classParts.every((cls) => classList.includes(cls))
        ) {
          specificity = 1 + 10 * classParts.length;
        }
      } else if (typeof el.matches === 'function') {
        try {
          if (el.matches(sel)) {
            specificity = sel.includes('#') ? 100 : sel.includes('.') ? 10 : 1;
          }
        } catch {
          // ignore selector syntax errors
        }
      }

      if (specificity >= bestSpecificity && specificity >= 0) {
        bestSpecificity = specificity;
        matchedRuleVal = rulePropVal.trim();
      }
    }

    if (matchedRuleVal) {
      return matchedRuleVal;
    }

    return null;
  };

  // Helper to resolve inherited property by climbing parent tree (<g>, <svg>), handling explicit 'inherit'
  const getInheritedProp = (startEl: Element, prop: string): string | null => {
    let cur: Element | null = startEl;
    while (cur && cur !== doc.documentElement.parentElement) {
      const val = getExplicitProp(cur, prop);
      if (val !== null) {
        if (val.trim().toLowerCase() === 'inherit') {
          cur = cur.parentElement;
          continue;
        }
        return val;
      }
      cur = cur.parentElement;
    }
    return null;
  };

  // Multiplies `opacity` across all ancestors (SVG group opacity is multiplicative!)
  const getAccumulatedGroupOpacity = (startEl: Element): number => {
    let cur: Element | null = startEl;
    let total = 1;
    while (cur && cur !== doc.documentElement.parentElement) {
      const val = getExplicitProp(cur, 'opacity');
      if (val !== null && val.trim().toLowerCase() !== 'inherit') {
        const n = parseFloat(val);
        if (!isNaN(n)) total *= Math.max(0, Math.min(1, n));
      }
      cur = cur.parentElement;
    }
    return total;
  };

  // Helper to resolve url(#gradientId) into full ParsedSvgGradient
  const resolveUrlGradient = (urlStr: string | null, curColor: string): ParsedSvgGradient | null => {
    if (!urlStr || !/^url\(/i.test(urlStr)) return null;
    const idMatch = urlStr.match(/url\(\s*['"]?#?([^'")\s]+)['"]?\s*\)/i);
    if (!idMatch || !idMatch[1]) return null;

    const findById = (id: string): Element | null => {
      const cleanId = id.replace(/^#/, '');
      return (
        doc.getElementById(cleanId) ||
        doc.querySelector(`[id="${cleanId.replace(/"/g, '\\"')}"]`)
      );
    };

    const chain: Element[] = [];
    const visited = new Set<string>();
    let curGrad: Element | null = findById(idMatch[1]);
    for (let hop = 0; hop < 6 && curGrad; hop++) {
      chain.push(curGrad);
      const nextHref = curGrad.getAttribute('href') || curGrad.getAttribute('xlink:href');
      if (!nextHref) break;
      const nextId = nextHref.replace(/^#/, '');
      if (!nextId || visited.has(nextId)) break;
      visited.add(nextId);
      curGrad = findById(nextId);
    }
    if (chain.length === 0) return null;

    const firstAttr = (attrName: string): string | null => {
      for (const g of chain) {
        const v = g.getAttribute(attrName);
        if (v !== null && v.trim() !== '') return v.trim();
      }
      return null;
    };

    let stopElements: Element[] = [];
    for (const g of chain) {
      const candidates = Array.from(g.querySelectorAll('stop'));
      if (candidates.length > 0) {
        stopElements = candidates;
        break;
      }
    }
    if (stopElements.length === 0) return null;

    const stops: SvgGradientStop[] = [];
    for (let si = 0; si < stopElements.length; si++) {
      const stopEl = stopElements[si];
      const rawOffset = stopEl.getAttribute('offset');
      let offset = stopElements.length > 1 ? si / (stopElements.length - 1) : 0;
      if (rawOffset !== null && rawOffset.trim() !== '') {
        const trimmedOff = rawOffset.trim();
        offset = trimmedOff.endsWith('%')
          ? parseFloat(trimmedOff) / 100
          : parseFloat(trimmedOff);
        if (isNaN(offset)) offset = 0;
        offset = Math.max(0, Math.min(1, offset));
      }

      const stopColorStr = getExplicitProp(stopEl, 'stop-color') || '#000000';
      const parsedCol = parseSvgColorWithAlpha(stopColorStr, doc, curColor, mergedCssVars);
      const stopHex = parsedCol && parsedCol.hex !== 'none' ? parsedCol.hex : '#000000';

      const rawStopOp = getExplicitProp(stopEl, 'stop-opacity');
      let stopOp = parsedCol ? parsedCol.alpha : 1;
      if (rawStopOp !== null) {
        const parsedOp = parseCssAlpha(rawStopOp);
        stopOp *= parsedOp;
      }

      stops.push({ offset, hex: stopHex, opacity: stopOp });
    }

    if (stops.length === 0) return null;
    stops.sort((a, b) => a.offset - b.offset);

    const primaryTag = chain[0].tagName.toLowerCase();
    const isRadial =
      primaryTag === 'radialgradient' ||
      chain.some((g) => g.tagName.toLowerCase() === 'radialgradient' && !chain.some((c) => c.tagName.toLowerCase() === 'lineargradient'));

    const unitsAttr = firstAttr('gradientUnits');
    const gradientUnits: 'objectBoundingBox' | 'userSpaceOnUse' =
      unitsAttr === 'userSpaceOnUse' ? 'userSpaceOnUse' : 'objectBoundingBox';

    return {
      type: isRadial ? 'radial' : 'linear',
      gradientUnits,
      gradientTransformStr: firstAttr('gradientTransform'),
      x1Raw: firstAttr('x1'),
      y1Raw: firstAttr('y1'),
      x2Raw: firstAttr('x2'),
      y2Raw: firstAttr('y2'),
      cxRaw: firstAttr('cx'),
      cyRaw: firstAttr('cy'),
      rRaw: firstAttr('r'),
      fxRaw: firstAttr('fx'),
      fyRaw: firstAttr('fy'),
      stops,
    };
  };

  // 1. Resolve currentColor base
  const inheritedColorStr = getInheritedProp(elem, 'color') || '#000000';
  const resolvedCurrentColor = parseSvgColor(inheritedColorStr, doc, '#000000', mergedCssVars) || '#000000';

  // 2. Resolve Stroke (supporting rgba alpha & url(#gradient))
  const rawStroke = getInheritedProp(elem, 'stroke');
  let strokeHex: string | null = null;
  let strokeColorAlpha = 1;
  let strokeGradient: ParsedSvgGradient | null = null;
  if (rawStroke) {
    if (/^url\(/i.test(rawStroke.trim())) {
      strokeGradient = resolveUrlGradient(rawStroke.trim(), resolvedCurrentColor);
    }
    const parsed = parseSvgColorWithAlpha(rawStroke, doc, resolvedCurrentColor, mergedCssVars);
    if (parsed && parsed.hex === 'none') {
      strokeHex = null;
      strokeGradient = null;
    } else if (parsed) {
      strokeHex = parsed.hex;
      strokeColorAlpha = parsed.alpha;
    } else if (strokeGradient) {
      strokeHex = strokeGradient.stops[0]?.hex || '#24A1DE';
    }
  } else if (tagName === 'line') {
    strokeHex = resolvedCurrentColor || '#000000';
  }

  // 3. Resolve Fill (supporting rgba alpha & url(#gradient))
  const rawFill = getInheritedProp(elem, 'fill');
  let fillHex: string | null = null;
  let fillColorAlpha = 1;
  let fillGradient: ParsedSvgGradient | null = null;

  if (rawFill) {
    if (/^url\(/i.test(rawFill.trim())) {
      fillGradient = resolveUrlGradient(rawFill.trim(), resolvedCurrentColor);
    }
    const parsed = parseSvgColorWithAlpha(rawFill, doc, resolvedCurrentColor, mergedCssVars);
    if (parsed && parsed.hex === 'none') {
      fillHex = null;
      fillGradient = null;
    } else if (parsed) {
      fillHex = parsed.hex;
      fillColorAlpha = parsed.alpha;
    } else if (fillGradient) {
      fillHex = fillGradient.stops[0]?.hex || '#24A1DE';
    }
  } else {
    if (tagName === 'line' || tagName === 'polyline') {
      fillHex = null;
    } else if (strokeHex && strokeHex !== 'none') {
      fillHex = (tagName === 'circle' || tagName === 'rect' || tagName === 'ellipse') ? resolvedCurrentColor : null;
    } else {
      fillHex = resolvedCurrentColor || '#000000';
    }
  }

  // 4. Resolve Stroke Width
  const rawStrokeWidth = getInheritedProp(elem, 'stroke-width');
  let strokeWidth = 0;
  if (rawStrokeWidth) {
    const parsedWidth = parseFloat(rawStrokeWidth);
    if (!isNaN(parsedWidth) && parsedWidth > 0) {
      strokeWidth = Math.max(0.5, parsedWidth * scale);
    }
  } else if (strokeHex && strokeHex !== 'none') {
    strokeWidth = Math.max(1, 2 * scale);
  }

  // 5. Resolve Opacity (multiplicative ancestor group opacity * element fill/stroke opacity * color alpha)
  const rawFillOpacity = getInheritedProp(elem, 'fill-opacity');
  const rawStrokeOpacity = getInheritedProp(elem, 'stroke-opacity');

  const baseOpacity = getAccumulatedGroupOpacity(elem);
  const fillOp = rawFillOpacity ? Math.max(0, Math.min(1, parseFloat(rawFillOpacity))) : 1;
  const strokeOp = rawStrokeOpacity ? Math.max(0, Math.min(1, parseFloat(rawStrokeOpacity))) : 1;

  const fillOpacity = Math.round(baseOpacity * fillOp * fillColorAlpha * 100);
  const strokeOpacity = Math.round(baseOpacity * strokeOp * strokeColorAlpha * 100);

  return {
    fillHex,
    strokeHex,
    strokeWidth,
    fillOpacity,
    strokeOpacity,
    fillGradient,
    strokeGradient,
  };
}

interface BezierVertex {
  v: [number, number]; // [x, y]
  i: [number, number]; // in-tangent offset relative to v
  o: [number, number]; // out-tangent offset relative to v
}

interface BezierSubpath {
  vertices: BezierVertex[];
  closed: boolean;
}

/**
 * Tokenizes SVG Path `d` string into commands and numbers, handling concatenated arc flags
 */
function tokenizeSvgPath(d: string): { type: string; args: number[] }[] {
  const commands: { type: string; args: number[] }[] = [];
  const regex = /([MmLlHhVvCcSsQqTtAaZz])|(-?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
  let match: RegExpExecArray | null;
  let currentCmd: { type: string; args: number[] } | null = null;

  while ((match = regex.exec(d)) !== null) {
    if (match[1]) {
      // Command character
      if (currentCmd) {
        commands.push(currentCmd);
      }
      currentCmd = { type: match[1], args: [] };
    } else if (match[2] && currentCmd) {
      // Numeric parameter - check for concatenated arc flags (e.g. "01" or "0120") in 'A' / 'a' commands
      const isArc = currentCmd.type.toUpperCase() === 'A';
      if (isArc) {
        const argIdx = currentCmd.args.length % 7;
        // Arguments at index 3 and 4 are large-arc-flag and sweep-flag (single boolean digits 0 or 1)
        if ((argIdx === 3 || argIdx === 4) && match[2].length > 1 && (match[2][0] === '0' || match[2][0] === '1')) {
          currentCmd.args.push(parseFloat(match[2][0]));
          const rem = match[2].slice(1);
          if (argIdx === 3 && rem.length > 0 && (rem[0] === '0' || rem[0] === '1')) {
            currentCmd.args.push(parseFloat(rem[0]));
            const rem2 = rem.slice(1);
            if (rem2.length > 0) currentCmd.args.push(parseFloat(rem2));
          } else if (rem.length > 0) {
            currentCmd.args.push(parseFloat(rem));
          }
          continue;
        }
      }
      currentCmd.args.push(parseFloat(match[2]));
    }
  }

  if (currentCmd) {
    commands.push(currentCmd);
  }

  return commands;
}

/**
 * Converts SVG elliptical arc parameters to cubic bezier curves
 */
function arcToBezier(
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  angle: number,
  largeArcFlag: number,
  sweepFlag: number,
  x2: number,
  y2: number
): { p1: [number, number]; c1: [number, number]; c2: [number, number]; p2: [number, number] }[] {
  const curves: { p1: [number, number]; c1: [number, number]; c2: [number, number]; p2: [number, number] }[] = [];
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) {
    return curves;
  }

  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (angle * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const dx = (x1 - x2) / 2;
  const dy = (y1 - y2) / 2;
  const x1p = cosPhi * dx + sinPhi * dy;
  const y1p = -sinPhi * dx + cosPhi * dy;

  let crx = rx;
  let cry = ry;
  const lambda = (x1p * x1p) / (crx * crx) + (y1p * y1p) / (cry * cry);
  if (lambda > 1) {
    const sqrtLambda = Math.sqrt(lambda);
    crx *= sqrtLambda;
    cry *= sqrtLambda;
  }

  const sign = largeArcFlag !== sweepFlag ? 1 : -1;
  const num = crx * crx * cry * cry - crx * crx * y1p * y1p - cry * cry * x1p * x1p;
  const den = crx * crx * y1p * y1p + cry * cry * x1p * x1p;
  const coef = sign * Math.sqrt(Math.max(0, num / (den || 1)));

  const cxp = (coef * (crx * y1p)) / cry;
  const cyp = (coef * -(cry * x1p)) / crx;

  const cx = cosPhi * cxp - sinPhi * cyp + (x1 + x2) / 2;
  const cy = sinPhi * cxp + cosPhi * cyp + (y1 + y2) / 2;

  function vectorAngle(u: [number, number], v: [number, number]): number {
    const dot = u[0] * v[0] + u[1] * v[1];
    const len = Math.sqrt(u[0] * u[0] + u[1] * u[1]) * Math.sqrt(v[0] * v[0] + v[1] * v[1]);
    const ang = Math.acos(Math.max(-1, Math.min(1, dot / (len || 1))));
    return u[0] * v[1] - u[1] * v[0] < 0 ? -ang : ang;
  }

  const theta1 = vectorAngle([1, 0], [(x1p - cxp) / crx, (y1p - cyp) / cry]);
  let dTheta = vectorAngle([(x1p - cxp) / crx, (y1p - cyp) / cry], [(-x1p - cxp) / crx, (-y1p - cyp) / cry]);

  if (!sweepFlag && dTheta > 0) dTheta -= 2 * Math.PI;
  if (sweepFlag && dTheta < 0) dTheta += 2 * Math.PI;

  const segments = Math.max(Math.ceil(Math.abs(dTheta) / (Math.PI / 2)), 1);
  const delta = dTheta / segments;
  const t = (8 / 3) * Math.sin(delta / 4) * Math.sin(delta / 4) / Math.sin(delta / 2);

  let currentTheta = theta1;
  let startX = x1;
  let startY = y1;

  for (let i = 0; i < segments; i++) {
    const nextTheta = currentTheta + delta;
    const cosNext = Math.cos(nextTheta);
    const sinNext = Math.sin(nextTheta);
    const cosCurr = Math.cos(currentTheta);
    const sinCurr = Math.sin(currentTheta);

    const endXp = crx * cosNext;
    const endYp = cry * sinNext;
    const endX = cosPhi * endXp - sinPhi * endYp + cx;
    const endY = sinPhi * endXp + cosPhi * endYp + cy;

    const dx1 = -crx * sinCurr;
    const dy1 = cry * cosCurr;
    const c1x = startX + t * (cosPhi * dx1 - sinPhi * dy1);
    const c1y = startY + t * (sinPhi * dx1 + cosPhi * dy1);

    const dx2 = -crx * sinNext;
    const dy2 = cry * cosNext;
    const c2x = endX - t * (cosPhi * dx2 - sinPhi * dy2);
    const c2y = endY - t * (sinPhi * dx2 + cosPhi * dy2);

    curves.push({
      p1: [startX, startY],
      c1: [c1x, c1y],
      c2: [c2x, c2y],
      p2: [endX, endY],
    });

    startX = endX;
    startY = endY;
    currentTheta = nextTheta;
  }

  return curves;
}

export type AffineMatrix = [number, number, number, number, number, number];

export function identityMatrix(): AffineMatrix {
  return [1, 0, 0, 1, 0, 0];
}

export function multiplyAffine(m1: AffineMatrix, m2: AffineMatrix): AffineMatrix {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

export function parseSvgTransform(transformStr: string | null | undefined): AffineMatrix {
  if (!transformStr) return identityMatrix();
  let matrix = identityMatrix();
  
  const transformRegex = /([a-zA-Z]+)\s*\(([^)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = transformRegex.exec(transformStr)) !== null) {
    const type = match[1].toLowerCase();
    const args = match[2].trim().split(/[\s,]+/).map((val) => parseFloat(val)).filter(n => !isNaN(n));
    let cur = identityMatrix();
    if (type === 'matrix' && args.length === 6) {
      cur = [args[0], args[1], args[2], args[3], args[4], args[5]];
    } else if (type === 'translate') {
      const tx = args[0] || 0;
      const ty = args[1] !== undefined ? args[1] : 0;
      cur = [1, 0, 0, 1, tx, ty];
    } else if (type === 'scale') {
      const sx = args[0] !== undefined ? args[0] : 1;
      const sy = args[1] !== undefined ? args[1] : sx;
      cur = [sx, 0, 0, sy, 0, 0];
    } else if (type === 'rotate') {
      const angle = (args[0] || 0) * (Math.PI / 180);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      if (args.length >= 3) {
        const cx = args[1];
        const cy = args[2];
        const t1: AffineMatrix = [1, 0, 0, 1, cx, cy];
        const rot: AffineMatrix = [cos, sin, -sin, cos, 0, 0];
        const t2: AffineMatrix = [1, 0, 0, 1, -cx, -cy];
        cur = multiplyAffine(multiplyAffine(t1, rot), t2);
      } else {
        cur = [cos, sin, -sin, cos, 0, 0];
      }
    } else if (type === 'skewx') {
      const angle = (args[0] || 0) * (Math.PI / 180);
      cur = [1, 0, Math.tan(angle), 1, 0, 0];
    } else if (type === 'skewy') {
      const angle = (args[0] || 0) * (Math.PI / 180);
      cur = [1, Math.tan(angle), 0, 1, 0, 0];
    }
    matrix = multiplyAffine(matrix, cur);
  }
  return matrix;
}

export function getElementAccumulatedMatrix(el: Element, rootEl: Element): AffineMatrix {
  let cur: Element | null = el;
  let matrix = identityMatrix();
  const chain: AffineMatrix[] = [];
  while (cur && cur !== rootEl.parentElement) {
    const transformAttr = cur.getAttribute('transform') || (cur as HTMLElement).style?.transform;
    if (transformAttr) {
      chain.unshift(parseSvgTransform(transformAttr));
    }
    cur = cur.parentElement;
  }
  for (const m of chain) {
    matrix = multiplyAffine(matrix, m);
  }
  return matrix;
}

export function applyMatrixToPoint(x: number, y: number, m: AffineMatrix): [number, number] {
  return [
    m[0] * x + m[2] * y + m[4],
    m[1] * x + m[3] * y + m[5],
  ];
}

/**
 * Parses SVG path `d` string into Lottie Bezier Subpaths with centered origin
 */
export function parseSvgPathToLottieSubpaths(
  d: string,
  scale: number = 1,
  centerX: number = 0,
  centerY: number = 0,
  matrix?: AffineMatrix
): BezierSubpath[] {
  const tokenized = tokenizeSvgPath(d);
  const subpaths: BezierSubpath[] = [];

  let currentSubpath: BezierSubpath | null = null;
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  let lastCubicCtrl: [number, number] | null = null;
  let lastQuadCtrl: [number, number] | null = null;

  function toLocal(x: number, y: number): [number, number] {
    let tx = x;
    let ty = y;
    if (matrix) {
      tx = matrix[0] * x + matrix[2] * y + matrix[4];
      ty = matrix[1] * x + matrix[3] * y + matrix[5];
    }
    return [
      Math.round(((tx - centerX) * scale) * 10) / 10,
      Math.round(((ty - centerY) * scale) * 10) / 10,
    ];
  }

  function addSegment(c1: [number, number], c2: [number, number], p2: [number, number]) {
    if (!currentSubpath || currentSubpath.vertices.length === 0) return;

    const lastIdx = currentSubpath.vertices.length - 1;
    const lastV = currentSubpath.vertices[lastIdx];

    const cp1 = toLocal(c1[0], c1[1]);
    const cp2 = toLocal(c2[0], c2[1]);
    const endP = toLocal(p2[0], p2[1]);

    const outTan: [number, number] = [
      Math.round((cp1[0] - lastV.v[0]) * 10) / 10,
      Math.round((cp1[1] - lastV.v[1]) * 10) / 10,
    ];
    const inTan: [number, number] = [
      Math.round((cp2[0] - endP[0]) * 10) / 10,
      Math.round((cp2[1] - endP[1]) * 10) / 10,
    ];

    // Out-tangent of previous vertex relative to vertex
    lastV.o = outTan;

    // Check if end point is practically identical to previous vertex without curve
    const dist = Math.hypot(endP[0] - lastV.v[0], endP[1] - lastV.v[1]);
    if (dist < 0.35 && Math.abs(outTan[0]) < 0.2 && Math.abs(outTan[1]) < 0.2 && Math.abs(inTan[0]) < 0.2 && Math.abs(inTan[1]) < 0.2) {
      curX = p2[0];
      curY = p2[1];
      return;
    }

    // New vertex with in-tangent relative to vertex
    currentSubpath.vertices.push({
      v: endP,
      i: inTan,
      o: [0, 0],
    });

    curX = p2[0];
    curY = p2[1];
  }

  for (const item of tokenized) {
    const { type, args } = item;
    const isRelative = type === type.toLowerCase();
    const cmd = type.toUpperCase();

    let i = 0;
    while (i < args.length || (cmd === 'Z' && i === 0)) {
      if (cmd === 'M') {
        const x = isRelative ? curX + args[i] : args[i];
        const y = isRelative ? curY + args[i + 1] : args[i + 1];
        i += 2;

        if (currentSubpath && currentSubpath.vertices.length > 0) {
          subpaths.push(currentSubpath);
        }

        const startPt = toLocal(x, y);
        currentSubpath = {
          vertices: [{ v: startPt, i: [0, 0], o: [0, 0] }],
          closed: false,
        };

        curX = x;
        curY = y;
        startX = x;
        startY = y;
        lastCubicCtrl = null;
        lastQuadCtrl = null;

        // Subsequent pairs after M are treated as LineTo (L)
        while (i < args.length) {
          const lx = isRelative ? curX + args[i] : args[i];
          const ly = isRelative ? curY + args[i + 1] : args[i + 1];
          i += 2;
          addSegment([curX, curY], [lx, ly], [lx, ly]);
          lastCubicCtrl = null;
          lastQuadCtrl = null;
        }
      } else if (cmd === 'L') {
        const x = isRelative ? curX + args[i] : args[i];
        const y = isRelative ? curY + args[i + 1] : args[i + 1];
        i += 2;
        addSegment([curX, curY], [x, y], [x, y]);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
      } else if (cmd === 'H') {
        const x = isRelative ? curX + args[i] : args[i];
        i += 1;
        addSegment([curX, curY], [x, curY], [x, curY]);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
      } else if (cmd === 'V') {
        const y = isRelative ? curY + args[i] : args[i];
        i += 1;
        addSegment([curX, curY], [curX, y], [curX, y]);
        lastCubicCtrl = null;
        lastQuadCtrl = null;
      } else if (cmd === 'C') {
        const c1x = isRelative ? curX + args[i] : args[i];
        const c1y = isRelative ? curY + args[i + 1] : args[i + 1];
        const c2x = isRelative ? curX + args[i + 2] : args[i + 2];
        const c2y = isRelative ? curY + args[i + 3] : args[i + 3];
        const x = isRelative ? curX + args[i + 4] : args[i + 4];
        const y = isRelative ? curY + args[i + 5] : args[i + 5];
        i += 6;

        addSegment([c1x, c1y], [c2x, c2y], [x, y]);
        lastCubicCtrl = [c2x, c2y];
        lastQuadCtrl = null;
      } else if (cmd === 'S') {
        let c1x = curX;
        let c1y = curY;
        if (lastCubicCtrl) {
          c1x = 2 * curX - lastCubicCtrl[0];
          c1y = 2 * curY - lastCubicCtrl[1];
        }
        const c2x = isRelative ? curX + args[i] : args[i];
        const c2y = isRelative ? curY + args[i + 1] : args[i + 1];
        const x = isRelative ? curX + args[i + 2] : args[i + 2];
        const y = isRelative ? curY + args[i + 3] : args[i + 3];
        i += 4;

        addSegment([c1x, c1y], [c2x, c2y], [x, y]);
        lastCubicCtrl = [c2x, c2y];
        lastQuadCtrl = null;
      } else if (cmd === 'Q') {
        const qx = isRelative ? curX + args[i] : args[i];
        const qy = isRelative ? curY + args[i + 1] : args[i + 1];
        const x = isRelative ? curX + args[i + 2] : args[i + 2];
        const y = isRelative ? curY + args[i + 3] : args[i + 3];
        i += 4;

        // Convert quadratic to cubic bezier
        const c1x = curX + (2 / 3) * (qx - curX);
        const c1y = curY + (2 / 3) * (qy - curY);
        const c2x = x + (2 / 3) * (qx - x);
        const c2y = y + (2 / 3) * (qy - y);

        addSegment([c1x, c1y], [c2x, c2y], [x, y]);
        lastQuadCtrl = [qx, qy];
        lastCubicCtrl = null;
      } else if (cmd === 'T') {
        let qx = curX;
        let qy = curY;
        if (lastQuadCtrl) {
          qx = 2 * curX - lastQuadCtrl[0];
          qy = 2 * curY - lastQuadCtrl[1];
        }
        const x = isRelative ? curX + args[i] : args[i];
        const y = isRelative ? curY + args[i + 1] : args[i + 1];
        i += 2;

        const c1x = curX + (2 / 3) * (qx - curX);
        const c1y = curY + (2 / 3) * (qy - curY);
        const c2x = x + (2 / 3) * (qx - x);
        const c2y = y + (2 / 3) * (qy - y);

        addSegment([c1x, c1y], [c2x, c2y], [x, y]);
        lastQuadCtrl = [qx, qy];
        lastCubicCtrl = null;
      } else if (cmd === 'A') {
        const rx = args[i];
        const ry = args[i + 1];
        const angle = args[i + 2];
        const largeArc = args[i + 3];
        const sweep = args[i + 4];
        const x = isRelative ? curX + args[i + 5] : args[i + 5];
        const y = isRelative ? curY + args[i + 6] : args[i + 6];
        i += 7;

        const arcCurves = arcToBezier(curX, curY, rx, ry, angle, largeArc, sweep, x, y);
        if (arcCurves.length === 0) {
          if (Math.hypot(x - curX, y - curY) > 1e-4) {
            addSegment([curX, curY], [x, y], [x, y]);
          } else {
            curX = x;
            curY = y;
          }
        } else {
          for (const curve of arcCurves) {
            addSegment(curve.c1, curve.c2, curve.p2);
          }
        }
        lastCubicCtrl = null;
        lastQuadCtrl = null;
      } else if (cmd === 'Z') {
        if (currentSubpath && currentSubpath.vertices.length > 0) {
          if (currentSubpath.vertices.length > 1) {
            currentSubpath.closed = true;
            // Connect to start point if not already there
            const lastV = currentSubpath.vertices[currentSubpath.vertices.length - 1];
            const firstV = currentSubpath.vertices[0];
            const distSq = Math.pow(lastV.v[0] - firstV.v[0], 2) + Math.pow(lastV.v[1] - firstV.v[1], 2);
            if (distSq < 0.001) {
              firstV.i = lastV.i;
              currentSubpath.vertices.pop();
            }
          }
          subpaths.push(currentSubpath);
          currentSubpath = null;
        }
        curX = startX;
        curY = startY;
        lastCubicCtrl = null;
        lastQuadCtrl = null;
        break;
      }
    }
  }

  if (currentSubpath && currentSubpath.vertices.length > 0) {
    subpaths.push(currentSubpath);
  }

  return subpaths;
}

export interface SvgBbox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function buildLottieGradientItem(
  grad: ParsedSvgGradient,
  localBbox: SvgBbox,
  elementMatrix: AffineMatrix,
  scale: number,
  centerX: number,
  centerY: number,
  viewBoxW: number,
  viewBoxH: number,
  isStroke: boolean,
  opacity: number,
  strokeWidth: number,
  fillRule: 'nonzero' | 'evenodd'
): LottieShapeItem {
  const isBoundingBox = grad.gradientUnits === 'objectBoundingBox';
  const bw = Math.max(1e-3, localBbox.maxX - localBbox.minX);
  const bh = Math.max(1e-3, localBbox.maxY - localBbox.minY);
  const parseGradCoord = (raw: string | null, fallbackPct: number, axisDim: number, refUserDim: number): number => {
    if (!raw) return isBoundingBox ? fallbackPct : fallbackPct * refUserDim;
    const t = raw.trim();
    if (t.endsWith('%')) {
      const pct = parseFloat(t) / 100;
      if (isNaN(pct)) return isBoundingBox ? fallbackPct : fallbackPct * refUserDim;
      return isBoundingBox ? pct : pct * refUserDim;
    }
    const v = parseFloat(t);
    if (isNaN(v)) return isBoundingBox ? fallbackPct : fallbackPct * refUserDim;
    return v;
  };

  const gradMat = parseSvgTransform(grad.gradientTransformStr);
  let uStartX = 0;
  let uStartY = 0;
  let uEndX = 0;
  let uEndY = 0;

  if (grad.type === 'linear') {
    const x1 = parseGradCoord(grad.x1Raw, 0, bw, viewBoxW);
    const y1 = parseGradCoord(grad.y1Raw, 0, bh, viewBoxH);
    const x2 = parseGradCoord(grad.x2Raw, 1, bw, viewBoxW);
    const y2 = parseGradCoord(grad.y2Raw, 0, bh, viewBoxH);
    const [gx1, gy1] = applyMatrixToPoint(x1, y1, gradMat);
    const [gx2, gy2] = applyMatrixToPoint(x2, y2, gradMat);
    if (isBoundingBox) {
      uStartX = localBbox.minX + gx1 * bw;
      uStartY = localBbox.minY + gy1 * bh;
      uEndX = localBbox.minX + gx2 * bw;
      uEndY = localBbox.minY + gy2 * bh;
    } else {
      uStartX = gx1;
      uStartY = gy1;
      uEndX = gx2;
      uEndY = gy2;
    }
  } else {
    const cx = parseGradCoord(grad.cxRaw, 0.5, bw, viewBoxW);
    const cy = parseGradCoord(grad.cyRaw, 0.5, bh, viewBoxH);
    const r = parseGradCoord(grad.rRaw, 0.5, Math.max(bw, bh), Math.max(viewBoxW, viewBoxH));
    const [gcx, gcy] = applyMatrixToPoint(cx, cy, gradMat);
    const [gex, gey] = applyMatrixToPoint(cx + r, cy, gradMat);
    if (isBoundingBox) {
      uStartX = localBbox.minX + gcx * bw;
      uStartY = localBbox.minY + gcy * bh;
      uEndX = localBbox.minX + gex * bw;
      uEndY = localBbox.minY + gey * bh;
    } else {
      uStartX = gcx;
      uStartY = gcy;
      uEndX = gex;
      uEndY = gey;
    }
  }

  const [tx1, ty1] = applyMatrixToPoint(uStartX, uStartY, elementMatrix);
  const [tx2, ty2] = applyMatrixToPoint(uEndX, uEndY, elementMatrix);
  const sx = Number(((tx1 - centerX) * scale).toFixed(2));
  const sy = Number(((ty1 - centerY) * scale).toFixed(2));
  let ex = Number(((tx2 - centerX) * scale).toFixed(2));
  let ey = Number(((ty2 - centerY) * scale).toFixed(2));
  if (Math.hypot(ex - sx, ey - sy) < 0.1) {
    ex = Number((sx + 1).toFixed(2));
  }

  const stops = grad.stops.length >= 2
    ? grad.stops
    : [
        { offset: 0, hex: grad.stops[0]?.hex || '#24A1DE', opacity: grad.stops[0]?.opacity ?? 1 },
        { offset: 1, hex: grad.stops[0]?.hex || '#24A1DE', opacity: grad.stops[0]?.opacity ?? 1 },
      ];

  const colorVals: number[] = [];
  const alphaVals: number[] = [];
  let hasAlphaStops = false;

  for (const st of stops) {
    const off = Number(Math.max(0, Math.min(1, st.offset)).toFixed(4));
    const [r, g, b] = hexToRgb(st.hex);
    colorVals.push(
      off,
      Number(r.toFixed(4)),
      Number(g.toFixed(4)),
      Number(b.toFixed(4))
    );
    const op = Math.max(0, Math.min(1, st.opacity));
    if (op < 0.999) hasAlphaStops = true;
    alphaVals.push(off, Number(op.toFixed(4)));
  }

  const kArray = hasAlphaStops ? [...colorVals, ...alphaVals] : colorVals;
  const baseGrad: any = {
    ty: isStroke ? 'gs' : 'gf',
    nm: isStroke ? 'Gradient Stroke' : 'Gradient Fill',
    o: { a: 0, k: opacity },
    s: { a: 0, k: [sx, sy] },
    e: { a: 0, k: [ex, ey] },
    t: grad.type === 'radial' ? 2 : 1,
    g: {
      p: stops.length,
      k: { a: 0, k: kArray },
    },
  };

  if (grad.type === 'radial') {
    baseGrad.h = { a: 0, k: 0 };
    baseGrad.a = { a: 0, k: 0 };
  }

  if (isStroke) {
    baseGrad.w = { a: 0, k: strokeWidth };
    baseGrad.lc = 2;
    baseGrad.lj = 2;
  } else {
    baseGrad.r = fillRule === 'evenodd' ? 2 : 1;
  }

  return baseGrad;
}

/**
 * Creates Lottie shape item array from parsed subpaths with exact fill, stroke & gradient colors
 */
export function subpathsToLottieShapes(
  subpaths: BezierSubpath[],
  fillHex: string | null,
  strokeHex: string | null,
  strokeWidth: number = 0,
  fillOpacity: number = 100,
  strokeOpacity: number = 100,
  fillRule: 'nonzero' | 'evenodd' = 'nonzero',
  fillGradientItem?: LottieShapeItem | null,
  strokeGradientItem?: LottieShapeItem | null
): LottieShapeItem[] {
  const shapeItems: LottieShapeItem[] = [];

  for (let s = 0; s < subpaths.length; s++) {
    const sp = subpaths[s];
    if (sp.vertices.length < 2) continue;

    shapeItems.push({
      ty: 'sh',
      nm: `Path ${s + 1}`,
      ks: {
        a: 0,
        k: {
          i: sp.vertices.map((v) => [Number(v.i[0].toFixed(1)), Number(v.i[1].toFixed(1))]),
          o: sp.vertices.map((v) => [Number(v.o[0].toFixed(1)), Number(v.o[1].toFixed(1))]),
          v: sp.vertices.map((v) => [Number(v.v[0].toFixed(1)), Number(v.v[1].toFixed(1))]),
          c: sp.closed,
        },
      },
    });
  }

  if (fillGradientItem) {
    shapeItems.push(fillGradientItem);
  } else if (fillHex && fillHex !== 'none') {
    const [fr, fg, fb] = hexToRgb(fillHex);
    shapeItems.push({
      ty: 'fl',
      nm: 'Fill',
      c: { a: 0, k: [fr, fg, fb, 1] },
      o: { a: 0, k: fillOpacity },
      r: fillRule === 'evenodd' ? 2 : 1,
    });
  }

  if (strokeGradientItem && strokeWidth > 0) {
    shapeItems.push(strokeGradientItem);
  } else if (strokeHex && strokeHex !== 'none' && strokeWidth > 0) {
    const [sr, sg, sb] = hexToRgb(strokeHex);
    shapeItems.push({
      ty: 'st',
      nm: 'Stroke',
      c: { a: 0, k: [sr, sg, sb, 1] },
      o: { a: 0, k: strokeOpacity },
      w: { a: 0, k: strokeWidth },
      lc: 2, // round cap
      lj: 2, // round join
    });
  }

  shapeItems.push({
    ty: 'tr',
    nm: 'Transform',
    p: { a: 0, k: [0, 0] },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 0 },
    o: { a: 0, k: 100 },
  });

  return shapeItems;
}

function expandSvgUseTags(doc: Document, svgEl: SVGElement) {
  for (let pass = 0; pass < 4; pass++) {
    const useElements = Array.from(svgEl.querySelectorAll('use'));
    if (useElements.length === 0) break;
    let replacedAny = false;

    for (const useEl of useElements) {
      if (isInsideNonRenderedContainer(useEl)) continue;
      const href = useEl.getAttribute('href') || useEl.getAttribute('xlink:href');
      if (!href) continue;
      const targetId = href.replace(/^#/, '');
      if (!targetId) continue;
      const targetEl: Element | null =
        doc.getElementById(targetId) ||
        svgEl.querySelector(`[id="${targetId.replace(/"/g, '\\"')}"]`);
      if (!targetEl || targetEl === (useEl as Element) || targetEl.contains(useEl)) continue;

      const clone = targetEl.cloneNode(true) as SVGElement;

      // In SVG, <use> pointing to a <symbol> renders the symbol as a visible <g> group.
      // If kept as <symbol>, isInsideNonRenderedContainer would skip its children!
      let replacementEl: SVGElement;
      let symbolViewBoxScale = '';
      if (clone.tagName.toLowerCase() === 'symbol') {
        replacementEl = doc.createElementNS('http://www.w3.org/2000/svg', 'g');
        const symVb = clone.getAttribute('viewBox');
        const useW = parseFloat(useEl.getAttribute('width') || '');
        const useH = parseFloat(useEl.getAttribute('height') || '');
        if (symVb && !isNaN(useW) && useW > 0 && !isNaN(useH) && useH > 0) {
          const vbParts = symVb.trim().split(/[\s,]+/).map(Number);
          if (vbParts.length === 4 && vbParts[2] > 0 && vbParts[3] > 0) {
            const sx = useW / vbParts[2];
            const sy = useH / vbParts[3];
            symbolViewBoxScale = `scale(${sx}, ${sy}) translate(${-vbParts[0]}, ${-vbParts[1]})`;
          }
        }
        const clonedOrigId = clone.getAttribute('id');
        Array.from(clone.attributes).forEach((attr) => {
          if (attr.name !== 'viewBox' && attr.name !== 'id') {
            replacementEl.setAttribute(attr.name, attr.value);
          }
        });
        if (clonedOrigId) {
          replacementEl.setAttribute('data-orig-id', clonedOrigId);
        }
        while (clone.firstChild) {
          replacementEl.appendChild(clone.firstChild);
        }
      } else {
        replacementEl = clone;
        const origId = replacementEl.getAttribute('id');
        if (origId) replacementEl.setAttribute('data-orig-id', origId);
        replacementEl.removeAttribute('id');
      }

      const x = parseFloat(useEl.getAttribute('x') || '0');
      const y = parseFloat(useEl.getAttribute('y') || '0');
      let transform = useEl.getAttribute('transform') || '';
      if (x !== 0 || y !== 0) {
        transform = `translate(${x}, ${y}) ${transform}`;
      }
      if (symbolViewBoxScale) {
        transform = `${transform} ${symbolViewBoxScale}`;
      }
      if (transform.trim()) {
        const existingT = replacementEl.getAttribute('transform') || '';
        replacementEl.setAttribute('transform', `${transform} ${existingT}`);
      }

      if (useEl.getAttribute('fill')) replacementEl.setAttribute('fill', useEl.getAttribute('fill')!);
      if (useEl.getAttribute('stroke')) replacementEl.setAttribute('stroke', useEl.getAttribute('stroke')!);
      if (useEl.getAttribute('opacity')) replacementEl.setAttribute('opacity', useEl.getAttribute('opacity')!);
      if (useEl.getAttribute('fill-opacity')) replacementEl.setAttribute('fill-opacity', useEl.getAttribute('fill-opacity')!);
      if (useEl.getAttribute('stroke-opacity')) replacementEl.setAttribute('stroke-opacity', useEl.getAttribute('stroke-opacity')!);
      if (useEl.getAttribute('stroke-width')) replacementEl.setAttribute('stroke-width', useEl.getAttribute('stroke-width')!);
      if (useEl.getAttribute('class')) {
        const existingCls = replacementEl.getAttribute('class') || '';
        replacementEl.setAttribute('class', `${existingCls} ${useEl.getAttribute('class')!}`.trim());
      }
      if (useEl.getAttribute('style')) {
        const existingStyle = replacementEl.getAttribute('style') || '';
        replacementEl.setAttribute('style', `${existingStyle};${useEl.getAttribute('style')!}`.replace(/^;/, ''));
      }

      useEl.replaceWith(replacementEl);
      replacedAny = true;
    }

    if (!replacedAny) break;
  }
}

function isInsideNonRenderedContainer(el: Element): boolean {
  let cur: Element | null = el.parentElement;
  while (cur && cur.tagName.toLowerCase() !== 'svg') {
    const tag = cur.tagName.toLowerCase();
    if (
      tag === 'defs' ||
      tag === 'clippath' ||
      tag === 'mask' ||
      tag === 'symbol' ||
      tag === 'pattern' ||
      tag === 'marker' ||
      tag === 'filter'
    ) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function isElementHidden(el: Element): boolean {
  let cur: Element | null = el;
  while (cur && cur.tagName.toLowerCase() !== 'document') {
    const style = (cur as HTMLElement).style;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return true;
    const styleAttr = cur.getAttribute('style') || '';
    if (/(?:^|;)\s*display\s*:\s*none\b/i.test(styleAttr) || /(?:^|;)\s*visibility\s*:\s*hidden\b/i.test(styleAttr)) {
      return true;
    }
    const dispAttr = (cur.getAttribute('display') || '').trim().toLowerCase();
    const visAttr = (cur.getAttribute('visibility') || '').trim().toLowerCase();
    if (dispAttr === 'none' || visAttr === 'hidden') return true;
    if (cur.tagName.toLowerCase() === 'svg') break;
    cur = cur.parentElement;
  }
  return false;
}

/**
 * Converts an entire SVG string into a standardized 512x512 Telegram Lottie Animation
 * with full color fidelity and original SVG styling preserved.
 */
export function convertSvgToLottie(svgString: string, name: string = 'Uploaded SVG'): LottieAnimation {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');

  if (!svgEl) {
    throw new Error('فایل SVG نامعتبر است یا ساختار تگ <svg> یافت نشد.');
  }

  // Expand <use> elements so instanced symbols and templates are inlined
  expandSvgUseTags(doc, svgEl);

  // Parse CSS rules inside <style> tags
  const cssRules = extractSvgStyleRules(doc);

  // Parse viewBox or width/height
  let vbWidth = 512;
  let vbHeight = 512;
  let minX = 0;
  let minY = 0;

  const viewBox = svgEl.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      minX = parts[0];
      minY = parts[1];
      vbWidth = parts[2];
      vbHeight = parts[3];
    }
  } else {
    const w = parseFloat(svgEl.getAttribute('width') || '512');
    const h = parseFloat(svgEl.getAttribute('height') || '512');
    if (!isNaN(w) && w > 0) vbWidth = w;
    if (!isNaN(h) && h > 0) vbHeight = h;
  }

  // Telegram 512x512 centered coordinates
  const maxDim = Math.max(vbWidth, vbHeight);
  const scale = 420 / (maxDim || 512);
  const centerX = minX + vbWidth / 2;
  const centerY = minY + vbHeight / 2;

  const layers: LottieLayer[] = [];
  let layerIndex = 1;

  // Process all visual elements in SVG in DOM document order
  const elements = svgEl.querySelectorAll('path, rect, circle, ellipse, polygon, polyline, line, text');

  if (elements.length === 0) {
    return {
      v: '5.7.4',
      fr: 60,
      ip: 0,
      op: 60,
      w: 512,
      h: 512,
      nm: name,
      ddd: 0,
      assets: [],
      layers: [],
    };
  }

  elements.forEach((el, elIdx) => {
    // Skip template definitions and hidden elements
    if (isInsideNonRenderedContainer(el) || isElementHidden(el)) {
      return;
    }

    const elem = el as SVGElement;
    const tagName = el.tagName.toLowerCase();

    // Compute accumulated matrix transformation from parents (<g transform="...">) down to this element
    const matrix = getElementAccumulatedMatrix(el, svgEl);
    const matrixScale = Math.sqrt(Math.max(1e-6, Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]))) || 1;

    // Accurately resolve visual style (fill, stroke, opacity, gradients) with full CSS cascade
    const resolvedStyle = resolveElementSvgStyle(el, doc, cssRules, scale * matrixScale);
    const {
      fillHex,
      strokeHex,
      strokeWidth,
      fillOpacity,
      strokeOpacity,
      fillGradient,
      strokeGradient,
    } = resolvedStyle;

    const buildGradientsForBbox = (
      localBbox: SvgBbox,
      fillRule: 'nonzero' | 'evenodd' = 'nonzero'
    ) => {
      const fillGradientItem = fillGradient
        ? buildLottieGradientItem(
            fillGradient,
            localBbox,
            matrix,
            scale,
            centerX,
            centerY,
            vbWidth,
            vbHeight,
            false,
            fillOpacity,
            strokeWidth,
            fillRule
          )
        : null;
      const strokeGradientItem = strokeGradient && strokeWidth > 0
        ? buildLottieGradientItem(
            strokeGradient,
            localBbox,
            matrix,
            scale,
            centerX,
            centerY,
            vbWidth,
            vbHeight,
            true,
            strokeOpacity,
            strokeWidth,
            fillRule
          )
        : null;
      return { fillGradientItem, strokeGradientItem };
    };

    // 1. Text elements in SVG
    if (tagName === 'text' || tagName === 'tspan') {
      const textContent = el.textContent?.trim() || 'Text';
      const fontSize =
        parseFloat(el.getAttribute('font-size') || (elem.style ? elem.style.fontSize : null) || '36') * scale;
      const fontFamily = el.getAttribute('font-family') || (elem.style ? elem.style.fontFamily : null) || 'Arial';
      const rawX = parseFloat(el.getAttribute('x') || '0');
      const rawY = parseFloat(el.getAttribute('y') || '0');
      const [tx, ty] = applyMatrixToPoint(rawX, rawY, matrix);
      const x = (tx - centerX) * scale;
      const y = (ty - centerY) * scale;
      const [fr, fg, fb] = hexToRgb(fillHex || '#000000');

      const textLayer: LottieLayer = {
        ind: layerIndex++,
        ty: 5,
        nm: `متن: ${textContent.slice(0, 15)}`,
        ip: 0,
        op: 60,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256 + x, 256 + y, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: fillOpacity },
        },
        t: {
          d: {
            k: [
              {
                s: {
                  s: Math.max(16, Math.min(120, Math.round(fontSize || 36))),
                  f: fontFamily,
                  t: textContent,
                  ca: 0,
                  j: 2,
                  tr: 0,
                  lh: Math.round((fontSize || 36) * 1.2),
                  ls: 0,
                  fc: [fr, fg, fb],
                  sc: strokeHex ? hexToRgb(strokeHex) : [0, 0, 0],
                  sw: strokeWidth || 0,
                  of: true,
                },
                t: 0,
              },
            ],
          },
          p: {},
          m: { g: 1, a: { a: 0, k: [0, 0] } },
          a: [],
        },
      };

      layers.unshift(textLayer);
      return;
    }

    // 2. Paths (<path d="...">)
    if (tagName === 'path') {
      const d = el.getAttribute('d');
      if (!d) return;

      const subpaths = parseSvgPathToLottieSubpaths(d, scale, centerX, centerY, matrix);
      if (subpaths.length === 0) return;

      const rawFillRule = el.getAttribute('fill-rule') || (el as HTMLElement).style?.fillRule;
      const fillRule = rawFillRule?.toLowerCase() === 'evenodd' ? 'evenodd' : 'nonzero';

      let gradItems: { fillGradientItem: LottieShapeItem | null; strokeGradientItem: LottieShapeItem | null } = {
        fillGradientItem: null,
        strokeGradientItem: null,
      };
      if (fillGradient || (strokeGradient && strokeWidth > 0)) {
        const localSubpaths = parseSvgPathToLottieSubpaths(d, 1, 0, 0);
        const localBbox: SvgBbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
        for (const sp of localSubpaths) {
          for (const pt of sp.vertices) {
            localBbox.minX = Math.min(localBbox.minX, pt.v[0]);
            localBbox.maxX = Math.max(localBbox.maxX, pt.v[0]);
            localBbox.minY = Math.min(localBbox.minY, pt.v[1]);
            localBbox.maxY = Math.max(localBbox.maxY, pt.v[1]);
          }
        }
        if (isFinite(localBbox.minX)) {
          gradItems = buildGradientsForBbox(localBbox, fillRule);
        }
      }

      const shapes = subpathsToLottieShapes(
        subpaths,
        fillHex,
        strokeHex,
        strokeWidth,
        fillOpacity,
        strokeOpacity,
        fillRule,
        gradItems.fillGradientItem,
        gradItems.strokeGradientItem
      );

      layers.unshift({
        ind: layerIndex++,
        ty: 4,
        nm: el.getAttribute('id') ? `مسیر: ${el.getAttribute('id')}` : `مسیر وکتور ${elIdx + 1}`,
        ip: 0,
        op: 60,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 256, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: `Path Group ${elIdx + 1}`,
            it: shapes,
          },
        ],
      });
      return;
    }

    // 3. Polygons & Polylines (<polygon points="...">)
    if (tagName === 'polygon' || tagName === 'polyline') {
      const pointsAttr = el.getAttribute('points');
      if (!pointsAttr) return;

      const nums = pointsAttr
        .trim()
        .split(/[\s,]+/)
        .map(Number)
        .filter((n) => !isNaN(n));
      const vertices: BezierVertex[] = [];
      const localBbox: SvgBbox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
      for (let p = 0; p < nums.length; p += 2) {
        if (p + 1 < nums.length) {
          const rawPx = nums[p];
          const rawPy = nums[p + 1];
          localBbox.minX = Math.min(localBbox.minX, rawPx);
          localBbox.maxX = Math.max(localBbox.maxX, rawPx);
          localBbox.minY = Math.min(localBbox.minY, rawPy);
          localBbox.maxY = Math.max(localBbox.maxY, rawPy);
          const [tpx, tpy] = applyMatrixToPoint(rawPx, rawPy, matrix);
          const vx = (tpx - centerX) * scale;
          const vy = (tpy - centerY) * scale;
          vertices.push({
            v: [vx, vy],
            i: [0, 0],
            o: [0, 0],
          });
        }
      }

      if (vertices.length < 2) return;

      const subpaths: BezierSubpath[] = [
        {
          vertices,
          closed: tagName === 'polygon',
        },
      ];

      const rawFillRule = el.getAttribute('fill-rule') || (el as HTMLElement).style?.fillRule;
      const fillRule = rawFillRule?.toLowerCase() === 'evenodd' ? 'evenodd' : 'nonzero';
      const gradItems = isFinite(localBbox.minX)
        ? buildGradientsForBbox(localBbox, fillRule)
        : { fillGradientItem: null, strokeGradientItem: null };

      const shapes = subpathsToLottieShapes(
        subpaths,
        fillHex,
        strokeHex,
        strokeWidth,
        fillOpacity,
        strokeOpacity,
        fillRule,
        gradItems.fillGradientItem,
        gradItems.strokeGradientItem
      );

      layers.unshift({
        ind: layerIndex++,
        ty: 4,
        nm: el.getAttribute('id') ? `چندضلعی: ${el.getAttribute('id')}` : `چندضلعی ${elIdx + 1}`,
        ip: 0,
        op: 60,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 256, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: `Poly Group ${elIdx + 1}`,
            it: shapes,
          },
        ],
      });
      return;
    }

    // 4. Line (<line x1="" y1="" x2="" y2="">)
    if (tagName === 'line') {
      const rx1 = parseFloat(el.getAttribute('x1') || '0');
      const ry1 = parseFloat(el.getAttribute('y1') || '0');
      const rx2 = parseFloat(el.getAttribute('x2') || '0');
      const ry2 = parseFloat(el.getAttribute('y2') || '0');

      const [tx1, ty1] = applyMatrixToPoint(rx1, ry1, matrix);
      const [tx2, ty2] = applyMatrixToPoint(rx2, ry2, matrix);

      const x1 = (tx1 - centerX) * scale;
      const y1 = (ty1 - centerY) * scale;
      const x2 = (tx2 - centerX) * scale;
      const y2 = (ty2 - centerY) * scale;

      const subpaths: BezierSubpath[] = [
        {
          vertices: [
            { v: [x1, y1], i: [0, 0], o: [0, 0] },
            { v: [x2, y2], i: [0, 0], o: [0, 0] },
          ],
          closed: false,
        },
      ];

      const localBbox: SvgBbox = {
        minX: Math.min(rx1, rx2),
        minY: Math.min(ry1, ry2),
        maxX: Math.max(rx1, rx2),
        maxY: Math.max(ry1, ry2),
      };
      const effStrokeW = strokeWidth || 3;
      const strokeGradientItem = strokeGradient
        ? buildLottieGradientItem(
            strokeGradient,
            localBbox,
            matrix,
            scale,
            centerX,
            centerY,
            vbWidth,
            vbHeight,
            true,
            strokeOpacity,
            effStrokeW,
            'nonzero'
          )
        : null;

      const shapes = subpathsToLottieShapes(
        subpaths,
        null,
        strokeHex || '#000000',
        effStrokeW,
        fillOpacity,
        strokeOpacity,
        'nonzero',
        null,
        strokeGradientItem
      );

      layers.unshift({
        ind: layerIndex++,
        ty: 4,
        nm: el.getAttribute('id') ? `خط: ${el.getAttribute('id')}` : `خط ${elIdx + 1}`,
        ip: 0,
        op: 60,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 256, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: `Line Group ${elIdx + 1}`,
            it: shapes,
          },
        ],
      });
      return;
    }

    // 5. Circle or Ellipse (<circle>, <ellipse>)
    if (tagName === 'circle' || tagName === 'ellipse') {
      const rawCx = parseFloat(el.getAttribute('cx') || '0');
      const rawCy = parseFloat(el.getAttribute('cy') || '0');
      const r = parseFloat(el.getAttribute('r') || '50');
      const rx = parseFloat(el.getAttribute('rx') || '0') || r;
      const ry = parseFloat(el.getAttribute('ry') || '0') || r;

      // Approximate ellipse as a 4-point cubic bezier path to respect full matrix transforms (rotation/skew)
      const K = 0.5522847498; // bezier circle constant
      const pts = [
        { p: [rawCx + rx, rawCy], i: [0, -ry * K], o: [0, ry * K] },
        { p: [rawCx, rawCy + ry], i: [rx * K, 0], o: [-rx * K, 0] },
        { p: [rawCx - rx, rawCy], i: [0, ry * K], o: [0, -ry * K] },
        { p: [rawCx, rawCy - ry], i: [-rx * K, 0], o: [rx * K, 0] },
      ];

      const vertices: BezierVertex[] = pts.map(pt => {
        const [tpX, tpY] = applyMatrixToPoint(pt.p[0], pt.p[1], matrix);
        // Transform tangent vectors
        const inAbsX = pt.p[0] + pt.i[0];
        const inAbsY = pt.p[1] + pt.i[1];
        const [tinX, tinY] = applyMatrixToPoint(inAbsX, inAbsY, matrix);

        const outAbsX = pt.p[0] + pt.o[0];
        const outAbsY = pt.p[1] + pt.o[1];
        const [toutX, toutY] = applyMatrixToPoint(outAbsX, outAbsY, matrix);

        const vx = (tpX - centerX) * scale;
        const vy = (tpY - centerY) * scale;
        const ix = (tinX - tpX) * scale;
        const iy = (tinY - tpY) * scale;
        const ox = (toutX - tpX) * scale;
        const oy = (toutY - tpY) * scale;

        return {
          v: [Math.round(vx * 10) / 10, Math.round(vy * 10) / 10],
          i: [Math.round(ix * 10) / 10, Math.round(iy * 10) / 10],
          o: [Math.round(ox * 10) / 10, Math.round(oy * 10) / 10],
        };
      });

      const localBbox: SvgBbox = {
        minX: rawCx - rx,
        minY: rawCy - ry,
        maxX: rawCx + rx,
        maxY: rawCy + ry,
      };
      const gradItems = buildGradientsForBbox(localBbox, 'nonzero');

      const subpaths: BezierSubpath[] = [{ vertices, closed: true }];
      const shapes = subpathsToLottieShapes(
        subpaths,
        fillHex,
        strokeHex,
        strokeWidth,
        fillOpacity,
        strokeOpacity,
        'nonzero',
        gradItems.fillGradientItem,
        gradItems.strokeGradientItem
      );

      layers.unshift({
        ind: layerIndex++,
        ty: 4,
        nm: el.getAttribute('id') ? `دایره: ${el.getAttribute('id')}` : `دایره ${elIdx + 1}`,
        ip: 0,
        op: 60,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 256, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Group',
            it: shapes,
          },
        ],
      });
      return;
    }

    // 6. Rect in SVG (<rect>)
    if (tagName === 'rect') {
      const rx = parseFloat(el.getAttribute('x') || '0');
      const ry = parseFloat(el.getAttribute('y') || '0');
      const rw = parseFloat(el.getAttribute('width') || '100');
      const rh = parseFloat(el.getAttribute('height') || '100');
      const cornerR = parseFloat(el.getAttribute('rx') || el.getAttribute('ry') || '0');

      // Convert rect to bezier path to support rotation, matrix, skewing
      let vertices: BezierVertex[] = [];
      if (cornerR <= 0) {
        const rawPts = [
          [rx, ry],
          [rx + rw, ry],
          [rx + rw, ry + rh],
          [rx, ry + rh],
        ];
        vertices = rawPts.map(([px, py]) => {
          const [tpx, tpy] = applyMatrixToPoint(px, py, matrix);
          return {
            v: [Math.round((tpx - centerX) * scale * 10) / 10, Math.round((tpy - centerY) * scale * 10) / 10],
            i: [0, 0],
            o: [0, 0],
          };
        });
      } else {
        const cr = Math.min(cornerR, rw / 2, rh / 2);
        const k = 0.5522847498 * cr;
        // 8 points for rounded rect
        const rawPts = [
          { p: [rx + cr, ry], i: [-k, 0], o: [0, 0] },
          { p: [rx + rw - cr, ry], i: [0, 0], o: [k, 0] },
          { p: [rx + rw, ry + cr], i: [0, -k], o: [0, 0] },
          { p: [rx + rw, ry + rh - cr], i: [0, 0], o: [0, k] },
          { p: [rx + rw - cr, ry + rh], i: [k, 0], o: [0, 0] },
          { p: [rx + cr, ry + rh], i: [0, 0], o: [-k, 0] },
          { p: [rx, ry + rh - cr], i: [0, k], o: [0, 0] },
          { p: [rx, ry + cr], i: [0, 0], o: [0, -k] },
        ];
        vertices = rawPts.map(pt => {
          const [tpX, tpY] = applyMatrixToPoint(pt.p[0], pt.p[1], matrix);
          const inAbsX = pt.p[0] + pt.i[0];
          const inAbsY = pt.p[1] + pt.i[1];
          const [tinX, tinY] = applyMatrixToPoint(inAbsX, inAbsY, matrix);

          const outAbsX = pt.p[0] + pt.o[0];
          const outAbsY = pt.p[1] + pt.o[1];
          const [toutX, toutY] = applyMatrixToPoint(outAbsX, outAbsY, matrix);

          const vx = (tpX - centerX) * scale;
          const vy = (tpY - centerY) * scale;
          const ix = (tinX - tpX) * scale;
          const iy = (tinY - tpY) * scale;
          const ox = (toutX - tpX) * scale;
          const oy = (toutY - tpY) * scale;

          return {
            v: [Math.round(vx * 10) / 10, Math.round(vy * 10) / 10],
            i: [Math.round(ix * 10) / 10, Math.round(iy * 10) / 10],
            o: [Math.round(ox * 10) / 10, Math.round(oy * 10) / 10],
          };
        });
      }

      const localBbox: SvgBbox = {
        minX: rx,
        minY: ry,
        maxX: rx + rw,
        maxY: ry + rh,
      };
      const gradItems = buildGradientsForBbox(localBbox, 'nonzero');

      const subpaths: BezierSubpath[] = [{ vertices, closed: true }];
      const shapes = subpathsToLottieShapes(
        subpaths,
        fillHex,
        strokeHex,
        strokeWidth,
        fillOpacity,
        strokeOpacity,
        'nonzero',
        gradItems.fillGradientItem,
        gradItems.strokeGradientItem
      );

      layers.unshift({
        ind: layerIndex++,
        ty: 4,
        nm: el.getAttribute('id') ? `مستطیل: ${el.getAttribute('id')}` : `مستطیل ${elIdx + 1}`,
        ip: 0,
        op: 60,
        st: 0,
        ks: {
          a: { a: 0, k: [0, 0, 0] },
          p: { a: 0, k: [256, 256, 0] },
          s: { a: 0, k: [100, 100, 100] },
          r: { a: 0, k: 0 },
          o: { a: 0, k: 100 },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Group',
            it: shapes,
          },
        ],
      });
      return;
    }
  });

  const result: LottieAnimation = {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: 60,
    w: 512,
    h: 512,
    nm: name,
    ddd: 0,
    assets: [],
    layers,
  };

  return ensureLottieUnder50KB(result, 48.5);
}

/**
 * Converts an entire SVG string into a unified list of Lottie Shape items (for a single Shape Layer ty: 4)
 * preserving top-to-bottom Lottie painter's order (shapes[0] on top = last SVG DOM element, shapes[N-1] at bottom = first SVG DOM element),
 * matching lottie-web's SVGShapeElement / CVShapeElement and Telegram's rlottie reverse iteration (for i = len-1 down to 0).
 */
export function convertSvgToUnifiedLottieShapes(svgString: string): LottieShapeItem[] {
  const parsed = convertSvgToLottie(svgString);
  if (!parsed.layers || parsed.layers.length === 0) return [];
  const allShapes: LottieShapeItem[] = [];
  for (const l of parsed.layers) {
    if (l.shapes && l.shapes.length > 0) {
      allShapes.push(...l.shapes);
    }
  }
  return allShapes;
}

/**
 * Creates a Lottie Image Layer (`ty: 2`) from a base64/data URL image
 */
export function createImageLayer(
  assetId: string,
  dataUrl: string,
  width: number = 512,
  height: number = 512,
  name: string = 'Uploaded Image',
  index: number = 1
): { layer: LottieLayer; asset: any } {
  const asset = {
    id: assetId,
    w: width,
    h: height,
    u: '',
    p: dataUrl,
    e: 1,
  };

  const scalePercent = Math.min(420 / (width || 512), 420 / (height || 512)) * 100;

  const layer: LottieLayer = {
    ddd: 0,
    ind: index,
    ty: 2, // Image layer
    nm: name,
    refId: assetId,
    ip: 0,
    op: 60,
    st: 0,
    ks: {
      a: { a: 0, k: [width / 2, height / 2, 0] },
      p: { a: 0, k: [256, 256, 0] },
      s: { a: 0, k: [Number(scalePercent.toFixed(1)), Number(scalePercent.toFixed(1)), 100] },
      r: { a: 0, k: 0 },
      o: { a: 0, k: 100 },
    },
  };

  return { layer, asset };
}
