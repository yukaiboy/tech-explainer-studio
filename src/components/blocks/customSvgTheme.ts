import type React from 'react';
import { ThemeTokens } from '../../theme/tokens';

interface ParsedColor {
  r: number;
  g: number;
  b: number;
  a: number;
  lum: number;
  chroma: number;
}

interface PaintedBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: ParsedColor;
}

const NAMED_COLORS: Record<string, [number, number, number, number]> = {
  black: [0, 0, 0, 1],
  white: [255, 255, 255, 1],
  slate: [100, 116, 139, 1],
  slategray: [112, 128, 144, 1],
  slategrey: [112, 128, 144, 1],
  gray: [128, 128, 128, 1],
  grey: [128, 128, 128, 1],
  silver: [192, 192, 192, 1],
  lightgray: [211, 211, 211, 1],
  lightgrey: [211, 211, 211, 1],
  whitesmoke: [245, 245, 245, 1],
  dimgray: [105, 105, 105, 1],
  dimgrey: [105, 105, 105, 1],
  navy: [0, 0, 128, 1],
  midnightblue: [25, 25, 112, 1],
};

function relativeLuminance(r: number, g: number, b: number): number {
  const toLin = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function makeParsedColor(r: number, g: number, b: number, a: number): ParsedColor {
  const cr = Math.max(0, Math.min(255, r));
  const cg = Math.max(0, Math.min(255, g));
  const cb = Math.max(0, Math.min(255, b));
  const ca = Math.max(0, Math.min(1, a));
  const max = Math.max(cr, cg, cb);
  const min = Math.min(cr, cg, cb);
  return {
    r: cr,
    g: cg,
    b: cb,
    a: ca,
    lum: relativeLuminance(cr, cg, cb),
    chroma: (max - min) / 255,
  };
}

function compositeOver(fg: ParsedColor, bg: ParsedColor): ParsedColor {
  const a = fg.a;
  if (a >= 0.999) return fg;
  return makeParsedColor(
    fg.r * a + bg.r * (1 - a),
    fg.g * a + bg.g * (1 - a),
    fg.b * a + bg.b * (1 - a),
    1
  );
}

function contrastRatio(c1: ParsedColor, c2: ParsedColor): number {
  const l1 = Math.max(c1.lum, c2.lum);
  const l2 = Math.min(c1.lum, c2.lum);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** 解析 #hex / rgb() / rgba() / 常見具名色碼，並計算相對亮度與彩度 */
export function parseSvgColor(raw: string): ParsedColor | null {
  const s = raw.trim().toLowerCase();
  if (
    !s ||
    s === 'none' ||
    s === 'transparent' ||
    s === 'currentcolor' ||
    s === 'inherit' ||
    s.startsWith('var(') ||
    s.startsWith('url(')
  ) {
    return null;
  }

  let r = 0;
  let g = 0;
  let b = 0;
  let a = 1;

  if (s in NAMED_COLORS) {
    [r, g, b, a] = NAMED_COLORS[s];
  } else if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
      a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
    } else if (hex.length === 6 || hex.length === 8) {
      r = parseInt(hex.slice(0, 2), 16);
      g = parseInt(hex.slice(2, 4), 16);
      b = parseInt(hex.slice(4, 6), 16);
      a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    } else {
      return null;
    }
  } else {
    const m = s.match(
      /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/
    );
    if (!m) return null;
    r = Number(m[1]);
    g = Number(m[2]);
    b = Number(m[3]);
    if (m[4] !== undefined) {
      a = m[4].endsWith('%') ? Number(m[4].slice(0, -1)) / 100 : Number(m[4]);
    }
  }

  if ([r, g, b, a].some((n) => Number.isNaN(n))) return null;
  return makeParsedColor(r, g, b, a);
}

function buildThemeVarMap(theme: ThemeTokens): Record<string, string> {
  return {
    '--bg-base': theme.bgBase,
    '--bg-card': theme.bgCard,
    '--bg-card-elevated': theme.bgCardElevated,
    '--surface-muted': theme.surfaceMuted,
    '--border-subtle': theme.borderSubtle,
    '--text-primary': theme.textPrimary,
    '--text-secondary': theme.textSecondary,
    '--text-muted': theme.textMuted,
    '--text-on-accent': theme.textOnAccent,
    '--accent': theme.accent,
    '--accent-bright': theme.accentBright,
    '--accent-soft': theme.accentSoft,
    '--accent-border': theme.accentBorder,
    '--success': theme.success,
    '--success-soft': theme.successSoft,
    '--danger': theme.danger,
    '--danger-soft': theme.dangerSoft,
  };
}

