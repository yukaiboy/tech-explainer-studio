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
import { THEMES } from '../theme/tokens';
import { ChapterInfo, StageCanvas } from './StageCanvas';
import { KineticSubtitle, SubtitleCue } from './KineticSubtitle';
import { CompiledBeat, CompiledEpisodeTimeline, VisualBlockSpec } from '../types/episode';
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

export const episodePropsSchema = z.object({
  themeName: z.enum(['amber', 'cyber', 'emerald']),
  channelName: z.string(),
  showSubtitles: z.boolean(),
  showBranding: z.boolean(),
  enableVoiceover: z.boolean(),
  enableSfx: z.boolean(),
});

export type EpisodeControlProps = z.infer<typeof episodePropsSchema>;

interface EpisodePlayerProps extends EpisodeControlProps {
  timeline: CompiledEpisodeTimeline;
}

const BeatVisualRenderer: React.FC<{
  beat: CompiledBeat;
  visual: VisualBlockSpec;
  themeName: EpisodeControlProps['themeName'];
}> = ({ beat, visual, themeName }) => {
  const frame = useCurrentFrame();
  const theme = THEMES[themeName];

  // 退場柔和淡出（最後 7 格）
  const fadeOut = interpolate(
    frame,
    [Math.max(0, beat.durationInFrames - 7), beat.durationInFrames],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const renderBlock = () => {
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
        const switchAtFrame = Math.round(
          beat.durationInFrames * (visual.switchRatio ?? 0.38)
        );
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
    }
  };

  return <AbsoluteFill style={{ opacity: fadeOut }}>{renderBlock()}</AbsoluteFill>;
};

export const EpisodePlayer: React.FC<EpisodePlayerProps> = ({
  timeline,
  themeName,
  channelName,
  showSubtitles,
  showBranding,
  enableVoiceover,
  enableSfx,
}) => {
  const frame = useCurrentFrame();
  const theme = THEMES[themeName];

  // 追蹤當前活躍的章節標籤（左上角圓標）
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
              beat={beat}
              visual={beat.visual}
              themeName={themeName}
            />

            {/* 語音旁白音軌 */}
            {enableVoiceover && <Audio src={staticFile(beat.audioFile)} volume={1} />}

            {/* 轉場與元素彈出 UI 音效 */}
            {enableSfx && beat.sfx && beat.sfx !== 'none' && (
              <Audio src={staticFile(`sfx/${beat.sfx}.wav`)} volume={0.42} />
            )}

            {/* 若為開關切換場景，在開關滑動瞬間補一聲清脆點擊音 */}
            {enableSfx && isModeToggle && toggleClickOffset > 5 && (
              <Sequence from={toggleClickOffset}>
                <Audio src={staticFile('sfx/click.wav')} volume={0.55} />
              </Sequence>
            )}
          </Sequence>
        );
      })}

      {/* 底部斜體高亮動態字幕（可一鍵隱藏以利匯入剪映精修） */}
      {showSubtitles && <KineticSubtitle cues={allSubtitles} theme={theme} />}
    </StageCanvas>
  );
};
