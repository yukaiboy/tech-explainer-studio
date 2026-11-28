export type ThemeName = 'amber' | 'cyber' | 'emerald';

export interface ThemeTokens {
  name: ThemeName;
  label: string;
  bgBase: string;
  bgGlow: string;
  bgCard: string;
  bgCardElevated: string;
  gridLine: string;
  accent: string;
  accentBright: string;
  accentSoft: string;
  accentBorder: string;
  particleColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  fontSans: string;
  fontMono: string;
}

const FONT_SANS =
  "'Microsoft JhengHei UI', 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans TC', system-ui, -apple-system, sans-serif";
const FONT_MONO =
  "'Cascadia Code', 'JetBrains Mono', 'Consolas', 'Courier New', monospace";

export const THEMES: Record<ThemeName, ThemeTokens> = {
  amber: {
    name: 'amber',
    label: '暗黑暖橘網格（經典同款）',
    bgBase: '#0C0907',
    bgGlow: '#2B1A0C',
    bgCard: 'rgba(24, 18, 14, 0.88)',
    bgCardElevated: 'rgba(36, 26, 19, 0.95)',
    gridLine: 'rgba(255, 180, 90, 0.055)',
    accent: '#FF9800',
    accentBright: '#FFB74D',
    accentSoft: 'rgba(255, 152, 0, 0.16)',
    accentBorder: 'rgba(255, 167, 38, 0.48)',
    particleColor: 'rgba(255, 183, 77, 0.45)',
    textPrimary: '#FFFDF9',
    textSecondary: '#E2D9CE',
    textMuted: '#9E9082',
    danger: '#FF5C77',
    dangerSoft: 'rgba(255, 92, 119, 0.14)',
    success: '#4ADE80',
    successSoft: 'rgba(74, 222, 128, 0.15)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
  cyber: {
    name: 'cyber',
    label: '極客電光藍',
    bgBase: '#060A12',
    bgGlow: '#0D213F',
    bgCard: 'rgba(13, 20, 34, 0.88)',
    bgCardElevated: 'rgba(20, 31, 52, 0.95)',
    gridLine: 'rgba(56, 189, 248, 0.06)',
    accent: '#0EA5E9',
    accentBright: '#38BDF8',
    accentSoft: 'rgba(14, 165, 233, 0.16)',
    accentBorder: 'rgba(56, 189, 248, 0.48)',
    particleColor: 'rgba(125, 211, 252, 0.45)',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    textMuted: '#64748B',
    danger: '#FB7185',
    dangerSoft: 'rgba(251, 113, 133, 0.14)',
    success: '#34D399',
    successSoft: 'rgba(52, 211, 153, 0.15)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
  emerald: {
    name: 'emerald',
    label: '翡翠駭客綠',
    bgBase: '#050E0A',
    bgGlow: '#0B291C',
    bgCard: 'rgba(11, 24, 18, 0.88)',
    bgCardElevated: 'rgba(17, 36, 27, 0.95)',
    gridLine: 'rgba(52, 211, 153, 0.06)',
    accent: '#10B981',
    accentBright: '#34D399',
    accentSoft: 'rgba(16, 185, 129, 0.16)',
    accentBorder: 'rgba(52, 211, 153, 0.48)',
    particleColor: 'rgba(110, 231, 183, 0.45)',
    textPrimary: '#F0FDF4',
    textSecondary: '#D1FAE5',
    textMuted: '#6EE7B7',
    danger: '#F87171',
    dangerSoft: 'rgba(248, 113, 113, 0.14)',
    success: '#4ADE80',
    successSoft: 'rgba(74, 222, 128, 0.15)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
};
