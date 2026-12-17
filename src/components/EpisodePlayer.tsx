import React, { useLayoutEffect, useMemo, useRef } from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import '../theme/fonts';
import { THEMES, THEME_NAMES, ThemeName } from '../theme/tokens';
import { BGM_TRACK_IDS, BgmTrackId } from '../theme/bgm';
import { ChapterInfo, StageCanvas } from './StageCanvas';
import { BeatPacingProvider } from './BeatPacingContext';
import { KineticSubtitle, SubtitleCue } from './KineticSubtitle';
import { VideoProgressBar } from './VideoProgressBar';
import {
  CompiledEpisodeTimeline,
  TransitionType,
  VisualBlockSpec,
} from '../types/episode';
import { HeroOrbitScene } from './blocks/HeroCallout';
import { ComparisonSplit } from './blocks/ComparisonSplit';
import { SandboxDiagram } from './blocks/SandboxDiagram';
import { SystemPromptScene } from './blocks/SystemPromptScene';
import { HexSwarmScene } from './blocks/HexSwarmScene';
import { ChecklistTable } from './blocks/ChecklistTable';
import { ModeToggleScene } from './blocks/MacWindow';
import { TopologyScene } from './blocks/TopologyScene';
import { PromptTemplateScene } from './blocks/PromptTemplateScene';
import { StepPipelineScene } from './blocks/StepPipelineScene';
import { BarChartScene, DonutChartScene, StatCounterScene } from './blocks/DataChartBlocks';
import { BeforeAfterScene, MilestoneTimelineScene } from './blocks/TimelineEvolutionBlocks';
import { CodeDiffScene, FileTreeScene, SequenceDiagramScene } from './blocks/TechCodeBlocks';
import { FaqCardsScene, FeatureGridScene, QuoteCalloutScene } from './blocks/CalloutGridBlocks';
import { FunnelFlowScene, MindMapScene, PyramidLayersScene } from './blocks/StructureRelationBlocks';
import { BrowserMockupScene, ChatBubblesScene, PhoneMockupScene } from './blocks/MockupContextBlocks';
import {
  GaugeMeterScene,
  HeatmapGridScene,
  LineTrendScene,
  RadarChartScene,
  WaterfallChartScene,
} from './blocks/AdvancedChartBlocks';
import {
  ProsConsScene,
  QuadrantMatrixScene,
  ThreeTierCardsScene,
} from './blocks/DecisionCompareBlocks';
import {
  KanbanBoardScene,
  LoopFlywheelScene,
  StateMachineScene,
  SwimlaneBoardScene,
} from './blocks/ProcessStateBlocks';
import {
  ApiEndpointScene,
  ArchitectureLayersScene,
  DbSchemaScene,
  LogStreamScene,
} from './blocks/DevInfraBlocks';
import {
  FishboneCauseScene,
  OrgTreeScene,
  SankeyFlowScene,
  VennDiagramScene,
} from './blocks/RootCauseTreeBlocks';
import {
  ChapterSpotlightScene,
  KeyTakeawaysScene,
  NotificationFeedScene,
  SplitHeadlineScene,
  WarningPitfallScene,
} from './blocks/EditorialFeedBlocks';
import {
  BentoTeaserHookScene,
  CommandPaletteHookScene,
  KineticMetricHookScene,
  KineticWordStackScene,
  TerminalErrorHookScene,
} from './blocks/IntroHookBlocks';
import { CustomSvgScene } from './blocks/CustomSvgScene';
import {
  computeImageSequenceSchedule,
  ImageCalloutPinsScene,
  ImageCursorWalkthroughScene,
  ImageSequenceStepsScene,
  ImageSplitScene,
  ImageSpotlightScene,
  VideoClipScene,
} from './blocks/ImageExplainBlocks';
import {
  BigWordImpactScene,
  FloatingWordCloudScene,
  GlitchAlertTextScene,
  KineticTextScene,
  TypewriterHighlightScene,
} from './blocks/TypographyBlocks';
import {
  AnimatedChecklistScene,
  AreaStackChartScene,
  BubblePopCalloutScene,
  CircularProgressRingsScene,
  CountdownTimerHookScene,
  FlipCardRevealScene,
  LowerThirdCardScene,
  MarqueeRibbonScene,
  ProgressBarRaceScene,
  SplitFlapBoardScene,
} from './blocks/MotionPackBlocks';
import {
  MatrixFeatureMapScene,
  SliderSpectrumScene,
  TradeoffTriangleScene,
  VersusScoreboardScene,
} from './blocks/CompareDecisionExtraBlocks';
import {
  BranchMergeFlowScene,
  CicdPipelineScene,
  EventBusStreamScene,
  RetryBackoffLoopScene,
} from './blocks/FlowStateExtraBlocks';
import {
  CohortRetentionScene,
  FlamegraphProfileScene,
  LatencyPercentileScene,
  SparklineKpiStripScene,
} from './blocks/DataTrendExtraBlocks';
import {
  DnsTlsHandshakeScene,
  DockerComposeStackScene,
  JsonPayloadInspectorScene,
  MemoryHeapLayoutScene,
} from './blocks/TechInfraExtraBlocks';
import {
  GlossaryCardsScene,
  MythVsRealityScene,
  TldrBannerScene,
} from './blocks/CalloutExtraBlocks';
import {
  DependencyChordScene,
  LayerOnionRingsScene,
} from './blocks/StructureExtraBlocks';
import {
  IdeInlineDiffScene,
  ToastAlertStackScene,
} from './blocks/MockupExtraBlocks';

export const episodePropsSchema = z.object({
  themeName: z.enum(THEME_NAMES as [ThemeName, ...ThemeName[]]),
  channelName: z.string(),
  showSubtitles: z.boolean(),
  showBranding: z.boolean(),
  showProgressBar: z.boolean().default(true),
  enableVoiceover: z.boolean(),
  enableSfx: z.boolean(),
  bgmTrack: z.enum(BGM_TRACK_IDS as unknown as [BgmTrackId, ...BgmTrackId[]]).optional().default('none'),
  bgmVolume: z.number().min(0).max(0.5).optional().default(0.1),
});

export type EpisodeControlProps = z.infer<typeof episodePropsSchema>;

interface EpisodePlayerProps extends EpisodeControlProps {
  timeline: CompiledEpisodeTimeline;
}

