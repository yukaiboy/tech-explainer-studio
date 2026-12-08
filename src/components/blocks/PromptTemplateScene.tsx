import React from 'react';
import { interpolate } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';
import { MacWindow } from './MacWindow';

export interface PromptRuleItem {
  tag: string;
  desc: string;
  icon: IconName;
}

interface PromptTemplateSceneProps {
  windowTitle: string;
  headerBadge: string;
  rules: PromptRuleItem[];
  theme: ThemeTokens;
}

export const PromptTemplateScene: React.FC<PromptTemplateSceneProps> = ({
  windowTitle,
  headerBadge,
  rules,
  theme,
}) => {
  const { getItemPacing } = useBeatPacing();

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 46,
      }}
    >
      <MacWindow title={windowTitle} width={1180} height={540} rightIcon="wand" theme={theme}>
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 24,
            padding: '10px 22px',
          }}
        >
          {/* 提示詞標題膠囊 */}
          <div
            style={{
              alignSelf: 'flex-start',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '8px 22px',
              borderRadius: 999,
              backgroundColor: theme.accentSoft,
              border: `1.5px solid ${theme.accentBorder}`,
              color: theme.accentBright,
              fontSize: 23,
              fontWeight: 800,
            }}
          >
            <IconResolver name="star" size={24} />
            <span>{headerBadge}</span>
          </div>

          {/* 結構化提示詞三要素卡片 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {rules.map((rule, idx) => {
              const itemPacing = getItemPacing(idx, rules.length, {
                startRatio: 0.06,
                endRatio: 0.76,
                damping: 15,
                stiffness: 155,
                activeScale: 1.025,
                pastOpacity: 0.9,
              });
              const isLast = idx === rules.length - 1;

              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 22,
                    padding: '20px 28px',
                    borderRadius: 18,
                    backgroundColor: itemPacing.isActive ? theme.bgCardElevated : theme.surfaceMuted,
                    border: `${itemPacing.isActive ? 2 : 1.5}px solid ${
                      itemPacing.isActive
                        ? theme.accentBright
                        : isLast
                          ? theme.accentBorder
                          : theme.borderSubtle
                    }`,
                    boxShadow: itemPacing.isActive
                      ? `0 0 30px ${theme.accentSoft}`
                      : isLast
                        ? `0 0 20px ${theme.accentSoft}`
                        : 'none',
                    opacity: itemPacing.opacity,
                    transform: `translateX(${interpolate(itemPacing.reveal, [0, 1], [36, 0])}px) scale(${itemPacing.focusScale})`,
                  }}
                >
                  <div
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 14,
                      backgroundColor: theme.accentSoft,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <IconResolver name={rule.icon} size={28} color={theme.accentBright} />
                  </div>

                  <div
                    style={{
                      padding: '6px 18px',
                      borderRadius: 10,
                      backgroundColor: theme.accent,
                      color: theme.textOnAccent,
                      fontSize: 24,
                      fontWeight: 900,
                      flexShrink: 0,
                    }}
                  >
                    {rule.tag}
                  </div>

                  <div
                    style={{
                      fontSize: 28,
                      fontWeight: 700,
                      color: theme.textPrimary,
                    }}
                  >
                    {rule.desc}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </MacWindow>
    </div>
  );
};
