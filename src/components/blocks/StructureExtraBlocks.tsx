import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';

// ============================================================================
// 77. dependency-chord — 模組依賴弧線圖
// ============================================================================
export interface DependencyLinkItem {
  fromIndex: number;
  toIndex: number;
  label?: string;
  critical?: boolean;
}

export const DependencyChordScene: React.FC<{
  heading: string;
  modules: string[];
  links: DependencyLinkItem[];
  theme: ThemeTokens;
}> = ({ heading, modules = [], links = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeMods = modules.slice(0, 6);
  const count = Math.max(3, safeMods.length);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const cx = 360;
  const cy = 240;
  const radius = 175;

  const coords = safeMods.map((_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
      lx: cx + Math.cos(angle) * (radius + 48),
      ly: cy + Math.sin(angle) * (radius + 36),
    };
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
        padding: '104px 86px 148px',
        gap: 18,
      }}
    >
      <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 44 }}>
        <svg width="720" height="480" viewBox="0 0 720 480">
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={theme.borderSubtle}
            strokeWidth="2"
            strokeDasharray="6 6"
          />

          {/* 依賴弧線 */}
          {links.slice(0, 8).map((lk, idx) => {
            const p1 = coords[lk.fromIndex % coords.length];
            const p2 = coords[lk.toIndex % coords.length];
            if (!p1 || !p2) return null;
            const lIn = spring({
              frame: Math.max(0, frame - (10 + idx * 6)),
              fps,
              config: { damping: 16, stiffness: 130 },
            });
            return (
              <path
                key={idx}
                d={`M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx} ${cy} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`}
                fill="none"
                stroke={lk.critical ? theme.danger : theme.accentBright}
                strokeWidth={lk.critical ? 4.5 : 3}
                strokeOpacity={0.85 * lIn}
                strokeDasharray="500"
                strokeDashoffset={interpolate(lIn, [0, 1], [500, 0])}
              />
            );
          })}

          {/* 模組節點 */}
          {safeMods.map((mod, idx) => {
            const c = coords[idx];
            const nIn = spring({
              frame: Math.max(0, frame - idx * 5),
              fps,
              config: { damping: 14, stiffness: 155 },
            });
            return (
              <g key={idx} opacity={nIn}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r="16"
                  fill={theme.bgCardElevated}
                  stroke={theme.accentBright}
                  strokeWidth="4"
                />
                <text
                  x={c.lx}
                  y={c.ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={theme.textPrimary}
                  fontSize="19"
                  fontWeight="800"
                >
                  {mod}
                </text>
              </g>
            );
          })}
        </svg>

        {/* 右側依賴摘要 */}
        <div style={{ width: 440, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {links.slice(0, 5).map((lk, idx) => {
            const fromName = safeMods[lk.fromIndex % safeMods.length] ?? 'A';
            const toName = safeMods[lk.toIndex % safeMods.length] ?? 'B';
            return (
              <div
                key={idx}
                style={{
                  padding: '14px 20px',
                  borderRadius: 16,
                  background: lk.critical ? theme.dangerSoft : theme.bgCard,
                  border: `1.5px solid ${lk.critical ? theme.danger : theme.borderSubtle}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 19,
                    fontWeight: 900,
                    color: lk.critical ? theme.danger : theme.accentBright,
                  }}
                >
                  {fromName} → {toName}
                </div>
                {lk.label && (
                  <div style={{ fontSize: 17, color: theme.textSecondary }}>{lk.label}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 78. layer-onion-rings — 同心圓核心到外圍洋蔥架構
// ============================================================================
export interface OnionRingItem {
  name: string;
  desc: string;
}

export const LayerOnionRingsScene: React.FC<{
  heading: string;
  rings: OnionRingItem[]; // 由最內層核心到最外層
  theme: ThemeTokens;
}> = ({ heading, rings = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeRings = rings.slice(0, 4);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const radii = [74, 130, 186, 240];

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
        gap: 20,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 56 }}>
        {/* 左側同心圓 */}
        <svg width="520" height="520" viewBox="0 0 520 520">
          {[...safeRings].reverse().map((ring, revIdx) => {
            const origIdx = safeRings.length - 1 - revIdx;
            const r = radii[origIdx] ?? 220;
            const rIn = spring({
              frame: Math.max(0, frame - (origIdx * 8)),
              fps,
              config: { damping: 14, stiffness: 140 },
            });
            const fillOpacity = origIdx === 0 ? 0.38 : 0.12 + (3 - origIdx) * 0.05;

            return (
              <g key={origIdx} opacity={rIn}>
                <circle
                  cx="260"
                  cy="260"
                  r={r * rIn}
                  fill={theme.accent}
                  fillOpacity={fillOpacity}
                  stroke={origIdx === 0 ? theme.accentBright : theme.accentBorder}
                  strokeWidth={origIdx === 0 ? 4 : 2.5}
                />
                <text
                  x="260"
                  y={origIdx === 0 ? 266 : 260 - r + 28}
                  textAnchor="middle"
                  fill={theme.textPrimary}
                  fontSize={origIdx === 0 ? 22 : 18}
                  fontWeight="900"
                >
                  {ring.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* 右側由內而外分層說明 */}
        <div style={{ width: 540, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {safeRings.map((ring, idx) => {
            const cIn = spring({
              frame: Math.max(0, frame - (8 + idx * 7)),
              fps,
              config: { damping: 15, stiffness: 150 },
            });

            return (
              <div
                key={idx}
                style={{
                  padding: '18px 24px',
                  borderRadius: 18,
                  background: idx === 0 ? theme.bgCardElevated : theme.bgCard,
                  border: `2px solid ${idx === 0 ? theme.accentBright : theme.borderSubtle}`,
                  boxShadow: theme.shadowCard,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  opacity: cIn,
                  transform: `translateX(${interpolate(cIn, [0, 1], [24, 0])}px)`,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: idx === 0 ? theme.accent : theme.accentSoft,
                    color: idx === 0 ? theme.textOnAccent : theme.accentBright,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: theme.fontMono,
                    fontSize: 18,
                    fontWeight: 900,
                    flexShrink: 0,
                  }}
                >
                  L{idx + 1}
                </div>
                <div>
                  <div style={{ fontSize: 23, fontWeight: 900, color: theme.textPrimary }}>
                    {ring.name}
                  </div>
                  <div style={{ fontSize: 18, color: theme.textSecondary, marginTop: 2 }}>
                    {ring.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
