import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 共用文字分段與決定論輔助函式
// ============================================================================

/** 將字串依標記關鍵字切分為一般片段與高亮片段 */
function tokenizeWithHighlights(
  text: string,
  highlights: string[] = []
): Array<{ text: string; isHighlight: boolean }> {
  const cleanHighlights = highlights.map((h) => h.trim()).filter(Boolean);
  if (cleanHighlights.length === 0) {
    return [{ text, isHighlight: false }];
  }
  const escaped = cleanHighlights
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(regex).filter((p) => p.length > 0);
  const set = new Set(cleanHighlights);
  return parts.map((p) => ({ text: p, isHighlight: set.has(p) }));
}

/** 決定論偽隨機值（-1 ~ 1），避免 Remotion 渲染時每格不一致 */
function deterministicJitter(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** 依字元或空白將文字拆成動畫單元，兼顧中文與英文 */
function splitAnimUnits(text: string): string[] {
  // 若包含空白且主要是英文單字，可保留詞彙或逐字；此處統一逐字拆解並保留空白
  return Array.from(text);
}

// ============================================================================
// 84. kinetic-text — 萬用動態文字
// ============================================================================
export type KineticTextEffectType =
  | 'bounce'
  | 'reveal'
  | 'glitch'
  | 'typewriter'
  | 'pulse'
  | 'wave';

export const KineticTextScene: React.FC<{
  text: string;
  effect?: KineticTextEffectType;
  kicker?: string;
  subline?: string;
  highlightWords?: string[];
  align?: 'center' | 'left';
  theme: ThemeTokens;
}> = ({
  text = '',
  effect = 'bounce',
  kicker,
  subline,
  highlightWords = [],
  align = 'center',
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const safeDur = Math.max(30, durationInFrames || 120);
  const kickerIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const subIn = spring({
    frame: Math.max(0, frame - Math.round(safeDur * 0.28)),
    fps,
    config: { damping: 18, stiffness: 130 },
  });

  const lines = text.split('\n');
  const totalChars = Math.max(1, text.replace(/\n/g, '').length);
  const fontSize = totalChars <= 8 ? 108 : totalChars <= 18 ? 82 : totalChars <= 34 ? 64 : 50;

  // 打字機模式進度（依該幕長度自適應）
  const typeEndFrame = Math.min(safeDur * 0.55, Math.max(18, totalChars * 2.2));
  const typedCount = Math.floor(
    interpolate(frame, [4, Math.max(10, typeEndFrame)], [0, totalChars + 0.5], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );
  const cursorVisible = Math.floor(frame / 10) % 2 === 0;

  // 故障模式決定論震盪
  const glitchIntensity =
    effect === 'glitch'
      ? interpolate(frame, [0, 10, Math.min(40, safeDur * 0.35)], [1, 0.85, 0.12], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;
  const burstPulse =
    effect === 'glitch' && frame % 38 < 4 ? 0.85 : glitchIntensity;
  const rgbShift = burstPulse * 9 * deterministicJitter(frame + 1);
  const skewX = burstPulse * 6 * deterministicJitter(frame + 7);

  // 呼吸脈動模式
  const pulseScale =
    effect === 'pulse'
      ? 1 + Math.sin((frame / fps) * Math.PI * 1.6) * 0.032
      : 1;

  let globalCharCursor = 0;

  const renderLine = (line: string, lineIdx: number) => {
    const tokens = tokenizeWithHighlights(line, highlightWords);

    if (effect === 'typewriter') {
      const lineStart = globalCharCursor;
      globalCharCursor += line.length;
      const visibleInLine = Math.max(0, Math.min(line.length, typedCount - lineStart));
      let consumed = 0;
      return (
        <div key={lineIdx} style={{ lineHeight: 1.25 }}>
          {tokens.map((tok, tIdx) => {
            const take = Math.max(0, Math.min(tok.text.length, visibleInLine - consumed));
            consumed += tok.text.length;
            if (take <= 0) return null;
            return (
              <span
                key={tIdx}
                style={{
                  color: tok.isHighlight ? theme.accent : theme.textPrimary,
                  textShadow: tok.isHighlight ? `0 0 28px ${theme.accentSoft}` : undefined,
                }}
              >
                {tok.text.slice(0, take)}
              </span>
            );
          })}
          {lineIdx === lines.length - 1 && cursorVisible && (
            <span
              style={{
                display: 'inline-block',
                width: 6,
                height: fontSize * 0.88,
                backgroundColor: theme.accent,
                marginLeft: 8,
                verticalAlign: 'middle',
                borderRadius: 3,
              }}
            />
          )}
        </div>
      );
    }

    if (effect === 'glitch') {
      return (
        <div
          key={lineIdx}
          style={{
            position: 'relative',
            display: 'inline-block',
            lineHeight: 1.22,
            transform: `skewX(${skewX}deg)`,
          }}
        >
          {/* 青色殘影層 */}
          <span
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              color: '#22d3ee',
              opacity: burstPulse * 0.75,
              transform: `translate(${-rgbShift}px, ${burstPulse * 2}px)`,
              pointerEvents: 'none',
            }}
          >
            {line}
          </span>
          {/* 紅色/強調殘影層 */}
          <span
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              color: theme.danger,
              opacity: burstPulse * 0.75,
              transform: `translate(${rgbShift}px, ${-burstPulse * 2}px)`,
              pointerEvents: 'none',
            }}
          >
            {line}
          </span>
          <span style={{ position: 'relative' }}>
            {tokens.map((tok, tIdx) => (
              <span
                key={tIdx}
                style={{
                  color: tok.isHighlight ? theme.accent : theme.textPrimary,
                }}
              >
                {tok.text}
              </span>
            ))}
          </span>
        </div>
      );
    }

    // bounce / reveal / pulse / wave：逐字單位動畫
    const staggerStep = Math.max(1, Math.min(2.5, (safeDur * 0.38) / totalChars));
    return (
      <div
        key={lineIdx}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: align === 'left' ? 'flex-start' : 'center',
          lineHeight: 1.25,
        }}
      >
        {tokens.map((tok, tIdx) => {
          const units = splitAnimUnits(tok.text);
          return units.map((ch, cIdx) => {
            const idx = globalCharCursor++;
            const delay = Math.round(idx * staggerStep);
            const localFrame = Math.max(0, frame - delay);
            const sp = spring({
              frame: localFrame,
              fps,
              config:
                effect === 'bounce'
                  ? { damping: 10, stiffness: 180, mass: 0.85 }
                  : { damping: 18, stiffness: 150 },
            });

            let transform = 'none';
            let opacity = sp;

            if (effect === 'bounce') {
              const y = interpolate(sp, [0, 1], [42, 0]);
              const sc = interpolate(sp, [0, 1], [0.65, 1]);
              transform = `translateY(${y}px) scale(${sc})`;
            } else if (effect === 'reveal') {
              const y = interpolate(sp, [0, 1], [54, 0]);
              transform = `translateY(${y}px)`;
            } else if (effect === 'wave') {
              const waveY = Math.sin((frame / fps) * Math.PI * 2.4 - idx * 0.45) * 9;
              const enterY = interpolate(sp, [0, 1], [28, 0]);
              transform = `translateY(${enterY + waveY}px)`;
            } else if (effect === 'pulse') {
              opacity = sp;
            }

            return (
              <span
                key={`${tIdx}-${cIdx}`}
                style={{
                  display: 'inline-block',
                  whiteSpace: ch === ' ' ? 'pre' : 'normal',
                  color: tok.isHighlight ? theme.accent : theme.textPrimary,
                  textShadow: tok.isHighlight ? `0 0 26px ${theme.accentSoft}` : undefined,
                  opacity,
                  transform,
                }}
              >
                {ch}
              </span>
            );
          });
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'left' ? 'flex-start' : 'center',
        justifyContent: 'center',
        padding: '112px 120px 148px',
        gap: 28,
        textAlign: align,
      }}
    >
      {kicker && (
        <div
          style={{
            padding: '8px 20px',
            borderRadius: 999,
            backgroundColor: theme.accentSoft,
            border: `1px solid ${theme.accentBorder}`,
            color: theme.accent,
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: 2,
            opacity: kickerIn,
            transform: `translateY(${interpolate(kickerIn, [0, 1], [-14, 0])}px)`,
          }}
        >
          {kicker}
        </div>
      )}

      <div
        style={{
          fontSize,
          fontWeight: 900,
          letterSpacing: totalChars <= 10 ? 4 : 1.5,
          transform: `scale(${pulseScale})`,
          overflow: effect === 'reveal' ? 'hidden' : 'visible',
          maxWidth: '100%',
        }}
      >
        {lines.map((l, i) => renderLine(l, i))}
      </div>

      {subline && (
        <div
          style={{
            fontSize: 30,
            fontWeight: 600,
            color: theme.textSecondary,
            maxWidth: 1120,
            lineHeight: 1.5,
            opacity: subIn,
            transform: `translateY(${interpolate(subIn, [0, 1], [16, 0])}px)`,
          }}
        >
          {subline}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 85. big-word-impact — 巨型單字衝擊
// ============================================================================
export const BigWordImpactScene: React.FC<{
  word: string;
  kicker?: string;
  subline?: string;
  watermark?: string;
  badge?: string;
  theme: ThemeTokens;
}> = ({ word = '', kicker, subline, watermark, badge, theme }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const safeDur = Math.max(30, durationInFrames || 120);
  const popIn = spring({
    frame,
    fps,
    config: { damping: 11, stiffness: 165, mass: 0.9 },
  });
  const subIn = spring({
    frame: Math.max(0, frame - Math.round(safeDur * 0.22)),
    fps,
    config: { damping: 18, stiffness: 140 },
  });

  const breathScale = 1 + Math.sin((frame / fps) * Math.PI * 1.1) * 0.018;
  const wordLen = Math.max(1, word.length);
  const wordFontSize = wordLen <= 3 ? 196 : wordLen <= 6 ? 148 : wordLen <= 10 ? 112 : 84;
  const bgWatermark = watermark || word;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '100px 96px 140px',
        overflow: 'hidden',
        gap: 26,
      }}
    >
      {/* 背景巨型浮水印 */}
      <div
        style={{
          position: 'absolute',
          fontSize: 320,
          fontWeight: 900,
          letterSpacing: 16,
          color: theme.textPrimary,
          opacity: interpolate(popIn, [0, 1], [0, 0.045]),
          transform: `scale(${interpolate(popIn, [0, 1], [1.15, 1])})`,
          whiteSpace: 'nowrap',
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {bgWatermark}
      </div>

      {/* 中央光暈圓環 */}
      <div
        style={{
          position: 'absolute',
          width: 640,
          height: 640,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${theme.accentSoft} 0%, transparent 70%)`,
          opacity: interpolate(popIn, [0, 1], [0, 0.55]),
          pointerEvents: 'none',
        }}
      />

      {kicker && (
        <div
          style={{
            position: 'relative',
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: 3,
            color: theme.accent,
            textTransform: 'uppercase',
            opacity: popIn,
            transform: `translateY(${interpolate(popIn, [0, 1], [-18, 0])}px)`,
          }}
        >
          {kicker}
        </div>
      )}

      <div
        style={{
          position: 'relative',
          fontSize: wordFontSize,
          fontWeight: 900,
          lineHeight: 1.08,
          letterSpacing: wordLen <= 5 ? 8 : 3,
          color: theme.textPrimary,
          textAlign: 'center',
          textShadow: `0 12px 48px ${theme.accentSoft}`,
          opacity: popIn,
          transform: `scale(${interpolate(popIn, [0, 1], [0.72, 1]) * breathScale})`,
        }}
      >
        {word}
      </div>

      {/* 底部掃描發光底線 */}
      <div
        style={{
          position: 'relative',
          width: interpolate(popIn, [0, 1], [0, 260]),
          height: 6,
          borderRadius: 999,
          backgroundColor: theme.accent,
          boxShadow: `0 0 18px ${theme.accent}`,
        }}
      />

      {subline && (
        <div
          style={{
            position: 'relative',
            fontSize: 32,
            fontWeight: 600,
            color: theme.textSecondary,
            textAlign: 'center',
            maxWidth: 1060,
            lineHeight: 1.5,
            opacity: subIn,
            transform: `translateY(${interpolate(subIn, [0, 1], [16, 0])}px)`,
          }}
        >
          {subline}
        </div>
      )}

      {badge && (
        <div
          style={{
            position: 'relative',
            marginTop: 6,
            padding: '10px 26px',
            borderRadius: 999,
            backgroundColor: theme.bgCard,
            border: `1.5px solid ${theme.borderSubtle}`,
            color: theme.textPrimary,
            fontSize: 22,
            fontWeight: 700,
            opacity: subIn,
          }}
        >
          {badge}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 86. typewriter-highlight — 打字機與螢光筆重點句
// ============================================================================
export const TypewriterHighlightScene: React.FC<{
  text: string;
  highlights?: string[];
  kicker?: string;
  authorOrSource?: string;
  showCursor?: boolean;
  theme: ThemeTokens;
}> = ({
  text = '',
  highlights = [],
  kicker,
  authorOrSource,
  showCursor = true,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const safeDur = Math.max(36, durationInFrames || 120);
  const cardIn = spring({ frame, fps, config: { damping: 18, stiffness: 140 } });

  const totalChars = Math.max(1, text.length);
  const typingEnd = Math.min(safeDur * 0.56, Math.max(22, totalChars * 2.1));
  const typedCount = Math.floor(
    interpolate(frame, [6, Math.max(12, typingEnd)], [0, totalChars + 0.5], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  // 打字接近完成後，展開螢光筆劃線進度（0 -> 1）
  const highlightSweep = interpolate(
    frame,
    [typingEnd * 0.72, Math.min(safeDur * 0.8, typingEnd + 18)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const cursorBlink = Math.floor(frame / 9) % 2 === 0;
  const tokens = tokenizeWithHighlights(text, highlights);
  const fontSize = totalChars <= 22 ? 56 : totalChars <= 42 ? 46 : 38;

  let consumed = 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '108px 110px 148px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1360,
          backgroundColor: theme.bgCard,
          border: `1.5px solid ${theme.borderSubtle}`,
          borderRadius: 28,
          padding: '54px 64px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.22)',
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
          opacity: cardIn,
          transform: `translateY(${interpolate(cardIn, [0, 1], [22, 0])}px)`,
        }}
      >
        {kicker && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 22,
              fontWeight: 800,
              color: theme.accent,
              letterSpacing: 2,
            }}
          >
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: theme.accent,
                display: 'inline-block',
              }}
            />
            {kicker}
          </div>
        )}

        <div
          style={{
            fontSize,
            fontWeight: 800,
            lineHeight: 1.5,
            color: theme.textPrimary,
            letterSpacing: 0.5,
          }}
        >
          {tokens.map((tok, idx) => {
            const take = Math.max(0, Math.min(tok.text.length, typedCount - consumed));
            consumed += tok.text.length;
            if (take <= 0) return null;
            const visibleStr = tok.text.slice(0, take);

            if (!tok.isHighlight) {
              return <span key={idx}>{visibleStr}</span>;
            }

            return (
              <span
                key={idx}
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  padding: '0 8px',
                  margin: '0 2px',
                  color: theme.textPrimary,
                }}
              >
                {/* 動態展開的螢光筆底色 */}
                <span
                  aria-hidden
                  style={{
                    position: 'absolute',
                    left: 0,
                    bottom: 4,
                    height: '38%',
                    width: `${highlightSweep * 100}%`,
                    backgroundColor: theme.accentSoft,
                    borderBottom: `4px solid ${theme.accent}`,
                    borderRadius: 6,
                    zIndex: 0,
                  }}
                />
                <span style={{ position: 'relative', zIndex: 1 }}>{visibleStr}</span>
              </span>
            );
          })}

          {showCursor && cursorBlink && (
            <span
              style={{
                display: 'inline-block',
                width: 5,
                height: fontSize * 0.92,
                backgroundColor: theme.accent,
                marginLeft: 6,
                verticalAlign: 'middle',
                borderRadius: 2,
              }}
            />
          )}
        </div>

        {authorOrSource && (
          <div
            style={{
              fontSize: 24,
              fontWeight: 600,
              color: theme.textMuted,
              textAlign: 'right',
              opacity: interpolate(highlightSweep, [0, 1], [0.35, 1]),
            }}
          >
            — {authorOrSource}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 87. glitch-alert-text — 故障風警示標語
// ============================================================================
export const GlitchAlertTextScene: React.FC<{
  headline: string;
  tag?: string;
  subline?: string;
  severity?: 'danger' | 'accent';
  theme: ThemeTokens;
}> = ({ headline = '', tag = 'WARNING', subline, severity = 'danger', theme }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const safeDur = Math.max(30, durationInFrames || 120);
  const mainColor = severity === 'accent' ? theme.accent : theme.danger;

  const enterSp = spring({ frame, fps, config: { damping: 14, stiffness: 170 } });
  // 前 30% 影格強烈故障，之後每隔一段時間短促閃爍
  const baseDecay = interpolate(frame, [0, 8, Math.round(safeDur * 0.3)], [1, 0.8, 0.08], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const periodicBurst = frame % 34 < 3 ? 0.78 : baseDecay;

  const shiftX = periodicBurst * 12 * deterministicJitter(frame + 3);
  const shiftY = periodicBurst * 3 * deterministicJitter(frame + 11);
  const skew = periodicBurst * 7 * deterministicJitter(frame + 19);
  const len = Math.max(1, headline.length);
  const fontSize = len <= 10 ? 96 : len <= 20 ? 74 : 56;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '108px 110px 148px',
        gap: 28,
        overflow: 'hidden',
      }}
    >
      {/* 掃描線條紋裝飾 */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `repeating-linear-gradient(0deg, transparent, transparent 6px, ${mainColor}12 6px, ${mainColor}12 8px)`,
          opacity: 0.45 + periodicBurst * 0.4,
          pointerEvents: 'none',
        }}
      />

      {tag && (
        <div
          style={{
            position: 'relative',
            padding: '8px 24px',
            borderRadius: 10,
            backgroundColor: `${mainColor}22`,
            border: `2px solid ${mainColor}`,
            color: mainColor,
            fontSize: 22,
            fontWeight: 900,
            letterSpacing: 3,
            opacity: enterSp,
            transform: `translateX(${shiftX * 0.4}px)`,
          }}
        >
          ⚡ {tag}
        </div>
      )}

      <div
        style={{
          position: 'relative',
          fontSize,
          fontWeight: 900,
          lineHeight: 1.2,
          textAlign: 'center',
          maxWidth: 1420,
          opacity: enterSp,
          transform: `skewX(${skew}deg) scale(${interpolate(enterSp, [0, 1], [0.88, 1])})`,
        }}
      >
        {/* 青色色差層 */}
        <span
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            color: '#22d3ee',
            opacity: periodicBurst * 0.8,
            transform: `translate(${-shiftX}px, ${shiftY}px)`,
            pointerEvents: 'none',
          }}
        >
          {headline}
        </span>

        {/* 警示主色色差層 */}
        <span
          aria-hidden
          style={{
            position: 'absolute',
            inset: 0,
            color: mainColor,
            opacity: periodicBurst * 0.85,
            transform: `translate(${shiftX}px, ${-shiftY}px)`,
            pointerEvents: 'none',
          }}
        >
          {headline}
        </span>

        <span style={{ position: 'relative', color: theme.textPrimary }}>{headline}</span>
      </div>

      {subline && (
        <div
          style={{
            position: 'relative',
            fontSize: 30,
            fontWeight: 600,
            color: theme.textSecondary,
            textAlign: 'center',
            maxWidth: 1080,
            lineHeight: 1.5,
            opacity: interpolate(enterSp, [0.4, 1], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          {subline}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 88. floating-word-cloud — 漂浮關鍵字氣泡群
// ============================================================================
export interface FloatingWordChip {
  text: string;
  icon?: IconName;
  highlight?: boolean;
}

export const FloatingWordCloudScene: React.FC<{
  heading?: string;
  centerWord?: string;
  chips: FloatingWordChip[];
  theme: ThemeTokens;
}> = ({ heading, centerWord, chips = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const safeDur = Math.max(30, durationInFrames || 120);
  const headIn = spring({ frame, fps, config: { damping: 18, stiffness: 150 } });
  const safeChips = chips.slice(0, 10);
  const stagger = Math.max(2, Math.floor((safeDur * 0.35) / Math.max(1, safeChips.length)));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 100px 144px',
        gap: 34,
      }}
    >
      {heading && (
        <div
          style={{
            fontSize: 44,
            fontWeight: 900,
            color: theme.textPrimary,
            textAlign: 'center',
            opacity: headIn,
            transform: `translateY(${interpolate(headIn, [0, 1], [-16, 0])}px)`,
          }}
        >
          {heading}
        </div>
      )}

      {centerWord && (
        <div
          style={{
            fontSize: 82,
            fontWeight: 900,
            color: theme.accent,
            letterSpacing: 3,
            textShadow: `0 0 34px ${theme.accentSoft}`,
            opacity: headIn,
            transform: `scale(${interpolate(headIn, [0, 1], [0.82, 1])})`,
          }}
        >
          {centerWord}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '22px 26px',
          maxWidth: 1320,
        }}
      >
        {safeChips.map((chip, idx) => {
          const sp = spring({
            frame: Math.max(0, frame - idx * stagger),
            fps,
            config: { damping: 12, stiffness: 165, mass: 0.85 },
          });
          const floatY = Math.sin((frame / fps) * Math.PI * 1.4 + idx * 1.1) * 7;
          const floatX = Math.cos((frame / fps) * Math.PI * 0.9 + idx * 0.7) * 4;
          const isHl = Boolean(chip.highlight);

          return (
            <div
              key={idx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                padding: isHl ? '18px 34px' : '15px 28px',
                borderRadius: 999,
                backgroundColor: isHl ? theme.accentSoft : theme.bgCard,
                border: `2px solid ${isHl ? theme.accent : theme.borderSubtle}`,
                color: isHl ? theme.accent : theme.textPrimary,
                fontSize: isHl ? 32 : 27,
                fontWeight: isHl ? 900 : 700,
                boxShadow: isHl
                  ? `0 12px 32px ${theme.accentSoft}`
                  : '0 10px 26px rgba(0,0,0,0.16)',
                opacity: sp,
                transform: `translate(${floatX}px, ${interpolate(sp, [0, 1], [28, 0]) + floatY}px) scale(${interpolate(sp, [0, 1], [0.75, 1])})`,
              }}
            >
              {chip.icon && (
                <IconResolver
                  name={chip.icon}
                  size={isHl ? 30 : 25}
                  color={isHl ? theme.accent : theme.textSecondary}
                />
              )}
              <span>{chip.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
