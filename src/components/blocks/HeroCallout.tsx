import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { FourPointStar, IconName, IconResolver } from '../IconResolver';

export interface FloatingBadge {
  text: string;
  icon: IconName;
}

interface HeroOrbitSceneProps {
  headline: string;
  subheadline: string;
  badges: FloatingBadge[];
  theme: ThemeTokens;
}

export const HeroOrbitScene: React.FC<HeroOrbitSceneProps> = ({
  headline,
  subheadline,
  badges,
  theme,
}) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const mainIn = isPreview
    ? 1
    : spring({
        frame,
        fps,
        config: { damping: 15, stiffness: 135 },
      });

  const orbitRotate = frame * 0.45;
  const starScale = 1 + 0.05 * Math.sin(frame * 0.08);
  const safeBadges = badges.slice(0, 3);

  const badgePositions = [
    { x: -340, y: -110 },
    { x: 340, y: -95 },
    { x: 0, y: 185 },
  ];

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 52,
        gap: 36,
      }}
    >
      {/* 旋轉虛線星軌 + 發光四芒星 + 漂浮膠囊 */}
      <div
        style={{
          position: 'relative',
          width: 420,
          height: 360,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: mainIn,
          transform: `scale(${interpolate(mainIn, [0, 1], [0.85, 1])})`,
        }}
      >
        <svg
          width="340"
          height="340"
          viewBox="0 0 340 340"
          style={{
            position: 'absolute',
            transform: `rotate(${orbitRotate}deg)`,
          }}
        >
          <circle
            cx="170"
            cy="170"
            r="148"
            fill="none"
            stroke={theme.accentBright}
            strokeWidth="2.5"
            strokeDasharray="12 12"
            strokeOpacity={0.55}
          />
          <circle cx="170" cy="22" r="7" fill={theme.accentBright} />
          <circle cx="318" cy="170" r="5" fill={theme.success} />
        </svg>

        <div
          style={{
            transform: `scale(${starScale})`,
            filter: `drop-shadow(0 0 42px ${theme.accent})`,
          }}
        >
          <FourPointStar size={146} gradientId="heroOrbitStar" />
        </div>

        {safeBadges.map((b, idx) => {
          const pos = badgePositions[idx];
          const p = getItemPacing(idx, safeBadges.length, {
            startRatio: 0.12,
            endRatio: 0.74,
            damping: 13,
            stiffness: 165,
          });
          const floatY = Math.sin(frame * 0.07 + idx * 1.6) * 6;

          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                transform: `translate(${pos.x}px, ${pos.y + floatY}px) scale(${
                  interpolate(p.reveal, [0, 1], [0.7, 1]) * p.focusScale
                })`,
                opacity: p.opacity,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 24px',
                borderRadius: 999,
                backgroundColor: theme.bgCardElevated,
                border: `2px solid ${p.isActive ? theme.accentBright : theme.accentBorder}`,
                boxShadow: p.isActive
                  ? (theme.isLight
                      ? `${theme.shadowCard}, 0 0 26px ${theme.accentSoft}`
                      : `0 14px 32px rgba(0,0,0,0.6), 0 0 34px ${theme.accentSoft}`)
                  : (theme.isLight
                      ? theme.shadowCard
                      : `0 12px 28px rgba(0,0,0,0.55), 0 0 20px ${theme.accentSoft}`),
                whiteSpace: 'nowrap',
              }}
            >
              <IconResolver name={b.icon} size={24} color={theme.accentBright} />
              <span style={{ fontSize: 24, fontWeight: 800, color: theme.textPrimary }}>
                {b.text}
              </span>
            </div>
          );
        })}
      </div>

      {/* 主標題與副標 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 14,
          marginTop: 18,
          opacity: mainIn,
        }}
      >
        <div
          style={{
            fontSize: 54,
            fontWeight: 900,
            color: theme.textPrimary,
            letterSpacing: 1.5,
            textShadow: theme.isLight ? 'none' : theme.shadowCard,
          }}
        >
          {headline}
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 700,
            color: theme.accentBright,
            letterSpacing: 1,
          }}
        >
          {subheadline}
        </div>
      </div>
    </div>
  );
};
