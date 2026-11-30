import { IconName } from '../components/IconResolver';
import { SplitCardData } from '../components/blocks/ComparisonSplit';
import { PermissionPill } from '../components/blocks/SystemPromptScene';
import { ChecklistRow } from '../components/blocks/ChecklistTable';
import { TopologyNode } from '../components/blocks/TopologyScene';
import { FloatingBadge } from '../components/blocks/HeroCallout';
import { PromptRuleItem } from '../components/blocks/PromptTemplateScene';
import { PipelineStepItem } from '../components/blocks/StepPipelineScene';
import { BarChartItem, DonutSegmentItem, StatMetricItem } from '../components/blocks/DataChartBlocks';
import { MilestoneNodeItem } from '../components/blocks/TimelineEvolutionBlocks';
import { CodeDiffLine, FileTreeEntry, SequenceMessageItem } from '../components/blocks/TechCodeBlocks';
import { FaqPairItem, FeatureGridCardItem } from '../components/blocks/CalloutGridBlocks';
import { FunnelStageItem, MindMapBranchItem, PyramidLayerItem } from '../components/blocks/StructureRelationBlocks';
import {
  BrowserCardItem,
  ChatBubbleMessage,
  PhoneScreenItem,
  PhoneSidePoint,
} from '../components/blocks/MockupContextBlocks';
import {
  GaugeSubMetric,
  HeatmapRowItem,
  LineTrendPoint,
  RadarAxisItem,
  WaterfallStepItem,
} from '../components/blocks/AdvancedChartBlocks';
import {
  QuadrantPlotItem,
  TierCardItem,
} from '../components/blocks/DecisionCompareBlocks';
import {
  FlywheelNodeItem,
  KanbanColumnItem,
  StateNodeItem,
  StateTransitionItem,
  SwimlaneRowItem,
} from '../components/blocks/ProcessStateBlocks';
import {
  ArchLayerItem,
  DbSchemaTableItem,
  LogStreamEntry,
} from '../components/blocks/DevInfraBlocks';
import {
  FishboneCategoryItem,
  OrgTreeChildNode,
  SankeyBranchFlow,
  VennSideData,
} from '../components/blocks/RootCauseTreeBlocks';
import {
  NotificationToastItem,
  SplitPreviewPoint,
  TakeawayRowItem,
} from '../components/blocks/EditorialFeedBlocks';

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
      switchRatio?: number;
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
    }
  | {
      type: 'bar-chart';
      heading: string;
      unit?: string;
      bars: BarChartItem[];
    }
  | {
      type: 'stat-counter';
      heading?: string;
      stats: StatMetricItem[];
    }
  | {
      type: 'donut-chart';
      heading: string;
      centerValue: string;
      centerLabel: string;
      segments: DonutSegmentItem[];
    }
  | {
      type: 'milestone-timeline';
      heading: string;
      milestones: MilestoneNodeItem[];
    }
  | {
      type: 'before-after';
      heading?: string;
      beforeTitle: string;
      beforePoints: string[];
      afterTitle: string;
      afterPoints: string[];
      impactBadge?: string;
    }
  | {
      type: 'code-diff';
      windowTitle: string;
      language?: string;
      lines: CodeDiffLine[];
    }
  | {
      type: 'sequence-diagram';
      heading?: string;
      actors: string[];
      messages: SequenceMessageItem[];
    }
  | {
      type: 'file-tree';
      windowTitle: string;
      entries: FileTreeEntry[];
      calloutTitle?: string;
      calloutDesc?: string;
    }
  | {
      type: 'quote-callout';
      quote: string;
      author?: string;
      roleOrSource?: string;
      badge?: string;
    }
  | {
      type: 'feature-grid';
      heading: string;
      items: FeatureGridCardItem[];
    }
  | {
      type: 'faq-cards';
      heading?: string;
      items: FaqPairItem[];
    }
  | {
      type: 'mind-map';
      centerTitle: string;
      centerSub?: string;
      branches: MindMapBranchItem[];
    }
  | {
      type: 'pyramid-layers';
      heading?: string;
      layers: PyramidLayerItem[];
    }
  | {
      type: 'funnel-flow';
      heading: string;
      stages: FunnelStageItem[];
    }
  | {
      type: 'chat-bubbles';
      windowTitle: string;
      messages: ChatBubbleMessage[];
    }
  | {
      type: 'browser-mockup';
      url: string;
      pageTitle: string;
      statusBadge?: string;
      cards: BrowserCardItem[];
    }
  | {
      type: 'phone-mockup';
      appTitle: string;
      screenSubtitle?: string;
      screenItems: PhoneScreenItem[];
      sidePoints: PhoneSidePoint[];
    }
  | {
      type: 'line-trend';
      heading: string;
      unit?: string;
      points: LineTrendPoint[];
    }
  | {
      type: 'radar-chart';
      heading: string;
      seriesName?: string;
      baselineName?: string;
      axes: RadarAxisItem[];
    }
  | {
      type: 'gauge-meter';
      heading: string;
      value: number;
      maxValue?: number;
      unit?: string;
      statusLabel: string;
      subMetrics: GaugeSubMetric[];
    }
  | {
      type: 'waterfall-chart';
      heading: string;
      unit?: string;
      steps: WaterfallStepItem[];
    }
  | {
      type: 'heatmap-grid';
      heading: string;
      colHeaders: string[];
      rows: HeatmapRowItem[];
    }
  | {
      type: 'quadrant-matrix';
      heading: string;
      xAxisLeft: string;
      xAxisRight: string;
      yAxisBottom: string;
      yAxisTop: string;
      quadrantLabels?: string[];
      items: QuadrantPlotItem[];
    }
  | {
      type: 'pros-cons';
      heading: string;
      prosTitle?: string;
      pros: string[];
      consTitle?: string;
      cons: string[];
      verdict?: string;
    }
  | {
      type: 'three-tier-cards';
      heading: string;
      tiers: TierCardItem[];
    }
  | {
      type: 'swimlane-board';
      heading: string;
      lanes: SwimlaneRowItem[];
    }
  | {
      type: 'loop-flywheel';
      centerTitle: string;
      centerSub?: string;
      nodes: FlywheelNodeItem[];
    }
  | {
      type: 'kanban-board';
      heading: string;
      columns: KanbanColumnItem[];
    }
  | {
      type: 'state-machine';
      heading: string;
      states: StateNodeItem[];
      transitions: StateTransitionItem[];
    }
  | {
      type: 'api-endpoint';
      method: string;
      endpoint: string;
      statusText?: string;
      latency?: string;
      requestLines: string[];
      responseLines: string[];
    }
  | {
      type: 'db-schema';
      heading: string;
      relationLabel?: string;
      tables: DbSchemaTableItem[];
    }
  | {
      type: 'architecture-layers';
      heading: string;
      layers: ArchLayerItem[];
    }
  | {
      type: 'log-stream';
      windowTitle: string;
      summaryBadge?: string;
      logs: LogStreamEntry[];
    }
  | {
      type: 'fishbone-cause';
      effectTitle: string;
      categories: FishboneCategoryItem[];
    }
  | {
      type: 'venn-diagram';
      heading: string;
      leftCircle: VennSideData;
      rightCircle: VennSideData;
      overlapTitle: string;
      overlapDesc?: string;
    }
  | {
      type: 'org-tree';
      rootTitle: string;
      rootSub?: string;
      childrenNodes: OrgTreeChildNode[];
    }
  | {
      type: 'sankey-flow';
      heading: string;
      sourceTitle: string;
      sourceTotal: string;
      flows: SankeyBranchFlow[];
    }
  | {
      type: 'chapter-spotlight';
      chapterNum: string;
      kicker?: string;
      title: string;
      subtitle?: string;
      tags?: string[];
    }
  | {
      type: 'split-headline';
      kicker?: string;
      headline: string;
      subheadline?: string;
      previews: SplitPreviewPoint[];
    }
  | {
      type: 'warning-pitfall';
      heading?: string;
      pitfallTitle: string;
      pitfallDesc: string;
      fixTitle: string;
      fixDesc: string;
      tipBadge?: string;
    }
  | {
      type: 'key-takeaways';
      heading: string;
      badge?: string;
      takeaways: TakeawayRowItem[];
    }
  | {
      type: 'notification-feed';
      heading: string;
      channelLabel?: string;
      notifications: NotificationToastItem[];
    };

export type VisualBlockType = VisualBlockSpec['type'];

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
  /** 字幕比語音提早顯示的秒數（0～2），重算語音時間軸時套用 */
  subtitleLeadSeconds?: number;
  beats: ScriptBeatInput[];
}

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
