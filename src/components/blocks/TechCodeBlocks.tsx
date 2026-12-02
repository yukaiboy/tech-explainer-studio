import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconResolver } from '../IconResolver';
import { MacWindow } from './MacWindow';

export interface CodeDiffLine {
  kind: 'context' | 'remove' | 'add';
  code: string;
}

export const CodeDiffScene: React.FC<{
  windowTitle: string;
  language?: string;
  lines: CodeDiffLine[];
  theme: ThemeTokens;
}> = ({ windowTitle, language = 'TypeScript', lines, theme }) => {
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
        paddingBottom: 46,
      }}
    >
      <MacWindow title={`${windowTitle} — ${language}`} width={1280} height={560} rightIcon="code" theme={theme}>
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 8,
            fontFamily: theme.fontMono,
          }}
        >
          {lines.slice(0, 9).map((ln, idx) => {
            const rowIn = spring({
              frame: Math.max(0, frame - 4 - idx * 3),
              fps,
              config: { damping: 16, stiffness: 145 },
            });
            const isAdd = ln.kind === 'add';
            const isRem = ln.kind === 'remove';
            const bg = isAdd
              ? theme.successSoft
              : isRem
                ? theme.dangerSoft
                : theme.surfaceMuted;
            const borderCol = isAdd ? theme.success : isRem ? theme.danger : 'transparent';
            const sign = isAdd ? '+' : isRem ? '-' : ' ';
            const textCol = isAdd ? (theme.isLight ? theme.success : '#bbf7d0') : isRem ? (theme.isLight ? theme.danger : '#fecdd3') : theme.textSecondary;

            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  padding: '9px 18px',
                  borderRadius: 10,
                  background: bg,
                  borderLeft: `4px solid ${borderCol}`,
                  opacity: rowIn,
                  transform: `translateX(${interpolate(rowIn, [0, 1], [18, 0])}px)`,
                }}
              >
                <span style={{ width: 28, color: theme.textMuted, fontSize: 17, textAlign: 'right' }}>
                  {idx + 1}
                </span>
                <span
                  style={{
                    width: 22,
                    fontWeight: 900,
                    fontSize: 21,
                    color: isAdd ? theme.success : isRem ? theme.danger : theme.textMuted,
                  }}
                >
                  {sign}
                </span>
                <span
                  style={{
                    fontSize: 21,
                    color: textCol,
                    whiteSpace: 'pre',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {ln.code}
                </span>
              </div>
            );
          })}
        </div>
      </MacWindow>
    </div>
  );
};

export interface SequenceMessageItem {
  fromIndex: number;
  toIndex: number;
  label: string;
  style?: 'solid' | 'dashed';
}

