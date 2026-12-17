import React from 'react';
import { Img, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import {
  ImageCalloutPin,
  ImageCursorStep,
  ImageFrameStyle,
  ImageSequenceStep,
  ImageSpotlightFocus,
  ImageStepTransition,
} from '../../types/episode';
import { IconName, IconResolver } from '../IconResolver';
import { BeatSubtitleSpan, useBeatPacing } from '../BeatPacingContext';

/** 縮圖預覽或尚未指定圖片時的示範架構圖（內嵌 SVG Data URI，免依賴外部檔案） */
const DEMO_PLACEHOLDER_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#1e293b"/>
        </linearGradient>
      </defs>
      <rect width="960" height="540" fill="url(#bg)"/>
      <g stroke="#334155" stroke-width="1" opacity="0.45">
        <line x1="0" y1="135" x2="960" y2="135"/>
        <line x1="0" y1="270" x2="960" y2="270"/>
        <line x1="0" y1="405" x2="960" y2="405"/>
        <line x1="240" y1="0" x2="240" y2="540"/>
        <line x1="480" y1="0" x2="480" y2="540"/>
        <line x1="720" y1="0" x2="720" y2="540"/>
      </g>
      <rect x="90" y="160" width="210" height="200" rx="18" fill="#1e293b" stroke="#38bdf8" stroke-width="2.5"/>
      <text x="195" y="250" text-anchor="middle" fill="#f8fafc" font-size="24" font-family="sans-serif" font-weight="bold">輸入來源</text>
      <text x="195" y="286" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="sans-serif">圖片 / 截圖 / 文件</text>
      <rect x="375" y="135" width="220" height="250" rx="20" fill="#172554" stroke="#f59e0b" stroke-width="3"/>
      <text x="485" y="245" text-anchor="middle" fill="#fbbf24" font-size="26" font-family="sans-serif" font-weight="bold">AI 視覺引擎</text>
      <text x="485" y="285" text-anchor="middle" fill="#cbd5e1" font-size="16" font-family="sans-serif">區域定位 · 語意解說</text>
      <rect x="670" y="160" width="200" height="200" rx="18" fill="#1e293b" stroke="#34d399" stroke-width="2.5"/>
      <text x="770" y="250" text-anchor="middle" fill="#f8fafc" font-size="24" font-family="sans-serif" font-weight="bold">動態輸出</text>
      <text x="770" y="286" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="sans-serif">聚光燈 · 縮放標註</text>
      <path d="M302 260 L370 260" stroke="#38bdf8" stroke-width="3.5"/>
      <path d="M597 260 L665 260" stroke="#34d399" stroke-width="3.5"/>
    </svg>`
  );

export function resolveImageSrc(imagePath: string): string {
  const clean = (imagePath || '').trim();
  if (!clean || clean === '__demo__') return DEMO_PLACEHOLDER_SVG;
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('data:') ||
    clean.startsWith('/')
  ) {
    return clean;
  }
  return staticFile(clean.replace(/^public\//, ''));
}

function clampFocus(f: ImageSpotlightFocus): ImageSpotlightFocus {
  const x = Math.max(0, Math.min(95, Number(f.x) || 0));
  const y = Math.max(0, Math.min(95, Number(f.y) || 0));
  const width = Math.max(4, Math.min(100 - x, Number(f.width) || 20));
  const height = Math.max(4, Math.min(100 - y, Number(f.height) || 20));
  return { ...f, x, y, width, height };
}

export const ImageSpotlightScene: React.FC<{
  heading?: string;
  imagePath: string;
  caption?: string;
  zoomScale?: number;
  frameStyle?: ImageFrameStyle;
  focuses: ImageSpotlightFocus[];
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({ heading, imagePath, caption, zoomScale = 1.45, frameStyle = 'plain', focuses, durationInFrames: _durationInFrames, theme }) => {
  const { frame, fps, isPreview, getItemDelay, getItemPacing } = useBeatPacing();

  const safeFocuses = (focuses || []).map(clampFocus);
  const hasFocuses = safeFocuses.length > 0;
  const maxZoom = Math.max(1.0, Math.min(2.4, Number(zoomScale) || 1.45));

  // 依據語音節奏與字幕句段分配各焦點區域的輪播進場時機；縮圖預覽時全展開顯示全景
  const focusCount = safeFocuses.length;
  const focusEnterFrames = safeFocuses.map((_, i) =>
    getItemDelay(i, focusCount, { startRatio: 0.1, endRatio: 0.76 })
  );

  let activeIdx = -1;
  let localFocusFrame = 0;
  if (!isPreview && hasFocuses) {
    for (let i = 0; i < focusCount; i++) {
      if (frame >= focusEnterFrames[i]) {
        activeIdx = i;
      }
    }
    if (activeIdx >= 0) {
      localFocusFrame = Math.max(0, frame - focusEnterFrames[activeIdx]);
    }
  }

  // 計算當前平滑運鏡目標（從上一個狀態 spring 到目前焦點）
  const activeFocus = activeIdx >= 0 ? safeFocuses[activeIdx] : null;
  const prevFocus = activeIdx > 0 ? safeFocuses[activeIdx - 1] : null;

  const camProgress = activeFocus
    ? spring({
        frame: Math.max(0, localFocusFrame),
        fps,
        config: { damping: 20, stiffness: 110, mass: 1.0 },
      })
    : 0;

  const targetZoomFor = (f: ImageSpotlightFocus | null) => {
    if (!f) return 1;
    // 若框本身很大（佔超過 65%），適度縮小倍率避免裁切過多
    const sizeRatio = Math.max(f.width / 100, f.height / 100);
    const adaptiveCap = sizeRatio > 0.55 ? 1.18 : maxZoom;
    return Math.min(adaptiveCap, Math.max(1.08, 0.72 / Math.max(0.22, sizeRatio)));
  };

  const fromZoom = prevFocus ? targetZoomFor(prevFocus) : 1;
  const toZoom = activeFocus ? targetZoomFor(activeFocus) : 1;
  const currentZoom = activeFocus ? interpolate(camProgress, [0, 1], [fromZoom, toZoom]) : 1;

  const fromCx = prevFocus ? prevFocus.x + prevFocus.width / 2 : 50;
  const fromCy = prevFocus ? prevFocus.y + prevFocus.height / 2 : 50;
  const toCx = activeFocus ? activeFocus.x + activeFocus.width / 2 : 50;
  const toCy = activeFocus ? activeFocus.y + activeFocus.height / 2 : 50;

  const currentCx = activeFocus ? interpolate(camProgress, [0, 1], [fromCx, toCx]) : 50;
  const currentCy = activeFocus ? interpolate(camProgress, [0, 1], [fromCy, toCy]) : 50;

  // 限制平移距離：搭配 transform: scale(Z) translate(tx%, ty%)，
  // 當 tx = ±((Z - 1) / (2 * Z)) * 100 時，原圖四個角落剛好 100% 貼齊視窗邊界（既不裁掉角落，也不露多餘黑邊）
  const maxShiftPct = Math.max(0, ((currentZoom - 1) / (2 * currentZoom)) * 100);
  const rawShiftX = 50 - currentCx;
  const rawShiftY = 50 - currentCy;
  const shiftX = Math.max(-maxShiftPct, Math.min(maxShiftPct, rawShiftX));
  const shiftY = Math.max(-maxShiftPct, Math.min(maxShiftPct, rawShiftY));

  const enterIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const maskOpacity = activeFocus ? interpolate(camProgress, [0, 0.5, 1], [0, 0.52, 0.62]) : 0;

  // 決定說明標籤卡放在焦點框上方或下方
  const labelOnTop = activeFocus ? activeFocus.y + activeFocus.height > 68 : false;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '96px 72px 172px',
        gap: 14,
      }}
    >
      {/* 頂部標題與焦點進度指示 */}
      {(heading || focusCount > 0) && (
        <div
          style={{
            width: 1460,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            opacity: enterIn,
          }}
        >
          <div style={{ fontSize: 32, fontWeight: 900, color: theme.textPrimary }}>
            {heading || '圖片重點解析'}
          </div>
          {focusCount > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {safeFocuses.map((f, idx) => {
                const pacing = getItemPacing(idx, focusCount, { startRatio: 0.1, endRatio: 0.76 });
                const isActive = idx === activeIdx;
                return (
                  <div
                    key={`${f.label}-${idx}`}
                    style={{
                      padding: '5px 14px',
                      borderRadius: 999,
                      fontSize: 15,
                      fontWeight: 800,
                      background: isActive ? theme.accentSoft : theme.bgCard,
                      border: `${isActive ? 2 : 1.5}px solid ${isActive ? theme.accentBright : theme.borderSubtle}`,
                      color: isActive ? theme.accentBright : theme.textMuted,
                      opacity: isPreview ? 1 : Math.max(0.45, pacing.opacity),
                      transform: `scale(${(isActive ? pacing.focusScale : 1).toFixed(4)})`,
                      boxShadow: isActive ? `0 0 18px ${theme.accentSoft}` : undefined,
                    }}
                  >
                    {idx + 1}. {f.label}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 原圖聚光燈舞台容器 */}
      <div
        style={{
          width: 1460,
          flex: 1,
          minHeight: 0,
          position: 'relative',
          borderRadius: 24,
          overflow: 'hidden',
          background: theme.bgCardElevated,
          border: `2px solid ${theme.borderSubtle}`,
          boxShadow:
            frameStyle === 'tilt-3d'
              ? '0 34px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)'
              : theme.isLight
                ? theme.shadowCard
                : '0 24px 64px rgba(0,0,0,0.55)',
          opacity: enterIn,
          transform:
            frameStyle === 'tilt-3d'
              ? `scale(${interpolate(enterIn, [0, 1], [0.96, 1])}) perspective(1600px) rotateY(-4deg) rotateX(2deg)`
              : `scale(${interpolate(enterIn, [0, 1], [0.96, 1])})`,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {(frameStyle === 'macos' || frameStyle === 'tilt-3d') && (
          <MacWindowTitleBar title={heading || caption || 'Spotlight View'} theme={theme} height={38} />
        )}
        {/* 居中外框 */}
        <div
          style={{
            width: '100%',
            flex: 1,
            minHeight: 0,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* 緊貼原圖長寬比的運鏡變換層：scale 在左、translate 在右，確保百分比座標與邊界夾限 100% 精準 */}
          <div
            style={{
              position: 'relative',
              display: 'inline-flex',
              maxWidth: '100%',
              maxHeight: '100%',
              lineHeight: 0,
              transform: `scale(${currentZoom.toFixed(4)}) translate(${shiftX.toFixed(2)}%, ${shiftY.toFixed(2)}%)`,
              transformOrigin: 'center center',
            }}
          >
            <Img
              src={resolveImageSrc(imagePath)}
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                width: 'auto',
                height: 'auto',
                display: 'block',
              }}
            />

            {/* 聚光燈暗角遮罩 + 高亮焦點框（使用精準百分比座標，與圖片同層縮放） */}
            {activeFocus && (
              <>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    pointerEvents: 'none',
                  }}
                >
                  <defs>
                    <mask id={`spot-mask-${activeIdx}`}>
                      <rect x="0" y="0" width="100" height="100" fill="white" />
                      <rect
                        x={activeFocus.x}
                        y={activeFocus.y}
                        width={activeFocus.width}
                        height={activeFocus.height}
                        rx="1.2"
                        fill="black"
                      />
                    </mask>
                  </defs>
                  <rect
                    x="0"
                    y="0"
                    width="100"
                    height="100"
                    fill={`rgba(4, 8, 18, ${maskOpacity.toFixed(2)})`}
                    mask={`url(#spot-mask-${activeIdx})`}
                  />
                </svg>

                {/* 發光焦點外框 */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${activeFocus.x}%`,
                    top: `${activeFocus.y}%`,
                    width: `${activeFocus.width}%`,
                    height: `${activeFocus.height}%`,
                    borderRadius: 10,
                    border: `3px solid ${theme.accentBright}`,
                    boxShadow: `0 0 0 2px rgba(255,255,255,0.22), 0 0 28px ${theme.accentSoft}`,
                    opacity: interpolate(camProgress, [0, 0.35, 1], [0, 1, 1]),
                    pointerEvents: 'none',
                  }}
                />
              </>
            )}
          </div>
        </div>

        {/* 浮動解說標籤卡（置於運鏡層外，確保文字永遠清晰不跟隨縮放變形） */}
        {activeFocus && (
          <div
            style={{
              position: 'absolute',
              left: 36,
              right: 36,
              ...(labelOnTop ? { top: 24 } : { bottom: 24 }),
              display: 'flex',
              justifyContent: 'center',
              pointerEvents: 'none',
              opacity: interpolate(camProgress, [0, 0.45, 1], [0, 1, 1]),
              transform: `translateY(${interpolate(camProgress, [0, 1], [labelOnTop ? -12 : 12, 0])}px)`,
            }}
          >
            <div
              style={{
                maxWidth: 960,
                padding: '14px 24px',
                borderRadius: 16,
                background: theme.isLight ? 'rgba(255,255,255,0.94)' : 'rgba(10, 15, 28, 0.90)',
                border: `2px solid ${theme.accentBorder}`,
                boxShadow: '0 14px 36px rgba(0,0,0,0.42)',
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                backdropFilter: 'blur(10px)',
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  background: theme.accentSoft,
                  border: `1.5px solid ${theme.accentBright}`,
                  color: theme.accentBright,
                  fontSize: 17,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {activeIdx + 1}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: theme.textPrimary }}>
                  {activeFocus.label}
                </div>
                {activeFocus.desc && (
                  <div style={{ fontSize: 17, color: theme.textSecondary, lineHeight: 1.4 }}>
                    {activeFocus.desc}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 全景時的圖片圖說 */}
        {!activeFocus && caption && (
          <div
            style={{
              position: 'absolute',
              bottom: 20,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '8px 20px',
              borderRadius: 999,
              background: 'rgba(10, 15, 28, 0.82)',
              border: `1px solid ${theme.borderSubtle}`,
              color: '#f8fafc',
              fontSize: 16,
              fontWeight: 600,
            }}
          >
            {caption}
          </div>
        )}
      </div>
    </div>
  );
};

export const ImageSplitScene: React.FC<{
  heading: string;
  imagePath: string;
  imageCaption?: string;
  badge?: string;
  layout?: 'left' | 'right';
  frameStyle?: ImageFrameStyle;
  points: Array<{
    title: string;
    desc?: string;
    icon?: IconName;
    highlight?: boolean;
  }>;
  theme: ThemeTokens;
}> = ({ heading, imagePath, imageCaption, badge, layout = 'left', frameStyle = 'plain', points, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const imgIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const headIn = isPreview ? 1 : spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 130 } });
  const safePoints = points || [];

  const imageColumn = (
    <div
      style={{
        flex: 1.15,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        opacity: imgIn,
        transform: `translateY(${interpolate(imgIn, [0, 1], [18, 0])}px)`,
      }}
    >
      <div
        style={{
          flex: 1,
          minHeight: 0,
          borderRadius: 22,
          overflow: 'hidden',
          background: theme.bgCardElevated,
          border: `2px solid ${theme.accentBorder}`,
          boxShadow:
            frameStyle === 'tilt-3d'
              ? '0 32px 72px rgba(0,0,0,0.55)'
              : theme.isLight
                ? theme.shadowCard
                : `0 22px 54px rgba(0,0,0,0.48), 0 0 32px ${theme.accentSoft}`,
          transform:
            frameStyle === 'tilt-3d'
              ? 'perspective(1400px) rotateY(-4deg) rotateX(2deg)'
              : undefined,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {(frameStyle === 'macos' || frameStyle === 'tilt-3d') && (
          <MacWindowTitleBar title={heading || ''} theme={theme} height={36} />
        )}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 14,
          }}
        >
          <Img
            src={resolveImageSrc(imagePath)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              borderRadius: 12,
            }}
          />
          {badge && (
            <div
              style={{
                position: 'absolute',
                top: 18,
                left: 18,
                padding: '5px 14px',
                borderRadius: 999,
                background: theme.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(10, 15, 28, 0.85)',
                border: `1.5px solid ${theme.accentBorder}`,
                color: theme.accentBright,
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              {badge}
            </div>
          )}
        </div>
      </div>
      {imageCaption && (
        <div
          style={{
            fontSize: 16,
            color: theme.textMuted,
            textAlign: 'center',
            fontWeight: 600,
          }}
        >
          {imageCaption}
        </div>
      )}
    </div>
  );

  const textColumn = (
    <div
      style={{
        flex: 0.95,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 18,
      }}
    >
      <div
        style={{
          fontSize: 36,
          fontWeight: 900,
          color: theme.textPrimary,
          lineHeight: 1.25,
          opacity: headIn,
        }}
      >
        {heading}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {safePoints.map((pt, idx) => {
          const pacing = getItemPacing(idx, safePoints.length);
          const hl = Boolean(pt.highlight) || pacing.isActive;
          return (
            <div
              key={`${pt.title}-${idx}`}
              style={{
                padding: '16px 20px',
                borderRadius: 16,
                background: hl ? theme.accentSoft : theme.bgCard,
                border: `${pacing.isActive ? 2.5 : 1.5}px solid ${pacing.isActive ? theme.accentBright : hl ? theme.accentBorder : theme.borderSubtle}`,
                boxShadow: pacing.isActive ? `0 0 28px ${theme.accentSoft}, ${theme.shadowCard}` : undefined,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 14,
                opacity: pacing.opacity,
                transform: `translateX(${interpolate(pacing.reveal, [0, 1], [layout === 'left' ? 24 : -24, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: pacing.isActive ? theme.accent : hl ? theme.accentSoft : theme.bgCardElevated,
                  border: `1px solid ${hl ? theme.accentBorder : theme.borderSubtle}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                <IconResolver
                  name={pt.icon || 'check'}
                  size={20}
                  color={pacing.isActive ? theme.textOnAccent : hl ? theme.accentBright : theme.textSecondary}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: 21, fontWeight: 800, color: pacing.isActive ? theme.accentBright : theme.textPrimary }}>
                  {pt.title}
                </div>
                {pt.desc && (
                  <div style={{ fontSize: 16, color: theme.textSecondary, lineHeight: 1.45 }}>
                    {pt.desc}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '96px 82px 172px',
      }}
    >
      <div
        style={{
          width: 1480,
          height: '100%',
          maxHeight: 680,
          display: 'flex',
          alignItems: 'center',
          gap: 44,
        }}
      >
        {layout === 'right' ? (
          <>
            {textColumn}
            {imageColumn}
          </>
        ) : (
          <>
            {imageColumn}
            {textColumn}
          </>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 共用 macOS 視窗標題列與緊貼圖片實際邊界舞台（確保百分比座標 100% 對齊原圖）
// ============================================================================
const MacWindowTitleBar: React.FC<{
  title: string;
  theme: ThemeTokens;
  height?: number;
}> = ({ title, theme, height = 40 }) => (
  <div
    style={{
      height,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 18px',
      background: theme.bgCard,
      borderBottom: `1px solid ${theme.borderSubtle}`,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ef4444' }} />
      <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#f59e0b' }} />
      <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#22c55e' }} />
    </div>
    <div
      style={{
        fontSize: 13,
        fontWeight: 700,
        color: theme.textMuted,
        letterSpacing: 0.4,
      }}
    >
      {title}
    </div>
    <div style={{ width: 52 }} />
  </div>
);

const TightImageStage: React.FC<{
  src: string;
  transform?: string;
  children?: React.ReactNode;
}> = ({ src, transform, children }) => (
  <div
    style={{
      width: '100%',
      height: '100%',
      position: 'relative',
      containerType: 'size',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        position: 'relative',
        display: 'inline-block',
        lineHeight: 0,
        transform,
        transformOrigin: 'center center',
      }}
    >
      <Img
        src={src}
        style={{
          display: 'block',
          width: 'auto',
          height: 'auto',
          maxWidth: '100cqw',
          maxHeight: '100cqh',
        }}
      />
      {children}
    </div>
  </div>
);

// ============================================================================
// 共用截圖外框包裝（plain / macos / tilt-3d）
// ============================================================================
const ImageFrameShell: React.FC<{
  frameStyle?: ImageFrameStyle;
  titleBarText?: string;
  theme: ThemeTokens;
  children: React.ReactNode;
}> = ({ frameStyle = 'plain', titleBarText = 'Preview', theme, children }) => {
  const isMac = frameStyle === 'macos';
  const isTilt = frameStyle === 'tilt-3d';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 22,
        overflow: 'hidden',
        background: theme.bgCardElevated,
        border: `2px solid ${theme.borderSubtle}`,
        boxShadow: isTilt
          ? '0 34px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)'
          : theme.isLight
            ? theme.shadowCard
            : '0 24px 64px rgba(0,0,0,0.55)',
        transform: isTilt
          ? 'perspective(1600px) rotateY(-5deg) rotateX(2.5deg)'
          : undefined,
      }}
    >
      {(isMac || isTilt) && <MacWindowTitleBar title={titleBarText} theme={theme} height={40} />}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, width: '100%', height: '100%' }}>
        {children}
      </div>
    </div>
  );
};

// ============================================================================
// 89. image-cursor-walkthrough — 滑鼠游標點擊教學演出
// ============================================================================
export const ImageCursorWalkthroughScene: React.FC<{
  heading?: string;
  imagePath: string;
  caption?: string;
  zoomOnAction?: boolean;
  frameStyle?: ImageFrameStyle;
  steps: ImageCursorStep[];
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({
  heading,
  imagePath,
  caption,
  zoomOnAction = false,
  frameStyle = 'macos',
  steps = [],
  durationInFrames,
  theme,
}) => {
  const { subtitles, audioDurationFrames } = useBeatPacing();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeDur = Math.max(36, durationInFrames || 120);
  const enterIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const safeSteps = (steps || []).slice(0, 6).map((s) => ({
    ...s,
    x: Math.max(2, Math.min(98, Number(s.x) || 50)),
    y: Math.max(2, Math.min(98, Number(s.y) || 50)),
  }));

  const introFrames = Math.min(12, Math.floor(safeDur * 0.16));
  const stepCount = safeSteps.length;
  const cursorSchedule = computeCursorWalkthroughSchedule(
    safeSteps,
    safeDur,
    fps,
    subtitles,
    audioDurationFrames || safeDur
  );

  let activeIdx = -1;
  let localFrame = 0;
  let activeStepDur = Math.max(18, safeDur - introFrames);
  if (stepCount > 0 && frame >= introFrames) {
    for (let i = 0; i < cursorSchedule.timings.length; i += 1) {
      const t = cursorSchedule.timings[i];
      const isLast = i === cursorSchedule.timings.length - 1;
      if (frame >= t.startFrame && (isLast || frame < t.endFrame)) {
        activeIdx = i;
        localFrame = frame - t.startFrame;
        activeStepDur = t.durationFrames;
        break;
      }
    }
    if (activeIdx < 0) {
      activeIdx = 0;
      localFrame = Math.max(0, frame - introFrames);
    }
  }

  const activeStep = activeIdx >= 0 ? safeSteps[activeIdx] : null;
  const prevStep = activeIdx > 0 ? safeSteps[activeIdx - 1] : null;

  const moveProgress = activeStep
    ? spring({
        frame: Math.max(0, localFrame),
        fps,
        config: { damping: 18, stiffness: 120, mass: 0.9 },
      })
    : 0;

  const curX = activeStep
    ? interpolate(moveProgress, [0, 1], [prevStep ? prevStep.x : 50, activeStep.x])
    : 50;
  const curY = activeStep
    ? interpolate(moveProgress, [0, 1], [prevStep ? prevStep.y : 55, activeStep.y])
    : 55;

  const clickStart = Math.min(10, Math.floor(activeStepDur * 0.32));
  const isClick = activeStep?.action !== 'hover';
  const clickProgress =
    activeStep && isClick && localFrame >= clickStart
      ? interpolate(localFrame, [clickStart, clickStart + 18], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  const cursorPressScale =
    activeStep && isClick && localFrame >= clickStart && localFrame <= clickStart + 8
      ? interpolate(localFrame, [clickStart, clickStart + 4, clickStart + 8], [1, 0.82, 1])
      : 1;

  const zoomTarget = zoomOnAction && activeStep ? 1.24 : 1;
  const prevZoom = zoomOnAction && prevStep ? 1.24 : 1;
  const curZoom = activeStep ? interpolate(moveProgress, [0, 1], [prevZoom, zoomTarget]) : 1;
  const maxPan = Math.max(0, (curZoom - 1) * 50);
  const panX =
    zoomOnAction && activeStep
      ? Math.max(-maxPan, Math.min(maxPan, (50 - curX) * (curZoom - 1)))
      : 0;
  const panY =
    zoomOnAction && activeStep
      ? Math.max(-maxPan, Math.min(maxPan, (50 - curY) * (curZoom - 1)))
      : 0;

  const src = resolveImageSrc(imagePath);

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
        padding: '116px 72px 152px',
        gap: 12,
      }}
    >
      <div
        style={{
          width: 1460,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          opacity: enterIn,
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 900, color: theme.textPrimary, whiteSpace: 'nowrap' }}>
          {heading || '操作步驟動態示範'}
        </div>
        {stepCount > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {safeSteps.map((s, idx) => {
              const isAct = idx === activeIdx;
              return (
                <div
                  key={`${s.label}-${idx}`}
                  style={{
                    padding: '5px 14px',
                    borderRadius: 999,
                    fontSize: 15,
                    fontWeight: 800,
                    background: isAct ? theme.accentSoft : theme.bgCard,
                    border: `1.5px solid ${isAct ? theme.accentBright : theme.borderSubtle}`,
                    color: isAct ? theme.accentBright : theme.textMuted,
                  }}
                >
                  {idx + 1}. {s.label}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div
        style={{
          width: 1460,
          flex: 1,
          minHeight: 0,
          opacity: enterIn,
          transform: `scale(${interpolate(enterIn, [0, 1], [0.96, 1])})`,
        }}
      >
        <ImageFrameShell frameStyle={frameStyle} titleBarText={caption || heading || 'Interactive Demo'} theme={theme}>
          <div
            style={{
              width: '100%',
              height: '100%',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <TightImageStage
              src={src}
              transform={`translate(${panX}%, ${panY}%) scale(${curZoom})`}
            >
              {activeStep && clickProgress > 0 && clickProgress < 1 && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${activeStep.x}%`,
                    top: `${activeStep.y}%`,
                    width: interpolate(clickProgress, [0, 1], [16, 110]),
                    height: interpolate(clickProgress, [0, 1], [16, 110]),
                    borderRadius: '50%',
                    border: `4px solid ${theme.accentBright}`,
                    backgroundColor: theme.accentSoft,
                    opacity: interpolate(clickProgress, [0, 1], [0.95, 0]),
                    transform: 'translate(-50%, -50%)',
                    pointerEvents: 'none',
                  }}
                />
              )}

              {activeStep && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${activeStep.x}%`,
                    top: `${activeStep.y}%`,
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: `3px solid ${theme.accent}`,
                    boxShadow: `0 0 18px ${theme.accent}`,
                    transform: 'translate(-50%, -50%)',
                    opacity: moveProgress,
                    pointerEvents: 'none',
                  }}
                />
              )}

              <svg
                width="38"
                height="38"
                viewBox="0 0 32 32"
                style={{
                  position: 'absolute',
                  left: `${curX}%`,
                  top: `${curY}%`,
                  transform: `translate(-4px, -4px) scale(${cursorPressScale})`,
                  filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.55))',
                  pointerEvents: 'none',
                  zIndex: 10,
                }}
              >
                <path
                  d="M6 3 L6 25 L12 19 L17 28 L21 26 L16 17 L25 17 Z"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </svg>
            </TightImageStage>
          </div>
        </ImageFrameShell>
      </div>

      {/* 步驟說明與快捷鍵固定置於截圖正下方獨立欄，0% 遮擋截圖區域 */}
      {stepCount > 0 && (
        <div
          style={{
            width: 1460,
            minHeight: 64,
            flexShrink: 0,
            padding: '10px 20px',
            borderRadius: 14,
            background: theme.bgCard,
            border: `1.5px solid ${activeStep ? theme.accentBorder : theme.borderSubtle}`,
            boxShadow: theme.isLight ? theme.shadowCard : undefined,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            opacity: enterIn,
          }}
        >
          {activeStep ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                minWidth: 0,
                opacity: moveProgress,
              }}
            >
              <div
                style={{
                  padding: '4px 10px',
                  borderRadius: 8,
                  background: theme.accent,
                  color: theme.textOnAccent,
                  fontSize: 13,
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                {isClick ? 'CLICK' : 'HOVER'} #{activeIdx + 1}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, minWidth: 0, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 19, fontWeight: 900, color: theme.textPrimary }}>
                  {activeStep.label}
                </span>
                {activeStep.desc && (
                  <span style={{ fontSize: 15, color: theme.textSecondary }}>
                    {activeStep.desc}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 15, color: theme.textMuted, fontWeight: 600 }}>
              {caption || '即將依序示範各操作重點...'}
            </div>
          )}

          {activeStep?.shortcutKey && activeStep.shortcutKey.trim() && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexShrink: 0,
                opacity: moveProgress,
                transform: `scale(${cursorPressScale})`,
              }}
            >
              <span style={{ fontSize: 13, fontWeight: 800, color: theme.textMuted, marginRight: 2 }}>
                ⌨️
              </span>
              {activeStep.shortcutKey
                .split('+')
                .map((k) => k.trim())
                .filter(Boolean)
                .map((keyCap, kIdx, arr) => (
                  <React.Fragment key={`${keyCap}-${kIdx}`}>
                    <span
                      style={{
                        padding: '4px 11px',
                        borderRadius: 8,
                        background: theme.bgCardElevated,
                        border: `1.5px solid ${theme.accentBorder}`,
                        boxShadow: `0 3px 0 ${theme.borderSubtle}`,
                        color: theme.textPrimary,
                        fontFamily: theme.fontMono,
                        fontSize: 16,
                        fontWeight: 900,
                        letterSpacing: 0.5,
                      }}
                    >
                      {keyCap}
                    </span>
                    {kIdx < arr.length - 1 && (
                      <span style={{ fontSize: 15, fontWeight: 900, color: theme.textMuted }}>+</span>
                    )}
                  </React.Fragment>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 90. image-callout-pins — 截圖 ①②③ 編號標註氣泡
// ============================================================================
export const ImageCalloutPinsScene: React.FC<{
  heading?: string;
  imagePath: string;
  caption?: string;
  frameStyle?: ImageFrameStyle;
  pins: ImageCalloutPin[];
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({ heading, imagePath, caption, frameStyle = 'macos', pins = [], durationInFrames: _durationInFrames, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const enterIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const safePins = (pins || []).slice(0, 6).map((p) => ({
    ...p,
    x: Math.max(4, Math.min(96, Number(p.x) || 50)),
    y: Math.max(4, Math.min(96, Number(p.y) || 50)),
  }));

  const src = resolveImageSrc(imagePath);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '92px 72px 168px',
        gap: 14,
      }}
    >
      <div
        style={{
          width: 1460,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: enterIn,
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 900, color: theme.textPrimary }}>
          {heading || '介面重點圖解標註'}
        </div>
        {caption && (
          <div style={{ fontSize: 18, fontWeight: 600, color: theme.textSecondary }}>
            {caption}
          </div>
        )}
      </div>

      <div
        style={{
          width: 1460,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          gap: 28,
          opacity: enterIn,
        }}
      >
        <div style={{ flex: 1.55, minWidth: 0, height: '100%' }}>
          <ImageFrameShell frameStyle={frameStyle} titleBarText={heading || 'Annotated View'} theme={theme}>
            <TightImageStage src={src}>
              {safePins.map((pin, idx) => {
                const pacing = getItemPacing(idx, safePins.length, { damping: 12, stiffness: 180 });
                const pulse = isPreview
                  ? 1
                  : 1 + Math.sin((frame / fps) * Math.PI * 2 + idx) * (pacing.isActive ? 0.12 : 0.06);
                const pinScale = pacing.reveal * pulse * (pacing.isActive ? 1.12 : 1);
                return (
                  <div
                    key={idx}
                    style={{
                      position: 'absolute',
                      left: `${pin.x}%`,
                      top: `${pin.y}%`,
                      opacity: pacing.opacity,
                      transform: `translate(-50%, -50%) scale(${pinScale.toFixed(4)})`,
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      backgroundColor: pacing.isActive ? theme.accentBright : theme.accent,
                      border: '3px solid #ffffff',
                      color: theme.textOnAccent,
                      fontSize: 20,
                      fontWeight: 900,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: pacing.isActive
                        ? `0 0 28px ${theme.accentBright}, 0 4px 14px rgba(0,0,0,0.45)`
                        : `0 6px 20px ${theme.accentSoft}, 0 4px 12px rgba(0,0,0,0.45)`,
                      zIndex: pacing.isActive ? 8 : 5,
                    }}
                  >
                    {idx + 1}
                  </div>
                );
              })}
            </TightImageStage>
          </ImageFrameShell>
        </div>

        <div
          style={{
            flex: 0.9,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 14,
          }}
        >
          {safePins.map((pin, idx) => {
            const pacing = getItemPacing(idx, safePins.length);
            return (
              <div
                key={idx}
                style={{
                  padding: '14px 18px',
                  borderRadius: 16,
                  background: pacing.isActive ? theme.bgCardElevated : theme.bgCard,
                  border: `${pacing.isActive ? 2.5 : 1.5}px solid ${pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                  boxShadow: pacing.isActive ? `0 0 28px ${theme.accentSoft}, ${theme.shadowCard}` : undefined,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 14,
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [24, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: pacing.isActive ? theme.accentBright : theme.accent,
                    color: theme.textOnAccent,
                    fontSize: 16,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: 2,
                  }}
                >
                  {idx + 1}
                </div>
                <div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: pacing.isActive ? theme.accentBright : theme.textPrimary }}>
                    {pin.label}
                  </div>
                  {pin.desc && (
                    <div style={{ fontSize: 15, color: theme.textSecondary, marginTop: 4, lineHeight: 1.45 }}>
                      {pin.desc}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export interface ComputedImageStepTiming {
  startFrame: number;
  endFrame: number;
  durationFrames: number;
  effectiveSec: number;
}

export interface ImageSequenceSchedule {
  timings: ComputedImageStepTiming[];
  totalSec: number;
  specifiedSumSec: number;
  autoCount: number;
  overflowScaled: boolean;
}

/**
 * 計算多張截圖步驟輪播（image-sequence-steps）的各步驟影格區間（維持聲音先行，不改整幕總長）：
 * - 有填 durationSec > 0 的步驟依實際秒數停留；未填者平分剩餘秒數
 * - 若全部皆有填且總和短於本幕，最後一張延伸停留至結尾
 * - 若總和超過本幕，整體等比縮放塞入本幕總長
 */
export function computeImageSequenceSchedule(
  steps: ImageSequenceStep[],
  durationInFrames: number,
  fps = 30
): ImageSequenceSchedule {
  const safeFps = Math.max(1, fps || 30);
  const safeDur = Math.max(36, durationInFrames || 120);
  const totalSec = safeDur / safeFps;
  const safeSteps = (steps || []).slice(0, 6);
  const count = safeSteps.length;

  if (count === 0) {
    return {
      timings: [],
      totalSec,
      specifiedSumSec: 0,
      autoCount: 0,
      overflowScaled: false,
    };
  }

  const parsedSecs = safeSteps.map((st) => {
    const n = Number(st.durationSec);
    return Number.isFinite(n) && n > 0 ? n : null;
  });

  const specifiedSumSec = parsedSecs.reduce<number>((acc, v) => acc + (v ?? 0), 0);
  const autoCount = parsedSecs.filter((v) => v === null).length;

  let stepSecs: number[];
  let overflowScaled = false;

  if (autoCount === 0) {
    if (specifiedSumSec <= totalSec) {
      stepSecs = parsedSecs.map((v) => v as number);
      // 總和短於本幕時，最後一張自然停留至本幕結束
      stepSecs[count - 1] += totalSec - specifiedSumSec;
    } else {
      const scale = totalSec / specifiedSumSec;
      stepSecs = parsedSecs.map((v) => (v as number) * scale);
      overflowScaled = true;
    }
  } else if (specifiedSumSec < totalSec) {
    const autoSec = (totalSec - specifiedSumSec) / autoCount;
    stepSecs = parsedSecs.map((v) => (v !== null ? v : autoSec));
  } else {
    // 已指定秒數總和已達或超過本幕總長：給未指定步驟保底權重後整體等比縮放
    const fallbackWeight = Math.max(1, totalSec / count);
    const rawWeights = parsedSecs.map((v) => (v !== null ? v : fallbackWeight));
    const weightSum = rawWeights.reduce((a, b) => a + b, 0);
    const scale = totalSec / Math.max(0.001, weightSum);
    stepSecs = rawWeights.map((w) => w * scale);
    overflowScaled = true;
  }

  const timings: ComputedImageStepTiming[] = [];
  let cursorSec = 0;
  for (let i = 0; i < count; i += 1) {
    const startFrame = i === 0 ? 0 : Math.min(safeDur - 1, Math.round(cursorSec * safeFps));
    cursorSec += stepSecs[i];
    const endFrame =
      i === count - 1
        ? safeDur
        : Math.max(startFrame + 1, Math.min(safeDur - (count - 1 - i), Math.round(cursorSec * safeFps)));
    timings.push({
      startFrame,
      endFrame,
      durationFrames: Math.max(1, endFrame - startFrame),
      effectiveSec: (endFrame - startFrame) / safeFps,
    });
  }

  return {
    timings,
    totalSec,
    specifiedSumSec,
    autoCount,
    overflowScaled,
  };
}

export interface CursorWalkthroughSchedule extends ImageSequenceSchedule {
  alignedToSubtitles: boolean;
}

/**
 * 計算滑鼠游標點擊演出（image-cursor-walkthrough）的各步驟切換時間：
 * 1. 若有任一步驟填入 durationSec > 0：扣除進場 introFrames 後，依手動秒數與剩餘平分規則計算（沿用 computeImageSequenceSchedule）。
 * 2. 若全部皆留空（自動模式）且字幕句段數 >= 2：優先將各步驟切換點自動貼齊口播字幕句段開頭，讓游標切換緊貼旁白節奏。
 * 3. 若無可用字幕句段：在有效語音長度內等距切換，最後一步延伸停留至本幕結尾。
 */
export function computeCursorWalkthroughSchedule(
  steps: ImageCursorStep[],
  durationInFrames: number,
  fps = 30,
  subtitles: BeatSubtitleSpan[] = [],
  audioDurationFrames?: number
): CursorWalkthroughSchedule {
  const safeFps = Math.max(1, fps || 30);
  const safeDur = Math.max(36, durationInFrames || 120);
  const introFrames = Math.min(12, Math.floor(safeDur * 0.16));
  const activeSpan = Math.max(18, safeDur - introFrames);
  const safeSteps = (steps || []).slice(0, 6);
  const count = safeSteps.length;

  if (count === 0) {
    return {
      timings: [],
      totalSec: activeSpan / safeFps,
      specifiedSumSec: 0,
      autoCount: 0,
      overflowScaled: false,
      alignedToSubtitles: false,
    };
  }

  const hasManual = safeSteps.some((s) => {
    const n = Number(s.durationSec);
    return Number.isFinite(n) && n > 0;
  });

  if (hasManual) {
    const base = computeImageSequenceSchedule(
      safeSteps.map((s) => ({
        imagePath: '',
        stepTitle: s.label,
        durationSec: s.durationSec,
      })),
      activeSpan,
      safeFps
    );
    return {
      ...base,
      timings: base.timings.map((t, idx) => ({
        startFrame: idx === 0 ? introFrames : introFrames + t.startFrame,
        endFrame: introFrames + t.endFrame,
        durationFrames: t.durationFrames,
        effectiveSec: t.effectiveSec,
      })),
      alignedToSubtitles: false,
    };
  }

  const effectiveAudio = Math.max(
    activeSpan > 30 ? 30 : activeSpan,
    Math.min(safeDur, audioDurationFrames || safeDur)
  );
  const validSubs = (subtitles || []).filter(
    (s) => Number.isFinite(s.startFrame) && s.startFrame >= 0 && s.startFrame < safeDur - 6
  );

  if (count >= 2 && validSubs.length >= 2) {
    const starts: number[] = [introFrames];
    for (let i = 1; i < count; i += 1) {
      const subIdx = Math.min(
        validSubs.length - 1,
        Math.round((i / count) * validSubs.length)
      );
      const raw = Math.max(introFrames + i * 8, validSubs[subIdx].startFrame);
      const maxAllowed = safeDur - (count - i) * 8;
      const prev = starts[i - 1];
      starts.push(Math.min(maxAllowed, Math.max(prev + 8, raw)));
    }
    const timings: ComputedImageStepTiming[] = starts.map((sf, i) => {
      const ef = i === count - 1 ? safeDur : Math.max(sf + 1, starts[i + 1]);
      const df = Math.max(1, ef - sf);
      return {
        startFrame: sf,
        endFrame: ef,
        durationFrames: df,
        effectiveSec: df / safeFps,
      };
    });
    return {
      timings,
      totalSec: activeSpan / safeFps,
      specifiedSumSec: 0,
      autoCount: count,
      overflowScaled: false,
      alignedToSubtitles: true,
    };
  }

  const speechSpan = Math.max(18, effectiveAudio - introFrames);
  const stepSpan = speechSpan / count;
  const timings: ComputedImageStepTiming[] = [];
  for (let i = 0; i < count; i += 1) {
    const sf = i === 0 ? introFrames : Math.round(introFrames + i * stepSpan);
    const ef =
      i === count - 1
        ? safeDur
        : Math.max(sf + 1, Math.round(introFrames + (i + 1) * stepSpan));
    const df = Math.max(1, ef - sf);
    timings.push({
      startFrame: sf,
      endFrame: ef,
      durationFrames: df,
      effectiveSec: df / safeFps,
    });
  }
  return {
    timings,
    totalSec: activeSpan / safeFps,
    specifiedSumSec: 0,
    autoCount: count,
    overflowScaled: false,
    alignedToSubtitles: false,
  };
}

// ============================================================================
// 91. image-sequence-steps — 多張截圖步驟輪播
// ============================================================================
export const ImageSequenceStepsScene: React.FC<{
  heading?: string;
  frameStyle?: ImageFrameStyle;
  defaultTransition?: ImageStepTransition;
  steps: ImageSequenceStep[];
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({ heading, frameStyle = 'macos', defaultTransition = 'fade-zoom', steps = [], durationInFrames, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeDur = Math.max(36, durationInFrames || 120);
  const enterIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const safeSteps = (steps || []).slice(0, 6);
  const renderedSteps: ImageSequenceStep[] =
    safeSteps.length > 0
      ? safeSteps
      : [{ imagePath: '__demo__', stepTitle: '操作步驟示範', caption: '' }];

  const schedule = computeImageSequenceSchedule(renderedSteps, safeDur, fps);
  const clampedFrame = Math.max(0, Math.min(safeDur - 1, frame));

  let activeIdx = 0;
  for (let i = 0; i < schedule.timings.length; i += 1) {
    if (clampedFrame >= schedule.timings[i].startFrame) {
      activeIdx = i;
    }
  }

  const activeTiming = schedule.timings[activeIdx] || {
    startFrame: 0,
    endFrame: safeDur,
    durationFrames: safeDur,
    effectiveSec: safeDur / fps,
  };
  const localFrame = Math.max(0, clampedFrame - activeTiming.startFrame);

  const stepSp = spring({
    frame: localFrame,
    fps,
    config: { damping: 19, stiffness: 145 },
  });
  const linearT = interpolate(localFrame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const activeStep = renderedSteps[activeIdx] || renderedSteps[0];
  const prevIdx = activeIdx > 0 ? activeIdx - 1 : -1;
  const activeTransition: ImageStepTransition =
    activeStep.transition || defaultTransition || 'fade-zoom';
  const isTransitioning = activeIdx > 0 && activeTransition !== 'none' && linearT < 0.999;

  const getLayerStyle = (idx: number): React.CSSProperties => {
    const isAct = idx === activeIdx;
    const isPrev = isTransitioning && idx === prevIdx;

    if (!isAct && !isPrev) {
      return {
        position: 'absolute',
        inset: 0,
        opacity: 0,
        pointerEvents: 'none',
        zIndex: 1,
      };
    }

    if (activeTransition === 'none') {
      return {
        position: 'absolute',
        inset: 0,
        opacity: isAct ? 1 : 0,
        pointerEvents: isAct ? 'auto' : 'none',
        zIndex: isAct ? 2 : 1,
      };
    }

    if (activeTransition === 'crossfade') {
      return {
        position: 'absolute',
        inset: 0,
        opacity: isAct ? (activeIdx === 0 ? 1 : linearT) : 1 - linearT,
        pointerEvents: isAct ? 'auto' : 'none',
        zIndex: isAct ? 2 : 1,
      };
    }

    if (activeTransition === 'slide-left') {
      const enterX = activeIdx === 0 ? 0 : interpolate(stepSp, [0, 1], [100, 0]);
      const exitX = interpolate(stepSp, [0, 1], [0, -32]);
      return {
        position: 'absolute',
        inset: 0,
        opacity: isAct ? (activeIdx === 0 ? 1 : interpolate(linearT, [0, 1], [0.55, 1])) : 1 - linearT,
        transform: `translate3d(${(isAct ? enterX : exitX).toFixed(2)}%, 0, 0)`,
        pointerEvents: isAct ? 'auto' : 'none',
        zIndex: isAct ? 2 : 1,
      };
    }

    if (activeTransition === 'slide-up') {
      const enterY = activeIdx === 0 ? 0 : interpolate(stepSp, [0, 1], [100, 0]);
      const exitY = interpolate(stepSp, [0, 1], [0, -24]);
      return {
        position: 'absolute',
        inset: 0,
        opacity: isAct ? (activeIdx === 0 ? 1 : interpolate(linearT, [0, 1], [0.55, 1])) : 1 - linearT,
        transform: `translate3d(0, ${(isAct ? enterY : exitY).toFixed(2)}%, 0)`,
        pointerEvents: isAct ? 'auto' : 'none',
        zIndex: isAct ? 2 : 1,
      };
    }

    if (activeTransition === 'zoom-in') {
      const enterScale = activeIdx === 0 ? 1 : interpolate(stepSp, [0, 1], [0.84, 1]);
      const exitScale = interpolate(stepSp, [0, 1], [1, 1.08]);
      return {
        position: 'absolute',
        inset: 0,
        opacity: isAct ? (activeIdx === 0 ? 1 : linearT) : 1 - linearT,
        transform: `scale(${(isAct ? enterScale : exitScale).toFixed(4)})`,
        pointerEvents: isAct ? 'auto' : 'none',
        zIndex: isAct ? 2 : 1,
      };
    }

    // 預設 fade-zoom（淡入縮放）
    const enterScale = interpolate(stepSp, [0, 1], [0.97, 1]);
    return {
      position: 'absolute',
      inset: 0,
      opacity: isAct ? interpolate(stepSp, [0, 1], [0.45, 1]) : 1 - linearT,
      transform: isAct ? `scale(${enterScale.toFixed(4)})` : 'scale(1)',
      pointerEvents: isAct ? 'auto' : 'none',
      zIndex: isAct ? 2 : 1,
    };
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '92px 72px 168px',
        gap: 14,
      }}
    >
      <div
        style={{
          width: 1460,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          opacity: enterIn,
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 900, color: theme.textPrimary }}>
          {heading || '多步驟操作流程演進'}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {safeSteps.map((st, idx) => {
            const isAct = idx === activeIdx;
            const isDone = idx < activeIdx;
            return (
              <div
                key={idx}
                style={{
                  padding: '6px 16px',
                  borderRadius: 999,
                  fontSize: 15,
                  fontWeight: 800,
                  background: isAct ? theme.accent : isDone ? theme.accentSoft : theme.bgCard,
                  border: `1.5px solid ${isAct || isDone ? theme.accentBorder : theme.borderSubtle}`,
                  color: isAct ? theme.textOnAccent : isDone ? theme.accentBright : theme.textMuted,
                }}
              >
                STEP 0{idx + 1} · {st.stepTitle}
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          width: 1460,
          flex: 1,
          minHeight: 0,
          opacity: enterIn,
        }}
      >
        <ImageFrameShell
          frameStyle={frameStyle}
          titleBarText={`STEP 0${activeIdx + 1} — ${activeStep.stepTitle}`}
          theme={theme}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* 預先同時掛載所有步驟圖片，僅切換顯示層級與過場樣式，避免播放中途改動 Img src 觸發 delayRender 導致播放器卡死 */}
            {renderedSteps.map((st, idx) => (
              <div key={`${idx}-${st.imagePath}`} style={getLayerStyle(idx)}>
                <Img
                  src={resolveImageSrc(st.imagePath)}
                  pauseWhenLoading={false}
                  onImageError={() => {}}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </div>
            ))}

            {activeStep.caption && (
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  bottom: 18,
                  transform: 'translateX(-50%)',
                  padding: '10px 24px',
                  borderRadius: 999,
                  background: theme.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)',
                  border: `1.5px solid ${theme.accentBorder}`,
                  fontSize: 18,
                  fontWeight: 700,
                  color: theme.textPrimary,
                  whiteSpace: 'nowrap',
                  zIndex: 3,
                }}
              >
                {activeStep.caption}
              </div>
            )}
          </div>
        </ImageFrameShell>
      </div>
    </div>
  );
};

// ============================================================================
// 92. video-clip — 操作錄影短片嵌入演出
// ============================================================================
export const VideoClipScene: React.FC<{
  heading?: string;
  videoPath: string;
  caption?: string;
  frameStyle?: ImageFrameStyle;
  muted?: boolean;
  loop?: boolean;
  startFromSec?: number;
  playbackRate?: number;
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({
  heading,
  videoPath = '',
  caption,
  frameStyle = 'macos',
  muted = true,
  loop = true,
  startFromSec = 0,
  playbackRate = 1,
  durationInFrames,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enterIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const cleanPath = (videoPath || '').trim();
  const isDemo = !cleanPath || cleanPath === '__demo__';
  const resolvedSrc = isDemo ? '' : resolveImageSrc(cleanPath);
  const startFromFrames = Math.max(0, Math.round((Number(startFromSec) || 0) * fps));
  const rate = Math.max(0.5, Math.min(2.5, Number(playbackRate) || 1));

  const videoNode = isDemo ? (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
        color: '#e2e8f0',
      }}
    >
      <div
        style={{
          width: 84,
          height: 84,
          borderRadius: '50%',
          background: theme.accentSoft,
          border: `2.5px solid ${theme.accent}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 34,
          color: theme.accent,
        }}
      >
        ▶
      </div>
      <div style={{ fontSize: 26, fontWeight: 900 }}>操作錄影短片預覽區（MP4 / WebM）</div>
      <div style={{ fontSize: 16, color: '#94a3b8' }}>
        於工作台上傳螢幕錄影檔後，將自動嵌入此視窗播放
      </div>
    </div>
  ) : (
    <OffthreadVideo
      src={resolvedSrc}
      startFrom={startFromFrames}
      playbackRate={rate}
      muted={muted}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        backgroundColor: '#090d16',
      }}
    />
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '92px 72px 168px',
        gap: 14,
      }}
    >
      <div
        style={{
          width: 1460,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          opacity: enterIn,
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 900, color: theme.textPrimary }}>
          {heading || '實機操作錄影示範'}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {rate !== 1 && (
            <span
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                background: theme.accentSoft,
                border: `1.5px solid ${theme.accentBorder}`,
                color: theme.accentBright,
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              {rate}x 播放
            </span>
          )}
          {caption && (
            <span style={{ fontSize: 18, fontWeight: 600, color: theme.textSecondary }}>
              {caption}
            </span>
          )}
        </div>
      </div>

      <div
        style={{
          width: 1460,
          flex: 1,
          minHeight: 0,
          opacity: enterIn,
          transform: `scale(${interpolate(enterIn, [0, 1], [0.96, 1])})`,
        }}
      >
        <ImageFrameShell
          frameStyle={frameStyle}
          titleBarText={caption || heading || 'Screen Recording'}
          theme={theme}
        >
          <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
            {videoNode}
          </div>
        </ImageFrameShell>
      </div>
    </div>
  );
};
