import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Zap, Settings } from 'lucide-react';
import { ThemePattern, ThemeTokens } from '../theme/tokens';

export interface ChapterInfo {
  badgeText: string; // 例如 "1"、"2"、"3" 或 "GEAR"
  title: string;     // 例如 "權限與沙盒"
  startFrame: number;
  bgPattern?: ThemePattern;
}

interface StageCanvasProps {
  theme: ThemeTokens;
  channelName: string;
  showBranding: boolean;
  chapter?: ChapterInfo;
  /** 目前章節索引（0 起算），用於預設主題的光暈位移與紋理輪替 */
  chapterIndex?: number;
  /** 劇本層明確指定的背景紋理（優先度高於預設輪替，低於章節 bgPattern） */
  bgPattern?: ThemePattern;
  children: React.ReactNode;
}

// 預設科技舞台的章節背景紋理輪替表
const CHAPTER_ROTATE_PATTERNS: ThemePattern[] = ['grid', 'dots', 'diagonal'];

// 決定論式粒子參數（避免多執行緒渲染閃爍）
const PARTICLES = Array.from({ length: 24 }, (_, i) => {
  const seed = (i + 1) * 137.508;
  return {
    baseX: (seed * 7.3) % 1920,
    baseY: (seed * 11.7) % 1080,
    size: 3 + (i % 5) * 2.2,
    speedX: ((i % 3) - 1) * 0.28,
    speedY: -0.35 - (i % 4) * 0.18,
    phase: i * 0.75,
    blur: i % 3 === 0 ? 4 : 1,
  };
});

