import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';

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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const drawProg = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 18, stiffness: 90 } });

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
          boxShadow: '0 24px 64px rgba(0,0,0,0.48)',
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
                stroke="rgba(255,255,255,0.08)"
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
            const ptIn = spring({
              frame: Math.max(0, frame - 8 - idx * 4),
              fps,
              config: { damping: 14, stiffness: 150 },
            });
            return (
              <g key={idx} opacity={ptIn}>
                {c.highlight && (
                  <circle cx={c.x} cy={c.y} r={18} fill={theme.accentSoft} stroke={theme.accent} strokeWidth={1.5} />
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={c.highlight ? 8 : 6}
                  fill={c.highlight ? theme.accentBright : theme.bgCardElevated}
                  stroke={theme.accentBright}
                  strokeWidth={3}
                />
                <text
                  x={c.x}
                  y={c.y - 18}
                  textAnchor="middle"
                  fill={c.highlight ? theme.accentBright : theme.textPrimary}
                  fontSize={c.highlight ? 24 : 20}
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
                  fill={c.highlight ? theme.accentBright : theme.textSecondary}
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const grow = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 110 } });

  const safeAxes = axes.length >= 3 ? axes.slice(0, 6) : [
    { label: '自動化程度', score: 92, baseline: 40 },
    { label: '回應速度', score: 88, baseline: 52 },
    { label: '安全隔離', score: 95, baseline: 48 },
    { label: '擴充彈性', score: 86, baseline: 45 },
    { label: '維運成本效率', score: 90, baseline: 38 },
  ];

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
      const r = (Math.max(5, Math.min(100, a.score)) / 100) * grow;
      const p = ptAt(i, r);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  const basePoly = safeAxes
    .map((a, i) => {
      const r = (Math.max(5, Math.min(100, a.baseline ?? 45)) / 100) * grow;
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
          boxShadow: '0 24px 64px rgba(0,0,0,0.48)',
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
            return <polygon key={idx} points={pts} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1.2} />;
          })}

          {safeAxes.map((a, i) => {
            const outer = ptAt(i, 1);
            const labelPt = ptAt(i, 1.24);
            return (
              <g key={i}>
                <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="rgba(255,255,255,0.12)" strokeWidth={1.2} />
                <text
                  x={labelPt.x}
                  y={labelPt.y + 6}
                  textAnchor="middle"
                  fill={theme.textPrimary}
                  fontSize={19}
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
              fill="rgba(255,255,255,0.07)"
              stroke={theme.textMuted}
              strokeWidth={2.5}
              strokeDasharray="6 5"
            />
          )}

          <polygon points={mainPoly} fill={theme.accentSoft} stroke={theme.accentBright} strokeWidth={3.5} />

          {safeAxes.map((a, i) => {
            const p = ptAt(i, (Math.max(5, Math.min(100, a.score)) / 100) * grow);
            return <circle key={i} cx={p.x} cy={p.y} r={6} fill={theme.accentBright} />;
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

          {safeAxes.map((a, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 18px',
                borderRadius: 14,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
              }}
            >
              <span style={{ fontSize: 21, fontWeight: 700, color: theme.textPrimary }}>{a.label}</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, fontFamily: theme.fontMono }}>
                {typeof a.baseline === 'number' && (
                  <span style={{ fontSize: 18, color: theme.textMuted }}>{a.baseline} →</span>
                )}
                <span style={{ fontSize: 24, fontWeight: 900, color: theme.accentBright }}>{Math.round(a.score * grow)}</span>
              </div>
            </div>
          ))}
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sweep = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 100 } });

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
          boxShadow: '0 24px 64px rgba(0,0,0,0.48)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg width={500} height={275} viewBox="0 0 500 275">
            <path
              d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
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
            }}
          >
            {statusLabel}
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {(subMetrics.length > 0 ? subMetrics : [{ label: '目標基準', value: '95%' }]).slice(0, 4).map((m, idx) => {
            const itemIn = spring({
              frame: Math.max(0, frame - 10 - idx * 5),
              fps,
              config: { damping: 15, stiffness: 130 },
            });
            return (
              <div
                key={idx}
                style={{
                  opacity: itemIn,
                  transform: `translateX(${interpolate(itemIn, [0, 1], [24, 0])}px)`,
                  padding: '18px 24px',
                  borderRadius: 16,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.09)',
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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
          boxShadow: '0 24px 64px rgba(0,0,0,0.48)',
        }}
      >
        {computed.map((col, idx) => {
          const barIn = spring({
            frame: Math.max(0, frame - 6 - idx * 5),
            fps,
            config: { damping: 15, stiffness: 125 },
          });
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
              }}
            >
              <div style={{ height: plotH + 40, width: '100%', position: 'relative', display: 'flex', justifyContent: 'center' }}>
                <div
                  style={{
                    position: 'absolute',
                    bottom: bottomPx + heightPx + 8,
                    fontFamily: theme.fontMono,
                    fontSize: 23,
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
                    opacity: col.isTotal ? 0.95 : 0.82,
                    boxShadow: col.isTotal ? `0 0 24px ${theme.accentSoft}` : undefined,
                  }}
                />
              </div>
              <div
                style={{
                  fontSize: 21,
                  fontWeight: 800,
                  color: col.isTotal ? theme.accentBright : theme.textPrimary,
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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
          boxShadow: '0 24px 64px rgba(0,0,0,0.48)',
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

        {safeRows.map((row, rIdx) => (
          <div
            key={rIdx}
            style={{
              display: 'grid',
              gridTemplateColumns: `200px repeat(${cols.length}, 1fr)`,
              gap: 14,
              alignItems: 'center',
            }}
          >
            <div style={{ fontSize: 22, fontWeight: 800, color: theme.textPrimary }}>{row.rowLabel}</div>
            {cols.map((_, cIdx) => {
              const val = row.cells[cIdx] ?? 0;
              const norm = Math.max(0.08, Math.min(1, (val - minV) / span));
              const cellIn = spring({
                frame: Math.max(0, frame - 4 - (rIdx * cols.length + cIdx) * 2),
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
                    border: `1px solid ${ norm > 0.72 ? theme.accentBorder : 'rgba(255,255,255,0.1)' }`,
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
        ))}
      </div>
    </div>
  );
};
