import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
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
  const { getItemPacing } = useBeatPacing();
  const hasTerminal = Boolean(terminalLines && terminalLines.length > 0);
  const leftCount = hasTerminal ? terminalLines!.length : 1;
  // 左側指令行（或角色護欄）與右側權限膠囊串接為連續焦點序列
  const totalSteps = leftCount + pills.length;
  const guardPacing = getItemPacing(0, totalSteps, {
    startRatio: 0.05,
    endRatio: 0.76,
    damping: 15,
    stiffness: 155,
    activeScale: 1.04,
    pastOpacity: 0.92,
  });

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
              const linePacing = getItemPacing(idx, totalSteps, {
                startRatio: 0.05,
                endRatio: 0.78,
                damping: 18,
                stiffness: 160,
                activeScale: 1.02,
                pastOpacity: 0.88,
              });
              const isCmd = line.startsWith('$');
              return (
                <div
                  key={idx}
                  style={{
                    opacity: linePacing.opacity,
                    transform: `translateX(${interpolate(linePacing.reveal, [0, 1], [-14, 0])}px) scale(${linePacing.focusScale})`,
                    color: isCmd ? (theme.isLight ? '#58B4FF' : theme.accentBright) : (theme.isLight ? '#5CC932' : theme.success),
                    padding: '4px 10px',
                    borderRadius: 8,
                    backgroundColor: linePacing.isActive ? 'rgba(71, 168, 245, 0.14)' : 'transparent',
                    borderLeft: `3px solid ${linePacing.isActive ? theme.accentBright : 'transparent'}`,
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
                border: `2px solid ${guardPacing.isActive ? theme.accentBright : theme.success}`,
                boxShadow: guardPacing.isActive ? `0 0 28px ${theme.accentSoft}` : 'none',
                color: theme.success,
                fontSize: 30,
                fontWeight: 800,
                opacity: guardPacing.opacity,
                transform: `scale(${interpolate(guardPacing.reveal, [0, 1], [0.9, 1]) * guardPacing.focusScale})`,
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
          const pillPacing = getItemPacing(leftCount + idx, totalSteps, {
            startRatio: 0.05,
            endRatio: 0.78,
            damping: 14,
            stiffness: 170,
            activeScale: 1.04,
            pastOpacity: 0.9,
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
                border: `${pillPacing.isActive ? 2.5 : 2}px solid ${pillPacing.isActive ? theme.accentBright : statusColor}`,
                boxShadow: pillPacing.isActive
                  ? `0 14px 36px rgba(0,0,0,0.45), 0 0 28px ${theme.accentSoft}`
                  : (theme.isLight ? theme.shadowCard : `0 12px 32px rgba(0,0,0,0.5), 0 0 22px ${statusBg}`),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: pillPacing.opacity,
                transform: `translateX(${interpolate(pillPacing.reveal, [0, 1], [40, 0])}px) scale(${
                  interpolate(pillPacing.reveal, [0, 1], [0.9, 1]) * pillPacing.focusScale
                })`,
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