function resolveCssColor(raw: string, varMap: Record<string, string>): ParsedColor | null {
  const trimmed = raw.trim();
  const varMatch = trimmed.match(/^var\(\s*(--[a-z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)$/i);
  if (varMatch) {
    const varName = varMatch[1].toLowerCase();
    const mapped = varMap[varName] ?? varMatch[2]?.trim();
    return mapped ? parseSvgColor(mapped) : null;
  }
  return parseSvgColor(trimmed);
}

function darkenForLightBg(c: ParsedColor, factor = 0.58): string {
  const r = Math.round(c.r * factor);
  const g = Math.round(c.g * factor);
  const b = Math.round(c.b * factor);
  if (c.a < 0.999) {
    return `rgba(${r}, ${g}, ${b}, ${Number(c.a.toFixed(2))})`;
  }
  const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

type ColorRole = 'text' | 'fill' | 'stroke';

function pickBestContrastText(bg: ParsedColor, theme: ThemeTokens): string {
  const onAccentParsed = parseSvgColor(theme.textOnAccent);
  if (onAccentParsed && contrastRatio(onAccentParsed, bg) >= 4.0) {
    return theme.textOnAccent;
  }
  const whiteParsed = makeParsedColor(255, 255, 255, 1);
  const darkParsed = makeParsedColor(22, 33, 46, 1);
  return contrastRatio(whiteParsed, bg) >= contrastRatio(darkParsed, bg) ? '#FFFFFF' : '#16212E';
}

/** 依主題深淺自動映射硬編碼 SVG 色彩；若實心背景上的文字對比不足也會自動校正 */
function mapColorToTheme(
  rawValue: string,
  role: ColorRole,
  theme: ThemeTokens,
  varMap: Record<string, string>,
  backdropColor: ParsedColor,
  insideSolidNonDefaultBox: boolean,
  isSmallIconShape = false
): string {
  const trimmed = rawValue.trim();

  // 深色主題下：將文字、描邊與小型圖示長條使用的暗色 --accent 自動提亮為 --accent-bright，保留品牌藍高對比層次
  if (!theme.isLight) {
    const isAccentToken =
      /^var\(\s*--accent\s*(?:,|\))/i.test(trimmed) ||
      trimmed.toLowerCase() === theme.accent.toLowerCase();
    if (isAccentToken) {
      const accentParsed = parseSvgColor(theme.accent);
      const brightParsed = parseSvgColor(theme.accentBright);
      const lowContrastOnBg =
        accentParsed &&
        brightParsed &&
        contrastRatio(accentParsed, backdropColor) < 3.5 &&
        contrastRatio(brightParsed, backdropColor) > contrastRatio(accentParsed, backdropColor);
      if (lowContrastOnBg && (role === 'text' || role === 'stroke' || (role === 'fill' && isSmallIconShape))) {
        return theme.accentBright;
      }
    }
  }

  // 文字對比度校正（採用 WCAG 粗體／標籤 3.0 門檻：確保淺色主題綠底白字不被誤翻，同時攔截深字配深藍或白字配亮綠）
  if (role === 'text') {
    const resolvedText = resolveCssColor(trimmed, varMap);
    if (resolvedText && insideSolidNonDefaultBox && contrastRatio(resolvedText, backdropColor) < 3.0) {
      return pickBestContrastText(backdropColor, theme);
    }
  }

  const c = parseSvgColor(trimmed);
  if (!c) {
    return rawValue;
  }

  if (theme.isLight) {
    if (role === 'text') {
      if (insideSolidNonDefaultBox && backdropColor.lum < 0.36) {
        if (c.lum < 0.28) return pickBestContrastText(backdropColor, theme);
        return rawValue;
      }
      if (c.chroma <= 0.24) {
        if (c.lum >= 0.72) return theme.textPrimary;
        if (c.lum >= 0.48) return theme.textSecondary;
        if (c.lum >= 0.30) return theme.textMuted;
      } else if (c.lum >= 0.52) {
        return darkenForLightBg(c, 0.58);
      }
      return rawValue;
    }

    if (role === 'fill') {
      if (c.chroma <= 0.25 && c.lum <= 0.26 && c.a >= 0.32) {
        if (c.lum <= 0.015) return theme.bgCard;
        if (c.lum <= 0.09) return theme.bgCardElevated;
        return theme.surfaceMuted;
      }
      return rawValue;
    }

    // stroke
    if (c.chroma <= 0.25 && c.lum <= 0.22 && c.a >= 0.35) {
      return theme.borderSubtle;
    }
    if (c.chroma <= 0.18 && c.lum >= 0.78 && c.a >= 0.35) {
      return theme.borderSubtle;
    }
    if (c.chroma > 0.22 && c.lum >= 0.68) {
      return darkenForLightBg(c, 0.74);
    }
    return rawValue;
  }

  // 深色主題：若輸入為白底／淺灰簡報 SVG，對稱自動適配為深色卡片與淺字
  if (role === 'text') {
    if (insideSolidNonDefaultBox && backdropColor.lum > 0.58) {
      if (c.lum > 0.58) return pickBestContrastText(backdropColor, theme);
      return rawValue;
    }
    if (c.chroma <= 0.25 && c.lum <= 0.24) {
      if (c.lum <= 0.09) return theme.textPrimary;
      return theme.textSecondary;
    }
    return rawValue;
  }

  if (role === 'fill') {
    if (c.chroma <= 0.20 && c.lum >= 0.74 && c.a >= 0.45) {
      if (c.lum >= 0.91) return theme.bgCard;
      return theme.bgCardElevated;
    }
    return rawValue;
  }

  // stroke on dark theme
  if (c.chroma <= 0.20 && (c.lum <= 0.07 || c.lum >= 0.78) && c.a >= 0.35) {
    return theme.borderSubtle;
  }
  return rawValue;
}

function getAttr(attrs: string, name: string): string | null {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = attrs.match(re);
  if (!m) return null;
  return (m[1] ?? m[2] ?? '').trim();
}

function numAttr(attrs: string, name: string): number | null {
  const val = getAttr(attrs, name);
  if (val === null) return null;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : null;
}

function parseStyleProp(styleStr: string, prop: string): string | null {
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = styleStr.match(re);
  return m ? m[1].trim() : null;
}

function parseTranslateTransform(attrs: string): [number, number] {
  const t = getAttr(attrs, 'transform');
  if (!t) return [0, 0];
  const m = t.match(/translate\(\s*(-?[\d.]+)(?:\s*[,\s]\s*(-?[\d.]+))?\s*\)/i);
  if (!m) return [0, 0];
  return [parseFloat(m[1]) || 0, parseFloat(m[2] ?? '0') || 0];
}

function findTopmostBoxColor(
  x: number,
  y: number,
  boxes: PaintedBox[],
  stageBg: ParsedColor
): { color: ParsedColor; hasSolidCustomBox: boolean } {
  for (let i = boxes.length - 1; i >= 0; i -= 1) {
    const b = boxes[i];
    if (x >= b.x1 - 4 && x <= b.x2 + 4 && y >= b.y1 - 8 && y <= b.y2 + 12) {
      return { color: b.color, hasSolidCustomBox: true };
    }
  }
  return { color: stageBg, hasSolidCustomBox: false };
}

/** 供 CustomSvgScene 掛載於 <svg> 根節點的主題語意 CSS 變數 */
export function buildSvgThemeCssVars(theme: ThemeTokens): React.CSSProperties {
  return buildThemeVarMap(theme) as React.CSSProperties;
}

/**
 * 依主題配色自適應調整 SVG 圖層清單（支援追蹤實體容器底色並保證膠囊／按鈕內文字對比度）
 */
export function adaptSvgLayersToTheme(layers: string[], theme: ThemeTokens): string[] {
  const varMap = buildThemeVarMap(theme);
  const stageBg =
    parseSvgColor(theme.bgBase) ??
    makeParsedColor(theme.isLight ? 255 : 12, theme.isLight ? 255 : 12, theme.isLight ? 255 : 12, 1);
  const paintedBoxes: PaintedBox[] = [];
  const offsetStack: Array<[number, number]> = [[0, 0]];
  let inheritedBackdrop: { color: ParsedColor; hasSolidCustomBox: boolean } = {
    color: stageBg,
    hasSolidCustomBox: false,
  };

  const currentOffset = (): [number, number] => {
    let dx = 0;
    let dy = 0;
    for (const [x, y] of offsetStack) {
      dx += x;
      dy += y;
    }
    return [dx, dy];
  };

  return layers.map((layer) =>
    layer.replace(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g, (full, slash, rawTag, rawAttrs, selfClose) => {
      const tag = String(rawTag).toLowerCase();
      const isClosing = slash === '/';
      const isSelfClosing = selfClose === '/';

      if (isClosing) {
        if (tag === 'g' && offsetStack.length > 1) {
          offsetStack.pop();
        } else if (tag === 'text') {
          inheritedBackdrop = { color: stageBg, hasSolidCustomBox: false };
        }
        return full;
      }

      if (tag === 'g' && !isSelfClosing) {
        offsetStack.push(parseTranslateTransform(rawAttrs));
      }

      const [ox, oy] = currentOffset();
      const isTextTag = tag === 'text' || tag === 'tspan';
      let backdrop = tag === 'tspan' ? inheritedBackdrop : { color: stageBg, hasSolidCustomBox: false };

      if (tag === 'text') {
        const tx = numAttr(rawAttrs, 'x');
        const ty = numAttr(rawAttrs, 'y');
        if (tx !== null && ty !== null) {
          backdrop = findTopmostBoxColor(tx + ox, ty + oy, paintedBoxes, stageBg);
        }
        if (!isSelfClosing) {
          inheritedBackdrop = backdrop;
        }
      }

      const styleVal = getAttr(rawAttrs, 'style') || '';
      let finalFillExpr = getAttr(rawAttrs, 'fill') ?? parseStyleProp(styleVal, 'fill');

      let isSmallIconShape = false;
      if (!isTextTag) {
        if (tag === 'line' || tag === 'polyline' || tag === 'polygon' || tag === 'path') {
          isSmallIconShape = true;
        } else if (tag === 'rect') {
          const rw = numAttr(rawAttrs, 'width') ?? 0;
          const rh = numAttr(rawAttrs, 'height') ?? 0;
          isSmallIconShape = rw > 0 && rh > 0 && (rw <= 28 || rh <= 24);
        } else if (tag === 'circle') {
          const cr = numAttr(rawAttrs, 'r') ?? 0;
          isSmallIconShape = cr > 0 && cr <= 14;
        }
      }

      let nextAttrs = rawAttrs.replace(
        /(^|\s)(fill|stroke|color)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
        (attrMatch: string, lead: string, attrName: string, dq: string | undefined, sq: string | undefined) => {
          const quote = dq !== undefined ? '"' : "'";
          const val = (dq ?? sq ?? '').trim();
          const lowerAttr = attrName.toLowerCase();
          const role: ColorRole =
            lowerAttr === 'stroke' ? 'stroke' : lowerAttr === 'color' || isTextTag ? 'text' : 'fill';
          const mapped = mapColorToTheme(
            val,
            role,
            theme,
            varMap,
            backdrop.color,
            backdrop.hasSolidCustomBox,
            isSmallIconShape
          );
          if (lowerAttr === 'fill') {
            finalFillExpr = mapped;
          }
          if (mapped === val) return attrMatch;
          return `${lead}${attrName}=${quote}${mapped}${quote}`;
        }
      );

      if (styleVal) {
        nextAttrs = nextAttrs.replace(
          /(^|\s)style\s*=\s*(?:"([^"]*)"|'([^']*)')/i,
          (_m: string, lead: string, dq: string | undefined, sq: string | undefined) => {
            const quote = dq !== undefined ? '"' : "'";
            const rawStyle = dq ?? sq ?? '';
            const updatedStyle = rawStyle.replace(
              /\b(fill|stroke|color)\s*:\s*([^;]+)/gi,
              (pMatch: string, prop: string, val: string) => {
                const lowerProp = prop.toLowerCase();
                const role: ColorRole =
                  lowerProp === 'stroke' ? 'stroke' : lowerProp === 'color' || isTextTag ? 'text' : 'fill';
                const trimmedVal = val.trim();
                const mapped = mapColorToTheme(
                  trimmedVal,
                  role,
                  theme,
                  varMap,
                  backdrop.color,
                  backdrop.hasSolidCustomBox,
                  isSmallIconShape
                );
                if (lowerProp === 'fill') {
                  finalFillExpr = mapped;
                }
                return mapped === trimmedVal ? pMatch : `${prop}: ${mapped}`;
              }
            );
            return `${lead}style=${quote}${updatedStyle}${quote}`;
          }
        );
      }

      // 依繪製順序記錄容器合成後的真實背景色（支援實心色塊、半透明疊色與 var(--...)）
      if (!isTextTag && finalFillExpr) {
        const resolved = resolveCssColor(finalFillExpr, varMap);
        if (resolved && resolved.a >= 0.08) {
          let bounds: { x1: number; y1: number; x2: number; y2: number } | null = null;
          if (tag === 'rect') {
            const rx = numAttr(rawAttrs, 'x') ?? 0;
            const ry = numAttr(rawAttrs, 'y') ?? 0;
            const rw = numAttr(rawAttrs, 'width') ?? 0;
            const rh = numAttr(rawAttrs, 'height') ?? 0;
            if (rw > 0 && rh > 0) {
              bounds = { x1: rx + ox, y1: ry + oy, x2: rx + ox + rw, y2: ry + oy + rh };
            }
          } else if (tag === 'circle') {
            const cx = numAttr(rawAttrs, 'cx') ?? 0;
            const cy = numAttr(rawAttrs, 'cy') ?? 0;
            const cr = numAttr(rawAttrs, 'r') ?? 0;
            if (cr > 0) {
              bounds = { x1: cx + ox - cr, y1: cy + oy - cr, x2: cx + ox + cr, y2: cy + oy + cr };
            }
          } else if (tag === 'ellipse') {
            const cx = numAttr(rawAttrs, 'cx') ?? 0;
            const cy = numAttr(rawAttrs, 'cy') ?? 0;
            const rx = numAttr(rawAttrs, 'rx') ?? 0;
            const ry = numAttr(rawAttrs, 'ry') ?? 0;
            if (rx > 0 && ry > 0) {
              bounds = { x1: cx + ox - rx, y1: cy + oy - ry, x2: cx + ox + rx, y2: cy + oy + ry };
            }
          }
          if (bounds) {
            const cx = (bounds.x1 + bounds.x2) / 2;
            const cy = (bounds.y1 + bounds.y2) / 2;
            const under = findTopmostBoxColor(cx, cy, paintedBoxes, stageBg).color;
            paintedBoxes.push({
              ...bounds,
              color: compositeOver(resolved, under),
            });
          }
        }
      }

      return `<${rawTag}${nextAttrs}${selfClose}>`;
    })
  );
}

/**
 * 若第 0 層同時混入「大面積外圍底框 <rect>」與「孤立的箭頭／連線（<line>/<path>/<polygon>）」，
 * 將連線元件拆離出來供後續中段圖層登場時再顯示，避免畫面一開場只出現空框與懸空箭頭。
 */
export function splitBackdropAndConnectors(layerMarkup: string): {
  backdropMarkup: string;
  connectorsMarkup: string | null;
} {
  if (!layerMarkup || /<\s*(text|tspan|defs|image)\b/i.test(layerMarkup)) {
    return { backdropMarkup: layerMarkup, connectorsMarkup: null };
  }

  let openG = '';
  let closeG = '';
  let inner = layerMarkup.trim();
  const gStart = inner.match(/^<\s*g\b[^>]*>/i);
  if (gStart && /<\/\s*g\s*>$/i.test(inner)) {
    // 僅當最外層單一 <g> 包住整個圖層且內部沒有提前閉合再重開的同級 <g> 時才拆開包裝
    const bodyCandidate = inner.slice(gStart[0].length).replace(/<\/\s*g\s*>$/i, '');
    let depth = 1;
    let closedBeforeEnd = false;
    const gTokens = bodyCandidate.matchAll(/<(\/?)g\b[^>]*?(\/?)>/gi);
    for (const m of gTokens) {
      if (m[1] === '/') {
        depth -= 1;
        if (depth <= 0) {
          closedBeforeEnd = true;
          break;
        }
      } else if (m[2] !== '/') {
        depth += 1;
      }
    }
    if (!closedBeforeEnd && depth === 1) {
      openG = gStart[0];
      closeG = '</g>';
      inner = bodyCandidate;
    }
  }

  const elemRe = /<\s*([a-zA-Z][\w:-]*)\b[^>]*?(?:\/>|>\s*<\/\s*\1\s*>)/g;
  const backdropParts: string[] = [];
  const connectorParts: string[] = [];
  let hasLargeBackdropRect = false;
  let consumedLen = 0;

  for (const m of inner.matchAll(elemRe)) {
    const tag = String(m[1]).toLowerCase();
    const fullElem = m[0];
    consumedLen += fullElem.length;

    if (tag === 'rect') {
      const rw = numAttr(fullElem, 'width') ?? 0;
      const rh = numAttr(fullElem, 'height') ?? 0;
      if (rw * rh >= 320000 || (rw >= 800 && rh >= 360)) {
        hasLargeBackdropRect = true;
        backdropParts.push(fullElem);
      } else {
        // 第 0 層內有實質內容小卡片，保留原結構不拆
        return { backdropMarkup: layerMarkup, connectorsMarkup: null };
      }
    } else if (tag === 'line' || tag === 'polyline' || tag === 'path' || tag === 'polygon') {
      connectorParts.push(fullElem);
    } else if (tag === 'circle') {
      const cr = numAttr(fullElem, 'r') ?? 0;
      if (cr > 0 && cr <= 14) {
        connectorParts.push(fullElem);
      } else {
        return { backdropMarkup: layerMarkup, connectorsMarkup: null };
      }
    } else {
      return { backdropMarkup: layerMarkup, connectorsMarkup: null };
    }
  }

  // 若殘餘非空白字串代表含有巢狀標籤或非單純基本元件，安全退回原圖層
  const leftover = inner.replace(elemRe, '').trim();
  if (leftover || !hasLargeBackdropRect || backdropParts.length === 0 || connectorParts.length === 0 || consumedLen === 0) {
    return { backdropMarkup: layerMarkup, connectorsMarkup: null };
  }

  return {
    backdropMarkup: `${openG}${backdropParts.join('')}${closeG}`,
    connectorsMarkup: `${openG}${connectorParts.join('')}${closeG}`,
  };
}

export interface CustomSvgSchedule {
  /** 每個「前景內容圖層」（不含第 0 層背景框）的登場影格 */
  enterFrames: number[];
  /** 每個前景內容圖層的下一層交棒影格 */
  nextFrames: number[];
  /** 若第 0 層拆出連線箭頭，於此影格淡入（中後段卡片就位時） */
  connectorEnterFrame: number;
  /** 進入全貌展示期影格（所有圖層皆保持全亮無焦點縮放） */
  finaleFrame: number;
}

/**
 * 計算 CustomSvgScene 前景圖層的等距均勻登場時間表（不受字幕句長不均拖累或最後擠壓爆出）：
 * - 第 0 層底框於開場 0～0.3 秒就位
 * - 前景圖層（1..M）在 [0.33s ～ min(70% 音訊長, 總長 - 34 格)] 區間等距依序登場
 */
export function computeCustomSvgLayerSchedule(
  foregroundCount: number,
  durationInFrames: number,
  audioDurationFrames: number,
  _fps = 30
): CustomSvgSchedule {
  const safeTotal = Math.max(45, durationInFrames || 120);
  const safeAudio = Math.max(30, audioDurationFrames || safeTotal);
  const finaleFrame = Math.max(24, Math.min(safeTotal - 10, Math.round(safeAudio * 0.88)));

  if (foregroundCount <= 0) {
    return {
      enterFrames: [],
      nextFrames: [],
      connectorEnterFrame: 12,
      finaleFrame,
    };
  }

  const firstEnter = Math.min(10, Math.max(4, Math.round(safeAudio * 0.03)));
  const maxEnd = Math.max(firstEnter + foregroundCount * 6, safeTotal - 32);
  const lastEnter = Math.min(Math.round(safeAudio * 0.68), maxEnd);

  const enterFrames: number[] = [];
  if (foregroundCount === 1) {
    enterFrames.push(firstEnter);
  } else {
    const span = Math.max(foregroundCount - 1, lastEnter - firstEnter);
    for (let i = 0; i < foregroundCount; i += 1) {
      enterFrames.push(Math.round(firstEnter + (i / (foregroundCount - 1)) * span));
    }
  }

  const nextFrames = enterFrames.map((_, i) =>
    i < enterFrames.length - 1 ? enterFrames[i + 1] : finaleFrame
  );

  // 拆出的連線箭頭安排在中間偏後卡片登場時（約 55%～65% 的內容圖層就位時刻）
  const connIdx = Math.min(
    enterFrames.length - 1,
    Math.max(0, Math.floor((enterFrames.length - 1) * 0.6))
  );
  const connectorEnterFrame = enterFrames[connIdx] ?? firstEnter;

  return {
    enterFrames,
    nextFrames,
    connectorEnterFrame,
    finaleFrame,
  };
}
