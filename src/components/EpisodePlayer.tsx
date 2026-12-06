import React, { useLayoutEffect, useRef } from 'react';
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
import { THEMES, THEME_NAMES, ThemeName } from '../theme/tokens';
import { BGM_TRACK_IDS, BgmTrackId } from '../theme/bgm';
import { ChapterInfo, StageCanvas } from './StageCanvas';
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

export const VisualBlockDispatcher: React.FC<{
  visual: VisualBlockSpec;
  durationInFrames: number;
  themeName: ThemeName;
}> = ({ visual, durationInFrames, themeName }) => {
  const theme = THEMES[themeName];

  switch (visual.type) {
    case 'hero-orbit':
      return (
        <HeroOrbitScene
          headline={visual.headline}
          subheadline={visual.subheadline}
          badges={visual.badges}
          theme={theme}
        />
      );
    case 'comparison-split':
      return (
        <ComparisonSplit
          heading={visual.heading}
          left={visual.left}
          right={visual.right}
          theme={theme}
        />
      );
    case 'sandbox-diagram':
      return (
        <SandboxDiagram
          externalLabel={visual.externalLabel}
          sandboxLabel={visual.sandboxLabel}
          windowTitle={visual.windowTitle}
          blockedText={visual.blockedText}
          theme={theme}
        />
      );
    case 'system-prompt':
      return (
        <SystemPromptScene
          windowTitle={visual.windowTitle}
          roleTitle={visual.roleTitle}
          guardLabel={visual.guardLabel}
          guardIcon={visual.guardIcon}
          terminalLines={visual.terminalLines}
          pills={visual.pills}
          theme={theme}
        />
      );
    case 'hex-swarm':
      return (
        <HexSwarmScene
          centerLabel={visual.centerLabel}
          workerLabels={visual.workerLabels}
          title={visual.title}
          subtitle={visual.subtitle}
          theme={theme}
        />
      );
    case 'checklist-table':
      return (
        <ChecklistTable
          leftHeader={visual.leftHeader}
          rightHeader={visual.rightHeader}
          rows={visual.rows}
          theme={theme}
        />
      );
    case 'mode-toggle': {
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
    }
    case 'topology-flow':
      return (
        <TopologyScene
          sources={visual.sources}
          hub={visual.hub}
          targets={visual.targets}
          theme={theme}
        />
      );
    case 'prompt-template':
      return (
        <PromptTemplateScene
          windowTitle={visual.windowTitle}
          headerBadge={visual.headerBadge}
          rules={visual.rules}
          theme={theme}
        />
      );
    case 'step-pipeline':
      return (
        <StepPipelineScene
          heading={visual.heading}
          steps={visual.steps}
          theme={theme}
        />
      );
    case 'bar-chart':
      return (
        <BarChartScene
          heading={visual.heading}
          unit={visual.unit}
          bars={visual.bars}
          theme={theme}
        />
      );
    case 'stat-counter':
      return (
        <StatCounterScene
          heading={visual.heading}
          stats={visual.stats}
          theme={theme}
        />
      );
    case 'donut-chart':
      return (
        <DonutChartScene
          heading={visual.heading}
          centerValue={visual.centerValue}
          centerLabel={visual.centerLabel}
          segments={visual.segments}
          theme={theme}
        />
      );
    case 'milestone-timeline':
      return (
        <MilestoneTimelineScene
          heading={visual.heading}
          milestones={visual.milestones}
          theme={theme}
        />
      );
    case 'before-after':
      return (
        <BeforeAfterScene
          heading={visual.heading}
          beforeTitle={visual.beforeTitle}
          beforePoints={visual.beforePoints}
          afterTitle={visual.afterTitle}
          afterPoints={visual.afterPoints}
          impactBadge={visual.impactBadge}
          theme={theme}
        />
      );
    case 'code-diff':
      return (
        <CodeDiffScene
          windowTitle={visual.windowTitle}
          language={visual.language}
          lines={visual.lines}
          theme={theme}
        />
      );
    case 'sequence-diagram':
      return (
        <SequenceDiagramScene
          heading={visual.heading}
          actors={visual.actors}
          messages={visual.messages}
          theme={theme}
        />
      );
    case 'file-tree':
      return (
        <FileTreeScene
          windowTitle={visual.windowTitle}
          entries={visual.entries}
          calloutTitle={visual.calloutTitle}
          calloutDesc={visual.calloutDesc}
          theme={theme}
        />
      );
    case 'quote-callout':
      return (
        <QuoteCalloutScene
          quote={visual.quote}
          author={visual.author}
          roleOrSource={visual.roleOrSource}
          badge={visual.badge}
          theme={theme}
        />
      );
    case 'feature-grid':
      return (
        <FeatureGridScene
          heading={visual.heading}
          items={visual.items}
          theme={theme}
        />
      );
    case 'faq-cards':
      return (
        <FaqCardsScene
          heading={visual.heading}
          items={visual.items}
          theme={theme}
        />
      );
    case 'mind-map':
      return (
        <MindMapScene
          centerTitle={visual.centerTitle}
          centerSub={visual.centerSub}
          branches={visual.branches}
          theme={theme}
        />
      );
    case 'pyramid-layers':
      return (
        <PyramidLayersScene
          heading={visual.heading}
          layers={visual.layers}
          theme={theme}
        />
      );
    case 'funnel-flow':
      return (
        <FunnelFlowScene
          heading={visual.heading}
          stages={visual.stages}
          theme={theme}
        />
      );
    case 'chat-bubbles':
      return (
        <ChatBubblesScene
          windowTitle={visual.windowTitle}
          messages={visual.messages}
          theme={theme}
        />
      );
    case 'browser-mockup':
      return (
        <BrowserMockupScene
          url={visual.url}
          pageTitle={visual.pageTitle}
          statusBadge={visual.statusBadge}
          cards={visual.cards}
          theme={theme}
        />
      );
    case 'phone-mockup':
      return (
        <PhoneMockupScene
          appTitle={visual.appTitle}
          screenSubtitle={visual.screenSubtitle}
          screenItems={visual.screenItems}
          sidePoints={visual.sidePoints}
          theme={theme}
        />
      );
    case 'line-trend':
      return (
        <LineTrendScene
          heading={visual.heading}
          unit={visual.unit}
          points={visual.points}
          theme={theme}
        />
      );
    case 'radar-chart':
      return (
        <RadarChartScene
          heading={visual.heading}
          seriesName={visual.seriesName}
          baselineName={visual.baselineName}
          axes={visual.axes}
          theme={theme}
        />
      );
    case 'gauge-meter':
      return (
        <GaugeMeterScene
          heading={visual.heading}
          value={visual.value}
          maxValue={visual.maxValue}
          unit={visual.unit}
          statusLabel={visual.statusLabel}
          subMetrics={visual.subMetrics}
          theme={theme}
        />
      );
    case 'waterfall-chart':
      return (
        <WaterfallChartScene
          heading={visual.heading}
          unit={visual.unit}
          steps={visual.steps}
          theme={theme}
        />
      );
    case 'heatmap-grid':
      return (
        <HeatmapGridScene
          heading={visual.heading}
          colHeaders={visual.colHeaders}
          rows={visual.rows}
          theme={theme}
        />
      );
    case 'quadrant-matrix':
      return (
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
      );
    case 'pros-cons':
      return (
        <ProsConsScene
          heading={visual.heading}
          prosTitle={visual.prosTitle}
          pros={visual.pros}
          consTitle={visual.consTitle}
          cons={visual.cons}
          verdict={visual.verdict}
          theme={theme}
        />
      );
    case 'three-tier-cards':
      return (
        <ThreeTierCardsScene
          heading={visual.heading}
          tiers={visual.tiers}
          theme={theme}
        />
      );
    case 'swimlane-board':
      return (
        <SwimlaneBoardScene
          heading={visual.heading}
          lanes={visual.lanes}
          theme={theme}
        />
      );
    case 'loop-flywheel':
      return (
        <LoopFlywheelScene
          centerTitle={visual.centerTitle}
          centerSub={visual.centerSub}
          nodes={visual.nodes}
          theme={theme}
        />
      );
    case 'kanban-board':
      return (
        <KanbanBoardScene
          heading={visual.heading}
          columns={visual.columns}
          theme={theme}
        />
      );
    case 'state-machine':
      return (
        <StateMachineScene
          heading={visual.heading}
          states={visual.states}
          transitions={visual.transitions}
          theme={theme}
        />
      );
    case 'api-endpoint':
      return (
        <ApiEndpointScene
          method={visual.method}
          endpoint={visual.endpoint}
          statusText={visual.statusText}
          latency={visual.latency}
          requestLines={visual.requestLines}
          responseLines={visual.responseLines}
          theme={theme}
        />
      );
    case 'db-schema':
      return (
        <DbSchemaScene
          heading={visual.heading}
          relationLabel={visual.relationLabel}
          tables={visual.tables}
          theme={theme}
        />
      );
    case 'architecture-layers':
      return (
        <ArchitectureLayersScene
          heading={visual.heading}
          layers={visual.layers}
          theme={theme}
        />
      );
    case 'log-stream':
      return (
        <LogStreamScene
          windowTitle={visual.windowTitle}
          summaryBadge={visual.summaryBadge}
          logs={visual.logs}
          theme={theme}
        />
      );
    case 'fishbone-cause':
      return (
        <FishboneCauseScene
          effectTitle={visual.effectTitle}
          categories={visual.categories}
          theme={theme}
        />
      );
    case 'venn-diagram':
      return (
        <VennDiagramScene
          heading={visual.heading}
          leftCircle={visual.leftCircle}
          rightCircle={visual.rightCircle}
          overlapTitle={visual.overlapTitle}
          overlapDesc={visual.overlapDesc}
          theme={theme}
        />
      );
    case 'org-tree':
      return (
        <OrgTreeScene
          rootTitle={visual.rootTitle}
          rootSub={visual.rootSub}
          childrenNodes={visual.childrenNodes}
          theme={theme}
        />
      );
    case 'sankey-flow':
      return (
        <SankeyFlowScene
          heading={visual.heading}
          sourceTitle={visual.sourceTitle}
          sourceTotal={visual.sourceTotal}
          flows={visual.flows}
          theme={theme}
        />
      );
    case 'chapter-spotlight':
      return (
        <ChapterSpotlightScene
          chapterNum={visual.chapterNum}
          kicker={visual.kicker}
          title={visual.title}
          subtitle={visual.subtitle}
          tags={visual.tags}
          theme={theme}
        />
      );
    case 'split-headline':
      return (
        <SplitHeadlineScene
          kicker={visual.kicker}
          headline={visual.headline}
          subheadline={visual.subheadline}
          previews={visual.previews}
          theme={theme}
        />
      );
    case 'warning-pitfall':
      return (
        <WarningPitfallScene
          heading={visual.heading}
          pitfallTitle={visual.pitfallTitle}
          pitfallDesc={visual.pitfallDesc}
          fixTitle={visual.fixTitle}
          fixDesc={visual.fixDesc}
          tipBadge={visual.tipBadge}
          theme={theme}
        />
      );
    case 'key-takeaways':
      return (
        <KeyTakeawaysScene
          heading={visual.heading}
          badge={visual.badge}
          takeaways={visual.takeaways}
          theme={theme}
        />
      );
    case 'notification-feed':
      return (
        <NotificationFeedScene
          heading={visual.heading}
          channelLabel={visual.channelLabel}
          notifications={visual.notifications}
          theme={theme}
        />
      );
    case 'command-palette-hook':
      return (
        <CommandPaletteHookScene
          headline={visual.headline}
          triggerKey={visual.triggerKey}
          commands={visual.commands}
          theme={theme}
        />
      );
    case 'terminal-error-hook':
      return (
        <TerminalErrorHookScene
          windowTitle={visual.windowTitle}
          commandLine={visual.commandLine}
          errorLines={visual.errorLines}
          headline={visual.headline}
          solutionBadge={visual.solutionBadge}
          theme={theme}
        />
      );
    case 'kinetic-metric-hook':
      return (
        <KineticMetricHookScene
          metricValue={visual.metricValue}
          metricLabel={visual.metricLabel}
          headline={visual.headline}
          subheadline={visual.subheadline}
          accentBadge={visual.accentBadge}
          theme={theme}
        />
      );
    case 'kinetic-word-stack':
      return (
        <KineticWordStackScene
          words={visual.words}
          punchline={visual.punchline}
          subheadline={visual.subheadline}
          theme={theme}
        />
      );
    case 'bento-teaser-hook':
      return (
        <BentoTeaserHookScene
          headline={visual.headline}
          badge={visual.badge}
          teasers={visual.teasers}
          theme={theme}
        />
      );
    case 'slider-spectrum':
      return (
        <SliderSpectrumScene
          heading={visual.heading}
          leftPole={visual.leftPole}
          rightPole={visual.rightPole}
          markers={visual.markers}
          theme={theme}
        />
      );
    case 'tradeoff-triangle':
      return (
        <TradeoffTriangleScene
          heading={visual.heading}
          vertices={visual.vertices}
          focusEdge={visual.focusEdge}
          focusNote={visual.focusNote}
          theme={theme}
        />
      );
    case 'matrix-feature-map':
      return (
        <MatrixFeatureMapScene
          heading={visual.heading}
          columns={visual.columns}
          highlightColIndex={visual.highlightColIndex}
          rows={visual.rows}
          theme={theme}
        />
      );
    case 'versus-scoreboard':
      return (
        <VersusScoreboardScene
          heading={visual.heading}
          leftName={visual.leftName}
          rightName={visual.rightName}
          rounds={visual.rounds}
          verdictBadge={visual.verdictBadge}
          theme={theme}
        />
      );
    case 'cicd-pipeline':
      return (
        <CicdPipelineScene
          heading={visual.heading}
          triggerLabel={visual.triggerLabel}
          stages={visual.stages}
          theme={theme}
        />
      );
    case 'branch-merge-flow':
      return (
        <BranchMergeFlowScene
          heading={visual.heading}
          mainBranchLabel={visual.mainBranchLabel}
          nodes={visual.nodes}
          theme={theme}
        />
      );
    case 'retry-backoff-loop':
      return (
        <RetryBackoffLoopScene
          heading={visual.heading}
          policyBadge={visual.policyBadge}
          attempts={visual.attempts}
          theme={theme}
        />
      );
    case 'event-bus-stream':
      return (
        <EventBusStreamScene
          heading={visual.heading}
          publishers={visual.publishers}
          busTopic={visual.busTopic}
          subscribers={visual.subscribers}
          eventPayload={visual.eventPayload}
          theme={theme}
        />
      );
    case 'flamegraph-profile':
      return (
        <FlamegraphProfileScene
          heading={visual.heading}
          totalDurationLabel={visual.totalDurationLabel}
          spans={visual.spans}
          theme={theme}
        />
      );
    case 'cohort-retention':
      return (
        <CohortRetentionScene
          heading={visual.heading}
          periods={visual.periods}
          rows={visual.rows}
          theme={theme}
        />
      );
    case 'sparkline-kpi-strip':
      return (
        <SparklineKpiStripScene
          heading={visual.heading}
          items={visual.items}
          theme={theme}
        />
      );
    case 'latency-percentile':
      return (
        <LatencyPercentileScene
          heading={visual.heading}
          slaTargetMs={visual.slaTargetMs}
          buckets={visual.buckets}
          theme={theme}
        />
      );
    case 'json-payload-inspector':
      return (
        <JsonPayloadInspectorScene
          heading={visual.heading}
          endpointBadge={visual.endpointBadge}
          fields={visual.fields}
          theme={theme}
        />
      );
    case 'dns-tls-handshake':
      return (
        <DnsTlsHandshakeScene
          heading={visual.heading}
          hops={visual.hops}
          totalLatencyBadge={visual.totalLatencyBadge}
          theme={theme}
        />
      );
    case 'memory-heap-layout':
      return (
        <MemoryHeapLayoutScene
          heading={visual.heading}
          tiers={visual.tiers}
          theme={theme}
        />
      );
    case 'docker-compose-stack':
      return (
        <DockerComposeStackScene
          heading={visual.heading}
          networkLabel={visual.networkLabel}
          services={visual.services}
          theme={theme}
        />
      );
    case 'myth-vs-reality':
      return (
        <MythVsRealityScene
          heading={visual.heading}
          pairs={visual.pairs}
          theme={theme}
        />
      );
    case 'tldr-banner':
      return (
        <TldrBannerScene
          badge={visual.badge}
          statement={visual.statement}
          supportingLine={visual.supportingLine}
          icon={visual.icon}
          theme={theme}
        />
      );
    case 'glossary-cards':
      return (
        <GlossaryCardsScene
          heading={visual.heading}
          terms={visual.terms}
          theme={theme}
        />
      );
    case 'dependency-chord':
      return (
        <DependencyChordScene
          heading={visual.heading}
          modules={visual.modules}
          links={visual.links}
          theme={theme}
        />
      );
    case 'layer-onion-rings':
      return (
        <LayerOnionRingsScene
          heading={visual.heading}
          rings={visual.rings}
          theme={theme}
        />
      );
    case 'ide-inline-diff':
      return (
        <IdeInlineDiffScene
          fileName={visual.fileName}
          contextBefore={visual.contextBefore}
          removedLine={visual.removedLine}
          suggestedLine={visual.suggestedLine}
          aiPromptNote={visual.aiPromptNote}
          acceptLabel={visual.acceptLabel}
          theme={theme}
        />
      );
    case 'toast-alert-stack':
      return (
        <ToastAlertStackScene
          heading={visual.heading}
          toasts={visual.toasts}
          theme={theme}
        />
      );
    case 'image-spotlight':
      return (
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
      );
    case 'image-split':
      return (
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
      );
    case 'image-cursor-walkthrough':
      return (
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
      );
    case 'image-callout-pins':
      return (
        <ImageCalloutPinsScene
          heading={visual.heading}
          imagePath={visual.imagePath}
          caption={visual.caption}
          frameStyle={visual.frameStyle}
          pins={visual.pins}
          durationInFrames={durationInFrames}
          theme={theme}
        />
      );
    case 'image-sequence-steps':
      return (
        <ImageSequenceStepsScene
          heading={visual.heading}
          frameStyle={visual.frameStyle}
          steps={visual.steps}
          durationInFrames={durationInFrames}
          theme={theme}
        />
      );
    case 'video-clip':
      return (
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
      );
    case 'kinetic-text':
      return (
        <KineticTextScene
          text={visual.text}
          effect={visual.effect}
          kicker={visual.kicker}
          subline={visual.subline}
          highlightWords={visual.highlightWords}
          align={visual.align}
          theme={theme}
        />
      );
    case 'big-word-impact':
      return (
        <BigWordImpactScene
          word={visual.word}
          kicker={visual.kicker}
          subline={visual.subline}
          watermark={visual.watermark}
          badge={visual.badge}
          theme={theme}
        />
      );
    case 'typewriter-highlight':
      return (
        <TypewriterHighlightScene
          text={visual.text}
          highlights={visual.highlights}
          kicker={visual.kicker}
          authorOrSource={visual.authorOrSource}
          showCursor={visual.showCursor}
          theme={theme}
        />
      );
    case 'glitch-alert-text':
      return (
        <GlitchAlertTextScene
          headline={visual.headline}
          tag={visual.tag}
          subline={visual.subline}
          severity={visual.severity}
          theme={theme}
        />
      );
    case 'floating-word-cloud':
      return (
        <FloatingWordCloudScene
          heading={visual.heading}
          centerWord={visual.centerWord}
          chips={visual.chips}
          theme={theme}
        />
      );
    case 'custom-svg':
      return (
        <CustomSvgScene
          title={visual.title}
          subtitle={visual.subtitle}
          viewBox={visual.viewBox}
          svgLayers={visual.svgLayers}
          motion={visual.motion}
          theme={theme}
        />
      );
  }
};

