import React, { createContext, useContext, useMemo } from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export interface BeatSubtitleSpan {
  startFrame: number;
  endFrame: number;
  text?: string;
}

export interface BeatPacingContextValue {
  durationInFrames: number;
  audioDurationFrames: number;
  subtitles: BeatSubtitleSpan[];
  isPreview: boolean;
}

const DEFAULT_PACING: BeatPacingContextValue = {
  durationInFrames: 180,
  audioDurationFrames: 165,
  subtitles: [],
  isPreview: false,
};

const BeatPacingContext = createContext<BeatPacingContextValue>(DEFAULT_PACING);

export const BeatPacingProvider: React.FC<{
  value: BeatPacingContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => {
  const memoized = useMemo(
    () => value,
    [value.durationInFrames, value.audioDurationFrames, value.subtitles, value.isPreview]
  );
  return <BeatPacingContext.Provider value={memoized}>{children}</BeatPacingContext.Provider>;
};

export interface ItemPacingOptions {
  /** 第一個項目最早開始的比例（預設 0.04，約 0.2~0.4 秒） */
  startRatio?: number;
  /** 最後一個項目開始的比例（預設 0.76，保留約 24% 時間完整展示全貌） */
  endRatio?: number;
  /** 彈出動畫阻尼 */
  damping?: number;
  /** 彈出動畫剛性 */
  stiffness?: number;
  /** 柔和焦點放大倍率（預設 1.03） */
  activeScale?: number;
  /** 已講完項目的不透明度（預設 0.9） */
  pastOpacity?: number;
}

export interface ItemPacingState {
  /** 該項目的進場起始影格 */
  enterFrame: number;
  /** 該項目交棒給下一項的影格 */
  nextFrame: number;
  /** 0..1 彈出動畫進度 */
  reveal: number;
  /** 是否為目前旁白正在講解的焦點項目 */
  isActive: boolean;
  /** 是否已講完（退回正常邊框、保持清晰可讀） */
  isPast: boolean;
  /** 是否尚未登場 */
  isPending: boolean;
  /** 綜合不透明度（登場淡入 × 已講過柔和維持） */
  opacity: number;
  /** 柔和焦點微放大倍率（當前項目 ~1.03x，其餘 1.0x） */
  focusScale: number;
}

/**
 * 依據當前幕的語音總長（audioDurationFrames）與字幕句段（subtitles），
 * 計算第 idx 個項目（共 total 項）的進場影格與交棒影格。
 */
function computeItemSchedule(
  total: number,
  audioDurationFrames: number,
  subtitles: BeatSubtitleSpan[],
  startRatio: number,
  endRatio: number
): number[] {
  const count = Math.max(1, total);
  const safeAudio = Math.max(45, audioDurationFrames);
  const minStart = Math.max(4, Math.round(safeAudio * startRatio));
  const maxEnd = Math.max(minStart + 12, Math.round(safeAudio * endRatio));

  if (count === 1) {
    return [minStart];
  }

  // 當字幕句段數與項目數接近（±1 以內且至少 2 句）時，優先貼齊字幕句段開頭
  const validSubs = subtitles.filter(
    (s) => Number.isFinite(s.startFrame) && s.startFrame >= 0 && s.startFrame <= safeAudio
  );
  if (validSubs.length >= 2 && Math.abs(validSubs.length - count) <= 1) {
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      const subIdx = Math.min(
        validSubs.length - 1,
        Math.round((i / Math.max(1, count - 1)) * (validSubs.length - 1))
      );
      const raw = validSubs[subIdx].startFrame;
      // 確保單調遞增且不晚於 maxEnd，留出收尾完整展示時間
      const clamped = Math.min(maxEnd, Math.max(minStart, raw));
      const prev = i > 0 ? out[i - 1] : -1;
      out.push(Math.max(clamped, prev + 8));
    }
    return out;
  }

  // 否則在 [minStart, maxEnd] 有效語音區間內均勻展開
  const span = Math.max(1, maxEnd - minStart);
  return Array.from({ length: count }, (_, i) =>
    Math.round(minStart + (i / (count - 1)) * span)
  );
}

