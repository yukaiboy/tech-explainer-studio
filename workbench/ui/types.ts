import { CompiledEpisodeTimeline, EpisodeScriptInput } from '../../src/types/episode';
import { ThemeName } from '../../src/theme/tokens';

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
  beatCount: number;
  totalSeconds: number;
  updatedAt: number;
  outputs: EpisodeOutputs;
  job?: JobRecord | null;
  activeRenders: RenderTask[];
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
  renders: RenderTask[];
}

export type AiProviderType = 'antigravity' | 'local' | 'gemini' | 'openai_compat';
export type TtsProviderType = 'edge' | 'openai_tts' | 'windows_sapi';

export interface AiEngineConfig {
  provider: AiProviderType;
  localBaseUrl: string;
  localModel: string;
  localApiKey: string;
  geminiApiKey: string;
  geminiModel: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
  ttsProvider: TtsProviderType;
  ttsBaseUrl: string;
  ttsApiKey: string;
  ttsModel: string;
  ttsVoice: string;
  ttsOfflineVoice: string;
  ttsFallbackOffline: string;
  defaultChannelName?: string;
  outputDir?: string;
}

export type VisualStylePreset = 'mixed' | 'data' | 'arch' | 'mockup';

export interface WorkbenchPreferences {
  sourceMode: 'rewrite' | 'verbatim';
  durationPreset: 'auto' | 'short' | 'standard' | 'deep' | 'custom';
  customDurationSec?: number;
  tonePreset: 'popular' | 'hardcore' | 'tutorial';
  visualStylePreset?: VisualStylePreset;
  model: 'flash' | 'pro';
  themeName: ThemeName;
  voice: string;
  rate: string;
  channelName: string;
  autoRenderMp4: boolean;
}
