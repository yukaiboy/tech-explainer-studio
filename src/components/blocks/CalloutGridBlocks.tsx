import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';

export const QuoteCalloutScene: React.FC<{
  quote: string;
  author?: string;
  roleOrSource?: string;
  badge?: string;
  theme: ThemeTokens;
}> = ({ quote, author, roleOrSource, badge, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mainIn = spring({ frame, fps, config: { damping: 15, stiffness: 130 } });
  const subIn = spring({ frame: Math.max(0, frame - 12), fps, config: { damping: 15, stiffness: 130 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 46,
        position: 'relative',
      }}
    >
      <div
        style={{
          width: 1260,
          background: theme.bgCardElevated,
          border: `2px solid ${theme.accentBorder}`,
          borderRadius: 28,
          padding: '58px 72px',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 26,
          opacity: mainIn,
          transform: `scale(${interpolate(mainIn, [0, 1], [0.93, 1])})`,
          boxShadow: (theme.isLight ? theme.shadowCard : `0 26px 70px rgba(0,0,0,0.52), 0 0 46px ${theme.accentSoft}`),
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: 14,
            left: 42,
            fontSize: 132,
            fontFamily: 'Georgia, serif',
            color: theme.accentSoft,
            lineHeight: 1,
            pointerEvents: 'none',
          }}
        >
          “
        </div>

        {badge && (
          <div
            style={{
              padding: '6px 18px',
              borderRadius: 999,
              background: theme.accentSoft,
              border: `1px solid ${theme.accentBorder}`,
              color: theme.accentBright,
              fontSize: 17,
              fontWeight: 800,
              letterSpacing: '0.06em',
            }}
          >
            {badge}
          </div>
        )}

        <div
          style={{
            fontSize: 44,
            fontWeight: 900,
            color: theme.textPrimary,
            lineHeight: 1.42,
            maxWidth: 1080,
          }}
        >
          {quote}
        </div>

        {(author || roleOrSource) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              opacity: subIn,
              marginTop: 6,
            }}
          >
            <div style={{ width: 32, height: 3, borderRadius: 99, background: theme.accent }} />
            {author && (
              <span style={{ fontSize: 22, fontWeight: 800, color: theme.accentBright }}>
                {author}
              </span>
            )}
            {roleOrSource && (
              <span style={{ fontSize: 20, color: theme.textMuted }}>{roleOrSource}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export interface FeatureGridCardItem {
  title: string;
  desc: string;
  icon: IconName;
  badge?: string;
}

export const FeatureGridScene: React.FC<{
  heading: string;
  items: FeatureGridCardItem[];
  theme: ThemeTokens;
}> = ({ heading, items, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const list = items.slice(0, 6);
  const cols = list.length === 4 ? 2 : 3;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 34,
        paddingBottom: 46,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div
        style={{
          width: cols === 2 ? 1140 : 1420,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: 24,
        }}
      >
        {list.map((it, idx) => {
          const cardIn = spring({
            frame: Math.max(0, frame - 4 - idx * 4),
            fps,
            config: { damping: 15, stiffness: 135 },
          });
          return (
            <div
              key={idx}
              style={{
                background: theme.bgCard,
                border: `1.5px solid ${idx === 0 ? theme.accentBorder : theme.borderSubtle}`,
                borderRadius: 22,
                padding: '28px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                opacity: cardIn,
                transform: `translateY(${interpolate(cardIn, [0, 1], [24, 0])}px)`,
                boxShadow: theme.shadowCard,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 15,
                    background: theme.accentSoft,
                    color: theme.accentBright,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconResolver name={it.icon} size={28} />
                </div>
                {it.badge && (
                  <span
                    style={{
                      padding: '4px 12px',
                      borderRadius: 999,
                      background: theme.surfaceMuted,
                      color: theme.accentBright,
                      fontSize: 15,
                      fontWeight: 800,
                    }}
                  >
                    {it.badge}
                  </span>
                )}
              </div>

              <div style={{ fontSize: 25, fontWeight: 900, color: theme.textPrimary }}>
                {it.title}
              </div>
              <div style={{ fontSize: 18.5, color: theme.textSecondary, lineHeight: 1.48 }}>
                {it.desc}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export interface FaqPairItem {
  question: string;
  answer: string;
}

export const FaqCardsScene: React.FC<{
  heading?: string;
  items: FaqPairItem[];
  theme: ThemeTokens;
}> = ({ heading, items, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        paddingBottom: 46,
      }}
    >
      {heading && (
        <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
      )}

      <div style={{ width: 1280, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {items.slice(0, 3).map((qa, idx) => {
          const cardIn = spring({
            frame: Math.max(0, frame - 5 - idx * 8),
            fps,
            config: { damping: 15, stiffness: 130 },
          });
          return (
            <div
              key={idx}
              style={{
                background: theme.bgCardElevated,
                border: `1.5px solid ${theme.accentBorder}`,
                borderRadius: 22,
                padding: '24px 32px',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
                opacity: cardIn,
                transform: `translateY(${interpolate(cardIn, [0, 1], [22, 0])}px)`,
                boxShadow: theme.shadowCard,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: theme.accent,
                    color: theme.textOnAccent,
                    fontWeight: 900,
                    fontSize: 20,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  Q
                </span>
                <span style={{ fontSize: 25, fontWeight: 900, color: theme.textPrimary }}>
                  {qa.question}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, paddingLeft: 4 }}>
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 8,
                    background: theme.successSoft,
                    color: theme.success,
                    fontWeight: 900,
                    fontSize: 16,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: 3,
                  }}
                >
                  A
                </span>
                <span style={{ fontSize: 20.5, color: theme.textSecondary, lineHeight: 1.5 }}>
                  {qa.answer}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
