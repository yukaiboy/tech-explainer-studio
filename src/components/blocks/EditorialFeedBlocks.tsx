import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 21. chapter-spotlight — 巨型章節編號聚光燈破題卡
// ============================================================================
export const ChapterSpotlightScene: React.FC<{
  chapterNum: string;
  kicker?: string;
  title: string;
  subtitle?: string;
  tags?: string[];
  theme: ThemeTokens;
}> = ({ chapterNum = '01', kicker = 'CHAPTER FOCUS', title, subtitle, tags = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const pop = isPreview ? 1 : spring({ frame, fps, config: { damping: 15, stiffness: 120 } });
  const visibleTags = tags.slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        paddingBottom: 46,
      }}
    >
      {/* 背景巨型縷空編號 */}
      <div
        style={{
          position: 'absolute',
          fontSize: 310,
          fontWeight: 900,
          fontFamily: theme.fontMono,
          color: 'transparent',
          WebkitTextStroke: `3px ${theme.accentBorder}`,
          opacity: 0.28 * pop,
          transform: `scale(${interpolate(pop, [0, 1], [0.86, 1])})`,
          userSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {chapterNum}
      </div>

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          maxWidth: 1160,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 20,
          opacity: pop,
          transform: `translateY(${interpolate(pop, [0, 1], [24, 0])}px)`,
        }}
      >
        <span
          style={{
            padding: '7px 22px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 18,
            fontWeight: 900,
            letterSpacing: '0.14em',
          }}
        >
          {kicker} · {chapterNum}
        </span>

        <div style={{ fontSize: 64, fontWeight: 900, color: theme.textPrimary, lineHeight: 1.2 }}>
          {title}
        </div>

        {subtitle && (
          <div style={{ fontSize: 28, color: theme.textSecondary, maxWidth: 920 }}>{subtitle}</div>
        )}

        {visibleTags.length > 0 && (
          <div style={{ display: 'flex', gap: 14, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {visibleTags.map((tg, i) => {
              const pacing = getItemPacing(i, visibleTags.length, {
                startRatio: 0.14,
                endRatio: 0.72,
                damping: 15,
                stiffness: 145,
                activeScale: 1.06,
              });
              return (
                <span
                  key={i}
                  style={{
                    padding: '8px 20px',
                    borderRadius: 12,
                    background: pacing.isActive ? theme.accentSoft : theme.surfaceMuted,
                    border: `1.5px solid ${pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                    fontSize: 20,
                    fontWeight: 700,
                    color: pacing.isActive ? theme.accentBright : theme.textPrimary,
                    opacity: pacing.opacity,
                    transform: `translateY(${interpolate(pacing.reveal, [0, 1], [14, 0])}px) scale(${pacing.focusScale})`,
                  }}
                >
                  #{tg}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 22. split-headline — 左大標金句 ＋ 右側搶先看雙欄破題
// ============================================================================
export interface SplitPreviewPoint {
  title: string;
  desc: string;
  icon?: IconName;
}

export const SplitHeadlineScene: React.FC<{
  kicker?: string;
  headline: string;
  subheadline?: string;
  previews: SplitPreviewPoint[];
  theme: ThemeTokens;
}> = ({ kicker = 'OVERVIEW', headline, subheadline, previews, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();
  const leftIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 130 } });

  const safePreviews = (previews.length > 0 ? previews : [
    { title: '第一關鍵：架構解耦', desc: '消除單點效能瓶頸', icon: 'layers' as IconName },
    { title: '第二關鍵：即時觀測', desc: '秒級異常告警回饋', icon: 'zap' as IconName },
    { title: '第三關鍵：權限護欄', desc: '最小權限安全執行', icon: 'shield' as IconName },
  ]).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        paddingBottom: 44,
      }}
    >
      <div style={{ width: 1280, display: 'grid', gridTemplateColumns: '1.05fr 1fr', gap: 48, alignItems: 'center' }}>
        <div
          style={{
            opacity: leftIn,
            transform: `translateX(${interpolate(leftIn, [0, 1], [-28, 0])}px)`,
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <span style={{ fontFamily: theme.fontMono, fontSize: 18, fontWeight: 900, color: theme.accentBright, letterSpacing: '0.14em' }}>
            ▎{kicker}
          </span>
          <div style={{ fontSize: 52, fontWeight: 900, color: theme.textPrimary, lineHeight: 1.22 }}>
            {headline}
          </div>
          {subheadline && (
            <div style={{ fontSize: 24, color: theme.textSecondary, lineHeight: 1.5 }}>{subheadline}</div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {safePreviews.map((p, idx) => {
            const pacing = getItemPacing(idx, safePreviews.length, {
              startRatio: 0.08,
              endRatio: 0.76,
              damping: 15,
              stiffness: 135,
              activeScale: 1.03,
            });
            const itemIn = pacing.reveal;
            return (
              <div
                key={idx}
                style={{
                  opacity: pacing.opacity,
                  transform: `translateX(${interpolate(itemIn, [0, 1], [28, 0])}px) scale(${pacing.focusScale})`,
                  background: pacing.isActive ? theme.bgCardElevated : theme.bgCard,
                  border: `1.5px solid ${pacing.isActive ? theme.accentBright : idx === 0 ? theme.accentBorder : theme.borderSubtle}`,
                  boxShadow: pacing.isActive ? `0 12px 32px ${theme.accentSoft}` : 'none',
                  borderRadius: 18,
                  padding: '18px 24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: theme.accentSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconResolver name={p.icon || 'star'} size={24} color={theme.accentBright} />
                </div>
                <div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: theme.textPrimary }}>{p.title}</div>
                  <div style={{ fontSize: 18, color: theme.textMuted, marginTop: 3 }}>{p.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 23. warning-pitfall — 踩坑警報與正確解法卡
// ============================================================================
export const WarningPitfallScene: React.FC<{
  heading?: string;
  pitfallTitle: string;
  pitfallDesc: string;
  fixTitle: string;
  fixDesc: string;
  tipBadge?: string;
  theme: ThemeTokens;
}> = ({ heading = '常見踩坑誤區與最佳解法', pitfallTitle, pitfallDesc, fixTitle, fixDesc, tipBadge = 'PRO TIP', theme }) => {
  const { getItemPacing } = useBeatPacing();
  const topPacing = getItemPacing(0, 2, {
    startRatio: 0.05,
    endRatio: 0.48,
    damping: 15,
    stiffness: 130,
    activeScale: 1.025,
  });
  const botPacing = getItemPacing(1, 2, {
    startRatio: 0.05,
    endRatio: 0.48,
    damping: 15,
    stiffness: 130,
    activeScale: 1.025,
  });
  const topIn = topPacing.reveal;
  const botIn = botPacing.reveal;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        paddingBottom: 44,
      }}
    >
      {heading && <div style={{ fontSize: 40, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>}

      <div style={{ width: 1180, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* 踩坑紅卡 */}
        <div
          style={{
            opacity: topPacing.opacity,
            transform: `translateY(${interpolate(topIn, [0, 1], [-18, 0])}px) scale(${topPacing.focusScale})`,
            background: theme.dangerSoft,
            border: `2px solid ${theme.danger}`,
            boxShadow: topPacing.isActive ? `0 14px 36px ${theme.dangerSoft}` : 'none',
            borderRadius: 22,
            padding: '26px 34px',
            display: 'flex',
            alignItems: 'center',
            gap: 24,
          }}
        >
          <div style={{ width: 62, height: 62, borderRadius: 16, background: theme.isLight ? theme.dangerSoft : 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <IconResolver name="alert" size={34} color={theme.danger} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, fontFamily: theme.fontMono, color: theme.danger }}>⚠ PITFALL 常見地雷</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: theme.textPrimary, marginTop: 4 }}>{pitfallTitle}</div>
            <div style={{ fontSize: 20, color: theme.textSecondary, marginTop: 6 }}>{pitfallDesc}</div>
          </div>
        </div>

        {/* 正解亮卡 */}
        <div
          style={{
            opacity: botPacing.opacity,
            transform: `translateY(${interpolate(botIn, [0, 1], [18, 0])}px) scale(${botPacing.focusScale})`,
            background: theme.bgCardElevated,
            border: `2.5px solid ${theme.success}`,
            borderRadius: 22,
            padding: '26px 34px',
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            boxShadow: botPacing.isActive
              ? `${theme.shadowCard}, 0 0 34px ${theme.successSoft}`
              : theme.shadowCard,
          }}
        >
          <div style={{ width: 62, height: 62, borderRadius: 16, background: theme.successSoft, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <IconResolver name="check" size={34} color={theme.success} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 16, fontWeight: 900, fontFamily: theme.fontMono, color: theme.success }}>✓ SOLUTION {tipBadge}</div>
            <div style={{ fontSize: 28, fontWeight: 900, color: theme.textPrimary, marginTop: 4 }}>{fixTitle}</div>
            <div style={{ fontSize: 20, color: theme.textSecondary, marginTop: 6 }}>{fixDesc}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 24. key-takeaways — 片尾編號精華總結清單卡
// ============================================================================
export interface TakeawayRowItem {
  title: string;
  desc: string;
}

export const KeyTakeawaysScene: React.FC<{
  heading: string;
  badge?: string;
  takeaways: TakeawayRowItem[];
  theme: ThemeTokens;
}> = ({ heading, badge = 'SUMMARY TAKEAWAYS', takeaways, theme }) => {
  const { getItemPacing } = useBeatPacing();

  const safeList = (takeaways.length > 0 ? takeaways : [
    { title: '先量測再優化', desc: '透過指標鎖定真正的系統瓶頸' },
    { title: '標準化介面契約', desc: '讓模組與模型皆可無痛替換升級' },
    { title: '內建離線與權限備援', desc: '確保關鍵產線在無外網環境穩定運行' },
  ]).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        paddingBottom: 44,
      }}
    >
      <span
        style={{
          padding: '5px 18px',
          borderRadius: 999,
          background: theme.accentSoft,
          color: theme.accentBright,
          fontFamily: theme.fontMono,
          fontSize: 16,
          fontWeight: 900,
          letterSpacing: '0.12em',
        }}
      >
        {badge}
      </span>
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 1180, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {safeList.map((item, idx) => {
          const pacing = getItemPacing(idx, safeList.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 15,
            stiffness: 135,
            activeScale: 1.025,
          });
          const pop = pacing.reveal;
          return (
            <div
              key={idx}
              style={{
                opacity: pacing.opacity,
                transform: `translateX(${interpolate(pop, [0, 1], [-26, 0])}px) scale(${pacing.focusScale})`,
                background: pacing.isActive ? theme.bgCardElevated : theme.bgCard,
                border: `1.5px solid ${pacing.isActive ? theme.accentBright : idx === 0 ? theme.accentBorder : theme.borderSubtle}`,
                boxShadow: pacing.isActive ? `0 12px 32px ${theme.accentSoft}` : 'none',
                borderRadius: 18,
                padding: '18px 28px',
                display: 'flex',
                alignItems: 'center',
                gap: 24,
              }}
            >
              <span
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 14,
                  background: theme.accent,
                  color: theme.textOnAccent,
                  fontFamily: theme.fontMono,
                  fontSize: 24,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                0{idx + 1}
              </span>
              <div>
                <div style={{ fontSize: 24, fontWeight: 900, color: theme.textPrimary }}>{item.title}</div>
                <div style={{ fontSize: 19, color: theme.textSecondary, marginTop: 3 }}>{item.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 25. notification-feed — 即時告警推播通知堆疊卡
// ============================================================================
export interface NotificationToastItem {
  time: string;
  title: string;
  body: string;
  urgent?: boolean;
  icon?: IconName;
}

export const NotificationFeedScene: React.FC<{
  heading: string;
  channelLabel?: string;
  notifications: NotificationToastItem[];
  theme: ThemeTokens;
}> = ({ heading, channelLabel = '即時戰情推播中心', notifications, theme }) => {
  const { getItemPacing } = useBeatPacing();

  const safeNotes = (notifications.length > 0 ? notifications : [
    { time: '剛剛', title: '站點 #A2 溫度偏移預警', body: '已自動啟動降載保護並通知值班工程師', urgent: true, icon: 'alert' as IconName },
    { time: '1 分鐘前', title: '每日良率報表已產出', body: '全廠平均良率 99.2%，較昨日提升 0.6%', icon: 'check' as IconName },
    { time: '3 分鐘前', title: '排程任務批次同步完成', body: '共更新 18 條產線看板指標', icon: 'zap' as IconName },
  ]).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        paddingBottom: 44,
      }}
    >
      <div style={{ fontSize: 42, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>

      <div style={{ width: 980, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontSize: 17, fontFamily: theme.fontMono, color: theme.accentBright, fontWeight: 800, paddingLeft: 8 }}>
          🔔 {channelLabel}
        </div>
        {safeNotes.map((nt, idx) => {
          const pacing = getItemPacing(idx, safeNotes.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 14,
            stiffness: 140,
            activeScale: 1.03,
          });
          const pop = pacing.reveal;
          return (
            <div
              key={idx}
              style={{
                opacity: pacing.opacity,
                transform: `translateY(${interpolate(pop, [0, 1], [24, 0])}px) scale(${interpolate(pop, [0, 1], [0.96, 1]) * pacing.focusScale})`,
                background: nt.urgent || pacing.isActive ? theme.bgCardElevated : theme.bgCard,
                border: `2px solid ${nt.urgent ? theme.danger : pacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                borderRadius: 20,
                padding: '18px 24px',
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                boxShadow: pacing.isActive
                  ? `${theme.shadowCard}, 0 0 28px ${nt.urgent ? theme.dangerSoft : theme.accentSoft}`
                  : theme.shadowCard,
              }}
            >
              <div
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 14,
                  background: nt.urgent ? theme.dangerSoft : theme.accentSoft,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconResolver
                  name={nt.icon || (nt.urgent ? 'alert' : 'zap')}
                  size={26}
                  color={nt.urgent ? theme.danger : theme.accentBright}
                />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 22, fontWeight: 900, color: theme.textPrimary }}>{nt.title}</span>
                  <span style={{ fontSize: 16, fontFamily: theme.fontMono, color: theme.textMuted }}>{nt.time}</span>
                </div>
                <div style={{ fontSize: 18.5, color: theme.textSecondary, marginTop: 4 }}>{nt.body}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
