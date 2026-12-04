import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { ImageSpotlightFocus } from '../../types/episode';
import { IconName, IconResolver } from '../IconResolver';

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

function resolveImageSrc(imagePath: string): string {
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
  focuses: ImageSpotlightFocus[];
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({ heading, imagePath, caption, zoomScale = 1.45, focuses, durationInFrames, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeFocuses = (focuses || []).map(clampFocus);
  const hasFocuses = safeFocuses.length > 0;
  const maxZoom = Math.max(1.0, Math.min(2.4, Number(zoomScale) || 1.45));

  // 前 14 格先顯示全景，之後均分剩餘時間輪播各焦點區域
  const introFrames = Math.min(14, Math.floor(durationInFrames * 0.2));
  const focusCount = safeFocuses.length;
  const perFocusFrames =
    focusCount > 0 ? Math.max(18, (durationInFrames - introFrames) / focusCount) : durationInFrames;

  let activeIdx = -1;
  let localFocusFrame = 0;
  if (hasFocuses && frame >= introFrames) {
    activeIdx = Math.min(
      focusCount - 1,
      Math.floor((frame - introFrames) / perFocusFrames)
    );
    localFocusFrame = frame - introFrames - activeIdx * perFocusFrames;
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

  const enterIn = spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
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
                      border: `1.5px solid ${isActive ? theme.accentBright : theme.borderSubtle}`,
                      color: isActive ? theme.accentBright : theme.textMuted,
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
          boxShadow: theme.isLight ? theme.shadowCard : '0 24px 64px rgba(0,0,0,0.55)',
          opacity: enterIn,
          transform: `scale(${interpolate(enterIn, [0, 1], [0.96, 1])})`,
        }}
      >
        {/* 居中外框 */}
        <div
          style={{
            width: '100%',
            height: '100%',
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
  points: Array<{
    title: string;
    desc?: string;
    icon?: IconName;
    highlight?: boolean;
  }>;
  theme: ThemeTokens;
}> = ({ heading, imagePath, imageCaption, badge, layout = 'left', points, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const imgIn = spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const headIn = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 130 } });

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
          boxShadow: theme.isLight ? theme.shadowCard : `0 22px 54px rgba(0,0,0,0.48), 0 0 32px ${theme.accentSoft}`,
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
        {(points || []).map((pt, idx) => {
          const itemIn = spring({
            frame: Math.max(0, frame - 12 - idx * 10),
            fps,
            config: { damping: 16, stiffness: 135 },
          });
          const hl = Boolean(pt.highlight);
          return (
            <div
              key={`${pt.title}-${idx}`}
              style={{
                padding: '16px 20px',
                borderRadius: 16,
                background: hl ? theme.accentSoft : theme.bgCard,
                border: `1.5px solid ${hl ? theme.accentBorder : theme.borderSubtle}`,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 14,
                opacity: itemIn,
                transform: `translateX(${interpolate(itemIn, [0, 1], [layout === 'left' ? 24 : -24, 0])}px)`,
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  background: hl ? theme.accentSoft : theme.bgCardElevated,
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
                  color={hl ? theme.accentBright : theme.textSecondary}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: 21, fontWeight: 800, color: theme.textPrimary }}>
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
