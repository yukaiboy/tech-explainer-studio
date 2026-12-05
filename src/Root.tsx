import React from 'react';
import { Composition } from 'remotion';
import {
  EpisodeControlProps,
  EpisodePlayer,
  episodePropsSchema,
} from './components/EpisodePlayer';
import { EPISODE_REGISTRY } from './episodes/registry';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {EPISODE_REGISTRY.map(({ compositionId, timeline }) => {
        const BoundEpisode: React.FC<EpisodeControlProps> = (props) => (
          <EpisodePlayer {...props} timeline={timeline} />
        );

        return (
          <Composition
            key={compositionId}
            id={compositionId}
            component={BoundEpisode}
            durationInFrames={Math.max(1, timeline.totalFrames)}
            fps={timeline.fps || 30}
            width={1920}
            height={1080}
            schema={episodePropsSchema}
            defaultProps={{
              themeName: 'innoluxDark' as const,
              channelName: 'YuKai AI影片',
              showSubtitles: true,
              showBranding: true,
              showProgressBar: true,
              enableVoiceover: true,
              enableSfx: true,
              bgmTrack: 'none' as const,
              bgmVolume: 0.1,
            }}
          />
        );
      })}
    </>
  );
};
