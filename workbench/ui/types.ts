import { CompiledEpisodeTimeline, EpisodeScriptInput } from '../../src/types/episode';
import { ThemeName } from '../../src/theme/tokens';

export interface ExtractedSourceImage {
  filename: string;
  label?: string;
  kind?: 'screenshot' | 'embedded' | 'remote' | string;
}

export interface StagedSource {
  id: string;
  kind: 'url' | 'youtube' | 'file' | 'image' | 'text';
  title: string;
  url?: string;
  videoId?: string;
  thumbnailUrl?: string;
  filename?: string;
  enabled: boolean;
  status: 'ready' | 'partial';
  warning?: string;
  extractionMethod?: string;
  needsAgentFetch?: boolean;
  keepOriginalForMultimodal?: boolean;
  extractedImages?: ExtractedSourceImage[];
  charCount: number;
  estimatedSec: number;
  content: string;
  createdAt: number;
}

export interface JobRecord {
  jobId: string;
  episodeId: string;
  compositionId: string;
  titleHint: string;
  prompt: string;
  sourceCount?: number;
  sourceMode?: 'rewrite' | 'verbatim';
  durationPreset?: string;
  customDurationSec?: number;
  tonePreset?: string;
  visualStylePreset?: 'mixed' | 'data' | 'arch' | 'mockup';
  model?: 'flash' | 'pro';
  themeName?: ThemeName;
  voice?: string;
  rate?: string;
  channelName?: string;
  autoRenderMp4?: boolean;
  requireStoryboardReview?: boolean;
  phase?: 'storyboard_planning' | 'storyboard_ready' | 'generating_episode' | 'done';
  runner: string;
  conversationId: string;
  runState: string;
  summary?: string;
  lastInstruction?: string;
  createdAt: number;
}

export type RenderQualityPreset = 'high' | 'balanced' | 'compact' | 'h265';

export interface RenderTask {
  renderId: string;
  episodeId: string;
  variant: 'full' | 'clean';
  qualityPreset?: RenderQualityPreset;
  outRel: string;
  outUrl: string;
  status: 'running' | 'done' | 'failed';
  progress: number;
  lastLine: string;
  error?: string;
  startedAt: number;
  finishedAt?: number;
}

export interface EpisodeOutputs {
  fullMp4: string | null;
  fullMp4Rel: string | null;
  fullMp4SizeMb?: number | null;
  cleanMp4: string | null;
  cleanMp4Rel: string | null;
  cleanMp4SizeMb?: number | null;
  srt: string | null;
  srtRel: string | null;
}

export interface EpisodeSummaryItem {
  episodeId: string;
  compositionId: string;
  title: string;
  hasScript: boolean;
  hasTimeline: boolean;
  hasStoryboard?: boolean;
  beatCount: number;
  totalSeconds: number;
  updatedAt: number;
  outputs: EpisodeOutputs;
  job?: JobRecord | null;
  activeRenders: RenderTask[];
}

export interface StoryboardBeat {
  id: string;
  chapter?: {
    badgeText: string;
    title: string;
    bgPattern?: string;
  } | null;
  narration: string;
  subtitleLines: string[];
  highlights?: string[];
  sfx?: string;
  transition?: string;
  visualType: string;
  visualBrief: string;
}

export interface StoryboardData {
  episodeId: string;
  title: string;
  voice: string;
  rate: string;
  fps: number;
  beats: StoryboardBeat[];
}

export interface GenerationProgress {
  hasBrief: boolean;
  hasStoryboard?: boolean;
  hasScript: boolean;
  hasTimeline: boolean;
  totalBeats: number;
  audioCount: number;
}

export interface EpisodeDetailResponse {
  episodeId: string;
  compositionId: string;
  script: EpisodeScriptInput | null;
  timeline: CompiledEpisodeTimeline | null;
  audioVersion: number;
  customAudioBeats: Record<string, string>;
  outputs: EpisodeOutputs;
  job?: JobRecord | null;
  briefMarkdown: string;
  storyboard?: StoryboardData | null;
  generationProgress?: GenerationProgress;
  renders: RenderTask[];
}

export type AiProviderType = 'antigravity' | 'local' | 'innolux' | 'openai_compat';
export type TtsProviderType = 'edge' | 'innolux_tts' | 'openai_tts' | 'windows_sapi';

export interface InnoluxLlmModelOption {
  platform: 'google' | 'azure';
  name: string;
  label: string;
}

