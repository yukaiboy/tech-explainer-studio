import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';

// ============================================================================
// 13. api-endpoint — REST / Webhook 請求與回應雙窗檢視器
// ============================================================================
export const ApiEndpointScene: React.FC<{
  method: string;
  endpoint: string;
  statusText?: string;
  latency?: string;
  requestLines: string[];
  responseLines: string[];
  theme: ThemeTokens;
}> = ({
  method = 'POST',
  endpoint = '/api/v1/dispatch',
  statusText = '200 OK',
  latency = '18ms',
  requestLines,
  responseLines,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const barIn = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const leftIn = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 16, stiffness: 120 } });
  const rightIn = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 16, stiffness: 120 } });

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
        paddingBottom: 44,
      }}
    >
      {/* 頂部 URL 路由膠囊列 */}
      <div
        style={{
          width: 1260,
          opacity: barIn,
          transform: `translateY(${interpolate(barIn, [0, 1], [-16, 0])}px)`,
          background: theme.bgCardElevated,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 18,
          padding: '16px 26px',
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          boxShadow: '0 16px 40px rgba(0,0,0,0.42)',
        }}
      >
        <span
          style={{
            padding: '6px 16px',
            borderRadius: 10,
            background: theme.accent,
            color: '#111',
            fontFamily: theme.fontMono,
            fontSize: 20,
            fontWeight: 900,
          }}
        >
          {method.toUpperCase()}
        </span>
        <span style={{ fontFamily: theme.fontMono, fontSize: 24, fontWeight: 700, color: theme.textPrimary, flex: 1 }}>
          {endpoint}
        </span>
        <span
          style={{
            padding: '5px 14px',
            borderRadius: 999,
            background: theme.successSoft,
            color: theme.success,
            fontFamily: theme.fontMono,
            fontSize: 18,
            fontWeight: 800,
          }}
        >
          ● {statusText}
        </span>
        {latency && (
          <span style={{ fontFamily: theme.fontMono, fontSize: 18, color: theme.textMuted }}>{latency}</span>
        )}
      </div>

      {/* 左右 Request / Response 視窗 */}
      <div style={{ width: 1260, display: 'grid', gridTemplateColumns: '1fr 64px 1fr', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            opacity: leftIn,
            background: theme.bgCard,
            border: '1.5px solid rgba(255,255,255,0.14)',
            borderRadius: 20,
            padding: '22px 26px',
            minHeight: 300,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 800, color: theme.textMuted, fontFamily: theme.fontMono, marginBottom: 14 }}>
            REQUEST PAYLOAD
          </div>
          {(requestLines.length > 0 ? requestLines : ['{', '  "task": "sync_metrics",', '  "priority": "high"', '}']).slice(0, 8).map((ln, idx) => (
            <div key={idx} style={{ fontFamily: theme.fontMono, fontSize: 20, color: theme.textSecondary, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
              {ln}
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', fontSize: 34, fontWeight: 900, color: theme.accentBright }}>⟹</div>

        <div
          style={{
            opacity: rightIn,
            background: theme.bgCard,
            border: `2px solid ${theme.accentBorder}`,
            borderRadius: 20,
            padding: '22px 26px',
            minHeight: 300,
            boxShadow: `0 0 36px ${theme.accentSoft}`,
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 800, color: theme.accentBright, fontFamily: theme.fontMono, marginBottom: 14 }}>
            RESPONSE 200 JSON
          </div>
          {(responseLines.length > 0 ? responseLines : ['{', '  "ok": true,', '  "syncedNodes": 24', '}']).slice(0, 8).map((ln, idx) => (
            <div key={idx} style={{ fontFamily: theme.fontMono, fontSize: 20, color: theme.textPrimary, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
              {ln}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 14. db-schema — 資料表關聯結構卡
// ============================================================================
export interface DbSchemaField {
  name: string;
  dataType: string;
  keyKind?: 'PK' | 'FK' | 'NONE';
}

export interface DbSchemaTableItem {
  tableName: string;
  fields: DbSchemaField[];
}

export const DbSchemaScene: React.FC<{
  heading: string;
  relationLabel?: string;
  tables: DbSchemaTableItem[];
  theme: ThemeTokens;
}> = ({ heading, relationLabel = '1 : N 關聯索引', tables, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeTables = (tables.length >= 2 ? tables : [
    {
      tableName: 'episodes',
      fields: [
        { name: 'id', dataType: 'VARCHAR(32)', keyKind: 'PK' as const },
        { name: 'title', dataType: 'TEXT', keyKind: 'NONE' as const },
        { name: 'fps', dataType: 'INT', keyKind: 'NONE' as const },
      ],
    },
    {
      tableName: 'episode_beats',
      fields: [
        { name: 'beat_id', dataType: 'VARCHAR(32)', keyKind: 'PK' as const },
        { name: 'episode_id', dataType: 'VARCHAR(32)', keyKind: 'FK' as const },
        { name: 'visual_json', dataType: 'JSONB', keyKind: 'NONE' as const },
      ],
    },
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
        gap: 30,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
        {safeTables.map((tb, idx) => {
          const pop = spring({
            frame: Math.max(0, frame - 5 - idx * 6),
            fps,
            config: { damping: 15, stiffness: 130 },
          });
          return (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 15, fontFamily: theme.fontMono, color: theme.accentBright, fontWeight: 800 }}>
                    {relationLabel}
                  </span>
                  <span style={{ fontSize: 28, color: theme.accentBright, fontWeight: 900 }}>───▶</span>
                </div>
              )}

              <div
                style={{
                  opacity: pop,
                  transform: `scale(${pop})`,
                  flex: 1,
                  background: theme.bgCard,
                  border: `1.5px solid ${theme.accentBorder}`,
                  borderRadius: 20,
                  overflow: 'hidden',
                  boxShadow: '0 20px 52px rgba(0,0,0,0.46)',
                }}
              >
                <div
                  style={{
                    padding: '15px 22px',
                    background: theme.accentSoft,
                    borderBottom: `1px solid ${theme.accentBorder}`,
                    fontFamily: theme.fontMono,
                    fontSize: 22,
                    fontWeight: 900,
                    color: theme.accentBright,
                  }}
                >
                  ⊞ {tb.tableName}
                </div>
                <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(tb.fields || []).slice(0, 5).map((f, fIdx) => (
                    <div
                      key={fIdx}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.04)',
                        fontFamily: theme.fontMono,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {f.keyKind && f.keyKind !== 'NONE' && (
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 6,
                              background: f.keyKind === 'PK' ? theme.accent : 'rgba(56,189,248,0.2)',
                              color: f.keyKind === 'PK' ? '#111' : '#7dd3fc',
                              fontSize: 13,
                              fontWeight: 900,
                            }}
                          >
                            {f.keyKind}
                          </span>
                        )}
                        <span style={{ fontSize: 19, fontWeight: 700, color: theme.textPrimary }}>{f.name}</span>
                      </div>
                      <span style={{ fontSize: 16, color: theme.textMuted }}>{f.dataType}</span>
                    </div>
                  ))}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 15. architecture-layers — 橫向系統分層架構圖
// ============================================================================
export interface ArchLayerItem {
  layerName: string;
  badge?: string;
  modules: string[];
  highlight?: boolean;
}

export const ArchitectureLayersScene: React.FC<{
  heading: string;
  layers: ArchLayerItem[];
  theme: ThemeTokens;
}> = ({ heading, layers, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeLayers = (layers.length > 0 ? layers : [
    { layerName: '互動展示層', badge: 'UI', modules: ['Web 戰情看板', '行動端推播', '電視牆輪播'] },
    { layerName: '核心編排層', badge: 'CORE', modules: ['規則引擎', '權限閘道', '即時聚合器'], highlight: true },
    { layerName: '基礎資料層', badge: 'DATA', modules: ['時序資料庫', '快取叢集', '事件佇列'] },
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

      <div style={{ width: 1260, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {safeLayers.map((ly, idx) => {
          const pop = spring({
            frame: Math.max(0, frame - 4 - idx * 5),
            fps,
            config: { damping: 16, stiffness: 130 },
          });
          return (
            <div
              key={idx}
              style={{
                opacity: pop,
                transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px)`,
                background: ly.highlight ? theme.bgCardElevated : theme.bgCard,
                border: `${ly.highlight ? 2 : 1.5}px solid ${ly.highlight ? theme.accentBright : 'rgba(255,255,255,0.14)'}`,
                borderRadius: 20,
                padding: '20px 28px',
                display: 'grid',
                gridTemplateColumns: '250px 1fr',
                alignItems: 'center',
                gap: 24,
                boxShadow: ly.highlight ? `0 16px 44px ${theme.accentSoft}` : '0 14px 36px rgba(0,0,0,0.38)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {ly.badge && (
                  <span style={{ fontSize: 13, fontFamily: theme.fontMono, fontWeight: 800, color: theme.accentBright }}>
                    {ly.badge}
                  </span>
                )}
                <span style={{ fontSize: 24, fontWeight: 900, color: theme.textPrimary }}>{ly.layerName}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(1, (ly.modules || []).slice(0, 4).length)}, 1fr)`, gap: 14 }}>
                {(ly.modules || []).slice(0, 4).map((m, mIdx) => (
                  <div
                    key={mIdx}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: ly.highlight ? theme.accentSoft : 'rgba(255,255,255,0.05)',
                      border: `1px solid ${ly.highlight ? theme.accentBorder : 'rgba(255,255,255,0.1)'}`,
                      textAlign: 'center',
                      fontSize: 20,
                      fontWeight: 800,
                      color: theme.textPrimary,
                    }}
                  >
                    {m}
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

// ============================================================================
// 16. log-stream — 即時監控告警日誌流
// ============================================================================
export interface LogStreamEntry {
  time: string;
  level: 'INFO' | 'WARN' | 'ERROR' | 'OK';
  message: string;
}

export const LogStreamScene: React.FC<{
  windowTitle: string;
  summaryBadge?: string;
  logs: LogStreamEntry[];
  theme: ThemeTokens;
}> = ({ windowTitle, summaryBadge = 'LIVE STREAM', logs, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeLogs = (logs.length > 0 ? logs : [
    { time: '09:14:02', level: 'INFO' as const, message: '連線至產線即時事件匯流排成功' },
    { time: '09:14:05', level: 'WARN' as const, message: '偵測到站點 #3 回應延遲超過 180ms 閾值' },
    { time: '09:14:06', level: 'OK' as const, message: '自動切換至熱備援節點，延遲恢復為 14ms' },
  ]).slice(0, 5);

  const levelColor = (lv: string) => {
    if (lv === 'ERROR') return theme.danger;
    if (lv === 'WARN') return '#facc15';
    if (lv === 'OK') return theme.success;
    return '#38bdf8';
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 44,
      }}
    >
      <div
        style={{
          width: 1220,
          background: '#0b0a09',
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 22,
          overflow: 'hidden',
          boxShadow: '0 28px 68px rgba(0,0,0,0.55)',
        }}
      >
        {/* 視窗頂列 */}
        <div
          style={{
            padding: '15px 24px',
            background: 'rgba(255,255,255,0.05)',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ff5f56' }} />
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ffbd2e' }} />
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#27c93f' }} />
            <span style={{ marginLeft: 10, fontFamily: theme.fontMono, fontSize: 19, fontWeight: 700, color: theme.textSecondary }}>
              {windowTitle}
            </span>
          </div>
          <span
            style={{
              padding: '4px 14px',
              borderRadius: 999,
              background: theme.accentSoft,
              color: theme.accentBright,
              fontFamily: theme.fontMono,
              fontSize: 15,
              fontWeight: 800,
            }}
          >
            ● {summaryBadge}
          </span>
        </div>

        {/* 日誌列 */}
        <div style={{ padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {safeLogs.map((lg, idx) => {
            const rowIn = spring({
              frame: Math.max(0, frame - 5 - idx * 6),
              fps,
              config: { damping: 15, stiffness: 135 },
            });
            const c = levelColor(lg.level);
            const isAlert = lg.level === 'ERROR' || lg.level === 'WARN';

            return (
              <div
                key={idx}
                style={{
                  opacity: rowIn,
                  transform: `translateX(${interpolate(rowIn, [0, 1], [-18, 0])}px)`,
                  padding: '14px 18px',
                  borderRadius: 12,
                  background: isAlert ? 'rgba(255,92,119,0.09)' : 'rgba(255,255,255,0.03)',
                  borderLeft: `4px solid ${c}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  fontFamily: theme.fontMono,
                }}
              >
                <span style={{ fontSize: 18, color: theme.textMuted }}>{lg.time}</span>
                <span
                  style={{
                    minWidth: 74,
                    textAlign: 'center',
                    padding: '3px 10px',
                    borderRadius: 6,
                    background: 'rgba(0,0,0,0.45)',
                    color: c,
                    fontSize: 16,
                    fontWeight: 900,
                  }}
                >
                  {lg.level}
                </span>
                <span style={{ fontSize: 21, fontFamily: theme.fontSans, fontWeight: 700, color: theme.textPrimary }}>
                  {lg.message}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
