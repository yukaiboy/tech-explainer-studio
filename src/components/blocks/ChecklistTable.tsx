import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const tableIn = spring({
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
          const rowIn = spring({
            frame: Math.max(0, frame - (12 + idx * 12)),
            fps,
            config: { damping: 15, stiffness: 150 },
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
                opacity: rowIn,
                transform: `translateY(${interpolate(rowIn, [0, 1], [20, 0])}px)`,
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
