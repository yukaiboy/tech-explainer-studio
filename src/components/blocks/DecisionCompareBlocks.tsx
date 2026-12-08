import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconResolver } from '../IconResolver';

// ============================================================================
// 6. quadrant-matrix — 2x2 象限散點定位矩陣
// ============================================================================
export interface QuadrantPlotItem {
  label: string;
  x: number; // 0..100
  y: number; // 0..100
  highlight?: boolean;
}

export const QuadrantMatrixScene: React.FC<{
  heading: string;
  xAxisLeft: string;
  xAxisRight: string;
  yAxisBottom: string;
  yAxisTop: string;
  quadrantLabels?: string[];
  items: QuadrantPlotItem[];
  theme: ThemeTokens;
}> = ({
  heading,
  xAxisLeft,
  xAxisRight,
  yAxisBottom,
  yAxisTop,
  quadrantLabels = ['高價值重點區', '黃金領先象限', '低優先觀察區', '高成本權衡區'],
  items,
  theme,
}) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const boardIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  const qLabels = [
    quadrantLabels[0] || '左上象限',
    quadrantLabels[1] || '右上黃金區',
    quadrantLabels[2] || '左下象限',
    quadrantLabels[3] || '右下象限',
  ];

  const safeItems = (items.length > 0 ? items : [
    { label: '傳統人工巡檢', x: 25, y: 28 },
    { label: '昂貴客製套裝', x: 78, y: 42 },
    { label: '智慧自動化方案', x: 82, y: 86, highlight: true },
  ]).slice(0, 7);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        paddingBottom: 42,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary, opacity: boardIn }}>{heading}</div>

      <div style={{ position: 'relative', width: 1080, height: 470, opacity: boardIn }}>
        {/* Y 軸頂底標籤 */}
        <div style={{ position: 'absolute', top: -6, left: '50%', transform: 'translateX(-50%)', fontSize: 18, fontWeight: 800, color: theme.accentBright }}>
          ↑ {yAxisTop}
        </div>
        <div style={{ position: 'absolute', bottom: -10, left: '50%', transform: 'translateX(-50%)', fontSize: 18, fontWeight: 700, color: theme.textMuted }}>
          ↓ {yAxisBottom}
        </div>
        {/* X 軸左右標籤 */}
        <div style={{ position: 'absolute', left: -24, top: '50%', transform: 'translate(-100%, -50%)', fontSize: 18, fontWeight: 700, color: theme.textMuted }}>
          ← {xAxisLeft}
        </div>
        <div style={{ position: 'absolute', right: -24, top: '50%', transform: 'translate(100%, -50%)', fontSize: 18, fontWeight: 800, color: theme.accentBright }}>
          {xAxisRight} →
        </div>

        {/* 2x2 網格底板 */}
        <div
          style={{
            position: 'absolute',
            inset: '26px 0',
            background: theme.bgCard,
            border: `1.5px solid ${theme.accentBorder}`,
            borderRadius: 22,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gridTemplateRows: '1fr 1fr',
            overflow: 'hidden',
            boxShadow: theme.shadowCard,
          }}
        >
          {qLabels.map((ql, idx) => {
            const isTopRight = idx === 1;
            return (
              <div
                key={idx}
                style={{
                  padding: '16px 22px',
                  background: isTopRight ? theme.accentSoft : 'transparent',
                  borderRight: idx % 2 === 0 ? `1.5px dashed ${theme.borderSubtle}` : undefined,
                  borderBottom: idx < 2 ? `1.5px dashed ${theme.borderSubtle}` : undefined,
                  display: 'flex',
                  justifyContent: idx % 2 === 0 ? 'flex-start' : 'flex-end',
                  alignItems: idx < 2 ? 'flex-start' : 'flex-end',
                }}
              >
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: isTopRight ? theme.accentBright : theme.textMuted,
                    opacity: 0.85,
                  }}
                >
                  {ql}
                </span>
              </div>
            );
          })}

          {/* 散點項目 */}
          {safeItems.map((it, idx) => {
            const pacing = getItemPacing(idx, safeItems.length, {
              startRatio: 0.1,
              endRatio: 0.74,
              activeScale: 1.08,
              pastOpacity: 0.9,
            });
            const leftPct = Math.max(10, Math.min(90, it.x));
            const topPct = 100 - Math.max(12, Math.min(88, it.y));

            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  opacity: pacing.opacity,
                  transform: `translate(-50%, -50%) scale(${pacing.reveal * pacing.focusScale})`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 18px',
                  borderRadius: 999,
                  background: it.highlight ? theme.accent : theme.bgCardElevated,
                  border: `2px solid ${
                    pacing.isActive || it.highlight ? theme.accentBright : theme.borderSubtle
                  }`,
                  boxShadow:
                    pacing.isActive || it.highlight
                      ? `0 0 28px ${theme.accentSoft}`
                      : theme.shadowCard,
                }}
              >
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: '50%',
                    background: it.highlight ? theme.textOnAccent : theme.accentBright,
                  }}
                />
                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 900,
                    color: it.highlight ? theme.textOnAccent : theme.textPrimary,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {it.label}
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
// 7. pros-cons — 優缺點雙欄權衡卡
// ============================================================================
export const ProsConsScene: React.FC<{
  heading: string;
  prosTitle?: string;
  pros: string[];
  consTitle?: string;
  cons: string[];
  verdict?: string;
  theme: ThemeTokens;
}> = ({ heading, prosTitle = '核心優勢 (Pros)', pros, consTitle = '潛在限制 (Cons)', cons, verdict, theme }) => {
  const { frame, fps, isPreview, audioDurationFrames, getItemDelay, getItemPacing } = useBeatPacing();
  const prosList = (pros.length > 0 ? pros : ['部署迅速立即可用']).slice(0, 4);
  const consList = (cons.length > 0 ? cons : ['初期需建立標準規範']).slice(0, 4);
  const totalItems = prosList.length + consList.length;

  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const prosCardIn = isPreview
    ? 1
    : spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 16, stiffness: 130 } });
  const consFirstDelay = getItemDelay(prosList.length, totalItems, {
    startRatio: 0.08,
    endRatio: 0.72,
  });
  const consCardIn = isPreview
    ? 1
    : spring({
        frame: Math.max(0, frame - Math.max(6, consFirstDelay - 6)),
        fps,
        config: { damping: 16, stiffness: 130 },
      });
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
        gap: 26,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>{heading}</div>

      <div style={{ width: 1240, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
        {/* 左欄 Pros */}
        <div
          style={{
            opacity: prosCardIn,
            transform: `translateX(${interpolate(prosCardIn, [0, 1], [-28, 0])}px)`,
            background: theme.bgCard,
            border: `2px solid ${theme.success}`,
            borderRadius: 22,
            padding: '28px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            boxShadow: theme.shadowCard,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 27, fontWeight: 900, color: theme.success }}>
            <IconResolver name="check" size={28} color={theme.success} />
            {prosTitle}
          </div>
          {prosList.map((p, i) => {
            const pacing = getItemPacing(i, totalItems, {
              startRatio: 0.08,
              endRatio: 0.72,
              activeScale: 1.025,
              pastOpacity: 0.9,
            });
            return (
              <div
                key={i}
                style={{
                  padding: '13px 18px',
                  borderRadius: 12,
                  background: theme.successSoft,
                  border: `1.5px solid ${pacing.isActive ? theme.accentBright : 'transparent'}`,
                  fontSize: 22,
                  fontWeight: 700,
                  color: theme.textPrimary,
                  opacity: pacing.opacity,
                  transform: `translateY(${interpolate(pacing.reveal, [0, 1], [14, 0])}px) scale(${pacing.focusScale})`,
                }}
              >
                ✓ {p}
              </div>
            );
          })}
        </div>

        {/* 右欄 Cons */}
        <div
          style={{
            opacity: consCardIn,
            transform: `translateX(${interpolate(consCardIn, [0, 1], [28, 0])}px)`,
            background: theme.bgCard,
            border: `2px solid ${theme.danger}`,
            borderRadius: 22,
            padding: '28px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            boxShadow: theme.shadowCard,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 27, fontWeight: 900, color: theme.danger }}>
            <IconResolver name="alert" size={28} color={theme.danger} />
            {consTitle}
          </div>
          {consList.map((c, i) => {
            const pacing = getItemPacing(prosList.length + i, totalItems, {
              startRatio: 0.08,
              endRatio: 0.72,
              activeScale: 1.025,
              pastOpacity: 0.9,
            });
            return (
              <div
                key={i}
                style={{
                  padding: '13px 18px',
                  borderRadius: 12,
                  background: theme.dangerSoft,
                  border: `1.5px solid ${pacing.isActive ? theme.accentBright : 'transparent'}`,
                  fontSize: 22,
                  fontWeight: 700,
                  color: theme.textPrimary,
                  opacity: pacing.opacity,
                  transform: `translateY(${interpolate(pacing.reveal, [0, 1], [14, 0])}px) scale(${pacing.focusScale})`,
                }}
              >
                ✕ {c}
              </div>
            );
          })}
        </div>
      </div>

      {verdict && (
        <div
          style={{
            padding: '12px 30px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontSize: 22,
            fontWeight: 800,
            opacity: verdictIn,
            transform: `translateY(${interpolate(verdictIn, [0, 1], [16, 0])}px) scale(${interpolate(
              verdictIn,
              [0, 1],
              [0.94, 1]
            )})`,
          }}
        >
          💡 決策建議：{verdict}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 8. three-tier-cards — 三欄方案／等級並列卡
// ============================================================================
export interface TierCardItem {
  tag: string;
  title: string;
  metric: string;
  points: string[];
  featured?: boolean;
}

export const ThreeTierCardsScene: React.FC<{
  heading: string;
  tiers: TierCardItem[];
  theme: ThemeTokens;
}> = ({ heading, tiers, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  const safeTiers = (tiers.length > 0 ? tiers : [
    { tag: 'BASIC', title: '輕量入門', metric: '單機版', points: ['快速驗證概念', '零額外硬體成本'] },
    { tag: 'RECOMMENDED', title: '標準主力', metric: '團隊版', points: ['自動化排程整合', '即時權限控管', '完整監控日誌'], featured: true },
    { tag: 'ENTERPRISE', title: '旗艦叢集', metric: '全廠版', points: ['跨區高可用備援', '客製內網安全隔離'] },
  ]).slice(0, 3);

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
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>{heading}</div>

      <div style={{ width: 1320, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 26, alignItems: 'stretch' }}>
        {safeTiers.map((t, idx) => {
          const pacing = getItemPacing(idx, safeTiers.length, {
            startRatio: 0.08,
            endRatio: 0.68,
            activeScale: 1.03,
            pastOpacity: 0.9,
          });
          const isLit = pacing.isActive || t.featured;
          return (
            <div
              key={idx}
              style={{
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(pacing.reveal, [0, 1], [28, t.featured ? -10 : 0])}px) scale(${pacing.focusScale})`,
                background: isLit ? theme.bgCardElevated : theme.bgCard,
                border: `${isLit ? 2.5 : 1.5}px solid ${isLit ? theme.accentBright : theme.borderSubtle}`,
                borderRadius: 24,
                padding: '30px 30px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                boxShadow: isLit ? `0 24px 64px ${theme.accentSoft}` : theme.shadowCard,
              }}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  padding: '4px 14px',
                  borderRadius: 999,
                  background: t.featured ? theme.accent : theme.borderSubtle,
                  color: t.featured ? theme.textOnAccent : theme.textMuted,
                  fontSize: 15,
                  fontWeight: 900,
                  fontFamily: theme.fontMono,
                }}
              >
                {t.tag}
              </span>
              <div style={{ fontSize: 30, fontWeight: 900, color: theme.textPrimary }}>{t.title}</div>
              <div style={{ fontSize: 34, fontWeight: 900, color: t.featured ? theme.accentBright : theme.textSecondary, fontFamily: theme.fontMono }}>
                {t.metric}
              </div>
              <div style={{ height: 1, background: theme.borderSubtle, margin: '4px 0' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {(t.points || []).slice(0, 4).map((pt, pIdx) => (
                  <div key={pIdx} style={{ fontSize: 20, color: theme.textSecondary, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ color: t.featured ? theme.accentBright : theme.success, fontWeight: 900 }}>✓</span>
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
