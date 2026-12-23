import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CallbackListener, Player, PlayerRef } from '@remotion/player';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  Film,
  FolderOpen,
  GripVertical,
  Loader2,
  Mic,
  Palette,
  Paperclip,
  Play,
  Plus,
  Presentation,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Image as ImageIcon,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { EpisodePlayer } from '../../src/components/EpisodePlayer';
import {
  CompiledEpisodeTimeline,
  EpisodeScriptInput,
  ScriptBeatInput,
  TransitionType,
  VisualBlockSpec,
  VisualBlockType,
} from '../../src/types/episode';
import { ThemeName } from '../../src/theme/tokens';
import { BgmTrackId } from '../../src/theme/bgm';
import { PreviewSettingsPanel } from './PreviewSettingsPanel';
import {
  AiEngineConfig,
  EpisodeDetailResponse,
  INNOLUX_TTS_VOICES,
  RenderQualityPreset,
} from './types';
import { ActiveWavRecorder, startWavRecording } from './wavRecorder';
import { CATALOG_BY_TYPE, convertVisualBlock } from './visualCatalog';
import { VisualBlockPickerModal } from './VisualBlockPickerModal';
import { InsertBeatModal, InsertImageItem } from './workspace/InsertBeatModal';
import { BatchImageModal } from './workspace/BatchImageModal';
import { HighlightChipsInput } from './workspace/HighlightChipsInput';
import { StoryboardReview } from './workspace/StoryboardReview';
import { VisualBlockEditor } from './VisualBlockEditor';
import { buildTutorialSkeletonBeats } from './tutorialTemplate';
import { extractClipboardImages } from './pasteCoordinator';

interface EpisodeWorkspaceProps {
  detail: EpisodeDetailResponse;
  defaultTheme: ThemeName;
  defaultChannelName: string;
  aiConfig: AiEngineConfig | null;
  onRefresh: () => Promise<void>;
}

/** 將秒數格式化為 mm:ss 顯示 */
function formatElapsedTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** 依後端實際產物階段與經過時間推算建集進度百分比 */
function computeGenerationProgress(
  detail: EpisodeDetailResponse,
  elapsedSec: number,
  isFailed: boolean
): { percent: number; stageText: string } {
  const gp = detail.generationProgress;
  const hasBrief = gp?.hasBrief ?? Boolean(detail.briefMarkdown);
  const hasScript = gp?.hasScript ?? Boolean(detail.script);
  const hasTimeline = gp?.hasTimeline ?? Boolean(detail.timeline);
  const totalBeats = gp?.totalBeats ?? (detail.script?.beats?.length || 0);
  const audioCount = gp?.audioCount ?? 0;

  if (hasTimeline && hasScript) {
    return { percent: 100, stageText: '時間軸對齊完成，即將切換至預覽工作台...' };
  }

  if (hasScript) {
    if (totalBeats > 0) {
      if (audioCount < totalBeats) {
        const pct = 50 + Math.round((audioCount / totalBeats) * 45);
        return {
          percent: Math.min(95, Math.max(50, pct)),
          stageText: isFailed
            ? `合成各幕語音時中斷 (${audioCount}/${totalBeats} 幕)`
            : `正在合成各幕語音 (${audioCount}/${totalBeats} 幕)`,
        };
      }
      return {
        percent: 96,
        stageText: isFailed ? '對齊毫秒時間軸時中斷' : '語音合成完成，正在對齊毫秒時間軸...',
      };
    }
    return {
      percent: 50,
      stageText: isFailed ? '劇本產出後任務中斷' : '劇本已寫入，準備合成語音...',
    };
  }

  // 尚未產出 script.json 前，依經過時間柔和推進（15% -> 最多 45%）
  const smoothPct = 15 + Math.floor(30 * (1 - Math.exp(-Math.max(0, elapsedSec) / 35)));
  return {
    percent: Math.min(45, Math.max(15, smoothPct)),
    stageText: isFailed
      ? 'AI 規劃劇本時發生錯誤'
      : hasBrief
        ? '正在消化來源素材與規劃分鏡劇本...'
        : '正在打包製片需求書...',
  };
}

/** 比對字幕與旁白時只看文字本身（去除空白與標點），與後端 build_audio 的 _text_key 一致 */
const textKey = (s: string): string => s.replace(/[\s\p{P}\p{S}]/gu, '');

const MAX_UNDO_STEPS = 50;

const cloneScriptSnapshot = (script: EpisodeScriptInput): EpisodeScriptInput =>
  JSON.parse(JSON.stringify(script)) as EpisodeScriptInput;

/** 比對還原後的劇本與後端已存檔版本，精準決定 isAudioDirty 與 isVisualDirty 旗標 */
const computeScriptDirtyDiff = (
  target: EpisodeScriptInput,
  baseline: EpisodeScriptInput | null
): { audioDirty: boolean; visualDirty: boolean } => {
  if (!baseline) return { audioDirty: true, visualDirty: true };
  if (
    target.voice !== baseline.voice ||
    target.rate !== baseline.rate ||
    (target.subtitleLeadSeconds ?? 0.5) !== (baseline.subtitleLeadSeconds ?? 0.5)
  ) {
    return { audioDirty: true, visualDirty: false };
  }

  const tIds = target.beats.map((b) => b.id);
  const bIds = baseline.beats.map((b) => b.id);
  const sameBeatSet =
    tIds.length === bIds.length &&
    new Set(tIds).size === tIds.length &&
    tIds.every((id) => bIds.includes(id));
  if (!sameBeatSet) {
    return { audioDirty: true, visualDirty: false };
  }

  const baseById = new Map(baseline.beats.map((b) => [b.id, b]));
  let audioDirty = false;
  let visualDirty =
    target.title !== baseline.title ||
    (target.bgPattern ?? '') !== (baseline.bgPattern ?? '') ||
    tIds.some((id, idx) => id !== bIds[idx]);

  for (const tb of target.beats) {
    const bb = baseById.get(tb.id)!;
    if (
      textKey(tb.narration) !== textKey(bb.narration) ||
      (tb.sfx ?? 'pop') !== (bb.sfx ?? 'pop')
    ) {
      audioDirty = true;
    }
    if (
      tb.narration !== bb.narration ||
      (tb.visualBrief ?? '') !== (bb.visualBrief ?? '') ||
      JSON.stringify(tb.visual) !== JSON.stringify(bb.visual) ||
      JSON.stringify(tb.subtitleLines ?? []) !== JSON.stringify(bb.subtitleLines ?? []) ||
      JSON.stringify(tb.highlights ?? []) !== JSON.stringify(bb.highlights ?? []) ||
      (tb.transition ?? '') !== (bb.transition ?? '') ||
      (tb.visualScale ?? 1) !== (bb.visualScale ?? 1) ||
      (tb.fontScale ?? 1.15) !== (bb.fontScale ?? 1.15) ||
      (tb.holdSec ?? null) !== (bb.holdSec ?? null) ||
      JSON.stringify(tb.chapter ?? null) !== JSON.stringify(bb.chapter ?? null)
    ) {
      visualDirty = true;
    }
  }
  return { audioDirty, visualDirty };
};

/** 依目前各幕勾選的章節開頭，由上而下重新連續編號（1, 2, 3...） */
const renumberChapters = (beats: ScriptBeatInput[]): ScriptBeatInput[] => {
  let chapterNum = 0;
  return beats.map((b) => {
    if (!b.chapter) return b;
    chapterNum += 1;
    return {
      ...b,
      chapter: {
        ...b.chapter,
        badgeText: String(chapterNum),
      },
    };
  });
};

/** 依實際執行的引擎（job.runner 或目前 AI 設定的 provider）顯示名稱，避免寫死成 Antigravity */
const describeEngine = (runner: string | undefined, aiConfig: AiEngineConfig | null): string => {
  switch (runner) {
    case 'openai_compat':
      return `自訂 API（${aiConfig?.openaiModel || '未設定模型'}）`;
    case 'local':
      return `本機 AI（${aiConfig?.localModel || '未設定模型'}）`;
    case 'innolux':
    case 'gemini':
      return `INNOLUX API（${aiConfig?.innoluxModel || '未設定模型'}）`;
    case 'gemini-cli':
      return 'Gemini CLI';
    case undefined:
    case '':
    case 'antigravity':
      return 'Antigravity';
    default:
      return runner;
  }
};

