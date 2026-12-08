import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

export interface BarChartItem {
  label: string;
  value: number;
  sublabel?: string;
  highlight?: boolean;
}

export const BarChartScene: React.FC<{
  heading: string;
  unit?: string;
  bars: BarChartItem[];
  theme: ThemeTokens;
}> = ({ heading, unit = '', bars, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const visibleBars = bars.slice(0, 6);
  const maxVal = Math.max(1, ...visibleBars.map((b) => Math.abs(b.value)));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 38,
        paddingBottom: 46,
      }}
    >
      <div
        style={{
          fontSize: 42,
          fontWeight: 900,
          color: theme.textPrimary,
          opacity: headIn,
          transform: `translateY(${interpolate(headIn, [0, 1], [-18, 0])}px)`,
          letterSpacing: '0.02em',
        }}
      >
        {heading}
      </div>

      <div
        style={{
          width: 1240,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          padding: '38px 48px',
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
          boxShadow: theme.shadowCard,
        }}
      >
        {visibleBars.map((bar, idx) => {
          const pacing = getItemPacing(idx, visibleBars.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 15,
            stiffness: 120,
            activeScale: 1.025,
          });
          const itemIn = pacing.reveal;
          const isEmphasized = Boolean(bar.highlight) || pacing.isActive;
          const ratio = Math.max(0.06, Math.min(1, Math.abs(bar.value) / maxVal));
          const displayNum =
            Number.isInteger(bar.value)
              ? Math.round(bar.value * itemIn)
              : (bar.value * itemIn).toFixed(1);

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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span
                    style={{
                      fontSize: 25,
                      fontWeight: 800,
                      color: isEmphasized ? theme.accentBright : theme.textPrimary,
                    }}
                  >
                    {bar.label}
                  </span>
                  {bar.sublabel && (
                    <span style={{ fontSize: 18, color: theme.textMuted }}>{bar.sublabel}</span>
                  )}
                </div>
                <span
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 28,
                    fontWeight: 900,
                    color: isEmphasized ? theme.accentBright : theme.textSecondary,
                  }}
                >
                  {displayNum}
                  {unit}
                </span>
              </div>

              <div
                style={{
                  width: '100%',
                  height: 28,
                  borderRadius: 999,
                  background: theme.surfaceMuted,
                  overflow: 'hidden',
                  padding: 3,
                  boxShadow: pacing.isActive ? `0 0 0 1.5px ${theme.accentBorder}` : 'none',
                }}
              >
                <div
                  style={{
                    width: `${ratio * 100 * itemIn}%`,
                    height: '100%',
                    borderRadius: 999,
                    background: isEmphasized
                      ? `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`
                      : theme.isLight
                        ? 'linear-gradient(90deg, rgba(82, 80, 81, 0.35), rgba(82, 80, 81, 0.55))'
                        : 'linear-gradient(90deg, rgba(255,255,255,0.22), rgba(255,255,255,0.42))',
                    boxShadow: isEmphasized ? `0 0 22px ${theme.accentSoft}` : 'none',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface StatMetricItem {
  value: string;
  label: string;
  trend?: string;
  icon: IconName;
  highlight?: boolean;
}

function animateMetricString(raw: string, progress: number): string {
  const m = raw.match(/^([^0-9+-]*)([+-]?\d+(?:\.\d+)?)(.*)$/);
  if (!m) return raw;
  const [, prefix, numStr, suffix] = m;
  const target = parseFloat(numStr);
  if (Number.isNaN(target)) return raw;
  const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
  const cur = (target * progress).toFixed(decimals);
  const sign = numStr.startsWith('+') ? '+' : '';
  return `${prefix}${sign}${cur}${suffix}`;
}

export const StatCounterScene: React.FC<{
  heading?: string;
  stats: StatMetricItem[];
  theme: ThemeTokens;
}> = ({ heading, stats, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const list = stats.slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 44,
        paddingBottom: 46,
      }}
    >
      {heading && (
        <div
          style={{
            fontSize: 42,
            fontWeight: 900,
            color: theme.textPrimary,
            opacity: headIn,
          }}
        >
          {heading}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(2, list.length)}, minmax(280px, 340px))`,
          gap: 28,
        }}
      >
        {list.map((st, idx) => {
          const pacing = getItemPacing(idx, list.length, {
            startRatio: 0.06,
            endRatio: 0.74,
            damping: 14,
            stiffness: 130,
            activeScale: 1.04,
          });
          const cardIn = pacing.reveal;
          const isHi = (st.highlight ?? idx === 0) || pacing.isActive;

          return (
            <div
              key={idx}
              style={{
                background: isHi ? theme.bgCardElevated : theme.bgCard,
                border: `2px solid ${pacing.isActive ? theme.accentBright : isHi ? theme.accent : theme.borderSubtle}`,
                borderRadius: 24,
                padding: '36px 28px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 16,
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(cardIn, [0, 1], [28, 0])}px) scale(${interpolate(cardIn, [0, 1], [0.92, 1]) * pacing.focusScale})`,
                boxShadow: isHi
                  ? (theme.isLight ? theme.shadowCard : `0 20px 55px rgba(0,0,0,0.5), 0 0 36px ${theme.accentSoft}`)
                  : theme.shadowCard,
              }}
            >
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 18,
                  background: isHi ? theme.accentSoft : theme.surfaceMuted,
                  color: isHi ? theme.accentBright : theme.textSecondary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconResolver name={st.icon} size={32} />
              </div>

              <div
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 58,
                  fontWeight: 900,
                  color: isHi ? theme.accentBright : theme.textPrimary,
                  lineHeight: 1.05,
                }}
              >
                {animateMetricString(st.value, cardIn)}
              </div>

              <div style={{ fontSize: 23, fontWeight: 700, color: theme.textSecondary }}>
                {st.label}
              </div>

              {st.trend && (
                <div
                  style={{
                    padding: '6px 16px',
                    borderRadius: 999,
                    background: theme.successSoft,
                    color: theme.success,
                    fontSize: 17,
                    fontWeight: 800,
                  }}
                >
                  {st.trend}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface DonutSegmentItem {
  label: string;
  value: number;
  desc?: string;
  highlight?: boolean;
}

export const DonutChartScene: React.FC<{
  heading: string;
  centerValue: string;
  centerLabel: string;
  segments: DonutSegmentItem[];
  theme: ThemeTokens;
}> = ({ heading, centerValue, centerLabel, segments, theme }) => {
  const { rangeProgress, getItemPacing } = useBeatPacing();
  const sweep = rangeProgress(0.06, 0.78);

  const items = segments.slice(0, 5);
  const itemPacings = items.map((_, i) =>
    getItemPacing(i, items.length, {
      startRatio: 0.06,
      endRatio: 0.76,
      damping: 15,
      stiffness: 135,
      activeScale: 1.03,
    })
  );
  const total = Math.max(1, items.reduce((acc, s) => acc + Math.max(0.1, s.value), 0));
  const radius = 148;
  const circumference = 2 * Math.PI * radius;
  const palette = [
    theme.accent,
    theme.accentBright,
    theme.success,
    '#38BDF8',
    '#A855F7',
  ];

  let accOffset = 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 36,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 76 }}>
        {/* 左側圓環 SVG */}
        <div style={{ position: 'relative', width: 380, height: 380 }}>
          <svg width={380} height={380} viewBox="0 0 380 380" style={{ transform: 'rotate(-90deg)' }}>
            <circle
              cx={190}
              cy={190}
              r={radius}
              fill="none"
              stroke={theme.borderSubtle}
              strokeWidth={40}
            />
            {items.map((seg, i) => {
              const pacing = itemPacings[i];
              const frac = Math.max(0.01, seg.value) / total;
              const segLen = circumference * frac * sweep;
              const dashOffset = -accOffset * sweep;
              accOffset += circumference * frac;
              const isFocus = pacing.isActive;
              const col = seg.highlight || isFocus ? theme.accentBright : palette[i % palette.length];
              return (
                <circle
                  key={i}
                  cx={190}
                  cy={190}
                  r={radius}
                  fill="none"
                  stroke={col}
                  strokeWidth={isFocus ? 48 : seg.highlight ? 44 : 38}
                  strokeDasharray={`${Math.max(0, segLen - 4)} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  opacity={pacing.isPending ? 0.4 : 1}
                />
              );
            })}
          </svg>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontFamily: theme.fontMono,
                fontSize: 52,
                fontWeight: 900,
                color: theme.accentBright,
              }}
            >
              {centerValue}
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: theme.textSecondary, marginTop: 4 }}>
              {centerLabel}
            </div>
          </div>
        </div>

        {/* 右側圖例卡片 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 580 }}>
          {items.map((seg, i) => {
            const pacing = itemPacings[i];
            const rowIn = pacing.reveal;
            const isFocus = pacing.isActive;
            const col = seg.highlight || isFocus ? theme.accentBright : palette[i % palette.length];
            const pct = Math.round((Math.max(0, seg.value) / total) * 100);
            return (
              <div
                key={i}
                style={{
                  background: isFocus ? theme.bgCardElevated : theme.bgCard,
                  border: `1.5px solid ${isFocus ? theme.accentBright : seg.highlight ? theme.accentBorder : theme.borderSubtle}`,
                  borderRadius: 16,
                  padding: '16px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 18,
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(rowIn, [0, 1], [26, 0])}px) scale(${pacing.focusScale})`,
                  boxShadow: isFocus ? `0 12px 32px ${theme.accentSoft}` : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <span
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 5,
                      background: col,
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <div style={{ fontSize: 23, fontWeight: 800, color: theme.textPrimary }}>
                      {seg.label}
                    </div>
                    {seg.desc && (
                      <div style={{ fontSize: 16.5, color: theme.textMuted, marginTop: 2 }}>
                        {seg.desc}
                      </div>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 26,
                    fontWeight: 900,
                    color: col,
                  }}
                >
                  {pct}%
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
