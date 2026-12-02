/** 背景圖樣類型：網格、點陣、極細斜線、掃描線、純色 */
export type ThemePattern = 'grid' | 'dots' | 'diagonal' | 'scanline' | 'plain';

/** 舞台版型風格：預設科技舞台風、群創 16:9 簡報內頁版型 */
export type ThemeLayoutVariant = 'default' | 'innolux';

export interface ThemeTokens {
  name: string;
  label: string;
  shortLabel: string;
  isLight: boolean;
  layoutVariant: ThemeLayoutVariant;
  pattern: ThemePattern;
  bgBase: string;
  bgGlow: string;
  bgCard: string;
  bgCardElevated: string;
  surfaceMuted: string;
  borderSubtle: string;
  shadowCard: string;
  gridLine: string;
  accent: string;
  accentBright: string;
  accentSoft: string;
  accentBorder: string;
  textOnAccent: string;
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

const DARK_SURFACE_DEFAULTS = {
  isLight: false,
  layoutVariant: 'default' as ThemeLayoutVariant,
  surfaceMuted: 'rgba(255, 255, 255, 0.06)',
  borderSubtle: 'rgba(255, 255, 255, 0.13)',
  shadowCard: '0 20px 52px rgba(0, 0, 0, 0.48)',
  textOnAccent: '#110B05',
};

export const THEMES = {
  innoluxDark: {
    name: 'innoluxDark',
    label: '群創光電企業識別（黑底簡報版）',
    shortLabel: '群創深色 INX Dark',
    isLight: false,
    layoutVariant: 'innolux',
    pattern: 'plain',
    bgBase: '#03070E',
    bgGlow: '#0B2E56',
    bgCard: 'rgba(9, 20, 36, 0.88)',
    bgCardElevated: 'rgba(14, 33, 58, 0.95)',
    surfaceMuted: 'rgba(194, 194, 194, 0.07)',
    borderSubtle: 'rgba(194, 194, 194, 0.16)',
    shadowCard: '0 20px 52px rgba(0, 0, 0, 0.54)',
    gridLine: 'rgba(25, 101, 162, 0.14)',
    accent: '#1965A2',       // 官方標準藍 RGB(25, 101, 162)
    accentBright: '#47A8F5', // 提亮光電藍，確保深底文字與進度高亮清晰
    accentSoft: 'rgba(25, 101, 162, 0.24)',
    accentBorder: 'rgba(71, 168, 245, 0.52)',
    textOnAccent: '#FFFFFF',
    particleColor: 'rgba(71, 168, 245, 0.32)',
    textPrimary: '#FFFFFF',
    textSecondary: '#DCE6F0',
    textMuted: '#9EA8B3',
    danger: '#FF4D4F',       // 對應群創紅 RGB(245, 0, 2) 黑底提亮可讀色
    dangerSoft: 'rgba(245, 0, 2, 0.16)',
    success: '#5CC932',      // 對應群創綠 RGB(70, 156, 35) 黑底提亮可讀色
    successSoft: 'rgba(70, 156, 35, 0.18)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
  innoluxLight: {
    name: 'innoluxLight',
    label: '群創光電企業識別（白底一般簡報版）',
    shortLabel: '群創淺色 INX Light',
    isLight: true,
    layoutVariant: 'innolux',
    pattern: 'plain',
    bgBase: '#FFFFFF',
    bgGlow: '#D8ECFF',
    bgCard: 'rgba(255, 255, 255, 0.94)',
    bgCardElevated: '#F2F7FC',
    surfaceMuted: 'rgba(25, 101, 162, 0.065)',
    borderSubtle: 'rgba(82, 80, 81, 0.18)', // 官方深冷灰 RGB(82, 80, 81) 衍生邊框
    shadowCard: '0 14px 36px rgba(25, 65, 110, 0.09), 0 2px 8px rgba(0, 0, 0, 0.04)',
    gridLine: 'rgba(25, 101, 162, 0.08)',
    accent: '#1965A2',       // 官方標準藍 RGB(25, 101, 162)
    accentBright: '#1965A2', // 白底直接採用純正群創藍高對比強調
    accentSoft: 'rgba(25, 101, 162, 0.11)',
    accentBorder: 'rgba(25, 101, 162, 0.46)',
    textOnAccent: '#FFFFFF',
    particleColor: 'rgba(25, 101, 162, 0.16)',
    textPrimary: '#16212E',
    textSecondary: '#525051', // 官方輔助深冷灰 RGB(82, 80, 81)
    textMuted: '#7A7D82',
    danger: '#F50002',        // 官方標準紅 RGB(245, 0, 2)
    dangerSoft: 'rgba(245, 0, 2, 0.09)',
    success: '#469C23',       // 官方標準綠 RGB(70, 156, 35)
    successSoft: 'rgba(70, 156, 35, 0.11)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
  amber: {
    ...DARK_SURFACE_DEFAULTS,
    name: 'amber',
    label: '暗黑暖橘網格（經典同款）',
    shortLabel: '暖橘 Amber',
    pattern: 'grid',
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
    ...DARK_SURFACE_DEFAULTS,
    name: 'cyber',
    label: '極客電光藍',
    shortLabel: '電光藍 Cyber',
    pattern: 'grid',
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
    ...DARK_SURFACE_DEFAULTS,
    name: 'emerald',
    label: '翡翠駭客綠',
    shortLabel: '駭客綠 Emerald',
    pattern: 'grid',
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
  violet: {
    ...DARK_SURFACE_DEFAULTS,
    name: 'violet',
    label: '紫羅蘭點陣（科技設計稿風）',
    shortLabel: '紫羅蘭 Violet',
    pattern: 'dots',
    bgBase: '#0B0712',
    bgGlow: '#2A1747',
    bgCard: 'rgba(22, 16, 34, 0.88)',
    bgCardElevated: 'rgba(34, 24, 50, 0.95)',
    gridLine: 'rgba(192, 132, 252, 0.22)',
    accent: '#A855F7',
    accentBright: '#C084FC',
    accentSoft: 'rgba(168, 85, 247, 0.16)',
    accentBorder: 'rgba(192, 132, 252, 0.48)',
    particleColor: 'rgba(216, 180, 254, 0.45)',
    textPrimary: '#FAF5FF',
    textSecondary: '#E9D5FF',
    textMuted: '#A18AB8',
    danger: '#FB7185',
    dangerSoft: 'rgba(251, 113, 133, 0.14)',
    success: '#4ADE80',
    successSoft: 'rgba(74, 222, 128, 0.15)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
  mono: {
    ...DARK_SURFACE_DEFAULTS,
    name: 'mono',
    label: '極簡黑白（無背景圖樣，適合正式簡報）',
    shortLabel: '極簡黑白 Mono',
    pattern: 'plain',
    bgBase: '#0A0A0A',
    bgGlow: '#1C1C1C',
    bgCard: 'rgba(24, 24, 24, 0.9)',
    bgCardElevated: 'rgba(38, 38, 38, 0.95)',
    gridLine: 'rgba(255, 255, 255, 0.05)',
    accent: '#E5E5E5',
    accentBright: '#FFFFFF',
    accentSoft: 'rgba(255, 255, 255, 0.12)',
    accentBorder: 'rgba(255, 255, 255, 0.4)',
    particleColor: 'rgba(255, 255, 255, 0.3)',
    textPrimary: '#FAFAFA',
    textSecondary: '#D4D4D4',
    textMuted: '#8A8A8A',
    danger: '#F87171',
    dangerSoft: 'rgba(248, 113, 113, 0.14)',
    success: '#4ADE80',
    successSoft: 'rgba(74, 222, 128, 0.15)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
  magenta: {
    ...DARK_SURFACE_DEFAULTS,
    name: 'magenta',
    label: '霓虹洋紅掃描線（復古 CRT 風）',
    shortLabel: '霓虹洋紅 Magenta',
    pattern: 'scanline',
    bgBase: '#10040C',
    bgGlow: '#3B0A2E',
    bgCard: 'rgba(28, 10, 24, 0.88)',
    bgCardElevated: 'rgba(42, 16, 36, 0.95)',
    gridLine: 'rgba(244, 114, 182, 0.12)',
    accent: '#EC4899',
    accentBright: '#F472B6',
    accentSoft: 'rgba(236, 72, 153, 0.16)',
    accentBorder: 'rgba(244, 114, 182, 0.48)',
    particleColor: 'rgba(249, 168, 212, 0.45)',
    textPrimary: '#FFF1F7',
    textSecondary: '#FBCFE8',
    textMuted: '#A8788F',
    danger: '#FB7185',
    dangerSoft: 'rgba(251, 113, 133, 0.14)',
    success: '#4ADE80',
    successSoft: 'rgba(74, 222, 128, 0.15)',
    fontSans: FONT_SANS,
    fontMono: FONT_MONO,
  },
} satisfies Record<string, ThemeTokens>;

/** 所有可用主題名稱（型別、Remotion 參數驗證、工作台選單皆由此派生，新增主題只需改這裡） */
export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

export const THEME_OPTIONS: Array<{ name: ThemeName; shortLabel: string; dotColor: string }> =
  THEME_NAMES.map((name) => ({
    name,
    shortLabel: THEMES[name].shortLabel,
    dotColor: THEMES[name].accent,
  }));
