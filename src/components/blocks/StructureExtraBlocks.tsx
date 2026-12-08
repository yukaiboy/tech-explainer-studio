import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';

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
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeMods = modules.slice(0, 6);
  const count = Math.max(3, safeMods.length);
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const visibleLinks = links.slice(0, 8);
  const linkPacings = visibleLinks.map((_, idx) => getItemPacing(idx, visibleLinks.length));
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
          {visibleLinks.map((lk, idx) => {
            const p1 = coords[lk.fromIndex % coords.length];
            const p2 = coords[lk.toIndex % coords.length];
            if (!p1 || !p2) return null;
            const pacing = linkPacings[idx];
            return (
              <path
                key={idx}
                d={`M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx} ${cy} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`}
                fill="none"
                stroke={lk.critical ? theme.danger : theme.accentBright}
                strokeWidth={pacing.isActive ? (lk.critical ? 6 : 4.5) : lk.critical ? 4.5 : 3}
                strokeOpacity={(pacing.isActive ? 1 : 0.78) * pacing.opacity}
                strokeDasharray="500"
                strokeDashoffset={interpolate(pacing.reveal, [0, 1], [500, 0])}
              />
            );
          })}

          {/* 模組節點 */}
          {safeMods.map((mod, idx) => {
            const c = coords[idx];
            const nIn = isPreview
              ? 1
              : spring({
                  frame: Math.max(0, frame - idx * 3),
                  fps,
                  config: { damping: 14, stiffness: 155 },
                });
            const isLinkedActive = visibleLinks.some(
              (lk, lIdx) =>
                linkPacings[lIdx]?.isActive &&
                (lk.fromIndex % safeMods.length === idx || lk.toIndex % safeMods.length === idx)
            );
            return (
              <g key={idx} opacity={nIn}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isLinkedActive ? 19 : 16}
                  fill={isLinkedActive ? theme.accentSoft : theme.bgCardElevated}
                  stroke={theme.accentBright}
                  strokeWidth={isLinkedActive ? 5 : 4}
                />
                <text
                  x={c.lx}
                  y={c.ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={isLinkedActive ? theme.accentBright : theme.textPrimary}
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
          {visibleLinks.slice(0, 5).map((lk, idx) => {
            const fromName = safeMods[lk.fromIndex % safeMods.length] ?? 'A';
            const toName = safeMods[lk.toIndex % safeMods.length] ?? 'B';
            const pacing = linkPacings[idx];
            const activeColor = lk.critical ? theme.danger : theme.accentBright;
            return (
              <div
                key={idx}
                style={{
                  padding: '14px 20px',
                  borderRadius: 16,
                  background: lk.critical
                    ? theme.dangerSoft
                    : pacing.isActive
                      ? theme.bgCardElevated
                      : theme.bgCard,
                  border: `${pacing.isActive ? 2.5 : 1.5}px solid ${pacing.isActive ? activeColor : lk.critical ? theme.danger : theme.borderSubtle}`,
                  boxShadow: pacing.isActive
                    ? `0 0 28px ${lk.critical ? theme.dangerSoft : theme.accentSoft}, ${theme.shadowCard}`
                    : theme.shadowCard,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [22, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
                }}
              >
                <div
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 19,
                    fontWeight: 900,
                    color: activeColor,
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
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeRings = rings.slice(0, 4);
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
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
            const pacing = getItemPacing(origIdx, safeRings.length);
            const baseFillOpacity = origIdx === 0 ? 0.38 : 0.12 + (3 - origIdx) * 0.05;
            const fillOpacity = pacing.isActive
              ? Math.min(0.5, baseFillOpacity + 0.14)
              : baseFillOpacity;

            return (
              <g key={origIdx} opacity={pacing.opacity}>
                <circle
                  cx="260"
                  cy="260"
                  r={r * pacing.reveal * (pacing.isActive ? 1.03 : 1)}
                  fill={theme.accent}
                  fillOpacity={fillOpacity}
                  stroke={pacing.isActive || origIdx === 0 ? theme.accentBright : theme.accentBorder}
                  strokeWidth={pacing.isActive ? 4.5 : origIdx === 0 ? 4 : 2.5}
                />
                <text
                  x="260"
                  y={origIdx === 0 ? 266 : 260 - r + 28}
                  textAnchor="middle"
                  fill={pacing.isActive ? theme.accentBright : theme.textPrimary}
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
            const pacing = getItemPacing(idx, safeRings.length);
            const highlighted = pacing.isActive || idx === 0;

            return (
              <div
                key={idx}
                style={{
                  padding: '18px 24px',
                  borderRadius: 18,
                  background: highlighted ? theme.bgCardElevated : theme.bgCard,
                  border: `${pacing.isActive ? 2.5 : 2}px solid ${pacing.isActive ? theme.accentBright : idx === 0 ? theme.accentBorder : theme.borderSubtle}`,
                  boxShadow: pacing.isActive
                    ? `0 0 32px ${theme.accentSoft}, ${theme.shadowCard}`
                    : theme.shadowCard,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [24, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
                }}
              >
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    background: highlighted ? theme.accent : theme.accentSoft,
                    color: highlighted ? theme.textOnAccent : theme.accentBright,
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
                  <div style={{ fontSize: 23, fontWeight: 900, color: pacing.isActive ? theme.accentBright : theme.textPrimary }}>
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
