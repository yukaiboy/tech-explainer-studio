import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

export interface MindMapBranchItem {
  title: string;
  desc?: string;
  icon: IconName;
}

export const MindMapScene: React.FC<{
  centerTitle: string;
  centerSub?: string;
  branches: MindMapBranchItem[];
  theme: ThemeTokens;
}> = ({ centerTitle, centerSub, branches, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const hubIn = spring({ frame, fps, config: { damping: 14, stiffness: 135 } });
  const list = branches.slice(0, 6);

  // 左右對稱放射座標
  const slots = [
    { x: 250, y: 200 },
    { x: 1670, y: 200 },
    { x: 210, y: 500 },
    { x: 1710, y: 500 },
    { x: 270, y: 790 },
    { x: 1650, y: 790 },
  ];
  const cx = 960;
  const cy = 490;

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {list.map((_, i) => {
          const slot = slots[i];
          const bIn = spring({
            frame: Math.max(0, frame - 8 - i * 4),
            fps,
            config: { damping: 15, stiffness: 125 },
          });
          const ctrlX = (cx + slot.x) / 2;
          return (
            <path
              key={i}
              d={`M ${cx} ${cy} C ${ctrlX} ${cy}, ${ctrlX} ${slot.y}, ${slot.x} ${slot.y}`}
              fill="none"
              stroke={theme.accentBorder}
              strokeWidth={3}
              strokeDasharray="8 6"
              opacity={bIn}
            />
          );
        })}
      </svg>

      {/* 中心主題節點 */}
      <div
        style={{
          position: 'absolute',
          left: cx - 185,
          top: cy - 95,
          width: 370,
          height: 190,
          borderRadius: 32,
          background: theme.bgCardElevated,
          border: `3px solid ${theme.accent}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '20px 26px',
          gap: 8,
          transform: `scale(${hubIn})`,
          boxShadow: (theme.isLight ? theme.shadowCard : `0 22px 60px rgba(0,0,0,0.55), 0 0 44px ${theme.accentSoft}`),
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 900, color: theme.accentBright }}>{centerTitle}</div>
        {centerSub && (
          <div style={{ fontSize: 18, color: theme.textSecondary }}>{centerSub}</div>
        )}
      </div>

      {/* 放射分支卡片 */}
      {list.map((br, i) => {
        const slot = slots[i];
        const bIn = spring({
          frame: Math.max(0, frame - 8 - i * 4),
          fps,
          config: { damping: 15, stiffness: 130 },
        });
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: slot.x - 190,
              top: slot.y - 64,
              width: 380,
              background: theme.bgCard,
              border: `1.5px solid ${theme.accentBorder}`,
              borderRadius: 20,
              padding: '18px 22px',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              opacity: bIn,
              transform: `scale(${interpolate(bIn, [0, 1], [0.88, 1])})`,
              boxShadow: theme.shadowCard,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: theme.accentSoft,
                color: theme.accentBright,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconResolver name={br.icon} size={24} />
            </div>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800, color: theme.textPrimary }}>{br.title}</div>
              {br.desc && (
                <div style={{ fontSize: 16, color: theme.textSecondary, marginTop: 3 }}>{br.desc}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface PyramidLayerItem {
  levelLabel: string;
  title: string;
  desc: string;
}

export const PyramidLayersScene: React.FC<{
  heading?: string;
  layers: PyramidLayerItem[];
  theme: ThemeTokens;
}> = ({ heading, layers, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // 陣列第 0 項為金字塔頂端，最後一項為底層地基；動畫由底層往上堆疊
  const items = layers.slice(0, 5);
  const count = items.length;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        paddingBottom: 46,
      }}
    >
      {heading && (
        <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        {items.map((ly, idx) => {
          const reverseIdx = count - 1 - idx;
          const rowIn = spring({
            frame: Math.max(0, frame - 4 - reverseIdx * 6),
            fps,
            config: { damping: 15, stiffness: 135 },
          });
          const widthPx = 560 + idx * (680 / Math.max(1, count - 1));
          const isTop = idx === 0;

          return (
            <div
              key={idx}
              style={{
                width: widthPx,
                background: isTop ? theme.bgCardElevated : theme.bgCard,
                border: `2px solid ${isTop ? theme.accent : theme.accentBorder}`,
                borderRadius: 18,
                padding: '18px 28px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 20,
                opacity: rowIn,
                transform: `translateY(${interpolate(rowIn, [0, 1], [20, 0])}px)`,
                boxShadow: isTop ? `0 0 34px ${theme.accentSoft}` : theme.shadowCard,
              }}
            >
              <span
                style={{
                  padding: '4px 12px',
                  borderRadius: 8,
                  background: isTop ? theme.accent : theme.accentSoft,
                  color: isTop ? theme.textOnAccent : theme.accentBright,
                  fontFamily: theme.fontMono,
                  fontWeight: 900,
                  fontSize: 16,
                  whiteSpace: 'nowrap',
                }}
              >
                {ly.levelLabel}
              </span>
              <span style={{ fontSize: 24, fontWeight: 900, color: theme.textPrimary }}>
                {ly.title}
              </span>
              <span style={{ fontSize: 18, color: theme.textSecondary, textAlign: 'right' }}>
                {ly.desc}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface FunnelStageItem {
  label: string;
  metric?: string;
  desc: string;
}

export const FunnelFlowScene: React.FC<{
  heading: string;
  stages: FunnelStageItem[];
  theme: ThemeTokens;
}> = ({ heading, stages, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = stages.slice(0, 5);
  const count = items.length;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        paddingBottom: 46,
      }}
    >
      <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
        {items.map((st, idx) => {
          const rowIn = spring({
            frame: Math.max(0, frame - 4 - idx * 6),
            fps,
            config: { damping: 15, stiffness: 135 },
          });
          // 由上（最寬）至下（最精煉核心）收斂，底層保底寬度 960px 避免文字過度擠壓換行
          const widthPx = 1440 - idx * (480 / Math.max(1, count - 1));
          const isBottom = idx === count - 1;

          return (
            <div
              key={idx}
              style={{
                width: widthPx,
                background: isBottom
                  ? `linear-gradient(90deg, ${theme.accentSoft}, ${theme.bgCardElevated})`
                  : theme.bgCard,
                border: `2px solid ${isBottom ? theme.accent : theme.borderSubtle}`,
                borderRadius: 20,
                padding: '22px 34px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 24,
                opacity: rowIn,
                transform: `scale(${interpolate(rowIn, [0, 1], [0.92, 1])})`,
                boxShadow: isBottom ? `0 0 34px ${theme.accentSoft}` : theme.shadowCard,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexShrink: 0 }}>
                <span
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 22,
                    fontWeight: 900,
                    color: theme.accentBright,
                  }}
                >
                  0{idx + 1}
                </span>
                <span style={{ fontSize: 28, fontWeight: 900, color: theme.textPrimary, whiteSpace: 'nowrap' }}>
                  {st.label}
                </span>
              </div>

              <span style={{ fontSize: 22, color: theme.textSecondary, flex: 1, textAlign: 'center', lineHeight: 1.35 }}>
                {st.desc}
              </span>

              {st.metric && (
                <span
                  style={{
                    padding: '6px 18px',
                    borderRadius: 999,
                    background: isBottom ? theme.accent : theme.borderSubtle,
                    color: isBottom ? theme.textOnAccent : theme.accentBright,
                    fontFamily: theme.fontMono,
                    fontWeight: 900,
                    fontSize: 20,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {st.metric}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
