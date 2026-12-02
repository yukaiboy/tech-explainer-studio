import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';

// ============================================================================
// 66. flamegraph-profile — 效能火焰圖耗時分析
// ============================================================================
export interface FlameSpanItem {
  label: string;
  depth: number; // 0 (頂層) ~ 3
  startPct: number; // 0 ~ 100
  widthPct: number; // 5 ~ 100
  durationMs: string;
  isBottleneck?: boolean;
}

export const FlamegraphProfileScene: React.FC<{
  heading: string;
  totalDurationLabel?: string;
  spans: FlameSpanItem[];
  theme: ThemeTokens;
}> = ({ heading, totalDurationLabel = 'Total: 100%', spans = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const maxDepth = Math.min(4, Math.max(2, ...spans.map((s) => s.depth + 1)));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 86px 148px',
        gap: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: headIn }}>
        <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
        <span
          style={{
            padding: '6px 16px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 18,
            fontWeight: 900,
          }}
        >
          {totalDurationLabel}
        </span>
      </div>

      <div
        style={{
          width: 1340,
          padding: '28px 32px',
          borderRadius: 24,
          background: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          boxShadow: theme.shadowCard,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {Array.from({ length: maxDepth }).map((_, depthIdx) => {
          const rowSpans = spans.filter((s) => s.depth === depthIdx);
          return (
            <div
              key={depthIdx}
              style={{
                position: 'relative',
                width: '100%',
                height: 70,
                borderRadius: 12,
                background: theme.surfaceMuted,
              }}
            >
              {rowSpans.map((sp, sIdx) => {
                const spIn = spring({
                  frame: Math.max(0, frame - (6 + depthIdx * 8 + sIdx * 4)),
                  fps,
                  config: { damping: 15, stiffness: 150 },
                });
                const left = Math.max(0, Math.min(95, sp.startPct));
                const width = Math.max(8, Math.min(100 - left, sp.widthPct));
                const bg = sp.isBottleneck
                  ? `linear-gradient(90deg, ${theme.danger}, #FF7875)`
                  : depthIdx % 2 === 0
                    ? `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`
                    : `linear-gradient(90deg, #2D8CFF, #5AC8FA)`;

                return (
                  <div
                    key={sIdx}
                    style={{
                      position: 'absolute',
                      left: `${left}%`,
                      width: `${width * spIn}%`,
                      top: 6,
                      bottom: 6,
                      borderRadius: 10,
                      background: bg,
                      padding: '0 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      color: '#FFFFFF',
                      fontWeight: 800,
                      boxShadow: sp.isBottleneck ? `0 0 22px ${theme.dangerSoft}` : 'none',
                    }}
                  >
                    <span style={{ fontFamily: theme.fontMono, fontSize: 18 }}>{sp.label}</span>
                    <span style={{ fontFamily: theme.fontMono, fontSize: 16, opacity: 0.92 }}>
                      {sp.durationMs}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 67. cohort-retention — 留存率階梯熱表
// ============================================================================
export interface CohortRowItem {
  cohortLabel: string;
  values: number[]; // 0 ~ 100 百分比
}

export const CohortRetentionScene: React.FC<{
  heading: string;
  periods: string[];
  rows: CohortRowItem[];
  theme: ThemeTokens;
}> = ({ heading, periods = [], rows = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safePeriods = periods.slice(0, 6);
  const safeRows = rows.slice(0, 5);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 96px 148px',
        gap: 24,
      }}
    >
      <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div
        style={{
          width: 1280,
          padding: '24px 28px',
          borderRadius: 24,
          background: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          boxShadow: theme.shadowCard,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `200px repeat(${Math.max(1, safePeriods.length)}, 1fr)`,
            gap: 10,
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 800, color: theme.textMuted, padding: '8px 10px' }}>
            同期群 (Cohort)
          </div>
          {safePeriods.map((p, i) => (
            <div
              key={i}
              style={{
                textAlign: 'center',
                fontFamily: theme.fontMono,
                fontSize: 18,
                fontWeight: 800,
                color: theme.textSecondary,
                padding: '8px 4px',
              }}
            >
              {p}
            </div>
          ))}
        </div>

        {safeRows.map((row, rIdx) => (
          <div
            key={rIdx}
            style={{
              display: 'grid',
              gridTemplateColumns: `200px repeat(${Math.max(1, safePeriods.length)}, 1fr)`,
              gap: 10,
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 800, color: theme.textPrimary, padding: '8px 10px' }}>
              {row.cohortLabel}
            </div>
            {safePeriods.map((_, cIdx) => {
              const val = row.values[cIdx];
              const hasVal = typeof val === 'number';
              const cellIn = spring({
                frame: Math.max(0, frame - (6 + rIdx * 4 + cIdx * 3)),
                fps,
                config: { damping: 16, stiffness: 160 },
              });
              const alpha = hasVal ? Math.max(0.14, Math.min(0.95, val / 100)) : 0;

              return (
                <div
                  key={cIdx}
                  style={{
                    height: 58,
                    borderRadius: 12,
                    background: hasVal ? theme.accent : 'transparent',
                    opacity: hasVal ? alpha * cellIn : 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: theme.fontMono,
                    fontSize: 20,
                    fontWeight: 900,
                    color: '#FFFFFF',
                  }}
                >
                  {hasVal ? `${val}%` : ''}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 68. sparkline-kpi-strip — 迷你趨勢線 KPI 橫條
// ============================================================================
export interface SparklineKpiItem {
  label: string;
  value: string;
  delta: string;
  positive?: boolean;
  series: number[];
}

export const SparklineKpiStripScene: React.FC<{
  heading: string;
  items: SparklineKpiItem[];
  theme: ThemeTokens;
}> = ({ heading, items = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeItems = items.slice(0, 4);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '108px 80px 148px',
        gap: 30,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div
        style={{
          width: 1420,
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, safeItems.length)}, 1fr)`,
          gap: 22,
        }}
      >
        {safeItems.map((item, idx) => {
          const cIn = spring({
            frame: Math.max(0, frame - (8 + idx * 7)),
            fps,
            config: { damping: 15, stiffness: 145 },
          });
          const pts = item.series.length >= 2 ? item.series : [20, 35, 30, 50, 65];
          const minV = Math.min(...pts);
          const maxV = Math.max(...pts);
          const span = Math.max(1, maxV - minV);
          const polyPoints = pts
            .map((v, i) => {
              const x = (i / (pts.length - 1)) * 240;
              const y = 76 - ((v - minV) / span) * 62;
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
          const trendColor = item.positive === false ? theme.danger : theme.success;

          return (
            <div
              key={idx}
              style={{
                padding: '28px 26px',
                borderRadius: 22,
                background: theme.bgCardElevated,
                border: `1.5px solid ${theme.borderSubtle}`,
                boxShadow: theme.shadowCard,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                opacity: cIn,
                transform: `translateY(${interpolate(cIn, [0, 1], [24, 0])}px)`,
              }}
            >
              <div style={{ fontSize: 20, fontWeight: 700, color: theme.textSecondary }}>
                {item.label}
              </div>
              <div
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 48,
                  fontWeight: 900,
                  color: theme.textPrimary,
                  lineHeight: 1.05,
                }}
              >
                {item.value}
              </div>
              <span
                style={{
                  alignSelf: 'flex-start',
                  padding: '4px 12px',
                  borderRadius: 999,
                  background: `${trendColor}22`,
                  color: trendColor,
                  fontFamily: theme.fontMono,
                  fontSize: 16,
                  fontWeight: 900,
                }}
              >
                {item.delta}
              </span>
              <svg width="100%" height="84" viewBox="0 0 240 84" preserveAspectRatio="none">
                <polyline
                  fill="none"
                  stroke={trendColor}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polyPoints}
                  strokeDasharray="400"
                  strokeDashoffset={interpolate(cIn, [0, 1], [400, 0])}
                />
              </svg>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 69. latency-percentile — P50/P95/P99 延遲分布
// ============================================================================
export interface LatencyBucketItem {
  percentile: string; // 例如 "P50" / "P95" / "P99"
  valueMs: number;
  status: 'good' | 'warn' | 'critical';
  note?: string;
}

export const LatencyPercentileScene: React.FC<{
  heading: string;
  slaTargetMs?: number;
  buckets: LatencyBucketItem[];
  theme: ThemeTokens;
}> = ({ heading, slaTargetMs = 200, buckets = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeBuckets = buckets.slice(0, 5);
  const maxMs = Math.max(slaTargetMs * 1.2, ...safeBuckets.map((b) => b.valueMs), 100);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const slaPct = Math.min(95, (slaTargetMs / maxMs) * 100);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 96px 148px',
        gap: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: headIn }}>
        <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
        <span
          style={{
            padding: '6px 16px',
            borderRadius: 999,
            background: theme.surfaceMuted,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 18,
            fontWeight: 900,
          }}
        >
          SLA TARGET ≤ {slaTargetMs}ms
        </span>
      </div>

      <div
        style={{
          width: 1280,
          padding: '32px 38px',
          borderRadius: 24,
          background: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          boxShadow: theme.shadowCard,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
        }}
      >
        {safeBuckets.map((b, idx) => {
          const bIn = spring({
            frame: Math.max(0, frame - (8 + idx * 7)),
            fps,
            config: { damping: 15, stiffness: 145 },
          });
          const pct = Math.max(6, Math.min(100, (b.valueMs / maxMs) * 100)) * bIn;
          const color =
            b.status === 'critical'
              ? theme.danger
              : b.status === 'warn'
                ? '#F5A623'
                : theme.success;

          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '110px 1fr 160px',
                alignItems: 'center',
                gap: 20,
                opacity: bIn,
              }}
            >
              <div
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 28,
                  fontWeight: 900,
                  color: theme.textPrimary,
                }}
              >
                {b.percentile}
              </div>

              <div
                style={{
                  position: 'relative',
                  height: 44,
                  borderRadius: 12,
                  background: theme.surfaceMuted,
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 12,
                    background: `linear-gradient(90deg, ${color}BB, ${color})`,
                  }}
                />
                {/* SLA 警戒虛線 */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${slaPct}%`,
                    top: 0,
                    bottom: 0,
                    width: 2,
                    borderLeft: `2px dashed ${theme.accentBright}`,
                  }}
                />
              </div>

              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 26,
                    fontWeight: 900,
                    color,
                  }}
                >
                  {b.valueMs} ms
                </div>
                {b.note && (
                  <div style={{ fontSize: 14, color: theme.textMuted }}>{b.note}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
