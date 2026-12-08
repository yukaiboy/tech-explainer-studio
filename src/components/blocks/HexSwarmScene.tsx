import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';

interface HexSwarmSceneProps {
  centerLabel: string;
  workerLabels: string[];
  title: string;
  subtitle?: string;
  theme: ThemeTokens;
}

// 計算正六邊形頂點座標字串
function hexPoints(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

export const HexSwarmScene: React.FC<HexSwarmSceneProps> = ({
  centerLabel,
  workerLabels,
  title,
  subtitle,
  theme,
}) => {
  const { frame, isPreview, getItemPacing, rangeProgress } = useBeatPacing();

  const hexRadius = 74;
  const ringDistance = hexRadius * 1.82;
  const cx = 460;
  const cy = 255;

  // 六個外圍節點座標
  const outerNodes = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 180) * (60 * i - 90);
    return {
      x: cx + ringDistance * Math.cos(angle),
      y: cy + ringDistance * Math.sin(angle),
      label: workerLabels[i] ?? `Agent ${i + 1}`,
    };
  });

  // 中心協調者（step 0）與外圍 6 顆子代理（step 1..6）依語音進度接力亮起
  const totalSteps = 1 + outerNodes.length;
  const centerPacing = getItemPacing(0, totalSteps, {
    startRatio: 0.04,
    endRatio: 0.74,
    damping: 14,
    stiffness: 160,
    activeScale: 1.06,
    pastOpacity: 0.96,
  });
  const nodePacings = outerNodes.map((_, idx) =>
    getItemPacing(idx + 1, totalSteps, {
      startRatio: 0.04,
      endRatio: 0.74,
      damping: 14,
      stiffness: 155,
      activeScale: 1.08,
      pastOpacity: 0.88,
    })
  );

  const titleIn = rangeProgress(0.08, 0.24);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 48,
      }}
    >
      {/* 蜂巢六邊形 SVG 矩陣 */}
      <div style={{ position: 'relative', width: 920, height: 510 }}>
        <svg width={920} height={510} viewBox="0 0 920 510">
          {/* 中心向外圍的能量連線 */}
          {outerNodes.map((node, idx) => {
            const pacing = nodePacings[idx];
            return (
              <line
                key={`line-${idx}`}
                x1={cx}
                y1={cy}
                x2={interpolate(pacing.reveal, [0, 1], [cx, node.x])}
                y2={interpolate(pacing.reveal, [0, 1], [cy, node.y])}
                stroke={theme.accentBright}
                strokeWidth={pacing.isActive ? 4.2 : 3}
                strokeOpacity={(pacing.isActive ? 0.95 : 0.45) * pacing.opacity}
                strokeDasharray="6 6"
              />
            );
          })}

          {/* 外圍 6 顆子代理六邊形 */}
          {outerNodes.map((node, idx) => {
            const pacing = nodePacings[idx];
            const pulse = isPreview ? 0.9 : 0.72 + 0.28 * Math.sin(frame * 0.09 + idx * 1.05);
            return (
              <g
                key={`hex-${idx}`}
                style={{
                  opacity: pacing.opacity,
                  transformOrigin: `${node.x}px ${node.y}px`,
                  transform: `scale(${interpolate(pacing.reveal, [0, 1], [0.5, 1]) * pacing.focusScale})`,
                }}
              >
                <polygon
                  points={hexPoints(node.x, node.y, hexRadius)}
                  fill={pacing.isActive ? theme.bgCardElevated : theme.accentSoft}
                  stroke={theme.accentBright}
                  strokeWidth={pacing.isActive ? 4 : 2.8}
                  strokeOpacity={pacing.isActive ? 1 : pulse}
                />
                <text
                  x={node.x}
                  y={node.y + 8}
                  textAnchor="middle"
                  fill={pacing.isActive ? theme.accentBright : theme.textPrimary}
                  fontSize="22"
                  fontWeight="800"
                  fontFamily={theme.fontSans}
                >
                  {node.label}
                </text>
              </g>
            );
          })}

          {/* 中心主控協調者六邊形（實心亮橘發光） */}
          <g
            style={{
              opacity: centerPacing.opacity,
              transformOrigin: `${cx}px ${cy}px`,
              transform: `scale(${interpolate(centerPacing.reveal, [0, 1], [0.4, 1]) * centerPacing.focusScale})`,
            }}
          >
            <polygon
              points={hexPoints(cx, cy, hexRadius + 4)}
              fill={theme.accent}
              stroke={centerPacing.isActive ? theme.accentBright : (theme.isLight ? '#FFFFFF' : '#FFF3E0')}
              strokeWidth={centerPacing.isActive ? 4.5 : 3.5}
            />
            <text
              x={cx}
              y={cy + 9}
              textAnchor="middle"
              fill={theme.textOnAccent}
              fontSize="25"
              fontWeight="900"
              fontFamily={theme.fontSans}
            >
              {centerLabel}
            </text>
          </g>
        </svg>
      </div>

      {/* 底部發光標題（還原參考影片 Swarm 蜂群模式大字） */}
      <div
        style={{
          marginTop: -12,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          opacity: titleIn,
          transform: `translateY(${interpolate(titleIn, [0, 1], [18, 0])}px)`,
        }}
      >
        <div
          style={{
            fontSize: 58,
            fontWeight: 900,
            fontStyle: 'italic',
            color: theme.accentBright,
            letterSpacing: 2,
            textShadow: theme.isLight ? 'none' : `0 0 36px ${theme.accent}, 0 6px 20px rgba(0,0,0,0.8)`,
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: 26, fontWeight: 700, color: theme.textSecondary }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};
