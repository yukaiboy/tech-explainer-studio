import React from 'react';
import { Img, interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';
import { resolveImageSrc } from './ImageExplainBlocks';

// ============================================================================
// 1. lower-third-card（圖影底圖＋新聞／節目級名牌揭曉卡）
// ============================================================================
export const LowerThirdCardScene: React.FC<{
  kicker?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  icon?: IconName;
  imagePath?: string;
  theme: ThemeTokens;
}> = ({ kicker = 'FEATURE SPOTLIGHT', title, subtitle, badge, icon = 'star', imagePath = '', theme }) => {
  const { progress, getItemPacing } = useBeatPacing();

  const barSp = getItemPacing(0, 3, { startRatio: 0.04, endRatio: 0.36, damping: 16, stiffness: 150 }).reveal;
  const cardSp = getItemPacing(1, 3, { startRatio: 0.04, endRatio: 0.36, damping: 15, stiffness: 130 }).reveal;
  const badgeSp = getItemPacing(2, 3, { startRatio: 0.04, endRatio: 0.36, damping: 12, stiffness: 180 }).reveal;
  const bgScale = interpolate(progress, [0, 1], [1.02, 1.09], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        padding: '60px 100px 168px',
      }}
    >
      {/* 滿版背景圖片層（Ken Burns 微幅推鏡＋底部暗角漸層襯托名牌） */}
      <Img
        src={resolveImageSrc(imagePath)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: `scale(${bgScale.toFixed(4)})`,
          transformOrigin: 'center center',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(10,15,28,0.12) 0%, rgba(10,15,28,0.35) 55%, rgba(10,15,28,0.78) 100%)',
          pointerEvents: 'none',
        }}
      />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          alignItems: 'stretch',
          maxWidth: 1180,
          borderRadius: 24,
          overflow: 'hidden',
          background: theme.bgCardElevated,
          border: `2px solid ${theme.accentBorder}`,
          boxShadow: `0 28px 72px rgba(0,0,0,0.55), 0 0 36px ${theme.accentSoft}`,
          opacity: cardSp,
          transform: `translateX(${interpolate(cardSp, [0, 1], [-80, 0])}px)`,
        }}
      >
        <div
          style={{
            width: 14,
            background: theme.accent,
            transform: `scaleY(${barSp})`,
            transformOrigin: 'bottom',
          }}
        />
        <div
          style={{
            padding: '32px 42px',
            display: 'flex',
            alignItems: 'center',
            gap: 28,
          }}
        >
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 20,
              background: theme.accentSoft,
              border: `2px solid ${theme.accentBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <IconResolver name={icon} size={38} color={theme.accentBright} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  letterSpacing: 2,
                  color: theme.accentBright,
                }}
              >
                {kicker}
              </span>
              {badge && (
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: theme.accent,
                    color: theme.textOnAccent,
                    transform: `scale(${badgeSp})`,
                  }}
                >
                  {badge}
                </span>
              )}
            </div>
            <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, lineHeight: 1.15 }}>
              {title}
            </div>
            {subtitle && (
              <div style={{ fontSize: 24, fontWeight: 600, color: theme.textSecondary, lineHeight: 1.4 }}>
                {subtitle}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. flip-card-reveal（3D 翻轉揭曉卡片）
// ============================================================================
export const FlipCardRevealScene: React.FC<{
  heading?: string;
  frontBadge?: string;
  frontTitle: string;
  frontDesc?: string;
  backBadge?: string;
  backTitle: string;
  backDesc?: string;
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({
  heading,
  frontBadge = '常見疑問',
  frontTitle,
  frontDesc,
  backBadge = '核心解答',
  backTitle,
  backDesc,
  durationInFrames,
  theme,
}) => {
  const { frame, fps, isPreview, getItemDelay } = useBeatPacing();
  void durationInFrames;

  const enterSp = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const flipStart = getItemDelay(1, 2, { startRatio: 0.05, endRatio: 0.48 });
  const flipSp = isPreview
    ? 1
    : spring({
        frame: Math.max(0, frame - flipStart),
        fps,
        config: { damping: 14, stiffness: 110 },
      });
  const angle = interpolate(flipSp, [0, 1], [0, 180]);
  const showBack = angle >= 90;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 90px',
        gap: 28,
      }}
    >
      {heading && (
        <div style={{ fontSize: 38, fontWeight: 800, color: theme.textPrimary, opacity: enterSp }}>
          {heading}
        </div>
      )}
      <div
        style={{
          width: 980,
          minHeight: 380,
          perspective: 1600,
          opacity: enterSp,
          transform: `scale(${interpolate(enterSp, [0, 1], [0.92, 1])})`,
        }}
      >
        <div
          style={{
            width: '100%',
            minHeight: 380,
            borderRadius: 28,
            padding: '48px 56px',
            background: showBack ? theme.bgCardElevated : theme.bgCard,
            border: `2.5px solid ${showBack ? theme.accent : theme.borderSubtle}`,
            boxShadow: showBack
              ? `0 28px 70px rgba(0,0,0,0.45), 0 0 42px ${theme.accentSoft}`
              : theme.shadowCard,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: 20,
            transform: `rotateY(${showBack ? angle - 180 : angle}deg)`,
          }}
        >
          <span
            style={{
              fontSize: 18,
              fontWeight: 800,
              padding: '6px 18px',
              borderRadius: 999,
              background: showBack ? theme.accent : theme.bgCardElevated,
              color: showBack ? theme.textOnAccent : theme.textMuted,
              border: `1px solid ${showBack ? theme.accent : theme.borderSubtle}`,
            }}
          >
            {showBack ? backBadge : frontBadge}
          </span>
          <div style={{ fontSize: 52, fontWeight: 900, color: theme.textPrimary, lineHeight: 1.2 }}>
            {showBack ? backTitle : frontTitle}
          </div>
          {(showBack ? backDesc : frontDesc) && (
            <div style={{ fontSize: 26, fontWeight: 600, color: theme.textSecondary, lineHeight: 1.5, maxWidth: 820 }}>
              {showBack ? backDesc : frontDesc}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. marquee-ribbon（雙向跑馬燈關鍵字緞帶）
// ============================================================================
export const MarqueeRibbonScene: React.FC<{
  heading?: string;
  centerHighlight?: string;
  topItems: string[];
  bottomItems?: string[];
  theme: ThemeTokens;
}> = ({ heading, centerHighlight, topItems, bottomItems = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const enterSp = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const topTrackPacing = getItemPacing(0, 3, { startRatio: 0.05, endRatio: 0.48 });
  const centerPacing = getItemPacing(1, 3, { startRatio: 0.05, endRatio: 0.48, activeScale: 1.05 });
  const bottomTrackPacing = getItemPacing(2, 3, { startRatio: 0.05, endRatio: 0.48 });

  const row1 = topItems.length > 0 ? topItems : ['TypeScript', 'Remotion', 'FastAPI', 'React'];
  const row2 = bottomItems.length > 0 ? bottomItems : row1.slice().reverse();

  const shift1 = isPreview ? 0 : -((frame * 2.2) % 900);
  const shift2 = isPreview ? -240 : ((frame * 1.9) % 900) - 450;

  const renderTrack = (items: string[], offsetPx: number, accentRow: boolean) => {
    const repeated = [...items, ...items, ...items, ...items];
    return (
      <div style={{ width: '100%', overflow: 'hidden', padding: '10px 0' }}>
        <div
          style={{
            display: 'flex',
            gap: 20,
            whiteSpace: 'nowrap',
            transform: `translateX(${offsetPx}px)`,
          }}
        >
          {repeated.map((label, idx) => (
            <div
              key={idx}
              style={{
                padding: '16px 32px',
                borderRadius: 18,
                background: accentRow && idx % 3 === 0 ? theme.accentSoft : theme.bgCardElevated,
                border: `2px solid ${accentRow && idx % 3 === 0 ? theme.accentBorder : theme.borderSubtle}`,
                fontSize: 26,
                fontWeight: 800,
                color: accentRow && idx % 3 === 0 ? theme.accentBright : theme.textPrimary,
                flexShrink: 0,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    );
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
        gap: 32,
        opacity: enterSp,
      }}
    >
      {heading && (
        <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>
          {heading}
        </div>
      )}
      <div style={{ width: '100%', opacity: topTrackPacing.opacity }}>
        {renderTrack(row1, shift1, true)}
      </div>
      {centerHighlight && (
        <div
          style={{
            padding: '18px 48px',
            borderRadius: 999,
            background: theme.accent,
            color: theme.textOnAccent,
            fontSize: 38,
            fontWeight: 900,
            boxShadow: `0 16px 48px ${theme.accentSoft}`,
            opacity: centerPacing.opacity,
            transform: `scale(${interpolate(centerPacing.reveal, [0, 1], [0.88, 1]) * centerPacing.focusScale})`,
          }}
        >
          {centerHighlight}
        </div>
      )}
      <div style={{ width: '100%', opacity: bottomTrackPacing.opacity }}>
        {renderTrack(row2, shift2, false)}
      </div>
    </div>
  );
};

// ============================================================================
// 4. countdown-timer-hook（動態倒數／極速計時開場）
// ============================================================================
export const CountdownTimerHookScene: React.FC<{
  kicker?: string;
  fromNum: number;
  toNum: number;
  unit?: string;
  headline: string;
  subline?: string;
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({
  kicker = 'SPEED BENCHMARK',
  fromNum,
  toNum,
  unit = 's',
  headline,
  subline,
  durationInFrames,
  theme,
}) => {
  const { frame, fps, isPreview, rangeProgress } = useBeatPacing();
  void durationInFrames;

  const enterSp = isPreview ? 1 : spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
  const countProgress = rangeProgress(0.06, 0.72);
  const eased = 1 - Math.pow(1 - countProgress, 3);
  const currentVal = fromNum + (toNum - fromNum) * eased;
  const formatted =
    Number.isInteger(fromNum) && Number.isInteger(toNum)
      ? Math.round(currentVal).toString()
      : currentVal.toFixed(1);
  const headlineIn = rangeProgress(0.18, 0.42);
  const sublineIn = rangeProgress(0.38, 0.62);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 100px',
        gap: 20,
        textAlign: 'center',
        opacity: enterSp,
      }}
    >
      <div
        style={{
          fontSize: 18,
          fontWeight: 800,
          letterSpacing: 3,
          color: theme.accentBright,
          padding: '6px 18px',
          borderRadius: 999,
          background: theme.accentSoft,
          border: `1.5px solid ${theme.accentBorder}`,
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          fontSize: 160,
          fontWeight: 900,
          lineHeight: 1,
          color: theme.accentBright,
          fontVariantNumeric: 'tabular-nums',
          textShadow: `0 12px 48px ${theme.accentSoft}`,
        }}
      >
        {formatted}
        <span style={{ fontSize: 64, marginLeft: 8, color: theme.textSecondary }}>{unit}</span>
      </div>
      <div
        style={{
          fontSize: 52,
          fontWeight: 900,
          color: theme.textPrimary,
          maxWidth: 1100,
          opacity: headlineIn,
          transform: `translateY(${interpolate(headlineIn, [0, 1], [16, 0])}px)`,
        }}
      >
        {headline}
      </div>
      {subline && (
        <div
          style={{
            fontSize: 26,
            fontWeight: 600,
            color: theme.textSecondary,
            maxWidth: 960,
            opacity: sublineIn,
            transform: `translateY(${interpolate(sublineIn, [0, 1], [14, 0])}px)`,
          }}
        >
          {subline}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 5. circular-progress-rings（多指標進度圓環群）
// ============================================================================
export const CircularProgressRingsScene: React.FC<{
  heading?: string;
  rings: Array<{
    label: string;
    value: number;
    unit?: string;
    desc?: string;
    highlight?: boolean;
  }>;
  theme: ThemeTokens;
}> = ({ heading, rings, theme }) => {
  const { getItemPacing } = useBeatPacing();
  const safeRings = rings.slice(0, 4);
  const r = 74;
  const circ = 2 * Math.PI * r;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 80px',
        gap: 36,
      }}
    >
      {heading && (
        <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      )}
      <div style={{ display: 'flex', gap: 32, justifyContent: 'center', flexWrap: 'wrap' }}>
        {safeRings.map((ring, idx) => {
          const pacing = getItemPacing(idx, safeRings.length, {
            startRatio: 0.06,
            endRatio: 0.74,
            damping: 16,
            stiffness: 120,
            activeScale: 1.04,
          });
          const sp = pacing.reveal;
          const isFocus = pacing.isActive;
          const pct = Math.max(0, Math.min(100, Number(ring.value) || 0));
          const dashOffset = circ * (1 - (pct / 100) * sp);
          const strokeColor = ring.highlight || isFocus ? theme.accentBright : theme.accent;

          return (
            <div
              key={idx}
              style={{
                width: 280,
                padding: '28px 22px',
                borderRadius: 24,
                background: theme.bgCardElevated,
                border: `2px solid ${isFocus ? theme.accentBright : ring.highlight ? theme.accentBorder : theme.borderSubtle}`,
                boxShadow: isFocus ? `0 18px 44px ${theme.accentSoft}` : theme.shadowCard,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(sp, [0, 1], [24, 0])}px) scale(${pacing.focusScale})`,
              }}
            >
              <div style={{ position: 'relative', width: 176, height: 176 }}>
                <svg width="176" height="176" viewBox="0 0 176 176">
                  <circle
                    cx="88"
                    cy="88"
                    r={r}
                    fill="none"
                    stroke={theme.borderSubtle}
                    strokeWidth="16"
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r={r}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="16"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 88 88)"
                  />
                </svg>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 38,
                    fontWeight: 900,
                    color: theme.textPrimary,
                  }}
                >
                  {Math.round(pct * sp)}
                  <span style={{ fontSize: 22, color: theme.textMuted }}>{ring.unit ?? '%'}</span>
                </div>
              </div>
              <div style={{ fontSize: 24, fontWeight: 800, color: theme.textPrimary, textAlign: 'center' }}>
                {ring.label}
              </div>
              {ring.desc && (
                <div style={{ fontSize: 16, color: theme.textSecondary, textAlign: 'center' }}>
                  {ring.desc}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 6. progress-bar-race（動態橫條進度競賽）
// ============================================================================
export const ProgressBarRaceScene: React.FC<{
  heading?: string;
  unit?: string;
  items: Array<{
    label: string;
    value: number;
    maxValue?: number;
    badge?: string;
    highlight?: boolean;
  }>;
  theme: ThemeTokens;
}> = ({ heading, unit = '%', items, theme }) => {
  const { getItemPacing } = useBeatPacing();
  const safeItems = items.slice(0, 6);
  const globalMax = Math.max(
    1,
    ...safeItems.map((it) => Math.max(Number(it.maxValue) || 0, Number(it.value) || 0))
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '48px 120px',
        gap: 24,
      }}
    >
      {heading && (
        <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary, marginBottom: 6 }}>
          {heading}
        </div>
      )}
      {safeItems.map((item, idx) => {
        const pacing = getItemPacing(idx, safeItems.length, {
          startRatio: 0.06,
          endRatio: 0.76,
          damping: 16,
          stiffness: 115,
          activeScale: 1.025,
        });
        const sp = pacing.reveal;
        const isHi = Boolean(item.highlight) || pacing.isActive;
        const maxV = item.maxValue && item.maxValue > 0 ? item.maxValue : globalMax;
        const pct = Math.max(0, Math.min(100, (item.value / maxV) * 100));

        return (
          <div
            key={idx}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              opacity: pacing.opacity,
              transform: `scale(${pacing.focusScale})`,
              transformOrigin: 'left center',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 24, fontWeight: 800, color: isHi ? theme.accentBright : theme.textPrimary }}>
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: 999,
                      background: isHi ? theme.accent : theme.bgCardElevated,
                      color: isHi ? theme.textOnAccent : theme.textMuted,
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
              <span style={{ fontSize: 24, fontWeight: 900, color: isHi ? theme.accentBright : theme.textSecondary }}>
                {Math.round(item.value * sp)}
                {unit}
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: 26,
                borderRadius: 999,
                background: theme.bgCard,
                border: `1.5px solid ${pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${pct * sp}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: isHi ? theme.accentBright : theme.accent,
                  boxShadow: pacing.isActive ? `0 0 20px ${theme.accentSoft}` : 'none',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// 7. area-stack-chart（多系列漸層堆疊面積圖）
// ============================================================================
export const AreaStackChartScene: React.FC<{
  heading?: string;
  unit?: string;
  labels: string[];
  series: Array<{ name: string; values: number[]; highlight?: boolean }>;
  theme: ThemeTokens;
}> = ({ heading, unit = '', labels, series, theme }) => {
  const { rangeProgress, getItemPacing } = useBeatPacing();
  const revealSp = rangeProgress(0.06, 0.78);

  const safeLabels = labels.length > 1 ? labels : ['Q1', 'Q2', 'Q3', 'Q4'];
  const nPts = safeLabels.length;
  const labelPacings = safeLabels.map((_, i) =>
    getItemPacing(i, nPts, { startRatio: 0.06, endRatio: 0.78 })
  );
  const safeSeries = series.slice(0, 3);
  const maxVal = Math.max(
    1,
    ...safeSeries.flatMap((s) => s.values.slice(0, nPts).map((v) => Number(v) || 0))
  );

  const W = 1220;
  const H = 380;
  const padX = 50;
  const padY = 30;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;

  const colors = [theme.accentBright, theme.accent, '#38bdf8'];

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '44px 90px',
        gap: 22,
      }}
    >
      <div style={{ width: W, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 38, fontWeight: 900, color: theme.textPrimary }}>
          {heading || '趨勢變化面積圖'}
        </div>
        <div style={{ display: 'flex', gap: 18 }}>
          {safeSeries.map((s, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 18, fontWeight: 700, color: theme.textSecondary }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: colors[idx % colors.length] }} />
              {s.name}
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          width: W,
          padding: 24,
          borderRadius: 24,
          background: theme.bgCardElevated,
          border: `2px solid ${theme.borderSubtle}`,
        }}
      >
        <svg width={W - 48} height={H} viewBox={`0 0 ${W} ${H}`}>
          <defs>
            <clipPath id="area-reveal-clip">
              <rect x="0" y="0" width={W * revealSp} height={H} />
            </clipPath>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((r, i) => (
            <line
              key={i}
              x1={padX}
              x2={W - padX}
              y1={padY + innerH * (1 - r)}
              y2={padY + innerH * (1 - r)}
              stroke={theme.borderSubtle}
              strokeDasharray="6 6"
            />
          ))}
          <g clipPath="url(#area-reveal-clip)">
            {safeSeries.map((s, sIdx) => {
              const pts = safeLabels.map((_, i) => {
                const v = Number(s.values[i] ?? s.values[s.values.length - 1] ?? 0);
                const x = padX + (innerW * i) / Math.max(1, nPts - 1);
                const y = padY + innerH * (1 - v / maxVal);
                return { x, y, v };
              });
              const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
              const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padY + innerH} L ${pts[0].x} ${padY + innerH} Z`;
              const col = colors[sIdx % colors.length];
              return (
                <g key={sIdx}>
                  <path d={areaPath} fill={col} fillOpacity={0.18} />
                  <path d={linePath} fill="none" stroke={col} strokeWidth={4} strokeLinejoin="round" />
                  {pts.map((p, i) => {
                    const isFocus = labelPacings[i]?.isActive;
                    return (
                      <g key={i}>
                        {isFocus && (
                          <circle cx={p.x} cy={p.y} r={14} fill={col} fillOpacity={0.22} />
                        )}
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isFocus ? 8 : 6}
                          fill={col}
                          stroke={theme.bgCardElevated}
                          strokeWidth={2.5}
                        />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
          {safeLabels.map((lbl, i) => {
            const x = padX + (innerW * i) / Math.max(1, nPts - 1);
            const isFocus = labelPacings[i]?.isActive;
            return (
              <text
                key={i}
                x={x}
                y={H - 4}
                textAnchor="middle"
                fill={isFocus ? theme.accentBright : theme.textMuted}
                fontSize={isFocus ? '20' : '18'}
                fontWeight={isFocus ? '900' : '700'}
              >
                {lbl}
              </text>
            );
          })}
        </svg>
        {unit && (
          <div style={{ textAlign: 'right', fontSize: 14, color: theme.textMuted }}>單位：{unit}</div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 8. animated-checklist（逐條打勾彈出清單）
// ============================================================================
export const AnimatedChecklistScene: React.FC<{
  heading?: string;
  badge?: string;
  items: Array<{ text: string; note?: string; checked?: boolean }>;
  theme: ThemeTokens;
}> = ({ heading, badge = 'CHECKLIST', items, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const safeItems = items.slice(0, 6);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 120px',
        gap: 20,
      }}
    >
      <div style={{ width: 1120, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>
          {heading || '執行檢查清單'}
        </div>
        <span
          style={{
            fontSize: 15,
            fontWeight: 800,
            padding: '5px 14px',
            borderRadius: 999,
            background: theme.accentSoft,
            color: theme.accentBright,
            border: `1.5px solid ${theme.accentBorder}`,
          }}
        >
          {badge}
        </span>
      </div>
      <div style={{ width: 1120, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {safeItems.map((it, idx) => {
          const pacing = getItemPacing(idx, safeItems.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 14,
            stiffness: 150,
            activeScale: 1.025,
          });
          const sp = pacing.reveal;
          const checkSp = isPreview
            ? 1
            : spring({
                frame: Math.max(0, frame - pacing.enterFrame - 6),
                fps,
                config: { damping: 10, stiffness: 220 },
              });
          const isChecked = it.checked !== false;

          return (
            <div
              key={idx}
              style={{
                padding: '18px 24px',
                borderRadius: 18,
                background: theme.bgCardElevated,
                border: `2px solid ${pacing.isActive ? theme.accentBright : isChecked ? theme.accentBorder : theme.borderSubtle}`,
                boxShadow: pacing.isActive ? `0 12px 32px ${theme.accentSoft}` : 'none',
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                opacity: pacing.opacity,
                transform: `translateX(${interpolate(sp, [0, 1], [-36, 0])}px) scale(${pacing.focusScale})`,
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: isChecked ? theme.accent : theme.bgCard,
                  border: `2px solid ${isChecked ? theme.accent : theme.borderSubtle}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: `scale(${isChecked ? checkSp : 1})`,
                  flexShrink: 0,
                }}
              >
                <IconResolver
                  name={isChecked ? 'check' : 'help'}
                  size={22}
                  color={isChecked ? theme.textOnAccent : theme.textMuted}
                />
              </div>
              <div style={{ flex: 1, fontSize: 26, fontWeight: 800, color: theme.textPrimary }}>
                {it.text}
              </div>
              {it.note && (
                <div style={{ fontSize: 18, fontWeight: 600, color: theme.textSecondary }}>
                  {it.note}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 9. bubble-pop-callout（氣泡彈跳關鍵詞提示）
// ============================================================================
export const BubblePopCalloutScene: React.FC<{
  kicker?: string;
  mainWord: string;
  bubbles: Array<{ text: string; icon?: IconName; highlight?: boolean }>;
  subline?: string;
  theme: ThemeTokens;
}> = ({ kicker, mainWord, bubbles, subline, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const mainSp = isPreview ? 1 : spring({ frame, fps, config: { damping: 14, stiffness: 150 } });
  const visibleBubbles = bubbles.slice(0, 6);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 100px',
        gap: 28,
        textAlign: 'center',
      }}
    >
      {kicker && (
        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 2.5, color: theme.accentBright }}>
          {kicker}
        </div>
      )}
      <div
        style={{
          fontSize: 78,
          fontWeight: 900,
          color: theme.textPrimary,
          opacity: mainSp,
          transform: `scale(${interpolate(mainSp, [0, 1], [0.85, 1])})`,
        }}
      >
        {mainWord}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, justifyContent: 'center', maxWidth: 1120 }}>
        {visibleBubbles.map((b, idx) => {
          const pacing = getItemPacing(idx, visibleBubbles.length, {
            startRatio: 0.08,
            endRatio: 0.74,
            damping: 11,
            stiffness: 190,
            activeScale: 1.07,
          });
          const sp = pacing.reveal;
          const isEmph = Boolean(b.highlight) || pacing.isActive;
          const bob = isPreview ? 0 : Math.sin((frame / fps) * 2.4 + idx) * 5;
          return (
            <div
              key={idx}
              style={{
                padding: '16px 28px',
                borderRadius: 999,
                background: isEmph ? theme.accent : theme.bgCardElevated,
                border: `2px solid ${isEmph ? theme.accentBright : theme.accentBorder}`,
                color: isEmph ? theme.textOnAccent : theme.textPrimary,
                fontSize: 26,
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                boxShadow: isEmph ? `0 12px 32px ${theme.accentSoft}` : theme.shadowCard,
                opacity: pacing.opacity,
                transform: `scale(${sp * pacing.focusScale}) translateY(${bob}px)`,
              }}
            >
              {b.icon && (
                <IconResolver
                  name={b.icon}
                  size={22}
                  color={isEmph ? theme.textOnAccent : theme.accentBright}
                />
              )}
              {b.text}
            </div>
          );
        })}
      </div>
      {subline && (
        <div style={{ fontSize: 24, fontWeight: 600, color: theme.textSecondary, maxWidth: 920 }}>
          {subline}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 10. split-flap-board（機械翻牌式大字切換板）
// ============================================================================
export const SplitFlapBoardScene: React.FC<{
  heading?: string;
  fromText: string;
  toText: string;
  tag?: string;
  subline?: string;
  durationInFrames: number;
  theme: ThemeTokens;
}> = ({ heading, fromText, toText, tag = 'UPGRADE', subline, durationInFrames, theme }) => {
  const { frame, fps, isPreview, getItemDelay } = useBeatPacing();
  void durationInFrames;
  const enterSp = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const flapAt = getItemDelay(1, 2, { startRatio: 0.05, endRatio: 0.46 });
  const flapSp = isPreview
    ? 1
    : spring({
        frame: Math.max(0, frame - flapAt),
        fps,
        config: { damping: 12, stiffness: 170 },
      });
  const showTo = flapSp >= 0.45;
  const tilt = interpolate(flapSp, [0, 0.5, 1], [0, -75, 0]);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '48px 100px',
        gap: 26,
        textAlign: 'center',
        opacity: enterSp,
      }}
    >
      {heading && (
        <div style={{ fontSize: 34, fontWeight: 800, color: theme.textSecondary }}>{heading}</div>
      )}
      <div
        style={{
          padding: '44px 72px',
          borderRadius: 26,
          background: '#0f172a',
          border: `3px solid ${showTo ? theme.accentBright : theme.borderSubtle}`,
          boxShadow: showTo ? `0 24px 72px ${theme.accentSoft}` : theme.shadowCard,
          perspective: 1200,
          transform: `rotateX(${tilt}deg)`,
          minWidth: 760,
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 16,
            right: 16,
            top: '50%',
            height: 2,
            background: 'rgba(255,255,255,0.12)',
          }}
        />
        <div
          style={{
            fontSize: 82,
            fontWeight: 900,
            letterSpacing: 3,
            color: showTo ? theme.accentBright : '#94a3b8',
            fontFamily: 'var(--font-mono)',
          }}
        >
          {showTo ? toText : fromText}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <span
          style={{
            fontSize: 15,
            fontWeight: 800,
            padding: '5px 14px',
            borderRadius: 999,
            background: theme.accentSoft,
            color: theme.accentBright,
            border: `1.5px solid ${theme.accentBorder}`,
          }}
        >
          {tag}
        </span>
        {subline && (
          <span style={{ fontSize: 24, fontWeight: 700, color: theme.textPrimary }}>{subline}</span>
        )}
      </div>
    </div>
  );
};
