import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 53. command-palette-hook — 指令面板喚醒開場
// ============================================================================
export interface CommandPaletteItem {
  cmd: string;
  desc: string;
  tag?: string;
}

export const CommandPaletteHookScene: React.FC<{
  headline: string;
  triggerKey: string;
  commands: CommandPaletteItem[];
  theme: ThemeTokens;
}> = ({ headline, triggerKey = '/', commands = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const barIn = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 15, stiffness: 150 },
  });
  const menuIn = spring({
    frame: Math.max(0, frame - 18),
    fps,
    config: { damping: 16, stiffness: 145 },
  });

  const typedChars = Math.min(
    triggerKey.length,
    Math.floor(interpolate(frame, [10, 20], [0, triggerKey.length + 0.5], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }))
  );
  const cursorBlink = Math.floor(frame / 10) % 2 === 0;
  const safeCommands = commands.slice(0, 4);
  const activeIndex =
    safeCommands.length > 0
      ? Math.min(safeCommands.length - 1, Math.floor(Math.max(0, frame - 26) / 20) % safeCommands.length)
      : 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '112px 90px 148px',
        gap: 28,
      }}
    >
      <div
        style={{
          fontSize: 52,
          fontWeight: 900,
          color: theme.textPrimary,
          textAlign: 'center',
          letterSpacing: 1,
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [-18, 0])}px)`,
        }}
      >
        {headline}
      </div>

      {/* 擬真 Command Palette 視窗 */}
      <div
        style={{
          width: 1080,
          borderRadius: 24,
          background: theme.bgCardElevated,
          border: `2px solid ${theme.accentBorder}`,
          boxShadow: `${theme.shadowCard}, 0 0 48px ${theme.accentSoft}`,
          overflow: 'hidden',
          opacity: barIn,
          transform: `scale(${interpolate(barIn, [0, 1], [0.92, 1])})`,
        }}
      >
        {/* 輸入列 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '24px 32px',
            borderBottom: `1px solid ${theme.borderSubtle}`,
            background: theme.surfaceMuted,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <IconResolver name="terminal" size={30} color={theme.accentBright} />
            <span
              style={{
                fontFamily: theme.fontMono,
                fontSize: 32,
                fontWeight: 800,
                color: theme.accentBright,
              }}
            >
              {triggerKey.slice(0, typedChars)}
              <span
                style={{
                  display: 'inline-block',
                  width: 3,
                  height: 30,
                  marginLeft: 4,
                  verticalAlign: 'middle',
                  backgroundColor: theme.accentBright,
                  opacity: cursorBlink ? 1 : 0,
                }}
              />
            </span>
          </div>
          <span
            style={{
              padding: '6px 16px',
              borderRadius: 10,
              background: theme.bgCard,
              border: `1px solid ${theme.borderSubtle}`,
              fontFamily: theme.fontMono,
              fontSize: 18,
              fontWeight: 700,
              color: theme.textMuted,
            }}
          >
            {triggerKey} · COMMAND PALETTE
          </span>
        </div>

        {/* 彈出指令選單 */}
        <div
          style={{
            padding: '16px 20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            opacity: menuIn,
            transform: `translateY(${interpolate(menuIn, [0, 1], [16, 0])}px)`,
          }}
        >
          {safeCommands.map((item, idx) => {
            const isActive = idx === activeIndex && frame >= 24;
            const rowIn = spring({
              frame: Math.max(0, frame - (20 + idx * 5)),
              fps,
              config: { damping: 15, stiffness: 160 },
            });
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '18px 24px',
                  borderRadius: 16,
                  background: isActive ? theme.accentSoft : 'transparent',
                  border: `1.5px solid ${isActive ? theme.accentBright : theme.borderSubtle}`,
                  opacity: rowIn,
                  transform: `translateX(${interpolate(rowIn, [0, 1], [-16, 0])}px)`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <span
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 24,
                      fontWeight: 800,
                      color: isActive ? theme.accentBright : theme.textPrimary,
                    }}
                  >
                    {item.cmd}
                  </span>
                  <span style={{ fontSize: 22, color: theme.textSecondary }}>
                    {item.desc}
                  </span>
                </div>
                {item.tag && (
                  <span
                    style={{
                      padding: '5px 14px',
                      borderRadius: 999,
                      background: isActive ? theme.accent : theme.surfaceMuted,
                      color: isActive ? theme.textOnAccent : theme.textMuted,
                      fontFamily: theme.fontMono,
                      fontSize: 16,
                      fontWeight: 800,
                    }}
                  >
                    {item.tag}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 54. terminal-error-hook — 終端機報錯痛點開場
// ============================================================================
export const TerminalErrorHookScene: React.FC<{
  windowTitle: string;
  commandLine: string;
  errorLines: string[];
  headline: string;
  solutionBadge: string;
  theme: ThemeTokens;
}> = ({
  windowTitle = 'bash — production',
  commandLine,
  errorLines = [],
  headline,
  solutionBadge,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const winIn = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const badgeIn = spring({
    frame: Math.max(0, frame - 34),
    fps,
    config: { damping: 12, stiffness: 170 },
  });
  const alarmPulse = 0.65 + 0.35 * Math.sin(frame * 0.22);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '112px 96px 148px',
        gap: 26,
      }}
    >
      <div
        style={{
          fontSize: 48,
          fontWeight: 900,
          color: theme.textPrimary,
          textAlign: 'center',
          opacity: winIn,
        }}
      >
        {headline}
      </div>

      {/* macOS 深色終端機視窗 */}
      <div
        style={{
          width: 1180,
          borderRadius: 22,
          background: '#0D1117',
          border: `2px solid ${theme.danger}`,
          boxShadow: `0 22px 60px rgba(0, 0, 0, 0.55), 0 0 ${Math.round(32 * alarmPulse)}px ${theme.dangerSoft}`,
          overflow: 'hidden',
          opacity: winIn,
          transform: `translateY(${interpolate(winIn, [0, 1], [24, 0])}px)`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 22px',
            background: '#161B22',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div style={{ display: 'flex', gap: 10 }}>
            <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#FF5F56' }} />
            <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#FFBD2E' }} />
            <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#27C93F' }} />
          </div>
          <span style={{ fontFamily: theme.fontMono, fontSize: 17, color: '#9EA8B3' }}>
            {windowTitle}
          </span>
          <span
            style={{
              padding: '3px 12px',
              borderRadius: 999,
              background: theme.dangerSoft,
              color: theme.danger,
              fontFamily: theme.fontMono,
              fontSize: 14,
              fontWeight: 900,
            }}
          >
            ERR!
          </span>
        </div>

        <div
          style={{
            padding: '26px 32px 30px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            fontFamily: theme.fontMono,
          }}
        >
          <div style={{ fontSize: 24, color: '#58D68D', fontWeight: 700 }}>
            $ {commandLine}
          </div>
          {errorLines.slice(0, 5).map((line, idx) => {
            const lineIn = spring({
              frame: Math.max(0, frame - (10 + idx * 6)),
              fps,
              config: { damping: 16, stiffness: 165 },
            });
            return (
              <div
                key={idx}
                style={{
                  padding: '10px 16px',
                  borderRadius: 10,
                  background: idx === 0 ? 'rgba(255, 77, 79, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                  borderLeft: `4px solid ${theme.danger}`,
                  color: idx === 0 ? '#FF8082' : '#E6EDF3',
                  fontSize: 21,
                  opacity: lineIn,
                  transform: `translateX(${interpolate(lineIn, [0, 1], [-18, 0])}px)`,
                }}
              >
                {line}
              </div>
            );
          })}
        </div>
      </div>

      {/* 解決方案破題膠囊 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '14px 32px',
          borderRadius: 999,
          background: `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`,
          color: theme.textOnAccent,
          fontSize: 26,
          fontWeight: 900,
          boxShadow: `0 10px 30px ${theme.accentSoft}`,
          opacity: badgeIn,
          transform: `scale(${interpolate(badgeIn, [0, 1], [0.8, 1])})`,
        }}
      >
        <IconResolver name="shield" size={26} color={theme.textOnAccent} />
        <span>{solutionBadge}</span>
      </div>
    </div>
  );
};

// ============================================================================
// 55. kinetic-metric-hook — 巨型數據衝擊開場
// ============================================================================
export const KineticMetricHookScene: React.FC<{
  metricValue: string;
  metricLabel: string;
  headline: string;
  subheadline?: string;
  accentBadge?: string;
  theme: ThemeTokens;
}> = ({ metricValue, metricLabel, headline, subheadline, accentBadge, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 140 } });
  const textIn = spring({
    frame: Math.max(0, frame - 12),
    fps,
    config: { damping: 16, stiffness: 140 },
  });
  const ringRotate = frame * 0.7;
  const pulse = 1 + 0.03 * Math.sin(frame * 0.09);

  // 若數值開頭包含數字，做從 0 滾動至目標值的衝擊動畫
  const numMatch = metricValue.match(/^([^0-9.-]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
  let displayMetric = metricValue;
  if (numMatch) {
    const [, prefix, numStr, suffix] = numMatch;
    const target = Number(numStr);
    const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
    const progress = interpolate(frame, [0, 26], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const currentVal = target * (1 - Math.pow(1 - progress, 3));
    displayMetric = `${prefix}${currentVal.toFixed(decimals)}${suffix}`;
  }

  // 依字數自動調整巨型焦點字級，避免長字串換行把下方文字擠出畫面
  const trimmedMetric = (displayMetric || '').trim();
  const metricFontSize =
    trimmedMetric.length <= 5
      ? 132
      : trimmedMetric.length <= 10
        ? 94
        : trimmedMetric.length <= 16
          ? 70
          : 54;
  const hasMetricLabel = Boolean(metricLabel && metricLabel.trim());
  const hasHeadline = Boolean(headline && headline.trim());

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 100px 148px',
        gap: 22,
        textAlign: 'center',
      }}
    >
      {accentBadge && (
        <span
          style={{
            padding: '7px 22px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 19,
            fontWeight: 900,
            letterSpacing: '0.1em',
            opacity: pop,
          }}
        >
          {accentBadge}
        </span>
      )}

      {/* 發光動態圓環＋巨型跳動數據 */}
      <div
        style={{
          position: 'relative',
          minWidth: 480,
          maxWidth: 1280,
          minHeight: 280,
          padding: '28px 64px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pop,
          transform: `scale(${interpolate(pop, [0, 1], [0.72, 1]) * pulse})`,
        }}
      >
        <svg
          width="460"
          height="300"
          viewBox="0 0 460 300"
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            overflow: 'visible',
          }}
        >
          <ellipse
            cx="230"
            cy="150"
            rx="215"
            ry="126"
            fill="none"
            stroke={theme.accentBorder}
            strokeWidth="3"
            strokeDasharray="16 12"
            transform={`rotate(${(ringRotate % 360).toFixed(1)} 230 150)`}
            opacity={0.7}
          />
          <ellipse
            cx="230"
            cy="150"
            rx="184"
            ry="104"
            fill={theme.accentSoft}
            stroke={theme.accentBright}
            strokeWidth="2"
            opacity={0.55}
          />
        </svg>

        <div
          style={{
            position: 'relative',
            zIndex: 2,
            fontFamily: theme.fontMono,
            fontSize: metricFontSize,
            fontWeight: 900,
            lineHeight: 1.12,
            color: theme.accentBright,
            textShadow: `0 0 42px ${theme.accentSoft}`,
            wordBreak: 'break-word',
          }}
        >
          {displayMetric}
        </div>
        {hasMetricLabel && (
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              marginTop: 12,
              fontSize: 24,
              fontWeight: 800,
              color: theme.textPrimary,
              letterSpacing: 1.5,
            }}
          >
            {metricLabel}
          </div>
        )}
      </div>

      {hasHeadline && (
        <div
          style={{
            fontSize: 52,
            fontWeight: 900,
            color: theme.textPrimary,
            maxWidth: 1180,
            lineHeight: 1.25,
            opacity: textIn,
            transform: `translateY(${interpolate(textIn, [0, 1], [20, 0])}px)`,
          }}
        >
          {headline}
        </div>
      )}

      {subheadline && (
        <div
          style={{
            fontSize: 27,
            color: theme.textSecondary,
            maxWidth: 960,
            opacity: textIn,
          }}
        >
          {subheadline}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 56. kinetic-word-stack — 動態關鍵字快閃堆疊開場
// ============================================================================
export const KineticWordStackScene: React.FC<{
  words: string[];
  punchline: string;
  subheadline?: string;
  theme: ThemeTokens;
}> = ({ words = [], punchline, subheadline, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeWords = words.slice(0, 4);
  const wordStep = 14;
  const punchStart = safeWords.length * wordStep + 6;
  const punchIn = spring({
    frame: Math.max(0, frame - punchStart),
    fps,
    config: { damping: 12, stiffness: 155 },
  });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 100px 148px',
        gap: 16,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {safeWords.map((word, idx) => {
          const start = idx * wordStep;
          const wIn = spring({
            frame: Math.max(0, frame - start),
            fps,
            config: { damping: 14, stiffness: 170 },
          });
          const isPast = frame >= start + wordStep;
          const dimOpacity = isPast ? 0.34 : 1;

          return (
            <div
              key={idx}
              style={{
                fontSize: 54,
                fontWeight: 900,
                color: isPast ? theme.textMuted : theme.textPrimary,
                textDecoration: isPast ? 'line-through' : 'none',
                textDecorationColor: theme.danger,
                opacity: wIn * dimOpacity,
                transform: `translateY(${interpolate(wIn, [0, 1], [28, 0])}px) scale(${
                  isPast ? 0.92 : 1
                })`,
                letterSpacing: 1.5,
              }}
            >
              {word}
            </div>
          );
        })}
      </div>

      {/* 核心主張亮色放大定格 */}
      <div
        style={{
          marginTop: 18,
          padding: '22px 48px',
          borderRadius: 24,
          background: `linear-gradient(135deg, ${theme.accentSoft}, ${theme.bgCardElevated})`,
          border: `2.5px solid ${theme.accentBright}`,
          boxShadow: `${theme.shadowCard}, 0 0 44px ${theme.accentSoft}`,
          opacity: punchIn,
          transform: `scale(${interpolate(punchIn, [0, 1], [0.78, 1])})`,
        }}
      >
        <div
          style={{
            fontSize: 64,
            fontWeight: 900,
            color: theme.accentBright,
            lineHeight: 1.2,
          }}
        >
          {punchline}
        </div>
      </div>

      {subheadline && (
        <div
          style={{
            marginTop: 10,
            fontSize: 26,
            color: theme.textSecondary,
            maxWidth: 960,
            opacity: punchIn,
          }}
        >
          {subheadline}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 57. bento-teaser-hook — 多格縮圖預告開場
// ============================================================================
export interface BentoTeaserItem {
  title: string;
  tag: string;
  icon: IconName;
}

export const BentoTeaserHookScene: React.FC<{
  headline: string;
  badge?: string;
  teasers: BentoTeaserItem[];
  theme: ThemeTokens;
}> = ({ headline, badge, teasers = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const safeTeasers = teasers.slice(0, 5);
  const spotlightIdx =
    safeTeasers.length > 0 ? Math.floor(frame / 22) % safeTeasers.length : 0;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '108px 96px 148px',
        gap: 26,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          opacity: headerIn,
          transform: `translateY(${interpolate(headerIn, [0, 1], [-16, 0])}px)`,
        }}
      >
        {badge && (
          <span
            style={{
              padding: '6px 20px',
              borderRadius: 999,
              background: theme.accentSoft,
              border: `1.5px solid ${theme.accentBorder}`,
              color: theme.accentBright,
              fontFamily: theme.fontMono,
              fontSize: 17,
              fontWeight: 900,
              letterSpacing: '0.1em',
            }}
          >
            {badge}
          </span>
        )}
        <div style={{ fontSize: 50, fontWeight: 900, color: theme.textPrimary, textAlign: 'center' }}>
          {headline}
        </div>
      </div>

      {/* 不對稱 Bento 預覽格線 */}
      <div
        style={{
          width: 1280,
          display: 'grid',
          gridTemplateColumns: 'repeat(6, 1fr)',
          gap: 20,
        }}
      >
        {safeTeasers.map((item, idx) => {
          const cardIn = spring({
            frame: Math.max(0, frame - (8 + idx * 6)),
            fps,
            config: { damping: 14, stiffness: 155 },
          });
          const isLit = idx === spotlightIdx;
          const colSpan = idx < 2 ? 'span 3' : safeTeasers.length === 4 ? 'span 3' : 'span 2';

          return (
            <div
              key={idx}
              style={{
                gridColumn: colSpan,
                padding: '26px 28px',
                borderRadius: 22,
                background: isLit ? theme.bgCardElevated : theme.bgCard,
                border: `2px solid ${isLit ? theme.accentBright : theme.borderSubtle}`,
                boxShadow: isLit
                  ? `${theme.shadowCard}, 0 0 32px ${theme.accentSoft}`
                  : theme.shadowCard,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
                minHeight: 168,
                opacity: cardIn,
                transform: `translateY(${interpolate(cardIn, [0, 1], [24, 0])}px) scale(${
                  isLit ? 1.02 : 1
                })`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 14,
                    background: isLit ? theme.accent : theme.accentSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconResolver
                    name={item.icon}
                    size={26}
                    color={isLit ? theme.textOnAccent : theme.accentBright}
                  />
                </div>
                <span
                  style={{
                    padding: '5px 14px',
                    borderRadius: 999,
                    background: theme.surfaceMuted,
                    border: `1px solid ${theme.borderSubtle}`,
                    color: isLit ? theme.accentBright : theme.textMuted,
                    fontFamily: theme.fontMono,
                    fontSize: 15,
                    fontWeight: 800,
                  }}
                >
                  {item.tag}
                </span>
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 800,
                  color: theme.textPrimary,
                  lineHeight: 1.3,
                }}
              >
                {item.title}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
