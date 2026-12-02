import React, { useMemo } from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { Settings } from 'lucide-react';
import { ThemeTokens } from '../theme/tokens';
import { CompiledBeat } from '../types/episode';

export interface ChapterSegment {
  key: string;
  badgeText: string;
  title: string;
  startFrame: number;
  endFrame: number;
}

interface VideoProgressBarProps {
  beats: CompiledBeat[];
  totalFrames: number;
  theme: ThemeTokens;
}

/** 將影格數格式化為 MM:SS（若超過 1 小時則為 HH:MM:SS） */
function formatTimecode(frames: number, fps: number): string {
  const safeFps = fps > 0 ? fps : 30;
  const totalSeconds = Math.max(0, Math.floor(frames / safeFps));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

/**
 * 依 beat.chapter.badgeText 將連續同章節編號的 beats 合併為大區段：
 * - 片頭第一個章節出現前的零星影格併入第一段
 * - 片尾 chapter 為空的 beat 延續最後一章直到 totalFrames
 * - 若整支影片無任何章節定義，退化為單一連續區段
 */
export function buildChapterSegments(
  beats: CompiledBeat[],
  totalFrames: number
): ChapterSegment[] {
  const safeTotal = Math.max(1, totalFrames);
  const segments: ChapterSegment[] = [];

  for (const beat of beats) {
    if (!beat.chapter) continue;
    const { badgeText, title } = beat.chapter;
    const last = segments[segments.length - 1];

    if (!last) {
      segments.push({
        key: `seg-0-${badgeText}`,
        badgeText,
        title,
        startFrame: 0,
        endFrame: safeTotal,
      });
    } else if (last.badgeText !== badgeText) {
      const boundary = Math.max(last.startFrame + 1, Math.min(safeTotal, beat.startFrame));
      last.endFrame = boundary;
      segments.push({
        key: `seg-${segments.length}-${badgeText}`,
        badgeText,
        title,
        startFrame: boundary,
        endFrame: safeTotal,
      });
    }
  }

  if (segments.length === 0) {
    return [
      {
        key: 'seg-full',
        badgeText: '',
        title: '',
        startFrame: 0,
        endFrame: safeTotal,
      },
    ];
  }

  segments[segments.length - 1].endFrame = safeTotal;
  return segments;
}

export const VideoProgressBar: React.FC<VideoProgressBarProps> = ({
  beats,
  totalFrames,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const safeTotal = Math.max(1, totalFrames);
  const clampedFrame = Math.max(0, Math.min(safeTotal, frame));

  const segments = useMemo(
    () => buildChapterSegments(beats, safeTotal),
    [beats, safeTotal]
  );

  // 取得目前生效的小節標題（若同一個大章節內切換小標題，動態同步更新該章顯示名稱）
  let activeSubChapterTitle: string | undefined;
  for (const beat of beats) {
    if (clampedFrame >= beat.startFrame && beat.chapter) {
      activeSubChapterTitle = beat.chapter.title;
    }
  }

  // 片頭柔和淡入
  const barOpacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const currentTimeText = formatTimecode(clampedFrame, fps);
  const totalTimeText = formatTimecode(safeTotal, fps);
  const hasNamedChapters = segments.some((s) => Boolean(s.badgeText || s.title));
  const isLight = theme.isLight;

  return (
    <>
      {/* 底部柔和漸層襯底：深色模式壓暗凸顯亮字，淺色模式輕透白霧兼顧光電藍底與深字清晰度 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 108,
          background: isLight
            ? 'linear-gradient(to top, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.45) 58%, rgba(255, 255, 255, 0) 100%)'
            : 'linear-gradient(to top, rgba(0, 0, 0, 0.72) 0%, rgba(0, 0, 0, 0.28) 58%, transparent 100%)',
          opacity: barOpacity,
          pointerEvents: 'none',
          zIndex: 44,
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: 64,
          right: 64,
          bottom: 20,
          display: 'flex',
          alignItems: 'flex-end',
          gap: 20,
          opacity: barOpacity,
          pointerEvents: 'none',
          zIndex: 45,
        }}
      >
        {/* 左側：全部章節分段欄位（每欄包含章節標題＋對應比例進度軌道） */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'flex-end',
            gap: segments.length > 1 ? 12 : 0,
          }}
        >
          {segments.map((seg, idx) => {
            const isLast = idx === segments.length - 1;
            const segDuration = Math.max(1, seg.endFrame - seg.startFrame);
            const isActive = isLast
              ? clampedFrame >= seg.startFrame
              : clampedFrame >= seg.startFrame && clampedFrame < seg.endFrame;
            const isCompleted = !isActive && clampedFrame >= seg.endFrame;

            const fillRatio = isCompleted
              ? 1
              : isActive
                ? Math.min(1, Math.max(0, (clampedFrame - seg.startFrame) / segDuration))
                : 0;

            const displayTitle =
              isActive && activeSubChapterTitle ? activeSubChapterTitle : seg.title;

            return (
              <div
                key={seg.key}
                style={{
                  flexGrow: segDuration,
                  flexBasis: 0,
                  minWidth: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                {/* 章節編號與標題：全部章節皆顯示，目前章節以主題色與高對比字重強調 */}
                {hasNamedChapters && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      minWidth: 0,
                      minHeight: 28,
                      paddingRight: 4,
                    }}
                  >
                    {seg.badgeText && (
                      <span
                        style={{
                          width: isActive ? 26 : 22,
                          height: isActive ? 26 : 22,
                          borderRadius: '50%',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          background: isActive
                            ? `linear-gradient(135deg, ${theme.accentBright}, ${theme.accent})`
                            : isCompleted
                              ? theme.accentSoft
                              : isLight
                                ? 'rgba(82, 80, 81, 0.12)'
                                : 'rgba(255, 255, 255, 0.1)',
                          border: isActive
                            ? 'none'
                            : isCompleted
                              ? `1px solid ${theme.accentBorder}`
                              : isLight
                                ? '1px solid rgba(82, 80, 81, 0.24)'
                                : '1px solid rgba(255, 255, 255, 0.16)',
                          color: isActive
                            ? theme.textOnAccent
                            : isCompleted
                              ? theme.accentBright
                              : isLight
                                ? '#525051'
                                : 'rgba(255, 255, 255, 0.45)',
                          fontSize: isActive ? 15 : 13,
                          fontWeight: 900,
                          boxShadow: isActive ? `0 2px 12px ${theme.accentSoft}` : 'none',
                        }}
                      >
                        {seg.badgeText === 'GEAR' ? (
                          <Settings
                            size={isActive ? 15 : 13}
                            strokeWidth={2.6}
                            color={isActive ? theme.textOnAccent : theme.accentBright}
                          />
                        ) : (
                          seg.badgeText
                        )}
                      </span>
                    )}

                    <span
                      style={{
                        fontSize: isActive ? 22 : 18.5,
                        fontWeight: isActive ? 900 : isCompleted ? 700 : 600,
                        letterSpacing: 0.5,
                        color: isActive
                          ? theme.accentBright
                          : isCompleted
                            ? isLight
                              ? '#3E4C59'
                              : 'rgba(255, 255, 255, 0.62)'
                            : isLight
                              ? 'rgba(82, 80, 81, 0.68)'
                              : 'rgba(255, 255, 255, 0.38)',
                        textShadow: isLight
                          ? '0 1px 4px rgba(255, 255, 255, 0.9)'
                          : isActive
                            ? `0 0 18px ${theme.accentSoft}, 0 2px 8px rgba(0, 0, 0, 0.9)`
                            : '0 2px 6px rgba(0, 0, 0, 0.8)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {displayTitle}
                    </span>
                  </div>
                )}

                {/* 對應章節的分段進度軌道 */}
                <div
                  style={{
                    height: 10,
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: isActive ? 9 : 6,
                      borderRadius: 999,
                      backgroundColor: isLight
                        ? isActive
                          ? 'rgba(25, 101, 162, 0.22)'
                          : 'rgba(82, 80, 81, 0.2)'
                        : isActive
                          ? 'rgba(255, 255, 255, 0.24)'
                          : 'rgba(255, 255, 255, 0.14)',
                      boxShadow: isLight ? 'none' : '0 2px 8px rgba(0, 0, 0, 0.5)',
                      overflow: 'hidden',
                      position: 'relative',
                    }}
                  >
                    {fillRatio > 0 && (
                      <div
                        style={{
                          width: `${fillRatio * 100}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: isActive
                            ? isLight
                              ? 'linear-gradient(90deg, #1965A2 0%, #2B86D6 100%)'
                              : `linear-gradient(90deg, ${theme.accent} 0%, ${theme.accentBright} 100%)`
                            : theme.accent,
                          opacity: isCompleted ? 0.75 : 1,
                          boxShadow:
                            isActive && !isLight ? `0 0 14px ${theme.accent}` : 'none',
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 右側精簡時間碼（獨立固定寬度，避免與最後一章文字擠壓重疊） */}
        <div
          style={{
            flexShrink: 0,
            fontFamily: theme.fontMono,
            fontVariantNumeric: 'tabular-nums',
            fontSize: 18,
            fontWeight: 700,
            letterSpacing: 0.5,
            lineHeight: 1,
            paddingBottom: 2,
            textShadow: isLight
              ? '0 1px 4px rgba(255, 255, 255, 0.9)'
              : '0 2px 8px rgba(0, 0, 0, 0.85)',
          }}
        >
          <span style={{ color: theme.accentBright }}>{currentTimeText}</span>
          <span style={{ color: isLight ? '#525051' : theme.textMuted }}>
            {' '}
            / {totalTimeText}
          </span>
        </div>
      </div>
    </>
  );
};
