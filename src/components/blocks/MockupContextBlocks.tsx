import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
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
  const { getItemPacing } = useBeatPacing();
  const visibleMessages = messages.slice(0, 4);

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
          {visibleMessages.map((msg, i) => {
            const pacing = getItemPacing(i, visibleMessages.length);
            const isUser = msg.sender === 'user';

            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: isUser ? 'flex-end' : 'flex-start',
                  alignItems: 'flex-end',
                  gap: 14,
                  opacity: pacing.opacity,
                  transform: `translateY(${interpolate(pacing.reveal, [0, 1], [18, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
                  transformOrigin: isUser ? 'right center' : 'left center',
                }}
              >
                {!isUser && (
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 14,
                      background: pacing.isActive ? theme.accent : theme.accentSoft,
                      border: `1.5px solid ${pacing.isActive ? theme.accentBright : theme.accentBorder}`,
                      color: pacing.isActive ? theme.textOnAccent : theme.accentBright,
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
                    background: isUser ? theme.accent : pacing.isActive ? theme.bgCardElevated : theme.surfaceMuted,
                    border: isUser
                      ? pacing.isActive
                        ? `2px solid ${theme.accentBright}`
                        : 'none'
                      : `${pacing.isActive ? 2 : 1}px solid ${pacing.isActive ? theme.accentBright : theme.accentBorder}`,
                    boxShadow: pacing.isActive ? `0 0 28px ${theme.accentSoft}` : undefined,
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
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const winIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 130 } });
  const visibleCards = cards.slice(0, 3);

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
              gridTemplateColumns: `repeat(${Math.min(3, Math.max(2, visibleCards.length))}, 1fr)`,
              gap: 22,
              flex: 1,
            }}
          >
            {visibleCards.map((c, idx) => {
              const pacing = getItemPacing(idx, visibleCards.length);
              const highlighted = pacing.isActive || idx === 0;
              return (
                <div
                  key={idx}
                  style={{
                    background: pacing.isActive ? theme.bgCard : theme.surfaceMuted,
                    border: `${pacing.isActive ? 2.5 : 1.5}px solid ${pacing.isActive ? theme.accentBright : idx === 0 ? theme.accent : theme.borderSubtle}`,
                    boxShadow: pacing.isActive ? `0 0 28px ${theme.accentSoft}` : undefined,
                    borderRadius: 20,
                    padding: '26px 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    opacity: pacing.opacity,
                    transform: `translateY(${interpolate(pacing.reveal, [0, 1], [20, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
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
                      color: highlighted ? theme.accentBright : theme.textPrimary,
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
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const phoneIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 15, stiffness: 130 } });
  const visibleScreenItems = screenItems.slice(0, 4);
  const visibleSidePoints = sidePoints.slice(0, 3);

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
          {visibleScreenItems.map((si, idx) => {
            const siPacing = getItemPacing(idx, visibleScreenItems.length, {
              startRatio: 0.06,
              endRatio: 0.72,
            });
            return (
              <div
                key={idx}
                style={{
                  background: siPacing.isActive ? theme.bgCard : theme.surfaceMuted,
                  border: `${siPacing.isActive ? 2 : 1}px solid ${siPacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                  boxShadow: siPacing.isActive ? `0 0 18px ${theme.accentSoft}` : undefined,
                  borderRadius: 16,
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  opacity: siPacing.opacity,
                  transform: `translateY(${interpolate(siPacing.reveal, [0, 1], [12, 0])}px) scale(${siPacing.focusScale.toFixed(4)})`,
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
            );
          })}
        </div>
      </div>

      {/* 右側重點說明清單 */}
      <div style={{ width: 640, display: 'flex', flexDirection: 'column', gap: 24 }}>
        {visibleSidePoints.map((pt, idx) => {
          const ptPacing = getItemPacing(idx, visibleSidePoints.length);
          return (
            <div
              key={idx}
              style={{
                background: ptPacing.isActive ? theme.bgCardElevated : theme.bgCard,
                border: `${ptPacing.isActive ? 2.5 : 1.5}px solid ${ptPacing.isActive ? theme.accentBright : idx === 0 ? theme.accent : theme.borderSubtle}`,
                boxShadow: ptPacing.isActive ? `0 0 30px ${theme.accentSoft}, ${theme.shadowCard}` : theme.shadowCard,
                borderRadius: 20,
                padding: '24px 28px',
                opacity: ptPacing.opacity,
                transform: `translateX(${interpolate(ptPacing.reveal, [0, 1], [26, 0])}px) scale(${ptPacing.focusScale.toFixed(4)})`,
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
