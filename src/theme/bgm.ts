export const BGM_TRACK_IDS = [
  'none',
  'tech-ambient',
  'upbeat-pulse',
  'lofi-chill',
  'corporate-clean',
  'cinematic-tension',
  'synthwave-drive',
  'minimal-piano',
  'arcade-chiptune',
] as const;

export type BgmTrackId = (typeof BGM_TRACK_IDS)[number];

export const BGM_TRACK_OPTIONS: Array<{ id: BgmTrackId; label: string }> = [
  { id: 'none', label: '🔇 無背景音樂' },
  { id: 'tech-ambient', label: '🌊 柔和科技氛圍 (tech-ambient)' },
  { id: 'upbeat-pulse', label: '⚡ 輕快節奏脈動 (upbeat-pulse)' },
  { id: 'lofi-chill', label: '☕ Lo-Fi 輕鬆微醺 (lofi-chill)' },
  { id: 'corporate-clean', label: '🏢 企業簡報穩重 (corporate-clean)' },
  { id: 'cinematic-tension', label: '🎬 電影懸疑張力 (cinematic-tension)' },
  { id: 'synthwave-drive', label: '🌃 極客合成器 (synthwave-drive)' },
  { id: 'minimal-piano', label: '🎹 極簡專注鋼琴 (minimal-piano)' },
  { id: 'arcade-chiptune', label: '👾 輕快 8-bit 晶片 (arcade-chiptune)' },
];