/** 供積木挑選器縮圖預覽使用的單幕畫布元件 */
export const SingleBlockPreview: React.FC<{
  visual: VisualBlockSpec;
  themeName: ThemeName;
}> = ({ visual, themeName }) => {
  const theme = THEMES[themeName];
  return (
    <StageCanvas theme={theme} channelName="" showBranding={false}>
      <VisualBlockDispatcher visual={visual} durationInFrames={90} themeName={themeName} />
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

  // 純字體大小倍率：僅乘算各元素 inline fontSize 與 SVG <text> font-size，不更動卡片外框與圖示尺寸
  useLayoutEffect(() => {
    const root = contentRef.current;
    if (!root) return;
    const isDefault = Math.abs(userFontScale - 1) < 1e-3;
    const nodes = root.querySelectorAll<HTMLElement | SVGElement>('*');
    for (let i = 0; i < nodes.length; i += 1) {
      const el = nodes[i];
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
            el.style.fontSize = isDefault
              ? `${base}px`
              : `${(base * userFontScale).toFixed(2)}px`;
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
            el.setAttribute(
              'font-size',
              isDefault ? String(base) : (base * userFontScale).toFixed(2)
            );
          }
        }
      }
    }
  }, [userFontScale, frame, visual]);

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
  durationInFrames: number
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
    const count = Math.max(1, (visual.steps || []).slice(0, 5).length);
    const perStep = safeDur / count;
    for (let idx = 1; idx < count; idx += 1) {
      const at = Math.round(idx * perStep);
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

  let activeChapter: ChapterInfo | undefined;
  let activeChapterIndex = -1;
  let seenChapters = 0;
  for (const beat of timeline.beats) {
    if (beat.chapter) {
      const idx = seenChapters;
      seenChapters += 1;
      if (frame >= beat.startFrame) {
        activeChapterIndex = idx;
        activeChapter = {
          badgeText: beat.chapter.badgeText,
          title: beat.chapter.title,
          startFrame: beat.startFrame,
          bgPattern: beat.chapter.bgPattern,
        };
      }
    }
  }

  const allSubtitles: SubtitleCue[] = timeline.beats.flatMap((b) => b.subtitles);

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
          ? computeInteractiveSfxCues(beat.visual, beat.durationInFrames)
          : [];

        return (
          <Sequence
            key={beat.id}
            from={beat.startFrame}
            durationInFrames={beat.durationInFrames}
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

            {enableVoiceover && <Audio src={staticFile(beat.audioFile)} volume={1} />}

            {enableSfx && beat.sfx && beat.sfx !== 'none' && (
              <Audio src={staticFile(`sfx/${beat.sfx}.wav`)} volume={0.42} />
            )}

            {interactiveCues.map((cue, cIdx) => (
              <Sequence key={`${beat.id}-sfx-${cIdx}`} from={cue.frame}>
                <Audio src={staticFile(`sfx/${cue.sfx}.wav`)} volume={cue.volume} />
              </Sequence>
            ))}
          </Sequence>
        );
      })}

      {showSubtitles && (
        <KineticSubtitle
          cues={allSubtitles}
          theme={theme}
          bottomOffset={showProgressBar ? 84 : 52}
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
