import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';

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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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

  const centerScale = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 14, stiffness: 160 },
  });

  const titleIn = spring({
    frame: Math.max(0, frame - 24),
    fps,
    config: { damping: 16, stiffness: 140 },
  });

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
            const nodeIn = spring({
              frame: Math.max(0, frame - (12 + idx * 5)),
              fps,
              config: { damping: 15, stiffness: 150 },
            });
            return (
              <line
                key={`line-${idx}`}
                x1={cx}
                y1={cy}
                x2={interpolate(nodeIn, [0, 1], [cx, node.x])}
                y2={interpolate(nodeIn, [0, 1], [cy, node.y])}
                stroke={theme.accentBright}
                strokeWidth={3}
                strokeOpacity={0.45 * nodeIn}
                strokeDasharray="6 6"
              />
            );
          })}

          {/* 外圍 6 顆子代理六邊形 */}
          {outerNodes.map((node, idx) => {
            const nodeIn = spring({
              frame: Math.max(0, frame - (12 + idx * 5)),
              fps,
              config: { damping: 14, stiffness: 155 },
            });
            const pulse = 0.72 + 0.28 * Math.sin(frame * 0.09 + idx * 1.05);
            return (
              <g
                key={`hex-${idx}`}
                style={{
                  opacity: nodeIn,
                  transformOrigin: `${node.x}px ${node.y}px`,
                  transform: `scale(${interpolate(nodeIn, [0, 1], [0.5, 1])})`,
                }}
              >
                <polygon
                  points={hexPoints(node.x, node.y, hexRadius)}
                  fill={theme.accentSoft}
                  stroke={theme.accentBright}
                  strokeWidth={2.8}
                  strokeOpacity={pulse}
                />
                <text
                  x={node.x}
                  y={node.y + 8}
                  textAnchor="middle"
                  fill={theme.textPrimary}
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
              opacity: centerScale,
              transformOrigin: `${cx}px ${cy}px`,
              transform: `scale(${interpolate(centerScale, [0, 1], [0.4, 1])})`,
            }}
          >
            <polygon
              points={hexPoints(cx, cy, hexRadius + 4)}
              fill={theme.accent}
              stroke={theme.isLight ? '#FFFFFF' : '#FFF3E0'}
              strokeWidth={3.5}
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