export const StageCanvas: React.FC<StageCanvasProps> = ({
  theme,
  channelName,
  showBranding,
  chapter,
  chapterIndex = -1,
  bgPattern,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isInnolux = theme.layoutVariant === 'innolux';

  const chapterProgress = chapter
    ? spring({
        frame: Math.max(0, frame - chapter.startFrame),
        fps,
        config: { damping: 15, stiffness: 140 },
      })
    : 0;

  // 章節平滑過渡進度（0 -> 1）與緩慢呼吸偏移，讓舞台隨章節自然換氣
  const glowShiftProgress = chapter
    ? spring({
        frame: Math.max(0, frame - chapter.startFrame),
        fps,
        config: { damping: 24, stiffness: 60 },
      })
    : 1;
  const safeChapterIdx = Math.max(0, chapterIndex);
  const isEvenChapter = safeChapterIdx % 2 === 0;
  const breatheX = Math.sin(frame * 0.014) * 3.2;
  const breatheY = Math.cos(frame * 0.011) * 2.4;

  // 偶數章光暈偏向左上／右下；奇數章偏向右上／左下，並在換章時平滑過渡
  const primaryX =
    interpolate(glowShiftProgress, [0, 1], isEvenChapter ? [68, 26] : [26, 70]) + breatheX;
  const primaryY =
    interpolate(glowShiftProgress, [0, 1], isEvenChapter ? [36, 28] : [28, 34]) + breatheY;
  const secondaryX =
    interpolate(glowShiftProgress, [0, 1], isEvenChapter ? [24, 76] : [76, 24]) - breatheX * 0.8;
  const secondaryY =
    interpolate(glowShiftProgress, [0, 1], isEvenChapter ? [72, 74] : [74, 72]) - breatheY * 0.8;
  const primaryRadius = 54 + 4 * Math.sin(frame * 0.018);

  // 決定實際背景紋理：章節指定 > 劇本指定 > 預設主題依章節輪替 > 主題原預設
  const explicitPattern = chapter?.bgPattern ?? bgPattern;
  const activePattern: ThemePattern = explicitPattern
    ? explicitPattern
    : isInnolux
      ? theme.pattern
      : chapterIndex >= 0 && theme.pattern !== 'scanline' && theme.pattern !== 'plain'
        ? CHAPTER_ROTATE_PATTERNS[safeChapterIdx % CHAPTER_ROTATE_PATTERNS.length]
        : theme.pattern;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bgBase,
        fontFamily: theme.fontSans,
        color: theme.textPrimary,
        overflow: 'hidden',
      }}
    >
      {/* 背景底層：依預設科技舞台風或群創純淨簡報版型切換 */}
      {isInnolux ? (
        <AbsoluteFill
          style={{
            pointerEvents: 'none',
            background: theme.isLight
              ? '#FFFFFF'
              : 'linear-gradient(180deg, #03070E 0%, #050D1A 100%)',
          }}
        />
      ) : (
        /* 預設科技風環境光暈（隨章節平滑位移＋微幅呼吸） */
        <AbsoluteFill
          style={{
            background: `
              radial-gradient(circle at ${primaryX.toFixed(1)}% ${primaryY.toFixed(1)}%, ${theme.bgGlow} 0%, transparent ${primaryRadius.toFixed(1)}%),
              radial-gradient(circle at ${secondaryX.toFixed(1)}% ${secondaryY.toFixed(1)}%, ${theme.bgGlow} 0%, transparent 52%),
              linear-gradient(180deg, ${theme.bgBase} 0%, ${theme.isLight ? theme.bgBase : '#120D09'} 52%, ${theme.bgBase} 100%)
            `,
          }}
        />
      )}

      {/* 背景圖樣：依章節輪替或劇本指定切換（網格／微點陣／極細斜線／掃描線／純色） */}
      {activePattern === 'grid' && (
        <AbsoluteFill
          style={{
            backgroundImage: `
              linear-gradient(to right, ${theme.gridLine} 1px, transparent 1px),
              linear-gradient(to bottom, ${theme.gridLine} 1px, transparent 1px)
            `,
            backgroundSize: '64px 64px',
            maskImage:
              'radial-gradient(ellipse 88% 82% at 50% 48%, rgba(0,0,0,1) 35%, rgba(0,0,0,0.22) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 88% 82% at 50% 48%, rgba(0,0,0,1) 35%, rgba(0,0,0,0.22) 100%)',
          }}
        />
      )}

      {activePattern === 'dots' && (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(circle, ${theme.gridLine} 1.8px, transparent 2.4px)`,
            backgroundSize: '44px 44px',
            maskImage:
              'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,1) 40%, rgba(0,0,0,0.15) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,1) 40%, rgba(0,0,0,0.15) 100%)',
          }}
        />
      )}

      {activePattern === 'diagonal' && (
        <AbsoluteFill
          style={{
            backgroundImage: `repeating-linear-gradient(135deg, ${theme.gridLine} 0px, ${theme.gridLine} 1px, transparent 1px, transparent 28px)`,
            maskImage:
              'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,0.92) 32%, rgba(0,0,0,0.14) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,0.92) 32%, rgba(0,0,0,0.14) 100%)',
          }}
        />
      )}

      {activePattern === 'scanline' && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <AbsoluteFill
            style={{
              backgroundImage: `repeating-linear-gradient(to bottom, ${theme.gridLine} 0px, ${theme.gridLine} 2px, transparent 2px, transparent 7px)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: ((frame * 5) % 1200) - 120,
              height: 120,
              background: `linear-gradient(to bottom, transparent, ${theme.accentSoft}, transparent)`,
            }}
          />
        </AbsoluteFill>
      )}

      {/* 緩慢漂浮的環境光塵粒子（淺色簡報模式保持版面純淨不顯示亮點粒子） */}
      {!theme.isLight && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          {PARTICLES.map((p, idx) => {
            const x = (p.baseX + frame * p.speedX + 1920) % 1920;
            const y = (p.baseY + frame * p.speedY + 1080 * 4) % 1080;
            const pulse = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(frame * 0.035 + p.phase));
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: x,
                  top: y,
                  width: p.size,
                  height: p.size,
                  borderRadius: '50%',
                  backgroundColor: theme.particleColor,
                  opacity: isInnolux ? pulse * 0.55 : pulse,
                  filter: `blur(${p.blur}px)`,
                  boxShadow: `0 0 ${p.size * 2.5}px ${theme.accent}`,
                }}
              />
            );
          })}
        </AbsoluteFill>
      )}

      {/* 頂部章節標題區：群創簡報左上角標題＋三色比例分隔線 vs 預設左上角徽章 */}
      {chapter &&
        (isInnolux ? (
          <div
            style={{
              position: 'absolute',
              top: 38,
              left: 64,
              maxWidth: 1380,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 10,
              opacity: chapterProgress,
              transform: `translateY(${interpolate(chapterProgress, [0, 1], [-14, 0])}px)`,
              zIndex: 20,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                gap: 14,
                maxWidth: '100%',
              }}
            >
              <div
                style={{
                  minWidth: 40,
                  height: 40,
                  padding: '0 12px',
                  borderRadius: 8,
                  backgroundColor: '#1965A2',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 22,
                  fontWeight: 900,
                  flexShrink: 0,
                  boxShadow: theme.isLight
                    ? '0 4px 12px rgba(25, 101, 162, 0.24)'
                    : '0 4px 16px rgba(25, 101, 162, 0.45)',
                }}
              >
                {chapter.badgeText === 'GEAR' ? (
                  <Settings size={22} strokeWidth={2.5} color="#FFFFFF" />
                ) : (
                  chapter.badgeText
                )}
              </div>
              <span
                style={{
                  fontSize: 38,
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  color: theme.isLight ? '#1965A2' : '#FFFFFF',
                  textShadow: theme.isLight ? 'none' : '0 3px 14px rgba(0, 0, 0, 0.65)',
                  whiteSpace: 'nowrap',
                }}
              >
                {chapter.title}
              </span>
            </div>

            {/* 左上角橫向標題底線＋群創標準藍・綠・紅三原色比例點綴 */}
            <div
              style={{
                minWidth: 460,
                width: '100%',
                height: 2.5,
                display: 'flex',
                alignItems: 'center',
                backgroundColor: theme.isLight
                  ? 'rgba(194, 194, 194, 0.65)'
                  : 'rgba(25, 101, 162, 0.36)',
                borderRadius: 999,
                overflow: 'hidden',
              }}
            >
              <div style={{ flex: 74, height: '100%', backgroundColor: '#1965A2' }} />
              <div style={{ flex: 15, height: '100%', backgroundColor: '#469C23' }} />
              <div style={{ flex: 11, height: '100%', backgroundColor: '#F50002' }} />
            </div>
          </div>
        ) : (
          <div
            style={{
              position: 'absolute',
              top: 52,
              left: 68,
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              opacity: chapterProgress,
              transform: `translateY(${interpolate(chapterProgress, [0, 1], [-18, 0])}px) scale(${interpolate(
                chapterProgress,
                [0, 1],
                [0.9, 1]
              )})`,
              zIndex: 20,
            }}
          >
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                background: `linear-gradient(135deg, ${theme.accentBright}, ${theme.accent})`,
                color: theme.textOnAccent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 34,
                fontWeight: 900,
                boxShadow: `0 0 28px ${theme.accentSoft}, 0 6px 16px rgba(0,0,0,0.5)`,
              }}
            >
              {chapter.badgeText === 'GEAR' ? (
                <Settings size={34} strokeWidth={2.6} color={theme.textOnAccent} />
              ) : (
                chapter.badgeText
              )}
            </div>
            <span
              style={{
                fontSize: 38,
                fontWeight: 800,
                letterSpacing: 1.5,
                color: theme.textPrimary,
                textShadow: '0 4px 16px rgba(0,0,0,0.65)',
              }}
            >
              {chapter.title}
            </span>
          </div>
        ))}

      {/* 右上角品牌角標：群創版型顯示官方標準 INNOLUX 標誌（遵循安全距離規範） */}
      {showBranding &&
        (isInnolux ? (
          <div
            style={{
              position: 'absolute',
              top: 38,
              right: 64,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-end',
              gap: 7,
              zIndex: 20,
              pointerEvents: 'none',
            }}
          >
            <Img
              src={staticFile('brand/innolux-logo.svg')}
              style={{
                height: 36,
                width: 'auto',
                display: 'block',
              }}
            />
            {channelName.trim() && (
              <span
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  letterSpacing: 0.8,
                  color: theme.isLight ? '#525051' : 'rgba(220, 230, 240, 0.78)',
                }}
              >
                {channelName}
              </span>
            )}
          </div>
        ) : (
          <div
            style={{
              position: 'absolute',
              top: 48,
              right: 64,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 24px',
              borderRadius: 999,
              background: `linear-gradient(90deg, ${theme.accent} 0%, ${theme.accentBright} 100%)`,
              color: theme.textOnAccent,
              fontSize: 24,
              fontWeight: 900,
              letterSpacing: 1,
              boxShadow: `0 4px 22px ${theme.accentSoft}`,
              zIndex: 20,
            }}
          >
            <Zap size={22} strokeWidth={2.8} fill={theme.textOnAccent} />
            <span>{channelName}</span>
          </div>
        ))}

      {/* 主場景內容區 */}
      <AbsoluteFill style={{ zIndex: 10 }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
