import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { z } from 'zod';
import { THEMES, THEME_NAMES, ThemeName } from '../theme/tokens';
import { ChapterInfo, StageCanvas } from './StageCanvas';
import { KineticSubtitle, SubtitleCue } from './KineticSubtitle';
import { VideoProgressBar } from './VideoProgressBar';
import { CompiledEpisodeTimeline, VisualBlockSpec } from '../types/episode';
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

export const episodePropsSchema = z.object({
  themeName: z.enum(THEME_NAMES as [ThemeName, ...ThemeName[]]),
  channelName: z.string(),
  showSubtitles: z.boolean(),
  showBranding: z.boolean(),
  showProgressBar: z.boolean().default(true),
  enableVoiceover: z.boolean(),
  enableSfx: z.boolean(),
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

const BeatVisualRenderer: React.FC<{
  durationInFrames: number;
  visual: VisualBlockSpec;
  themeName: ThemeName;
}> = ({ durationInFrames, visual, themeName }) => {
  const frame = useCurrentFrame();

  // 退場柔和淡出（最後 7 格）
  const fadeOut = interpolate(
    frame,
    [Math.max(0, durationInFrames - 7), durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ opacity: fadeOut }}>
      <VisualBlockDispatcher
        visual={visual}
        durationInFrames={durationInFrames}
        themeName={themeName}
      />
    </AbsoluteFill>
  );
};

export const EpisodePlayer: React.FC<EpisodePlayerProps> = ({
  timeline,
  themeName,
  channelName,
  showSubtitles,
  showBranding,
  showProgressBar = true,
  enableVoiceover,
  enableSfx,
}) => {
  const frame = useCurrentFrame();
  const theme = THEMES[themeName];

  let activeChapter: ChapterInfo | undefined;
  for (const beat of timeline.beats) {
    if (frame >= beat.startFrame && beat.chapter) {
      activeChapter = {
        badgeText: beat.chapter.badgeText,
        title: beat.chapter.title,
        startFrame: beat.startFrame,
      };
    }
  }

  const allSubtitles: SubtitleCue[] = timeline.beats.flatMap((b) => b.subtitles);

  return (
    <StageCanvas
      theme={theme}
      channelName={channelName}
      showBranding={showBranding}
      chapter={activeChapter}
    >
      {timeline.beats.map((beat) => {
        const isModeToggle = beat.visual.type === 'mode-toggle';
        const toggleClickOffset =
          isModeToggle && beat.visual.type === 'mode-toggle'
            ? Math.round(beat.durationInFrames * (beat.visual.switchRatio ?? 0.38))
            : 0;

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
            />

            {enableVoiceover && <Audio src={staticFile(beat.audioFile)} volume={1} />}

            {enableSfx && beat.sfx && beat.sfx !== 'none' && (
              <Audio src={staticFile(`sfx/${beat.sfx}.wav`)} volume={0.42} />
            )}

            {enableSfx && isModeToggle && toggleClickOffset > 5 && (
              <Sequence from={toggleClickOffset}>
                <Audio src={staticFile('sfx/click.wav')} volume={0.55} />
              </Sequence>
            )}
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
