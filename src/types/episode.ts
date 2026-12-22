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
import {
  BentoTeaserItem,
  CommandPaletteItem,
} from '../components/blocks/IntroHookBlocks';
import { CustomSvgMotion } from '../components/blocks/CustomSvgScene';
import {
  MatrixFeatureRow,
  SpectrumMarkerItem,
  TradeoffVertexItem,
  VersusRoundItem,
} from '../components/blocks/CompareDecisionExtraBlocks';
import {
  BranchNodeItem,
  CicdStageItem,
  RetryAttemptItem,
} from '../components/blocks/FlowStateExtraBlocks';
import {
  CohortRowItem,
  FlameSpanItem,
  LatencyBucketItem,
  SparklineKpiItem,
} from '../components/blocks/DataTrendExtraBlocks';
import {
  DockerServiceItem,
  HandshakeHopItem,
  JsonFieldItem,
  MemoryTierItem,
} from '../components/blocks/TechInfraExtraBlocks';
import {
  GlossaryTermItem,
  MythRealityPairItem,
} from '../components/blocks/CalloutExtraBlocks';
import {
  DependencyLinkItem,
  OnionRingItem,
} from '../components/blocks/StructureExtraBlocks';
import { ToastAlertItem } from '../components/blocks/MockupExtraBlocks';

export interface ImageSpotlightFocus {
  label: string;
  desc?: string;
  /** 焦點框左上角 X 座標（0～100 百分比） */
  x: number;
  /** 焦點框左上角 Y 座標（0～100 百分比） */
  y: number;
  /** 焦點框寬度（1～100 百分比） */
  width: number;
  /** 焦點框高度（1～100 百分比） */
  height: number;
}

export type ImageFrameStyle = 'plain' | 'macos' | 'tilt-3d';

export interface ImageCursorStep {
  label: string;
  desc?: string;
  /** 游標目標 X（0～100 百分比） */
  x: number;
  /** 游標目標 Y（0～100 百分比） */
  y: number;
  action?: 'click' | 'hover';
  /** 可選鍵盤快捷鍵提示（例如 'Ctrl + V'） */
  shortcutKey?: string;
  /** 此步驟停留秒數（選填；留空時優先貼齊口播字幕句段，無字幕對齊時平分剩餘秒數） */
  durationSec?: number;
}

export interface ImageCalloutPin {
  label: string;
  desc?: string;
  /** 標註點 X（0～100 百分比） */
  x: number;
  /** 標註點 Y（0～100 百分比） */
  y: number;
}

export type ImageStepTransition =
  | 'fade-zoom'
  | 'crossfade'
  | 'slide-left'
  | 'slide-up'
  | 'zoom-in'
  | 'none';

export interface ImageSequenceStep {
  imagePath: string;
  stepTitle: string;
  caption?: string;
  /** 該畫面停留秒數（選填；留空或 <= 0 時自動平分本幕剩餘秒數） */
  durationSec?: number;
  /** 進入此畫面的切換效果（選填；留空時跟隨整幕 defaultTransition） */
  transition?: ImageStepTransition;
}

export type SfxName = 'whoosh' | 'pop' | 'click' | 'chime' | 'none';

export type TransitionType =
  | 'fade'
  | 'zoom-in'
  | 'slide-left'
  | 'slide-up'
  | 'blur-dissolve'
  | 'wipe-right'
  | 'iris-reveal'
  | 'clock-wipe'
  | 'flip-3d'
  | 'none';

