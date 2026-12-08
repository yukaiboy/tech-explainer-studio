import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';

export type CustomSvgMotion = 'stagger-up' | 'zoom-in' | 'float';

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
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const headerIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const safeViewBox = /^\s*-?\d+(?:\.\d+)?(?:\s+-?\d+(?:\.\d+)?){3}\s*$/.test(viewBox)
    ? viewBox.trim()
    : '0 0 1600 760';
  const safeLayers = svgLayers.slice(0, 6).map(sanitizeSvgLayer).filter(Boolean);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 72px 144px',
        gap: 16,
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
            <div style={{ fontSize: 44, fontWeight: 900, color: theme.textPrimary }}>
              {title}
            </div>
          )}
          {subtitle && (
            <div style={{ fontSize: 23, color: theme.textSecondary }}>{subtitle}</div>
          )}
        </div>
      )}

      <div
        style={{
          width: '100%',
          maxWidth: 1600,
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
            width: '100%',
            height: '100%',
            maxHeight: 740,
            fontFamily: theme.fontSans,
            color: theme.textPrimary,
            overflow: 'visible',
          }}
        >
          {safeLayers.map((layerMarkup, idx) => {
            const pacing = getItemPacing(idx, safeLayers.length, {
              startRatio: 0.06,
              endRatio: 0.76,
              damping: 15,
              stiffness: 145,
              activeScale: 1.03,
            });
            const layerIn = pacing.reveal;
            const floatY = isPreview
              ? 0
              : Math.sin(frame * 0.04 + idx * 1.1) * (motion === 'float' ? 6 : 3);
            const translateY =
              motion === 'stagger-up'
                ? interpolate(layerIn, [0, 1], [34, 0]) + floatY
                : floatY;
            const scale =
              (motion === 'zoom-in' ? interpolate(layerIn, [0, 1], [0.88, 1]) : 1) *
              pacing.focusScale;

            return (
              <g
                key={idx}
                opacity={pacing.opacity}
                style={{
                  transform: `translateY(${translateY.toFixed(2)}px) scale(${scale.toFixed(4)})`,
                  transformOrigin: 'center center',
                  transformBox: 'fill-box',
                  filter: pacing.isActive ? `drop-shadow(0 0 12px ${theme.accentSoft})` : undefined,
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
