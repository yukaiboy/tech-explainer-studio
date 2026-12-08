import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { FourPointStar, IconResolver } from '../IconResolver';
import { MacWindow } from './MacWindow';

interface SandboxDiagramProps {
  externalLabel: string;
  sandboxLabel: string;
  windowTitle: string;
  blockedText?: string;
  theme: ThemeTokens;
}

export const SandboxDiagram: React.FC<SandboxDiagramProps> = ({
  externalLabel,
  sandboxLabel,
  windowTitle,
  blockedText = '無法直接讀寫本機環境',
  theme,
}) => {
  const { frame, isPreview, getItemPacing } = useBeatPacing();

  // 依語音進度分三階段揭示：外部環境 → 沙盒邊界 → 受阻警告膠囊
  const leftPacing = getItemPacing(0, 3, {
    startRatio: 0.06,
    endRatio: 0.68,
    damping: 15,
    stiffness: 140,
    activeScale: 1.03,
    pastOpacity: 0.9,
  });
  const boxPacing = getItemPacing(1, 3, {
    startRatio: 0.06,
    endRatio: 0.68,
    damping: 16,
    stiffness: 130,
    activeScale: 1.025,
    pastOpacity: 0.92,
  });
  const blockedPacing = getItemPacing(2, 3, {
    startRatio: 0.06,
    endRatio: 0.68,
    damping: 14,
    stiffness: 180,
    activeScale: 1.05,
    pastOpacity: 0.95,
  });

  const starPulse = isPreview ? 1 : 1 + 0.06 * Math.sin(frame * 0.08);
  const dashOffset = isPreview ? 0 : -(frame * 1.4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 72,
        paddingBottom: 40,
      }}
    >
      {/* 左側：本機工具與系統環境 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 28,
          opacity: leftPacing.opacity,
          transform: `translateX(${interpolate(leftPacing.reveal, [0, 1], [-36, 0])}px) scale(${leftPacing.focusScale})`,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <div
            style={{
              width: 112,
              height: 112,
              borderRadius: 28,
              backgroundColor: theme.accentSoft,
              border: `2px solid ${leftPacing.isActive ? theme.accentBright : theme.accentBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: leftPacing.isActive ? `0 0 36px ${theme.accentSoft}` : `0 0 28px ${theme.accentSoft}`,
            }}
          >
            <IconResolver name="wrench" size={56} color={theme.accentBright} />
          </div>
          <span style={{ fontSize: 32, fontWeight: 800, color: theme.textPrimary }}>
            {externalLabel}
          </span>
        </div>

        {/* 嘗試連線的探針與受阻節點 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 96,
              height: 4,
              background: `linear-gradient(90deg, ${theme.accentBright}, ${theme.danger})`,
              borderRadius: 4,
            }}
          />
          <div
            style={{
              width: 20,
              height: 20,
              borderRadius: '50%',
              backgroundColor: theme.danger,
              boxShadow: `0 0 18px ${theme.danger}`,
            }}
          />
        </div>
      </div>

      {/* 右側：動態粉紅虛線沙盒邊界 + 視窗 */}
      <div
        style={{
          position: 'relative',
          padding: '44px 48px 38px 48px',
          opacity: boxPacing.opacity,
          transform: `scale(${interpolate(boxPacing.reveal, [0, 1], [0.92, 1]) * boxPacing.focusScale})`,
        }}
      >
        {/* 頂部沙盒標題 */}
        <div
          style={{
            position: 'absolute',
            top: -22,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '6px 24px',
            borderRadius: 999,
            backgroundColor: theme.bgCardElevated,
            border: `2px solid ${boxPacing.isActive ? theme.accentBright : theme.danger}`,
            color: theme.danger,
            fontSize: 28,
            fontWeight: 900,
            letterSpacing: 1.2,
            zIndex: 10,
            boxShadow: boxPacing.isActive ? `0 0 32px ${theme.accentSoft}` : `0 0 24px ${theme.dangerSoft}`,
          }}
        >
          {sandboxLabel}
        </div>

        {/* SVG 動態虛線外框 */}
        <svg
          width="740"
          height="490"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
          }}
        >
          <rect
            x="4"
            y="4"
            width="732"
            height="482"
            rx="26"
            ry="26"
            fill="rgba(255, 92, 119, 0.04)"
            stroke={theme.danger}
            strokeWidth="3.5"
            strokeDasharray="16 12"
            strokeDashoffset={dashOffset}
          />
        </svg>

        <MacWindow title={windowTitle} width={644} height={406} rightIcon="star" theme={theme}>
          {/* 內部斜紋網格與四芒星 */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage:
                'radial-gradient(rgba(255, 92, 119, 0.14) 2px, transparent 2px)',
              backgroundSize: '24px 24px',
            }}
          />
          <div
            style={{
              transform: `scale(${starPulse})`,
              filter: 'drop-shadow(0 0 28px rgba(255, 183, 77, 0.45))',
              marginBottom: 24,
              zIndex: 2,
            }}
          >
            <FourPointStar size={118} gradientId="sandboxStar" />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '10px 24px',
              borderRadius: 999,
              backgroundColor: theme.dangerSoft,
              border: `${blockedPacing.isActive ? 2 : 1.5}px solid ${blockedPacing.isActive ? theme.accentBright : theme.danger}`,
              boxShadow: blockedPacing.isActive ? `0 0 26px ${theme.dangerSoft}` : 'none',
              color: theme.isLight ? theme.danger : '#FFD5DC',
              fontSize: 24,
              fontWeight: 700,
              opacity: blockedPacing.opacity,
              transform: `scale(${interpolate(blockedPacing.reveal, [0, 1], [0.85, 1]) * blockedPacing.focusScale})`,
              zIndex: 2,
            }}
          >
            <IconResolver name="lock" size={22} color={theme.danger} />
            <span>{blockedText}</span>
          </div>
        </MacWindow>
      </div>
    </div>
  );
};
