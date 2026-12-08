import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconResolver } from '../IconResolver';

// ============================================================================
// 58. slider-spectrum — 連續光譜定位軸
// ============================================================================
export interface SpectrumMarkerItem {
  label: string;
  position: number; // 0 ~ 100
  desc?: string;
  highlight?: boolean;
}

export const SliderSpectrumScene: React.FC<{
  heading: string;
  leftPole: string;
  rightPole: string;
  markers: SpectrumMarkerItem[];
  theme: ThemeTokens;
}> = ({ heading, leftPole, rightPole, markers = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const barIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const safeMarkers = markers.slice(0, 5);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '112px 96px 152px',
        gap: 44,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: barIn }}>
        {heading}
      </div>

      <div style={{ width: 1320, position: 'relative', paddingTop: 150, paddingBottom: 150 }}>
        {/* 左右極端標籤 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: 18,
            fontSize: 24,
            fontWeight: 800,
            color: theme.textSecondary,
          }}
        >
          <span>← {leftPole}</span>
          <span>{rightPole} →</span>
        </div>

        {/* 光譜漸層主軌道 */}
        <div
          style={{
            width: '100%',
            height: 22,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${theme.danger} 0%, ${theme.accent} 50%, ${theme.success} 100%)`,
            boxShadow: `0 0 28px ${theme.accentSoft}`,
            transform: `scaleX(${barIn})`,
            transformOrigin: 'left center',
            position: 'relative',
          }}
        />

        {/* 光譜定位標記點（上下交錯避免文字重疊） */}
        {safeMarkers.map((m, idx) => {
          const clampedPos = Math.max(4, Math.min(96, m.position));
          const pacing = getItemPacing(idx, safeMarkers.length, {
            startRatio: 0.12,
            endRatio: 0.74,
            activeScale: 1.05,
            pastOpacity: 0.9,
          });
          const isTop = idx % 2 === 0;
          const floatY = isPreview ? 0 : Math.sin(frame * 0.05 + idx) * 3;
          const isLit = pacing.isActive || m.highlight;

          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: `${clampedPos}%`,
                top: isTop ? 24 : 236,
                transform: `translateX(-50%) translateY(${
                  interpolate(pacing.reveal, [0, 1], [isTop ? -22 : 22, 0]) + floatY
                }px) scale(${pacing.focusScale})`,
                opacity: pacing.opacity,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                width: 240,
                textAlign: 'center',
              }}
            >
              {!isTop && (
                <div
                  style={{
                    width: 3,
                    height: 36,
                    background: isLit ? theme.accentBright : theme.borderSubtle,
                  }}
                />
              )}
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: 16,
                  background: isLit ? theme.bgCardElevated : theme.bgCard,
                  border: `2px solid ${isLit ? theme.accentBright : theme.borderSubtle}`,
                  boxShadow: isLit
                    ? `${theme.shadowCard}, 0 0 26px ${theme.accentSoft}`
                    : theme.shadowCard,
                  width: '100%',
                }}
              >
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 900,
                    color: isLit ? theme.accentBright : theme.textPrimary,
                  }}
                >
                  {m.label}
                </div>
                {m.desc && (
                  <div style={{ fontSize: 16, color: theme.textSecondary, marginTop: 4 }}>
                    {m.desc}
                  </div>
                )}
              </div>
              {isTop && (
                <div
                  style={{
                    width: 3,
                    height: 36,
                    background: isLit ? theme.accentBright : theme.borderSubtle,
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 59. tradeoff-triangle — 不可能三角取捨圖
// ============================================================================
export interface TradeoffVertexItem {
  label: string;
  desc?: string;
}

export const TradeoffTriangleScene: React.FC<{
  heading: string;
  vertices: [TradeoffVertexItem, TradeoffVertexItem, TradeoffVertexItem] | TradeoffVertexItem[];
  focusEdge?: 'top-left' | 'top-right' | 'bottom' | 'center';
  focusNote: string;
  theme: ThemeTokens;
}> = ({ heading, vertices = [], focusEdge = 'top-left', focusNote, theme }) => {
  const { frame, fps, isPreview, audioDurationFrames, getItemPacing } = useBeatPacing();

  const triIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 15, stiffness: 125 } });
  const decisionDelay = Math.round(audioDurationFrames * 0.6);
  const decisionIn = isPreview
    ? 1
    : spring({
        frame: Math.max(0, frame - decisionDelay),
        fps,
        config: { damping: 15, stiffness: 140 },
      });
  const v0 = vertices[0] ?? { label: '一致性', desc: '強資料保證' };
  const v1 = vertices[1] ?? { label: '可用性', desc: '低延遲不斷線' };
  const v2 = vertices[2] ?? { label: '分區容錯', desc: '跨節點韌性' };

  const dotPos =
    focusEdge === 'top-left'
      ? { x: 230, y: 210 }
      : focusEdge === 'top-right'
        ? { x: 410, y: 210 }
        : focusEdge === 'bottom'
          ? { x: 320, y: 375 }
          : { x: 320, y: 270 };
  const pulse = isPreview ? 1 : 1 + 0.12 * Math.sin(frame * 0.12);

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
        gap: 20,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: triIn }}>
        {heading}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 56 }}>
        {/* SVG 三角形與取捨焦點 */}
        <div
          style={{
            position: 'relative',
            width: 640,
            height: 460,
            opacity: triIn,
            transform: `scale(${interpolate(triIn, [0, 1], [0.88, 1])})`,
          }}
        >
          <svg width="640" height="460" viewBox="0 0 640 460">
            <polygon
              points="320,58 110,390 530,390"
              fill={theme.accentSoft}
              stroke={theme.accentBright}
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <line
              x1="320"
              y1="58"
              x2="110"
              y2="390"
              stroke={focusEdge === 'top-left' ? theme.success : theme.borderSubtle}
              strokeWidth={focusEdge === 'top-left' ? 8 : 2}
            />
            <line
              x1="320"
              y1="58"
              x2="530"
              y2="390"
              stroke={focusEdge === 'top-right' ? theme.success : theme.borderSubtle}
              strokeWidth={focusEdge === 'top-right' ? 8 : 2}
            />
            <line
              x1="110"
              y1="390"
              x2="530"
              y2="390"
              stroke={focusEdge === 'bottom' ? theme.success : theme.borderSubtle}
              strokeWidth={focusEdge === 'bottom' ? 8 : 2}
            />
            <circle
              cx={dotPos.x}
              cy={dotPos.y}
              r={18 * pulse * decisionIn}
              fill={theme.success}
              opacity={0.28 * decisionIn}
            />
            <circle cx={dotPos.x} cy={dotPos.y} r={10 * decisionIn} fill={theme.success} opacity={decisionIn} />
          </svg>

          {/* 三頂點卡片 */}
          {[
            { item: v0, style: { top: 0, left: '50%' as const }, baseTransform: 'translateX(-50%) ' },
            { item: v1, style: { bottom: 6, left: 0 }, baseTransform: '' },
            { item: v2, style: { bottom: 6, right: 0 }, baseTransform: '' },
          ].map(({ item, style, baseTransform }, idx) => {
            const pacing = getItemPacing(idx, 3, {
              startRatio: 0.08,
              endRatio: 0.54,
              activeScale: 1.05,
              pastOpacity: 0.92,
            });
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  ...style,
                  padding: '12px 22px',
                  borderRadius: 16,
                  background: theme.bgCardElevated,
                  border: `2px solid ${pacing.isActive ? theme.accentBright : theme.accentBorder}`,
                  boxShadow: pacing.isActive
                    ? `${theme.shadowCard}, 0 0 24px ${theme.accentSoft}`
                    : theme.shadowCard,
                  textAlign: 'center',
                  minWidth: 190,
                  opacity: pacing.opacity,
                  transform: `${baseTransform}scale(${
                    interpolate(pacing.reveal, [0, 1], [0.85, 1]) * pacing.focusScale
                  })`,
                }}
              >
                <div style={{ fontSize: 24, fontWeight: 900, color: theme.textPrimary }}>
                  {item.label}
                </div>
                {item.desc && (
                  <div style={{ fontSize: 15, color: theme.textSecondary, marginTop: 2 }}>
                    {item.desc}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 右側取捨結論卡 */}
        <div
          style={{
            width: 480,
            padding: '32px 34px',
            borderRadius: 24,
            background: theme.bgCardElevated,
            border: `2px solid ${theme.accentBright}`,
            boxShadow: `${theme.shadowCard}, 0 0 32px ${theme.accentSoft}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            opacity: decisionIn,
            transform: `translateX(${interpolate(decisionIn, [0, 1], [28, 0])}px) scale(${interpolate(
              decisionIn,
              [0, 1],
              [0.95, 1]
            )})`,
          }}
        >
          <span
            style={{
              alignSelf: 'flex-start',
              padding: '6px 16px',
              borderRadius: 999,
              background: theme.successSoft,
              color: theme.success,
              fontFamily: theme.fontMono,
              fontSize: 16,
              fontWeight: 900,
            }}
          >
            TRADE-OFF DECISION
          </span>
          <div style={{ fontSize: 28, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.45 }}>
            {focusNote}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 60. matrix-feature-map — 多維功能打勾矩陣
