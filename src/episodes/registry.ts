// 此檔案由 scripts/sync_registry.mjs 與 scripts/build_audio.py 自動維護，請勿手動硬編碼
import { CompiledEpisodeTimeline } from '../types/episode';
import demoAgentTimelineJson from './demo-agent-timeline.json';
import skillStoreTimelineJson from './skill-store-timeline.json';
import slidesRescueTimelineJson from './slides-rescue-timeline.json';

export interface RegisteredEpisode {
  episodeId: string;
  compositionId: string;
  timeline: CompiledEpisodeTimeline;
}

export const EPISODE_REGISTRY: RegisteredEpisode[] = [
  {
    episodeId: 'demo-agent',
    compositionId: 'DemoEpisode',
    timeline: demoAgentTimelineJson as CompiledEpisodeTimeline,
  },
  {
    episodeId: 'skill-store',
    compositionId: 'SkillStoreEpisode',
    timeline: skillStoreTimelineJson as CompiledEpisodeTimeline,
  },
  {
    episodeId: 'slides-rescue',
    compositionId: 'SlidesRescueEpisode',
    timeline: slidesRescueTimelineJson as CompiledEpisodeTimeline,
  },
];
