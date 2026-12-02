import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { IconName, IconResolver } from '../IconResolver';
import { MacWindow } from './MacWindow';

export interface ChatBubbleMessage {
  sender: 'user' | 'ai';
  text: string;
  tag?: string;
}

export const ChatBubblesScene: React.FC<{
  windowTitle: string;
  messages: ChatBubbleMessage[];
  theme: ThemeTokens;
}> = ({ windowTitle, messages, theme }) => {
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
      <MacWindow title={windowTitle} width={1180} height={545} rightIcon="bot" theme={theme}>
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 18,
            padding: '0 14px',
          }}
        >
          {messages.slice(0, 4).map((msg, i) => {
            const popIn = spring({
              frame: Math.max(0, frame - 5 - i * 8),
              fps,
              config: { damping: 15, stiffness: 135 },
            });
            const isUser = msg.sender === 'user';

            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: isUser ? 'flex-end' : 'flex-start',
                  alignItems: 'flex-end',
                  gap: 14,
                  opacity: popIn,
                  transform: `translateY(${interpolate(popIn, [0, 1], [18, 0])}px)`,
                }}
              >
                {!isUser && (
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 14,
                      background: theme.accentSoft,
                      border: `1.5px solid ${theme.accentBorder}`,
                      color: theme.accentBright,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <IconResolver name="bot" size={25} />
                  </div>
                )}

                <div
                  style={{
                    maxWidth: '76%',
                    padding: '16px 22px',
                    borderRadius: isUser ? '20px 20px 4px 20px' : '20px 20px 20px 4px',
                    background: isUser ? theme.accent : theme.surfaceMuted,
                    border: isUser ? 'none' : `1px solid ${theme.accentBorder}`,
                    color: isUser ? theme.textOnAccent : theme.textPrimary,
                    fontWeight: isUser ? 800 : 600,
                    fontSize: 21,
                    lineHeight: 1.48,
                  }}
                >
                  {msg.tag && (
                    <div
                      style={{
                        fontSize: 14,
                        fontFamily: theme.fontMono,
                        fontWeight: 800,
                        color: isUser ? 'rgba(0,0,0,0.68)' : theme.accentBright,
                        marginBottom: 5,
                      }}
                    >
                      {msg.tag}
                    </div>
                  )}
                  {msg.text}
                </div>
              </div>
            );
          })}
        </div>
      </MacWindow>
    </div>
  );
};

export interface BrowserCardItem {
  label: string;
  value: string;
  desc?: string;
  icon: IconName;
}

