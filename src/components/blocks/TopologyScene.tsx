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
  const safeSources = sources.slice(0, 4);
  const safeTargets = targets.slice(0, 4);

  // 依節點數量計算每張卡片在 640px 高度內的精準垂直中心 Y 座標，確保連線 1 對 1 對齊卡片
  const getNodeYs = (count: number): number[] => {
    if (count <= 1) return [320];
    if (count === 2) return [205, 435];
    if (count === 3) return [124, 320, 516];
    return [86, 242, 398, 554];
  };

  const sourceYs = getNodeYs(safeSources.length);
  const targetYs = getNodeYs(safeTargets.length);

  const renderNodeCard = (node: TopologyNode, isHub = false, compact = false) => (
    <div
      style={{
        width: isHub ? 320 : 280,
        minHeight: isHub ? 240 : compact ? 156 : 184,
        padding: isHub ? '34px 28px' : compact ? '16px 20px' : '22px 24px',
        borderRadius: 22,
        backgroundColor: isHub ? theme.bgCardElevated : theme.bgCard,
        border: `2px solid ${isHub ? theme.accentBright : theme.borderSubtle}`,
        boxShadow: isHub
          ? (theme.isLight ? theme.shadowCard : `0 20px 54px rgba(0,0,0,0.65), 0 0 38px ${theme.accentSoft}`)
          : theme.shadowCard,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 8 : 12,
        zIndex: 4,
      }}
    >
      <div
        style={{
          width: isHub ? 84 : compact ? 52 : 64,
          height: isHub ? 84 : compact ? 52 : 64,
          borderRadius: compact ? 16 : 20,
          backgroundColor: isHub ? theme.accentSoft : theme.surfaceMuted,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <IconResolver
          name={node.icon}
          size={isHub ? 46 : compact ? 28 : 34}
          color={isHub ? theme.accentBright : theme.success}
        />
      </div>
      <div
        style={{
          fontSize: isHub ? 32 : compact ? 23 : 26,
          fontWeight: 900,
          color: theme.textPrimary,
          textAlign: 'center',
          lineHeight: 1.25,
        }}
      >
        {node.label}
      </div>
      {node.sublabel && (
        <div
          style={{
            fontSize: compact ? 17 : 20,
            fontWeight: 600,
            color: theme.textSecondary,
            textAlign: 'center',
            lineHeight: 1.35,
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
      {/* 動態資料流連線 SVG：依實際左右節點數量精準繪製 1~4 條貝茲虛線 */}
      <svg
        width="1600"
        height="640"
        viewBox="0 0 1600 640"
        style={{ position: 'absolute', pointerEvents: 'none', zIndex: 1 }}
      >
        {/* 左到中連線（x: 510 -> 640） */}
        {sourceYs.map((y, idx) => (
          <path
            key={`src-line-${idx}`}
            d={`M 510 ${y} C 575 ${y}, 575 320, 640 320`}
            fill="none"
            stroke={theme.success}
            strokeWidth="3.5"
            strokeDasharray="10 8"
            strokeDashoffset={dashMove}
            opacity={hubIn}
          />
        ))}
        {/* 中到右連線（x: 960 -> 1090） */}
        {targetYs.map((y, idx) => (
          <path
            key={`tgt-line-${idx}`}
            d={`M 960 320 C 1025 320, 1025 ${y}, 1090 ${y}`}
            fill="none"
            stroke={theme.accentBright}
            strokeWidth="3.5"
            strokeDasharray="10 8"
            strokeDashoffset={dashMove}
            opacity={tgtIn}
          />
        ))}
      </svg>

      {/* 左側輸入來源 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: safeSources.length >= 3 ? 24 : 36,
          opacity: srcIn,
          transform: `translateX(${interpolate(srcIn, [0, 1], [-30, 0])}px)`,
          zIndex: 2,
        }}
      >
        {safeSources.map((s, idx) => (
          <React.Fragment key={idx}>
            {renderNodeCard(s, false, safeSources.length >= 3)}
          </React.Fragment>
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
          gap: safeTargets.length >= 3 ? 24 : 36,
          opacity: tgtIn,
          transform: `translateX(${interpolate(tgtIn, [0, 1], [30, 0])}px)`,
          zIndex: 2,
        }}
      >
        {safeTargets.map((t, idx) => (
          <React.Fragment key={idx}>
            {renderNodeCard(t, false, safeTargets.length >= 3)}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
