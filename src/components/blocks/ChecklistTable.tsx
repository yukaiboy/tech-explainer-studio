import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconResolver } from '../IconResolver';

export interface ChecklistRow {
  dimension: string;
  leftText: string;
  rightText: string;
}

interface ChecklistTableProps {
  leftHeader: string;
  rightHeader: string;
  rows: ChecklistRow[];
  theme: ThemeTokens;
}

export const ChecklistTable: React.FC<ChecklistTableProps> = ({
  leftHeader,
  rightHeader,
  rows,
  theme,
}) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const tableIn = isPreview
    ? 1
    : spring({
        frame,
        fps,
        config: { damping: 16, stiffness: 135 },
      });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 46,
      }}
    >
      <div
        style={{
          width: 1260,
          borderRadius: 26,
          backgroundColor: theme.bgCard,
          border: `2px solid ${theme.accentBorder}`,
          boxShadow: (theme.isLight ? theme.shadowCard : `0 24px 64px rgba(0,0,0,0.65), 0 0 40px ${theme.accentSoft}`),
          overflow: 'hidden',
          opacity: tableIn,
          transform: `scale(${interpolate(tableIn, [0, 1], [0.94, 1])})`,
        }}
      >
        {/* 表頭 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '320px 1fr 1fr',
            padding: '28px 42px',
            backgroundColor: theme.surfaceMuted,
            borderBottom: `1.5px solid ${theme.borderSubtle}`,
            alignItems: 'center',
          }}
        >
          <div style={{ fontSize: 28, fontWeight: 800, color: theme.textMuted }}>
            核心維度
          </div>
          <div
            style={{
              fontSize: 34,
              fontWeight: 900,
              color: theme.textSecondary,
              textAlign: 'center',
            }}
          >
            {leftHeader}
          </div>
          <div
            style={{
              fontSize: 36,
              fontWeight: 900,
              color: theme.accentBright,
              textAlign: 'center',
              textShadow: `0 0 24px ${theme.accentSoft}`,
            }}
          >
            {rightHeader}
          </div>
        </div>

        {/* 逐列彈出內容 */}
        {rows.map((row, idx) => {
          const pacing = getItemPacing(idx, rows.length, {
            startRatio: 0.1,
            endRatio: 0.76,
            activeScale: 1.015,
            pastOpacity: 0.9,
          });
          // 右欄優勢在左欄登場後略晚一點點浮現，凸顯對比節奏
          const rightReveal = isPreview
            ? 1
            : spring({
                frame: Math.max(0, frame - (pacing.enterFrame + 8)),
                fps,
                config: { damping: 15, stiffness: 155 },
              });

          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '320px 1fr 1fr',
                padding: '30px 42px',
                borderBottom:
                  idx < rows.length - 1 ? `1px solid ${theme.borderSubtle}` : 'none',
                alignItems: 'center',
                backgroundColor: pacing.isActive ? theme.accentSoft : 'transparent',
                boxShadow: pacing.isActive ? `inset 4px 0 0 ${theme.accentBright}` : 'none',
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(pacing.reveal, [0, 1], [20, 0])}px) scale(${pacing.focusScale})`,
              }}
            >
              <div style={{ fontSize: 32, fontWeight: 800, color: theme.textPrimary }}>
                {row.dimension}
              </div>

              {/* 左欄：受限狀態 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 14,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    backgroundColor: theme.dangerSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconResolver name="x" size={24} color={theme.danger} />
                </div>
                <span style={{ fontSize: 29, fontWeight: 700, color: theme.textSecondary }}>
                  {row.leftText}
                </span>
              </div>

              {/* 右欄：開放優勢狀態 */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 14,
                  opacity: rightReveal,
                  transform: `translateX(${interpolate(rightReveal, [0, 1], [14, 0])}px)`,
                }}
              >
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: '50%',
                    backgroundColor: theme.accentSoft,
                    border: `1.5px solid ${theme.accentBright}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconResolver name="check" size={25} color={theme.accentBright} />
                </div>
                <span style={{ fontSize: 30, fontWeight: 800, color: theme.textPrimary }}>
                  {row.rightText}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
