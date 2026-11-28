import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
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
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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
              const itemIn = spring({
                frame: Math.max(0, frame - (12 + idx * 12)),
                fps,
                config: { damping: 15, stiffness: 155 },
              });

              return (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 22,
                    padding: '20px 28px',
                    borderRadius: 18,
                    backgroundColor: 'rgba(255, 255, 255, 0.045)',
                    border: `1.5px solid ${
                      idx === rules.length - 1
                        ? theme.accentBorder
                        : 'rgba(255, 255, 255, 0.12)'
                    }`,
                    boxShadow:
                      idx === rules.length - 1 ? `0 0 26px ${theme.accentSoft}` : 'none',
                    opacity: itemIn,
                    transform: `translateX(${interpolate(itemIn, [0, 1], [36, 0])}px)`,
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
                      color: '#140B03',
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
