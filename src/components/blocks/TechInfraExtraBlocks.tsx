import React from 'react';
import { interpolate, spring } from 'remotion';
import { ThemeTokens } from '../../theme/tokens';
import { useBeatPacing } from '../BeatPacingContext';
import { IconName, IconResolver } from '../IconResolver';

// ============================================================================
// 70. json-payload-inspector — 巢狀 JSON 欄位高亮剖析器
// ============================================================================
export interface JsonFieldItem {
  keyPath: string;
  valuePreview: string;
  annotation?: string;
  highlight?: boolean;
  depth?: number;
}

export const JsonPayloadInspectorScene: React.FC<{
  heading: string;
  endpointBadge?: string;
  fields: JsonFieldItem[];
  theme: ThemeTokens;
}> = ({ heading, endpointBadge = 'application/json', fields = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeFields = fields.slice(0, 7);
  const winIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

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
        gap: 22,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, opacity: winIn }}>
        <div style={{ fontSize: 44, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
        <span
          style={{
            padding: '5px 16px',
            borderRadius: 999,
            background: theme.accentSoft,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 16,
            fontWeight: 800,
          }}
        >
          {endpointBadge}
        </span>
      </div>

      <div
        style={{
          width: 1300,
          borderRadius: 22,
          background: '#0D1117',
          border: `1.5px solid ${theme.accentBorder}`,
          boxShadow: theme.shadowCard,
          padding: '24px 30px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          fontFamily: theme.fontMono,
          opacity: winIn,
        }}
      >
        <div style={{ color: '#8B949E', fontSize: 20 }}>{'{'}</div>
        {safeFields.map((f, idx) => {
          const rPacing = getItemPacing(idx, safeFields.length, {
            startRatio: 0.06,
            endRatio: 0.78,
            damping: 16,
            stiffness: 160,
            activeScale: 1.02,
            pastOpacity: 0.88,
          });
          const indent = Math.max(0, Math.min(3, f.depth ?? 0)) * 28 + 20;
          const isLit = rPacing.isActive || Boolean(f.highlight);

          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 18px',
                paddingLeft: indent,
                borderRadius: 12,
                background: rPacing.isActive
                  ? 'rgba(71, 168, 245, 0.22)'
                  : f.highlight
                    ? 'rgba(71, 168, 245, 0.14)'
                    : 'rgba(255,255,255,0.03)',
                borderLeft: `4px solid ${isLit ? theme.accentBright : 'transparent'}`,
                boxShadow: rPacing.isActive
                  ? `0 0 0 1.5px ${theme.accentBright}, 0 6px 20px ${theme.accentSoft}`
                  : 'none',
                opacity: rPacing.opacity,
                transform: `translateX(${interpolate(rPacing.reveal, [0, 1], [-16, 0])}px) scale(${rPacing.focusScale})`,
              }}
            >
              <div style={{ fontSize: 21 }}>
                <span style={{ color: '#79C0FF', fontWeight: 800 }}>"{f.keyPath}"</span>
                <span style={{ color: '#8B949E' }}>: </span>
                <span style={{ color: f.highlight ? '#7EE787' : '#FFA657', fontWeight: 700 }}>
                  {f.valuePreview}
                </span>
              </div>
              {f.annotation && (
                <span
                  style={{
                    fontFamily: theme.fontSans,
                    fontSize: 17,
                    fontWeight: 700,
                    color: f.highlight ? '#FFFFFF' : '#9EA8B3',
                    background: f.highlight ? theme.accent : 'rgba(255,255,255,0.08)',
                    padding: '4px 14px',
                    borderRadius: 999,
                  }}
                >
                  {f.annotation}
                </span>
              )}
            </div>
          );
        })}
        <div style={{ color: '#8B949E', fontSize: 20 }}>{'}'}</div>
      </div>
    </div>
  );
};

// ============================================================================
// 71. dns-tls-handshake — 網路請求握手多跳圖
// ============================================================================
export interface HandshakeHopItem {
  stepName: string;
  fromNode: string;
  toNode: string;
  latencyLabel: string;
  highlight?: boolean;
}

