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

// 群創簡報底部放射光電光束角度（對應企業識別手冊 p.20–23 內頁底圖意象）
const BEAM_ANGLES = [-74, -60, -47, -35, -24, -14, -5, 5, 14, 24, 35, 47, 60, 74];

export const StageCanvas: React.FC<StageCanvasProps> = ({
  theme,
  channelName,
  showBranding,
  chapter,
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

  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.bgBase,
        fontFamily: theme.fontSans,
        color: theme.textPrimary,
        overflow: 'hidden',
      }}
    >
      {/* 背景底層：依預設科技舞台風或群創 16:9 簡報內頁版型切換 */}
      {isInnolux ? (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          {/* 頂部純淨簡報背景（白底一般版／深邃黑底版） */}
          <AbsoluteFill
            style={{
              background: theme.isLight
                ? 'linear-gradient(180deg, #FFFFFF 0%, #FFFFFF 74%, #EEF7FF 90%, #CBE6FF 100%)'
                : 'linear-gradient(180deg, #02050A 0%, #040913 70%, #071C38 90%, #0E3766 100%)',
            }}
          />

          {/* 底部光電藍放射光束與透視幾何光暈（還原手冊 p.20–23 簡報內頁底部視覺） */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 240,
              overflow: 'hidden',
            }}
          >
            {/* 柔和基底藍光漸層 */}
            <AbsoluteFill
              style={{
                background: theme.isLight
                  ? `
                    radial-gradient(ellipse 46% 85% at 50% 108%, rgba(255, 255, 255, 0.95) 0%, rgba(125, 208, 255, 0.58) 34%, rgba(25, 101, 162, 0.34) 68%, transparent 92%),
                    linear-gradient(to top, rgba(25, 101, 162, 0.52) 0%, rgba(56, 148, 218, 0.2) 42%, rgba(255, 255, 255, 0) 100%)
                  `
                  : `
                    radial-gradient(ellipse 52% 88% at 50% 110%, rgba(71, 168, 245, 0.42) 0%, rgba(25, 101, 162, 0.32) 42%, transparent 82%),
                    linear-gradient(to top, rgba(25, 101, 162, 0.46) 0%, rgba(12, 48, 92, 0.22) 48%, transparent 100%)
                  `,
              }}
            />

            {/* 中心向外展開的透視放射光束 SVG */}
            <svg
              width="1920"
              height="240"
              viewBox="0 0 1920 240"
              style={{ position: 'absolute', inset: 0 }}
            >
              <defs>
                <linearGradient id="inx-beam-grad" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop
                    offset="0%"
                    stopColor={theme.isLight ? '#FFFFFF' : '#58B4FF'}
                    stopOpacity={theme.isLight ? 0.65 : 0.26}
                  />
                  <stop
                    offset="55%"
                    stopColor={theme.isLight ? '#3898EC' : '#1965A2'}
                    stopOpacity={theme.isLight ? 0.18 : 0.12}
                  />
                  <stop offset="100%" stopColor="#1965A2" stopOpacity={0} />
                </linearGradient>
              </defs>
              {BEAM_ANGLES.map((deg, idx) => {
                const rad1 = ((deg - 2.4) * Math.PI) / 180;
                const rad2 = ((deg + 2.4) * Math.PI) / 180;
                const originX = 960;
                const originY = 262;
                const len = 980;
                const x1 = originX + Math.sin(rad1) * len;
                const y1 = originY - Math.cos(rad1) * 255;
                const x2 = originX + Math.sin(rad2) * len;
                const y2 = originY - Math.cos(rad2) * 255;
                return (
                  <polygon
                    key={idx}
                    points={`${originX},${originY} ${x1.toFixed(1)},${y1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
                    fill="url(#inx-beam-grad)"
                  />
                );
              })}
            </svg>
          </div>
        </AbsoluteFill>
      ) : (
        /* 預設科技風環境光暈 */
        <AbsoluteFill
          style={{
            background: `
              radial-gradient(circle at 68% 36%, ${theme.bgGlow} 0%, transparent 58%),
              radial-gradient(circle at 24% 72%, ${theme.bgGlow} 0%, transparent 52%),
              linear-gradient(180deg, ${theme.bgBase} 0%, #120D09 52%, ${theme.bgBase} 100%)
            `,
          }}
        />
      )}

      {/* 背景圖樣：依主題類型切換（網格／點陣／掃描線／純色） */}
      {theme.pattern === 'grid' && (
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

      {theme.pattern === 'dots' && (
        <AbsoluteFill
          style={{
            backgroundImage: `radial-gradient(circle, ${theme.gridLine} 1.8px, transparent 2.4px)`,
            backgroundSize: '48px 48px',
            maskImage:
              'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,1) 40%, rgba(0,0,0,0.15) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 90% 85% at 50% 50%, rgba(0,0,0,1) 40%, rgba(0,0,0,0.15) 100%)',
          }}
        />
      )}

      {theme.pattern === 'scanline' && (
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

      {/* 頂部章節標題區：群創簡報置中標題＋三色比例分隔線 vs 預設左上角徽章 */}
      {chapter &&
        (isInnolux ? (
          <div
            style={{
              position: 'absolute',
              top: 34,
              left: 260,
              right: 260,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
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
                justifyContent: 'center',
                gap: 14,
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
                  fontSize: 40,
                  fontWeight: 800,
                  letterSpacing: 1.2,
                  color: theme.isLight ? '#1965A2' : '#FFFFFF',
                  textShadow: theme.isLight ? 'none' : '0 3px 14px rgba(0, 0, 0, 0.65)',
                }}
              >
                {chapter.title}
              </span>
            </div>

            {/* 簡報內頁橫向標題底線＋群創標準藍・綠・紅三原色比例點綴 */}
            <div
              style={{
                width: 1080,
                height: 2,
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
