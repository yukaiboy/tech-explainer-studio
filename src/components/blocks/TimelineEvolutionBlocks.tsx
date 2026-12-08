import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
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
  const { rangeProgress, getItemPacing } = useBeatPacing();
  const lineProg = rangeProgress(0.04, 0.82);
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
            const p = getItemPacing(idx, items.length, {
              startRatio: 0.06,
              endRatio: 0.76,
              damping: 14,
              stiffness: 135,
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
                    border: `${p.isActive ? '2px' : '1.5px'} solid ${
                      p.isActive ? theme.accentBright : theme.accentBorder
                    }`,
                    borderRadius: 18,
                    padding: '16px 18px',
                    opacity: p.opacity,
                    transform: `translateY(${interpolate(p.reveal, [0, 1], [isTop ? -22 : 22, 0])}px) scale(${p.focusScale})`,
                    boxShadow: p.isActive
                      ? `${theme.shadowCard}, 0 0 28px ${theme.accentSoft}`
                      : theme.shadowCard,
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
                    border: `3px solid ${p.isActive ? theme.accentBright : theme.accentBorder}`,
                    color: theme.accentBright,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: p.opacity,
                    transform: `scale(${p.reveal * p.focusScale})`,
                    boxShadow: p.isActive ? `0 0 32px ${theme.accent}` : `0 0 20px ${theme.accentSoft}`,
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
  const { getItemPacing } = useBeatPacing();
  const leftP = getItemPacing(0, 3, { startRatio: 0.05, endRatio: 0.62, damping: 15, stiffness: 130 });
  const arrowP = getItemPacing(1, 3, { startRatio: 0.05, endRatio: 0.62, damping: 13, stiffness: 150 });
  const rightP = getItemPacing(2, 3, { startRatio: 0.05, endRatio: 0.62, damping: 15, stiffness: 130 });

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
            border: `2px solid ${leftP.isActive ? theme.danger : 'rgba(255, 92, 119, 0.38)'}`,
            borderRadius: 24,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            opacity: leftP.opacity,
            transform: `translateX(${interpolate(leftP.reveal, [0, 1], [-30, 0])}px) scale(${leftP.focusScale})`,
            boxShadow: leftP.isActive
              ? `${theme.shadowCard}, 0 0 30px ${theme.dangerSoft}`
              : theme.shadowCard,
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
            opacity: arrowP.opacity,
            transform: `scale(${arrowP.reveal * arrowP.focusScale})`,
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
            border: `2px solid ${rightP.isActive ? theme.accentBright : theme.accent}`,
            borderRadius: 24,
            padding: '32px 34px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            opacity: rightP.opacity,
            transform: `translateX(${interpolate(rightP.reveal, [0, 1], [30, 0])}px) scale(${rightP.focusScale})`,
            boxShadow: rightP.isActive
              ? (theme.isLight
                  ? `${theme.shadowCard}, 0 0 30px ${theme.accentSoft}`
                  : `0 22px 58px rgba(0,0,0,0.5), 0 0 42px ${theme.accentSoft}`)
              : (theme.isLight
                  ? theme.shadowCard
                  : `0 22px 58px rgba(0,0,0,0.5), 0 0 28px ${theme.accentSoft}`),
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
