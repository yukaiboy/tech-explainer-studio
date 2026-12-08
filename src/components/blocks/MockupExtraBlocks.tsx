import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 79. ide-inline-diff — 編輯器行內 AI 建議與接受氣泡
// ============================================================================
export const IdeInlineDiffScene: React.FC<{
  fileName: string;
  contextBefore: string;
  removedLine: string;
  suggestedLine: string;
  aiPromptNote: string;
  acceptLabel?: string;
  theme: ThemeTokens;
}> = ({
  fileName = 'src/service.ts',
  contextBefore,
  removedLine,
  suggestedLine,
  aiPromptNote,
  acceptLabel = 'Tab 接受建議',
  theme,
}) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const winIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });
  const diffPacing = getItemPacing(0, 3, { startRatio: 0.05, endRatio: 0.68 });
  const bubblePacing = getItemPacing(1, 3, { startRatio: 0.05, endRatio: 0.68 });
  const applyPacing = getItemPacing(2, 3, { startRatio: 0.05, endRatio: 0.68 });
  const accepted = isPreview ? false : !applyPacing.isPending;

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
        gap: 24,
      }}
    >
      <div
        style={{
          width: 1280,
          borderRadius: 22,
          background: '#0D1117',
          border: `2px solid ${accepted ? theme.success : theme.accentBorder}`,
          boxShadow: `${theme.shadowCard}, 0 0 36px ${accepted ? theme.successSoft : theme.accentSoft}`,
          overflow: 'hidden',
          opacity: winIn,
        }}
      >
        {/* 編輯器分頁列 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 24px',
            background: '#161B22',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <IconResolver name="code" size={20} color={theme.accentBright} />
            <span style={{ fontFamily: theme.fontMono, fontSize: 18, color: '#E6EDF3', fontWeight: 700 }}>
              {fileName}
            </span>
          </div>
          <span
            style={{
              padding: '4px 14px',
              borderRadius: 999,
              background: accepted ? theme.successSoft : theme.accentSoft,
              color: accepted ? theme.success : theme.accentBright,
              fontFamily: theme.fontMono,
              fontSize: 15,
              fontWeight: 900,
            }}
          >
            {accepted ? '✓ APPLIED' : 'AI INLINE SUGGESTION'}
          </span>
        </div>

        {/* 程式碼區 */}
        <div style={{ padding: '26px 32px', fontFamily: theme.fontMono, fontSize: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ color: '#8B949E', padding: '6px 14px' }}>{contextBefore}</div>

          {!accepted && (
            <div
              style={{
                padding: '10px 16px',
                borderRadius: 10,
                background: 'rgba(255, 77, 79, 0.16)',
                borderLeft: `4px solid ${theme.danger}`,
                color: '#FF9A9C',
                textDecoration: 'line-through',
                opacity: diffPacing.opacity,
                transform: `translateY(${interpolate(diffPacing.reveal, [0, 1], [10, 0])}px)`,
              }}
            >
              - {removedLine}
            </div>
          )}

          <div
            style={{
              padding: '12px 16px',
              borderRadius: 10,
              background: accepted ? 'rgba(92, 201, 50, 0.2)' : 'rgba(71, 168, 245, 0.18)',
              borderLeft: `4px solid ${accepted ? theme.success : theme.accentBright}`,
              color: accepted ? '#8DF57A' : '#A5D6FF',
              fontWeight: 700,
              opacity: diffPacing.opacity,
              transform: `translateY(${interpolate(diffPacing.reveal, [0, 1], [12, 0])}px) scale(${(accepted ? applyPacing.focusScale : diffPacing.focusScale).toFixed(4)})`,
              transformOrigin: 'left center',
            }}
          >
            + {suggestedLine}
          </div>

          {/* 行內 AI 說明與接受氣泡 */}
          <div
            style={{
              marginTop: 12,
              padding: '18px 24px',
              borderRadius: 16,
              background: '#1C2430',
              border: `${bubblePacing.isActive ? 2.5 : 1.5}px solid ${accepted ? theme.success : bubblePacing.isActive ? theme.accentBright : theme.accentBorder}`,
              boxShadow: bubblePacing.isActive ? `0 0 28px ${theme.accentSoft}` : undefined,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 20,
              opacity: bubblePacing.opacity,
              transform: `translateY(${interpolate(bubblePacing.reveal, [0, 1], [16, 0])}px) scale(${bubblePacing.focusScale.toFixed(4)})`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontFamily: theme.fontSans }}>
              <IconResolver name="wand" size={24} color={theme.accentBright} />
              <span style={{ fontSize: 20, color: '#E6EDF3', fontWeight: 700 }}>
                {aiPromptNote}
              </span>
            </div>

            <div
              style={{
                padding: '9px 22px',
                borderRadius: 12,
                background: accepted ? theme.success : theme.accent,
                color: '#FFFFFF',
                fontFamily: theme.fontMono,
                fontSize: 17,
                fontWeight: 900,
                whiteSpace: 'nowrap',
              }}
            >
              {accepted ? '已套用 ✓' : acceptLabel}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 80. toast-alert-stack — 多層系統狀態 Toast 堆疊