type ThemeTokens = (typeof THEMES)[ThemeName];

type VisualRendererMap = {
  [K in VisualBlockSpec['type']]: (
    visual: Extract<VisualBlockSpec, { type: K }>,
    theme: ThemeTokens,
    durationInFrames: number
  ) => React.ReactNode;
};

const VISUAL_BLOCK_RENDERERS: VisualRendererMap = {
  'hero-orbit': (visual, theme, durationInFrames) => (
        <HeroOrbitScene
          headline={visual.headline}
          subheadline={visual.subheadline}
          badges={visual.badges}
          theme={theme}
        />
  ),
  'comparison-split': (visual, theme, durationInFrames) => (
        <ComparisonSplit
          heading={visual.heading}
          left={visual.left}
          right={visual.right}
          theme={theme}
        />
  ),
  'sandbox-diagram': (visual, theme, durationInFrames) => (
        <SandboxDiagram
          externalLabel={visual.externalLabel}
          sandboxLabel={visual.sandboxLabel}
          windowTitle={visual.windowTitle}
          blockedText={visual.blockedText}
          theme={theme}
        />
  ),
  'system-prompt': (visual, theme, durationInFrames) => (
        <SystemPromptScene
          windowTitle={visual.windowTitle}
          roleTitle={visual.roleTitle}
          guardLabel={visual.guardLabel}
          guardIcon={visual.guardIcon}
          terminalLines={visual.terminalLines}
          pills={visual.pills}
          theme={theme}
        />
  ),
  'hex-swarm': (visual, theme, durationInFrames) => (
        <HexSwarmScene
          centerLabel={visual.centerLabel}
          workerLabels={visual.workerLabels}
          title={visual.title}
          subtitle={visual.subtitle}
          theme={theme}
        />
  ),
  'checklist-table': (visual, theme, durationInFrames) => (
        <ChecklistTable
          leftHeader={visual.leftHeader}
          rightHeader={visual.rightHeader}
          rows={visual.rows}
          theme={theme}
        />
  ),
  'mode-toggle': (visual, theme, durationInFrames) => {
      const switchAtFrame = Math.round(durationInFrames * (visual.switchRatio ?? 0.38));
      return (
        <ModeToggleScene
          windowTitle={visual.windowTitle}
          leftLabel={visual.leftLabel}
          rightLabel={visual.rightLabel}
          leftDesc={visual.leftDesc}
          rightDesc={visual.rightDesc}
          switchAtFrame={switchAtFrame}
          theme={theme}
        />
      );
    },
  'topology-flow': (visual, theme, durationInFrames) => (
        <TopologyScene
          sources={visual.sources}
          hub={visual.hub}
          targets={visual.targets}
          theme={theme}
        />
  ),
  'prompt-template': (visual, theme, durationInFrames) => (
        <PromptTemplateScene
          windowTitle={visual.windowTitle}
          headerBadge={visual.headerBadge}
          rules={visual.rules}
          theme={theme}
        />
  ),
  'step-pipeline': (visual, theme, durationInFrames) => (
        <StepPipelineScene
          heading={visual.heading}
          steps={visual.steps}
          theme={theme}
        />
  ),
  'bar-chart': (visual, theme, durationInFrames) => (
        <BarChartScene
          heading={visual.heading}
          unit={visual.unit}
          bars={visual.bars}
          theme={theme}
        />
  ),
  'stat-counter': (visual, theme, durationInFrames) => (
        <StatCounterScene
          heading={visual.heading}
          stats={visual.stats}
          theme={theme}
        />
  ),
  'donut-chart': (visual, theme, durationInFrames) => (
        <DonutChartScene
          heading={visual.heading}
          centerValue={visual.centerValue}
          centerLabel={visual.centerLabel}
          segments={visual.segments}
          theme={theme}
        />
  ),
  'milestone-timeline': (visual, theme, durationInFrames) => (
        <MilestoneTimelineScene
          heading={visual.heading}
          milestones={visual.milestones}
          theme={theme}
        />
  ),
  'before-after': (visual, theme, durationInFrames) => (
        <BeforeAfterScene
          heading={visual.heading}
          beforeTitle={visual.beforeTitle}
          beforePoints={visual.beforePoints}
          afterTitle={visual.afterTitle}
          afterPoints={visual.afterPoints}
          impactBadge={visual.impactBadge}
          theme={theme}
        />
  ),
  'code-diff': (visual, theme, durationInFrames) => (
        <CodeDiffScene
          windowTitle={visual.windowTitle}
          language={visual.language}
          lines={visual.lines}
          theme={theme}
        />
  ),
  'sequence-diagram': (visual, theme, durationInFrames) => (
        <SequenceDiagramScene
          heading={visual.heading}
          actors={visual.actors}
          messages={visual.messages}
          theme={theme}
        />
  ),
  'file-tree': (visual, theme, durationInFrames) => (
        <FileTreeScene
          windowTitle={visual.windowTitle}
          entries={visual.entries}
          calloutTitle={visual.calloutTitle}
          calloutDesc={visual.calloutDesc}
          theme={theme}
        />
  ),
  'quote-callout': (visual, theme, durationInFrames) => (
        <QuoteCalloutScene
          quote={visual.quote}
          author={visual.author}
          roleOrSource={visual.roleOrSource}
          badge={visual.badge}
          theme={theme}
        />
  ),
  'feature-grid': (visual, theme, durationInFrames) => (
        <FeatureGridScene
          heading={visual.heading}
          items={visual.items}
          theme={theme}
        />
  ),
  'faq-cards': (visual, theme, durationInFrames) => (
        <FaqCardsScene
          heading={visual.heading}
          items={visual.items}
          theme={theme}
        />
  ),
  'mind-map': (visual, theme, durationInFrames) => (
        <MindMapScene
          centerTitle={visual.centerTitle}
          centerSub={visual.centerSub}
          branches={visual.branches}
          theme={theme}
        />
  ),
  'pyramid-layers': (visual, theme, durationInFrames) => (
        <PyramidLayersScene
          heading={visual.heading}
          layers={visual.layers}
          theme={theme}
        />
  ),
  'funnel-flow': (visual, theme, durationInFrames) => (
        <FunnelFlowScene
          heading={visual.heading}
          stages={visual.stages}
          theme={theme}
        />
  ),
  'chat-bubbles': (visual, theme, durationInFrames) => (
        <ChatBubblesScene
          windowTitle={visual.windowTitle}
          messages={visual.messages}
          theme={theme}
        />
  ),
  'browser-mockup': (visual, theme, durationInFrames) => (
        <BrowserMockupScene
          url={visual.url}
          pageTitle={visual.pageTitle}
          statusBadge={visual.statusBadge}
          cards={visual.cards}
          theme={theme}
        />
  ),
  'phone-mockup': (visual, theme, durationInFrames) => (
        <PhoneMockupScene
          appTitle={visual.appTitle}
          screenSubtitle={visual.screenSubtitle}
          screenItems={visual.screenItems}
          sidePoints={visual.sidePoints}
          theme={theme}
        />
  ),
  'line-trend': (visual, theme, durationInFrames) => (
        <LineTrendScene
          heading={visual.heading}
          unit={visual.unit}
          points={visual.points}
          theme={theme}
        />
  ),
  'radar-chart': (visual, theme, durationInFrames) => (
        <RadarChartScene
          heading={visual.heading}
          seriesName={visual.seriesName}
          baselineName={visual.baselineName}
          axes={visual.axes}
          theme={theme}
        />
  ),
  'gauge-meter': (visual, theme, durationInFrames) => (
        <GaugeMeterScene
          heading={visual.heading}
          value={visual.value}
          maxValue={visual.maxValue}
          unit={visual.unit}
          statusLabel={visual.statusLabel}
          subMetrics={visual.subMetrics}
          theme={theme}
        />
  ),
  'waterfall-chart': (visual, theme, durationInFrames) => (
        <WaterfallChartScene
          heading={visual.heading}
          unit={visual.unit}
          steps={visual.steps}
          theme={theme}
        />
  ),
  'heatmap-grid': (visual, theme, durationInFrames) => (
        <HeatmapGridScene
          heading={visual.heading}
          colHeaders={visual.colHeaders}
          rows={visual.rows}
          theme={theme}
        />
  ),
  'quadrant-matrix': (visual, theme, durationInFrames) => (
        <QuadrantMatrixScene
          heading={visual.heading}
          xAxisLeft={visual.xAxisLeft}
          xAxisRight={visual.xAxisRight}
          yAxisBottom={visual.yAxisBottom}
          yAxisTop={visual.yAxisTop}
          quadrantLabels={visual.quadrantLabels}
          items={visual.items}
          theme={theme}
        />
  ),
  'pros-cons': (visual, theme, durationInFrames) => (
        <ProsConsScene
          heading={visual.heading}
          prosTitle={visual.prosTitle}
          pros={visual.pros}
          consTitle={visual.consTitle}
          cons={visual.cons}
          verdict={visual.verdict}
          theme={theme}
        />
  ),
  'three-tier-cards': (visual, theme, durationInFrames) => (
        <ThreeTierCardsScene
          heading={visual.heading}
          tiers={visual.tiers}
          theme={theme}
        />
  ),
  'swimlane-board': (visual, theme, durationInFrames) => (
        <SwimlaneBoardScene
          heading={visual.heading}
          lanes={visual.lanes}
          theme={theme}
        />
  ),
  'loop-flywheel': (visual, theme, durationInFrames) => (
        <LoopFlywheelScene
          centerTitle={visual.centerTitle}
          centerSub={visual.centerSub}
          nodes={visual.nodes}
          theme={theme}
        />
  ),
  'kanban-board': (visual, theme, durationInFrames) => (
        <KanbanBoardScene
          heading={visual.heading}
          columns={visual.columns}
          theme={theme}
        />
  ),
  'state-machine': (visual, theme, durationInFrames) => (
        <StateMachineScene
          heading={visual.heading}
          states={visual.states}
          transitions={visual.transitions}
          theme={theme}
        />
  ),
  'api-endpoint': (visual, theme, durationInFrames) => (
        <ApiEndpointScene
          method={visual.method}
          endpoint={visual.endpoint}
          statusText={visual.statusText}
          latency={visual.latency}
          requestLines={visual.requestLines}
          responseLines={visual.responseLines}
          theme={theme}
        />
  ),
  'db-schema': (visual, theme, durationInFrames) => (
        <DbSchemaScene
          heading={visual.heading}
          relationLabel={visual.relationLabel}
          tables={visual.tables}
          theme={theme}
        />
  ),
  'architecture-layers': (visual, theme, durationInFrames) => (
        <ArchitectureLayersScene
          heading={visual.heading}
          layers={visual.layers}
          theme={theme}
        />
  ),
  'log-stream': (visual, theme, durationInFrames) => (
        <LogStreamScene
          windowTitle={visual.windowTitle}
          summaryBadge={visual.summaryBadge}
          logs={visual.logs}
          theme={theme}
        />
  ),
  'fishbone-cause': (visual, theme, durationInFrames) => (
        <FishboneCauseScene
          effectTitle={visual.effectTitle}
          categories={visual.categories}
          theme={theme}
        />
  ),
  'venn-diagram': (visual, theme, durationInFrames) => (
        <VennDiagramScene
          heading={visual.heading}
          leftCircle={visual.leftCircle}
          rightCircle={visual.rightCircle}
          overlapTitle={visual.overlapTitle}
          overlapDesc={visual.overlapDesc}
          theme={theme}
        />
  ),
  'org-tree': (visual, theme, durationInFrames) => (
        <OrgTreeScene
          rootTitle={visual.rootTitle}
          rootSub={visual.rootSub}
          childrenNodes={visual.childrenNodes}
          theme={theme}
        />
  ),
  'sankey-flow': (visual, theme, durationInFrames) => (
        <SankeyFlowScene
          heading={visual.heading}
          sourceTitle={visual.sourceTitle}
          sourceTotal={visual.sourceTotal}
          flows={visual.flows}
          theme={theme}
        />
  ),
  'chapter-spotlight': (visual, theme, durationInFrames) => (
        <ChapterSpotlightScene
          chapterNum={visual.chapterNum}
          kicker={visual.kicker}
          title={visual.title}
          subtitle={visual.subtitle}
          tags={visual.tags}
          theme={theme}
        />
  ),
  'split-headline': (visual, theme, durationInFrames) => (
        <SplitHeadlineScene
          kicker={visual.kicker}
          headline={visual.headline}
          subheadline={visual.subheadline}
          previews={visual.previews}
          theme={theme}
        />
  ),
  'warning-pitfall': (visual, theme, durationInFrames) => (
        <WarningPitfallScene
          heading={visual.heading}
          pitfallTitle={visual.pitfallTitle}
          pitfallDesc={visual.pitfallDesc}
          fixTitle={visual.fixTitle}
          fixDesc={visual.fixDesc}
          tipBadge={visual.tipBadge}
          theme={theme}
        />
  ),
  'key-takeaways': (visual, theme, durationInFrames) => (
        <KeyTakeawaysScene
          heading={visual.heading}
          badge={visual.badge}
          takeaways={visual.takeaways}
          theme={theme}
        />
  ),
  'notification-feed': (visual, theme, durationInFrames) => (
        <NotificationFeedScene
          heading={visual.heading}
          channelLabel={visual.channelLabel}
          notifications={visual.notifications}
          theme={theme}
        />
  ),
  'command-palette-hook': (visual, theme, durationInFrames) => (
        <CommandPaletteHookScene
          headline={visual.headline}
          triggerKey={visual.triggerKey}
          commands={visual.commands}
          theme={theme}
        />
  ),
  'terminal-error-hook': (visual, theme, durationInFrames) => (
        <TerminalErrorHookScene
          windowTitle={visual.windowTitle}
          commandLine={visual.commandLine}
          errorLines={visual.errorLines}
          headline={visual.headline}
          solutionBadge={visual.solutionBadge}
          theme={theme}
        />
  ),
  'kinetic-metric-hook': (visual, theme, durationInFrames) => (
        <KineticMetricHookScene
          metricValue={visual.metricValue}
          metricLabel={visual.metricLabel}
          headline={visual.headline}
          subheadline={visual.subheadline}
          accentBadge={visual.accentBadge}
          theme={theme}
        />
  ),
  'kinetic-word-stack': (visual, theme, durationInFrames) => (
        <KineticWordStackScene
          words={visual.words}
          punchline={visual.punchline}
          subheadline={visual.subheadline}
          theme={theme}
        />
  ),
  'bento-teaser-hook': (visual, theme, durationInFrames) => (
        <BentoTeaserHookScene
          headline={visual.headline}
          badge={visual.badge}
          teasers={visual.teasers}
          theme={theme}
        />
  ),
  'slider-spectrum': (visual, theme, durationInFrames) => (
        <SliderSpectrumScene
          heading={visual.heading}
          leftPole={visual.leftPole}
          rightPole={visual.rightPole}
          markers={visual.markers}
          theme={theme}
        />
  ),
  'tradeoff-triangle': (visual, theme, durationInFrames) => (
        <TradeoffTriangleScene
          heading={visual.heading}
          vertices={visual.vertices}
          focusEdge={visual.focusEdge}
          focusNote={visual.focusNote}
          theme={theme}
        />
  ),
  'matrix-feature-map': (visual, theme, durationInFrames) => (
        <MatrixFeatureMapScene
          heading={visual.heading}
          columns={visual.columns}
          highlightColIndex={visual.highlightColIndex}
          rows={visual.rows}
          theme={theme}
        />
  ),
  'versus-scoreboard': (visual, theme, durationInFrames) => (
        <VersusScoreboardScene
          heading={visual.heading}
          leftName={visual.leftName}
          rightName={visual.rightName}
          rounds={visual.rounds}
          verdictBadge={visual.verdictBadge}
          theme={theme}
        />
  ),
  'cicd-pipeline': (visual, theme, durationInFrames) => (
        <CicdPipelineScene
          heading={visual.heading}
          triggerLabel={visual.triggerLabel}
          stages={visual.stages}
          theme={theme}
        />
  ),
  'branch-merge-flow': (visual, theme, durationInFrames) => (
        <BranchMergeFlowScene
          heading={visual.heading}
          mainBranchLabel={visual.mainBranchLabel}
          nodes={visual.nodes}
          theme={theme}
        />
  ),
  'retry-backoff-loop': (visual, theme, durationInFrames) => (
        <RetryBackoffLoopScene
          heading={visual.heading}
          policyBadge={visual.policyBadge}
          attempts={visual.attempts}
          theme={theme}
        />
  ),
  'event-bus-stream': (visual, theme, durationInFrames) => (
        <EventBusStreamScene
          heading={visual.heading}
          publishers={visual.publishers}
          busTopic={visual.busTopic}
          subscribers={visual.subscribers}
          eventPayload={visual.eventPayload}
          theme={theme}
        />
  ),
  'flamegraph-profile': (visual, theme, durationInFrames) => (
        <FlamegraphProfileScene
          heading={visual.heading}
          totalDurationLabel={visual.totalDurationLabel}
          spans={visual.spans}
          theme={theme}
        />
  ),
  'cohort-retention': (visual, theme, durationInFrames) => (
        <CohortRetentionScene
          heading={visual.heading}
          periods={visual.periods}
          rows={visual.rows}
          theme={theme}
        />
  ),
  'sparkline-kpi-strip': (visual, theme, durationInFrames) => (
        <SparklineKpiStripScene
          heading={visual.heading}
          items={visual.items}
          theme={theme}
        />
  ),
  'latency-percentile': (visual, theme, durationInFrames) => (
        <LatencyPercentileScene
          heading={visual.heading}
          slaTargetMs={visual.slaTargetMs}
          buckets={visual.buckets}
          theme={theme}
        />
  ),
  'json-payload-inspector': (visual, theme, durationInFrames) => (
        <JsonPayloadInspectorScene
          heading={visual.heading}
          endpointBadge={visual.endpointBadge}
          fields={visual.fields}
          theme={theme}
        />
  ),
  'dns-tls-handshake': (visual, theme, durationInFrames) => (
        <DnsTlsHandshakeScene
          heading={visual.heading}
          hops={visual.hops}
          totalLatencyBadge={visual.totalLatencyBadge}
          theme={theme}
        />
  ),
  'memory-heap-layout': (visual, theme, durationInFrames) => (
        <MemoryHeapLayoutScene
          heading={visual.heading}
          tiers={visual.tiers}
          theme={theme}
        />
  ),
  'docker-compose-stack': (visual, theme, durationInFrames) => (
        <DockerComposeStackScene
          heading={visual.heading}
          networkLabel={visual.networkLabel}
          services={visual.services}
          theme={theme}
        />
  ),
  'myth-vs-reality': (visual, theme, durationInFrames) => (
        <MythVsRealityScene
          heading={visual.heading}
          pairs={visual.pairs}
          theme={theme}
        />
  ),
  'tldr-banner': (visual, theme, durationInFrames) => (
        <TldrBannerScene
          badge={visual.badge}
          statement={visual.statement}
          supportingLine={visual.supportingLine}
          icon={visual.icon}
          theme={theme}
        />
  ),
  'glossary-cards': (visual, theme, durationInFrames) => (
        <GlossaryCardsScene
          heading={visual.heading}
          terms={visual.terms}
          theme={theme}
        />
  ),
  'dependency-chord': (visual, theme, durationInFrames) => (
        <DependencyChordScene
          heading={visual.heading}
          modules={visual.modules}
          links={visual.links}
          theme={theme}
        />
  ),
  'layer-onion-rings': (visual, theme, durationInFrames) => (
        <LayerOnionRingsScene
          heading={visual.heading}
          rings={visual.rings}
          theme={theme}
        />
  ),
  'ide-inline-diff': (visual, theme, durationInFrames) => (
        <IdeInlineDiffScene
          fileName={visual.fileName}
          contextBefore={visual.contextBefore}
          removedLine={visual.removedLine}
          suggestedLine={visual.suggestedLine}
          aiPromptNote={visual.aiPromptNote}
          acceptLabel={visual.acceptLabel}
          theme={theme}
        />
  ),
  'toast-alert-stack': (visual, theme, durationInFrames) => (
        <ToastAlertStackScene
          heading={visual.heading}
          toasts={visual.toasts}
          theme={theme}
        />
  ),
  'image-spotlight': (visual, theme, durationInFrames) => (
        <ImageSpotlightScene
          heading={visual.heading}
          imagePath={visual.imagePath}
          caption={visual.caption}
          zoomScale={visual.zoomScale}
          frameStyle={visual.frameStyle}
          focuses={visual.focuses}
          durationInFrames={durationInFrames}
          theme={theme}
        />
  ),
  'image-split': (visual, theme, durationInFrames) => (
        <ImageSplitScene
          heading={visual.heading}
          imagePath={visual.imagePath}
          imageCaption={visual.imageCaption}
          badge={visual.badge}
          layout={visual.layout}
          frameStyle={visual.frameStyle}
          points={visual.points}
          theme={theme}
        />
  ),
  'image-cursor-walkthrough': (visual, theme, durationInFrames) => (
        <ImageCursorWalkthroughScene
          heading={visual.heading}
          imagePath={visual.imagePath}
          caption={visual.caption}
          zoomOnAction={visual.zoomOnAction}
          frameStyle={visual.frameStyle}
          steps={visual.steps}
          durationInFrames={durationInFrames}
          theme={theme}
        />
  ),
  'image-callout-pins': (visual, theme, durationInFrames) => (
        <ImageCalloutPinsScene
          heading={visual.heading}
          imagePath={visual.imagePath}
          caption={visual.caption}
          frameStyle={visual.frameStyle}
          pins={visual.pins}
          durationInFrames={durationInFrames}
          theme={theme}
        />
  ),
  'image-sequence-steps': (visual, theme, durationInFrames) => (
        <ImageSequenceStepsScene
          heading={visual.heading}
          frameStyle={visual.frameStyle}
          defaultTransition={visual.defaultTransition}
          steps={visual.steps}
          durationInFrames={durationInFrames}
          theme={theme}
        />
  ),
  'video-clip': (visual, theme, durationInFrames) => (
        <VideoClipScene
          heading={visual.heading}
          videoPath={visual.videoPath}
          caption={visual.caption}
          frameStyle={visual.frameStyle}
          muted={visual.muted}
          loop={visual.loop}
          startFromSec={visual.startFromSec}
          playbackRate={visual.playbackRate}
          durationInFrames={durationInFrames}
          theme={theme}
        />
  ),
  'kinetic-text': (visual, theme, durationInFrames) => (
        <KineticTextScene
          text={visual.text}
          effect={visual.effect}
          kicker={visual.kicker}
          subline={visual.subline}
          highlightWords={visual.highlightWords}
          align={visual.align}
          theme={theme}
        />
  ),
  'big-word-impact': (visual, theme, durationInFrames) => (
        <BigWordImpactScene
          word={visual.word}
          kicker={visual.kicker}
          subline={visual.subline}
          watermark={visual.watermark}
          badge={visual.badge}
          theme={theme}
        />
  ),
  'typewriter-highlight': (visual, theme, durationInFrames) => (
        <TypewriterHighlightScene
          text={visual.text}
          highlights={visual.highlights}
          kicker={visual.kicker}
          authorOrSource={visual.authorOrSource}
          showCursor={visual.showCursor}
          theme={theme}
        />
  ),
  'glitch-alert-text': (visual, theme, durationInFrames) => (
        <GlitchAlertTextScene
          headline={visual.headline}
          tag={visual.tag}
          subline={visual.subline}
          severity={visual.severity}
          theme={theme}
        />
  ),
  'floating-word-cloud': (visual, theme, durationInFrames) => (
        <FloatingWordCloudScene
          heading={visual.heading}
          centerWord={visual.centerWord}
          chips={visual.chips}
          theme={theme}
        />
  ),
  'lower-third-card': (visual, theme) => (
    <LowerThirdCardScene
      kicker={visual.kicker}
      title={visual.title}
      subtitle={visual.subtitle}
      badge={visual.badge}
      icon={visual.icon}
      imagePath={visual.imagePath}
      theme={theme}
    />
  ),
  'flip-card-reveal': (visual, theme, durationInFrames) => (
    <FlipCardRevealScene
      heading={visual.heading}
      frontBadge={visual.frontBadge}
      frontTitle={visual.frontTitle}
      frontDesc={visual.frontDesc}
      backBadge={visual.backBadge}
      backTitle={visual.backTitle}
      backDesc={visual.backDesc}
      durationInFrames={durationInFrames}
      theme={theme}
    />
  ),
  'marquee-ribbon': (visual, theme) => (
    <MarqueeRibbonScene
      heading={visual.heading}
      centerHighlight={visual.centerHighlight}
      topItems={visual.topItems}
      bottomItems={visual.bottomItems}
      theme={theme}
    />
  ),
  'countdown-timer-hook': (visual, theme, durationInFrames) => (
    <CountdownTimerHookScene
      kicker={visual.kicker}
      fromNum={visual.fromNum}
      toNum={visual.toNum}
      unit={visual.unit}
      headline={visual.headline}
      subline={visual.subline}
      durationInFrames={durationInFrames}
      theme={theme}
    />
  ),
  'circular-progress-rings': (visual, theme) => (
    <CircularProgressRingsScene
      heading={visual.heading}
      rings={visual.rings}
      theme={theme}
    />
  ),
  'progress-bar-race': (visual, theme) => (
    <ProgressBarRaceScene
      heading={visual.heading}
      unit={visual.unit}
      items={visual.items}
      theme={theme}
    />
  ),
  'area-stack-chart': (visual, theme) => (
    <AreaStackChartScene
      heading={visual.heading}
      unit={visual.unit}
      labels={visual.labels}
      series={visual.series}
      theme={theme}
    />
  ),
  'animated-checklist': (visual, theme) => (
    <AnimatedChecklistScene
      heading={visual.heading}
      badge={visual.badge}
      items={visual.items}
      theme={theme}
    />
  ),
  'bubble-pop-callout': (visual, theme) => (
    <BubblePopCalloutScene
      kicker={visual.kicker}
      mainWord={visual.mainWord}
      bubbles={visual.bubbles}
      subline={visual.subline}
      theme={theme}
    />
  ),
  'split-flap-board': (visual, theme, durationInFrames) => (
    <SplitFlapBoardScene
      heading={visual.heading}
      fromText={visual.fromText}
      toText={visual.toText}
      tag={visual.tag}
      subline={visual.subline}
      durationInFrames={durationInFrames}
      theme={theme}
    />
  ),
  'custom-svg': (visual, theme, durationInFrames) => (
        <CustomSvgScene
          title={visual.title}
          subtitle={visual.subtitle}
          viewBox={visual.viewBox}
          svgLayers={visual.svgLayers}
          motion={visual.motion}
          theme={theme}
        />
  ),
};

