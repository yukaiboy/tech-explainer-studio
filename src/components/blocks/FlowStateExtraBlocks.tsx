import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 62. cicd-pipeline — 自動化管線＋品質門檻
// ============================================================================
export interface CicdStageItem {
  name: string;
  gateLabel: string;
  status: 'pass' | 'running' | 'blocked';
  duration?: string;
}

export const CicdPipelineScene: React.FC<{
  heading: string;
  triggerLabel?: string;
  stages: CicdStageItem[];
  theme: ThemeTokens;
}> = ({ heading, triggerLabel = '', stages = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeStages = stages.slice(0, 5);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const pulse = 0.65 + 0.35 * Math.sin(frame * 0.16);
  const hasTrigger = Boolean(triggerLabel && triggerLabel.trim());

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
        gap: 32,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, opacity: headIn }}>
        {hasTrigger && (
          <span
            style={{
              padding: '6px 18px',
              borderRadius: 999,
              background: theme.surfaceMuted,
              border: `1px solid ${theme.borderSubtle}`,
              fontFamily: theme.fontMono,
              fontSize: 18,
              color: theme.accentBright,
              fontWeight: 800,
            }}
          >
            {triggerLabel}
          </span>
        )}
        <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, maxWidth: 1460 }}>
        {safeStages.map((stage, idx) => {
          const sIn = spring({
            frame: Math.max(0, frame - (8 + idx * 8)),
            fps,
            config: { damping: 14, stiffness: 150 },
          });
          const color =
            stage.status === 'pass'
              ? theme.success
              : stage.status === 'blocked'
                ? theme.danger
                : theme.accentBright;
          const icon: IconName =
            stage.status === 'pass'
              ? 'check'
              : stage.status === 'blocked'
                ? 'x'
                : 'zap';

          return (
            <React.Fragment key={idx}>
              <div
                style={{
                  width: 248,
                  padding: '24px 22px',
                  borderRadius: 20,
                  background: theme.bgCardElevated,
                  border: `2px solid ${color}`,
                  boxShadow:
                    stage.status === 'running'
                      ? `${theme.shadowCard}, 0 0 ${Math.round(30 * pulse)}px ${theme.accentSoft}`
                      : theme.shadowCard,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                  opacity: sIn,
                  transform: `translateY(${interpolate(sIn, [0, 1], [24, 0])}px)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: `${color}22`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <IconResolver name={icon} size={24} color={color} />
                  </div>
                  {stage.duration && (
                    <span style={{ fontFamily: theme.fontMono, fontSize: 16, color: theme.textMuted }}>
                      {stage.duration}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 25, fontWeight: 900, color: theme.textPrimary }}>
                  {stage.name}
                </div>

                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 10,
                    background: theme.surfaceMuted,
                    border: `1px solid ${theme.borderSubtle}`,
                    fontSize: 16,
                    fontWeight: 700,
                    color: theme.textSecondary,
                  }}
                >
                  門檻：{stage.gateLabel}
                </div>
              </div>

              {idx < safeStages.length - 1 && (
                <div
                  style={{
                    fontSize: 28,
                    fontWeight: 900,
                    color: theme.accentBright,
                    opacity: sIn,
                  }}
                >
                  →
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 63. branch-merge-flow — Git 分支與合併動線
// ============================================================================
export interface BranchNodeItem {
  branchName: string;
  commitLabel: string;
  lane: 'main' | 'feature' | 'hotfix';
  merged?: boolean;
}

export const BranchMergeFlowScene: React.FC<{
  heading: string;
  mainBranchLabel?: string;
  nodes: BranchNodeItem[];
  theme: ThemeTokens;
}> = ({ heading, mainBranchLabel = 'main', nodes = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeNodes = nodes.slice(0, 6);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const laneY = { main: 190, feature: 90, hotfix: 290 };
  const laneColor = {
    main: theme.accentBright,
    feature: theme.success,
    hotfix: theme.danger,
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
        padding: '104px 86px 148px',
        gap: 24,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div
        style={{
          width: 1360,
          padding: '28px 36px',
          borderRadius: 24,
          background: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          boxShadow: theme.shadowCard,
        }}
      >
        {/* 圖例 */}
        <div style={{ display: 'flex', gap: 24, marginBottom: 10, fontFamily: theme.fontMono, fontSize: 18 }}>
          <span style={{ color: theme.accentBright, fontWeight: 800 }}>● {mainBranchLabel}</span>
          <span style={{ color: theme.success, fontWeight: 800 }}>● feature/*</span>
          <span style={{ color: theme.danger, fontWeight: 800 }}>● hotfix/*</span>
        </div>

        <svg width="1280" height="380" viewBox="0 0 1280 380">
          {/* 主幹基準線 */}
          <line
            x1="70"
            y1={laneY.main}
            x2={interpolate(headIn, [0, 1], [70, 1210])}
            y2={laneY.main}
            stroke={theme.accentBright}
            strokeWidth="6"
            strokeLinecap="round"
          />

          {safeNodes.map((node, idx) => {
            const x = 120 + idx * (1040 / Math.max(1, safeNodes.length - 1));
            const y = laneY[node.lane] ?? laneY.main;
            const color = laneColor[node.lane] ?? theme.accentBright;
            const nIn = spring({
              frame: Math.max(0, frame - (10 + idx * 8)),
              fps,
              config: { damping: 14, stiffness: 155 },
            });

            return (
              <g key={idx} opacity={nIn}>
                {node.lane !== 'main' && (
                  <>
                    <path
                      d={`M ${x - 90} ${laneY.main} C ${x - 45} ${laneY.main}, ${x - 45} ${y}, ${x} ${y}`}
                      fill="none"
                      stroke={color}
                      strokeWidth="4"
                    />
                    {node.merged && (
                      <path
                        d={`M ${x} ${y} C ${x + 45} ${y}, ${x + 45} ${laneY.main}, ${x + 90} ${laneY.main}`}
                        fill="none"
                        stroke={color}
                        strokeWidth="4"
                        strokeDasharray="8 6"
                      />
                    )}
                  </>
                )}

                <circle cx={x} cy={y} r="18" fill={theme.bgBase} stroke={color} strokeWidth="6" />
                <text
                  x={x}
                  y={y - 30}
                  textAnchor="middle"
                  fill={color}
                  fontSize="18"
                  fontWeight="800"
                  fontFamily={theme.fontMono}
                >
                  {node.branchName}
                </text>
                <text
                  x={x}
                  y={y + 42}
                  textAnchor="middle"
                  fill={theme.textPrimary}
                  fontSize="18"
                  fontWeight="700"
                >
                  {node.commitLabel}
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
// 64. retry-backoff-loop — 指數退避重試迴圈
// ============================================================================
export interface RetryAttemptItem {
  attempt: string;
  delayLabel: string;
  result: 'fail' | 'success';
  detail?: string;
}

export const RetryBackoffLoopScene: React.FC<{
  heading: string;
  policyBadge?: string;
  attempts: RetryAttemptItem[];
  theme: ThemeTokens;
}> = ({ heading, policyBadge = 'EXPONENTIAL BACKOFF + JITTER', attempts = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeAttempts = attempts.slice(0, 5);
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
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, opacity: headIn }}>
        <span
          style={{
            padding: '6px 18px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 17,
            fontWeight: 900,
          }}
        >
          {policyBadge}
        </span>
        <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      </div>

      {/* 指數遞增階梯等待條 */}
      <div
        style={{
          width: 1260,
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          gap: 24,
          height: 360,
          padding: '28px 34px',
          borderRadius: 24,
          background: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          boxShadow: theme.shadowCard,
        }}
      >
        {safeAttempts.map((item, idx) => {
          const aIn = spring({
            frame: Math.max(0, frame - (8 + idx * 9)),
            fps,
            config: { damping: 14, stiffness: 150 },
          });
          const barHeight = Math.min(240, 56 + Math.pow(2, idx) * 18);
          const color = item.result === 'success' ? theme.success : theme.danger;

          return (
            <div
              key={idx}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
                opacity: aIn,
              }}
            >
              <div
                style={{
                  padding: '6px 14px',
                  borderRadius: 999,
                  background: `${color}22`,
                  color,
                  fontFamily: theme.fontMono,
                  fontSize: 17,
                  fontWeight: 900,
                }}
              >
                {item.delayLabel}
              </div>

              <div
                style={{
                  width: '100%',
                  height: barHeight * aIn,
                  borderRadius: '16px 16px 8px 8px',
                  background: `linear-gradient(180deg, ${color}, ${color}66)`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 12,
                  textAlign: 'center',
                  color: '#FFFFFF',
                }}
              >
                <IconResolver
                  name={item.result === 'success' ? 'check' : 'alert'}
                  size={28}
                  color="#FFFFFF"
                />
                {item.detail && (
                  <span style={{ fontSize: 15, fontWeight: 700, marginTop: 6 }}>
                    {item.detail}
                  </span>
                )}
              </div>

              <div style={{ fontSize: 21, fontWeight: 800, color: theme.textPrimary }}>
                {item.attempt}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 65. event-bus-stream — 發布／訂閱事件匯流排
// ============================================================================
export const EventBusStreamScene: React.FC<{
  heading: string;
  publishers: string[];
  busTopic: string;
  subscribers: string[];
  eventPayload?: string;
  theme: ThemeTokens;
}> = ({
  heading,
  publishers = [],
  busTopic,
  subscribers = [],
  eventPayload = 'order.created',
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const inAnim = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const packetProgress = (frame % 48) / 48;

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
        gap: 28,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: inAnim }}>
        {heading}
      </div>

      <div
        style={{
          width: 1360,
          display: 'grid',
          gridTemplateColumns: '320px 1fr 320px',
          alignItems: 'center',
          gap: 24,
        }}
      >
        {/* 發布者 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: theme.textMuted, fontFamily: theme.fontMono }}>
            PUBLISHERS
          </div>
          {publishers.slice(0, 4).map((pub, idx) => (
            <div
              key={idx}
              style={{
                padding: '18px 22px',
                borderRadius: 16,
                background: theme.bgCardElevated,
                border: `1.5px solid ${theme.borderSubtle}`,
                fontSize: 22,
                fontWeight: 800,
                color: theme.textPrimary,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <IconResolver name="zap" size={22} color={theme.accentBright} />
              <span>{pub}</span>
            </div>
          ))}
        </div>

        {/* 中央事件匯流排與流動封包 */}
        <div
          style={{
            padding: '34px 28px',
            borderRadius: 24,
            background: theme.bgCardElevated,
            border: `2.5px solid ${theme.accentBright}`,
            boxShadow: `${theme.shadowCard}, 0 0 36px ${theme.accentSoft}`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 20,
          }}
        >
          <span
            style={{
              padding: '6px 18px',
              borderRadius: 999,
              background: theme.accentSoft,
              color: theme.accentBright,
              fontFamily: theme.fontMono,
              fontSize: 17,
              fontWeight: 900,
            }}
          >
            EVENT BUS / BROKER
          </span>

          <div style={{ fontSize: 32, fontWeight: 900, color: theme.textPrimary, textAlign: 'center' }}>
            {busTopic}
          </div>

          {/* 動態封包軌道 */}
          <div
            style={{
              width: '100%',
              height: 46,
              borderRadius: 999,
              background: theme.surfaceMuted,
              border: `1px solid ${theme.borderSubtle}`,
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: `${interpolate(packetProgress, [0, 1], [-18, 86])}%`,
                padding: '6px 18px',
                borderRadius: 999,
                background: theme.accent,
                color: theme.textOnAccent,
                fontFamily: theme.fontMono,
                fontSize: 16,
                fontWeight: 900,
                whiteSpace: 'nowrap',
              }}
            >
              {eventPayload}
            </div>
          </div>
        </div>

        {/* 訂閱者 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: theme.textMuted, fontFamily: theme.fontMono }}>
            SUBSCRIBERS
          </div>
          {subscribers.slice(0, 4).map((sub, idx) => (
            <div
              key={idx}
              style={{
                padding: '18px 22px',
                borderRadius: 16,
                background: theme.bgCardElevated,
                border: `1.5px solid ${theme.success}`,
                fontSize: 22,
                fontWeight: 800,
                color: theme.textPrimary,
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <IconResolver name="layers" size={22} color={theme.success} />
              <span>{sub}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
