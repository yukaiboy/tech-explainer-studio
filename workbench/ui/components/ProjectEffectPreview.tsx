import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player, Thumbnail } from '@remotion/player';
import { Sparkles } from 'lucide-react';
import { SingleBlockPreview } from '../../../src/components/EpisodePlayer';
import { ThemeName } from '../../../src/theme/tokens';
import { VisualBlockType } from '../../../src/types/episode';
import { CATALOG_BY_TYPE, VISUAL_CATALOG } from '../visualCatalog';

const SHOWCASE_TYPES: VisualBlockType[] = [
  'topology-flow',
  'step-pipeline',
  'radar-chart',
  'milestone-timeline',
  'kanban-board',
  'comparison-split',
  'latency-percentile',
  'code-diff',
  'hero-orbit',
  'bar-chart',
  'quadrant-matrix',
  'loop-flywheel',
];

interface ProjectEffectPreviewProps {
  readonly cardIndex: number;
  readonly hovered: boolean;
  readonly uiTheme: 'dark' | 'light';
  readonly isMp4Ready: boolean;
  readonly beatCount: number;
}

/**
 * 首頁近期專案卡片的動態積木輪巡展示區：
 * - 平時每 3.5 秒自動輪巡切換精選 2D 視覺積木（以 <Thumbnail> 低耗能呈現）
 * - 滑鼠移入卡片時即時切換為 <Player autoPlay loop> 播放真實動畫
 */
export const ProjectEffectPreview: React.FC<ProjectEffectPreviewProps> = ({
  cardIndex,
  hovered,
  uiTheme,
  isMp4Ready,
  beatCount,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(cardIndex < 3);
  const [stepOffset, setStepOffset] = useState(0);

  const showcaseItems = useMemo(() => {
    const picked = SHOWCASE_TYPES.map((t) => CATALOG_BY_TYPE[t]).filter(Boolean);
    return picked.length > 0 ? picked : VISUAL_CATALOG.slice(0, 8);
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((e) => e.isIntersecting));
      },
      { rootMargin: '120px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // 僅在視區內且未 hover 時每 3.5 秒自動輪巡下一個積木特效（依卡片錯開起始順序）
  useEffect(() => {
    if (!inView || hovered || showcaseItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setStepOffset((prev) => (prev + 1) % showcaseItems.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [inView, hovered, showcaseItems.length]);

  const activeItem =
    showcaseItems[(cardIndex * 3 + stepOffset) % showcaseItems.length] || showcaseItems[0];
  const themeName: ThemeName = uiTheme === 'light' ? 'innoluxLight' : 'innoluxDark';

  return (
    <div ref={hostRef} className="wb-project-thumb">
      {/* 左上角精簡規格與幕數 */}
      <span className="wb-project-spec-tag">
        1080P · {beatCount || 0} 幕
      </span>

      {/* 右上角輸出狀態 */}
      <span className={`wb-project-ready-tag ${isMp4Ready ? 'ready' : ''}`}>
        {isMp4Ready ? 'MP4 READY' : 'TIMELINE'}
      </span>

      {/* 積木畫面區：未 hover 顯示低耗能 Thumbnail + 輪巡轉場；hover 時即時播動畫 */}
      <div key={activeItem.type} className="wb-project-stage wb-effect-fade">
        {inView ? (
          hovered ? (
            <Player
              component={SingleBlockPreview}
              inputProps={{
                visual: activeItem.sampleVisual,
                themeName,
              }}
              compositionWidth={1920}
              compositionHeight={1080}
              durationInFrames={90}
              fps={30}
              autoPlay
              loop
              controls={false}
              acknowledgeRemotionLicense
              style={{ width: '100%', height: '100%' }}
            />
          ) : (
            <Thumbnail
              component={SingleBlockPreview}
              inputProps={{
                visual: activeItem.sampleVisual,
                themeName,
              }}
              compositionWidth={1920}
              compositionHeight={1080}
              frameToDisplay={45}
              durationInFrames={90}
              fps={30}
              style={{ width: '100%', height: '100%' }}
            />
          )
        ) : null}
      </div>

      {/* 右下角當前輪巡展示的特效標籤 */}
      <span className="wb-project-effect-pill">
        <Sparkles size={11} />
        <span>{hovered ? '播放中' : '輪巡特效'}：{activeItem.label}</span>
      </span>
    </div>
  );
};
