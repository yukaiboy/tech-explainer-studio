import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

interface MacWindowProps {
  title: string;
  width?: number;
  height?: number;
  rightIcon?: IconName;
  theme: ThemeTokens;
  delayFrames?: number;
  children: React.ReactNode;
}

export const MacWindow: React.FC<MacWindowProps> = ({
  title,
  width = 860,
  height = 480,
  rightIcon,
  theme,
  delayFrames = 0,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: { damping: 16, stiffness: 130 },
  });

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 18,
        backgroundColor: theme.bgCard,
        border: `1.5px solid ${theme.accentBorder}`,
        boxShadow: theme.isLight ? theme.shadowCard : (theme.isLight ? theme.shadowCard : `0 24px 64px rgba(0,0,0,0.68), 0 0 42px ${theme.accentSoft}`),
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        opacity: enter,
        transform: `scale(${interpolate(enter, [0, 1], [0.92, 1])}) translateY(${interpolate(
          enter,
          [0, 1],
          [24, 0]
        )}px)`,
      }}
    >
      {/* macOS 視窗標題列 */}
      <div
        style={{
          height: 58,
          background: theme.surfaceMuted,
          borderBottom: `1px solid ${theme.borderSubtle}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', gap: 11, width: 84 }}>
          <span
            style={{
              width: 15,
              height: 15,
              borderRadius: '50%',
              backgroundColor: '#FF5F56',
            }}
          />
          <span
            style={{
              width: 15,
              height: 15,
              borderRadius: '50%',
              backgroundColor: '#FFBD2E',
            }}
          />
          <span
            style={{
              width: 15,
              height: 15,
              borderRadius: '50%',
              backgroundColor: '#27C93F',
            }}
          />
        </div>

        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: theme.textSecondary,
            letterSpacing: 0.6,
          }}
        >
          {title}
        </div>

        <div
          style={{
            width: 84,
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
          }}
        >
          {rightIcon && <IconResolver name={rightIcon} size={24} color={theme.accentBright} />}
        </div>
      </div>

      {/* 視窗內部畫布 */}
      <div
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
        }}
      >
        {children}
      </div>
    </div>
  );
};

// 視窗內模式切換場景（如：一般聊天模式 -> Agent 工程模式）
export interface ModeToggleSceneProps {
  windowTitle: string;
  leftLabel: string;
  rightLabel: string;
  leftDesc: string;
  rightDesc: string;
  switchAtFrame?: number;
  theme: ThemeTokens;
}

export const ModeToggleScene: React.FC<ModeToggleSceneProps> = ({
  windowTitle,
  leftLabel,
  rightLabel,
  leftDesc,
  rightDesc,
  switchAtFrame = 45,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const toggleProgress = spring({
    frame: Math.max(0, frame - switchAtFrame),
    fps,
    config: { damping: 15, stiffness: 150 },
  });
  const isSwitched = frame >= switchAtFrame;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 40,
      }}
    >
      <MacWindow title={windowTitle} width={860} height={470} rightIcon="laptop" theme={theme}>
        {/* 膠囊雙向切換開關 */}
        <div
          style={{
            position: 'relative',
            width: 520,
            height: 76,
            borderRadius: 999,
            backgroundColor: theme.surfaceMuted,
            border: `1.5px solid ${theme.borderSubtle}`,
            display: 'flex',
            alignItems: 'center',
            padding: 8,
            marginBottom: 44,
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: 7,
              left: interpolate(toggleProgress, [0, 1], [8, 260]),
              width: 252,
              height: 60,
              borderRadius: 999,
              background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
              boxShadow: `0 4px 22px ${theme.accentSoft}`,
            }}
          />
          <div
            style={{
              flex: 1,
              textAlign: 'center',
              fontSize: 28,
              fontWeight: 900,
              fontStyle: 'italic',
              color: !isSwitched ? theme.textOnAccent : theme.textSecondary,
              zIndex: 2,
            }}
          >
            {leftLabel}
          </div>
          <div
            style={{
              flex: 1,
              textAlign: 'center',
              fontSize: 28,
              fontWeight: 900,
              fontStyle: 'italic',
              color: isSwitched ? theme.textOnAccent : theme.textSecondary,
              zIndex: 2,
            }}
          >
            {rightLabel}
          </div>
        </div>

        {/* 狀態說明卡 */}
        <div
          style={{
            padding: '22px 38px',
            borderRadius: 16,
            backgroundColor: isSwitched ? theme.accentSoft : theme.surfaceMuted,
            border: `1.5px solid ${isSwitched ? theme.accentBorder : theme.borderSubtle}`,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
          }}
        >
          <IconResolver
            name={isSwitched ? 'zap' : 'lock'}
            size={34}
            color={isSwitched ? theme.accentBright : theme.textMuted}
          />
          <span
            style={{
              fontSize: 30,
              fontWeight: 700,
              color: isSwitched ? theme.textPrimary : theme.textSecondary,
            }}
          >
            {isSwitched ? rightDesc : leftDesc}
          </span>
        </div>
      </MacWindow>
    </div>
  );
};
