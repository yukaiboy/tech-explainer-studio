import React from 'react';
import { THEMES, THEME_OPTIONS, ThemeName } from '../../src/theme/tokens';

interface PreviewSettingsPanelProps {
  themeName: ThemeName;
  onThemeChange: (name: ThemeName) => void;
  showSubtitles: boolean;
  onShowSubtitlesChange: (value: boolean) => void;
  showBranding: boolean;
  onShowBrandingChange: (value: boolean) => void;
  showProgressBar: boolean;
  onShowProgressBarChange: (value: boolean) => void;
  enableSfx: boolean;
  onEnableSfxChange: (value: boolean) => void;
  bgmTrack: 'none' | 'tech-ambient' | 'upbeat-pulse';
  onBgmTrackChange: (track: 'none' | 'tech-ambient' | 'upbeat-pulse') => void;
  bgmVolume: number;
  onBgmVolumeChange: (vol: number) => void;
  channelName: string;
  onChannelNameChange: (value: string) => void;
}

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      fontSize: 11.5,
      fontWeight: 700,
      color: 'var(--text-muted)',
      letterSpacing: '0.06em',
      marginBottom: 7,
    }}
  >
    {children}
  </div>
);

const ToggleSwitch: React.FC<{ label: string; checked: boolean; onChange: (value: boolean) => void }> = ({
  label,
  checked,
  onChange,
}) => (
  <button
    type="button"
    className={`wb-switch ${checked ? 'on' : ''}`}
    onClick={() => onChange(!checked)}
    aria-pressed={checked}
  >
    <span className="wb-switch-track">
      <span className="wb-switch-thumb" />
    </span>
    {label}
  </button>
);

/** 播放器下方的預覽設定：配色主題（卡片）、畫面元素（開關）、頻道浮水印（輸入框）分區顯示 */
export const PreviewSettingsPanel: React.FC<PreviewSettingsPanelProps> = ({
  themeName,
  onThemeChange,
  showSubtitles,
  onShowSubtitlesChange,
  showBranding,
  onShowBrandingChange,
  showProgressBar,
  onShowProgressBarChange,
  enableSfx,
  onEnableSfxChange,
  bgmTrack,
  onBgmTrackChange,
  bgmVolume,
  onBgmVolumeChange,
  channelName,
  onChannelNameChange,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
    <div>
      <SectionLabel>配色主題</SectionLabel>
      <div className="wb-theme-grid">
        {THEME_OPTIONS.map(({ name, shortLabel }) => {
          const tokens = THEMES[name];
          return (
            <button
              key={name}
              type="button"
              className={`wb-theme-card ${themeName === name ? 'selected' : ''}`}
              onClick={() => onThemeChange(name)}
              title={tokens.label}
            >
              <span
                className="wb-theme-swatch"
                style={{
                  background: tokens.isLight
                    ? `linear-gradient(135deg, #FFFFFF 0%, #FFFFFF 45%, ${tokens.accent} 100%)`
                    : `linear-gradient(135deg, ${tokens.bgBase} 0%, ${tokens.bgGlow} 45%, ${tokens.accent} 100%)`,
                  border: tokens.isLight ? '1px solid rgba(255,255,255,0.45)' : undefined,
                }}
              />
              <span className="wb-theme-name">{shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>

    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
        gap: 12,
        alignItems: 'end',
      }}
    >
      <div>
        <SectionLabel>畫面元素</SectionLabel>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <ToggleSwitch label="字幕" checked={showSubtitles} onChange={onShowSubtitlesChange} />
          <ToggleSwitch label="角標" checked={showBranding} onChange={onShowBrandingChange} />
          <ToggleSwitch label="進度條" checked={showProgressBar} onChange={onShowProgressBarChange} />
          <ToggleSwitch label="音效" checked={enableSfx} onChange={onEnableSfxChange} />
        </div>
      </div>

      <div>
        <SectionLabel>頻道浮水印</SectionLabel>
        <input
          className="wb-input"
          value={channelName}
          onChange={(e) => onChannelNameChange(e.target.value)}
          placeholder="例如：YuKai AI影片"
          style={{ padding: '7px 11px' }}
        />
      </div>
    </div>

    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
        gap: 12,
        alignItems: 'center',
      }}
    >
      <div>
        <SectionLabel>🎵 背景音樂（BGM）</SectionLabel>
        <select
          className="wb-select"
          value={bgmTrack}
          onChange={(e) => onBgmTrackChange(e.target.value as 'none' | 'tech-ambient' | 'upbeat-pulse')}
          style={{ padding: '6px 10px', fontSize: 12.5 }}
        >
          <option value="none">🔇 無背景音樂</option>
          <option value="tech-ambient">🌊 柔和科技氛圍 (tech-ambient)</option>
          <option value="upbeat-pulse">⚡ 輕快節奏脈動 (upbeat-pulse)</option>
        </select>
      </div>

      <div>
        <SectionLabel>BGM 襯底音量（{Math.round(bgmVolume * 100)}%）</SectionLabel>
        <input
          type="range"
          min={0.02}
          max={0.35}
          step={0.02}
          value={bgmVolume}
          disabled={bgmTrack === 'none'}
          onChange={(e) => onBgmVolumeChange(parseFloat(e.target.value))}
          style={{ width: '100%', accentColor: '#ff9800', cursor: bgmTrack === 'none' ? 'not-allowed' : 'pointer' }}
        />
      </div>
    </div>
  </div>
);
