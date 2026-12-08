import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

export interface PipelineStepItem {
  stepNum: string;
  title: string;
  desc: string;
  icon: IconName;
}

interface StepPipelineSceneProps {
  heading: string;
  steps: PipelineStepItem[];
  theme: ThemeTokens;
}

export const StepPipelineScene: React.FC<StepPipelineSceneProps> = ({
  heading,
  steps,
  theme,
}) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const headIn = isPreview
    ? 1
    : spring({ frame, fps, config: { damping: 16, stiffness: 140 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 44,
        paddingBottom: 48,
      }}
    >
      <div
        style={{
          fontSize: 42,
          fontWeight: 900,
          color: theme.textPrimary,
          letterSpacing: 1.5,
          opacity: headIn,
          transform: `translateY(${interpolate(headIn, [0, 1], [-16, 0])}px)`,
        }}
      >
        {heading}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'center',
          gap: 26,
          padding: '0 64px',
        }}
      >
        {steps.map((st, idx) => {
          const p = getItemPacing(idx, steps.length, {
            startRatio: 0.06,
            endRatio: 0.74,
            damping: 14,
            stiffness: 150,
          });
          const isLast = idx === steps.length - 1;
          const isLit = p.isActive;

          return (
            <React.Fragment key={idx}>
              <div
                style={{
                  width: 340,
                  borderRadius: 24,
                  backgroundColor: isLit || isLast ? theme.bgCardElevated : theme.bgCard,
                  border: `2px solid ${
                    isLit ? theme.accentBright : isLast ? theme.accentBorder : theme.borderSubtle
                  }`,
                  boxShadow: isLit
                    ? (theme.isLight
                        ? `${theme.shadowCard}, 0 0 26px ${theme.accentSoft}`
                        : `0 22px 54px rgba(0,0,0,0.65), 0 0 38px ${theme.accentSoft}`)
                    : isLast
                      ? (theme.isLight
                          ? theme.shadowCard
                          : `0 22px 54px rgba(0,0,0,0.65), 0 0 24px ${theme.accentSoft}`)
                      : theme.shadowCard,
                  padding: '32px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 20,
                  opacity: p.opacity,
                  transform: `translateY(${interpolate(
                    p.reveal,
                    [0, 1],
                    [34, 0]
                  )}px) scale(${interpolate(p.reveal, [0, 1], [0.9, 1]) * p.focusScale})`,
                }}
              >
                {/* 步驟編號膠囊 */}
                <div
                  style={{
                    padding: '5px 18px',
                    borderRadius: 999,
                    backgroundColor: theme.accentSoft,
                    border: `1px solid ${theme.accentBorder}`,
                    color: theme.accentBright,
                    fontSize: 20,
                    fontWeight: 900,
                    letterSpacing: 1,
                  }}
                >
                  STEP {st.stepNum}
                </div>

                <div
                  style={{
                    width: 84,
                    height: 84,
                    borderRadius: 22,
                    backgroundColor: isLit || isLast
                      ? theme.accent
                      : theme.surfaceMuted,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconResolver
                    name={st.icon}
                    size={42}
                    color={isLit || isLast ? theme.textOnAccent : theme.accentBright}
                  />
                </div>

                <div
                  style={{
                    fontSize: 31,
                    fontWeight: 900,
                    color: theme.textPrimary,
                    textAlign: 'center',
                  }}
                >
                  {st.title}
                </div>

                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 600,
                    color: theme.textSecondary,
                    textAlign: 'center',
                    lineHeight: 1.45,
                  }}
                >
                  {st.desc}
                </div>
              </div>

              {!isLast && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    fontSize: 34,
                    fontWeight: 900,
                    color: theme.accentBright,
                    opacity: p.opacity,
                  }}
                >
                  →
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
