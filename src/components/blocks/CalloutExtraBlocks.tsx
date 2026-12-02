import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 74. myth-vs-reality — 常見迷思 vs. 現實真相對照卡
// ============================================================================
export interface MythRealityPairItem {
  myth: string;
  reality: string;
}

export const MythVsRealityScene: React.FC<{
  heading: string;
  pairs: MythRealityPairItem[];
  theme: ThemeTokens;
}> = ({ heading, pairs = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safePairs = pairs.slice(0, 4);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 96px 148px',
        gap: 24,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div style={{ width: 1320, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {safePairs.map((pair, idx) => {
          const pIn = spring({
            frame: Math.max(0, frame - (8 + idx * 8)),
            fps,
            config: { damping: 15, stiffness: 150 },
          });

          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 56px 1fr',
                alignItems: 'center',
                gap: 16,
                opacity: pIn,
                transform: `translateY(${interpolate(pIn, [0, 1], [18, 0])}px)`,
              }}
            >
              {/* 迷思卡 */}
              <div
                style={{
                  padding: '20px 26px',
                  borderRadius: 18,
                  background: theme.dangerSoft,
                  border: `1.5px solid ${theme.danger}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <IconResolver name="x" size={26} color={theme.danger} />
                <div>
                  <div style={{ fontFamily: theme.fontMono, fontSize: 13, fontWeight: 900, color: theme.danger }}>
                    MYTH 迷思
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: theme.textPrimary, marginTop: 2 }}>
                    {pair.myth}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'center', fontSize: 28, fontWeight: 900, color: theme.accentBright }}>
                →
              </div>

              {/* 真相卡 */}
              <div
                style={{
                  padding: '20px 26px',
                  borderRadius: 18,
                  background: theme.successSoft,
                  border: `1.5px solid ${theme.success}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <IconResolver name="check" size={26} color={theme.success} />
                <div>
                  <div style={{ fontFamily: theme.fontMono, fontSize: 13, fontWeight: 900, color: theme.success }}>
                    REALITY 真相
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: theme.textPrimary, marginTop: 2 }}>
                    {pair.reality}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 75. tldr-banner — 一句話超濃縮橫幅（大字留白型）
// ============================================================================
export const TldrBannerScene: React.FC<{
  badge?: string;
  statement: string;
  supportingLine?: string;
  icon?: IconName;
  theme: ThemeTokens;
}> = ({ badge = 'TL;DR · 核心結論', statement, supportingLine, icon = 'zap', theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 14, stiffness: 135 } });
  const lineWidth = interpolate(frame, [6, 26], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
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
        padding: '104px 120px 148px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1320,
          padding: '54px 64px',
          borderRadius: 30,
          background: theme.bgCardElevated,
          border: `2.5px solid ${theme.accentBright}`,
          boxShadow: `${theme.shadowCard}, 0 0 56px ${theme.accentSoft}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24,
          opacity: pop,
          transform: `scale(${interpolate(pop, [0, 1], [0.9, 1])})`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 24px',
            borderRadius: 999,
            background: theme.accent,
            color: theme.textOnAccent,
            fontFamily: theme.fontMono,
            fontSize: 19,
            fontWeight: 900,
            letterSpacing: '0.1em',
          }}
        >
          <IconResolver name={icon} size={22} color={theme.textOnAccent} />
          <span>{badge}</span>
        </div>

        <div
          style={{
            fontSize: 60,
            fontWeight: 900,
            color: theme.textPrimary,
            lineHeight: 1.28,
            letterSpacing: 1,
          }}
        >
          {statement}
        </div>

        <div
          style={{
            width: `${lineWidth}%`,
            maxWidth: 420,
            height: 4,
            borderRadius: 999,
            background: `linear-gradient(90deg, transparent, ${theme.accentBright}, transparent)`,
          }}
        />

        {supportingLine && (
          <div style={{ fontSize: 28, color: theme.textSecondary, maxWidth: 1000, lineHeight: 1.45 }}>
            {supportingLine}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 76. glossary-cards — 核心術語快查詞典卡
// ============================================================================
export interface GlossaryTermItem {
  term: string;
  tag?: string;
  definition: string;
  analogy?: string;
}

export const GlossaryCardsScene: React.FC<{
  heading: string;
  terms: GlossaryTermItem[];
  theme: ThemeTokens;
}> = ({ heading, terms = [], theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const safeTerms = terms.slice(0, 4);
  const headIn = spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '104px 86px 148px',
        gap: 26,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div
        style={{
          width: 1340,
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: 22,
        }}
      >
        {safeTerms.map((item, idx) => {
          const cIn = spring({
            frame: Math.max(0, frame - (8 + idx * 7)),
            fps,
            config: { damping: 15, stiffness: 150 },
          });

          return (
            <div
              key={idx}
              style={{
                padding: '26px 28px',
                borderRadius: 22,
                background: theme.bgCardElevated,
                border: `1.5px solid ${theme.accentBorder}`,
                boxShadow: theme.shadowCard,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                opacity: cIn,
                transform: `translateY(${interpolate(cIn, [0, 1], [22, 0])}px)`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 28,
                    fontWeight: 900,
                    color: theme.accentBright,
                  }}
                >
                  {item.term}
                </span>
                {item.tag && (
                  <span
                    style={{
                      padding: '4px 14px',
                      borderRadius: 999,
                      background: theme.surfaceMuted,
                      color: theme.textMuted,
                      fontSize: 15,
                      fontWeight: 800,
                    }}
                  >
                    {item.tag}
                  </span>
                )}
              </div>

              <div style={{ fontSize: 22, color: theme.textPrimary, lineHeight: 1.45, fontWeight: 700 }}>
                {item.definition}
              </div>

              {item.analogy && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: 12,
                    background: theme.accentSoft,
                    fontSize: 18,
                    color: theme.textSecondary,
                  }}
                >
                  白話比喻：{item.analogy}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
