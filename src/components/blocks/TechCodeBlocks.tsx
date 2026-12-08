import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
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
  const { getItemPacing } = useBeatPacing();
  const safeLines = lines.slice(0, 9);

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
          {safeLines.map((ln, idx) => {
            // 依語音進度逐行顯現並加上柔和焦點接力
            const pacing = getItemPacing(idx, safeLines.length, {
              startRatio: 0.05,
              endRatio: 0.78,
              damping: 16,
              stiffness: 145,
              activeScale: 1.02,
              pastOpacity: 0.88,
            });
            const isAdd = ln.kind === 'add';
            const isRem = ln.kind === 'remove';
            const bg = isAdd
              ? theme.successSoft
              : isRem
                ? theme.dangerSoft
                : pacing.isActive
                  ? theme.accentSoft
                  : theme.surfaceMuted;
            const accentCol = isAdd ? theme.success : isRem ? theme.danger : theme.accentBright;
            const borderCol = isAdd ? theme.success : isRem ? theme.danger : pacing.isActive ? theme.accentBright : 'transparent';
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
                  boxShadow: pacing.isActive
                    ? `0 0 0 1.5px ${accentCol}, 0 6px 20px ${theme.accentSoft}`
                    : 'none',
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [18, 0])}px) scale(${pacing.focusScale})`,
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
  const { getItemPacing } = useBeatPacing();
  const safeActors = actors.slice(0, 4);
  const safeMessages = messages.slice(0, 5);
  const count = Math.max(2, safeActors.length);
  const width = 1320;
  const colSpacing = width / count;
  const actorX = (idx: number) => {
    const clamped = Math.max(0, Math.min(count - 1, idx));
    return colSpacing * clamped + colSpacing / 2;
  };

  // 先計算每條訊息的節奏狀態，讓目前正在收發訊息的角色也同步高亮
  const msgPacings = safeMessages.map((_, i) =>
    getItemPacing(i, safeMessages.length, {
      startRatio: 0.06,
      endRatio: 0.76,
      damping: 15,
      stiffness: 130,
      activeScale: 1.04,
      pastOpacity: 0.88,
    })
  );
  const activeMsgIdx = msgPacings.findIndex((p) => p.isActive);
  const activeMsg = activeMsgIdx >= 0 ? safeMessages[activeMsgIdx] : null;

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
          const isActorActive =
            activeMsg !== null &&
            (activeMsg.fromIndex === idx ||
              (activeMsg.toIndex === activeMsg.fromIndex
                ? (activeMsg.fromIndex + 1) % count
                : activeMsg.toIndex) === idx);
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
                  border: `2px solid ${isActorActive ? theme.accentBright : idx === 1 ? theme.accent : theme.borderSubtle}`,
                  color: isActorActive || idx === 1 ? theme.accentBright : theme.textPrimary,
                  fontWeight: 800,
                  fontSize: 21,
                  textAlign: 'center',
                  zIndex: 3,
                  boxShadow: isActorActive ? `0 0 22px ${theme.accentSoft}` : 'none',
                  transform: `scale(${isActorActive ? 1.03 : 1})`,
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
                  borderLeft: `2px dashed ${isActorActive ? theme.accentBorder : theme.borderSubtle}`,
                }}
              />
            </React.Fragment>
          );
        })}

        {/* 橫向訊息箭頭 */}
        <svg width={width} height={520} style={{ position: 'absolute', inset: 0, zIndex: 2 }}>
          {safeMessages.map((msg, i) => {
            const pacing = msgPacings[i];
            const x1 = actorX(msg.fromIndex);
            const x2 = actorX(msg.toIndex === msg.fromIndex ? (msg.fromIndex + 1) % count : msg.toIndex);
            const curX2 = x1 + (x2 - x1) * pacing.reveal;
            const y = 138 + i * 72;
            const dir = x2 >= x1 ? 1 : -1;
            const isDashed = msg.style === 'dashed';
            const col = isDashed ? theme.success : theme.accentBright;
            const midX = (x1 + x2) / 2;

            return (
              <g key={i} opacity={pacing.opacity}>
                <line
                  x1={x1}
                  y1={y}
                  x2={curX2}
                  y2={y}
                  stroke={col}
                  strokeWidth={pacing.isActive ? 4.5 : 3.5}
                  strokeDasharray={isDashed ? '8 6' : undefined}
                />
                <polygon
                  points={`${curX2},${y} ${curX2 - dir * 12},${y - 7} ${curX2 - dir * 12},${y + 7}`}
                  fill={col}
                />
                <g
                  style={{
                    transformOrigin: `${midX}px ${y - 20}px`,
                    transform: `scale(${pacing.focusScale})`,
                  }}
                >
                  <rect
                    x={midX - 140}
                    y={y - 34}
                    width={280}
                    height={28}
                    rx={8}
                    fill={pacing.isActive ? theme.accentSoft : theme.bgCardElevated}
                    stroke={col}
                    strokeWidth={pacing.isActive ? 2.4 : 1.5}
                  />
                  <text
                    x={midX}
                    y={y - 14}
                    textAnchor="middle"
                    fill={theme.textPrimary}
                    fontSize={16}
                    fontWeight={700}
                  >
                    {msg.label}
                  </text>
                </g>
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
  const { getItemPacing } = useBeatPacing();
  const safeEntries = entries.slice(0, 8);
  const hasCallout = Boolean(calloutTitle || calloutDesc);
  const totalSteps = safeEntries.length + (hasCallout ? 1 : 0);

  // 右側重點說明卡接在目錄樹最後登場
  const cardPacing = getItemPacing(safeEntries.length, totalSteps, {
    startRatio: 0.05,
    endRatio: 0.78,
    damping: 15,
    stiffness: 130,
    activeScale: 1.03,
    pastOpacity: 0.94,
  });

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
          {safeEntries.map((ent, i) => {
            const pacing = getItemPacing(i, totalSteps, {
              startRatio: 0.05,
              endRatio: 0.78,
              damping: 16,
              stiffness: 145,
              activeScale: 1.025,
              pastOpacity: 0.88,
            });
            const isHighlighted = pacing.isActive || Boolean(ent.highlight);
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
                  background: isHighlighted ? theme.accentSoft : 'transparent',
                  border: pacing.isActive
                    ? `1.5px solid ${theme.accentBright}`
                    : ent.highlight
                      ? `1px solid ${theme.accentBorder}`
                      : '1px solid transparent',
                  boxShadow: pacing.isActive ? `0 6px 20px ${theme.accentSoft}` : 'none',
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(pacing.reveal, [0, 1], [-16, 0])}px) scale(${pacing.focusScale})`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ color: ent.isFolder || pacing.isActive ? theme.accentBright : theme.textSecondary }}>
                    <IconResolver name={ent.isFolder ? 'folder' : 'file'} size={22} />
                  </div>
                  <span
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 21,
                      fontWeight: isHighlighted ? 800 : 600,
                      color: isHighlighted ? theme.accentBright : theme.textPrimary,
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

      {hasCallout && (
        <div
          style={{
            width: 460,
            background: theme.bgCardElevated,
            border: `2px solid ${cardPacing.isActive ? theme.accentBright : theme.accent}`,
            borderRadius: 24,
            padding: '34px 32px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            opacity: cardPacing.opacity,
            transform: `translateY(${interpolate(cardPacing.reveal, [0, 1], [24, 0])}px) scale(${cardPacing.focusScale})`,
            boxShadow: cardPacing.isActive
              ? `0 20px 52px rgba(0,0,0,0.48), 0 0 36px ${theme.accentSoft}`
              : (theme.isLight ? theme.shadowCard : `0 20px 52px rgba(0,0,0,0.48), 0 0 32px ${theme.accentSoft}`),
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
