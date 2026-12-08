import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';

// ============================================================================
// 1. line-trend — 動態折線趨勢面積圖
// ============================================================================
export interface LineTrendPoint {
  label: string;
  value: number;
  highlight?: boolean;
}

export const LineTrendScene: React.FC<{
  heading: string;
  unit?: string;
  points: LineTrendPoint[];
  theme: ThemeTokens;
}> = ({ heading, unit = '', points, theme }) => {
  const { frame, fps, isPreview, rangeProgress, getItemPacing } = useBeatPacing();
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const drawProg = rangeProgress(0.06, 0.78);

  const safePts = points.length >= 2 ? points.slice(0, 8) : [
    { label: 'Q1', value: 42 },
    { label: 'Q2', value: 58 },
    { label: 'Q3', value: 76 },
    { label: 'Q4', value: 94, highlight: true },
  ];

  const vals = safePts.map((p) => p.value);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = Math.max(1, maxVal - minVal);

  const chartW = 1060;
  const chartH = 340;
  const padX = 70;
  const padTop = 52;
  const padBottom = 64;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padTop - padBottom;

  const coords = safePts.map((pt, idx) => {
    const x = padX + (idx / Math.max(1, safePts.length - 1)) * plotW;
    const norm = (pt.value - minVal) / span;
    const y = padTop + plotH - norm * (plotH * 0.82) - plotH * 0.08;
    return { ...pt, x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${padTop + plotH} L ${coords[0].x.toFixed(1)} ${padTop + plotH} Z`;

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
        paddingBottom: 44,
      }}
    >
      <div
        style={{
          fontSize: 42,
          fontWeight: 900,
          color: theme.textPrimary,
          opacity: headIn,
          transform: `translateY(${interpolate(headIn, [0, 1], [-16, 0])}px)`,
        }}
      >
        {heading}
      </div>

      <div
        style={{
          width: 1180,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          padding: '34px 56px 28px',
          boxShadow: theme.shadowCard,
        }}
      >
        <svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`} style={{ overflow: 'visible' }}>
          <defs>
            <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.accent} stopOpacity="0.38" />
              <stop offset="100%" stopColor={theme.accent} stopOpacity="0.0" />
            </linearGradient>
            <clipPath id="trendRevealClip">
              <rect x="0" y="0" width={chartW * drawProg} height={chartH} />
            </clipPath>
          </defs>

          {[0, 0.33, 0.66, 1].map((r, idx) => {
            const gy = padTop + plotH * r;
            return (
              <line
                key={idx}
                x1={padX}
                y1={gy}
                x2={chartW - padX}
                y2={gy}
                stroke={theme.borderSubtle}
                strokeDasharray="6 6"
              />
            );
          })}

          <g clipPath="url(#trendRevealClip)">
            <path d={areaPath} fill="url(#trendAreaGrad)" />
            <path
              d={linePath}
              fill="none"
              stroke={theme.accentBright}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {coords.map((c, idx) => {
            const pacing = getItemPacing(idx, coords.length, {
              startRatio: 0.06,
              endRatio: 0.78,
              damping: 14,
              stiffness: 150,
            });
            const isHi = Boolean(c.highlight) || pacing.isActive;
            return (
              <g key={idx} opacity={pacing.opacity}>
                {isHi && (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={pacing.isActive ? 22 : 18}
                    fill={theme.accentSoft}
                    stroke={pacing.isActive ? theme.accentBright : theme.accent}
                    strokeWidth={pacing.isActive ? 2 : 1.5}
                  />
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isHi ? 9 : 6}
                  fill={isHi ? theme.accentBright : theme.bgCardElevated}
                  stroke={theme.accentBright}
                  strokeWidth={3}
                />
                <text
                  x={c.x}
                  y={c.y - 18}
                  textAnchor="middle"
                  fill={isHi ? theme.accentBright : theme.textPrimary}
                  fontSize={isHi ? 24 : 20}
                  fontWeight={800}
                  fontFamily={theme.fontMono}
                >
                  {c.value}
                  {unit}
                </text>
                <text
                  x={c.x}
                  y={padTop + plotH + 36}
                  textAnchor="middle"
                  fill={isHi ? theme.accentBright : theme.textSecondary}
                  fontSize={20}
                  fontWeight={700}
                  fontFamily={theme.fontSans}
                >
                  {c.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

// ============================================================================
// 2. radar-chart — 多維度蜘蛛網雷達圖
// ============================================================================
export interface RadarAxisItem {
  label: string;
  score: number;
  baseline?: number;
}

export const RadarChartScene: React.FC<{
  heading: string;
  seriesName?: string;
  baselineName?: string;
  axes: RadarAxisItem[];
  theme: ThemeTokens;
}> = ({ heading, seriesName = '新方案表現', baselineName = '傳統基準', axes, theme }) => {
  const { rangeProgress, getItemPacing } = useBeatPacing();
  const baseGrow = rangeProgress(0.04, 0.36);

  const safeAxes = axes.length >= 3 ? axes.slice(0, 6) : [
    { label: '自動化程度', score: 92, baseline: 40 },
    { label: '回應速度', score: 88, baseline: 52 },
    { label: '安全隔離', score: 95, baseline: 48 },
    { label: '擴充彈性', score: 86, baseline: 45 },
    { label: '維運成本效率', score: 90, baseline: 38 },
  ];

  const axisPacings = safeAxes.map((_, i) =>
    getItemPacing(i, safeAxes.length, {
      startRatio: 0.06,
      endRatio: 0.74,
      damping: 16,
      stiffness: 115,
      activeScale: 1.03,
    })
  );

  const n = safeAxes.length;
  const cx = 260;
  const cy = 240;
  const radius = 168;
  const hasBaseline = safeAxes.some((a) => typeof a.baseline === 'number');

  const ptAt = (idx: number, valRatio: number) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
    return {
      x: cx + Math.cos(angle) * radius * valRatio,
      y: cy + Math.sin(angle) * radius * valRatio,
    };
  };

  const mainPoly = safeAxes
    .map((a, i) => {
      const r = (Math.max(5, Math.min(100, a.score)) / 100) * axisPacings[i].reveal;
      const p = ptAt(i, r);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const basePoly = safeAxes
    .map((a, i) => {
      const r = (Math.max(5, Math.min(100, a.baseline ?? 45)) / 100) * baseGrow;
      const p = ptAt(i, r);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        paddingBottom: 42,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div
        style={{
          width: 1220,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          padding: '28px 46px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 36,
          boxShadow: theme.shadowCard,
        }}
      >
        <svg width={520} height={480} viewBox="0 0 520 480" style={{ overflow: 'visible', flexShrink: 0 }}>
          {[0.25, 0.5, 0.75, 1].map((ring, idx) => {
            const pts = safeAxes
              .map((_, i) => {
                const p = ptAt(i, ring);
                return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
              })
              .join(' ');
            return <polygon key={idx} points={pts} fill="none" stroke={theme.borderSubtle} strokeWidth={1.2} />;
          })}

          {safeAxes.map((a, i) => {
            const pacing = axisPacings[i];
            const outer = ptAt(i, 1);
            const labelPt = ptAt(i, 1.24);
            return (
              <g key={i}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={pacing.isActive ? theme.accentBright : theme.borderSubtle}
                  strokeWidth={pacing.isActive ? 2.4 : 1.2}
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y + 6}
                  textAnchor="middle"
                  fill={pacing.isActive ? theme.accentBright : theme.textPrimary}
                  fontSize={pacing.isActive ? 21 : 19}
                  fontWeight={800}
                  fontFamily={theme.fontSans}
                >
                  {a.label}
                </text>
              </g>
            );
          })}

          {hasBaseline && (
            <polygon
              points={basePoly}
              fill={theme.surfaceMuted}
              stroke={theme.textMuted}
              strokeWidth={2.5}
              strokeDasharray="6 5"
            />
          )}

          <polygon points={mainPoly} fill={theme.accentSoft} stroke={theme.accentBright} strokeWidth={3.5} />

          {safeAxes.map((a, i) => {
            const pacing = axisPacings[i];
            const p = ptAt(i, (Math.max(5, Math.min(100, a.score)) / 100) * pacing.reveal);
            return (
              <g key={i} opacity={pacing.isPending ? 0 : 1}>
                {pacing.isActive && (
                  <circle cx={p.x} cy={p.y} r={14} fill={theme.accentSoft} stroke={theme.accentBright} strokeWidth={2} />
                )}
                <circle cx={p.x} cy={p.y} r={pacing.isActive ? 8 : 6} fill={theme.accentBright} />
              </g>
            );
          })}
        </svg>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 22, marginBottom: 6 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 20, fontWeight: 800, color: theme.accentBright }}>
              <span style={{ width: 14, height: 14, borderRadius: 4, background: theme.accentBright }} />
              {seriesName}
            </span>
            {hasBaseline && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 19, color: theme.textMuted }}>
                <span style={{ width: 14, height: 14, borderRadius: 4, border: `2px dashed ${theme.textMuted}` }} />
                {baselineName}
              </span>
            )}
          </div>

          {safeAxes.map((a, idx) => {
            const pacing = axisPacings[idx];
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 18px',
                  borderRadius: 14,
                  background: pacing.isActive ? theme.bgCardElevated : theme.surfaceMuted,
                  border: `1.5px solid ${pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                  boxShadow: pacing.isActive ? `0 10px 26px ${theme.accentSoft}` : 'none',
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [18, 0])}px) scale(${pacing.focusScale})`,
                }}
              >
                <span style={{ fontSize: 21, fontWeight: 700, color: pacing.isActive ? theme.accentBright : theme.textPrimary }}>
                  {a.label}
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, fontFamily: theme.fontMono }}>
                  {typeof a.baseline === 'number' && (
                    <span style={{ fontSize: 18, color: theme.textMuted }}>{a.baseline} →</span>
                  )}
                  <span style={{ fontSize: 24, fontWeight: 900, color: theme.accentBright }}>
                    {Math.round(a.score * pacing.reveal)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. gauge-meter — 半圓稼動率／健康度儀表板
// ============================================================================
export interface GaugeSubMetric {
  label: string;
  value: string;
}

export const GaugeMeterScene: React.FC<{
  heading: string;
  value: number;
  maxValue?: number;
  unit?: string;
  statusLabel: string;
  subMetrics: GaugeSubMetric[];
  theme: ThemeTokens;
}> = ({ heading, value, maxValue = 100, unit = '%', statusLabel, subMetrics, theme }) => {
  const { rangeProgress, getItemPacing } = useBeatPacing();
  const sweep = rangeProgress(0.06, 0.72);
  const statusIn = rangeProgress(0.42, 0.68);
  const safeMetrics = (subMetrics.length > 0 ? subMetrics : [{ label: '目標基準', value: '95%' }]).slice(0, 4);

  const safeMax = Math.max(1, maxValue);
  const clamped = Math.max(0, Math.min(safeMax, value));
  const ratio = (clamped / safeMax) * sweep;

  const r = 175;
  const cx = 250;
  const cy = 225;
  const arcLen = Math.PI * r;
  const needleAngle = -Math.PI + ratio * Math.PI;
  const nx = cx + Math.cos(needleAngle) * (r - 28);
  const ny = cy + Math.sin(needleAngle) * (r - 28);

  const dispVal = Number.isInteger(value) ? Math.round(value * sweep) : (value * sweep).toFixed(1);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 30,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div
        style={{
          width: 1180,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          padding: '38px 48px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 44,
          boxShadow: theme.shadowCard,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg width={500} height={275} viewBox="0 0 500 275">
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke={theme.borderSubtle}
              strokeWidth={28}
              strokeLinecap="round"
            />
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke={theme.accentBright}
              strokeWidth={28}
              strokeLinecap="round"
              strokeDasharray={`${arcLen * ratio} ${arcLen}`}
            />
            <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={theme.textPrimary} strokeWidth={5} strokeLinecap="round" />
            <circle cx={cx} cy={cy} r={12} fill={theme.accentBright} />
            <text
              x={cx}
              y={cy - 44}
              textAnchor="middle"
              fill={theme.textPrimary}
              fontSize={56}
              fontWeight={900}
              fontFamily={theme.fontMono}
            >
              {dispVal}
              {unit}
            </text>
          </svg>
          <div
            style={{
              marginTop: -8,
              padding: '8px 22px',
              borderRadius: 999,
              background: theme.accentSoft,
              border: `1px solid ${theme.accentBorder}`,
              color: theme.accentBright,
              fontSize: 22,
              fontWeight: 800,
              opacity: interpolate(statusIn, [0, 1], [0.35, 1]),
              transform: `scale(${interpolate(statusIn, [0, 1], [0.94, 1])})`,
            }}
          >
            {statusLabel}
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {safeMetrics.map((m, idx) => {
            const pacing = getItemPacing(idx, safeMetrics.length, {
              startRatio: 0.14,
              endRatio: 0.78,
              damping: 15,
              stiffness: 130,
              activeScale: 1.03,
            });
            return (
              <div
                key={idx}
                style={{
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [24, 0])}px) scale(${pacing.focusScale})`,
                  padding: '18px 24px',
                  borderRadius: 16,
                  background: pacing.isActive ? theme.bgCardElevated : theme.surfaceMuted,
                  border: `1.5px solid ${pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                  boxShadow: pacing.isActive ? `0 12px 28px ${theme.accentSoft}` : 'none',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: 22, color: theme.textSecondary, fontWeight: 700 }}>{m.label}</span>
                <span style={{ fontSize: 28, color: theme.accentBright, fontWeight: 900, fontFamily: theme.fontMono }}>
                  {m.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. waterfall-chart — 瀑布增減橋接圖
// ============================================================================
export interface WaterfallStepItem {
  label: string;
  delta: number;
  isTotal?: boolean;
}

export const WaterfallChartScene: React.FC<{
  heading: string;
  unit?: string;
  steps: WaterfallStepItem[];
  theme: ThemeTokens;
}> = ({ heading, unit = '', steps, theme }) => {
  const { getItemPacing } = useBeatPacing();

  const safeSteps = steps.length >= 2 ? steps.slice(0, 6) : [
    { label: '基準耗時', delta: 100, isTotal: true },
    { label: '快取優化', delta: -35 },
    { label: '平行處理', delta: -25 },
    { label: '最終耗時', delta: 40, isTotal: true },
  ];

  let running = 0;
  const computed = safeSteps.map((s) => {
    if (s.isTotal) {
      running = s.delta;
      return { ...s, start: 0, end: s.delta };
    }
    const start = running;
    const end = running + s.delta;
    running = end;
    return { ...s, start, end };
  });

  const maxPeak = Math.max(1, ...computed.map((c) => Math.max(Math.abs(c.start), Math.abs(c.end))));
  const plotH = 270;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 30,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div
        style={{
          width: 1220,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          padding: '44px 48px 34px',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-around',
          gap: 24,
          boxShadow: theme.shadowCard,
        }}
      >
        {computed.map((col, idx) => {
          const pacing = getItemPacing(idx, computed.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 15,
            stiffness: 125,
            activeScale: 1.04,
          });
          const barIn = pacing.reveal;
          const low = Math.max(0, Math.min(col.start, col.end));
          const high = Math.max(0, Math.max(col.start, col.end));
          const bottomPx = (low / maxPeak) * plotH;
          const heightPx = Math.max(14, ((high - low) / maxPeak) * plotH) * barIn;

          const color = col.isTotal
            ? theme.accentBright
            : col.delta >= 0
              ? theme.success
              : theme.danger;

          const prefix = !col.isTotal && col.delta > 0 ? '+' : '';

          return (
            <div
              key={idx}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 14,
                opacity: pacing.opacity,
                transform: `scale(${pacing.focusScale})`,
                transformOrigin: 'bottom center',
              }}
            >
              <div style={{ height: plotH + 40, width: '100%', position: 'relative', display: 'flex', justifyContent: 'center' }}>
                <div
                  style={{
                    position: 'absolute',
                    bottom: bottomPx + heightPx + 8,
                    fontFamily: theme.fontMono,
                    fontSize: pacing.isActive ? 25 : 23,
                    fontWeight: 900,
                    color,
                  }}
                >
                  {prefix}
                  {col.delta}
                  {unit}
                </div>
                <div
                  style={{
                    position: 'absolute',
                    bottom: bottomPx,
                    width: '72%',
                    height: heightPx,
                    borderRadius: 12,
                    background: color,
                    opacity: col.isTotal || pacing.isActive ? 0.96 : 0.82,
                    boxShadow:
                      col.isTotal || pacing.isActive ? `0 0 28px ${theme.accentSoft}` : undefined,
                  }}
                />
              </div>
              <div
                style={{
                  fontSize: 21,
                  fontWeight: 800,
                  color: col.isTotal || pacing.isActive ? theme.accentBright : theme.textPrimary,
                  textAlign: 'center',
                }}
              >
                {col.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 5. heatmap-grid — 矩陣熱力圖
// ============================================================================
export interface HeatmapRowItem {
  rowLabel: string;
  cells: number[];
}

export const HeatmapGridScene: React.FC<{
  heading: string;
  colHeaders: string[];
  rows: HeatmapRowItem[];
  theme: ThemeTokens;
}> = ({ heading, colHeaders, rows, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const cols = (colHeaders.length > 0 ? colHeaders : ['早班', '午班', '晚班', '夜班']).slice(0, 6);
  const safeRows = (rows.length > 0 ? rows : [
    { rowLabel: '產線 A', cells: [92, 96, 88, 94] },
    { rowLabel: '產線 B', cells: [78, 85, 64, 82] },
    { rowLabel: '產線 C', cells: [95, 98, 91, 97] },
  ]).slice(0, 5);

  const allVals = safeRows.flatMap((r) => r.cells);
  const minV = Math.min(0, ...allVals);
  const maxV = Math.max(100, ...allVals);
  const span = Math.max(1, maxV - minV);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div
        style={{
          width: 1180,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          padding: '32px 44px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          boxShadow: theme.shadowCard,
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: `200px repeat(${cols.length}, 1fr)`, gap: 14 }}>
          <div />
          {cols.map((ch, idx) => (
            <div
              key={idx}
              style={{
                textAlign: 'center',
                fontSize: 20,
                fontWeight: 800,
                color: theme.textSecondary,
                paddingBottom: 6,
              }}
            >
              {ch}
            </div>
          ))}
        </div>

        {safeRows.map((row, rIdx) => {
          const rowPacing = getItemPacing(rIdx, safeRows.length, {
            startRatio: 0.06,
            endRatio: 0.72,
            damping: 15,
            stiffness: 140,
            activeScale: 1.02,
          });
          return (
            <div
              key={rIdx}
              style={{
                display: 'grid',
                gridTemplateColumns: `200px repeat(${cols.length}, 1fr)`,
                gap: 14,
                alignItems: 'center',
                opacity: rowPacing.opacity,
                transform: `scale(${rowPacing.focusScale})`,
                transformOrigin: 'left center',
              }}
            >
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  color: rowPacing.isActive ? theme.accentBright : theme.textPrimary,
                }}
              >
                {row.rowLabel}
              </div>
              {cols.map((_, cIdx) => {
                const val = row.cells[cIdx] ?? 0;
                const norm = Math.max(0.08, Math.min(1, (val - minV) / span));
                const cellIn = isPreview
                  ? 1
                  : spring({
                      frame: Math.max(0, frame - rowPacing.enterFrame - cIdx * 3),
                      fps,
                      config: { damping: 15, stiffness: 140 },
                    });
                return (
                  <div
                    key={cIdx}
                    style={{
                      height: 68,
                      borderRadius: 14,
                      position: 'relative',
                      overflow: 'hidden',
                      border: `1.5px solid ${rowPacing.isActive ? theme.accentBright : norm > 0.72 ? theme.accentBorder : theme.borderSubtle}`,
                      boxShadow: rowPacing.isActive ? `0 0 18px ${theme.accentSoft}` : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transform: `scale(${interpolate(cellIn, [0, 1], [0.85, 1])})`,
                      opacity: cellIn,
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: theme.accent,
                        opacity: 0.1 + norm * 0.65,
                      }}
                    />
                    <span
                      style={{
                        position: 'relative',
                        fontFamily: theme.fontMono,
                        fontSize: 24,
                        fontWeight: 900,
                        color: theme.textPrimary,
                      }}
                    >
                      {val}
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
