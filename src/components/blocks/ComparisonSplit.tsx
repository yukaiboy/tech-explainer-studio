import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { ItemPacingState, useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

export interface SplitCardData {
  tag: string;
  title: string;
  subtitle: string;
  icon: IconName;
  highlight?: boolean;
  statusType?: 'positive' | 'negative' | 'neutral';
}

interface ComparisonSplitProps {
  heading?: string;
  left: SplitCardData;
  right: SplitCardData;
  theme: ThemeTokens;
}

export const ComparisonSplit: React.FC<ComparisonSplitProps> = ({
  heading,
  left,
  right,
  theme,
}) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const leftPacing = getItemPacing(0, 2, {
    startRatio: 0.06,
    endRatio: 0.46,
    activeScale: 1.03,
    pastOpacity: 0.92,
  });
  const rightPacing = getItemPacing(1, 2, {
    startRatio: 0.06,
    endRatio: 0.46,
    activeScale: 1.03,
    pastOpacity: 0.92,
  });

  const renderCard = (card: SplitCardData, pacing: ItemPacingState) => {
    const isHighlight = card.highlight;
    const baseBorderCol =
      card.statusType === 'negative'
        ? 'rgba(255, 92, 119, 0.45)'
        : isHighlight
        ? theme.accentBorder
        : theme.borderSubtle;
    const borderCol = pacing.isActive
      ? card.statusType === 'negative'
        ? theme.danger
        : theme.accentBright
      : baseBorderCol;

    const pillBg =
      card.statusType === 'negative'
        ? theme.dangerSoft
        : isHighlight
        ? theme.accentSoft
        : theme.borderSubtle;

    const pillColor =
      card.statusType === 'negative'
        ? theme.danger
        : isHighlight
        ? theme.accentBright
        : theme.textSecondary;

    return (
      <div
        style={{
          width: 620,
          height: 440,
          borderRadius: 24,
          backgroundColor: isHighlight ? theme.bgCardElevated : theme.bgCard,
          border: `2px solid ${borderCol}`,
          boxShadow:
            pacing.isActive || isHighlight
              ? (theme.isLight ? theme.shadowCard : `0 20px 56px rgba(0,0,0,0.6), 0 0 38px ${theme.accentSoft}`)
              : theme.shadowCard,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 40,
          gap: 24,
          opacity: pacing.opacity,
          transform: `translateY(${interpolate(pacing.reveal, [0, 1], [32, 0])}px) scale(${
            interpolate(pacing.reveal, [0, 1], [0.92, 1]) * pacing.focusScale
          })`,
        }}
      >
        <div
          style={{
            padding: '8px 24px',
            borderRadius: 999,
            backgroundColor: pillBg,
            color: pillColor,
            fontSize: 24,
            fontWeight: 800,
            border: `1px solid ${borderCol}`,
          }}
        >
          {card.tag}
        </div>

        <div
          style={{
            width: 108,
            height: 108,
            borderRadius: 28,
            backgroundColor: pillBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: `1.5px solid ${borderCol}`,
          }}
        >
          <IconResolver name={card.icon} size={56} color={pillColor} />
        </div>

        <div
          style={{
            fontSize: 44,
            fontWeight: 900,
            color: theme.textPrimary,
            textAlign: 'center',
          }}
        >
          {card.title}
        </div>

        <div
          style={{
            fontSize: 26,
            fontWeight: 600,
            color: theme.textSecondary,
            textAlign: 'center',
            lineHeight: 1.4,
          }}
        >
          {card.subtitle}
        </div>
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
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 45,
        gap: 36,
      }}
    >
      {heading && (
        <div
          style={{
            fontSize: 42,
            fontWeight: 800,
            color: theme.textSecondary,
            letterSpacing: 2,
            opacity: headIn,
            transform: `translateY(${interpolate(headIn, [0, 1], [-16, 0])}px)`,
          }}
        >
          {heading}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 54,
        }}
      >
        {renderCard(left, leftPacing)}

        <div
          style={{
            fontSize: 36,
            fontWeight: 900,
            fontStyle: 'italic',
            color: theme.accentBright,
            opacity: rightPacing.reveal,
            transform: `scale(${interpolate(rightPacing.reveal, [0, 1], [0.75, 1])})`,
            textShadow: `0 0 20px ${theme.accentSoft}`,
          }}
        >
          VS
        </div>

        {renderCard(right, rightPacing)}
      </div>
    </div>
  );
};
