import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Zap, Settings } from 'lucide-react';
import { ThemeTokens } from '../theme/tokens';

export interface ChapterInfo {
  badgeText: string; // 例如 "1"、"2"、"3" 或 "GEAR"
  title: string;     // 例如 "權限與沙盒"
  startFrame: number;
}

interface StageCanvasProps {
  theme: ThemeTokens;
  channelName: string;
  showBranding: boolean;
  chapter?: ChapterInfo;
  children: React.ReactNode;
}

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
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chapterProgress = chapter
    ? spring({
        frame: Math.max(0, frame - chapter.startFrame),
        fps,
        config: { damping: 15, stiffness: 140 },
      })
    : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bgBase,
        fontFamily: theme.fontSans,
        color: theme.textPrimary,
        overflow: 'hidden',
      }}
    >
      {/* 暖調中心與右上角環境光暈 */}
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(circle at 68% 36%, ${theme.bgGlow} 0%, transparent 58%),
            radial-gradient(circle at 24% 72%, ${theme.bgGlow} 0%, transparent 52%),
            linear-gradient(180deg, ${theme.bgBase} 0%, #120D09 52%, ${theme.bgBase} 100%)
          `,
        }}
      />

      {/* 科技方形網格層 */}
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

      {/* 緩慢漂浮的環境光塵粒子 */}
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
                opacity: pulse,
                filter: `blur(${p.blur}px)`,
                boxShadow: `0 0 ${p.size * 2.5}px ${theme.accent}`,
              }}
            />
          );
        })}
      </AbsoluteFill>

      {/* 左上角章節徽章（如：1 權限與沙盒） */}
      {chapter && (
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
              color: '#110B05',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 34,
              fontWeight: 900,
              boxShadow: `0 0 28px ${theme.accentSoft}, 0 6px 16px rgba(0,0,0,0.5)`,
            }}
          >
            {chapter.badgeText === 'GEAR' ? (
              <Settings size={34} strokeWidth={2.6} color="#110B05" />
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
      )}

      {/* 右上角頻道膠囊浮水印（可透過 Props 一鍵關閉） */}
      {showBranding && (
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
            color: '#160D04',
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: 1,
            boxShadow: `0 4px 22px ${theme.accentSoft}`,
            zIndex: 20,
          }}
        >
          <Zap size={22} strokeWidth={2.8} fill="#160D04" />
          <span>{channelName}</span>
        </div>
      )}

      {/* 主場景內容區 */}
      <AbsoluteFill style={{ zIndex: 10 }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
