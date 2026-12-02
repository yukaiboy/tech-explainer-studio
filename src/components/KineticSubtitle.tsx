import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../theme/tokens';

export interface SubtitleCue {
  id: string;
  text: string;
  highlights?: string[];
  startFrame: number;
  endFrame: number;
}

interface KineticSubtitleProps {
  cues: SubtitleCue[];
  theme: ThemeTokens;
  bottomOffset?: number;
}

// 將台詞依照關鍵字清單切分並為關鍵字加上主題亮色
function splitWithHighlights(
  text: string,
  highlights: string[] = []
): Array<{ part: string; highlighted: boolean }> {
  if (!highlights.length) {
    return [{ part: text, highlighted: false }];
  }
  const escaped = highlights
    .filter((h) => h.trim().length > 0)
    .sort((a, b) => b.length - a.length)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

  if (!escaped.length) {
    return [{ part: text, highlighted: false }];
  }

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const rawParts = text.split(regex).filter((p) => p.length > 0);

  return rawParts.map((part) => ({
    part,
    highlighted: highlights.some((h) => h.toLowerCase() === part.toLowerCase()),
  }));
}

export const KineticSubtitle: React.FC<KineticSubtitleProps> = ({
  cues,
  theme,
  bottomOffset = 84,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeCue = cues.find((c) => frame >= c.startFrame && frame < c.endFrame);
  if (!activeCue) return null;

  const localFrame = frame - activeCue.startFrame;
  const pop = spring({
    frame: localFrame,
    fps,
    config: { damping: 16, stiffness: 240, mass: 0.6 },
  });

  const segments = splitWithHighlights(activeCue.text, activeCue.highlights);

  return (
    <div
      style={{
        position: 'absolute',
        bottom: bottomOffset,
        left: 110,
        right: 110,
        // 固定保留兩行字幕槽位高度（50px * 1.3 * 2 = 130px）並靠上對齊，
        // 讓單行字幕固定停在兩行字幕的「第一行高度」，切換單／雙行時不上下跳動
        minHeight: 130,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        style={{
          fontFamily: theme.fontSans,
          fontSize: 50,
          fontWeight: 900,
          letterSpacing: 1.5,
          lineHeight: 1.3,
          textAlign: 'center',
          transform: `scale(${interpolate(pop, [0, 1], [0.93, 1])}) translateY(${interpolate(
            pop,
            [0, 1],
            [8, 0]
          )}px) skewX(-6deg)`,
          WebkitTextStroke: theme.isLight
            ? '11px rgba(255, 255, 255, 0.98)'
            : '11px rgba(8, 6, 4, 0.96)',
          paintOrder: 'stroke fill',
          filter: theme.isLight
            ? 'drop-shadow(0 4px 14px rgba(15, 42, 74, 0.22))'
            : 'drop-shadow(0 8px 18px rgba(0, 0, 0, 0.85))',
        }}
      >
        {segments.map((seg, idx) => (
          <span
            key={idx}
            style={{
              color: seg.highlighted
                ? theme.accentBright
                : theme.isLight
                  ? theme.textPrimary
                  : '#FFFFFF',
              textShadow:
                seg.highlighted && !theme.isLight ? `0 0 24px ${theme.accentSoft}` : 'none',
            }}
          >
            {seg.part}
          </span>
        ))}
      </div>
    </div>
  );
};