export type StagePattern = 'grid' | 'dots' | 'diagonal' | 'scanline' | 'plain';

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
    }
  // === 新增 5 個開場與破題積木 ===
  | {
      type: 'command-palette-hook';
      headline: string;
      triggerKey: string;
      commands: CommandPaletteItem[];
    }
  | {
      type: 'terminal-error-hook';
      windowTitle: string;
      commandLine: string;
      errorLines: string[];
      headline: string;
      solutionBadge: string;
    }
  | {
      type: 'kinetic-metric-hook';
      metricValue: string;
      metricLabel: string;
      headline: string;
      subheadline?: string;
      accentBadge?: string;
    }
  | {
      type: 'kinetic-word-stack';
      words: string[];
      punchline: string;
      subheadline?: string;
    }
  | {
      type: 'bento-teaser-hook';
      headline: string;
      badge?: string;
      teasers: BentoTeaserItem[];
    }
  // === 新增 4 個對比與決策積木 ===
  | {
      type: 'slider-spectrum';
      heading: string;
      leftPole: string;
      rightPole: string;
      markers: SpectrumMarkerItem[];
    }
  | {
      type: 'tradeoff-triangle';
      heading: string;
      vertices: TradeoffVertexItem[];
      focusEdge?: 'top-left' | 'top-right' | 'bottom' | 'center';
      focusNote: string;
    }
  | {
      type: 'matrix-feature-map';
      heading: string;
      columns: string[];
      highlightColIndex?: number;
      rows: MatrixFeatureRow[];
    }
  | {
      type: 'versus-scoreboard';
      heading: string;
      leftName: string;
      rightName: string;
      rounds: VersusRoundItem[];
      verdictBadge?: string;
    }
  // === 新增 4 個流程、看板與狀態積木 ===
  | {
      type: 'cicd-pipeline';
      heading: string;
      triggerLabel?: string;
      stages: CicdStageItem[];
    }
  | {
      type: 'branch-merge-flow';
      heading: string;
      mainBranchLabel?: string;
      nodes: BranchNodeItem[];
    }
  | {
      type: 'retry-backoff-loop';
      heading: string;
      policyBadge?: string;
      attempts: RetryAttemptItem[];
    }
  | {
      type: 'event-bus-stream';
      heading: string;
      publishers: string[];
      busTopic: string;
      subscribers: string[];
      eventPayload?: string;
    }
  // === 新增 4 個數據與趨勢看板積木 ===
  | {
      type: 'flamegraph-profile';
      heading: string;
      totalDurationLabel?: string;
      spans: FlameSpanItem[];
    }
  | {
      type: 'cohort-retention';
      heading: string;
      periods: string[];
      rows: CohortRowItem[];
    }
  | {
      type: 'sparkline-kpi-strip';
      heading: string;
      items: SparklineKpiItem[];
    }
  | {
      type: 'latency-percentile';
      heading: string;
      slaTargetMs?: number;
      buckets: LatencyBucketItem[];
    }
  // === 新增 4 個系統、API 與日誌積木 ===
  | {
      type: 'json-payload-inspector';
      heading: string;
      endpointBadge?: string;
      fields: JsonFieldItem[];
    }
  | {
      type: 'dns-tls-handshake';
      heading: string;
      hops: HandshakeHopItem[];
      totalLatencyBadge?: string;
    }
  | {
      type: 'memory-heap-layout';
      heading: string;
      tiers: MemoryTierItem[];
    }
  | {
      type: 'docker-compose-stack';
      heading: string;
      networkLabel?: string;
      services: DockerServiceItem[];
    }
  // === 新增 3 個重點、踩坑與問答積木 ===
  | {
      type: 'myth-vs-reality';
      heading: string;
      pairs: MythRealityPairItem[];
    }
  | {
      type: 'tldr-banner';
      badge?: string;
      statement: string;
      supportingLine?: string;
      icon?: IconName;
    }
  | {
      type: 'glossary-cards';
      heading: string;
      terms: GlossaryTermItem[];
    }
  // === 新增 2 個結構與根因拆解積木 ===
  | {
      type: 'dependency-chord';
      heading: string;
      modules: string[];
      links: DependencyLinkItem[];
    }
  | {
      type: 'layer-onion-rings';
      heading: string;
      rings: OnionRingItem[];
    }
  // === 新增 2 個互動裝置與推播積木 ===
  | {
      type: 'ide-inline-diff';
      fileName: string;
      contextBefore: string;
      removedLine: string;
      suggestedLine: string;
      aiPromptNote: string;
      acceptLabel?: string;
    }
  | {
      type: 'toast-alert-stack';
      heading: string;
      toasts: ToastAlertItem[];
    }
  // === 原圖多模態動畫解說積木（6 種） ===
  | {
      type: 'image-spotlight';
      heading?: string;
      imagePath: string;
      caption?: string;
      zoomScale?: number;
      frameStyle?: ImageFrameStyle;
      focuses: ImageSpotlightFocus[];
    }
  | {
      type: 'image-split';
      heading: string;
      imagePath: string;
      imageCaption?: string;
      badge?: string;
      layout?: 'left' | 'right';
      frameStyle?: ImageFrameStyle;
      points: Array<{
        title: string;
        desc?: string;
        icon?: IconName;
        highlight?: boolean;
      }>;
    }
  | {
      type: 'image-cursor-walkthrough';
      heading?: string;
      imagePath: string;
      caption?: string;
      zoomOnAction?: boolean;
      frameStyle?: ImageFrameStyle;
      steps: ImageCursorStep[];
    }
  | {
      type: 'image-callout-pins';
      heading?: string;
      imagePath: string;
      caption?: string;
      frameStyle?: ImageFrameStyle;
      pins: ImageCalloutPin[];
    }
  | {
      type: 'image-sequence-steps';
      heading?: string;
      frameStyle?: ImageFrameStyle;
      defaultTransition?: ImageStepTransition;
      steps: ImageSequenceStep[];
    }
  | {
      type: 'video-clip';
      heading?: string;
      videoPath: string;
      caption?: string;
      frameStyle?: ImageFrameStyle;
      muted?: boolean;
      loop?: boolean;
      startFromSec?: number;
      playbackRate?: number;
    }
  // === 文字動態與字體排印積木（5 種） ===
  | {
      type: 'kinetic-text';
      text: string;
      effect?: 'bounce' | 'reveal' | 'glitch' | 'typewriter' | 'pulse' | 'wave';
      kicker?: string;
      subline?: string;
      highlightWords?: string[];
      align?: 'center' | 'left';
    }
  | {
      type: 'big-word-impact';
      word: string;
      kicker?: string;
      subline?: string;
      watermark?: string;
      badge?: string;
    }
  | {
      type: 'typewriter-highlight';
      text: string;
      highlights?: string[];
      kicker?: string;
      authorOrSource?: string;
      showCursor?: boolean;
    }
  | {
      type: 'glitch-alert-text';
      headline: string;
      tag?: string;
      subline?: string;
      severity?: 'danger' | 'accent';
    }
  | {
      type: 'floating-word-cloud';
      heading?: string;
      centerWord?: string;
      chips: Array<{
        text: string;
        icon?: IconName;
        highlight?: boolean;
      }>;
    }
  // === 節目包裝、進度與動態排印擴充（+10，總計 102 種） ===
  | {
      type: 'lower-third-card';
      kicker?: string;
      title: string;
      subtitle?: string;
      badge?: string;
      icon?: IconName;
      imagePath?: string;
    }
  | {
      type: 'flip-card-reveal';
      heading?: string;
      frontBadge?: string;
      frontTitle: string;
      frontDesc?: string;
      backBadge?: string;
      backTitle: string;
      backDesc?: string;
    }
  | {
      type: 'marquee-ribbon';
      heading?: string;
      centerHighlight?: string;
      topItems: string[];
      bottomItems?: string[];
    }
  | {
      type: 'countdown-timer-hook';
      kicker?: string;
      fromNum: number;
      toNum: number;
      unit?: string;
      headline: string;
      subline?: string;
    }
  | {
      type: 'circular-progress-rings';
      heading?: string;
      rings: Array<{
        label: string;
        value: number;
        unit?: string;
        desc?: string;
        highlight?: boolean;
      }>;
    }
  | {
      type: 'progress-bar-race';
      heading?: string;
      unit?: string;
      items: Array<{
        label: string;
        value: number;
        maxValue?: number;
        badge?: string;
        highlight?: boolean;
      }>;
    }
  | {
      type: 'area-stack-chart';
      heading?: string;
      unit?: string;
      labels: string[];
      series: Array<{
        name: string;
        values: number[];
        highlight?: boolean;
      }>;
    }
  | {
      type: 'animated-checklist';
      heading?: string;
      badge?: string;
      items: Array<{
        text: string;
        note?: string;
        checked?: boolean;
      }>;
    }
  | {
      type: 'bubble-pop-callout';
      kicker?: string;
      mainWord: string;
      bubbles: Array<{
        text: string;
        icon?: IconName;
        highlight?: boolean;
      }>;
      subline?: string;
    }
  | {
      type: 'split-flap-board';
      heading?: string;
      fromText: string;
      toText: string;
      tag?: string;
      subline?: string;
    }
  // === 自由繪圖逃生門（萬能積木） ===
  | {
      type: 'custom-svg';
      title?: string;
      subtitle?: string;
      viewBox?: string;
      svgLayers: string[];
      motion?: CustomSvgMotion;
    };

export type VisualBlockType = VisualBlockSpec['type'];

export interface ScriptBeatInput {
  id: string;
  chapter?: {
    badgeText: string;
    title: string;
    bgPattern?: StagePattern;
  };
  narration: string;
  /** 本幕畫面提示（分鏡大綱階段保留，供修改頁檢視與 AI 重繪畫面優先參考） */
  visualBrief?: string;
  subtitleLines?: string[];
  highlights?: string[];
  sfx?: SfxName;
  transition?: TransitionType;
  /** 單幕積木整體縮放倍率（0.75 ～ 1.4，預設 1.0），方便放大偏小的圖表／文字 */
  visualScale?: number;
  /** 單幕純字體大小倍率（0.75 ～ 1.6，預設 1.15），僅調整文字字級不縮放卡片外框 */
  fontScale?: number;
  /** 單幕結尾額外停留秒數（0 ～ 10 秒，未設定時使用預設呼吸留白 0.55 秒） */
  holdSec?: number;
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
  /** 劇本層預設舞台背景紋理（可被章節 bgPattern 覆蓋） */
  bgPattern?: StagePattern;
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
  bgPattern?: StagePattern;
  beats: CompiledBeat[];
}