export const DnsTlsHandshakeScene: React.FC<{
  heading: string;
  hops: HandshakeHopItem[];
  totalLatencyBadge?: string;
  theme: ThemeTokens;
}> = ({ heading, hops = [], totalLatencyBadge, theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeHops = hops.slice(0, 5);
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: headIn }}>
        <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
        {totalLatencyBadge && (
          <span
            style={{
              padding: '6px 18px',
              borderRadius: 999,
              background: theme.successSoft,
              color: theme.success,
              fontFamily: theme.fontMono,
              fontSize: 18,
              fontWeight: 900,
            }}
          >
            {totalLatencyBadge}
          </span>
        )}
      </div>

      <div style={{ width: 1280, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {safeHops.map((hop, idx) => {
          const hPacing = getItemPacing(idx, safeHops.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 15,
            stiffness: 150,
            activeScale: 1.025,
            pastOpacity: 0.9,
          });
          const isLit = hPacing.isActive || Boolean(hop.highlight);
          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '210px 1fr 210px 140px',
                alignItems: 'center',
                gap: 18,
                padding: '18px 24px',
                borderRadius: 18,
                background: isLit ? theme.bgCardElevated : theme.bgCard,
                border: `${hPacing.isActive ? 2 : 1.5}px solid ${hPacing.isActive ? theme.accentBright : hop.highlight ? theme.accentBorder : theme.borderSubtle}`,
                boxShadow: hPacing.isActive ? `0 12px 34px ${theme.accentSoft}` : theme.shadowCard,
                opacity: hPacing.opacity,
                transform: `translateY(${interpolate(hPacing.reveal, [0, 1], [18, 0])}px) scale(${hPacing.focusScale})`,
              }}
            >
              <div style={{ fontSize: 21, fontWeight: 800, color: theme.textPrimary }}>
                {hop.fromNode}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontFamily: theme.fontMono,
                    fontSize: 18,
                    fontWeight: 800,
                    color: isLit ? theme.accentBright : theme.textSecondary,
                  }}
                >
                  {hop.stepName}
                </span>
                <div style={{ width: '100%', height: 4, borderRadius: 999, background: theme.surfaceMuted, overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${hPacing.reveal * 100}%`,
                      height: '100%',
                      background: isLit ? theme.accentBright : theme.success,
                    }}
                  />
                </div>
              </div>

              <div style={{ fontSize: 21, fontWeight: 800, color: theme.textPrimary, textAlign: 'right' }}>
                {hop.toNode}
              </div>

              <div
                style={{
                  textAlign: 'right',
                  fontFamily: theme.fontMono,
                  fontSize: 20,
                  fontWeight: 900,
                  color: theme.accentBright,
                }}
              >
                {hop.latencyLabel}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 72. memory-heap-layout — 記憶體堆疊／快取分層
// ============================================================================
export interface MemoryTierItem {
  tierName: string;
  capacityLabel: string;
  speedLabel: string;
  usagePct: number; // 10 ~ 100
  highlight?: boolean;
}

export const MemoryHeapLayoutScene: React.FC<{
  heading: string;
  tiers: MemoryTierItem[];
  theme: ThemeTokens;
}> = ({ heading, tiers = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeTiers = tiers.slice(0, 5);
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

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

      <div style={{ width: 1260, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {safeTiers.map((tier, idx) => {
          const tPacing = getItemPacing(idx, safeTiers.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 15,
            stiffness: 150,
            activeScale: 1.025,
            pastOpacity: 0.9,
          });
          const pct = Math.max(12, Math.min(100, tier.usagePct)) * tPacing.reveal;
          const isLit = tPacing.isActive || Boolean(tier.highlight);

          return (
            <div
              key={idx}
              style={{
                display: 'grid',
                gridTemplateColumns: '260px 1fr 200px',
                alignItems: 'center',
                gap: 24,
                padding: '20px 28px',
                borderRadius: 20,
                background: isLit ? theme.bgCardElevated : theme.bgCard,
                border: `2px solid ${tPacing.isActive ? theme.accentBright : tier.highlight ? theme.accentBorder : theme.borderSubtle}`,
                boxShadow: tPacing.isActive ? `0 14px 36px ${theme.accentSoft}` : theme.shadowCard,
                opacity: tPacing.opacity,
                transform: `translateY(${interpolate(tPacing.reveal, [0, 1], [14, 0])}px) scale(${tPacing.focusScale})`,
              }}
            >
              <div>
                <div style={{ fontSize: 24, fontWeight: 900, color: theme.textPrimary }}>
                  {tier.tierName}
                </div>
                <div style={{ fontFamily: theme.fontMono, fontSize: 16, color: theme.textMuted }}>
                  {tier.capacityLabel}
                </div>
              </div>

              <div
                style={{
                  height: 36,
                  borderRadius: 10,
                  background: theme.surfaceMuted,
                  overflow: 'hidden',
                  padding: 4,
                }}
              >
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    borderRadius: 8,
                    background: tier.highlight
                      ? `linear-gradient(90deg, ${theme.accent}, ${theme.accentBright})`
                      : `linear-gradient(90deg, ${theme.success}AA, ${theme.success})`,
                  }}
                />
              </div>

              <div
                style={{
                  textAlign: 'right',
                  fontFamily: theme.fontMono,
                  fontSize: 22,
                  fontWeight: 900,
                  color: tier.highlight ? theme.accentBright : theme.success,
                }}
              >
                {tier.speedLabel}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 73. docker-compose-stack — 容器微服務拓撲卡
// ============================================================================
export interface DockerServiceItem {
  name: string;
  image: string;
  port: string;
  icon: IconName;
  dependsOn?: string;
}

export const DockerComposeStackScene: React.FC<{
  heading: string;
  networkLabel?: string;
  services: DockerServiceItem[];
  theme: ThemeTokens;
}> = ({ heading, networkLabel = 'bridge: app-network', services = [], theme }) => {
  const { frame, fps, isPreview, getItemPacing } = useBeatPacing();

  const safeServices = services.slice(0, 6);
  const headIn = isPreview ? 1 : spring({ frame, fps, config: { damping: 16, stiffness: 135 } });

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
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, opacity: headIn }}>
        <div style={{ fontSize: 46, fontWeight: 900, color: theme.textPrimary }}>{heading}</div>
        <span
          style={{
            padding: '6px 16px',
            borderRadius: 999,
            background: theme.accentSoft,
            border: `1.5px solid ${theme.accentBorder}`,
            color: theme.accentBright,
            fontFamily: theme.fontMono,
            fontSize: 17,
            fontWeight: 800,
          }}
        >
          {networkLabel}
        </span>
      </div>

      <div
        style={{
          width: 1340,
          padding: '28px',
          borderRadius: 24,
          border: `2px dashed ${theme.accentBorder}`,
          background: theme.surfaceMuted,
          display: 'grid',
          gridTemplateColumns: `repeat(${safeServices.length <= 4 ? 2 : 3}, 1fr)`,
          gap: 20,
        }}
      >
        {safeServices.map((svc, idx) => {
          const sPacing = getItemPacing(idx, safeServices.length, {
            startRatio: 0.06,
            endRatio: 0.76,
            damping: 14,
            stiffness: 155,
            activeScale: 1.035,
            pastOpacity: 0.9,
          });

          return (
            <div
              key={idx}
              style={{
                padding: '22px 24px',
                borderRadius: 18,
                background: theme.bgCardElevated,
                border: `${sPacing.isActive ? 2 : 1.5}px solid ${sPacing.isActive ? theme.accentBright : theme.borderSubtle}`,
                boxShadow: sPacing.isActive ? `0 14px 36px ${theme.accentSoft}` : theme.shadowCard,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                opacity: sPacing.opacity,
                transform: `scale(${interpolate(sPacing.reveal, [0, 1], [0.9, 1]) * sPacing.focusScale})`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <IconResolver name={svc.icon} size={26} color={theme.accentBright} />
                  <span style={{ fontFamily: theme.fontMono, fontSize: 23, fontWeight: 900, color: theme.textPrimary }}>
                    {svc.name}
                  </span>
                </div>
                <span
                  style={{
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: theme.successSoft,
                    color: theme.success,
                    fontFamily: theme.fontMono,
                    fontSize: 15,
                    fontWeight: 800,
                  }}
                >
                  :{svc.port}
                </span>
              </div>

              <div style={{ fontFamily: theme.fontMono, fontSize: 16, color: theme.textSecondary }}>
                image: {svc.image}
              </div>

              {svc.dependsOn && (
                <div style={{ fontFamily: theme.fontMono, fontSize: 15, color: theme.textMuted }}>
                  depends_on → {svc.dependsOn}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