export const SequenceDiagramScene: React.FC<{
  heading?: string;
  actors: string[];
  messages: SequenceMessageItem[];
  theme: ThemeTokens;
}> = ({ heading, actors, messages, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const safeActors = actors.slice(0, 4);
  const count = Math.max(2, safeActors.length);
  const width = 1320;
  const colSpacing = width / count;
  const actorX = (idx: number) => {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    return colSpacing * clamped + colSpacing / 2;
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        paddingBottom: 46,
      }}
    >
      {heading && (
        <div style={{ fontSize: 38, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      )}

      <div
        style={{
          width,
          height: 520,
          background: theme.bgCard,
          border: `1.5px solid ${theme.accentBorder}`,
          borderRadius: 24,
          position: 'relative',
          padding: '28px 0',
          boxShadow: theme.shadowCard,
        }}
      >
        {/* 角色頂部方塊與垂直生命線 */}
        {safeActors.map((act, idx) => {
          const x = actorX(idx);
          return (
            <React.Fragment key={idx}>
              <div
                style={{
                  position: 'absolute',
                  left: x - 115,
                  top: 24,
                  width: 230,
                  padding: '12px 16px',
                  borderRadius: 14,
                  background: theme.bgCardElevated,
                  border: `2px solid ${idx === 1 ? theme.accent : theme.borderSubtle}`,
                  color: idx === 1 ? theme.accentBright : theme.textPrimary,
                  fontWeight: 800,
                  fontSize: 21,
                  textAlign: 'center',
                  zIndex: 3,
                }}
              >
                {act}
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: x,
                  top: 84,
                  bottom: 26,
                  borderLeft: `2px dashed ${theme.borderSubtle}`,
                }}
              />
            </React.Fragment>
          );
        })}

        {/* 橫向訊息箭頭 */}
        <svg width={width} height={520} style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
          {messages.slice(0, 5).map((msg, i) => {
            const msgIn = spring({
              frame: Math.max(0, frame - 8 - i * 7),
              fps,
              config: { damping: 15, stiffness: 130 },
            });
            const x1 = actorX(msg.fromIndex);
            const x2 = actorX(msg.toIndex === msg.fromIndex ? (msg.fromIndex + 1) % count : msg.toIndex);
            const curX2 = x1 + (x2 - x1) * msgIn;
            const y = 138 + i * 72;
            const dir = x2 >= x1 ? 1 : -1;
            const isDashed = msg.style === 'dashed';
            const col = isDashed ? theme.success : theme.accentBright;

            return (
              <g key={i} opacity={msgIn}>
                <line
                  x1={x1}
                  y1={y}
                  x2={curX2}
                  y2={y}
                  stroke={col}
                  strokeWidth={3.5}
                  strokeDasharray={isDashed ? '8 6' : undefined}
                />
                <polygon
                  points={`${curX2},${y} ${curX2 - dir * 12},${y - 7} ${curX2 - dir * 12},${y + 7}`}
                  fill={col}
                />
                <rect
                  x={(x1 + x2) / 2 - 140}
                  y={y - 34}
                  width={280}
                  height={28}
                  rx={8}
                  fill={theme.bgCardElevated}
                  stroke={col}
                  strokeWidth={1.5}
                />
                <text
                  x={(x1 + x2) / 2}
                  y={y - 14}
                  textAnchor="middle"
                  fill={theme.textPrimary}
                  fontSize={16}
                  fontWeight={700}
                >
                  {msg.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export interface FileTreeEntry {
  path: string;
  depth: number;
  isFolder?: boolean;
  highlight?: boolean;
  note?: string;
}

export const FileTreeScene: React.FC<{
  windowTitle: string;
  entries: FileTreeEntry[];
  calloutTitle?: string;
  calloutDesc?: string;
  theme: ThemeTokens;
}> = ({ windowTitle, entries, calloutTitle, calloutDesc, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardIn = spring({ frame: Math.max(0, frame - 14), fps, config: { damping: 15, stiffness: 130 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 54,
        paddingBottom: 46,
      }}
    >
      <MacWindow title={windowTitle} width={780} height={540} rightIcon="folder" theme={theme}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center', height: '100%' }}>
          {entries.slice(0, 8).map((ent, i) => {
            const rowIn = spring({
              frame: Math.max(0, frame - 4 - i * 3),
              fps,
              config: { damping: 16, stiffness: 145 },
            });
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 16px',
                  paddingLeft: 18 + Math.min(4, Math.max(0, ent.depth)) * 28,
                  borderRadius: 10,
                  background: ent.highlight ? theme.accentSoft : 'transparent',
                  border: ent.highlight ? `1px solid ${theme.accentBorder}` : '1px solid transparent',
                  opacity: rowIn,
                  transform: `translateX(${interpolate(rowIn, [0, 1], [-16, 0])}px)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ color: ent.isFolder ? theme.accentBright : theme.textSecondary }}>
                    <IconResolver name={ent.isFolder ? 'folder' : 'file'} size={22} />
                  </div>
                  <span
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 21,
                      fontWeight: ent.highlight ? 800 : 600,
                      color: ent.highlight ? theme.accentBright : theme.textPrimary,
                    }}
                  >
                    {ent.path}
                  </span>
                </div>
                {ent.note && (
                  <span style={{ fontSize: 16, color: theme.textMuted }}>{ent.note}</span>
                )}
              </div>
            );
          })}
        </div>
      </MacWindow>

      {(calloutTitle || calloutDesc) && (
        <div
          style={{
            width: 460,
            background: theme.bgCardElevated,
            border: `2px solid ${theme.accent}`,
            borderRadius: 24,
            padding: '34px 32px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            opacity: cardIn,
            transform: `translateY(${interpolate(cardIn, [0, 1], [24, 0])}px)`,
            boxShadow: (theme.isLight ? theme.shadowCard : `0 20px 52px rgba(0,0,0,0.48), 0 0 32px ${theme.accentSoft}`),
          }}
        >
          <div style={{ color: theme.accentBright }}>
            <IconResolver name="layers" size={38} />
          </div>
          {calloutTitle && (
            <div style={{ fontSize: 30, fontWeight: 900, color: theme.textPrimary }}>
              {calloutTitle}
            </div>
          )}
          {calloutDesc && (
            <div style={{ fontSize: 21, color: theme.textSecondary, lineHeight: 1.55 }}>
              {calloutDesc}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
