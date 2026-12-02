import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

export interface TopologyNode {
  label: string;
  sublabel?: string;
  icon: IconName;
}

interface TopologySceneProps {
  sources: TopologyNode[];
  hub: TopologyNode;
  targets: TopologyNode[];
  theme: ThemeTokens;
}

export const TopologyScene: React.FC<TopologySceneProps> = ({
  sources,
  hub,
  targets,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const srcIn = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 15, stiffness: 140 },
  });
  const hubIn = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: { damping: 14, stiffness: 150 },
  });
  const tgtIn = spring({
    frame: Math.max(0, frame - 28),
    fps,
    config: { damping: 15, stiffness: 140 },
  });

  const dashMove = -(frame * 2.2);

  const renderNodeCard = (node: TopologyNode, isHub = false) => (
    <div
      style={{
        width: isHub ? 320 : 280,
        padding: isHub ? '34px 28px' : '22px 24px',
        borderRadius: 22,
        backgroundColor: isHub ? theme.bgCardElevated : theme.bgCard,
        border: `2px solid ${isHub ? theme.accentBright : theme.borderSubtle}`,
        boxShadow: isHub
          ? (theme.isLight ? theme.shadowCard : `0 20px 54px rgba(0,0,0,0.65), 0 0 38px ${theme.accentSoft}`)
          : theme.shadowCard,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
        zIndex: 4,
      }}
    >
      <div
        style={{
          width: isHub ? 84 : 64,
          height: isHub ? 84 : 64,
          borderRadius: 20,
          backgroundColor: isHub ? theme.accentSoft : theme.surfaceMuted,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <IconResolver
          name={node.icon}
          size={isHub ? 46 : 34}
          color={isHub ? theme.accentBright : theme.success}
        />
      </div>
      <div
        style={{
          fontSize: isHub ? 32 : 26,
          fontWeight: 900,
          color: theme.textPrimary,
          textAlign: 'center',
        }}
      >
        {node.label}
      </div>
      {node.sublabel && (
        <div
          style={{
            fontSize: 20,
            fontWeight: 600,
            color: theme.textSecondary,
            textAlign: 'center',
          }}
        >
          {node.sublabel}
        </div>
      )}
    </div>
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 130,
        paddingBottom: 46,
      }}
    >
      {/* 背景資料流連線 SVG */}
      <svg
        width="1600"
        height="640"
        viewBox="0 0 1600 640"
        style={{ position: 'absolute', pointerEvents: 'none', zIndex: 1 }}
      >
        {/* 左到中連線 */}
        <line
          x1="410"
          y1="210"
          x2="680"
          y2="320"
          stroke={theme.success}
          strokeWidth="3.5"
          strokeDasharray="10 8"
          strokeDashoffset={dashMove}
          opacity={hubIn}
        />
        <line
          x1="410"
          y1="430"
          x2="680"
          y2="320"
          stroke={theme.success}
          strokeWidth="3.5"
          strokeDasharray="10 8"
          strokeDashoffset={dashMove}
          opacity={hubIn}
        />
        {/* 中到右連線 */}
        <line
          x1="920"
          y1="320"
          x2="1190"
          y2="210"
          stroke={theme.accentBright}
          strokeWidth="3.5"
          strokeDasharray="10 8"
          strokeDashoffset={dashMove}
          opacity={tgtIn}
        />
        <line
          x1="920"
          y1="320"
          x2="1190"
          y2="430"
          stroke={theme.accentBright}
          strokeWidth="3.5"
          strokeDasharray="10 8"
          strokeDashoffset={dashMove}
          opacity={tgtIn}
        />
      </svg>

      {/* 左側輸入來源 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 36,
          opacity: srcIn,
          transform: `translateX(${interpolate(srcIn, [0, 1], [-30, 0])}px)`,
          zIndex: 2,
        }}
      >
        {sources.map((s, idx) => (
          <React.Fragment key={idx}>{renderNodeCard(s)}</React.Fragment>
        ))}
      </div>

      {/* 中央核心引擎 */}
      <div
        style={{
          opacity: hubIn,
          transform: `scale(${interpolate(hubIn, [0, 1], [0.86, 1])})`,
          zIndex: 2,
        }}
      >
        {renderNodeCard(hub, true)}
      </div>

      {/* 右側輸出目標 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 36,
          opacity: tgtIn,
          transform: `translateX(${interpolate(tgtIn, [0, 1], [30, 0])}px)`,
          zIndex: 2,
        }}
      >
        {targets.map((t, idx) => (
          <React.Fragment key={idx}>{renderNodeCard(t)}</React.Fragment>
        ))}
      </div>
    </div>
  );
};