export const VisualBlockDispatcher: React.FC<{
  visual: VisualBlockSpec;
  durationInFrames: number;
  themeName: ThemeName;
}> = ({ visual, durationInFrames, themeName }) => {
  const theme = THEMES[themeName];
  const renderBlock = VISUAL_BLOCK_RENDERERS[visual.type] as (
    v: VisualBlockSpec,
    t: ThemeTokens,
    d: number
  ) => React.ReactNode;
  return <>{renderBlock ? renderBlock(visual, theme, durationInFrames) : null}</>;
};

/** 供積木挑選器縮圖預覽使用的單幕畫布元件 */
export const SingleBlockPreview: React.FC<{
  visual: VisualBlockSpec;
  themeName: ThemeName;
}> = ({ visual, themeName }) => {
  const theme = THEMES[themeName];
  return (
    <StageCanvas theme={theme} channelName="" showBranding={false}>
      <BeatPacingProvider
        value={{
          durationInFrames: 90,
          audioDurationFrames: 90,
          subtitles: [],
          isPreview: true,
        }}
      >
        <VisualBlockDispatcher visual={visual} durationInFrames={90} themeName={themeName} />
      </BeatPacingProvider>
    </StageCanvas>
  );
};

// 未指定轉場時的自動輪替順序（確保相鄰兩幕不重複）
const AUTO_TRANSITIONS: Exclude<TransitionType, 'none'>[] = [
  'fade',
  'zoom-in',
  'slide-left',
  'slide-up',
  'blur-dissolve',
  'wipe-right',
  'iris-reveal',
  'clock-wipe',
  'flip-3d',
];