export const EpisodeWorkspace: React.FC<EpisodeWorkspaceProps> = ({
  detail,
  defaultTheme,
  defaultChannelName,
  aiConfig,
  onRefresh,
}) => {
  const playerRef = useRef<PlayerRef | null>(null);
  const [draftScript, setDraftScript] = useState<EpisodeScriptInput | null>(detail.script);
  const [isAudioDirty, setIsAudioDirty] = useState(false);
  const [isVisualDirty, setIsVisualDirty] = useState(false);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [savingScript, setSavingScript] = useState(false);
  const [forceRebuildConfirmOpen, setForceRebuildConfirmOpen] = useState(false);
  const [previewVoiceState, setPreviewVoiceState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewCacheRef = useRef<Map<string, string>>(new Map());

  // 視覺積木挑選器彈窗、插入新幕彈窗與單幕 AI 重寫狀態
  const [pickerBeatIndex, setPickerBeatIndex] = useState<number | null>(null);
  const [regeneratingBeatId, setRegeneratingBeatId] = useState<string | null>(null);
  const [regeneratingBriefBeatId, setRegeneratingBriefBeatId] = useState<string | null>(null);
  const [regenNarrationTarget, setRegenNarrationTarget] = useState<{
    beatIdx: number;
    beatId: string;
  } | null>(null);
  const [regenNarrationInstruction, setRegenNarrationInstruction] = useState('');
  const [regeneratingNarrationBeatId, setRegeneratingNarrationBeatId] = useState<string | null>(null);
  const [draggedBeatIdx, setDraggedBeatIdx] = useState<number | null>(null);
  const [dragOverBeatIdx, setDragOverBeatIdx] = useState<number | null>(null);
  const [dismissedRenderIds, setDismissedRenderIds] = useState<string[]>([]);
  const [insertAtIndex, setInsertAtIndex] = useState<number | null>(null);
  const [insertPrompt, setInsertPrompt] = useState('');
  const [insertImages, setInsertImages] = useState<InsertImageItem[]>([]);
  const [insertVisualType, setInsertVisualType] = useState<VisualBlockType | null>(null);
  const [insertPickerOpen, setInsertPickerOpen] = useState(false);
  const [insertingBeat, setInsertingBeat] = useState(false);
  const [playerRetryKey, setPlayerRetryKey] = useState(0);
  const [activePlayBeatId, setActivePlayBeatId] = useState<string | null>(null);
  const [followPlayhead, setFollowPlayhead] = useState(true);
  const beatCardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // 批次多圖一鍵排鏡狀態
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchItems, setBatchItems] = useState<
    Array<{ id: string; file: File; previewUrl: string; title: string }>
  >([]);
  const [batchMode, setBatchMode] = useState<'per-beat' | 'sequence'>('per-beat');
  const [batchBlockType, setBatchBlockType] = useState<
    'image-cursor-walkthrough' | 'image-callout-pins' | 'image-spotlight' | 'image-split'
  >('image-cursor-walkthrough');
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  // 播放器即時預覽外觀控制
  const [themeName, setThemeName] = useState<ThemeName>(
    detail.job?.themeName || defaultTheme || 'innoluxDark'
  );
  const [channelName, setChannelName] = useState<string>(
    detail.job?.channelName || defaultChannelName || 'YuKai AI影片'
  );

  useEffect(() => {
    if (typeof defaultChannelName === 'string' && !detail.job?.channelName) {
      setChannelName(defaultChannelName);
    }
  }, [defaultChannelName, detail.job?.channelName]);
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showBranding, setShowBranding] = useState(true);
  const [showProgressBar, setShowProgressBar] = useState(true);
  const [enableVoiceover, setEnableVoiceover] = useState(true);
  const [enableSfx, setEnableSfx] = useState(true);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('none');
  const [bgmVolume, setBgmVolume] = useState(0.1);

  // AI 自然語言修改指令（支援附加參考檔案／截圖）
  const [reviseInput, setReviseInput] = useState('');
  const [reviseModel, setReviseModel] = useState<'flash' | 'pro'>('flash');
  const [reviseFiles, setReviseFiles] = useState<File[]>([]);
  const reviseFileInputRef = useRef<HTMLInputElement | null>(null);
  const [submittingRevise, setSubmittingRevise] = useState(false);

  // 單段真人錄音與單幕 AI 重配狀態
  const [recordingBeatId, setRecordingBeatId] = useState<string | null>(null);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<ActiveWavRecorder | null>(null);
  const [uploadingAudioBeatId, setUploadingAudioBeatId] = useState<string | null>(null);
  const [rebuildingBeatId, setRebuildingBeatId] = useState<string | null>(null);
  // 重配語音觸發 Player 重新掛載時，記住原本所在的幕次以免跳回第 1 幕
  const pendingRestoreBeatIdRef = useRef<string | null>(null);

  // 渲染請求狀態與畫質壓縮預設
  const [qualityPreset, setQualityPreset] = useState<RenderQualityPreset>('high');
  const [concurrencyMode, setConcurrencyMode] = useState<'auto' | 'fast' | 'eco'>('auto');
  const [exportingStill, setExportingStill] = useState(false);
  const [pptxModalOpen, setPptxModalOpen] = useState(false);
  const [pptxMode, setPptxMode] = useState<'screenshot' | 'agent_innolux'>('screenshot');
  const [pptxIncludeSubtitles, setPptxIncludeSubtitles] = useState(false);
  const [pptxIncludeBeatStills, setPptxIncludeBeatStills] = useState(false);
  const [pptxAgentAvailable, setPptxAgentAvailable] = useState(true);
  const [pptxProgress, setPptxProgress] = useState(0);
  const [pptxProgressMsg, setPptxProgressMsg] = useState('');
  const [pptxHandoffDone, setPptxHandoffDone] = useState<{ message: string; slideCount?: number } | null>(null);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [startingRender, setStartingRender] = useState<string | null>(null);

  // 初次建集等待畫面的已耗時秒數（支援頁面重整後接續計時，失敗時凍結）
  const fallbackStartRef = useRef<number>(Date.now());
  const isWaitingGeneration = !detail.timeline || !draftScript;
  const isGenerationFailed = detail.job?.runState === 'RUN_STATE_FAILED';
  const [elapsedSec, setElapsedSec] = useState<number>(() => {
    const startMs = detail.job?.createdAt || fallbackStartRef.current;
    return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  });

  useEffect(() => {
    if (!isWaitingGeneration || isGenerationFailed) return;
    const startMs = detail.job?.createdAt || fallbackStartRef.current;
    const syncElapsed = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    syncElapsed();
    const timer = window.setInterval(syncElapsed, 1000);
    return () => window.clearInterval(timer);
  }, [isWaitingGeneration, isGenerationFailed, detail.job?.createdAt, detail.episodeId]);
  const [toastMsg, setToastMsg] = useState('');

  // 渲染完成 5 秒後自動隱藏進度提示卡片（失敗卡片保留至手動關閉）
  useEffect(() => {
    const timers: number[] = [];
    for (const r of detail.renders) {
      if (r.status === 'done' && !dismissedRenderIds.includes(r.renderId)) {
        const elapsed = r.finishedAt ? Date.now() - r.finishedAt : 0;
        const waitMs = Math.max(250, 5000 - elapsed);
        const t = window.setTimeout(() => {
          setDismissedRenderIds((prev) =>
            prev.includes(r.renderId) ? prev : [...prev, r.renderId]
          );
        }, waitMs);
        timers.push(t);
      }
    }
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [detail.renders, dismissedRenderIds]);

  // 僅在切換單集，或後端回傳的 detail.script 本身真正更新時（如背景 AI 改稿完成）才同步至草稿，
  // 杜絕自動秒存將 isVisualDirty 設回 false 的瞬間被尚未刷新的舊 detail.script 覆蓋還原
  const prevDetailScriptSigRef = useRef<string>(
    detail.script ? JSON.stringify(detail.script) : ''
  );
  const visualEditSeqRef = useRef<number>(0);
  const audioEditSeqRef = useRef<number>(0);
  const isComposingRef = useRef<boolean>(false);
  const visualSaveTimerRef = useRef<number | null>(null);
  const visualSaveDelayMsRef = useRef<number>(2500);
  const pendingReorderBeatIdRef = useRef<string | null>(null);
  const dirtyStateRef = useRef({ isAudioDirty: false, isVisualDirty: false });
  dirtyStateRef.current = { isAudioDirty, isVisualDirty };

  // 類似 Word 的全域還原／重做歷史堆疊（連續打字 550ms 內自動合併為一步，離散操作立即存一步）
  const draftScriptRef = useRef<EpisodeScriptInput | null>(detail.script);
  const undoStackRef = useRef<EpisodeScriptInput[]>([]);
  const redoStackRef = useRef<EpisodeScriptInput[]>([]);
  const typingBaselineRef = useRef<EpisodeScriptInput | null>(null);
  const typingMergeKeyRef = useRef<string | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const [historyCounts, setHistoryCounts] = useState<{ undo: number; redo: number }>({
    undo: 0,
    redo: 0,
  });

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      undo: undoStackRef.current.length + (typingBaselineRef.current ? 1 : 0),
      redo: redoStackRef.current.length,
    });
  }, []);

  const pushUndoSnapshot = useCallback((snapshot: EpisodeScriptInput) => {
    const stack = undoStackRef.current;
    if (
      stack.length > 0 &&
      JSON.stringify(stack[stack.length - 1]) === JSON.stringify(snapshot)
    ) {
      return;
    }
    stack.push(cloneScriptSnapshot(snapshot));
    if (stack.length > MAX_UNDO_STEPS) {
      stack.shift();
    }
  }, []);

  const flushTypingUndo = useCallback(() => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    const base = typingBaselineRef.current;
    const cur = draftScriptRef.current;
    typingBaselineRef.current = null;
    typingMergeKeyRef.current = null;
    if (base && cur && JSON.stringify(base) !== JSON.stringify(cur)) {
      pushUndoSnapshot(base);
    }
  }, [pushUndoSnapshot]);

  const commitDraftScript = useCallback(
    (
      nextOrUpdater:
        | EpisodeScriptInput
        | ((prev: EpisodeScriptInput) => EpisodeScriptInput),
      options?: { mode?: 'immediate' | 'debounced'; mergeKey?: string }
    ) => {
      const cur = draftScriptRef.current;
      if (!cur) return;
      const mode = options?.mode ?? 'immediate';
      const mergeKey = options?.mergeKey ?? null;
      const next =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(cur) : nextOrUpdater;
      if (next === cur) return;

      if (mode === 'debounced') {
        if (typingBaselineRef.current && typingMergeKeyRef.current !== mergeKey) {
          flushTypingUndo();
        }
        if (!typingBaselineRef.current) {
          typingBaselineRef.current = cloneScriptSnapshot(cur);
          typingMergeKeyRef.current = mergeKey;
        }
        if (typingTimerRef.current !== null) {
          window.clearTimeout(typingTimerRef.current);
        }
        typingTimerRef.current = window.setTimeout(() => {
          typingTimerRef.current = null;
          flushTypingUndo();
          syncHistoryCounts();
        }, 550);
      } else {
        flushTypingUndo();
        if (JSON.stringify(cur) !== JSON.stringify(next)) {
          pushUndoSnapshot(cur);
        }
      }

      redoStackRef.current = [];
      draftScriptRef.current = next;
      setDraftScript(next);
      syncHistoryCounts();
    },
    [flushTypingUndo, pushUndoSnapshot, syncHistoryCounts]
  );

  useEffect(() => {
    return () => {
      if (typingTimerRef.current !== null) {
        window.clearTimeout(typingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    typingBaselineRef.current = null;
    typingMergeKeyRef.current = null;
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryCounts({ undo: 0, redo: 0 });
    draftScriptRef.current = detail.script;
    setDraftScript(detail.script);
    setRegenNarrationTarget(null);
    setRegenNarrationInstruction('');
    prevDetailScriptSigRef.current = detail.script ? JSON.stringify(detail.script) : '';
    visualEditSeqRef.current = 0;
    audioEditSeqRef.current = 0;
    visualSaveDelayMsRef.current = 2500;
    pendingReorderBeatIdRef.current = null;
    setIsAudioDirty(false);
    setIsVisualDirty(false);
    setAutoSaveStatus('idle');
    if (detail.job?.themeName) setThemeName(detail.job.themeName);
    if (detail.job?.channelName) setChannelName(detail.job.channelName);
  }, [detail.episodeId]);

  useEffect(() => {
    if (!detail.script) return;
    const incomingSig = JSON.stringify(detail.script);
    if (incomingSig === prevDetailScriptSigRef.current) return;
    prevDetailScriptSigRef.current = incomingSig;

    if (!dirtyStateRef.current.isAudioDirty && !dirtyStateRef.current.isVisualDirty) {
      if (
        draftScriptRef.current &&
        incomingSig !== JSON.stringify(draftScriptRef.current)
      ) {
        flushTypingUndo();
        pushUndoSnapshot(draftScriptRef.current);
        redoStackRef.current = [];
        syncHistoryCounts();
      }
      draftScriptRef.current = detail.script;
      setDraftScript(detail.script);
    }
  }, [detail.script, flushTypingUndo, pushUndoSnapshot, syncHistoryCounts]);

  // 停筆 2.5 秒（調整幕次順序為 0.6 秒）自動秒存純畫面／順序修改（不觸發耗時的語音重算）
  const flushVisualSave = useCallback(
    async (scriptToSave: EpisodeScriptInput, seqAtStart?: number) => {
      const targetSeq = seqAtStart ?? visualEditSeqRef.current;
      visualSaveDelayMsRef.current = 2500;
      setAutoSaveStatus('saving');
      try {
        const resp = await fetch(`/api/episodes/${detail.episodeId}/visuals`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: scriptToSave.title,
            beats: scriptToSave.beats.map((b) => ({
              ...b,
              holdSec: typeof b.holdSec === 'number' ? b.holdSec : null,
              chapter: b.chapter ?? null,
              transition: b.transition ?? null,
            })),
          }),
        });
        if (resp.ok) {
          const data = await resp.json().catch(() => null);
          await onRefresh();
          if (visualEditSeqRef.current === targetSeq) {
            setIsVisualDirty(false);
            setAutoSaveStatus('saved');
            const movedId = pendingReorderBeatIdRef.current;
            pendingReorderBeatIdRef.current = null;
            if (movedId && playerRef.current) {
              const compiled = (
                data?.timeline?.beats as CompiledEpisodeTimeline['beats'] | undefined
              )?.find((b) => b.id === movedId);
              if (compiled) {
                playerRef.current.seekTo(compiled.startFrame);
              }
            }
          }
        } else {
          const errData = await resp.json().catch(() => ({}));
          if (visualEditSeqRef.current === targetSeq) {
            setAutoSaveStatus('error');
          }
          showToast(`❌ 自動儲存失敗：${errData.detail || `HTTP ${resp.status}`}`);
        }
      } catch {
        if (visualEditSeqRef.current === targetSeq) {
          setAutoSaveStatus('error');
        }
        showToast('❌ 自動儲存失敗，請確認本機伺服器連線');
      }
    },
    [detail.episodeId, onRefresh]
  );

  useEffect(() => {
    if (!isVisualDirty || !draftScript) return;
    if (isComposingRef.current) return;
    const seqSnapshot = visualEditSeqRef.current;
    const delayMs = visualSaveDelayMsRef.current;
    visualSaveTimerRef.current = window.setTimeout(() => {
      visualSaveTimerRef.current = null;
      if (!isComposingRef.current) {
        flushVisualSave(draftScript, seqSnapshot);
      }
    }, delayMs);
    return () => {
      if (visualSaveTimerRef.current !== null) {
        window.clearTimeout(visualSaveTimerRef.current);
        visualSaveTimerRef.current = null;
      }
    };
  }, [isVisualDirty, draftScript, flushVisualSave]);

  // 錄音讀秒計時
  useEffect(() => {
    if (!recordingBeatId) {
      setRecordSec(0);
      return;
    }
    const timer = setInterval(() => setRecordSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recordingBeatId]);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const duration = msg.startsWith('❌') || msg.startsWith('⚠️') ? 7000 : 3500;
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg('');
      toastTimerRef.current = null;
    }, duration);
  }, []);

  const applyRestoredScript = useCallback(
    (restored: EpisodeScriptInput) => {
      const snap = cloneScriptSnapshot(restored);
      draftScriptRef.current = snap;
      setDraftScript(snap);
      const { audioDirty, visualDirty } = computeScriptDirtyDiff(snap, detail.script);
      audioEditSeqRef.current += 1;
      visualEditSeqRef.current += 1;
      setIsAudioDirty(audioDirty);
      setIsVisualDirty(visualDirty);
      if (!visualDirty && visualSaveTimerRef.current !== null) {
        window.clearTimeout(visualSaveTimerRef.current);
        visualSaveTimerRef.current = null;
      }
      if (!visualDirty) {
        setAutoSaveStatus(audioDirty ? 'idle' : 'saved');
      } else {
        visualSaveDelayMsRef.current = 1200;
      }
    },
    [detail.script]
  );

  const handleUndo = useCallback(() => {
    flushTypingUndo();
    const cur = draftScriptRef.current;
    if (!cur) {
      syncHistoryCounts();
      return;
    }
    const prev = undoStackRef.current.pop();
    if (!prev) {
      syncHistoryCounts();
      return;
    }
    redoStackRef.current.push(cloneScriptSnapshot(cur));
    if (redoStackRef.current.length > MAX_UNDO_STEPS) {
      redoStackRef.current.shift();
    }
    applyRestoredScript(prev);
    syncHistoryCounts();
    showToast('↩ 已還原上一步操作');
  }, [applyRestoredScript, flushTypingUndo, showToast, syncHistoryCounts]);

  const handleRedo = useCallback(() => {
    flushTypingUndo();
    const cur = draftScriptRef.current;
    if (!cur) {
      syncHistoryCounts();
      return;
    }
    const next = redoStackRef.current.pop();
    if (!next) {
      syncHistoryCounts();
      return;
    }
    pushUndoSnapshot(cur);
    applyRestoredScript(next);
    syncHistoryCounts();
    showToast('↪ 已重做該步驟');
  }, [applyRestoredScript, flushTypingUndo, pushUndoSnapshot, showToast, syncHistoryCounts]);

  // 游標位於輸入框外時，支援全域 Ctrl+Z 還原與 Ctrl+Y / Ctrl+Shift+Z 重做（輸入框內保留原生逐字復原）
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (
        savingScript ||
        !!rebuildingBeatId ||
        insertAtIndex !== null ||
        batchOpen ||
        pickerBeatIndex !== null ||
        regenNarrationTarget !== null ||
        forceRebuildConfirmOpen
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (undoStackRef.current.length > 0 || typingBaselineRef.current) {
          e.preventDefault();
          handleUndo();
        }
      } else if (key === 'y' || (key === 'z' && e.shiftKey)) {
        if (redoStackRef.current.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    batchOpen,
    forceRebuildConfirmOpen,
    handleRedo,
    handleUndo,
    insertAtIndex,
    pickerBeatIndex,
    rebuildingBeatId,
    regenNarrationTarget,
    savingScript,
  ]);

  const updateBeatAudioField = (
    index: number,
    patch: Partial<ScriptBeatInput>,
    historyOptions?: { mode?: 'immediate' | 'debounced'; mergeKey?: string }
  ) => {
    audioEditSeqRef.current += 1;
    commitDraftScript(
      (prev) => {
        if (index < 0 || index >= prev.beats.length) return prev;
        const nextBeats = [...prev.beats];
        nextBeats[index] = { ...nextBeats[index], ...patch };
        return { ...prev, beats: nextBeats };
      },
      historyOptions ?? { mode: 'debounced', mergeKey: `audio-${index}` }
    );
    setIsAudioDirty(true);
  };

  const seekPreviewToBeat = (beatId: string | undefined) => {
    const compiled = beatId ? detail.timeline?.beats.find((b) => b.id === beatId) : undefined;
    if (compiled && playerRef.current) {
      const curFrame = playerRef.current.getCurrentFrame?.() ?? -1;
      const inRange =
        curFrame >= compiled.startFrame + 12 &&
        curFrame <= compiled.startFrame + Math.max(15, compiled.durationInFrames - 10);
      if (!inRange) {
        playerRef.current.seekTo(
          compiled.startFrame + Math.min(40, Math.max(12, Math.floor(compiled.durationInFrames * 0.45)))
        );
      }
    }
  };

  const updateBeatVisual = (
    index: number,
    updater: (prevBeat: ScriptBeatInput) => ScriptBeatInput,
    historyOptions?: { mode?: 'immediate' | 'debounced'; mergeKey?: string }
  ) => {
    visualEditSeqRef.current += 1;
    let targetBeatId: string | undefined = draftScriptRef.current?.beats[index]?.id;
    commitDraftScript(
      (prev) => {
        if (index < 0 || index >= prev.beats.length) return prev;
        const nextBeats = [...prev.beats];
        nextBeats[index] = updater(nextBeats[index]);
        targetBeatId = nextBeats[index]?.id;
        return { ...prev, beats: nextBeats };
      },
      historyOptions ?? { mode: 'debounced', mergeKey: `visual-${index}` }
    );
    setIsVisualDirty(true);
    seekPreviewToBeat(targetBeatId);
  };

  const updateBeatVisualField = (
    index: number,
    patch: Partial<ScriptBeatInput>,
    historyOptions?: { mode?: 'immediate' | 'debounced'; mergeKey?: string }
  ) => {
    updateBeatVisual(index, (prevBeat) => ({ ...prevBeat, ...patch }), historyOptions);
  };

  const handleToggleChapter = (beatIdx: number, enabled: boolean) => {
    if (!draftScriptRef.current) return;
    visualEditSeqRef.current += 1;
    commitDraftScript(
      (prev) => {
        const nextBeats = prev.beats.map((b, i) => {
          if (i !== beatIdx) return b;
          if (!enabled) {
            const { chapter: _removed, ...rest } = b;
            return rest;
          }
          return {
            ...b,
            chapter: {
              badgeText: b.chapter?.badgeText || '1',
              title: b.chapter?.title || `章節重點`,
              ...(b.chapter?.bgPattern ? { bgPattern: b.chapter.bgPattern } : {}),
            },
          };
        });
        return { ...prev, beats: renumberChapters(nextBeats) };
      },
      { mode: 'immediate' }
    );
    setIsVisualDirty(true);
  };

  const handleUpdateChapterTitle = (beatIdx: number, title: string) => {
    if (!draftScript) return;
    const target = draftScript.beats[beatIdx];
    if (!target?.chapter) return;
    updateBeatVisualField(
      beatIdx,
      { chapter: { ...target.chapter, title } },
      { mode: 'debounced', mergeKey: `chapter-${beatIdx}` }
    );
  };

  const moveBeatTo = (fromIdx: number, toIdx: number) => {
    const current = draftScriptRef.current;
    if (!current || fromIdx === toIdx) return;
    if (
      fromIdx < 0 ||
      fromIdx >= current.beats.length ||
      toIdx < 0 ||
      toIdx >= current.beats.length
    ) {
      return;
    }
    const targetBeatId = current.beats[fromIdx]?.id || null;
    visualEditSeqRef.current += 1;
    visualSaveDelayMsRef.current = 600;
    pendingReorderBeatIdRef.current = targetBeatId;
    commitDraftScript(
      (prev) => {
        if (
          fromIdx < 0 ||
          fromIdx >= prev.beats.length ||
          toIdx < 0 ||
          toIdx >= prev.beats.length
        ) {
          return prev;
        }
        const nextBeats = [...prev.beats];
        const [moved] = nextBeats.splice(fromIdx, 1);
        nextBeats.splice(toIdx, 0, moved);
        return { ...prev, beats: renumberChapters(nextBeats) };
      },
      { mode: 'immediate' }
    );
    setIsVisualDirty(true);
  };

  const handleDeleteBeat = async (beatIdx: number) => {
    const current = draftScriptRef.current;
    if (!current || current.beats.length <= 1) return;
    const targetBeat = current.beats[beatIdx];
    const nextBeats = renumberChapters(
      current.beats.filter((_, i) => i !== beatIdx)
    );
    const nextScript: EpisodeScriptInput = { ...current, beats: nextBeats };
    commitDraftScript(nextScript, { mode: 'immediate' });
    setSavingScript(true);
    playerRef.current?.pause();
    try {
      const resp = await fetch(`/api/episodes/${detail.episodeId}/script`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: nextScript, forceAllVoices: false }),
      });
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson?.detail || (await resp.text()) || `HTTP ${resp.status}`);
      }
      // 刪除分鏡會觸發 Player 重新掛載：若目前播放幕仍存在則保留，否則停在遞補的相鄰幕
      const stillExists =
        activePlayBeatId && nextBeats.some((b) => b.id === activePlayBeatId);
      const fallbackBeatId =
        nextBeats[Math.min(beatIdx, nextBeats.length - 1)]?.id ?? null;
      pendingRestoreBeatIdRef.current = stillExists
        ? activePlayBeatId
        : fallbackBeatId;
      await onRefresh();
      setIsAudioDirty(false);
      setIsVisualDirty(false);
      setAutoSaveStatus('saved');
      showToast(`🗑️ 已刪除「#${beatIdx + 1} ${targetBeat.id}」並重算章節與時間軸`);
    } catch (err: any) {
      showToast(`❌ 刪除分鏡失敗：${err?.message || err}`);
      await onRefresh();
    } finally {
      setSavingScript(false);
    }
  };

  const generateNextBeatId = (beats: ScriptBeatInput[]): string => {
    const used = new Set(beats.map((b) => b.id));
    let maxNum = beats.length;
    for (const b of beats) {
      const m = b.id.match(/beat-(\d+)/i);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    }
    let nextNum = maxNum + 1;
    let cand = `beat-${String(nextNum).padStart(2, '0')}`;
    while (used.has(cand)) {
      nextNum += 1;
      cand = `beat-${String(nextNum).padStart(2, '0')}`;
    }
    return cand;
  };

  const openInsertModal = (pos: number) => {
    setInsertAtIndex(pos);
    setInsertPrompt('');
    for (const img of insertImages) URL.revokeObjectURL(img.previewUrl);
    setInsertImages([]);
    setInsertVisualType(null);
    setInsertPickerOpen(false);
  };

  const closeInsertModal = () => {
    if (insertingBeat) return;
    for (const img of insertImages) URL.revokeObjectURL(img.previewUrl);
    setInsertAtIndex(null);
    setInsertPrompt('');
    setInsertImages([]);
    setInsertVisualType(null);
    setInsertPickerOpen(false);
  };

  const MAX_INSERT_IMAGES = 6;

  const addInsertImages = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (incoming.length === 0) return;
    setInsertImages((prev) => {
      const remaining = MAX_INSERT_IMAGES - prev.length;
      if (remaining <= 0) {
        showToast(`⚠️ 單幕最多僅支援 ${MAX_INSERT_IMAGES} 張圖片`);
        return prev;
      }
      const accepted = incoming.slice(0, remaining);
      if (incoming.length > remaining) {
        showToast(`⚠️ 已達單幕 ${MAX_INSERT_IMAGES} 張上限，僅追加前 ${remaining} 張圖片`);
      }
      return [
        ...prev,
        ...accepted.map((file, idx) => ({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${idx}`,
          file,
          previewUrl: URL.createObjectURL(file),
        })),
      ];
    });
  };

  const moveInsertImage = (idx: number, delta: -1 | 1) => {
    setInsertImages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeInsertImage = (idx: number) => {
    setInsertImages((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const applyInsertedBeat = (pos: number, newBeat: ScriptBeatInput) => {
    if (!draftScriptRef.current) return;
    audioEditSeqRef.current += 1;
    commitDraftScript(
      (prev) => {
        const nextBeats = [...prev.beats];
        nextBeats.splice(pos, 0, newBeat);
        return { ...prev, beats: renumberChapters(nextBeats) };
      },
      { mode: 'immediate' }
    );
    setIsAudioDirty(true);
    closeInsertModal();
    showToast(`➕ 已插入新幕（第 ${pos + 1} 幕），微調台詞與畫面後請點擊「儲存並重算語音」`);
  };

  const addBatchFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (arr.length === 0) return;
    setBatchItems((prev) => [
      ...prev,
      ...arr.map((file, idx) => {
        const stem = file.name.replace(/\.[^.]+$/, '').trim();
        const isGenericClipboardName =
          !stem || /^(image|blob|paste-\d+-\d+|clipboard-\d+-\d+)$/i.test(stem);
        const defaultTitle = isGenericClipboardName
          ? `截圖 ${prev.length + idx + 1}`
          : stem.slice(0, 18);
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${idx}`,
          file,
          previewUrl: URL.createObjectURL(file),
          title: defaultTitle,
        };
      }),
    ]);
  };

  const moveBatchItem = (idx: number, delta: -1 | 1) => {
    setBatchItems((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeBatchItem = (idx: number) => {
    setBatchItems((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const closeBatchModal = () => {
    if (batchSubmitting) return;
    for (const item of batchItems) URL.revokeObjectURL(item.previewUrl);
    setBatchItems([]);
    setBatchOpen(false);
  };

  const handleInsertTutorialSkeleton = () => {
    if (!draftScriptRef.current) return;
    audioEditSeqRef.current += 1;
    let addedCount = 0;
    commitDraftScript(
      (prev) => {
        const newBeats = buildTutorialSkeletonBeats(
          prev.title || detail.episodeId,
          prev.beats.map((b) => b.id)
        );
        addedCount = newBeats.length;
        return { ...prev, beats: renumberChapters([...prev.beats, ...newBeats]) };
      },
      { mode: 'immediate' }
    );
    setIsAudioDirty(true);
    showToast(`📋 已於尾端插入 ${addedCount} 幕教學標準骨架，可自由換圖改字後儲存重算語音！`);
  };

  const handleBatchInsert = async () => {
    if (!draftScript || batchItems.length === 0 || batchSubmitting) return;
    setBatchSubmitting(true);
    try {
      const uploaded: Array<{ imagePath: string; title: string }> = [];
      for (const item of batchItems) {
        const fd = new FormData();
        fd.append('file', item.file);
        const r = await fetch(`/api/episodes/${encodeURIComponent(detail.episodeId)}/media`, {
          method: 'POST',
          body: fd,
        });
        if (!r.ok) throw new Error(await r.text());
        const data = await r.json();
        uploaded.push({
          imagePath: data.imagePath || '__demo__',
          title: item.title,
        });
      }

      const nextBeats = [...draftScript.beats];
      const transitions: TransitionType[] = ['slide-left', 'zoom-in', 'wipe-right', 'fade', 'iris-reveal'];

      if (batchMode === 'sequence') {
        // 每 5 張打包成一幕步驟輪播
        for (let i = 0; i < uploaded.length; i += 5) {
          const chunk = uploaded.slice(i, i + 5);
          const newId = generateNextBeatId(nextBeats);
          const text = `接下來依序為大家示範 ${chunk.map((c) => c.title).join('、')} 這幾個關鍵操作步驟。`;
          nextBeats.push({
            id: newId,
            narration: text,
            subtitleLines: [text],
            highlights: chunk.slice(0, 2).map((c) => c.title),
            sfx: 'whoosh',
            transition: transitions[(nextBeats.length) % transitions.length],
            visual: {
              type: 'image-sequence-steps',
              heading: chunk.length > 1 ? '多步驟操作演進示範' : chunk[0].title,
              frameStyle: 'macos',
              steps: chunk.map((c, idx) => ({
                imagePath: c.imagePath,
                stepTitle: c.title || `步驟 ${idx + 1}`,
                caption: `步驟 0${idx + 1}：${c.title}`,
              })),
            },
          });
        }
      } else {
        uploaded.forEach((u, idx) => {
          const newId = generateNextBeatId(nextBeats);
          const text = `步驟 ${idx + 1}，我們來看「${u.title}」的畫面重點與實際操作方式。`;
          const tr = transitions[(nextBeats.length) % transitions.length];

          let visual: VisualBlockSpec;
          if (batchBlockType === 'image-cursor-walkthrough') {
            visual = {
              type: 'image-cursor-walkthrough',
              heading: u.title,
              imagePath: u.imagePath,
              caption: `步驟 ${idx + 1}`,
              zoomOnAction: false,
              frameStyle: 'macos',
              steps: [
                { label: `點選 ${u.title}`, desc: '點擊圖片畫布可調整游標座標', x: 50, y: 50, action: 'click' },
              ],
            };
          } else if (batchBlockType === 'image-callout-pins') {
            visual = {
              type: 'image-callout-pins',
              heading: u.title,
              imagePath: u.imagePath,
              caption: `區域解析 ${idx + 1}`,
              frameStyle: 'macos',
              pins: [
                { label: '核心區域', desc: '點擊圖片畫布可定位 ①②③ 標註點', x: 50, y: 50 },
              ],
            };
          } else if (batchBlockType === 'image-split') {
            visual = {
              type: 'image-split',
              heading: u.title,
              imagePath: u.imagePath,
              imageCaption: `畫面 ${idx + 1}`,
              badge: `STEP 0${idx + 1}`,
              layout: idx % 2 === 0 ? 'left' : 'right',
              points: [
                { title: u.title, desc: '請於右側微調解說重點內容', icon: 'image', highlight: true },
              ],
            };
          } else {
            visual = {
              type: 'image-spotlight',
              heading: u.title,
              imagePath: u.imagePath,
              caption: `畫面 ${idx + 1}`,
              zoomScale: 1.45,
              focuses: [
                { label: '重點區域', desc: '在圖片畫布拖曳框選放大範圍', x: 25, y: 25, width: 50, height: 50 },
              ],
            };
          }

          nextBeats.push({
            id: newId,
            narration: text,
            subtitleLines: [text],
            highlights: [u.title],
            sfx: 'pop',
            transition: tr,
            visual,
          });
        });
      }

      audioEditSeqRef.current += 1;
      commitDraftScript(
        (prev) => ({ ...prev, beats: renumberChapters(nextBeats) }),
        { mode: 'immediate' }
      );
      setIsAudioDirty(true);
      for (const item of batchItems) URL.revokeObjectURL(item.previewUrl);
      setBatchItems([]);
      setBatchOpen(false);
      showToast(
        `📸 已批次匯入 ${uploaded.length} 張截圖！請微調台詞與座標後點擊「儲存並重算語音」`
      );
    } catch (err: any) {
      showToast(`❌ 批次多圖排鏡失敗：${err?.message || err}`);
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleInsertBlankBeat = async () => {
    if (!draftScript || insertAtIndex === null) return;
    const pos = insertAtIndex;
    const newId = generateNextBeatId(draftScript.beats);

    if (insertImages.length > 0) {
      setInsertingBeat(true);
      try {
        const uploadedPaths: string[] = [];
        for (const item of insertImages) {
          const fd = new FormData();
          fd.append('file', item.file);
          const r = await fetch(`/api/episodes/${encodeURIComponent(detail.episodeId)}/media`, {
            method: 'POST',
            body: fd,
          });
          if (!r.ok) throw new Error(await r.text());
          const data = await r.json();
          uploadedPaths.push(data.imagePath || '__demo__');
        }
        const text = insertPrompt.trim() || '補充說明這些圖片的關鍵重點與細節。';
        const visualSpec: VisualBlockSpec =
          uploadedPaths.length > 1
            ? {
                type: 'image-sequence-steps',
                heading: insertPrompt.trim().slice(0, 18) || '連續圖解步驟',
                steps: uploadedPaths.map((imgPath, i) => ({
                  stepTitle: `步驟 ${i + 1}`,
                  caption: text.slice(0, 28),
                  imagePath: imgPath,
                })),
              }
            : {
                type: 'image-spotlight',
                heading: insertPrompt.trim().slice(0, 18) || '圖片重點解析',
                imagePath: uploadedPaths[0] || '__demo__',
                zoomScale: 1.5,
                focuses: [
                  { label: '重點區域', desc: text.slice(0, 28), x: 25, y: 25, width: 40, height: 40 },
                ],
              };
        applyInsertedBeat(pos, {
          id: newId,
          narration: text,
          subtitleLines: [text],
          highlights: [],
          sfx: 'pop',
          visual: visualSpec,
        });
      } catch (err: any) {
        showToast(`❌ 圖片上傳失敗：${err?.message || err}`);
      } finally {
        setInsertingBeat(false);
      }
      return;
    }

    const text = insertPrompt.trim() || '這裡是新插入的分鏡台詞，請依需求編輯修改。';
    applyInsertedBeat(pos, {
      id: newId,
      narration: text,
      subtitleLines: [text],
      highlights: [],
      sfx: 'pop',
      visual: {
        type: 'tldr-banner',
        badge: '補充重點',
        statement: insertPrompt.trim().slice(0, 24) || '重點補充說明',
        supportingLine: text.slice(0, 40),
        icon: 'zap',
      },
    });
  };

  const handleInsertBeatWithAi = async () => {
    if (!draftScript || insertAtIndex === null) return;
    if (!insertPrompt.trim() && insertImages.length === 0) {
      showToast('❌ 請輸入想補充的內容一句話，或貼上／上傳圖片');
      return;
    }
    const pos = insertAtIndex;
    const prevBeat = pos > 0 ? draftScript.beats[pos - 1] : null;
    const nextBeat = pos < draftScript.beats.length ? draftScript.beats[pos] : null;
    const newId = generateNextBeatId(draftScript.beats);

    setInsertingBeat(true);
    try {
      const fd = new FormData();
      fd.append('prompt', insertPrompt.trim());
      fd.append('episodeTitle', draftScript.title || detail.episodeId);
      fd.append('prevNarration', prevBeat?.narration || '');
      fd.append('nextNarration', nextBeat?.narration || '');
      fd.append(
        'usedTypes',
        JSON.stringify(draftScript.beats.map((b) => b.visual.type))
      );
      if (insertVisualType) {
        fd.append('targetVisualType', insertVisualType);
      }
      for (const item of insertImages) {
        fd.append('files', item.file);
      }
      const r = await fetch(
        `/api/episodes/${encodeURIComponent(detail.episodeId)}/beats/generate-draft`,
        { method: 'POST', body: fd }
      );
      if (!r.ok) {
        const errJson = await r.json().catch(() => null);
        throw new Error(errJson?.detail || (await r.text()) || `HTTP ${r.status}`);
      }
      const data = await r.json();
      const gen = data.beat || {};
      applyInsertedBeat(pos, {
        id: newId,
        narration: gen.narration || insertPrompt.trim() || '補充說明',
        subtitleLines: gen.subtitleLines || [gen.narration || '補充說明'],
        highlights: gen.highlights || [],
        sfx: gen.sfx || 'pop',
        ...(typeof gen.holdSec === 'number' ? { holdSec: gen.holdSec } : {}),
        visual: gen.visual,
      });
    } catch (err: any) {
      showToast(`❌ AI 生成新幕失敗：${err?.message || err}`);
    } finally {
      setInsertingBeat(false);
    }
  };

  const handleSelectVisualType = (beatIdx: number, newType: VisualBlockType) => {
    if (!draftScript) return;
    const targetBeat = draftScript.beats[beatIdx];
    const converted = convertVisualBlock(targetBeat.visual, newType, targetBeat.narration);
    updateBeatVisualField(beatIdx, { visual: converted }, { mode: 'immediate' });
    const compiled = detail.timeline?.beats.find((b) => b.id === targetBeat.id);
    if (compiled && playerRef.current) {
      playerRef.current.seekTo(compiled.startFrame + 35);
    }
    showToast(`🎨 已切換為「${CATALOG_BY_TYPE[newType]?.label || newType}」並自動帶入內容！`);
  };

  const handleAiRewriteBeatVisual = async (beatIdx: number) => {
    if (!draftScript) return;
    const targetBeat = draftScript.beats[beatIdx];
    setRegeneratingBeatId(targetBeat.id);
    try {
      const resp = await fetch(
        `/api/episodes/${detail.episodeId}/beats/${targetBeat.id}/regenerate-visual`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetType: targetBeat.visual.type,
            narration: targetBeat.narration,
            visualBrief: (targetBeat.visualBrief ?? '').trim(),
            episodeTitle: draftScript.title,
          }),
        }
      );
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson?.detail || `HTTP ${resp.status}`);
      }
      const data = await resp.json();
      if (data?.visual) {
        updateBeatVisualField(beatIdx, { visual: data.visual as VisualBlockSpec }, { mode: 'immediate' });
        const compiled = detail.timeline?.beats.find((b) => b.id === targetBeat.id);
        if (compiled && playerRef.current) {
          playerRef.current.seekTo(compiled.startFrame + 35);
        }
        showToast(
          (targetBeat.visualBrief ?? '').trim()
            ? `✨ AI 已根據畫面提示與台詞重新設計 ${targetBeat.id} 的畫面內容！`
            : `✨ AI 已根據台詞重新設計 ${targetBeat.id} 的畫面內容！`
        );
      }
    } catch (err: any) {
      showToast(`❌ 單幕 AI 畫面重寫失敗：${err?.message || err}`);
    } finally {
      setRegeneratingBeatId(null);
    }
  };

  const handleAiRewriteBeatVisualBrief = async (beatIdx: number) => {
    if (!draftScript) return;
    const targetBeat = draftScript.beats[beatIdx];
    const cleanNarration = (targetBeat.narration || '').trim();
    if (!cleanNarration) {
      showToast('⚠️ 請先填寫本幕口播旁白，再產生畫面提示');
      return;
    }
    setRegeneratingBriefBeatId(targetBeat.id);
    try {
      const resp = await fetch(
        `/api/episodes/${detail.episodeId}/beats/${targetBeat.id}/regenerate-visual-brief`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            narration: cleanNarration,
            visualType: targetBeat.visual.type,
            episodeTitle: draftScript.title,
          }),
        }
      );
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson?.detail || `HTTP ${resp.status}`);
      }
      const data = await resp.json();
      if (data?.visualBrief) {
        updateBeatVisualField(
          beatIdx,
          { visualBrief: String(data.visualBrief).trim() },
          { mode: 'immediate' }
        );
        showToast(`✨ 已依旁白重新產生 ${targetBeat.id} 的畫面提示！`);
      }
    } catch (err: any) {
      showToast(`❌ 產生畫面提示失敗：${err?.message || err}`);
    } finally {
      setRegeneratingBriefBeatId(null);
    }
  };

  const handleSubmitRegenerateNarration = async () => {
    const current = draftScriptRef.current;
    if (!current || !regenNarrationTarget) return;
    const { beatIdx, beatId } = regenNarrationTarget;
    const targetBeat = current.beats[beatIdx];
    if (!targetBeat) return;

    const prevBeat = beatIdx > 0 ? current.beats[beatIdx - 1] : undefined;
    const nextBeat = beatIdx + 1 < current.beats.length ? current.beats[beatIdx + 1] : undefined;

    setRegeneratingNarrationBeatId(beatId);
    try {
      const resp = await fetch(
        `/api/episodes/${detail.episodeId}/beats/${beatId}/regenerate-narration`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            visual: targetBeat.visual,
            instruction: regenNarrationInstruction.trim(),
            currentNarration: targetBeat.narration,
            prevNarration: prevBeat?.narration || '',
            nextNarration: nextBeat?.narration || '',
            chapterTitle: targetBeat.chapter?.title || '',
            episodeTitle: current.title || detail.episodeId,
          }),
        }
      );
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson?.detail || `HTTP ${resp.status}`);
      }
      const data = await resp.json();
      const nextNarration = String(data?.narration || '').trim();
      const nextSubs: string[] = Array.isArray(data?.subtitleLines)
        ? data.subtitleLines.map((x: unknown) => String(x).trim()).filter(Boolean)
        : [];
      const nextHighlights: string[] = Array.isArray(data?.highlights)
        ? data.highlights.map((x: unknown) => String(x).trim()).filter(Boolean)
        : targetBeat.highlights || [];
      if (!nextNarration) {
        throw new Error('AI 未回傳有效旁白內容');
      }

      updateBeatAudioField(
        beatIdx,
        {
          narration: nextNarration,
          subtitleLines: nextSubs.length > 0 ? nextSubs : [nextNarration],
          highlights: nextHighlights,
        },
        { mode: 'immediate' }
      );
      setRegenNarrationTarget(null);
      setRegenNarrationInstruction('');
      showToast(`✨ 已依畫面重寫 ${beatId} 旁白！不滿意可點「↩ 還原」，確認後請點「儲存並重算語音 *」`);
    } catch (err: any) {
      showToast(`❌ 依畫面重寫旁白失敗：${err?.message || err}`);
    } finally {
      setRegeneratingNarrationBeatId(null);
    }
  };

  const stopVoicePreview = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      previewAudioRef.current = null;
    }
    setPreviewVoiceState('idle');
  }, []);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, [detail.episodeId]);

  const handlePreviewVoice = async () => {
    if (!draftScript) return;
    if (previewVoiceState === 'playing') {
      stopVoicePreview();
      return;
    }
    if (previewVoiceState === 'loading') return;

    const provider = aiConfig?.ttsProvider || 'edge';
    const effectiveVoice =
      provider === 'innolux_tts'
        ? INNOLUX_TTS_VOICES.some(([vId]) => vId === draftScript.voice)
          ? draftScript.voice
          : aiConfig?.innoluxTtsVoice || 'Kore'
        : provider === 'edge'
          ? draftScript.voice === 'zh-TW-HsiaoYuNeural'
            ? 'zh-TW-HsiaoYuNeural'
            : 'zh-TW-HsiaoChenNeural'
          : draftScript.voice || 'zh-TW-HsiaoChenNeural';
    const effectiveRate = draftScript.rate || '+10%';
    const cacheKey = `${provider}::${effectiveVoice}::${effectiveRate}`;

    const playDataUrl = async (dataUrl: string) => {
      stopVoicePreview();
      const audio = new Audio(dataUrl);
      previewAudioRef.current = audio;
      audio.onended = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null;
        }
        setPreviewVoiceState('idle');
      };
      audio.onerror = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null;
        }
        setPreviewVoiceState('idle');
        showToast('❌ 試聽音檔播放失敗');
      };
      setPreviewVoiceState('playing');
      await audio.play();
    };

    const cached = previewCacheRef.current.get(cacheKey);
    if (cached) {
      await playDataUrl(cached);
      return;
    }

    setPreviewVoiceState('loading');
    try {
      const resp = await fetch('/api/tts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice: effectiveVoice, rate: effectiveRate }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok || !data.audioBase64) {
        throw new Error(data?.message || data?.detail || `HTTP ${resp.status}`);
      }
      const dataUrl = `data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`;
      previewCacheRef.current.set(cacheKey, dataUrl);
      await playDataUrl(dataUrl);
    } catch (err: any) {
      setPreviewVoiceState('idle');
      showToast(`❌ 試聽失敗：${err?.message || err}`);
    }
  };

  const buildAudioSaveScript = (base: EpisodeScriptInput): EpisodeScriptInput => {
    const resolvedVoice =
      aiConfig?.ttsProvider === 'innolux_tts' &&
      !INNOLUX_TTS_VOICES.some(([vId]) => vId === base.voice)
        ? aiConfig.innoluxTtsVoice || 'Kore'
        : base.voice;
    return resolvedVoice === base.voice ? base : { ...base, voice: resolvedVoice };
  };

  const handleSaveAndRebuild = async (forceAllVoices = false, onlyBeatId?: string) => {
    const current = draftScriptRef.current || draftScript;
    if (!current) return;
    playerRef.current?.pause();
    // 記下送出時的編輯序號：重算期間若又有新修改，成功後不可清掉其 dirty 旗標
    const audioSeqAtSave = audioEditSeqRef.current;
    const visualSeqAtSave = visualEditSeqRef.current;
    const payloadScript = buildAudioSaveScript(current);

    if (onlyBeatId) {
      setRebuildingBeatId(onlyBeatId);
    } else {
      setSavingScript(true);
    }
    try {
      const resp = await fetch(`/api/episodes/${detail.episodeId}/script`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: payloadScript,
          forceAllVoices,
          ...(onlyBeatId ? { onlyBeats: [onlyBeatId] } : {}),
        }),
      });
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson?.detail || (await resp.text()) || `HTTP ${resp.status}`);
      }
      pendingRestoreBeatIdRef.current = onlyBeatId || activePlayBeatId || null;
      await onRefresh();
      if (audioEditSeqRef.current === audioSeqAtSave) setIsAudioDirty(false);
      if (visualEditSeqRef.current === visualSeqAtSave) setIsVisualDirty(false);
      setAutoSaveStatus('saved');
      showToast(
        onlyBeatId
          ? `🔄 已重配 ${onlyBeatId} AI 語音並同步時間軸！`
          : forceAllVoices
            ? '✅ 已全部重新合成 AI 語音並重算時間軸！'
            : '✅ 已儲存變更並同步語音與時間軸！'
      );
    } catch (err: any) {
      showToast(`❌ ${onlyBeatId ? `${onlyBeatId} 重配語音` : '儲存'}失敗：${err?.message || err}`);
    } finally {
      if (onlyBeatId) {
        setRebuildingBeatId(null);
      } else {
        setSavingScript(false);
      }
    }
  };

  const handleStartRecord = async (beatId: string) => {
    try {
      playerRef.current?.pause();
      const rec = await startWavRecording();
      recorderRef.current = rec;
      setRecordingBeatId(beatId);
    } catch (err: any) {
      showToast(`❌ 無法啟動麥克風：${err?.message || err}`);
    }
  };

  const handleStopRecord = async (beatId: string) => {
    const rec = recorderRef.current;
    if (!rec) return;
    recorderRef.current = null;
    setRecordingBeatId(null);
    setUploadingAudioBeatId(beatId);
    try {
      const wavBlob = await rec.stop();
      const form = new FormData();
      form.append('file', new File([wavBlob], `custom_${beatId}.wav`, { type: 'audio/wav' }));
      const resp = await fetch(
        `/api/episodes/${detail.episodeId}/beats/${beatId}/audio`,
        { method: 'POST', body: form }
      );
      if (!resp.ok) throw new Error(await resp.text());
      await onRefresh();
      showToast(`🎙️ 已套用 ${beatId} 真人錄音並同步影格！`);
    } catch (err: any) {
      showToast(`❌ 上傳錄音失敗：${err?.message || err}`);
    } finally {
      setUploadingAudioBeatId(null);
    }
  };

  const handleUploadBeatAudioFile = async (beatId: string, file: File | null) => {
    if (!file) return;
    setUploadingAudioBeatId(beatId);
    try {
      const form = new FormData();
      form.append('file', file);
      const resp = await fetch(
        `/api/episodes/${detail.episodeId}/beats/${beatId}/audio`,
        { method: 'POST', body: form }
      );
      if (!resp.ok) throw new Error(await resp.text());
      await onRefresh();
      showToast(`📤 已替換 ${beatId} 配音檔！`);
    } catch (err: any) {
      showToast(`❌ 音檔替換失敗：${err?.message || err}`);
    } finally {
      setUploadingAudioBeatId(null);
    }
  };

  const handleRestoreTts = async (beatId: string) => {
    setUploadingAudioBeatId(beatId);
    try {
      const resp = await fetch(
        `/api/episodes/${detail.episodeId}/beats/${beatId}/audio`,
        { method: 'DELETE' }
      );
      if (!resp.ok) throw new Error(await resp.text());
      await onRefresh();
      showToast(`🤖 已還原 ${beatId} 為 Edge TTS 語音！`);
    } catch (err: any) {
      showToast(`❌ 還原失敗：${err?.message || err}`);
    } finally {
      setUploadingAudioBeatId(null);
    }
  };

  const handleReviseSubmit = async () => {
    if (!reviseInput.trim() && reviseFiles.length === 0) return;
    setSubmittingRevise(true);
    try {
      let resp: Response;
      if (reviseFiles.length > 0) {
        const fd = new FormData();
        fd.append('instruction', reviseInput.trim());
        fd.append('model', reviseModel);
        for (const f of reviseFiles) {
          fd.append('files', f, f.name);
        }
        resp = await fetch(`/api/episodes/${detail.episodeId}/revise`, {
          method: 'POST',
          body: fd,
        });
      } else {
        resp = await fetch(`/api/episodes/${detail.episodeId}/revise`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instruction: reviseInput, model: reviseModel }),
        });
      }
      if (!resp.ok) throw new Error(await resp.text());
      const fileCount = reviseFiles.length;
      setReviseInput('');
      setReviseFiles([]);
      await onRefresh();
      showToast(
        fileCount > 0
          ? `✨ 已連同 ${fileCount} 個參考檔案派發 ${describeEngine(aiConfig?.provider, aiConfig)} 修改單集，完成後將自動刷新！`
          : `✨ 已派發 ${describeEngine(aiConfig?.provider, aiConfig)} 修改單集，完成後將自動刷新！`
      );
    } catch (err: any) {
      showToast(`❌ 派發修改失敗：${err?.message || err}`);
    } finally {
      setSubmittingRevise(false);
    }
  };

  const handleTriggerRender = async (variant: 'full' | 'clean') => {
    setStartingRender(variant);
    try {
      if (isAudioDirty && draftScript) {
        await handleSaveAndRebuild();
      } else if (isVisualDirty && draftScript) {
        await flushVisualSave(draftScript);
      }
      const resp = await fetch(`/api/episodes/${detail.episodeId}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variant,
          qualityPreset,
          concurrencyMode,
          themeName,
          channelName,
          showProgressBar,
          enableVoiceover,
          enableSfx,
          bgmTrack,
          bgmVolume,
        }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      await onRefresh();
      showToast('🎬 已加入 Remotion 背景渲染佇列！');
    } catch (err: any) {
      showToast(`❌ 啟動渲染失敗：${err?.message || err}`);
    } finally {
      setStartingRender(null);
    }
  };

  const handleExportStill = async () => {
    if (!detail.timeline || exportingStill) return;
    setExportingStill(true);
    try {
      if (isVisualDirty && draftScript) {
        await flushVisualSave(draftScript);
      }
      const curFrame = playerRef.current?.getCurrentFrame?.() ?? 0;
      const resp = await fetch(`/api/episodes/${detail.episodeId}/still`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frame: Math.max(0, Math.round(curFrame)),
          variant: 'full',
          themeName,
          channelName,
          showProgressBar,
        }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      const data = await resp.json();
      if (data?.outUrl) {
        const a = document.createElement('a');
        a.href = data.outUrl;
        a.download = data.fileName || `${detail.episodeId}_frame-${curFrame}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      showToast(`📸 已匯出第 ${Math.round(curFrame)} 格 1080p PNG！`);
    } catch (err: any) {
      showToast(`❌ 匯出 PNG 失敗：${err?.message || err}`);
    } finally {
      setExportingStill(false);
    }
  };

  const openPptxModal = async () => {
    setPptxProgress(0);
    setPptxProgressMsg('');
    setPptxHandoffDone(null);
    setPptxModalOpen(true);
    try {
      const resp = await fetch('/api/pptx-exports/capabilities');
      if (resp.ok) {
        const cap = await resp.json();
        setPptxAgentAvailable(Boolean(cap?.agentHandoffAvailable));
      }
    } catch {
      // ignore
    }
  };

  const handleFocusSkillStore = async () => {
    try {
      await fetch('/api/pptx-exports/focus-skill-store', { method: 'POST' });
    } catch {
      // ignore
    }
  };

  const handleExportPptx = async () => {
    if (!detail.timeline || exportingPptx) return;
    setExportingPptx(true);
    setPptxProgress(2);
    setPptxProgressMsg('正在準備匯出任務...');
    try {
      if (isVisualDirty && draftScript) {
        await flushVisualSave(draftScript);
      }
      const resp = await fetch(`/api/episodes/${detail.episodeId}/export-pptx`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: pptxMode,
          includeSubtitles: pptxIncludeSubtitles,
          includeBeatStills: pptxIncludeBeatStills,
          themeName,
          channelName,
          showProgressBar,
        }),
      });
      if (!resp.ok) {
        let msg = await resp.text();
        try {
          const parsed = JSON.parse(msg);
          if (parsed?.detail) msg = String(parsed.detail);
        } catch {
          // ignore
        }
        throw new Error(msg);
      }
      const startData = await resp.json();
      const taskId = String(startData?.taskId || '');
      if (!taskId) throw new Error('未取得匯出任務編號');

      // 輪詢非同步匯出進度
      let finalResult: any = null;
      while (true) {
        await new Promise((r) => setTimeout(r, 400));
        const pollResp = await fetch(`/api/pptx-exports/${taskId}`);
        if (!pollResp.ok) throw new Error(`查詢匯出進度失敗 (${pollResp.status})`);
        const pollData = await pollResp.json();
        const task = pollData?.task;
        if (!task) throw new Error('匯出任務狀態遺失');
        setPptxProgress(Number(task.progress) || 0);
        setPptxProgressMsg(String(task.message || ''));
        if (task.status === 'done') {
          finalResult = task.result;
          break;
        }
        if (task.status === 'error') {
          throw new Error(String(task.error || task.message || '匯出失敗'));
        }
      }

      if (finalResult?.mode === 'screenshot' && finalResult?.outUrl) {
        const a = document.createElement('a');
        a.href = finalResult.outUrl;
        a.download = finalResult.fileName || `${detail.episodeId}.pptx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast(`📊 已匯出高畫質截圖版 PPTX（共 ${finalResult?.slideCount || ''} 頁）！`);
        setPptxModalOpen(false);
      } else {
        setPptxHandoffDone({
          message: String(finalResult?.message || '已投餵至 Skill Store AI Agent（generate-innolux-ppt）！'),
          slideCount: finalResult?.slideCount,
        });
        showToast('🤖 已送至 Skill Store AI Agent，請前往 Skill Store 視窗查看製作進度！');
      }
    } catch (err: any) {
      showToast(`❌ 匯出 PPTX 失敗：${err?.message || err}`);
    } finally {
      setExportingPptx(false);
    }
  };

  const handleOpenFolder = async (target: string) => {
    try {
      const resp = await fetch('/api/open-path', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      const data = await resp.json();
      if (data?.opened) {
        navigator.clipboard?.writeText(data.opened).catch(() => {});
        if (data.inAgentSandbox) {
          showToast(
            `⚠️ 目前伺服器由 AI 沙盒啟動無法彈出視窗（已複製路徑：${data.opened}，改用 start-workbench.bat 啟動即可直接彈出）`
          );
        } else {
          showToast(`📂 已在檔案總管開啟（若未置頂請看工作列圖示）：${data.opened}`);
        }
      }
    } catch (err: any) {
      showToast(`❌ 開啟資料夾失敗：${err?.message || err}`);
    }
  };

  const isAgentRunning = detail.job?.runState === 'RUN_STATE_RUNNING';
  const runningRenders = detail.renders.filter((r) => r.status === 'running');

  // 統計本集每個積木已被哪幾幕使用，供挑選器顯示「已用於 #X」防重複提醒
  const usedVisualMap = useMemo(() => {
    const map: Record<string, number[]> = {};
    (draftScript?.beats || []).forEach((b, i) => {
      const t = b.visual.type;
      if (!map[t]) map[t] = [];
      map[t].push(i + 1);
    });
    return map;
  }, [draftScript]);

  // 0 延遲即時預覽時間軸：將草稿中的最新 visual / chapter / holdSec / 字幕高亮直接疊合至播放器
  // 若字幕行內容未變動，保留後端精準 word-timing；若有修改則依 build_audio.py 同款演算法估算
  const liveTimeline: CompiledEpisodeTimeline | null = useMemo(() => {
    if (!detail.timeline) return null;
    if (!draftScript) return detail.timeline;
    const draftMap = new Map(draftScript.beats.map((b) => [b.id, b]));
    const fps = detail.timeline.fps || 30;
    const rawLead = Number((draftScript as any).subtitleLeadSeconds);
    const leadSeconds = Number.isFinite(rawLead) ? Math.min(2.0, Math.max(0.0, rawLead)) : 0.5;
    const leadFrames = Math.round(leadSeconds * fps);
    const tailFrames = Math.round(0.12 * fps);
    const minSubFrames = 12;

    let floorFrame = 0;
    let beatStartCursor = detail.timeline.beats[0]?.startFrame ?? Math.round(0.25 * fps);
    let anyDurationChanged = false;
    const compiledBeats = detail.timeline.beats.map((tb) => {
      const db = draftMap.get(tb.id);
      if (!db) {
        const startFrame = beatStartCursor;
        const deltaStart = startFrame - tb.startFrame;
        beatStartCursor += tb.durationInFrames;
        floorFrame = startFrame + tb.audioDurationFrames;
        return deltaStart === 0
          ? tb
          : {
              ...tb,
              startFrame,
              subtitles: tb.subtitles.map((s) => ({
                ...s,
                startFrame: s.startFrame + deltaStart,
                endFrame: s.endFrame + deltaStart,
              })),
            };
      }

      const prevHold =
        typeof tb.holdSec === 'number' && Number.isFinite(tb.holdSec)
          ? Math.max(0, Math.min(10, Number(tb.holdSec.toFixed(2))))
          : undefined;
      const nextHold =
        typeof db.holdSec === 'number' && Number.isFinite(db.holdSec)
          ? Math.max(0, Math.min(10, Number(db.holdSec.toFixed(2))))
          : undefined;
      const holdChanged = prevHold !== nextHold;
      const beatDurationFrames =
        holdChanged && tb.audioDurationFrames > 0
          ? tb.audioDurationFrames + Math.round((nextHold ?? 0.55) * fps)
          : tb.durationInFrames;
      if (beatDurationFrames !== tb.durationInFrames) {
        anyDurationChanged = true;
      }

      const startFrame = beatStartCursor;
      const deltaStart = startFrame - tb.startFrame;
      beatStartCursor += beatDurationFrames;

      const lines =
        db.subtitleLines && db.subtitleLines.length > 0
          ? db.subtitleLines
          : [db.narration];

      const sameLines =
        tb.subtitles.length === lines.length &&
        tb.subtitles.every((s, i) => s.text === lines[i]);

      let newSubs: typeof tb.subtitles;
      if (sameLines) {
        newSubs = tb.subtitles.map((s) => ({
          ...s,
          startFrame: s.startFrame + deltaStart,
          endFrame: s.endFrame + deltaStart,
          highlights: db.highlights || [],
        }));
      } else {
        const totalChars = Math.max(
          1,
          lines.reduce((acc, l) => acc + Math.max(1, l.trim().length), 0)
        );
        const starts: number[] = [];
        let cursor = startFrame;
        for (const line of lines) {
          starts.push(cursor);
          cursor += Math.max(
            minSubFrames,
            Math.round((tb.audioDurationFrames * Math.max(1, line.trim().length)) / totalChars)
          );
        }
        const shown = starts.map((s) => s - leadFrames);
        shown[0] = Math.max(shown[0], floorFrame);
        for (let i = 1; i < shown.length; i += 1) {
          shown[i] = Math.max(shown[i], shown[i - 1] + 1);
        }
        const ends = [...shown.slice(1), startFrame + tb.audioDurationFrames + tailFrames];
        ends[ends.length - 1] = Math.max(ends[ends.length - 1], shown[shown.length - 1] + minSubFrames);

        newSubs = lines.map((line, idx) => ({
          id: `${tb.id}-sub-${idx + 1}`,
          text: line,
          highlights: db.highlights || [],
          startFrame: shown[idx],
          endFrame: ends[idx],
        }));
      }

      floorFrame = startFrame + tb.audioDurationFrames;
      return {
        ...tb,
        startFrame,
        durationInFrames: beatDurationFrames,
        holdSec: nextHold,
        chapter: db.chapter,
        visualBrief: db.visualBrief,
        visual: db.visual,
        sfx: db.sfx,
        transition: db.transition,
        visualScale: db.visualScale,
        fontScale: db.fontScale,
        subtitleLines: db.subtitleLines,
        highlights: db.highlights,
        subtitles: newSubs,
      };
    });

    // 截斷跨幕重疊的上一幕最後一行字幕
    for (let i = 1; i < compiledBeats.length; i += 1) {
      const prevSubs = compiledBeats[i - 1].subtitles;
      const curSubs = compiledBeats[i].subtitles;
      if (prevSubs.length > 0 && curSubs.length > 0) {
        const lastPrev = prevSubs[prevSubs.length - 1];
        if (lastPrev.endFrame > curSubs[0].startFrame) {
          lastPrev.endFrame = curSubs[0].startFrame;
        }
      }
    }

    const totalFrames = anyDurationChanged
      ? beatStartCursor + Math.round(0.65 * fps)
      : detail.timeline.totalFrames;

    return {
      ...detail.timeline,
      title: draftScript.title || detail.timeline.title,
      bgPattern: draftScript.bgPattern ?? detail.timeline.bgPattern,
      totalFrames,
      totalSeconds: anyDurationChanged
        ? Number((totalFrames / fps).toFixed(3))
        : detail.timeline.totalSeconds,
      beats: compiledBeats,
    };
  }, [detail.timeline, draftScript]);

  const compiledBeatMap = new Map(
    ((liveTimeline ?? detail.timeline)?.beats || []).map((b) => [b.id, b])
  );

  const activeTimeline = liveTimeline || detail.timeline;
  const activeTimelineRef = useRef<CompiledEpisodeTimeline | null>(null);
  activeTimelineRef.current = activeTimeline ?? null;

  const resolveBeatIdAtFrame = useCallback(
    (timeline: CompiledEpisodeTimeline | null, frame: number): string | null => {
      if (!timeline || timeline.beats.length === 0) return null;
      const beats = timeline.beats;
      if (frame < beats[0].startFrame) return beats[0].id;
      for (let i = 0; i < beats.length; i += 1) {
        const b = beats[i];
        if (frame >= b.startFrame && frame < b.startFrame + b.durationInFrames) {
          return b.id;
        }
      }
      return beats[beats.length - 1].id;
    },
    []
  );

  const scrollBeatCardIntoView = useCallback((beatId: string | null) => {
    if (!beatId) return;
    const el = beatCardRefs.current.get(beatId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const hasMountedPlayer = Boolean(detail.timeline && draftScript);

  useEffect(() => {
    if (!hasMountedPlayer) return;
    const player = playerRef.current;
    const syncFromFrame = (frame: number) => {
      const nextId = resolveBeatIdAtFrame(activeTimelineRef.current, frame);
      if (nextId !== null) {
        setActivePlayBeatId((prev) => (prev === nextId ? prev : nextId));
      }
    };

    if (!player) {
      const firstId = activeTimelineRef.current?.beats[0]?.id ?? null;
      setActivePlayBeatId(firstId);
      return;
    }

    const initFrame = player.getCurrentFrame?.();
    if (typeof initFrame === 'number') {
      syncFromFrame(initFrame);
    }

    const onFrameUpdate: CallbackListener<'frameupdate'> = (e) => {
      syncFromFrame(e.detail.frame);
    };
    const onSeeked: CallbackListener<'seeked'> = (e) => {
      syncFromFrame(e.detail.frame);
    };

    player.addEventListener('frameupdate', onFrameUpdate);
    player.addEventListener('seeked', onSeeked);
    return () => {
      player.removeEventListener('frameupdate', onFrameUpdate);
      player.removeEventListener('seeked', onSeeked);
    };
  }, [
    detail.episodeId,
    detail.audioVersion,
    detail.timeline?.totalFrames,
    playerRetryKey,
    hasMountedPlayer,
    resolveBeatIdAtFrame,
  ]);

  useEffect(() => {
    if (!activeTimeline) return;
    const restoreId = pendingRestoreBeatIdRef.current;
    if (restoreId) {
      const target = activeTimeline.beats.find((b) => b.id === restoreId);
      if (target) {
        const targetFrame = Math.min(
          Math.max(0, activeTimeline.totalFrames - 1),
          target.startFrame + Math.min(32, Math.max(0, Math.floor(target.durationInFrames * 0.25)))
        );
        playerRef.current?.seekTo(targetFrame);
        setActivePlayBeatId((prev) => (prev === restoreId ? prev : restoreId));
      }
      return;
    }
    const curFrame = playerRef.current?.getCurrentFrame?.();
    const nextId =
      typeof curFrame === 'number'
        ? resolveBeatIdAtFrame(activeTimeline, curFrame)
        : activeTimeline.beats[0]?.id ?? null;
    if (nextId !== null) {
      setActivePlayBeatId((prev) => (prev === nextId ? prev : nextId));
    }
  }, [activeTimeline, resolveBeatIdAtFrame]);

  useEffect(() => {
    const restoreId = pendingRestoreBeatIdRef.current;
    if (!restoreId || !activeTimeline) return;
    const target = activeTimeline.beats.find((b) => b.id === restoreId);
    if (target) {
      const targetFrame = Math.min(
        Math.max(0, activeTimeline.totalFrames - 1),
        target.startFrame + Math.min(32, Math.max(0, Math.floor(target.durationInFrames * 0.25)))
      );
      playerRef.current?.seekTo(targetFrame);
      setActivePlayBeatId((prev) => (prev === restoreId ? prev : restoreId));
    }
    // 僅在 Player key 真正更新（audioVersion/totalFrames/retryKey）後才清掉恢復目標
    pendingRestoreBeatIdRef.current = null;
  }, [detail.episodeId, detail.audioVersion, detail.timeline?.totalFrames, playerRetryKey, activeTimeline]);

  useEffect(() => {
    if (!followPlayhead || !activePlayBeatId) return;
    scrollBeatCardIntoView(activePlayBeatId);
  }, [activePlayBeatId, followPlayhead, scrollBeatCardIntoView]);

  const jumpPlayerToBeat = useCallback(
    (beatId: string | undefined) => {
      if (!beatId) return;
      const compiled = (liveTimeline ?? detail.timeline)?.beats.find((b) => b.id === beatId);
      if (compiled && playerRef.current) {
        const targetFrame =
          compiled.startFrame + Math.min(20, Math.max(0, Math.floor(compiled.durationInFrames * 0.2)));
        playerRef.current.seekTo(targetFrame);
      }
      setActivePlayBeatId(beatId);
    },
    [liveTimeline, detail.timeline]
  );

  // 若劇本與時間軸尚在初次產製中（或處於「分鏡大綱審核」階段）
  if (!detail.timeline || !draftScript) {
    const isFailed = detail.job?.runState === 'RUN_STATE_FAILED';
    const isRunning = detail.job?.runState === 'RUN_STATE_RUNNING';
    const isPlanningStoryboard = detail.job?.phase === 'storyboard_planning';
    const showStoryboardReview =
      Boolean(detail.storyboard) &&
      detail.job?.phase !== 'generating_episode' &&
      !isRunning &&
      !isFailed;

    if (showStoryboardReview && detail.storyboard) {
      return (
        <>
          <StoryboardReview
            episodeId={detail.episodeId}
            initialStoryboard={detail.storyboard}
            briefMarkdown={detail.briefMarkdown}
            onRefresh={onRefresh}
            onToast={showToast}
          />
          {toastMsg && (
            <div
              style={{
                position: 'fixed',
                right: 24,
                bottom: 24,
                zIndex: 90,
                maxWidth: 420,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--bg-card-elevated)',
                border: `1px solid ${
                  toastMsg.startsWith('❌') || toastMsg.startsWith('⚠️')
                    ? 'var(--danger)'
                    : 'var(--border-accent)'
                }`,
                color:
                  toastMsg.startsWith('❌') || toastMsg.startsWith('⚠️')
                    ? '#ff8da1'
                    : 'var(--text-primary)',
                fontSize: 13,
                boxShadow: 'var(--shadow-lg)',
              }}
            >
              {toastMsg}
            </div>
          )}
        </>
      );
    }

    const genProgress = computeGenerationProgress(detail, elapsedSec, isFailed);
    return (
      <div style={{ maxWidth: 820, margin: '64px auto', padding: '0 24px' }}>
        <div
          className="wb-card"
          style={{
            padding: 32,
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            borderColor: isFailed ? 'var(--danger)' : 'var(--border-accent)',
          }}
        >
          {!isFailed && (
            <Loader2 size={42} className="spin" style={{ color: 'var(--accent-bright)' }} />
          )}
          <h2 style={{ margin: 0, fontSize: 22, color: isFailed ? '#ff8da1' : 'inherit' }}>
            {isFailed
              ? `❌ 單集 ${detail.episodeId} ${isPlanningStoryboard ? '分鏡大綱規劃失敗' : '劇本生成失敗'}`
              : isPlanningStoryboard
                ? `AI 引擎 (${describeEngine(detail.job?.runner, aiConfig)}) 正在為 ${detail.episodeId} 規劃分鏡大綱...`
                : `AI 引擎 (${describeEngine(detail.job?.runner, aiConfig)}) 正在為 ${detail.episodeId} 撰寫劇本與合成語音...`}
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, maxWidth: 560, lineHeight: 1.6 }}>
            {isFailed
              ? '請檢查左下角「⚙️ AI 引擎設定」中的本機 Ollama / API Key 狀態是否正常，修正後可重新建立任務。'
              : isPlanningStoryboard
                ? '系統正先產出輕量分鏡企劃表（共幾幕、每幕字幕與畫面提示），完成後將呈現給你審核確認，暫不合成語音！'
                : '系統正自動消化來源素材、規劃 2D 動態圖解積木，並執行 build_audio.py 對齊毫秒時間軸。完成瞬間此畫面將自動切換為 16:9 即時預覽工作台！'}
          </p>
          <div style={{ width: '100%', maxWidth: 540, marginTop: 4 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                fontSize: 13,
                marginBottom: 8,
              }}
            >
              <span
                style={{
                  color: isFailed ? '#ff8da1' : 'var(--text-secondary)',
                  fontWeight: 600,
                  textAlign: 'left',
                }}
              >
                {genProgress.stageText}
              </span>
              <span
                style={{
                  color: isFailed ? '#ff8da1' : 'var(--text-muted)',
                  fontVariantNumeric: 'tabular-nums',
                  flexShrink: 0,
                }}
              >
                {genProgress.percent}% · 已耗時 {formatElapsedTime(elapsedSec)}
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: 8,
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.08)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${genProgress.percent}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: isFailed
                    ? 'var(--danger)'
                    : 'linear-gradient(90deg, var(--accent) 0%, var(--accent-bright) 100%)',
                  transition: 'width 0.5s ease',
                }}
              />
            </div>
          </div>
          {detail.job?.summary && (
            <div
              style={{
                padding: '8px 14px',
                borderRadius: 12,
                background: isFailed ? 'var(--danger-soft)' : 'var(--accent-soft)',
                color: isFailed ? '#ff8da1' : 'var(--accent-bright)',
                fontSize: 13,
                maxWidth: '100%',
                wordBreak: 'break-word',
              }}
            >
              {detail.job.summary}
            </div>
          )}
          {detail.briefMarkdown && (
            <details style={{ width: '100%', textAlign: 'left', marginTop: 10 }}>
              <summary style={{ cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 13.5 }}>
                檢視已打包送出的製片需求書（BRIEF.md）
              </summary>
              <pre
                style={{
                  marginTop: 10,
                  padding: 14,
                  borderRadius: 10,
                  background: 'rgba(0,0,0,0.45)',
                  maxHeight: 280,
                  overflow: 'auto',
                  fontSize: 12,
                  whiteSpace: 'pre-wrap',
                  color: 'var(--text-secondary)',
                }}
              >
                {detail.briefMarkdown}
              </pre>
            </details>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="wb-workspace-grid">
      {/* 左欄：分鏡卡片快編 ＋ 真人配音槽 ＋ AI 自然語言修改 */}
      <div
        onCompositionStartCapture={() => {
          isComposingRef.current = true;
          if (visualSaveTimerRef.current !== null) {
            window.clearTimeout(visualSaveTimerRef.current);
            visualSaveTimerRef.current = null;
          }
        }}
        onCompositionEndCapture={() => {
          isComposingRef.current = false;
          if (isVisualDirty && draftScript) {
            const seqSnapshot = visualEditSeqRef.current;
            if (visualSaveTimerRef.current !== null) {
              window.clearTimeout(visualSaveTimerRef.current);
            }
            visualSaveTimerRef.current = window.setTimeout(() => {
              visualSaveTimerRef.current = null;
              if (!isComposingRef.current) {
                flushVisualSave(draftScript, seqSnapshot);
              }
            }, 2500);
          }
        }}
        onBlurCapture={(e) => {
          const target = e.target as HTMLElement | null;
          const isField =
            target &&
            (target.tagName === 'INPUT' ||
              target.tagName === 'TEXTAREA' ||
              target.tagName === 'SELECT');
          if (!isField) return;
          if (isComposingRef.current || !isVisualDirty || !draftScript) return;
          if (visualSaveTimerRef.current !== null) {
            window.clearTimeout(visualSaveTimerRef.current);
            visualSaveTimerRef.current = null;
          }
          const seqSnapshot = visualEditSeqRef.current;
          flushVisualSave(draftScript, seqSnapshot);
        }}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          height: '100%',
          overflow: 'hidden',
        }}
      >
        {/* 頂部劇本標題與儲存列 */}
        <div
          className="wb-card"
          style={{
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="wb-input"
              value={draftScript.title}
              onChange={(e) => {
                visualEditSeqRef.current += 1;
                commitDraftScript(
                  (prev) => ({ ...prev, title: e.target.value }),
                  { mode: 'debounced', mergeKey: 'episode-title' }
                );
                setIsVisualDirty(true);
              }}
              style={{ fontWeight: 700, fontSize: 15, flex: 1, minWidth: 180 }}
            />
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                flexShrink: 0,
              }}
            >
              <button
                type="button"
                className="wb-btn"
                onClick={handleUndo}
                disabled={historyCounts.undo === 0 || savingScript || !!rebuildingBeatId}
                title={
                  historyCounts.undo > 0
                    ? `還原上一步操作（尚有 ${historyCounts.undo} 步，輸入框外可按 Ctrl+Z）`
                    : '目前沒有可還原的步驟'
                }
                style={{ padding: '6px 9px', fontSize: 12.5, whiteSpace: 'nowrap' }}
              >
                <Undo2 size={14} />
                還原
              </button>
              <button
                type="button"
                className="wb-btn"
                onClick={handleRedo}
                disabled={historyCounts.redo === 0 || savingScript || !!rebuildingBeatId}
                title={
                  historyCounts.redo > 0
                    ? `重做已還原的步驟（尚有 ${historyCounts.redo} 步，輸入框外可按 Ctrl+Y）`
                    : '目前沒有可重做的步驟'
                }
                style={{ padding: '6px 9px', fontSize: 12.5, whiteSpace: 'nowrap' }}
              >
                <Redo2 size={14} />
                重做
              </button>
            </div>
            {isAudioDirty && (
              <button
                className="wb-btn wb-btn-primary"
                onClick={() => handleSaveAndRebuild(false)}
                disabled={savingScript || !!rebuildingBeatId}
                title="儲存並同步已修改或新增分鏡的語音與字幕時間軸（未改動的舊幕會沿用快取不重錄）"
                style={{ whiteSpace: 'nowrap' }}
              >
                {savingScript ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                {savingScript ? '同步時間軸中...' : '儲存變更並同步 *'}
              </button>
            )}
            <button
              type="button"
              className="wb-btn"
              onClick={() => setForceRebuildConfirmOpen(true)}
              disabled={savingScript || !!rebuildingBeatId}
              title="依目前聲線與語速強制重錄全部 AI 語音（保留自備真人錄音）"
              style={{ whiteSpace: 'nowrap' }}
            >
              <RotateCcw size={14} />
              全部重算語音
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5 }}>
            {aiConfig?.ttsProvider === 'innolux_tts' ? (
              <select
                className="wb-select"
                style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
                value={
                  INNOLUX_TTS_VOICES.some(([vId]) => vId === draftScript.voice)
                    ? draftScript.voice
                    : aiConfig.innoluxTtsVoice || 'Kore'
                }
                onChange={(e) => {
                  stopVoicePreview();
                  audioEditSeqRef.current += 1;
                  const nextVoice = e.target.value;
                  commitDraftScript(
                    (prev) => ({ ...prev, voice: nextVoice }),
                    { mode: 'immediate' }
                  );
                  setIsAudioDirty(true);
                }}
                title="目前使用 INNOLUX 語音引擎，切換聲線後請點擊「儲存並重算語音」"
              >
                {INNOLUX_TTS_VOICES.map(([vId, vLabel]) => (
                  <option key={vId} value={vId}>
                    INNOLUX 語音：{vLabel}
                  </option>
                ))}
              </select>
            ) : aiConfig?.ttsProvider === 'openai_tts' ? (
              <span
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  fontSize: 12.5,
                }}
                title="請至「工作台全域設定 → 語音合成引擎」修改內網 TTS 聲線"
              >
                內網 TTS：{aiConfig.ttsVoice || aiConfig.ttsModel || '預設聲線'}
              </span>
            ) : aiConfig?.ttsProvider === 'windows_sapi' ? (
              <span
                style={{
                  padding: '5px 10px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                  fontSize: 12.5,
                }}
                title="請至「工作台全域設定 → 語音合成引擎」修改 Windows 離線聲線"
              >
                離線 TTS：{aiConfig.ttsOfflineVoice || '自動挑選繁中語音'}
              </span>
            ) : (
              <select
                className="wb-select"
                style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
                value={
                  draftScript.voice === 'zh-TW-HsiaoYuNeural'
                    ? 'zh-TW-HsiaoYuNeural'
                    : 'zh-TW-HsiaoChenNeural'
                }
                onChange={(e) => {
                  stopVoicePreview();
                  audioEditSeqRef.current += 1;
                  const nextVoice = e.target.value;
                  commitDraftScript(
                    (prev) => ({ ...prev, voice: nextVoice }),
                    { mode: 'immediate' }
                  );
                  setIsAudioDirty(true);
                }}
              >
                <option value="zh-TW-HsiaoChenNeural">語音：曉臻 HsiaoChen</option>
                <option value="zh-TW-HsiaoYuNeural">語音：曉雨 HsiaoYu</option>
              </select>
            )}

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12.5,
                color: 'var(--text-muted)',
              }}
              title="輸入語速增減百分比（-50 ～ +100，例如輸入 5 即為 +5%）"
            >
              語速
              <input
                type="number"
                className="wb-input"
                min={-50}
                max={100}
                step={1}
                value={parseInt((draftScript.rate || '+10%').replace(/[^\d+-]/g, ''), 10) || 0}
                onChange={(e) => {
                  stopVoicePreview();
                  const raw = parseInt(e.target.value, 10);
                  const pct = Number.isNaN(raw) ? 0 : Math.max(-50, Math.min(100, raw));
                  const formatted = `${pct >= 0 ? '+' : ''}${pct}%`;
                  audioEditSeqRef.current += 1;
                  commitDraftScript(
                    (prev) => ({ ...prev, rate: formatted }),
                    { mode: 'debounced', mergeKey: 'episode-rate' }
                  );
                  setIsAudioDirty(true);
                }}
                style={{ width: 68, padding: '5px 8px', fontSize: 12.5 }}
              />
              %
            </label>

            <button
              type="button"
              className={`wb-btn ${previewVoiceState === 'playing' ? 'wb-btn-primary' : ''}`}
              onClick={handlePreviewVoice}
              disabled={previewVoiceState === 'loading' || savingScript}
              title="試聽目前選擇的語音人物與語速（約 20 字示範句，支援快取免重複合成）"
              style={{ padding: '5px 10px', fontSize: 12.5, whiteSpace: 'nowrap' }}
            >
              {previewVoiceState === 'loading' ? (
                <Loader2 size={13} className="spin" />
              ) : previewVoiceState === 'playing' ? (
                <Square size={12} />
              ) : (
                <Volume2 size={13} />
              )}
              {previewVoiceState === 'loading'
                ? '合成中...'
                : previewVoiceState === 'playing'
                  ? '停止試聽'
                  : '試聽'}
            </button>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: 'var(--text-muted)' }}>
              字幕提前
              <input
                type="number"
                className="wb-input"
                min={0}
                max={2}
                step={0.1}
                value={draftScript.subtitleLeadSeconds ?? 0.5}
                onChange={(e) => {
                  audioEditSeqRef.current += 1;
                  const leadVal = Number(e.target.value);
                  commitDraftScript(
                    (prev) => ({ ...prev, subtitleLeadSeconds: leadVal }),
                    { mode: 'immediate' }
                  );
                  setIsAudioDirty(true);
                }}
                style={{ width: 70, padding: '5px 8px', fontSize: 12.5 }}
              />
              秒
            </label>

            {!isAudioDirty && autoSaveStatus !== 'idle' && (
              <span
                style={{
                  fontSize: 11.5,
                  color:
                    autoSaveStatus === 'saving'
                      ? 'var(--accent-bright)'
                      : autoSaveStatus === 'error'
                        ? '#f87171'
                        : 'var(--success)',
                }}
              >
                {autoSaveStatus === 'saving'
                  ? '⏳ 儲存畫面中...'
                  : autoSaveStatus === 'error'
                    ? '⚠️ 儲存失敗（請稍後重試）'
                    : '✓ 畫面已自動儲存'}
              </span>
            )}

            <span style={{ color: 'var(--text-muted)', marginLeft: 'auto' }}>
              共 {draftScript.beats.length} 幕 • 總長 {detail.timeline.totalSeconds} 秒
            </span>
          </div>

          {isAgentRunning && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: 'var(--accent-soft)',
                border: '1px solid var(--border-accent)',
                color: 'var(--accent-bright)',
                fontSize: 12.5,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Loader2 size={14} className="spin" />
              {describeEngine(detail.job?.runner, aiConfig)} 正在背景修改此單集，完成後將自動載入最新劇本與時間軸...
            </div>
          )}

          {toastMsg && (() => {
            const isErr = toastMsg.startsWith('❌') || toastMsg.startsWith('⚠️');
            return (
              <div
                style={{
                  position: 'fixed',
                  right: 24,
                  bottom: 24,
                  zIndex: 2000,
                  maxWidth: 460,
                  padding: '11px 16px',
                  borderRadius: 10,
                  background: isErr ? 'rgba(127, 29, 29, 0.96)' : 'rgba(20, 83, 45, 0.95)',
                  border: `1px solid ${isErr ? 'rgba(248, 113, 113, 0.65)' : 'rgba(74, 222, 128, 0.5)'}`,
                  color: isErr ? '#fecaca' : '#bbf7d0',
                  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <span style={{ flex: 1, lineHeight: 1.45 }}>{toastMsg}</span>
                <button
                  type="button"
                  onClick={() => setToastMsg('')}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: 2,
                    display: 'inline-flex',
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            );
          })()}
        </div>

        {/* 中間捲動分鏡清單 */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            paddingRight: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '2px 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
            <button
              type="button"
              className="wb-pill"
              style={{
                fontSize: 11.5,
                padding: '3px 10px',
                borderStyle: 'dashed',
                color: 'var(--text-secondary)',
              }}
              onClick={() => openInsertModal(0)}
              title="在最前面插入新的一幕"
            >
              <Plus size={12} /> 在此插入新幕
            </button>
            <button
              type="button"
              className="wb-pill"
              style={{
                fontSize: 11.5,
                padding: '3px 10px',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-bright)',
                background: 'var(--accent-soft)',
              }}
              onClick={() => setBatchOpen(true)}
              title="一次拖曳或選取多張教學截圖，自動依序產生多幕教學草稿或步驟輪播"
            >
              <ImageIcon size={12} /> 📸 批次多圖排鏡
            </button>
            <button
              type="button"
              className="wb-pill"
              style={{
                fontSize: 11.5,
                padding: '3px 10px',
                color: 'var(--text-secondary)',
              }}
              onClick={handleInsertTutorialSkeleton}
              title="一鍵插入 6 幕標準功能教學骨架（破題 → ①②③ 導覽 → 游標點擊 → 步驟輪播 → 避坑 → 總結）"
            >
              📋 插入教學骨架
            </button>
            <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
          </div>

          {draftScript.beats.map((beat, idx) => {
            const compiled = compiledBeatMap.get(beat.id);
            const sec = compiled
              ? (compiled.durationInFrames / (detail.timeline?.fps || 30)).toFixed(1)
              : null;
            const customFile = detail.customAudioBeats[beat.id];
            const isRecThis = recordingBeatId === beat.id;
            const isUploadingThis = uploadingAudioBeatId === beat.id;

            const isDragSource = draggedBeatIdx === idx;
            const isDropTarget =
              dragOverBeatIdx === idx && draggedBeatIdx !== null && draggedBeatIdx !== idx;
            const dropBefore = isDropTarget && draggedBeatIdx !== null && draggedBeatIdx > idx;
            const dropAfter = isDropTarget && draggedBeatIdx !== null && draggedBeatIdx < idx;
            const isPlayingBeat = activePlayBeatId === beat.id;

            return (
              <React.Fragment key={beat.id}>
                <div
                  ref={(el) => {
                    if (el) {
                      beatCardRefs.current.set(beat.id, el);
                    } else {
                      beatCardRefs.current.delete(beat.id);
                    }
                  }}
                  className="wb-card"
                  onDragOver={(e) => {
                    if (draggedBeatIdx === null || draggedBeatIdx === idx || savingScript) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverBeatIdx !== idx) setDragOverBeatIdx(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer.getData('text/plain');
                    const parsed = raw ? parseInt(raw, 10) : NaN;
                    const fromIdx = draggedBeatIdx ?? (Number.isInteger(parsed) ? parsed : -1);
                    setDraggedBeatIdx(null);
                    setDragOverBeatIdx(null);
                    if (fromIdx >= 0 && fromIdx !== idx) {
                      moveBeatTo(fromIdx, idx);
                    }
                  }}
                  style={{
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                    opacity: isDragSource ? 0.55 : 1,
                    borderColor: isPlayingBeat ? 'var(--accent-bright)' : undefined,
                    boxShadow: isPlayingBeat
                      ? '0 0 0 1.5px var(--accent-bright), 0 6px 20px rgba(59, 130, 246, 0.14)'
                      : undefined,
                    borderTop: dropBefore ? '2.5px solid var(--accent-bright)' : undefined,
                    borderBottom: dropAfter ? '2.5px solid var(--accent-bright)' : undefined,
                    transition: 'opacity 0.15s, border-color 0.18s, box-shadow 0.18s',
                  }}
                >
                {/* 分鏡標頭：點擊編號跳轉播放器，點擊積木膠囊打開 102 種縮圖選單 */}
                {/* 第一列：拖曳手把、分鏡編號、轉場選擇（左）與秒數、上下移動、刪除按鈕（右） */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {draftScript.beats.length > 1 && (
                      <span
                        draggable={!savingScript}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedBeatIdx(idx);
                          setDragOverBeatIdx(idx);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', String(idx));
                        }}
                        onDragEnd={() => {
                          setDraggedBeatIdx(null);
                          setDragOverBeatIdx(null);
                        }}
                        title="按住拖曳調整此幕順序"
                        aria-label={`拖曳移動第 ${idx + 1} 幕`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '4px 3px',
                          borderRadius: 6,
                          color: 'var(--text-muted)',
                          cursor: savingScript ? 'not-allowed' : 'grab',
                          userSelect: 'none',
                        }}
                      >
                        <GripVertical size={14} />
                      </span>
                    )}
                    <span
                      onClick={() => {
                        if (compiled && playerRef.current) {
                          playerRef.current.seekTo(compiled.startFrame);
                        }
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 7,
                        background: isPlayingBeat ? 'var(--accent)' : 'var(--accent-soft)',
                        color: isPlayingBeat ? '#fff' : 'var(--accent-bright)',
                        fontWeight: 800,
                        fontSize: 12,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        cursor: 'pointer',
                      }}
                      title="點擊跳轉播放器至此幕"
                    >
                      <Play size={10} />
                      #{idx + 1} {beat.id}
                    </span>

                    {isPlayingBeat && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'rgba(16, 185, 129, 0.14)',
                          border: '1px solid rgba(16, 185, 129, 0.45)',
                          color: 'var(--success)',
                          fontWeight: 700,
                          fontSize: 11,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        ● 目前播放畫面
                      </span>
                    )}

                    <select
                      className="wb-select"
                      value={beat.transition ?? ''}
                      onChange={(e) => {
                        const val = e.target.value as TransitionType | '';
                        updateBeatVisualField(
                          idx,
                          { transition: val === '' ? undefined : val },
                          { mode: 'immediate' }
                        );
                      }}
                      title="切換此幕轉場運鏡（未指定時自動輪替）"
                      style={{
                        padding: '3px 8px',
                        fontSize: 12,
                        height: 28,
                        width: 'auto',
                      }}
                    >
                      <option value="">🎞️ 自動輪替轉場</option>
                      <option value="fade">淡入淡出 (fade)</option>
                      <option value="zoom-in">推進縮放 (zoom-in)</option>
                      <option value="slide-left">橫移切入 (slide-left)</option>
                      <option value="slide-up">上滑浮現 (slide-up)</option>
                      <option value="blur-dissolve">柔焦溶鏡 (blur-dissolve)</option>
                      <option value="wipe-right">水平擦除 (wipe-right)</option>
                      <option value="iris-reveal">圓形光圈 (iris-reveal)</option>
                      <option value="clock-wipe">時鐘掃描 (clock-wipe)</option>
                      <option value="flip-3d">3D 翻轉 (flip-3d)</option>
                      <option value="none">無微動態 (none)</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {sec && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: 'rgba(255,255,255,0.05)',
                          fontSize: 11.5,
                          color: 'var(--text-secondary)',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {sec}s
                      </span>
                    )}
                    {draftScript.beats.length > 1 && (
                      <>
                        <button
                          type="button"
                          className="wb-btn"
                          style={{ padding: '3px 7px', height: 26 }}
                          disabled={idx === 0 || savingScript}
                          onClick={() => moveBeatTo(idx, idx - 1)}
                          title="上移一幕"
                          aria-label={`上移第 ${idx + 1} 幕`}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          className="wb-btn"
                          style={{ padding: '3px 7px', height: 26 }}
                          disabled={idx === draftScript.beats.length - 1 || savingScript}
                          onClick={() => moveBeatTo(idx, idx + 1)}
                          title="下移一幕"
                          aria-label={`下移第 ${idx + 1} 幕`}
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          className="wb-btn"
                          style={{
                            padding: '3px 9px',
                            fontSize: 11.5,
                            height: 26,
                            color: 'var(--danger)',
                            borderColor: 'rgba(239, 68, 68, 0.35)',
                          }}
                          disabled={savingScript}
                          onClick={() => handleDeleteBeat(idx)}
                          title="刪除此幕並自動重算章節與時間軸"
                        >
                          <Trash2 size={12} /> 刪除
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* 第二列：視覺積木、AI 重寫與縮放／字體微調列 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    padding: '6px 10px',
                    borderRadius: 9,
                    background: 'rgba(255, 255, 255, 0.028)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (compiled && playerRef.current) {
                          playerRef.current.seekTo(compiled.startFrame + 35);
                        }
                        setPickerBeatIndex(idx);
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 7,
                        background: 'rgba(255, 152, 0, 0.12)',
                        border: '1px solid var(--border-accent)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        cursor: 'pointer',
                      }}
                      title={`點擊更換此幕的 2D 動態 UI 積木（共 ${Object.keys(CATALOG_BY_TYPE).length} 種）`}
                    >
                      <Palette size={12} style={{ color: 'var(--accent-bright)' }} />
                      <span>{CATALOG_BY_TYPE[beat.visual.type]?.label || beat.visual.type}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-muted)' }}>
                        ({beat.visual.type})
                      </span>
                      <ChevronDown size={12} style={{ color: 'var(--accent-bright)' }} />
                    </button>

                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '4px 9px', fontSize: 11.5, height: 27 }}
                      onClick={() => handleAiRewriteBeatVisual(idx)}
                      disabled={regeneratingBeatId === beat.id}
                      title="請 AI 依此幕口播台詞重新設計填寫當前積木欄位"
                    >
                      {regeneratingBeatId === beat.id ? (
                        <Loader2 size={11} className="spin" />
                      ) : (
                        <Wand2 size={11} style={{ color: 'var(--accent-bright)' }} />
                      )}
                      {regeneratingBeatId === beat.id ? '重寫中...' : 'AI 重寫畫面'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                      }}
                      title="調整此幕積木與文字的整體縮放比例（75% ～ 140%）"
                    >
                      <span>🔍 畫面</span>
                      <input
                        type="number"
                        className="wb-input"
                        list="wb-scale-presets"
                        min={75}
                        max={140}
                        step={5}
                        value={Math.round((beat.visualScale ?? 1) * 100)}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          const pct = Number.isNaN(raw) ? 100 : Math.max(75, Math.min(140, raw));
                          updateBeatVisualField(
                            idx,
                            { visualScale: pct === 100 ? undefined : Number((pct / 100).toFixed(2)) },
                            { mode: 'debounced', mergeKey: `scale-${idx}` }
                          );
                        }}
                        style={{ width: 78, padding: '2px 8px', fontSize: 12, height: 26, textAlign: 'center' }}
                      />
                      <span>%</span>
                      <datalist id="wb-scale-presets">
                        <option value="85" />
                        <option value="100" />
                        <option value="110" />
                        <option value="120" />
                        <option value="130" />
                      </datalist>
                    </label>

                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                      }}
                      title="僅調整此幕積木內的文字字體大小（75% ～ 160%，預設 115%，不縮放卡片外框與圖示）"
                    >
                      <span>🔤 字體</span>
                      <input
                        type="number"
                        className="wb-input"
                        list="wb-font-scale-presets"
                        min={75}
                        max={160}
                        step={5}
                        value={Math.round((beat.fontScale ?? 1.15) * 100)}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          const pct = Number.isNaN(raw) ? 115 : Math.max(75, Math.min(160, raw));
                          updateBeatVisualField(
                            idx,
                            { fontScale: pct === 115 ? undefined : Number((pct / 100).toFixed(2)) },
                            { mode: 'debounced', mergeKey: `fontScale-${idx}` }
                          );
                        }}
                        style={{ width: 78, padding: '2px 8px', fontSize: 12, height: 26, textAlign: 'center' }}
                      />
                      <span>%</span>
                      <datalist id="wb-font-scale-presets">
                        <option value="95" />
                        <option value="100" />
                        <option value="115" />
                        <option value="125" />
                        <option value="140" />
                        <option value="155" />
                      </datalist>
                    </label>

                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                      }}
                      title="語音說完後的額外停頓留白秒數（0 ～ 10 秒，預設 0.55 秒；分層 SVG 預設 1.2 秒，調整後自動儲存不需重算語音）"
                    >
                      <span>⏱️ 停留</span>
                      <input
                        type="number"
                        className="wb-input"
                        min={0}
                        max={10}
                        step={0.1}
                        placeholder="0.55"
                        value={typeof beat.holdSec === 'number' ? beat.holdSec : ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          if (!raw) {
                            updateBeatVisualField(
                              idx,
                              { holdSec: undefined },
                              { mode: 'debounced', mergeKey: `holdSec-${idx}` }
                            );
                            return;
                          }
                          const val = parseFloat(raw);
                          if (Number.isNaN(val)) return;
                          const clamped = Math.max(0, Math.min(10, Math.round(val * 100) / 100));
                          updateBeatVisualField(
                            idx,
                            { holdSec: clamped },
                            { mode: 'debounced', mergeKey: `holdSec-${idx}` }
                          );
                        }}
                        style={{ width: 68, padding: '2px 8px', fontSize: 12, height: 26, textAlign: 'center' }}
                      />
                      <span>秒</span>
                    </label>
                  </div>
                </div>

                {/* 第三列：章節開頭勾選與章節標題 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 10px',
                      borderRadius: 7,
                      background: beat.chapter ? 'rgba(56, 189, 248, 0.14)' : 'rgba(255,255,255,0.03)',
                      border: `1px solid ${beat.chapter ? 'rgba(56, 189, 248, 0.45)' : 'var(--border-subtle)'}`,
                      color: beat.chapter ? '#7dd3fc' : 'var(--text-muted)',
                      fontSize: 12,
                      fontWeight: beat.chapter ? 700 : 500,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                    title="勾選將此幕設為章節開頭，會自動重算全部章節編號並更新進度條分段"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(beat.chapter)}
                      onChange={(e) => handleToggleChapter(idx, e.target.checked)}
                      style={{ accentColor: '#38bdf8', cursor: 'pointer' }}
                    />
                    <span>{beat.chapter ? `章節 ${beat.chapter.badgeText}` : '設為章節開頭'}</span>
                  </label>

                  {beat.chapter && (
                    <input
                      type="text"
                      className="wb-input"
                      value={beat.chapter.title}
                      placeholder="輸入章節標題（將同步顯示於畫面左上角與進度條）"
                      onChange={(e) => handleUpdateChapterTitle(idx, e.target.value)}
                      style={{
                        flex: 1,
                        minWidth: 180,
                        padding: '4px 10px',
                        fontSize: 12,
                        height: 28,
                        borderColor: 'rgba(56, 189, 248, 0.35)',
                      }}
                    />
                  )}
                </div>

                {/* 口播旁白與字幕斷句合一編輯框（按 Enter 換行即為字幕換頁，不影響語音念法） */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                      🎙️ 口播旁白台詞（按 Enter 換行即決定字幕斷句，改字可按右側「重配 AI 語音」）
                    </span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="wb-btn"
                        disabled={regeneratingNarrationBeatId === beat.id || savingScript || !!rebuildingBeatId}
                        onClick={() => {
                          setRegenNarrationTarget({ beatIdx: idx, beatId: beat.id });
                          setRegenNarrationInstruction('');
                        }}
                        title="由 AI 讀取本幕視覺積木（含圖片原圖）與前後幕脈絡，重新撰寫口播旁白、字幕斷句與高亮詞"
                        style={{
                          padding: '3px 9px',
                          fontSize: 11.5,
                          height: 25,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {regeneratingNarrationBeatId === beat.id ? (
                          <Loader2 size={12} className="spin" />
                        ) : (
                          <Wand2 size={12} />
                        )}
                        {regeneratingNarrationBeatId === beat.id ? '生成旁白中...' : '依畫面重寫旁白'}
                      </button>
                      {!customFile && (() => {
                        const savedBeat = detail.script?.beats.find((sb) => sb.id === beat.id);
                        const beatAudioPending =
                          !savedBeat || textKey(savedBeat.narration) !== textKey(beat.narration);
                        return (
                          <button
                            type="button"
                            className={`wb-btn ${beatAudioPending ? 'wb-btn-primary' : ''}`}
                            onClick={() => handleSaveAndRebuild(false, beat.id)}
                            disabled={savingScript || !!recordingBeatId || !!rebuildingBeatId}
                            title="依目前設定的聲線與這幕台詞，單獨重新合成這一幕的 AI 語音並更新時間軸"
                            style={{
                              padding: '3px 9px',
                              fontSize: 11.5,
                              height: 25,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {rebuildingBeatId === beat.id ? (
                              <Loader2 size={12} className="spin" />
                            ) : (
                              <RotateCcw size={12} />
                            )}
                            {rebuildingBeatId === beat.id
                              ? '重配中...'
                              : beatAudioPending
                                ? '重配 AI 語音 *'
                                : '重配 AI 語音'}
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                  <textarea
                    className="wb-textarea"
                    rows={2}
                    value={
                      beat.narration.includes('\n')
                        ? beat.narration
                        : beat.subtitleLines &&
                            beat.subtitleLines.length > 0 &&
                            textKey(beat.subtitleLines.join('')) === textKey(beat.narration)
                          ? beat.subtitleLines.join('\n')
                          : beat.narration
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
                      const nextSubs = raw
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      if (textKey(raw) === textKey(beat.narration)) {
                        updateBeatVisualField(
                          idx,
                          { narration: raw, subtitleLines: nextSubs },
                          { mode: 'debounced', mergeKey: `narration-${idx}` }
                        );
                      } else {
                        updateBeatAudioField(
                          idx,
                          { narration: raw, subtitleLines: nextSubs },
                          { mode: 'debounced', mergeKey: `narration-${idx}` }
                        );
                      }
                    }}
                    style={{ fontSize: 13.5, lineHeight: 1.55, padding: '8px 10px' }}
                  />
                </div>

                {/* 畫面提示（從分鏡大綱保留，供修改頁檢視與 AI 重繪畫面優先參考；修改不會影響語音） */}
                <div style={{ marginTop: 8, marginBottom: 10 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                      marginBottom: 4,
                    }}
                  >
                    <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      🎨 畫面提示（AI 重繪畫面時優先參考，修改不會影響語音）
                    </label>
                    <button
                      type="button"
                      className="wb-btn"
                      disabled={
                        regeneratingBriefBeatId === beat.id ||
                        savingScript ||
                        !(beat.narration || '').trim()
                      }
                      onClick={() => handleAiRewriteBeatVisualBrief(idx)}
                      title="根據目前旁白與視覺積木類型，自動產生一句畫面提示"
                      style={{
                        padding: '3px 9px',
                        fontSize: 11.5,
                        height: 25,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {regeneratingBriefBeatId === beat.id ? (
                        <Loader2 size={12} className="spin" />
                      ) : (
                        <Sparkles size={12} />
                      )}
                      {regeneratingBriefBeatId === beat.id ? '產生中...' : '依旁白產生'}
                    </button>
                  </div>
                  <textarea
                    className="wb-textarea"
                    rows={2}
                    value={beat.visualBrief ?? ''}
                    placeholder="選填：描述這幕要呈現的畫面重點、數據或圖解關係（空白時 AI 僅依口播重繪）..."
                    onChange={(e) => {
                      const val = e.target.value;
                      updateBeatVisualField(
                        idx,
                        { visualBrief: val },
                        { mode: 'debounced', mergeKey: `visualBrief-${idx}` }
                      );
                    }}
                    style={{ fontSize: 12.5, lineHeight: 1.45, padding: '6px 10px' }}
                  />
                </div>

                {/* 編輯畫面文字與結構（表單為主 ＋ JSON 進階，第 1 幕預設展開避免找不到） */}
                <details open={idx === 0}>
                  <summary
                    onClick={() => {
                      if (compiled && playerRef.current) {
                        playerRef.current.seekTo(compiled.startFrame + 35);
                      }
                    }}
                    style={{
                      fontSize: 12.5,
                      color: 'var(--accent-bright)',
                      cursor: 'pointer',
                      fontWeight: 700,
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: 'rgba(255, 152, 0, 0.08)',
                      border: '1px solid rgba(255, 167, 38, 0.22)',
                    }}
                  >
                    🎨 編輯投影片畫面文字與圖表資料（{CATALOG_BY_TYPE[beat.visual.type]?.label || beat.visual.type}）
                  </summary>
                  <VisualBlockEditor
                    visual={beat.visual}
                    episodeId={detail.episodeId}
                    beatDurationSec={
                      compiled ? compiled.durationInFrames / (detail.timeline?.fps || 30) : undefined
                    }
                    beatAudioDurationSec={
                      compiled ? compiled.audioDurationFrames / (detail.timeline?.fps || 30) : undefined
                    }
                    beatSubtitles={
                      compiled
                        ? (compiled.subtitles || []).map((s) => ({
                            startFrame: Math.max(0, s.startFrame - compiled.startFrame),
                            endFrame: Math.max(0, s.endFrame - compiled.startFrame),
                            text: s.text,
                          }))
                        : undefined
                    }
                    onChange={(nextOrUpdater) =>
                      updateBeatVisual(idx, (prevBeat) => ({
                        ...prevBeat,
                        visual:
                          typeof nextOrUpdater === 'function'
                            ? nextOrUpdater(prevBeat.visual)
                            : nextOrUpdater,
                      }))
                    }
                  />
                </details>

                {/* 字幕高亮關鍵字（標籤膠囊編輯器） */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <span
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      whiteSpace: 'nowrap',
                      paddingTop: 8,
                    }}
                  >
                    ✨ 字幕高亮詞
                  </span>
                  <HighlightChipsInput
                    highlights={beat.highlights || []}
                    onChange={(nextHighlights) =>
                      updateBeatVisualField(
                        idx,
                        { highlights: nextHighlights },
                        { mode: 'debounced', mergeKey: `highlights-${idx}` }
                      )
                    }
                  />
                </div>

                {/* 真人配音錄製／替換工具列 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingTop: 4,
                    borderTop: '1px solid rgba(255,255,255,0.05)',
                    fontSize: 12,
                  }}
                >
                  <span style={{ color: customFile ? 'var(--success)' : 'var(--text-muted)' }}>
                    {customFile
                      ? `🎙️ 自備真人配音 (${customFile})`
                      : aiConfig?.ttsProvider === 'innolux_tts'
                        ? `🤖 INNOLUX · ${
                            INNOLUX_TTS_VOICES.some(([vId]) => vId === draftScript.voice)
                              ? draftScript.voice
                              : aiConfig.innoluxTtsVoice || 'Kore'
                          } 配音`
                        : aiConfig?.ttsProvider === 'openai_tts'
                          ? `🤖 內網 TTS · ${aiConfig.ttsVoice || aiConfig.ttsModel || '預設'} 配音`
                          : aiConfig?.ttsProvider === 'windows_sapi'
                            ? `🤖 離線 SAPI5 · ${aiConfig.ttsOfflineVoice || '繁中語音'} 配音`
                            : `🤖 Edge TTS · ${draftScript.voice === 'zh-TW-HsiaoYuNeural' ? '曉雨' : '曉臻'} 配音`}
                  </span>

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    {isUploadingThis ? (
                      <span style={{ color: 'var(--accent-bright)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Loader2 size={13} className="spin" /> 處理音檔中...
                      </span>
                    ) : isRecThis ? (
                      <button
                        className="wb-btn"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                          background: 'var(--danger-soft)',
                          borderColor: 'var(--danger)',
                          color: '#ff8da1',
                        }}
                        onClick={() => handleStopRecord(beat.id)}
                      >
                        <Square size={12} />
                        停止錄音 ({recordSec}s)
                      </button>
                    ) : (
                      <>
                        <button
                          className="wb-btn"
                          style={{ padding: '4px 9px', fontSize: 12 }}
                          onClick={() => handleStartRecord(beat.id)}
                          disabled={!!recordingBeatId || savingScript || !!rebuildingBeatId}
                          title="直接用麥克風錄製此段旁白"
                        >
                          <Mic size={12} />
                          錄音
                        </button>
                        <label
                          className="wb-btn"
                          style={{ padding: '4px 9px', fontSize: 12, cursor: 'pointer' }}
                          title="上傳 .mp3 或 .wav 取代此段配音"
                        >
                          <Upload size={12} />
                          上傳音檔
                          <input
                            type="file"
                            accept=".mp3,.wav"
                            style={{ display: 'none' }}
                            onChange={(e) =>
                              handleUploadBeatAudioFile(beat.id, e.target.files?.[0] || null)
                            }
                          />
                        </label>
                        {customFile && (
                          <button
                            className="wb-btn"
                            style={{ padding: '4px 9px', fontSize: 12 }}
                            onClick={() => handleRestoreTts(beat.id)}
                            title="移除真人錄音，還原為 Edge TTS"
                          >
                            <RotateCcw size={12} />
                            還原 TTS
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '2px 0' }}>
                <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
                <button
                  type="button"
                  className="wb-pill"
                  style={{
                    fontSize: 11.5,
                    padding: '3px 10px',
                    borderStyle: 'dashed',
                    color: 'var(--text-secondary)',
                  }}
                  onClick={() => openInsertModal(idx + 1)}
                  title={`在第 ${idx + 1} 幕後方插入新的一幕`}
                >
                  <Plus size={12} /> 在此插入新幕
                </button>
                <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
              </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* 底部固定：AI 自然語言修改單集框（支援附加參考檔案／貼上截圖） */}
        <div
          className="wb-card"
          style={{
            padding: '11px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            borderColor: 'rgba(255, 167, 38, 0.35)',
          }}
        >
          {reviseFiles.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {reviseFiles.map((f, idx) => (
                <span
                  key={`${f.name}-${f.size}-${idx}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: 'rgba(255, 152, 0, 0.14)',
                    border: '1px solid rgba(255, 180, 90, 0.35)',
                    color: 'var(--accent-bright)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    maxWidth: 220,
                  }}
                  title={f.name}
                >
                  <Paperclip size={11} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReviseFiles((prev) => prev.filter((_, i) => i !== idx))}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: 'inherit',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                    title="移除此檔案"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Sparkles size={16} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
            <input
              ref={reviseFileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.pptx,.html,.htm,.md,.txt,.json,.csv,.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg"
              style={{ display: 'none' }}
              onChange={(e) => {
                const picked = Array.from(e.target.files || []);
                if (picked.length > 0) {
                  setReviseFiles((prev) => [...prev, ...picked]);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="wb-btn"
              style={{
                padding: '8px 10px',
                flexShrink: 0,
                borderColor: reviseFiles.length > 0 ? 'var(--border-accent)' : undefined,
                color: reviseFiles.length > 0 ? 'var(--accent-bright)' : undefined,
              }}
              onClick={() => reviseFileInputRef.current?.click()}
              disabled={submittingRevise}
              title="附加參考檔案（支援 HTML / PPTX / DOCX / PDF / 圖片 / 文字，亦可在輸入框 Ctrl+V 貼上截圖）"
            >
              <Paperclip size={15} />
              {reviseFiles.length > 0 && (
                <span style={{ fontSize: 11.5, fontWeight: 700 }}>{reviseFiles.length}</span>
              )}
            </button>
            <input
              className="wb-input"
              placeholder="對本集下修改指令，或點左側 📎 上傳檔案／Ctrl+V 貼圖來新增畫面..."
              value={reviseInput}
              onChange={(e) => setReviseInput(e.target.value)}
              onPaste={(e) => {
                const pastedImgs = extractClipboardImages(e.clipboardData, 'clipboard');
                if (pastedImgs.length > 0) {
                  e.preventDefault();
                  e.stopPropagation();
                  setReviseFiles((prev) => [...prev, ...pastedImgs]);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleReviseSubmit();
              }}
              style={{ padding: '8px 11px', fontSize: 13.5 }}
            />
            <select
              className="wb-select"
              style={{ width: 88, padding: '8px 8px', fontSize: 12.5 }}
              value={reviseModel}
              onChange={(e) => setReviseModel(e.target.value as 'flash' | 'pro')}
            >
              <option value="flash">Flash</option>
              <option value="pro">Pro</option>
            </select>
            <button
              className="wb-btn wb-btn-primary"
              style={{ whiteSpace: 'nowrap', padding: '8px 14px' }}
              onClick={handleReviseSubmit}
              disabled={submittingRevise || (!reviseInput.trim() && reviseFiles.length === 0)}
            >
              {submittingRevise ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
              AI 修改
            </button>
          </div>
        </div>
      </div>

      {/* 右欄：16:9 即時動態預覽播放器 ＋ 外觀切換 ＋ 一鍵渲染匯出面板 */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          height: '100%',
          overflowY: 'auto',
          paddingRight: 2,
        }}
      >
        <div className="wb-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {(() => {
            const beats = draftScript.beats;
            const resolvedIdx = Math.max(
              0,
              beats.findIndex((b) => b.id === activePlayBeatId)
            );
            const currentBeat = beats[resolvedIdx];
            const currentVisualLabel = currentBeat
              ? CATALOG_BY_TYPE[currentBeat.visual.type]?.label || currentBeat.visual.type
              : '';
            const prevBeat = resolvedIdx > 0 ? beats[resolvedIdx - 1] : undefined;
            const nextBeat = resolvedIdx < beats.length - 1 ? beats[resolvedIdx + 1] : undefined;
            return (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '6px 10px',
                  borderRadius: 9,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', minWidth: 0 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '3px 9px',
                      borderRadius: 7,
                      background: 'var(--accent)',
                      color: '#fff',
                      fontWeight: 800,
                      fontSize: 12,
                      flexShrink: 0,
                    }}
                  >
                    <Play size={10} />
                    目前：#{resolvedIdx + 1} {currentBeat?.id ?? '-'}
                    <span style={{ opacity: 0.8, fontWeight: 600 }}>
                      / {beats.length}
                    </span>
                  </span>
                  {currentBeat?.chapter && (
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-bright)',
                        fontSize: 11.5,
                        fontWeight: 700,
                        maxWidth: 180,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={`第 ${currentBeat.chapter.badgeText} 章：${currentBeat.chapter.title}`}
                    >
                      第 {currentBeat.chapter.badgeText} 章・{currentBeat.chapter.title}
                    </span>
                  )}
                  {currentBeat && (
                    <span
                      style={{
                        fontSize: 11.5,
                        color: 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        maxWidth: 220,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={`${currentVisualLabel} (${currentBeat.visual.type})`}
                    >
                      <Palette size={11} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentVisualLabel}</span>
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="wb-pill"
                    disabled={!prevBeat}
                    onClick={() => jumpPlayerToBeat(prevBeat?.id)}
                    title={prevBeat ? `跳至上一幕（#${resolvedIdx} ${prevBeat.id}）` : '已是第一幕'}
                    style={{
                      padding: '3px 7px',
                      fontSize: 11.5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 2,
                      opacity: prevBeat ? 1 : 0.45,
                      cursor: prevBeat ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <ChevronLeft size={13} />
                    上一幕
                  </button>
                  <button
                    type="button"
                    className="wb-pill"
                    disabled={!nextBeat}
                    onClick={() => jumpPlayerToBeat(nextBeat?.id)}
                    title={nextBeat ? `跳至下一幕（#${resolvedIdx + 2} ${nextBeat.id}）` : '已是最後一幕'}
                    style={{
                      padding: '3px 7px',
                      fontSize: 11.5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 2,
                      opacity: nextBeat ? 1 : 0.45,
                      cursor: nextBeat ? 'pointer' : 'not-allowed',
                    }}
                  >
                    下一幕
                    <ChevronRight size={13} />
                  </button>
                  <button
                    type="button"
                    className="wb-pill"
                    disabled={!currentBeat}
                    onClick={() => scrollBeatCardIntoView(currentBeat?.id ?? null)}
                    title="將左側分鏡編輯區捲動至目前播放的這一幕，方便立即修改"
                    style={{
                      padding: '3px 9px',
                      fontSize: 11.5,
                      fontWeight: 700,
                      color: 'var(--accent-bright)',
                      borderColor: 'var(--accent-bright)',
                      background: 'var(--accent-soft)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Crosshair size={12} />
                    定位此幕
                  </button>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 11.5,
                      color: followPlayhead ? 'var(--accent-bright)' : 'var(--text-secondary)',
                      fontWeight: followPlayhead ? 700 : 500,
                      cursor: 'pointer',
                      userSelect: 'none',
                      padding: '3px 7px',
                      borderRadius: 999,
                      border: `1px solid ${followPlayhead ? 'var(--accent-bright)' : 'var(--border-subtle)'}`,
                      background: followPlayhead ? 'var(--accent-soft)' : 'transparent',
                    }}
                    title="開啟後播放器跨幕時會自動捲動左側對應分鏡卡（預設開啟，打字時可暫時取消勾選）"
                  >
                    <input
                      type="checkbox"
                      checked={followPlayhead}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFollowPlayhead(checked);
                        if (checked && currentBeat?.id) {
                          scrollBeatCardIntoView(currentBeat.id);
                        }
                      }}
                      style={{ margin: 0, cursor: 'pointer' }}
                    />
                    跟隨捲動
                  </label>
                </div>
              </div>
            );
          })()}
          <div
            style={{
              width: '100%',
              aspectRatio: '16 / 9',
              borderRadius: 11,
              overflow: 'hidden',
              border: '1px solid rgba(255,255,255,0.1)',
              background: '#000',
            }}
          >
            <Player
              key={`${detail.episodeId}-${detail.audioVersion}-${detail.timeline.totalFrames}-${playerRetryKey}`}
              ref={playerRef}
              component={EpisodePlayer}
              inputProps={{
                timeline: liveTimeline || detail.timeline,
                themeName,
                channelName,
                showSubtitles,
                showBranding,
                showProgressBar,
                enableVoiceover,
                enableSfx,
                bgmTrack,
                bgmVolume,
              }}
              initialFrame={(() => {
                const tl = liveTimeline || detail.timeline;
                const targetId = pendingRestoreBeatIdRef.current || activePlayBeatId;
                const targetBeat = targetId
                  ? tl.beats.find((b) => b.id === targetId)
                  : tl.beats[0];
                const base = targetBeat ?? tl.beats[0];
                return Math.min(
                  Math.max(0, tl.totalFrames - 1),
                  (base?.startFrame ?? 0) +
                    Math.min(32, Math.max(0, Math.floor((base?.durationInFrames ?? 32) * 0.25)))
                );
              })()}
              durationInFrames={Math.max(1, (liveTimeline || detail.timeline).totalFrames)}
              fps={detail.timeline.fps || 30}
              compositionWidth={1920}
              compositionHeight={1080}
              style={{ width: '100%', height: '100%' }}
              controls
              numberOfSharedAudioTags={16}
              acknowledgeRemotionLicense
              errorFallback={({ error }: { error: Error }) => {
                console.error('[Remotion Player Error]', error);
                return (
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: '#0b0f19',
                      color: '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 28,
                      gap: 12,
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: 18, fontWeight: 800, color: '#fbbf24' }}>
                      ⚠️ 播放器渲染發生錯誤
                    </div>
                    <div
                      style={{
                        maxWidth: '90%',
                        maxHeight: 160,
                        overflow: 'auto',
                        background: 'rgba(15, 23, 42, 0.9)',
                        border: '1px solid rgba(248, 113, 113, 0.35)',
                        borderRadius: 8,
                        padding: '10px 14px',
                        fontFamily: 'monospace',
                        fontSize: 12,
                        color: '#fca5a5',
                        textAlign: 'left',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {error?.message || String(error)}
                      {error?.stack ? `\n\n${error.stack}` : ''}
                    </div>
                    <button
                      type="button"
                      className="wb-btn wb-btn-primary"
                      onClick={() => setPlayerRetryKey((k) => k + 1)}
                    >
                      <RotateCcw size={14} /> 重新載入播放器
                    </button>
                  </div>
                );
              }}
            />
          </div>

          {/* 播放器下方預覽設定：主題、畫面元素、頻道浮水印分區顯示 */}
          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
            <PreviewSettingsPanel
              themeName={themeName}
              onThemeChange={setThemeName}
              showSubtitles={showSubtitles}
              onShowSubtitlesChange={setShowSubtitles}
              showBranding={showBranding}
              onShowBrandingChange={setShowBranding}
              showProgressBar={showProgressBar}
              onShowProgressBarChange={setShowProgressBar}
              enableSfx={enableSfx}
              onEnableSfxChange={setEnableSfx}
              bgmTrack={bgmTrack}
              onBgmTrackChange={setBgmTrack}
              bgmVolume={bgmVolume}
              onBgmVolumeChange={setBgmVolume}
              channelName={channelName}
              onChannelNameChange={setChannelName}
            />
          </div>
        </div>

        {/* 渲染與成品輸出面板 */}
        <div className="wb-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: 14.5 }}>🎬 MP4 渲染與字幕匯出</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                className="wb-btn"
                style={{ padding: '6px 11px', fontSize: 12.5 }}
                onClick={handleExportStill}
                disabled={exportingStill || !detail.timeline}
                title="依當前播放器停格影格輸出 1920×1080 無損 PNG（適合簡報與封面縮圖）"
              >
                {exportingStill ? <Loader2 size={14} className="spin" /> : <Camera size={14} />}
                {exportingStill ? '匯出中...' : '匯出當前畫面 PNG'}
              </button>
              <button
                className="wb-btn"
                style={{ padding: '6px 11px', fontSize: 12.5 }}
                onClick={openPptxModal}
                disabled={exportingPptx || !detail.timeline}
                title="將整集影片匯出為 16:9 PowerPoint 簡報（高畫質截圖版，或一鍵投餵 AI Agent 套用群創公版）"
              >
                {exportingPptx ? <Loader2 size={14} className="spin" /> : <Presentation size={14} />}
                {exportingPptx ? `產出 PPTX (${pptxProgress}%)...` : '匯出 PPTX'}
              </button>
              <button
                className="wb-btn"
                style={{ padding: '6px 11px', fontSize: 12.5 }}
                onClick={() => handleOpenFolder('out')}
                title="在檔案總管開啟設定的產出儲存資料夾"
              >
                <FolderOpen size={14} />
                開啟輸出資料夾
              </button>
            </div>
          </div>

          {/* 渲染併發模式（加速多核出片） */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>渲染併發加速（--concurrency）</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {(
                [
                  ['auto', '⚡ 自動平衡'],
                  ['fast', '🚀 極速多核'],
                  ['eco', '🌿 省資源'],
                ] as const
              ).map(([modeKey, label]) => {
                const active = concurrencyMode === modeKey;
                return (
                  <button
                    key={modeKey}
                    type="button"
                    className="wb-pill"
                    style={{
                      background: active ? 'var(--accent-soft)' : undefined,
                      borderColor: active ? 'var(--accent-bright)' : undefined,
                      color: active ? 'var(--accent-bright)' : undefined,
                    }}
                    onClick={() => setConcurrencyMode(modeKey)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 畫質與檔案大小壓縮 2x2 整齊格線 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>輸出畫質預設（檔名自動標註畫質與時間）</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(
                [
                  ['high', '💎 高畫質', '1080p · YouTube 標準'],
                  ['balanced', '⚖️ 均衡瘦身', '1080p · 省約 50%'],
                  ['compact', '🪶 極小檔', '720p · 群組傳檔'],
                  ['h265', '🚀 H.265 高效', '1080p · 省約 40%'],
                ] as const
              ).map(([presetKey, title, desc]) => {
                const selected = qualityPreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => setQualityPreset(presetKey)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 11px',
                      borderRadius: 10,
                      border: selected
                        ? '1px solid rgba(255, 160, 51, 0.7)'
                        : '1px solid var(--border-subtle)',
                      background: selected
                        ? 'rgba(255, 152, 0, 0.14)'
                        : 'rgba(255, 255, 255, 0.025)',
                      color: selected ? 'var(--accent-bright)' : 'var(--text-main)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap' }}>{title}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button
              className="wb-btn wb-btn-primary"
              onClick={() => handleTriggerRender('full')}
              disabled={!!startingRender || runningRenders.some((r) => r.variant === 'full')}
            >
              <Film size={16} />
              渲染標準完整版 MP4
            </button>
            <button
              className="wb-btn"
              onClick={() => handleTriggerRender('clean')}
              disabled={!!startingRender || runningRenders.some((r) => r.variant === 'clean')}
            >
              <Film size={16} />
              渲染乾淨無字幕版（剪映／PR）
            </button>
          </div>

          {/* 進行中或近期渲染進度條（完成後 5 秒自動收合，亦可手動關閉） */}
          {(() => {
            const visibleRenders = detail.renders
              .filter((r) => !dismissedRenderIds.includes(r.renderId))
              .slice(-2);
            if (visibleRenders.length === 0) return null;
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {visibleRenders.map((r) => {
                  const fileName = r.outRel.split(/[\\/]/).pop() || r.outRel;
                  const presetLabel =
                    r.qualityPreset === 'balanced'
                      ? '均衡瘦身'
                      : r.qualityPreset === 'compact'
                        ? '720p 極小檔'
                        : r.qualityPreset === 'h265'
                          ? 'H.265 高效'
                          : '1080p 高畫質';
                  return (
                    <div
                      key={r.renderId}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 10,
                        background: 'rgba(0,0,0,0.32)',
                        border:
                          r.status === 'done'
                            ? '1px solid rgba(74, 222, 128, 0.35)'
                            : r.status === 'failed'
                              ? '1px solid rgba(248, 113, 113, 0.4)'
                              : '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                        <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.variant === 'clean' ? '無字幕版' : '完整版'} · {presetLabel}
                          <span style={{ fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>
                            ({fileName})
                          </span>
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          <span
                            style={{
                              color:
                                r.status === 'done'
                                  ? 'var(--success)'
                                  : r.status === 'failed'
                                    ? 'var(--danger)'
                                    : 'var(--accent-bright)',
                              fontWeight: 600,
                            }}
                          >
                            {r.status === 'done'
                              ? '✅ 已完成（稍後自動收合）'
                              : r.status === 'failed'
                                ? '❌ 渲染失敗'
                                : `${r.progress}%`}
                          </span>
                          {r.status !== 'running' && (
                            <button
                              type="button"
                              onClick={() =>
                                setDismissedRenderIds((prev) =>
                                  prev.includes(r.renderId) ? prev : [...prev, r.renderId]
                                )
                              }
                              title="關閉此訊息"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                color: 'var(--text-muted)',
                                cursor: 'pointer',
                                padding: 2,
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                      <div
                        style={{
                          height: 5,
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.08)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${r.progress}%`,
                            height: '100%',
                            background:
                              r.status === 'failed'
                                ? 'var(--danger)'
                                : r.status === 'done'
                                  ? 'var(--success)'
                                  : 'linear-gradient(90deg, #ff9800, #ffb74d)',
                            transition: 'width 0.3s ease',
                          }}
                        />
                      </div>
                      {(r.status === 'failed' || r.status === 'running') && (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: r.status === 'failed' ? '#fca5a5' : 'var(--text-muted)',
                            fontFamily: 'var(--font-mono)',
                            overflow: r.status === 'failed' ? 'auto' : 'hidden',
                            textOverflow: r.status === 'failed' ? 'clip' : 'ellipsis',
                            whiteSpace: r.status === 'failed' ? 'pre-wrap' : 'nowrap',
                            maxHeight: r.status === 'failed' ? 110 : undefined,
                            lineHeight: 1.45,
                          }}
                        >
                          {r.error || r.lastLine}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* 已產出的最新成品下載捷徑 */}
          {(detail.outputs.fullMp4 || detail.outputs.cleanMp4 || detail.outputs.srt) && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 2 }}>
              {detail.outputs.fullMp4 && (
                <a
                  href={detail.outputs.fullMp4}
                  download
                  className="wb-btn"
                  style={{ borderColor: 'rgba(74, 222, 128, 0.35)', color: 'var(--success)', fontSize: 12.5, padding: '6px 11px' }}
                  title={detail.outputs.fullMp4.split('/').pop()}
                >
                  <Check size={14} />
                  下載最新完整版
                  {detail.outputs.fullMp4SizeMb ? ` (${detail.outputs.fullMp4SizeMb} MB)` : ''}
                </a>
              )}
              {detail.outputs.cleanMp4 && (
                <a
                  href={detail.outputs.cleanMp4}
                  download
                  className="wb-btn"
                  style={{ fontSize: 12.5, padding: '6px 11px' }}
                  title={detail.outputs.cleanMp4.split('/').pop()}
                >
                  <Download size={14} />
                  下載最新無字幕版
                  {detail.outputs.cleanMp4SizeMb ? ` (${detail.outputs.cleanMp4SizeMb} MB)` : ''}
                </a>
              )}
              {detail.outputs.srt && (
                <a
                  href={detail.outputs.srt}
                  download
                  className="wb-btn"
                  style={{ fontSize: 12.5, padding: '6px 11px' }}
                >
                  <Download size={14} />
                  下載 .SRT 字幕
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 27 種動態視覺積木縮圖挑選視窗 */}
      {pickerBeatIndex !== null && draftScript.beats[pickerBeatIndex] && (
        <VisualBlockPickerModal
          currentType={draftScript.beats[pickerBeatIndex].visual.type}
          beatNumber={pickerBeatIndex + 1}
          usedMap={usedVisualMap}
          themeName={themeName}
          onSelect={(newType) => handleSelectVisualType(pickerBeatIndex, newType)}
          onClose={() => setPickerBeatIndex(null)}
        />
      )}

      {forceRebuildConfirmOpen && (
        <div
          className="wb-modal-backdrop"
          onClick={() => {
            if (!savingScript) setForceRebuildConfirmOpen(false);
          }}
        >
          <div
            className="wb-modal"
            style={{ width: 'min(460px, 92vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: '14px 18px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ fontWeight: 800, fontSize: 15 }}>🎙️ 確認全部重算語音</div>
              <button
                type="button"
                className="wb-btn"
                onClick={() => setForceRebuildConfirmOpen(false)}
                disabled={savingScript}
              >
                <X size={15} />
              </button>
            </div>
            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                將會依目前選擇的<strong>語音人物與語速</strong>，強制重新合成所有分鏡（共{' '}
                <strong>{draftScript.beats.length}</strong> 幕）的 AI 語音並重算字幕與時間軸。
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-muted)',
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                💡 若部分分鏡有上傳或錄製「自備真人配音」，系統會自動保留該真人音檔不被覆寫。
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button
                  type="button"
                  className="wb-btn"
                  onClick={() => setForceRebuildConfirmOpen(false)}
                  disabled={savingScript}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary"
                  disabled={savingScript}
                  onClick={async () => {
                    setForceRebuildConfirmOpen(false);
                    await handleSaveAndRebuild(true);
                  }}
                >
                  <RotateCcw size={14} /> 確認全部重算
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {regenNarrationTarget && draftScript.beats[regenNarrationTarget.beatIdx] && (() => {
        const targetBeat = draftScript.beats[regenNarrationTarget.beatIdx];
        const isGenerating = regeneratingNarrationBeatId === regenNarrationTarget.beatId;
        const visualLabel =
          CATALOG_BY_TYPE[targetBeat.visual.type]?.label || targetBeat.visual.type;
        const quickPresets = [
          '精簡扼要（30～45 字）',
          '詳細解說（70～100 字）',
          '語氣更口語自然',
          '強調圖片與架構細節',
          '順暢承接上一幕',
        ];
        return (
          <div
            className="wb-modal-backdrop"
            onClick={() => {
              if (!isGenerating) setRegenNarrationTarget(null);
            }}
          >
            <div
              className="wb-modal"
              style={{ width: 'min(540px, 94vw)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  padding: '14px 18px',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: 15 }}>
                  ✨ 依畫面重寫旁白（#{regenNarrationTarget.beatIdx + 1}{' '}
                  {regenNarrationTarget.beatId}）
                </div>
                <button
                  type="button"
                  className="wb-btn"
                  onClick={() => setRegenNarrationTarget(null)}
                  disabled={isGenerating}
                >
                  <X size={15} />
                </button>
              </div>
              <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.55,
                    padding: '9px 12px',
                    borderRadius: 8,
                    background: 'rgba(56, 189, 248, 0.08)',
                    border: '1px solid rgba(56, 189, 248, 0.28)',
                  }}
                >
                  AI 將讀取目前畫面 <strong>{visualLabel}</strong>（若有嵌入圖片將一併看圖辨識）與前後幕脈絡，直接更新旁白、字幕斷句與高亮詞；若不滿意可隨時按頂部「↩ 還原」救回舊稿。
                </div>

                {targetBeat.narration.trim() && (
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--text-muted)',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                      lineHeight: 1.5,
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: 2 }}>目前旁白參考：</div>
                    <div
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {targetBeat.narration}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    常用快捷條件（可點選填入）：
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {quickPresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="wb-pill"
                        disabled={isGenerating}
                        onClick={() =>
                          setRegenNarrationInstruction((prev) => {
                            const trimmed = prev.trim();
                            if (!trimmed) return preset;
                            if (trimmed.includes(preset)) return trimmed;
                            return `${trimmed}，${preset}`;
                          })
                        }
                        style={{
                          fontSize: 11.5,
                          padding: '3px 9px',
                          cursor: isGenerating ? 'not-allowed' : 'pointer',
                        }}
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label
                    style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}
                  >
                    補充指令（可留空直接依畫面重寫，Ctrl+Enter 送出）：
                  </label>
                  <textarea
                    className="wb-textarea"
                    rows={3}
                    autoFocus
                    disabled={isGenerating}
                    value={regenNarrationInstruction}
                    onChange={(e) => setRegenNarrationInstruction(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !isGenerating) {
                        e.preventDefault();
                        handleSubmitRegenerateNarration();
                      }
                    }}
                    placeholder="例如：講簡短一點、重點講解左側兩個步驟如何接到右側引擎..."
                    style={{ fontSize: 13, lineHeight: 1.5 }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={() => setRegenNarrationTarget(null)}
                    disabled={isGenerating}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    className="wb-btn wb-btn-primary"
                    disabled={isGenerating}
                    onClick={handleSubmitRegenerateNarration}
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 size={14} className="spin" /> 生成旁白中...
                      </>
                    ) : (
                      <>
                        <Wand2 size={14} /> 確認重寫旁白
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <InsertBeatModal
        insertAtIndex={insertAtIndex}
        insertPrompt={insertPrompt}
        insertImages={insertImages}
        maxImages={MAX_INSERT_IMAGES}
        selectedVisualType={insertVisualType}
        insertingBeat={insertingBeat}
        suspendPaste={insertPickerOpen}
        onChangePrompt={setInsertPrompt}
        onAddImages={addInsertImages}
        onMoveImage={moveInsertImage}
        onRemoveImage={removeInsertImage}
        onOpenVisualPicker={() => setInsertPickerOpen(true)}
        onClearVisualType={() => setInsertVisualType(null)}
        onClose={closeInsertModal}
        onInsertBlank={handleInsertBlankBeat}
        onInsertWithAi={handleInsertBeatWithAi}
      />

      {insertPickerOpen && insertAtIndex !== null && (
        <VisualBlockPickerModal
          currentType={insertVisualType}
          beatNumber={insertAtIndex + 1}
          usedMap={usedVisualMap}
          themeName={themeName}
          title={`🎨 為新插入的第 #${insertAtIndex + 1} 幕挑選視覺積木`}
          subtitle="點選任一積木後，AI 將嚴格依照該積木規格，結合你的圖片與提示詞生成此幕"
          onSelect={(newType) => {
            setInsertVisualType(newType);
            setInsertPickerOpen(false);
          }}
          onClose={() => setInsertPickerOpen(false)}
        />
      )}

      <BatchImageModal
        open={batchOpen}
        batchMode={batchMode}
        batchBlockType={batchBlockType}
        batchItems={batchItems}
        batchSubmitting={batchSubmitting}
        fileInputRef={batchFileInputRef}
        onClose={closeBatchModal}
        onAddFiles={addBatchFiles}
        onChangeMode={setBatchMode}
        onChangeBlockType={setBatchBlockType}
        onUpdateTitle={(idx, title) =>
          setBatchItems((prev) => prev.map((x, i) => (i === idx ? { ...x, title } : x)))
        }
        onMoveItem={moveBatchItem}
        onRemoveItem={removeBatchItem}
        onSubmit={handleBatchInsert}
      />

      {pptxModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(0, 0, 0, 0.62)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => {
            if (!exportingPptx) setPptxModalOpen(false);
          }}
        >
          <div
            className="wb-card"
            style={{
              width: '100%',
              maxWidth: 540,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              padding: 20,
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 16 }}>
                <Presentation size={18} style={{ color: 'var(--accent-bright)' }} />
                <span>匯出為 PowerPoint 簡報（.pptx）</span>
              </div>
              <button
                type="button"
                className="wb-btn"
                style={{ padding: '4px 6px' }}
                disabled={exportingPptx}
                onClick={() => setPptxModalOpen(false)}
              >
                <X size={15} />
              </button>
            </div>

            {pptxHandoffDone ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '6px 0' }}>
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(16, 185, 129, 0.35)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#10b981' }}>
                    ✅ 已成功投餵至 Skill Store AI Agent！
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6 }}>
                    已將本集劇本與圖片素材傳送給 <strong>Skill Store → AI Agent（generate-innolux-ppt）</strong> 並自動啟動製作。
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    若 Skill Store 視窗尚未自動跳到最前面，請點擊下方按鈕或從工作列切換至 <strong>Skill_Store</strong> 視窗，即可即時檢視簡報產出進度與互動確認。
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="button"
                    className="wb-btn wb-btn-primary"
                    onClick={handleFocusSkillStore}
                  >
                    <Sparkles size={14} />
                    喚起 Skill Store 視窗
                  </button>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={() => {
                      setPptxHandoffDone(null);
                      setPptxModalOpen(false);
                    }}
                  >
                    完成並關閉
                  </button>
                </div>
              </div>
            ) : (
            <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="wb-card"
                disabled={exportingPptx}
                onClick={() => setPptxMode('screenshot')}
                style={{
                  textAlign: 'left',
                  padding: 13,
                  cursor: exportingPptx ? 'not-allowed' : 'pointer',
                  borderColor: pptxMode === 'screenshot' ? 'var(--accent-bright)' : undefined,
                  background: pptxMode === 'screenshot' ? 'var(--accent-soft)' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>📸 群創白底快出簡報版</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  0 Token 秒出！套用群創 16:9 白底公版母片與可編輯封面，每頁無縫嵌入淺色乾淨主視覺，旁白寫入備忘稿。
                </div>
              </button>

              <button
                type="button"
                className="wb-card"
                disabled={exportingPptx}
                onClick={() => setPptxMode('agent_innolux')}
                style={{
                  textAlign: 'left',
                  padding: 13,
                  cursor: exportingPptx ? 'not-allowed' : 'pointer',
                  borderColor: pptxMode === 'agent_innolux' ? 'var(--accent-bright)' : undefined,
                  background: pptxMode === 'agent_innolux' ? 'var(--accent-soft)' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>🤖 AI Agent 1:1 群創可編輯版</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  逐幕 1:1 對應群創 40 種原生可編輯版型（複雜 SVG 自動以淺色圖層嵌入），交由 generate-innolux-ppt 精製並視覺檢查。
                </div>
              </button>
            </div>

            {pptxMode === 'screenshot' ? (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12.5,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  padding: '8px 10px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.03)',
                }}
              >
                <input
                  type="checkbox"
                  checked={pptxIncludeSubtitles}
                  disabled={exportingPptx}
                  onChange={(e) => setPptxIncludeSubtitles(e.target.checked)}
                />
                <span>保留影片底部字幕（預設輸出無字幕乾淨畫面，旁白已自動寫入備忘稿）</span>
              </label>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'rgba(255,255,255,0.03)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={pptxIncludeBeatStills}
                    disabled={exportingPptx}
                    onChange={(e) => setPptxIncludeBeatStills(e.target.checked)}
                  />
                  <span>附帶全部段落淺色截圖（預設僅自動擷取複雜 SVG 頁供 V5 嵌入，其他交由 AI 轉原生元件）</span>
                </label>
                {!pptxAgentAvailable && (
                  <div
                    style={{
                      fontSize: 12,
                      color: '#f59e0b',
                      padding: '8px 10px',
                      borderRadius: 8,
                      background: 'rgba(245, 158, 11, 0.10)',
                      border: '1px solid rgba(245, 158, 11, 0.30)',
                    }}
                  >
                    ⚠️ 偵測到目前並非由 Skill Store 啟動工作台；請從 Skill Store 開啟工作台以使用 AI Agent 一鍵投餵。
                  </div>
                )}
              </div>
            )}

            {exportingPptx && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
                  <span>{pptxProgressMsg || '正在處理中...'}</span>
                  <span style={{ fontWeight: 700, color: 'var(--accent-bright)' }}>{pptxProgress}%</span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: 8,
                    borderRadius: 999,
                    background: 'rgba(148, 163, 184, 0.22)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(4, Math.min(100, pptxProgress))}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: 'var(--accent-bright)',
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>
            )}

            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              {pptxMode === 'screenshot'
                ? '產出檔案將同步儲存於您的輸出資料夾並自動下載（批次擷取約需 10–25 秒）。'
                : '點擊後將自動喚起 Skill Store 視窗，切換至 AI Agent（generate-innolux-ppt）並自動送出素材開始製片簡報。'}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button
                type="button"
                className="wb-btn"
                disabled={exportingPptx}
                onClick={() => setPptxModalOpen(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                disabled={exportingPptx || (pptxMode === 'agent_innolux' && !pptxAgentAvailable)}
                onClick={handleExportPptx}
              >
                {exportingPptx ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
                {exportingPptx
                  ? `處理中 (${pptxProgress}%)...`
                  : pptxMode === 'agent_innolux'
                    ? '一鍵投餵 AI Agent'
                    : '開始匯出 PPTX'}
              </button>
            </div>
            </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