export const BrowserMockupScene: React.FC<{
  url: string;
  pageTitle: string;
  statusBadge?: string;
  cards: BrowserCardItem[];
  theme: ThemeTokens;
}> = ({ url, pageTitle, statusBadge, cards, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const winIn = spring({ frame, fps, config: { damping: 16, stiffness: 130 } });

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
      <div
        style={{
          width: 1320,
          height: 580,
          borderRadius: 24,
          background: theme.bgCardElevated,
          border: `2px solid ${theme.accentBorder}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          opacity: winIn,
          transform: `scale(${interpolate(winIn, [0, 1], [0.94, 1])})`,
          boxShadow: theme.shadowCard,
        }}
      >
        {/* 瀏覽器頂部工具列與網址列 */}
        <div
          style={{
            height: 62,
            background: theme.surfaceMuted,
            borderBottom: `1px solid ${theme.borderSubtle}`,
            display: 'flex',
            alignItems: 'center',
            padding: '0 22px',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', gap: 9 }}>
            <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FF5F56' }} />
            <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#FFBD2E' }} />
            <span style={{ width: 13, height: 13, borderRadius: '50%', background: '#27C93F' }} />
          </div>
          <div
            style={{
              flex: 1,
              background: theme.surfaceMuted,
              borderRadius: 10,
              padding: '7px 16px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              fontFamily: theme.fontMono,
              fontSize: 16.5,
              color: theme.textSecondary,
            }}
          >
            <IconResolver name="lock" size={16} color={theme.success} />
            {url}
          </div>
          {statusBadge && (
            <span
              style={{
                padding: '5px 14px',
                borderRadius: 999,
                background: theme.successSoft,
                color: theme.success,
                fontWeight: 800,
                fontSize: 15,
              }}
            >
              ● {statusBadge}
            </span>
          )}
        </div>

        {/* 網頁主體內容 */}
        <div style={{ flex: 1, padding: '34px 42px', display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ fontSize: 34, fontWeight: 900, color: theme.textPrimary }}>{pageTitle}</div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${Math.min(3, Math.max(2, cards.length))}, 1fr)`,
              gap: 22,
              flex: 1,
            }}
          >
            {cards.slice(0, 3).map((c, idx) => {
              const cIn = spring({
                frame: Math.max(0, frame - 8 - idx * 6),
                fps,
                config: { damping: 15, stiffness: 135 },
              });
              return (
                <div
                  key={idx}
                  style={{
                    background: theme.surfaceMuted,
                    border: `1.5px solid ${idx === 0 ? theme.accent : theme.borderSubtle}`,
                    borderRadius: 20,
                    padding: '26px 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    opacity: cIn,
                    transform: `translateY(${interpolate(cIn, [0, 1], [20, 0])}px)`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 20, color: theme.textSecondary, fontWeight: 700 }}>
                      {c.label}
                    </span>
                    <div style={{ color: theme.accentBright }}>
                      <IconResolver name={c.icon} size={26} />
                    </div>
                  </div>
                  <div
                    style={{
                      fontFamily: theme.fontMono,
                      fontSize: 42,
                      fontWeight: 900,
                      color: idx === 0 ? theme.accentBright : theme.textPrimary,
                    }}
                  >
                    {c.value}
                  </div>
                  {c.desc && (
                    <div style={{ fontSize: 17, color: theme.textMuted }}>{c.desc}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export interface PhoneScreenItem {
  title: string;
  status: string;
  icon: IconName;
}

export interface PhoneSidePoint {
  title: string;
  desc: string;
}

export const PhoneMockupScene: React.FC<{
  appTitle: string;
  screenSubtitle?: string;
  screenItems: PhoneScreenItem[];
  sidePoints: PhoneSidePoint[];
  theme: ThemeTokens;
}> = ({ appTitle, screenSubtitle, screenItems, sidePoints, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phoneIn = spring({ frame, fps, config: { damping: 15, stiffness: 130 } });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 84,
        paddingBottom: 46,
      }}
    >
      {/* 直式手機外框 */}
      <div
        style={{
          width: 350,
          height: 610,
          borderRadius: 46,
          background: theme.bgCardElevated,
          border: `5px solid ${theme.accentBorder}`,
          padding: '18px 20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          opacity: phoneIn,
          transform: `translateY(${interpolate(phoneIn, [0, 1], [28, 0])}px)`,
          boxShadow: (theme.isLight ? theme.shadowCard : `0 26px 64px rgba(0,0,0,0.58), 0 0 38px ${theme.accentSoft}`),
        }}
      >
        {/* 動態島聽筒 */}
        <div
          style={{
            width: 104,
            height: 22,
            borderRadius: 999,
            background: theme.isLight ? '#16212E' : '#000',
            alignSelf: 'center',
          }}
        />
        <div style={{ padding: '6px 6px 2px' }}>
          <div style={{ fontSize: 25, fontWeight: 900, color: theme.textPrimary }}>{appTitle}</div>
          {screenSubtitle && (
            <div style={{ fontSize: 15, color: theme.textMuted, marginTop: 3 }}>{screenSubtitle}</div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
          {screenItems.slice(0, 4).map((si, idx) => (
            <div
              key={idx}
              style={{
                background: theme.surfaceMuted,
                border: `1px solid ${theme.borderSubtle}`,
                borderRadius: 16,
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ color: theme.accentBright }}>
                  <IconResolver name={si.icon} size={20} />
                </div>
                <span style={{ fontSize: 17.5, fontWeight: 700, color: theme.textPrimary }}>
                  {si.title}
                </span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 800, color: theme.success }}>
                {si.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 右側重點說明清單 */}
      <div style={{ width: 640, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {sidePoints.slice(0, 3).map((pt, idx) => {
          const pIn = spring({
            frame: Math.max(0, frame - 8 - idx * 6),
            fps,
            config: { damping: 15, stiffness: 135 },
          });
          return (
            <div
              key={idx}
              style={{
                background: theme.bgCard,
                border: `1.5px solid ${idx === 0 ? theme.accent : theme.borderSubtle}`,
                borderRadius: 20,
                padding: '24px 28px',
                opacity: pIn,
                transform: `translateX(${interpolate(pIn, [0, 1], [26, 0])}px)`,
              }}
            >
              <div style={{ fontSize: 25, fontWeight: 900, color: theme.accentBright, marginBottom: 6 }}>
                {pt.title}
              </div>
              <div style={{ fontSize: 19.5, color: theme.textSecondary, lineHeight: 1.48 }}>
                {pt.desc}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
