import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

export interface MilestoneNodeItem {
  phase: string;
  title: string;
  desc: string;
  icon: IconName;
}

export const MilestoneTimelineScene: React.FC<{
  heading: string;
  milestones: MilestoneNodeItem[];
  theme: ThemeTokens;
}> = ({ heading, milestones, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lineProg = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 20, stiffness: 90 } });
  const items = milestones.slice(0, 5);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 36,
        paddingBottom: 48,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ position: 'relative', width: 1460, height: 420, display: 'flex', alignItems: 'center' }}>
        {/* 中央時間軸底軌與發光進度軌 */}
        <div
          style={{
            position: 'absolute',
            left: 80,
            right: 80,
            top: '50%',
            height: 5,
            background: theme.borderSubtle,
            borderRadius: 999,
            transform: 'translateY(-50%)',
          }}
        >
          <div
            style={{
              width: `${lineProg * 100}%`,
              height: '100%',
              borderRadius: 999,
              background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
              boxShadow: `0 0 20px ${theme.accent}`,
            }}
          />
        </div>

        <div
          style={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: `repeat(${Math.max(2, items.length)}, 1fr)`,
            gap: 20,
            position: 'relative',
            zIndex: 2,
          }}
        >
          {items.map((ms, idx) => {
            const nodeIn = spring({
              frame: Math.max(0, frame - 6 - idx * 7),
              fps,
              config: { damping: 14, stiffness: 135 },
            });
            const isTop = idx % 2 === 0;

            return (
              <div
                key={idx}
                style={{
                  height: 400,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                }}
              >
                {/* 卡片（上下交錯避免擁擠） */}
                <div
                  style={{
                    position: 'absolute',
                    top: isTop ? 12 : undefined,
                    bottom: isTop ? undefined : 12,
                    width: '94%',
                    background: theme.bgCardElevated,
                    border: `1.5px solid ${theme.accentBorder}`,
                    borderRadius: 18,
                    padding: '16px 18px',
                    opacity: nodeIn,
                    transform: `translateY(${interpolate(nodeIn, [0, 1], [isTop ? -22 : 22, 0])}px)`,
                    boxShadow: theme.shadowCard,
                  }}
                >
                  <div
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 15,
                      fontWeight: 800,
                      color: theme.accentBright,
                      marginBottom: 6,
                    }}
                  >
                    {ms.phase}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: theme.textPrimary, marginBottom: 6 }}>
                    {ms.title}
                  </div>
                  <div style={{ fontSize: 16.5, color: theme.textSecondary, lineHeight: 1.4 }}>
                    {ms.desc}
                  </div>
                </div>

                {/* 中央節點圓章 */}
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    background: theme.bgBase,
                    border: `3px solid ${theme.accentBright}`,
                    color: theme.accentBright,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: `scale(${nodeIn})`,
                    boxShadow: `0 0 24px ${theme.accentSoft}`,
                  }}
                >
                  <IconResolver name={ms.icon} size={24} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const BeforeAfterScene: React.FC<{
  heading?: string;
  beforeTitle: string;
  beforePoints: string[];
  afterTitle: string;
  afterPoints: string[];
  impactBadge?: string;
  theme: ThemeTokens;
}> = ({
  heading,
  beforeTitle,
  beforePoints,
  afterTitle,
  afterPoints,
  impactBadge = '全面升級',
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const leftIn = spring({ frame: Math.max(0, frame - 4), fps, config: { damping: 15, stiffness: 130 } });
  const arrowIn = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 13, stiffness: 150 } });
  const rightIn = spring({ frame: Math.max(0, frame - 20), fps, config: { damping: 15, stiffness: 130 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 34,
        paddingBottom: 46,
      }}
    >
      {heading && (
        <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
        {/* BEFORE 卡 */}
        <div
          style={{
            width: 560,
            minHeight: 370,
            background: theme.bgCard,
            border: `2px solid rgba(255, 92, 119, 0.38)`,
            borderRadius: 24,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            opacity: leftIn,
            transform: `translateX(${interpolate(leftIn, [0, 1], [-30, 0])}px)`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              style={{
                padding: '5px 14px',
                borderRadius: 999,
                background: theme.dangerSoft,
                color: theme.danger,
                fontWeight: 800,
                fontSize: 16,
              }}
            >
              BEFORE · 改造前
            </span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 900, color: theme.textPrimary }}>{beforeTitle}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 4 }}>
            {beforePoints.slice(0, 4).map((pt, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ color: theme.danger, marginTop: 3 }}>
                  <IconResolver name="x" size={22} />
                </div>
                <span style={{ fontSize: 21, color: theme.textSecondary, lineHeight: 1.45 }}>{pt}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 中央演進箭頭與效益膠囊 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
            opacity: arrowIn,
            transform: `scale(${arrowIn})`,
          }}
        >
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: '50%',
              background: `linear-gradient(135deg, ${theme.accent}, ${theme.accentBright})`,
              color: theme.textOnAccent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 36,
              fontWeight: 900,
              boxShadow: `0 0 32px ${theme.accentSoft}`,
            }}
          >
            ➔
          </div>
          {impactBadge && (
            <div
              style={{
                padding: '6px 14px',
                borderRadius: 999,
                background: theme.accentSoft,
                border: `1px solid ${theme.accentBorder}`,
                color: theme.accentBright,
                fontSize: 16,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              {impactBadge}
            </div>
          )}
        </div>

        {/* AFTER 卡 */}
        <div
          style={{
            width: 560,
            minHeight: 370,
            background: theme.bgCardElevated,
            border: `2px solid ${theme.accent}`,
            borderRadius: 24,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            opacity: rightIn,
            transform: `translateX(${interpolate(rightIn, [0, 1], [30, 0])}px)`,
            boxShadow: (theme.isLight ? theme.shadowCard : `0 22px 58px rgba(0,0,0,0.5), 0 0 36px ${theme.accentSoft}`),
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span
              style={{
                padding: '5px 14px',
                borderRadius: 999,
                background: theme.successSoft,
                color: theme.success,
                fontWeight: 800,
                fontSize: 16,
              }}
            >
              AFTER · 升級後
            </span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 900, color: theme.accentBright }}>{afterTitle}</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 4 }}>
            {afterPoints.slice(0, 4).map((pt, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ color: theme.success, marginTop: 3 }}>
                  <IconResolver name="check" size={22} />
                </div>
                <span style={{ fontSize: 21, color: theme.textPrimary, lineHeight: 1.45, fontWeight: 600 }}>
                  {pt}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