/**
 * 供所有 102 種積木使用的「一邊講說一邊動」統一節奏 Hook。
 * - 在 SingleBlockPreview 縮圖模式下自動回傳全展開狀態（reveal=1, isActive=false）。
 * - 在正式播放／渲染時，依 audioDurationFrames 與 subtitles 句段自動分配進場與柔和焦點接力。
 */
export function useBeatPacing() {
  const ctx = useContext(BeatPacingContext);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const effectiveAudio = Math.max(30, ctx.audioDurationFrames || ctx.durationInFrames || 150);
  const effectiveDuration = Math.max(effectiveAudio, ctx.durationInFrames || effectiveAudio);

  // 整幕連續語音進度（0..1）；縮圖模式固定為 1
  const progress = ctx.isPreview
    ? 1
    : interpolate(frame, [0, effectiveAudio], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });

  // 最後 ~14% 時間為「全貌收尾展示期」，解除單項焦點、讓全體完整亮起
  const finaleFrame = Math.round(effectiveAudio * 0.88);

  const rangeProgress = (startRatio: number, endRatio: number): number => {
    if (ctx.isPreview) return 1;
    const s = Math.round(effectiveAudio * startRatio);
    const e = Math.max(s + 1, Math.round(effectiveAudio * endRatio));
    return interpolate(frame, [s, e], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  };

  const getItemDelay = (
    index: number,
    total: number,
    options?: Pick<ItemPacingOptions, 'startRatio' | 'endRatio'>
  ): number => {
    if (ctx.isPreview) return 0;
    const schedule = computeItemSchedule(
      total,
      effectiveAudio,
      ctx.subtitles,
      options?.startRatio ?? 0.05,
      options?.endRatio ?? 0.76
    );
    return schedule[Math.max(0, Math.min(schedule.length - 1, index))] ?? 0;
  };

  const getItemPacing = (
    index: number,
    total: number,
    options?: ItemPacingOptions
  ): ItemPacingState => {
    const activeScale = options?.activeScale ?? 1.03;
    const pastOpacity = options?.pastOpacity ?? 0.9;

    if (ctx.isPreview) {
      return {
        enterFrame: 0,
        nextFrame: effectiveDuration,
        reveal: 1,
        isActive: false,
        isPast: false,
        isPending: false,
        opacity: 1,
        focusScale: 1,
      };
    }

    const schedule = computeItemSchedule(
      total,
      effectiveAudio,
      ctx.subtitles,
      options?.startRatio ?? 0.05,
      options?.endRatio ?? 0.76
    );
    const clampedIdx = Math.max(0, Math.min(schedule.length - 1, index));
    const enterFrame = schedule[clampedIdx] ?? 0;
    const nextFrame =
      clampedIdx < schedule.length - 1 ? schedule[clampedIdx + 1] : finaleFrame;

    const reveal = spring({
      frame: Math.max(0, frame - enterFrame),
      fps,
      config: {
        damping: options?.damping ?? 15,
        stiffness: options?.stiffness ?? 145,
      },
    });

    const isPending = frame < enterFrame;
    const inFinale = frame >= finaleFrame;
    const isActive = !isPending && !inFinale && frame < nextFrame;
    const isPast = !isPending && !isActive && !inFinale;

    const focusBlend = spring({
      frame: isActive ? Math.max(0, frame - enterFrame) : 0,
      fps,
      config: { damping: 18, stiffness: 160 },
    });

    const focusScale = isActive
      ? interpolate(focusBlend, [0, 1], [1, activeScale])
      : 1;

    const baseOpacity = isPending ? 0 : isPast ? pastOpacity : 1;
    const opacity = isPending ? 0 : reveal * baseOpacity;

    return {
      enterFrame,
      nextFrame,
      reveal,
      isActive,
      isPast,
      isPending,
      opacity,
      focusScale,
    };
  };

  return {
    frame,
    fps,
    durationInFrames: effectiveDuration,
    audioDurationFrames: effectiveAudio,
    subtitles: ctx.subtitles,
    isPreview: ctx.isPreview,
    progress,
    rangeProgress,
    getItemDelay,
    getItemPacing,
  };
}
