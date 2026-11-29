import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 17. fishbone-cause — 魚骨圖根因分析
// ============================================================================
export interface FishboneCategoryItem {
  name: string;
  causes: string[];
  icon?: IconName;
}

export const FishboneCauseScene: React.FC<{
  effectTitle: string;
  categories: FishboneCategoryItem[];
  theme: ThemeTokens;
}> = ({ effectTitle, categories, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const spineIn = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });

  const safeCats = (categories.length >= 2 ? categories : [
    { name: '查詢架構', causes: ['全表掃描無索引', '高頻輪詢拖慢 DB'], icon: 'layers' as IconName },
    { name: '網路與傳輸', causes: ['重複傳送冗餘欄位'], icon: 'globe' as IconName },
    { name: '前端渲染', causes: ['畫面重繪未節流'], icon: 'laptop' as IconName },
    { name: '權限與設定', causes: ['缺乏連線池上限'], icon: 'wrench' as IconName },
  ]).slice(0, 4);

  const topCats = safeCats.filter((_, i) => i % 2 === 0);
  const botCats = safeCats.filter((_, i) => i % 2 === 1);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 42,
      }}
    >
      <div style={{ width: 1320, display: 'grid', gridTemplateColumns: '1fr 300px', alignItems: 'center', gap: 20 }}>
        {/* 左側上下魚骨分支 + 中央主骨 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* 上排成因 */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, topCats.length)}, 1fr)`, gap: 22 }}>
            {topCats.map((c, idx) => (
              <div
                key={idx}
                style={{
                  background: theme.bgCard,
                  border: '1.5px solid rgba(255,255,255,0.15)',
                  borderRadius: 18,
                  padding: '18px 22px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 900, color: theme.accentBright, marginBottom: 10 }}>
                  <IconResolver name={c.icon || 'alert'} size={22} color={theme.accentBright} />
                  {c.name}
                </div>
                {(c.causes || []).slice(0, 2).map((cs, i) => (
                  <div key={i} style={{ fontSize: 18.5, color: theme.textSecondary, marginTop: 6 }}>• {cs}</div>
                ))}
              </div>
            ))}
          </div>

          {/* 中央魚骨主幹箭頭 */}
          <div style={{ display: 'flex', alignItems: 'center', width: `${spineIn * 100}%` }}>
            <div style={{ flex: 1, height: 6, borderRadius: 999, background: theme.accentBright }} />
            <span style={{ fontSize: 32, color: theme.accentBright, marginLeft: -6 }}>▶</span>
          </div>

          {/* 下排成因 */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, botCats.length)}, 1fr)`, gap: 22 }}>
            {botCats.map((c, idx) => (
              <div
                key={idx}
                style={{
                  background: theme.bgCard,
                  border: '1.5px solid rgba(255,255,255,0.15)',
                  borderRadius: 18,
                  padding: '18px 22px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 22, fontWeight: 900, color: theme.accentBright, marginBottom: 10 }}>
                  <IconResolver name={c.icon || 'wrench'} size={22} color={theme.accentBright} />
                  {c.name}
                </div>
                {(c.causes || []).slice(0, 2).map((cs, i) => (
                  <div key={i} style={{ fontSize: 18.5, color: theme.textSecondary, marginTop: 6 }}>• {cs}</div>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 右側問題魚頭 */}
        <div
          style={{
            background: theme.dangerSoft,
            border: `2.5px solid ${theme.danger}`,
            borderRadius: 24,
            padding: '32px 26px',
            textAlign: 'center',
            boxShadow: '0 20px 52px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 900, color: theme.danger, fontFamily: theme.fontMono, marginBottom: 10 }}>
            ROOT EFFECT
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, color: theme.textPrimary, lineHeight: 1.35 }}>
            {effectTitle}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 18. venn-diagram — 雙圓交集文氏圖
// ============================================================================
export interface VennSideData {
  title: string;
  points: string[];
}

export const VennDiagramScene: React.FC<{
  heading: string;
  leftCircle: VennSideData;
  rightCircle: VennSideData;
  overlapTitle: string;
  overlapDesc?: string;
  theme: ThemeTokens;
}> = ({ heading, leftCircle, rightCircle, overlapTitle, overlapDesc, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const merge = spring({ frame: Math.max(0, frame - 5), fps, config: { damping: 16, stiffness: 110 } });
  const offset = interpolate(merge, [0, 1], [270, 185]);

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

      <div style={{ position: 'relative', width: 1140, height: 440, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* 左圓 */}
        <div
          style={{
            position: 'absolute',
            transform: `translateX(${-offset}px)`,
            width: 470,
            height: 420,
            borderRadius: '50%',
            background: 'rgba(56, 189, 248, 0.12)',
            border: '2px solid rgba(56, 189, 248, 0.55)',
            padding: '72px 130px 40px 54px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 26, fontWeight: 900, color: '#7dd3fc' }}>{leftCircle.title}</div>
          {(leftCircle.points || []).slice(0, 3).map((p, i) => (
            <div key={i} style={{ fontSize: 19, color: theme.textSecondary }}>• {p}</div>
          ))}
        </div>

        {/* 右圓 */}
        <div
          style={{
            position: 'absolute',
            transform: `translateX(${offset}px)`,
            width: 470,
            height: 420,
            borderRadius: '50%',
            background: theme.accentSoft,
            border: `2px solid ${theme.accentBorder}`,
            padding: '72px 54px 40px 130px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            textAlign: 'right',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 26, fontWeight: 900, color: theme.accentBright }}>{rightCircle.title}</div>
          {(rightCircle.points || []).slice(0, 3).map((p, i) => (
            <div key={i} style={{ fontSize: 19, color: theme.textSecondary }}>{p} •</div>
          ))}
        </div>

        {/* 中央交集黃金核心 */}
        <div
          style={{
            position: 'relative',
            zIndex: 3,
            width: 240,
            padding: '22px 20px',
            borderRadius: 20,
            background: theme.bgCardElevated,
            border: `2.5px solid ${theme.accentBright}`,
            boxShadow: `0 0 40px ${theme.accentSoft}`,
            textAlign: 'center',
            transform: `scale(${merge})`,
          }}
        >
          <div style={{ fontSize: 14, fontFamily: theme.fontMono, fontWeight: 900, color: theme.accentBright, marginBottom: 6 }}>
            SWEET SPOT
          </div>
          <div style={{ fontSize: 24, fontWeight: 900, color: theme.textPrimary }}>{overlapTitle}</div>
          {overlapDesc && <div style={{ fontSize: 17, color: theme.textSecondary, marginTop: 6 }}>{overlapDesc}</div>}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 19. org-tree — 樹狀層級架構／模組拆解圖
// ============================================================================
export interface OrgTreeChildNode {
  title: string;
  sub?: string;
  items: string[];
  highlight?: boolean;
}

export const OrgTreeScene: React.FC<{
  rootTitle: string;
  rootSub?: string;
  childrenNodes: OrgTreeChildNode[];
  theme: ThemeTokens;
}> = ({ rootTitle, rootSub, childrenNodes, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeKids = (childrenNodes.length > 0 ? childrenNodes : [
    { title: '資料擷取子系統', sub: 'Ingestion', items: ['URL 爬蟲', 'PDF 解析'] },
    { title: 'AI 編排核心', sub: 'Orchestrator', items: ['劇本生成', '積木去重'], highlight: true },
    { title: '輸出渲染管線', sub: 'Renderer', items: ['語音合成', 'MP4 壓縮'] },
  ]).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 18,
        paddingBottom: 44,
      }}
    >
      {/* 頂層根節點 */}
      <div
        style={{
          padding: '18px 44px',
          borderRadius: 20,
          background: theme.bgCardElevated,
          border: `2.5px solid ${theme.accentBright}`,
          textAlign: 'center',
          boxShadow: `0 0 36px ${theme.accentSoft}`,
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 900, color: theme.textPrimary }}>{rootTitle}</div>
        {rootSub && <div style={{ fontSize: 17, color: theme.accentBright, fontFamily: theme.fontMono, marginTop: 4 }}>{rootSub}</div>}
      </div>

      {/* 垂直與水平分叉線 */}
      <div style={{ width: 920, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ width: 3, height: 24, background: theme.accentBorder }} />
        <div style={{ width: '80%', height: 3, background: theme.accentBorder }} />
      </div>

      {/* 子節點卡片列 */}
      <div style={{ width: 1280, display: 'grid', gridTemplateColumns: `repeat(${safeKids.length}, 1fr)`, gap: 22 }}>
        {safeKids.map((kid, idx) => {
          const pop = spring({
            frame: Math.max(0, frame - 6 - idx * 5),
            fps,
            config: { damping: 15, stiffness: 130 },
          });
          return (
            <div
              key={idx}
              style={{
                opacity: pop,
                transform: `translateY(${interpolate(pop, [0, 1], [20, 0])}px)`,
                background: theme.bgCard,
                border: `1.5px solid ${kid.highlight ? theme.accentBright : 'rgba(255,255,255,0.14)'}`,
                borderRadius: 20,
                padding: '22px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 23, fontWeight: 900, color: kid.highlight ? theme.accentBright : theme.textPrimary }}>
                {kid.title}
              </div>
              {kid.sub && <div style={{ fontSize: 15, fontFamily: theme.fontMono, color: theme.textMuted }}>{kid.sub}</div>}
              <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', margin: '4px 0' }} />
              {(kid.items || []).slice(0, 3).map((it, i) => (
                <div key={i} style={{ fontSize: 18.5, color: theme.textSecondary }}>▸ {it}</div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 20. sankey-flow — 桑基分流比例圖
// ============================================================================
export interface SankeyBranchFlow {
  targetTitle: string;
  amountLabel: string;
  weight: number;
  highlight?: boolean;
}

export const SankeyFlowScene: React.FC<{
  heading: string;
  sourceTitle: string;
  sourceTotal: string;
  flows: SankeyBranchFlow[];
  theme: ThemeTokens;
}> = ({ heading, sourceTitle, sourceTotal, flows, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const draw = spring({ frame: Math.max(0, frame - 5), fps, config: { damping: 16, stiffness: 100 } });

  const safeFlows = (flows.length >= 2 ? flows : [
    { targetTitle: '自動快取命中', amountLabel: '65%', weight: 65, highlight: true },
    { targetTitle: '輕量規則處理', amountLabel: '25%', weight: 25 },
    { targetTitle: '深度模型推論', amountLabel: '10%', weight: 10 },
  ]).slice(0, 4);

  const totalW = Math.max(1, safeFlows.reduce((acc, f) => acc + Math.max(5, f.weight), 0));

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

      <div style={{ width: 1240, display: 'grid', gridTemplateColumns: '290px 1fr 360px', alignItems: 'center', gap: 0 }}>
        {/* 左側總來源 */}
        <div
          style={{
            background: theme.bgCardElevated,
            border: `2px solid ${theme.accentBorder}`,
            borderRadius: 22,
            padding: '36px 26px',
            textAlign: 'center',
            zIndex: 2,
          }}
        >
          <div style={{ fontSize: 22, color: theme.textSecondary, fontWeight: 700 }}>{sourceTitle}</div>
          <div style={{ fontSize: 44, fontWeight: 900, color: theme.accentBright, fontFamily: theme.fontMono, marginTop: 8 }}>
            {sourceTotal}
          </div>
        </div>

        {/* 中間貝茲寬帶分流 SVG */}
        <svg width="100%" height={360} viewBox="0 0 590 360" preserveAspectRatio="none">
          {safeFlows.map((fl, idx) => {
            const dstY = ((idx + 0.5) / safeFlows.length) * 360;
            const strokeW = Math.max(10, (Math.max(5, fl.weight) / totalW) * 110) * draw;
            return (
              <path
                key={idx}
                d={`M 0 180 C 260 180, 330 ${dstY}, 590 ${dstY}`}
                fill="none"
                stroke={fl.highlight ? theme.accentBright : 'rgba(255,255,255,0.22)'}
                strokeWidth={strokeW}
                strokeOpacity={fl.highlight ? 0.72 : 0.45}
              />
            );
          })}
        </svg>

        {/* 右側分流目標卡 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, zIndex: 2 }}>
          {safeFlows.map((fl, idx) => (
            <div
              key={idx}
              style={{
                background: theme.bgCard,
                border: `1.5px solid ${fl.highlight ? theme.accentBright : 'rgba(255,255,255,0.14)'}`,
                borderRadius: 16,
                padding: '16px 22px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 21, fontWeight: 800, color: theme.textPrimary }}>{fl.targetTitle}</span>
              <span
                style={{
                  fontFamily: theme.fontMono,
                  fontSize: 24,
                  fontWeight: 900,
                  color: fl.highlight ? theme.accentBright : theme.textSecondary,
                }}
              >
                {fl.amountLabel}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
