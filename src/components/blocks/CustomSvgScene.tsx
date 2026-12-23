import React from 'react';
import { continueRender, delayRender, interpolate, spring, staticFile } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import {
  adaptSvgLayersToTheme,
  buildSvgThemeCssVars,
  computeCustomSvgLayerSchedule,
  splitBackdropAndConnectors,
} from './customSvgTheme';

export type CustomSvgMotion = 'stagger-up' | 'zoom-in' | 'float' | 'none';

/**
 * 嚴格淨化 LLM 產出的 SVG 圖層字串：
 * 移除 <script>、<foreignObject>、<iframe>、<object>、<embed>、on* 事件屬性、
 * javascript: 偽協定，以及指向外部 http(s) 的 <image>（避免 XSS 與 Remotion 渲染卡死）。
 */
export function sanitizeSvgLayer(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let clean = raw;
  // 移除危險成對標籤與其內容
  clean = clean.replace(
    /<\s*(script|foreignObject|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ''
  );
  // 移除自閉合或殘留危險標籤
  clean = clean.replace(
    /<\s*(script|foreignObject|iframe|object|embed)\b[^>]*\/?>/gi,
    ''
  );
  // 移除內嵌所有 on* 事件處理屬性
  clean = clean.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // 移除 javascript: / vbscript: 偽協定
  clean = clean.replace(/(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript):[^"]*"|'\s*(?:javascript|vbscript):[^']*')/gi, '');
  // 移除指向外部 http(s) 的 <image> 標籤（避免離線渲染失敗）
  clean = clean.replace(/<\s*image\b[^>]*href\s*=\s*["']\s*https?:\/\/[^"']*["'][^>]*\/?>/gi, '');
  return clean.trim();
}

/**
 * 將 SVG 內的本機相對 <image href="media/..."> 路徑改寫為 Remotion staticFile(...)，
 * 避免 Vite 預覽正常、但 Remotion MP4 渲染時因靜態根路徑不同（需 /public/...）而破圖。
 */
export function resolveSvgImageHrefs(raw: string): { markup: string; imageUrls: string[] } {
  if (!raw || !/<\s*image\b/i.test(raw)) {
    return { markup: raw, imageUrls: [] };
  }
  const urlSet = new Set<string>();
  const markup = raw.replace(/<\s*image\b[^>]*>/gi, (tag) =>
    tag.replace(
      /(\b(?:xlink:)?href\s*=\s*)(["'])([^"']+)\2/gi,
      (_m, attrPrefix: string, quote: string, hrefVal: string) => {
        const trimmed = hrefVal.trim();
        if (!trimmed || /^(?:data:|blob:|https?:\/\/|#)/i.test(trimmed)) {
          return `${attrPrefix}${quote}${hrefVal}${quote}`;
        }
        const normalized = trimmed
          .replace(/^\.\//, '')
          .replace(/^\/+/, '')
          .replace(/^public\//i, '');
        const resolved = staticFile(normalized);
        urlSet.add(resolved);
        return `${attrPrefix}${quote}${resolved}${quote}`;
      }
    )
  );
  return { markup, imageUrls: Array.from(urlSet) };
}

export const CustomSvgScene: React.FC<{
  title?: string;
  subtitle?: string;
  viewBox?: string;
  svgLayers: string[];
  motion?: CustomSvgMotion;
  theme: ThemeTokens;
}> = ({
  title,
  subtitle,
  viewBox = '0 0 1600 760',
  svgLayers = [],
  motion = 'stagger-up',
  theme,
}) => {
  const {
    frame,
    fps,
    isPreview,
    durationInFrames,
    audioDurationFrames,
  } = useBeatPacing();

  const headerIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const safeViewBox = /^\s*-?\d+(?:\.\d+)?(?:\s+-?\d+(?:\.\d+)?){3}\s*$/.test(viewBox)
    ? viewBox.trim()
    : '0 0 1600 760';
  const cleanedLayers = svgLayers.slice(0, 16).map(sanitizeSvgLayer).filter(Boolean);
  const adaptedLayersRaw = adaptSvgLayersToTheme(cleanedLayers, theme);
  const resolvedImageUrls: string[] = [];
  const adaptedLayers = adaptedLayersRaw.map((layer) => {
    const res = resolveSvgImageHrefs(layer);
    for (const u of res.imageUrls) {
      if (!resolvedImageUrls.includes(u)) resolvedImageUrls.push(u);
    }
    return res.markup;
  });

  // 匯出 MP4 時，dangerouslySetInnerHTML 內的 SVG <image> 不會自動觸發 Remotion 等待圖片載入，
  // 需手動預載並搭配 delayRender/continueRender 確保截圖前圖片已完全解碼。
  const imageUrlsKey = resolvedImageUrls.join('|');
  React.useEffect(() => {
    if (isPreview || resolvedImageUrls.length === 0) return;
    const handle = delayRender(`CustomSvgScene images (${resolvedImageUrls.length})`);
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        continueRender(handle);
      }
    };
    const timer = window.setTimeout(done, 8000);
    Promise.all(
      resolvedImageUrls.map(
        (url) =>
          new Promise<void>((resolve) => {
            const img = new window.Image();
            img.onload = () => {
              if (typeof img.decode === 'function') {
                img.decode().catch(() => undefined).finally(() => resolve());
              } else {
                resolve();
              }
            };
            img.onerror = () => resolve();
            img.src = url;
          })
      )
    ).finally(() => {
      window.clearTimeout(timer);
      done();
    });
    return () => {
      window.clearTimeout(timer);
      done();
    };
  }, [isPreview, imageUrlsKey]);

  // 若第 0 層混入大底框與懸空箭頭，自動拆出連線延後登場
  const splitFirst =
    adaptedLayers.length >= 2
      ? splitBackdropAndConnectors(adaptedLayers[0])
      : { backdropMarkup: adaptedLayers[0] ?? '', connectorsMarkup: null };
  const backdropLayer = adaptedLayers.length > 0 ? splitFirst.backdropMarkup : null;
  const foregroundLayers = adaptedLayers.slice(1);
  const extractedConnectors = splitFirst.connectorsMarkup;

  const schedule = computeCustomSvgLayerSchedule(
    foregroundLayers.length,
    durationInFrames || 120,
    audioDurationFrames || durationInFrames || 120,
    fps
  );
  const backdropOpacity =
    isPreview || motion === 'none'
      ? 1
      : interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '132px 96px 156px',
        gap: 14,
      }}
    >
      {(title || subtitle) && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            textAlign: 'center',
            opacity: headerIn,
            transform: `translateY(${interpolate(headerIn, [0, 1], [-14, 0])}px)`,
          }}
        >
          {title && (
            <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>
              {title}
            </div>
          )}
          {subtitle && (
            <div style={{ fontSize: 21, color: theme.textSecondary }}>{subtitle}</div>
          )}
        </div>
      )}

      <div
        style={{
          width: '100%',
          maxWidth: 1520,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <svg
          viewBox={safeViewBox}
          style={{
            ...buildSvgThemeCssVars(theme),
            width: '100%',
            height: '100%',
            maxHeight: '100%',
            fontFamily: theme.fontSans,
            color: theme.textPrimary,
            overflow: 'visible',
          }}
        >
          {/* 第 0 層純背景底框：0～0.3 秒即穩定就位 */}
          {backdropLayer && (
            <g
              key="backdrop-0"
              opacity={backdropOpacity}
              dangerouslySetInnerHTML={{ __html: backdropLayer }}
            />
          )}

          {/* 若第 0 層原本混入流程箭頭／連線，自動延後至中段模組登場後一併淡入銜接 */}
          {extractedConnectors && (() => {
            const connIn =
              isPreview || motion === 'none'
                ? 1
                : frame < schedule.connectorEnterFrame
                  ? 0
                  : spring({
                      frame: Math.max(0, frame - schedule.connectorEnterFrame),
                      fps,
                      config: { damping: 18, stiffness: 150 },
                    });
            return (
              <g
                key="extracted-connectors"
                opacity={connIn}
                dangerouslySetInnerHTML={{ __html: extractedConnectors }}
              />
            );
          })()}

          {/* 前景內容圖層：依均勻時間表接力進場，不因單句台詞過長而延後或擠壓 */}
          {foregroundLayers.map((layerMarkup, fgIdx) => {
            const enterFrame = schedule.enterFrames[fgIdx] ?? 0;
            const nextFrame = schedule.nextFrames[fgIdx] ?? schedule.finaleFrame;
            const isPending = !isPreview && motion !== 'none' && frame < enterFrame;
            const inFinale = isPreview || frame >= schedule.finaleFrame;
            const isActive = !isPending && !inFinale && frame < nextFrame;
            const isPast = !isPending && !isActive && !inFinale;

            const layerIn =
              isPreview || motion === 'none'
                ? 1
                : isPending
                  ? 0
                  : spring({
                      frame: Math.max(0, frame - enterFrame),
                      fps,
                      config: { damping: 16, stiffness: 170 },
                    });
            const focusBlend =
              isPreview || motion === 'none' || !isActive
                ? 0
                : spring({
                    frame: Math.max(0, frame - enterFrame),
                    fps,
                    config: { damping: 18, stiffness: 160 },
                  });
            const focusScale = isActive ? interpolate(focusBlend, [0, 1], [1, 1.025]) : 1;
            const translateY =
              motion === 'stagger-up' || motion === 'float'
                ? interpolate(layerIn, [0, 1], [30, 0])
                : 0;
            const scale =
              (motion === 'zoom-in' ? interpolate(layerIn, [0, 1], [0.88, 1]) : 1) * focusScale;
            const opacity =
              motion === 'none' || isPreview
                ? 1
                : isPending
                  ? 0
                  : layerIn * (isPast ? 0.94 : 1);

            return (
              <g
                key={`fg-${fgIdx}`}
                opacity={opacity}
                style={{
                  transform: `translateY(${translateY.toFixed(2)}px) scale(${scale.toFixed(4)})`,
                  transformOrigin: 'center center',
                  transformBox: 'fill-box',
                  filter:
                    motion !== 'none' && !isPreview && isActive
                      ? `drop-shadow(0 0 12px ${theme.accentSoft})`
                      : undefined,
                }}
                dangerouslySetInnerHTML={{ __html: layerMarkup }}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