const DEFAULT_FONT_SCALE = 1.15;

const BeatVisualRenderer: React.FC<{
  durationInFrames: number;
  visual: VisualBlockSpec;
  themeName: ThemeName;
  beatIndex: number;
  transition?: TransitionType;
  visualScale?: number;
  fontScale?: number;
}> = ({
  durationInFrames,
  visual,
  themeName,
  beatIndex,
  transition,
  visualScale,
  fontScale,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const contentRef = useRef<HTMLDivElement | null>(null);

  const resolvedTransition: TransitionType =
    transition ?? AUTO_TRANSITIONS[beatIndex % AUTO_TRANSITIONS.length];
  const userScale =
    typeof visualScale === 'number' && Number.isFinite(visualScale)
      ? Math.max(0.75, Math.min(1.4, visualScale))
      : 1;
  const userFontScale =
    typeof fontScale === 'number' && Number.isFinite(fontScale)
      ? Math.max(0.75, Math.min(1.6, fontScale))
      : DEFAULT_FONT_SCALE;

  // 純字體大小倍率：僅在倍率或 visual 變更時套用，避免每影格全樹 querySelectorAll('*') 造成效能瓶頸
  useLayoutEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    const isDefault = Math.abs(userFontScale - 1) < 1e-3;
    if (isDefault && !root.dataset.hasFontScaled) {
      return;
    }

    const applyToElement = (el: Element) => {
      if (el instanceof HTMLElement) {
        const inlineFs = el.style.fontSize;
        if (inlineFs && inlineFs.endsWith('px')) {
          let base = Number(el.dataset.baseFontSize);
          if (!Number.isFinite(base) || base <= 0) {
            base = parseFloat(inlineFs);
            if (Number.isFinite(base) && base > 0) {
              el.dataset.baseFontSize = String(base);
            }
          }
          if (Number.isFinite(base) && base > 0) {
            const target = isDefault ? `${base}px` : `${(base * userFontScale).toFixed(2)}px`;
            if (el.style.fontSize !== target) {
              el.style.fontSize = target;
            }
          }
        }
      } else if (el instanceof SVGElement) {
        const attrFs = el.getAttribute('font-size');
        if (attrFs) {
          let base = Number(el.getAttribute('data-base-font-size'));
          if (!Number.isFinite(base) || base <= 0) {
            base = parseFloat(attrFs);
            if (Number.isFinite(base) && base > 0) {
              el.setAttribute('data-base-font-size', String(base));
            }
          }
          if (Number.isFinite(base) && base > 0) {
            const target = isDefault ? String(base) : (base * userFontScale).toFixed(2);
            if (attrFs !== target) {
              el.setAttribute('font-size', target);
            }
          }
        }
      }
    };

    const applyTree = (container: Element) => {
      const nodes = container.querySelectorAll<HTMLElement | SVGElement>('*');
      for (let i = 0; i < nodes.length; i += 1) {
        applyToElement(nodes[i]);
      }
    };

    applyTree(root);
    if (isDefault) {
      delete root.dataset.hasFontScaled;
      return;
    }
    root.dataset.hasFontScaled = '1';

    // 僅針對動態插入的子節點補套縮放，不隨 frame 重掃整棵 DOM
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (let i = 0; i < m.addedNodes.length; i += 1) {
          const added = m.addedNodes[i];
          if (added instanceof Element) {
            applyToElement(added);
            applyTree(added);
          }
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [userFontScale, visual]);

  // 退場柔和淡出（最後 7 格）
  const exitStart = Math.max(0, durationInFrames - 7);
  const fadeOut = interpolate(frame, [exitStart, durationInFrames], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  if (resolvedTransition === 'none') {
    return (
      <AbsoluteFill
        style={{
          opacity: fadeOut,
          transform: userScale !== 1 ? `scale(${userScale.toFixed(4)})` : undefined,
          transformOrigin: 'center center',
        }}
      >
        <div ref={contentRef} style={{ width: '100%', height: '100%' }}>
          <VisualBlockDispatcher
            visual={visual}
            durationInFrames={durationInFrames}
            themeName={themeName}
          />
        </div>
      </AbsoluteFill>
    );
  }

  const enterProgress = spring({
    frame,
    fps,
    config: { damping: 16, stiffness: 130, mass: 0.9 },
  });
  const clampedEnter = Math.max(0, Math.min(1, enterProgress));
  const exitProgress = interpolate(frame, [exitStart, durationInFrames], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  let opacity = Math.min(
    interpolate(frame, [0, 10], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
    fadeOut
  );
  let translateX = 0;
  let translateY = 0;
  let transScale = 1;
  let rotateYDeg = 0;
  let blurPx = 0;
  let clipPath: string | undefined;
  let maskImage: string | undefined;

  switch (resolvedTransition) {
    case 'zoom-in':
      transScale =
        interpolate(enterProgress, [0, 1], [0.76, 1]) *
        interpolate(exitProgress, [0, 1], [1, 1.03]);
      break;
    case 'slide-left':
      translateX =
        interpolate(enterProgress, [0, 1], [380, 0]) +
        interpolate(exitProgress, [0, 1], [0, -120]);
      break;
    case 'slide-up':
      translateY =
        interpolate(enterProgress, [0, 1], [220, 0]) +
        interpolate(exitProgress, [0, 1], [0, -80]);
      break;
    case 'blur-dissolve':
      blurPx =
        interpolate(frame, [0, 15], [24, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }) +
        interpolate(exitProgress, [0, 1], [0, 12]);
      transScale = interpolate(enterProgress, [0, 1], [1.08, 1]);
      opacity = Math.min(
        interpolate(frame, [0, 14], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
        fadeOut
      );
      break;
    case 'wipe-right':
      opacity = fadeOut;
      if (clampedEnter < 0.999) {
        clipPath = `inset(0 ${((1 - clampedEnter) * 100).toFixed(2)}% 0 0)`;
      }
      break;
    case 'iris-reveal':
      opacity = fadeOut;
      if (clampedEnter < 0.999) {
        clipPath = `circle(${(clampedEnter * 85).toFixed(2)}% at 50% 50%)`;
      }
      break;
    case 'clock-wipe':
      opacity = fadeOut;
      if (clampedEnter < 0.999) {
        const deg = clampedEnter * 360;
        maskImage = `conic-gradient(from 0deg, #000 ${deg.toFixed(1)}deg, transparent ${(deg + 3).toFixed(1)}deg)`;
      }
      break;
    case 'flip-3d':
      rotateYDeg = interpolate(enterProgress, [0, 1], [75, 0]);
      transScale = interpolate(enterProgress, [0, 1], [0.88, 1]);
      break;
    case 'fade':
    default:
      opacity = Math.min(
        interpolate(frame, [0, 14], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        }),
        fadeOut
      );
      break;
  }

  const totalScale = transScale * userScale;
  const isStaticTransform =
    Math.abs(translateX) < 0.05 &&
    Math.abs(translateY) < 0.05 &&
    Math.abs(rotateYDeg) < 0.05 &&
    Math.abs(totalScale - 1) < 1e-4;

  const transformStr = isStaticTransform
    ? undefined
    : `${Math.abs(rotateYDeg) >= 0.05 ? 'perspective(1400px) ' : ''}translate3d(${translateX.toFixed(1)}px, ${translateY.toFixed(1)}px, 0)${Math.abs(rotateYDeg) >= 0.05 ? ` rotateY(${rotateYDeg.toFixed(2)}deg)` : ''} scale(${totalScale.toFixed(4)})`;

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: transformStr,
        transformOrigin: 'center center',
        filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : undefined,
        clipPath,
        maskImage,
        WebkitMaskImage: maskImage,
        overflow: 'hidden',
      }}
    >
      <div ref={contentRef} style={{ width: '100%', height: '100%' }}>
        <VisualBlockDispatcher
          visual={visual}
          durationInFrames={durationInFrames}
          themeName={themeName}
        />
      </div>
    </AbsoluteFill>
  );
};

function computeInteractiveSfxCues(
  visual: VisualBlockSpec,
  durationInFrames: number,
  fps = 30
): Array<{ frame: number; sfx: 'click' | 'pop'; volume: number }> {
  const safeDur = Math.max(36, durationInFrames || 120);
  const cues: Array<{ frame: number; sfx: 'click' | 'pop'; volume: number }> = [];

  if (visual.type === 'mode-toggle') {
    const offset = Math.round(safeDur * (visual.switchRatio ?? 0.38));
    if (offset > 5 && offset < safeDur) {
      cues.push({ frame: offset, sfx: 'click', volume: 0.55 });
    }
  } else if (visual.type === 'image-cursor-walkthrough') {
    const steps = (visual.steps || []).slice(0, 6);
    const introFrames = Math.min(12, Math.floor(safeDur * 0.16));
    const perStep = steps.length > 0 ? Math.max(18, (safeDur - introFrames) / steps.length) : safeDur;
    const clickStart = Math.min(10, Math.floor(perStep * 0.32));
    steps.forEach((step, idx) => {
      if (step.action !== 'hover') {
        const at = Math.round(introFrames + idx * perStep + clickStart);
        if (at > 2 && at < safeDur - 4) {
          cues.push({ frame: at, sfx: 'click', volume: 0.5 });
        }
      }
    });
  } else if (visual.type === 'image-callout-pins') {
    const pins = (visual.pins || []).slice(0, 6);
    const stagger = Math.max(8, Math.floor((safeDur * 0.45) / Math.max(1, pins.length)));
    pins.forEach((_, idx) => {
      const at = 8 + idx * stagger;
      if (at > 2 && at < safeDur - 4) {
        cues.push({ frame: at, sfx: 'pop', volume: 0.38 });
      }
    });
  } else if (visual.type === 'image-sequence-steps') {
    const schedule = computeImageSequenceSchedule(visual.steps || [], safeDur, fps);
    for (let idx = 1; idx < schedule.timings.length; idx += 1) {
      const at = schedule.timings[idx].startFrame;
      if (at > 4 && at < safeDur - 4) {
        cues.push({ frame: at, sfx: 'pop', volume: 0.4 });
      }
    }
  }

  return cues;
}

export const EpisodePlayer: React.FC<EpisodePlayerProps> = ({
  timeline,
  themeName,
  channelName,
  showSubtitles,
  showBranding,
  showProgressBar = true,
  enableVoiceover,
  enableSfx,
  bgmTrack = 'none',
  bgmVolume = 0.1,
}) => {
  const frame = useCurrentFrame();
  const theme = THEMES[themeName];

  const chapterEntries = useMemo(() => {
    const list: Array<{ startFrame: number; index: number; info: ChapterInfo }> = [];
    let idx = 0;
    for (const beat of timeline.beats) {
      if (beat.chapter) {
        list.push({
          startFrame: beat.startFrame,
          index: idx,
          info: {
            badgeText: beat.chapter.badgeText,
            title: beat.chapter.title,
            startFrame: beat.startFrame,
            bgPattern: beat.chapter.bgPattern,
          },
        });
        idx += 1;
      }
    }
    return list;
  }, [timeline.beats]);

  let activeChapter: ChapterInfo | undefined;
  let activeChapterIndex = -1;
  for (const ch of chapterEntries) {
    if (frame >= ch.startFrame) {
      activeChapterIndex = ch.index;
      activeChapter = ch.info;
    }
  }

  const allSubtitles: SubtitleCue[] = useMemo(
    () => timeline.beats.flatMap((b) => b.subtitles),
    [timeline.beats]
  );

  return (
    <StageCanvas
      theme={theme}
      channelName={channelName}
      showBranding={showBranding}
      chapter={activeChapter}
      chapterIndex={activeChapterIndex}
      bgPattern={timeline.bgPattern}
    >
      {bgmTrack && bgmTrack !== 'none' && (
        <Audio
          src={staticFile(`bgm/${bgmTrack}.wav`)}
          loop
          volume={(f) => {
            const baseVol = Math.max(0, Math.min(0.5, Number(bgmVolume) || 0.1));
            const fadeOutStart = Math.max(0, timeline.totalFrames - 30);
            if (f >= fadeOutStart) {
              return interpolate(f, [fadeOutStart, timeline.totalFrames], [baseVol, 0], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
            }
            return interpolate(f, [0, 15], [0, baseVol], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
          }}
        />
      )}

      {timeline.beats.map((beat, beatIndex) => {
        const interactiveCues = enableSfx
          ? computeInteractiveSfxCues(beat.visual, beat.durationInFrames, timeline.fps || 30)
          : [];

        return (
          <Sequence
            key={beat.id}
            from={beat.startFrame}
            durationInFrames={beat.durationInFrames}
          >
            <BeatPacingProvider
              value={{
                durationInFrames: beat.durationInFrames,
                audioDurationFrames: beat.audioDurationFrames || beat.durationInFrames,
                subtitles: (beat.subtitles || []).map((s) => ({
                  startFrame: Math.max(0, s.startFrame - beat.startFrame),
                  endFrame: Math.max(0, s.endFrame - beat.startFrame),
                  text: s.text,
                })),
                isPreview: false,
              }}
            >
              <BeatVisualRenderer
                durationInFrames={beat.durationInFrames}
                visual={beat.visual}
                themeName={themeName}
                beatIndex={beatIndex}
                transition={beat.transition}
                visualScale={beat.visualScale}
                fontScale={beat.fontScale}
              />
            </BeatPacingProvider>

            {enableVoiceover && <Audio src={staticFile(beat.audioFile)} volume={1} />}

            {enableSfx && beat.sfx && beat.sfx !== 'none' && (
              <Sequence durationInFrames={Math.max(1, Math.min(beat.durationInFrames, 36))}>
                <Audio src={staticFile(`sfx/${beat.sfx}.wav`)} volume={0.42} />
              </Sequence>
            )}

            {interactiveCues.map((cue, cIdx) => {
              const sfxDur = Math.max(1, Math.min(beat.durationInFrames - cue.frame, 30));
              return (
                <Sequence
                  key={`${beat.id}-sfx-${cIdx}`}
                  from={cue.frame}
                  durationInFrames={sfxDur}
                >
                  <Audio src={staticFile(`sfx/${cue.sfx}.wav`)} volume={cue.volume} />
                </Sequence>
              );
            })}
          </Sequence>
        );
      })}

      {showSubtitles && (
        <KineticSubtitle
          cues={allSubtitles}
          theme={theme}
          bottomOffset={showProgressBar ? 82 : 34}
        />
      )}

      {showProgressBar && (
        <VideoProgressBar
          beats={timeline.beats}
          totalFrames={timeline.totalFrames}
          theme={theme}
        />
      )}
    </StageCanvas>
  );
};
