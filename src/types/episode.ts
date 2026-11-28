import { IconName } from '../components/IconResolver';
import { SplitCardData } from '../components/blocks/ComparisonSplit';
import { PermissionPill } from '../components/blocks/SystemPromptScene';
import { ChecklistRow } from '../components/blocks/ChecklistTable';
import { TopologyNode } from '../components/blocks/TopologyScene';
import { FloatingBadge } from '../components/blocks/HeroCallout';
import { PromptRuleItem } from '../components/blocks/PromptTemplateScene';
import { PipelineStepItem } from '../components/blocks/StepPipelineScene';

export type SfxName = 'whoosh' | 'pop' | 'click' | 'chime' | 'none';

export type VisualBlockSpec =
  | {
      type: 'hero-orbit';
      headline: string;
      subheadline: string;
      badges: FloatingBadge[];
    }
  | {
      type: 'comparison-split';
      heading?: string;
      left: SplitCardData;
      right: SplitCardData;
    }
  | {
      type: 'sandbox-diagram';
      externalLabel: string;
      sandboxLabel: string;
      windowTitle: string;
      blockedText?: string;
    }
  | {
      type: 'system-prompt';
      windowTitle: string;
      roleTitle: string;
      guardLabel: string;
      guardIcon?: IconName;
      terminalLines?: string[];
      pills: PermissionPill[];
    }
  | {
      type: 'hex-swarm';
      centerLabel: string;
      workerLabels: string[];
      title: string;
      subtitle?: string;
    }
  | {
      type: 'checklist-table';
      leftHeader: string;
      rightHeader: string;
      rows: ChecklistRow[];
    }
  | {
      type: 'mode-toggle';
      windowTitle: string;
      leftLabel: string;
      rightLabel: string;
      leftDesc: string;
      rightDesc: string;
      switchRatio?: number; // 0~1，決定在該段落幾分之幾處切換開關
    }
  | {
      type: 'topology-flow';
      sources: TopologyNode[];
      hub: TopologyNode;
      targets: TopologyNode[];
    }
  | {
      type: 'prompt-template';
      windowTitle: string;
      headerBadge: string;
      rules: PromptRuleItem[];
    }
  | {
      type: 'step-pipeline';
      heading: string;
      steps: PipelineStepItem[];
    };

export interface ScriptBeatInput {
  id: string;
  chapter?: {
    badgeText: string;
    title: string;
  };
  narration: string;
  subtitleLines?: string[];
  highlights?: string[];
  sfx?: SfxName;
  visual: VisualBlockSpec;
}

export interface EpisodeScriptInput {
  episodeId: string;
  title: string;
  voice?: string;
  rate?: string;
  fps?: number;
  beats: ScriptBeatInput[];
}

// 經由 build_audio.py 計算完實際配音長度後的時間軸資料
export interface CompiledBeat extends ScriptBeatInput {
  audioFile: string;
  startFrame: number;
  durationInFrames: number;
  audioDurationFrames: number;
  subtitles: Array<{
    id: string;
    text: string;
    highlights?: string[];
    startFrame: number;
    endFrame: number;
  }>;
}

export interface CompiledEpisodeTimeline {
  episodeId: string;
  title: string;
  fps: number;
  totalFrames: number;
  totalSeconds: number;
  beats: CompiledBeat[];
}
