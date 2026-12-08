import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 9. swimlane-board — 跨角色泳道交接圖
// ============================================================================
export interface SwimlaneRowItem {
  actor: string;
  icon?: IconName;
  steps: string[];
}

export const SwimlaneBoardScene: React.FC<{
  heading: string;
  lanes: SwimlaneRowItem[];
  theme: ThemeTokens;
}> = ({ heading, lanes, theme }) => {
  const { getItemPacing } = useBeatPacing();

  const safeLanes = (lanes.length > 0 ? lanes : [
    { actor: '前端介面', icon: 'laptop' as IconName, steps: ['送出表單請求', '即時渲染進度'] },
    { actor: 'API 閘道', icon: 'cpu' as IconName, steps: ['權限驗證', '派發非同步任務'] },
    { actor: '背景引擎', icon: 'layers' as IconName, steps: ['執行運算寫入結果'] },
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
        gap: 26,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div
        style={{
          width: 1280,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {safeLanes.map((lane, lIdx) => {
          const p = getItemPacing(lIdx, safeLanes.length, {
            startRatio: 0.06,
            endRatio: 0.74,
            damping: 15,
            stiffness: 130,
          });
          return (
            <div
              key={lIdx}
              style={{
                opacity: p.opacity,
                transform: `translateX(${interpolate(p.reveal, [0, 1], [-24, 0])}px) scale(${p.focusScale})`,
                background: p.isActive ? theme.bgCardElevated : theme.bgCard,
                border: `${p.isActive ? '2px' : '1.5px'} solid ${
                  p.isActive ? theme.accentBright : lIdx === 1 ? theme.accentBorder : theme.borderSubtle
                }`,
                borderRadius: 20,
                padding: '18px 26px',
                display: 'grid',
                gridTemplateColumns: '230px 1fr',
                alignItems: 'center',
                gap: 24,
                boxShadow: p.isActive
                  ? `${theme.shadowCard}, 0 0 28px ${theme.accentSoft}`
                  : theme.shadowCard,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  borderRight: `1.5px solid ${theme.borderSubtle}`,
                  paddingRight: 18,
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 12,
                    background: theme.accentSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconResolver name={lane.icon || 'layers'} size={24} color={theme.accentBright} />
                </div>
                <span style={{ fontSize: 23, fontWeight: 900, color: theme.textPrimary }}>{lane.actor}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                {(lane.steps || []).slice(0, 4).map((st, sIdx) => (
                  <React.Fragment key={sIdx}>
                    {sIdx > 0 && (
                      <span style={{ color: theme.accentBright, fontSize: 24, fontWeight: 900 }}>→</span>
                    )}
                    <div
                      style={{
                        padding: '12px 22px',
                        borderRadius: 14,
                        background: theme.surfaceMuted,
                        border: `1px solid ${theme.borderSubtle}`,
                        fontSize: 21,
                        fontWeight: 700,
                        color: theme.textPrimary,
                      }}
                    >
                      {st}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 10. loop-flywheel — 閉環飛輪強化循環
// ============================================================================
export interface FlywheelNodeItem {
  title: string;
  desc: string;
  icon?: IconName;
}

export const LoopFlywheelScene: React.FC<{
  centerTitle: string;
  centerSub?: string;
  nodes: FlywheelNodeItem[];
  theme: ThemeTokens;
}> = ({ centerTitle, centerSub, nodes, theme }) => {
  const { frame, getItemPacing } = useBeatPacing();

  const safeNodes = (nodes.length >= 3 ? nodes : [
    { title: '收集實況數據', desc: '自動彙整回饋', icon: 'file' as IconName },
    { title: '模型分析優化', desc: '提煉精準規則', icon: 'cpu' as IconName },
    { title: '自動部署執行', desc: '縮短反應週期', icon: 'zap' as IconName },
    { title: '放大產線效益', desc: '持續正向累積', icon: 'star' as IconName },
  ]).slice(0, 5);

  const n = safeNodes.length;
  const rx = 380;
  const ry = 195;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 42,
      }}
    >
      {/* 動態旋轉飛輪虛線環 */}
      <svg width={960} height={540} viewBox="0 0 960 540" style={{ position: 'absolute' }}>
        <ellipse
          cx={480}
          cy={270}
          rx={rx}
          ry={ry}
          fill="none"
          stroke={theme.accentBorder}
          strokeWidth={3}
          strokeDasharray="14 10"
          strokeDashoffset={-frame * 1.4}
        />
      </svg>

      {/* 中心核心累積節點 */}
      <div
        style={{
          width: 280,
          height: 160,
          borderRadius: 999,
          background: theme.bgCardElevated,
          border: `2.5px solid ${theme.accentBright}`,
          boxShadow: `0 0 48px ${theme.accentSoft}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '16px 24px',
          zIndex: 2,
        }}
      >
        <div style={{ fontSize: 28, fontWeight: 900, color: theme.accentBright }}>↻ {centerTitle}</div>
        {centerSub && <div style={{ fontSize: 18, color: theme.textSecondary, marginTop: 6 }}>{centerSub}</div>}
      </div>

      {/* 環繞節點 */}
      {safeNodes.map((nd, idx) => {
        const p = getItemPacing(idx, safeNodes.length, {
          startRatio: 0.06,
          endRatio: 0.76,
          damping: 14,
          stiffness: 130,
        });
        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
        const x = Math.cos(angle) * rx;
        const y = Math.sin(angle) * ry;

        return (
          <div
            key={idx}
            style={{
              position: 'absolute',
              opacity: p.opacity,
              transform: `translate(${x}px, ${y}px) scale(${p.reveal * p.focusScale})`,
              width: 280,
              background: p.isActive ? theme.bgCardElevated : theme.bgCard,
              border: `${p.isActive ? '2px' : '1.5px'} solid ${
                p.isActive ? theme.accentBright : theme.accentBorder
              }`,
              borderRadius: 18,
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              boxShadow: p.isActive
                ? `${theme.shadowCard}, 0 0 30px ${theme.accentSoft}`
                : theme.shadowCard,
              zIndex: p.isActive ? 4 : 3,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: theme.accentSoft,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconResolver name={nd.icon || 'zap'} size={22} color={theme.accentBright} />
            </div>
            <div>
              <div style={{ fontSize: 21, fontWeight: 900, color: theme.textPrimary }}>
                {idx + 1}. {nd.title}
              </div>
              <div style={{ fontSize: 16.5, color: theme.textMuted, marginTop: 2 }}>{nd.desc}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// 11. kanban-board — 三欄 WIP 看板系統卡
// ============================================================================
export interface KanbanCardEntry {
  title: string;
  tag: string;
  highlight?: boolean;
}

export interface KanbanColumnItem {
  title: string;
  badge?: string;
  cards: KanbanCardEntry[];
}

export const KanbanBoardScene: React.FC<{
  heading: string;
  columns: KanbanColumnItem[];
  theme: ThemeTokens;
}> = ({ heading, columns, theme }) => {
  const { getItemPacing } = useBeatPacing();

  const safeCols = (columns.length > 0 ? columns : [
    { title: '待處理佇列', badge: '2', cards: [{ title: '批次報表匯入', tag: 'QUEUE' }] },
    { title: '進行中 WIP', badge: 'WIP 2/3', cards: [{ title: '即時異常根因推論', tag: 'RUNNING', highlight: true }] },
    { title: '已驗證完成', badge: '12', cards: [{ title: '產線看板自動派送', tag: 'DONE' }] },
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
        gap: 28,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 1320, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 24 }}>
        {safeCols.map((col, cIdx) => {
          const p = getItemPacing(cIdx, safeCols.length, {
            startRatio: 0.06,
            endRatio: 0.72,
            damping: 15,
            stiffness: 130,
          });
          return (
            <div
              key={cIdx}
              style={{
                opacity: p.opacity,
                transform: `translateY(${interpolate(p.reveal, [0, 1], [22, 0])}px) scale(${p.focusScale})`,
                background: p.isActive ? theme.bgCardElevated : theme.bgCard,
                border: `${p.isActive ? '2px' : '1.5px'} solid ${
                  p.isActive ? theme.accentBright : cIdx === 1 ? theme.accentBorder : theme.borderSubtle
                }`,
                borderRadius: 22,
                padding: '22px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                minHeight: 340,
                boxShadow: p.isActive
                  ? `${theme.shadowCard}, 0 0 28px ${theme.accentSoft}`
                  : theme.shadowCard,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: `1px solid ${theme.borderSubtle}` }}>
                <span style={{ fontSize: 23, fontWeight: 900, color: theme.textPrimary }}>{col.title}</span>
                {col.badge && (
                  <span
                    style={{
                      padding: '3px 12px',
                      borderRadius: 999,
                      background: cIdx === 1 ? theme.accentSoft : theme.borderSubtle,
                      color: cIdx === 1 ? theme.accentBright : theme.textMuted,
                      fontFamily: theme.fontMono,
                      fontSize: 15,
                      fontWeight: 800,
                    }}
                  >
                    {col.badge}
                  </span>
                )}
              </div>

              {(col.cards || []).slice(0, 3).map((card, kIdx) => (
                <div
                  key={kIdx}
                  style={{
                    padding: '16px 18px',
                    borderRadius: 14,
                    background: card.highlight ? theme.bgCardElevated : theme.surfaceMuted,
                    border: `1.5px solid ${card.highlight ? theme.accentBright : theme.borderSubtle}`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      alignSelf: 'flex-start',
                      fontSize: 13,
                      fontWeight: 800,
                      fontFamily: theme.fontMono,
                      color: card.highlight ? theme.accentBright : theme.textMuted,
                    }}
                  >
                    {card.tag}
                  </span>
                  <span style={{ fontSize: 20, fontWeight: 800, color: theme.textPrimary }}>{card.title}</span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 12. state-machine — 狀態機轉換與條件護欄圖
// ============================================================================
export interface StateNodeItem {
  name: string;
  desc: string;
  kind?: 'initial' | 'active' | 'warning' | 'done';
}

export interface StateTransitionItem {
  fromIndex: number;
  toIndex: number;
  guard: string;
}

export const StateMachineScene: React.FC<{
  heading: string;
  states: StateNodeItem[];
  transitions: StateTransitionItem[];
  theme: ThemeTokens;
}> = ({ heading, states, transitions, theme }) => {
  const { getItemPacing } = useBeatPacing();

  const safeStates = (states.length >= 2 ? states : [
    { name: 'IDLE 待命', desc: '等待觸發事件', kind: 'initial' as const },
    { name: 'RUNNING 執行中', desc: '鎖定資源處理', kind: 'active' as const },
    { name: 'RETRY 重試護欄', desc: '指數退避保護', kind: 'warning' as const },
    { name: 'COMMITTED 完成', desc: '寫入稽核紀錄', kind: 'done' as const },
  ]).slice(0, 4);

  const kindColor = (k?: string) => {
    if (k === 'active') return theme.accentBright;
    if (k === 'warning') return theme.danger;
    if (k === 'done') return theme.success;
    return theme.textSecondary;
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
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 1340, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
        {safeStates.map((st, idx) => {
          const p = getItemPacing(idx, safeStates.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 15,
            stiffness: 135,
          });
          const guardText = transitions.find((t) => t.fromIndex === idx)?.guard || '條件成立';
          const c = kindColor(st.kind);

          return (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    opacity: p.opacity,
                  }}
                >
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 6,
                      background: theme.surfaceMuted,
                      fontFamily: theme.fontMono,
                      fontSize: 14,
                      color: theme.accentBright,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    [{transitions.find((t) => t.toIndex === idx)?.guard || guardText}]
                  </span>
                  <span style={{ fontSize: 28, fontWeight: 900, color: theme.accentBright }}>──▶</span>
                </div>
              )}

              <div
                style={{
                  opacity: p.opacity,
                  transform: `scale(${p.reveal * p.focusScale})`,
                  flex: 1,
                  background: p.isActive ? theme.bgCardElevated : theme.bgCard,
                  border: `2px solid ${p.isActive ? theme.accentBright : c}`,
                  borderRadius: 20,
                  padding: '24px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  gap: 10,
                  boxShadow: p.isActive
                    ? `${theme.shadowCard}, 0 0 36px ${theme.accentSoft}`
                    : st.kind === 'active'
                      ? `0 0 24px ${theme.accentSoft}`
                      : theme.shadowCard,
                }}
              >
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: c,
                  }}
                />
                <div style={{ fontSize: 23, fontWeight: 900, color: theme.textPrimary }}>{st.name}</div>
                <div style={{ fontSize: 17.5, color: theme.textMuted }}>{st.desc}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