// ============================================================================
export interface MatrixFeatureRow {
  feature: string;
  values: Array<'yes' | 'partial' | 'no'>;
}

export const MatrixFeatureMapScene: React.FC<{
  heading: string;
  columns: string[];
  highlightColIndex?: number;
  rows: MatrixFeatureRow[];
  theme: ThemeTokens;
}> = ({ heading, columns = [], highlightColIndex = -1, rows = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeCols = columns.slice(0, 4);
  const safeRows = rows.slice(0, 6);
  const tableIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '108px 96px 148px',
        gap: 24,
      }}
    >
      <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary, opacity: tableIn }}>
        {heading}
      </div>

      <div
        style={{
          width: 1320,
          borderRadius: 24,
          background: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          boxShadow: theme.shadowCard,
          overflow: 'hidden',
          opacity: tableIn,
        }}
      >
        {/* 表頭 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `2.1fr repeat(${Math.max(1, safeCols.length)}, 1fr)`,
            background: theme.surfaceMuted,
            borderBottom: `1.5px solid ${theme.borderSubtle}`,
          }}
        >
          <div style={{ padding: '20px 28px', fontSize: 22, fontWeight: 800, color: theme.textMuted }}>
            能力維度
          </div>
          {safeCols.map((col, cIdx) => {
            const isHl = cIdx === highlightColIndex;
            return (
              <div
                key={cIdx}
                style={{
                  padding: '20px 16px',
                  textAlign: 'center',
                  fontSize: 22,
                  fontWeight: 900,
                  color: isHl ? theme.accentBright : theme.textPrimary,
                  background: isHl ? theme.accentSoft : 'transparent',
                }}
              >
                {col}
              </div>
            );
          })}
        </div>

        {/* 資料列 */}
        {safeRows.map((row, rIdx) => {
          const pacing = getItemPacing(rIdx, safeRows.length, {
            startRatio: 0.1,
            endRatio: 0.76,
            activeScale: 1.01,
            pastOpacity: 0.9,
          });
          return (
            <div
              key={rIdx}
              style={{
                display: 'grid',
                gridTemplateColumns: `2.1fr repeat(${Math.max(1, safeCols.length)}, 1fr)`,
                borderBottom:
                  rIdx < safeRows.length - 1 ? `1px solid ${theme.borderSubtle}` : 'none',
                background: pacing.isActive ? theme.accentSoft : 'transparent',
                boxShadow: pacing.isActive ? `inset 4px 0 0 ${theme.accentBright}` : 'none',
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(pacing.reveal, [0, 1], [14, 0])}px) scale(${pacing.focusScale})`,
              }}
            >
              <div
                style={{
                  padding: '18px 28px',
                  fontSize: 22,
                  fontWeight: 700,
                  color: theme.textPrimary,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {row.feature}
              </div>
              {safeCols.map((_, cIdx) => {
                const val = row.values[cIdx] ?? 'no';
                const isHl = cIdx === highlightColIndex;
                return (
                  <div
                    key={cIdx}
                    style={{
                      padding: '18px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: isHl ? theme.accentSoft : 'transparent',
                    }}
                  >
                    {val === 'yes' ? (
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: '50%',
                          background: theme.successSoft,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <IconResolver name="check" size={22} color={theme.success} />
                      </div>
                    ) : val === 'partial' ? (
                      <span
                        style={{
                          padding: '4px 14px',
                          borderRadius: 999,
                          background: theme.surfaceMuted,
                          color: theme.accentBright,
                          fontSize: 17,
                          fontWeight: 800,
                        }}
                      >
                        部分支援
                      </span>
                    ) : (
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          background: theme.dangerSoft,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <IconResolver name="x" size={18} color={theme.danger} />
                      </div>
                    )}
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
// 61. versus-scoreboard — 多回合 PK 計分板
// ============================================================================
export interface VersusRoundItem {
  criterion: string;
  leftScore: number; // 0 ~ 10
  rightScore: number; // 0 ~ 10
  note?: string;
}

export const VersusScoreboardScene: React.FC<{
  heading: string;
  leftName: string;
  rightName: string;
  rounds: VersusRoundItem[];
  verdictBadge?: string;
  theme: ThemeTokens;
}> = ({ heading, leftName, rightName, rounds = [], verdictBadge, theme }) => {
  const { frame, fps, isPreview, audioDurationFrames, getItemPacing } = useBeatPacing();

  const safeRounds = rounds.slice(0, 5);
  const roundPacings = safeRounds.map((_, idx) =>
    getItemPacing(idx, safeRounds.length, {
      startRatio: 0.1,
      endRatio: 0.72,
      activeScale: 1.02,
      pastOpacity: 0.9,
    })
  );
  // 頂部總分隨已登場的回合即時累加
  const leftTotal = safeRounds.reduce(
    (acc, r, idx) => acc + Math.round(r.leftScore * (isPreview ? 1 : roundPacings[idx].reveal)),
    0
  );
  const rightTotal = safeRounds.reduce(
    (acc, r, idx) => acc + Math.round(r.rightScore * (isPreview ? 1 : roundPacings[idx].reveal)),
    0
  );
  const topIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 15, stiffness: 135 } });
  const verdictDelay = Math.round(audioDurationFrames * 0.76);
  const verdictIn = isPreview
    ? 1
    : spring({
        frame: Math.max(0, frame - verdictDelay),
        fps,
        config: { damping: 15, stiffness: 145 },
      });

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
        gap: 22,
      }}
    >
      <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary, opacity: topIn }}>
        {heading}
      </div>

      {/* 總分計分板標頭 */}
      <div
        style={{
          width: 1260,
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: 24,
          padding: '20px 34px',
          borderRadius: 22,
          background: theme.bgCardElevated,
          border: `2px solid ${theme.accentBorder}`,
          boxShadow: theme.shadowCard,
          opacity: topIn,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 30, fontWeight: 900, color: theme.textSecondary }}>
            {leftName}
          </span>
          <span
            style={{
              fontFamily: theme.fontMono,
              fontSize: 46,
              fontWeight: 900,
              color: leftTotal >= rightTotal ? theme.success : theme.textMuted,
            }}
          >
            {leftTotal}
          </span>
        </div>

        <span
          style={{
            padding: '8px 20px',
            borderRadius: 999,
            background: theme.accent,
            color: theme.textOnAccent,
            fontFamily: theme.fontMono,
            fontSize: 22,
            fontWeight: 900,
          }}
        >
          VS
        </span>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span
            style={{
              fontFamily: theme.fontMono,
              fontSize: 46,
              fontWeight: 900,
              color: rightTotal >= leftTotal ? theme.accentBright : theme.textMuted,
            }}
          >
            {rightTotal}
          </span>
          <span style={{ fontSize: 30, fontWeight: 900, color: theme.accentBright }}>
            {rightName}
          </span>
        </div>
      </div>

      {/* 各回合對決條 */}
      <div style={{ width: 1260, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {safeRounds.map((r, idx) => {
          const pacing = roundPacings[idx];
          const lPct = Math.max(8, Math.min(100, r.leftScore * 10)) * pacing.reveal;
          const rPct = Math.max(8, Math.min(100, r.rightScore * 10)) * pacing.reveal;

          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 240px 1fr',
                alignItems: 'center',
                gap: 20,
                padding: '14px 24px',
                borderRadius: 16,
                background: pacing.isActive ? theme.bgCardElevated : theme.bgCard,
                border: `1.5px solid ${pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                boxShadow: pacing.isActive ? `0 0 24px ${theme.accentSoft}` : 'none',
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(pacing.reveal, [0, 1], [14, 0])}px) scale(${pacing.focusScale})`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'flex-end' }}>
                <span style={{ fontFamily: theme.fontMono, fontSize: 22, fontWeight: 800, color: theme.textSecondary }}>
                  {r.leftScore}
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 16,
                    borderRadius: 999,
                    background: theme.surfaceMuted,
                    display: 'flex',
                    justifyContent: 'flex-end',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${lPct}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: r.leftScore > r.rightScore ? theme.success : theme.textMuted,
                    }}
                  />
                </div>
              </div>

              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 21, fontWeight: 800, color: theme.textPrimary }}>
                  {r.criterion}
                </div>
                {r.note && (
                  <div style={{ fontSize: 14, color: theme.textMuted }}>{r.note}</div>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    flex: 1,
                    height: 16,
                    borderRadius: 999,
                    background: theme.surfaceMuted,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${rPct}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: r.rightScore >= r.leftScore ? theme.accentBright : theme.textMuted,
                    }}
                  />
                </div>
                <span style={{ fontFamily: theme.fontMono, fontSize: 22, fontWeight: 800, color: theme.accentBright }}>
                  {r.rightScore}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {verdictBadge && (
        <div
          style={{
            padding: '10px 28px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontSize: 22,
            fontWeight: 900,
            opacity: verdictIn,
            transform: `translateY(${interpolate(verdictIn, [0, 1], [16, 0])}px) scale(${interpolate(
              verdictIn,
              [0, 1],
              [0.92, 1]
            )})`,
          }}
        >
          {verdictBadge}
        </div>
      )}
    </div>
  );
};