// ============================================================================
export interface ToastAlertItem {
  level: 'info' | 'success' | 'warn' | 'error';
  title: string;
  message: string;
  timestamp?: string;
}

export const ToastAlertStackScene: React.FC<{
  heading: string;
  toasts: ToastAlertItem[];
  theme: ThemeTokens;
}> = ({ heading, toasts = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeToasts = toasts.slice(0, 5);
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

  const levelMeta: Record<ToastAlertItem['level'], { color: string; bg: string; icon: IconName; label: string }> = {
    info: { color: theme.accentBright, bg: theme.accentSoft, icon: 'zap', label: 'INFO' },
    success: { color: theme.success, bg: theme.successSoft, icon: 'check', label: 'OK' },
    warn: { color: '#F5A623', bg: 'rgba(245, 166, 35, 0.16)', icon: 'alert', label: 'WARN' },
    error: { color: theme.danger, bg: theme.dangerSoft, icon: 'x', label: 'ERROR' },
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
        padding: '104px 96px 148px',
        gap: 24,
      }}
    >
      <div style={{ fontSize: 48, fontWeight: 900, color: theme.textPrimary, opacity: headIn }}>
        {heading}
      </div>

      <div style={{ width: 1080, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {safeToasts.map((t, idx) => {
          const meta = levelMeta[t.level] ?? levelMeta.info;
          const pacing = getItemPacing(idx, safeToasts.length);

          return (
            <div
              key={idx}
              style={{
                padding: '20px 26px',
                borderRadius: 18,
                background: theme.bgCardElevated,
                border: `${pacing.isActive ? 2.5 : 1.5}px solid ${meta.color}`,
                borderLeft: `8px solid ${meta.color}`,
                boxShadow: pacing.isActive
                  ? `0 0 32px ${meta.bg}, ${theme.shadowCard}`
                  : theme.shadowCard,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 20,
                opacity: pacing.opacity,
                transform: `translateX(${interpolate(pacing.reveal, [0, 1], [48, 0])}px) scale(${pacing.focusScale.toFixed(4)})`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    background: meta.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconResolver name={meta.icon} size={24} color={meta.color} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        padding: '2px 10px',
                        borderRadius: 999,
                        background: meta.bg,
                        color: meta.color,
                        fontFamily: theme.fontMono,
                        fontSize: 13,
                        fontWeight: 900,
                      }}
                    >
                      {meta.label}
                    </span>
                    <span style={{ fontSize: 23, fontWeight: 900, color: theme.textPrimary }}>
                      {t.title}
                    </span>
                  </div>
                  <div style={{ fontSize: 19, color: theme.textSecondary, marginTop: 4 }}>
                    {t.message}
                  </div>
                </div>
              </div>

              {t.timestamp && (
                <span style={{ fontFamily: theme.fontMono, fontSize: 16, color: theme.textMuted, whiteSpace: 'nowrap' }}>
                  {t.timestamp}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
