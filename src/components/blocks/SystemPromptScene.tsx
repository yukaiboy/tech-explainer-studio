import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';
import { MacWindow } from './MacWindow';

export interface PermissionPill {
  label: string;
  allowed: boolean;
}

interface SystemPromptSceneProps {
  windowTitle: string;
  roleTitle: string;
  guardLabel: string;
  guardIcon?: IconName;
  terminalLines?: string[];
  pills: PermissionPill[];
  theme: ThemeTokens;
}

export const SystemPromptScene: React.FC<SystemPromptSceneProps> = ({
  windowTitle,
  roleTitle,
  guardLabel,
  guardIcon = 'shield',
  terminalLines,
  pills,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 72,
        paddingBottom: 44,
      }}
    >
      {/* 左側：System Prompt 或終端機指令視窗 */}
      <MacWindow title={windowTitle} width={680} height={430} rightIcon="code" theme={theme}>
        {terminalLines && terminalLines.length > 0 ? (
          <div
            style={{
              width: '100%',
              height: '100%',
              backgroundColor: theme.isLight ? '#0D1B2A' : 'rgba(6, 8, 12, 0.72)',
              borderRadius: 14,
              padding: '26px 30px',
              fontFamily: theme.fontMono,
              fontSize: 23,
              lineHeight: 1.75,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 10,
              border: `1px solid ${theme.borderSubtle}`,
            }}
          >
            {terminalLines.map((line, idx) => {
              const lineIn = spring({
                frame: Math.max(0, frame - (10 + idx * 12)),
                fps,
                config: { damping: 18, stiffness: 160 },
              });
              const isCmd = line.startsWith('$');
              return (
                <div
                  key={idx}
                  style={{
                    opacity: lineIn,
                    transform: `translateX(${interpolate(lineIn, [0, 1], [-14, 0])}px)`,
                    color: isCmd ? (theme.isLight ? '#58B4FF' : theme.accentBright) : (theme.isLight ? '#5CC932' : theme.success),
                  }}
                >
                  {line}
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 28,
            }}
          >
            <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>
              {roleTitle}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: '16px 34px',
                borderRadius: 18,
                backgroundColor: theme.successSoft,
                border: `2px solid ${theme.success}`,
                color: theme.success,
                fontSize: 30,
                fontWeight: 800,
              }}
            >
              <IconResolver name={guardIcon} size={36} color={theme.success} />
              <span>{guardLabel}</span>
            </div>
          </div>
        )}
      </MacWindow>

      {/* 右側：三組權限動作膠囊清單 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
        {pills.map((pill, idx) => {
          const pillIn = spring({
            frame: Math.max(0, frame - (16 + idx * 11)),
            fps,
            config: { damping: 14, stiffness: 170 },
          });
          const statusColor = pill.allowed ? theme.success : theme.danger;
          const statusBg = pill.allowed ? theme.successSoft : theme.dangerSoft;

          return (
            <div
              key={idx}
              style={{
                width: 430,
                padding: '22px 32px',
                borderRadius: 20,
                backgroundColor: theme.bgCardElevated,
                border: `2px solid ${statusColor}`,
                boxShadow: theme.isLight ? theme.shadowCard : `0 12px 32px rgba(0,0,0,0.5), 0 0 22px ${statusBg}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: pillIn,
                transform: `translateX(${interpolate(pillIn, [0, 1], [40, 0])}px) scale(${interpolate(
                  pillIn,
                  [0, 1],
                  [0.9, 1]
                )})`,
              }}
            >
              <span style={{ fontSize: 32, fontWeight: 800, color: theme.textPrimary }}>
                {pill.label}
              </span>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  backgroundColor: statusBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconResolver
                  name={pill.allowed ? 'check' : 'x'}
                  size={28}
                  color={statusColor}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