export const INNOLUX_LLM_MODELS: ReadonlyArray<InnoluxLlmModelOption> = [
  { platform: 'google', name: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen' },
  { platform: 'google', name: 'gemini-3.1-pro-preview', label: 'gemini-3.1-pro-preview' },
  { platform: 'google', name: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview' },
  { platform: 'google', name: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' },
  { platform: 'google', name: 'gemini-3.8-flash', label: 'gemini-3.8-flash' },
  { platform: 'google', name: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite' },
  { platform: 'azure', name: 'gpt-5.4-mini', label: 'gpt-5.4-mini' },
  { platform: 'azure', name: 'gpt-6-luna', label: 'gpt-6-luna' },
  { platform: 'azure', name: 'gpt-5.1', label: 'Azure gpt-5.1' },
  { platform: 'azure', name: 'gpt-5-mini', label: 'Azure gpt-5-mini' },
  { platform: 'azure', name: 'gpt-5.4-nano', label: 'gpt-5.4-nano' },
];

export const INNOLUX_TTS_VOICES: ReadonlyArray<readonly [string, string]> = [
  // 核心常用聲線（含繁中實測聽感）
  ['Kore', 'Kore（Firm · 清晰自然女聲 · 預設）'],
  ['Zephyr', 'Zephyr（Bright · 明亮流暢女聲）'],
  ['Aoede', 'Aoede（Breezy · 溫潤柔和女聲）'],
  ['Leda', 'Leda（Youthful · 知性清亮女聲）'],
  ['Puck', 'Puck（Upbeat · 低沉穩重男聲）'],
  ['Enceladus', 'Enceladus（Breathy · 柔和磁性男聲）'],
  ['Orus', 'Orus（Firm · 沉穩理性男聲）'],
  ['Iapetus', 'Iapetus（Clear · 清晰自然男聲）'],
  ['Charon', 'Charon（Informative · 清爽中性聲線）'],
  ['Fenrir', 'Fenrir（Excitable · 活潑高昂聲線）'],
  // 完整 30 種 Gemini TTS 官方預建聲線（其餘 20 種）
  ['Callirrhoe', 'Callirrhoe（Easy-going · 輕鬆隨和）'],
  ['Autonoe', 'Autonoe（Bright · 明亮開朗）'],
  ['Umbriel', 'Umbriel（Easy-going · 沉著平緩）'],
  ['Algieba', 'Algieba（Smooth · 流暢圓潤）'],
  ['Despina', 'Despina（Smooth · 溫柔順滑）'],
  ['Erinome', 'Erinome（Clear · 清晰俐落）'],
  ['Algenib', 'Algenib（Gravelly · 低沉微沙啞）'],
  ['Rasalgethi', 'Rasalgethi（Informative · 專業解說旁白）'],
  ['Laomedeia', 'Laomedeia（Upbeat · 輕快有朝氣）'],
  ['Achernar', 'Achernar（Soft · 輕柔細膩）'],
  ['Alnilam', 'Alnilam（Firm · 堅定有力）'],
  ['Schedar', 'Schedar（Even · 平穩均勻）'],
  ['Gacrux', 'Gacrux（Mature · 成熟穩健）'],
  ['Pulcherrima', 'Pulcherrima（Forward · 直接鮮明）'],
  ['Achird', 'Achird（Friendly · 親切友善）'],
  ['Zubenelgenubi', 'Zubenelgenubi（Casual · 自然口語）'],
  ['Vindemiatrix', 'Vindemiatrix（Gentle · 溫和優雅）'],
  ['Sadachbia', 'Sadachbia（Lively · 生動活潑）'],
  ['Sadaltager', 'Sadaltager（Knowledgeable · 博學知性）'],
  ['Sulafat', 'Sulafat（Warm · 溫暖厚實）'],
];

export interface AiEngineConfig {
  provider: AiProviderType;
  localBaseUrl: string;
  localModel: string;
  localApiKey: string;
  innoluxApiKey: string;
  innoluxModel: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
  ttsProvider: TtsProviderType;
  ttsBaseUrl: string;
  ttsApiKey: string;
  ttsModel: string;
  ttsVoice: string;
  innoluxTtsEndpoint?: string;
  innoluxTtsApiKey?: string;
  innoluxTtsVoice?: string;
  ttsOfflineVoice: string;
  ttsFallbackOffline: string;
  defaultChannelName?: string;
  outputDir?: string;
}

export type VisualStylePreset = 'mixed' | 'data' | 'arch' | 'mockup';

export interface WorkbenchPreferences {
  sourceMode: 'rewrite' | 'verbatim';
  durationPreset: 'auto' | 'short' | 'standard' | 'deep' | 'long' | 'custom';
  customDurationSec?: number;
  tonePreset: 'popular' | 'hardcore' | 'tutorial';
  visualStylePreset?: VisualStylePreset;
  model: 'flash' | 'pro';
  themeName: ThemeName;
  voice: string;
  rate: string;
  channelName: string;
  autoRenderMp4: boolean;
  requireStoryboardReview?: boolean;
}
