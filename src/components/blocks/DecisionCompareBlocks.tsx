import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ position: 'relative', width: 1080, height: 470 }}>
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
            boxShadow: '0 24px 64px rgba(0,0,0,0.48)',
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
                  borderRight: idx % 2 === 0 ? '1.5px dashed rgba(255,255,255,0.14)' : undefined,
                  borderBottom: idx < 2 ? '1.5px dashed rgba(255,255,255,0.14)' : undefined,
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
            const popIn = spring({
              frame: Math.max(0, frame - 8 - idx * 5),
              fps,
              config: { damping: 13, stiffness: 150 },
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
                  transform: `translate(-50%, -50%) scale(${popIn})`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '9px 18px',
                  borderRadius: 999,
                  background: it.highlight ? theme.accent : theme.bgCardElevated,
                  border: `2px solid ${it.highlight ? theme.accentBright : 'rgba(255,255,255,0.22)'}`,
                  boxShadow: it.highlight ? `0 0 28px ${theme.accentSoft}` : '0 8px 20px rgba(0,0,0,0.4)',
                }}
              >
                <span
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: '50%',
                    background: it.highlight ? '#111' : theme.accentBright,
                  }}
                />
                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 900,
                    color: it.highlight ? '#111' : theme.textPrimary,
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardIn = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 16, stiffness: 130 } });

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
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 1240, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 28 }}>
        {/* 左欄 Pros */}
        <div
          style={{
            opacity: cardIn,
            transform: `translateX(${interpolate(cardIn, [0, 1], [-28, 0])}px)`,
            background: theme.bgCard,
            border: `2px solid ${theme.success}`,
            borderRadius: 22,
            padding: '28px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            boxShadow: '0 20px 52px rgba(0,0,0,0.42)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 27, fontWeight: 900, color: theme.success }}>
            <IconResolver name="check" size={28} color={theme.success} />
            {prosTitle}
          </div>
          {(pros.length > 0 ? pros : ['部署迅速立即可用']).slice(0, 4).map((p, i) => (
            <div
              key={i}
              style={{
                padding: '13px 18px',
                borderRadius: 12,
                background: theme.successSoft,
                fontSize: 22,
                fontWeight: 700,
                color: theme.textPrimary,
              }}
            >
              ✓ {p}
            </div>
          ))}
        </div>

        {/* 右欄 Cons */}
        <div
          style={{
            opacity: cardIn,
            transform: `translateX(${interpolate(cardIn, [0, 1], [28, 0])}px)`,
            background: theme.bgCard,
            border: `2px solid ${theme.danger}`,
            borderRadius: 22,
            padding: '28px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            boxShadow: '0 20px 52px rgba(0,0,0,0.42)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 27, fontWeight: 900, color: theme.danger }}>
            <IconResolver name="alert" size={28} color={theme.danger} />
            {consTitle}
          </div>
          {(cons.length > 0 ? cons : ['初期需建立標準規範']).slice(0, 4).map((c, i) => (
            <div
              key={i}
              style={{
                padding: '13px 18px',
                borderRadius: 12,
                background: theme.dangerSoft,
                fontSize: 22,
                fontWeight: 700,
                color: theme.textPrimary,
              }}
            >
              ✕ {c}
            </div>
          ))}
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 1320, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 26, alignItems: 'stretch' }}>
        {safeTiers.map((t, idx) => {
          const pop = spring({
            frame: Math.max(0, frame - 5 - idx * 5),
            fps,
            config: { damping: 15, stiffness: 130 },
          });
          return (
            <div
              key={idx}
              style={{
                opacity: pop,
                transform: `translateY(${interpolate(pop, [0, 1], [28, t.featured ? -10 : 0])}px)`,
                background: t.featured ? theme.bgCardElevated : theme.bgCard,
                border: `${t.featured ? 2.5 : 1.5}px solid ${t.featured ? theme.accentBright : 'rgba(255,255,255,0.14)'}`,
                borderRadius: 24,
                padding: '30px 30px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                boxShadow: t.featured ? `0 24px 64px ${theme.accentSoft}` : '0 18px 44px rgba(0,0,0,0.4)',
              }}
            >
              <span
                style={{
                  alignSelf: 'flex-start',
                  padding: '4px 14px',
                  borderRadius: 999,
                  background: t.featured ? theme.accent : 'rgba(255,255,255,0.08)',
                  color: t.featured ? '#111' : theme.textMuted,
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
              <div style={{ height: 1, background: 'rgba(255,255,255,0.1)', margin: '4px 0' }} />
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
