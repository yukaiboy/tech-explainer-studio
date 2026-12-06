import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import {
  Camera,
  Check,
  ChevronDown,
  Download,
  Film,
  FolderOpen,
  Loader2,
  Mic,
  Palette,
  Paperclip,
  Play,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Image as ImageIcon,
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
import { VisualBlockEditor } from './VisualBlockEditor';
import { buildTutorialSkeletonBeats } from './tutorialTemplate';

interface EpisodeWorkspaceProps {
  detail: EpisodeDetailResponse;
  defaultTheme: ThemeName;
  defaultChannelName: string;
  aiConfig: AiEngineConfig | null;
  onRefresh: () => Promise<void>;
}

/** 比對字幕與旁白時只看文字本身（去除空白與標點），與後端 build_audio 的 _text_key 一致 */
const textKey = (s: string): string => s.replace(/[\s\p{P}\p{S}]/gu, '');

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
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [savingScript, setSavingScript] = useState(false);

  // 視覺積木挑選器彈窗、插入新幕彈窗與單幕 AI 重寫狀態
  const [pickerBeatIndex, setPickerBeatIndex] = useState<number | null>(null);
  const [regeneratingBeatId, setRegeneratingBeatId] = useState<string | null>(null);
  const [dismissedRenderIds, setDismissedRenderIds] = useState<string[]>([]);
  const [insertAtIndex, setInsertAtIndex] = useState<number | null>(null);
  const [insertPrompt, setInsertPrompt] = useState('');
  const [insertFile, setInsertFile] = useState<File | null>(null);
  const [insertPreviewUrl, setInsertPreviewUrl] = useState('');
  const [insertingBeat, setInsertingBeat] = useState(false);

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

  // 單段真人錄音狀態
  const [recordingBeatId, setRecordingBeatId] = useState<string | null>(null);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<ActiveWavRecorder | null>(null);
  const [uploadingAudioBeatId, setUploadingAudioBeatId] = useState<string | null>(null);

  // 渲染請求狀態與畫質壓縮預設
  const [qualityPreset, setQualityPreset] = useState<RenderQualityPreset>('high');
  const [concurrencyMode, setConcurrencyMode] = useState<'auto' | 'fast' | 'eco'>('auto');
  const [exportingStill, setExportingStill] = useState(false);
  const [startingRender, setStartingRender] = useState<string | null>(null);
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
  const dirtyStateRef = useRef({ isAudioDirty: false, isVisualDirty: false });
  dirtyStateRef.current = { isAudioDirty, isVisualDirty };

  useEffect(() => {
    setDraftScript(detail.script);
    prevDetailScriptSigRef.current = detail.script ? JSON.stringify(detail.script) : '';
    visualEditSeqRef.current = 0;
    audioEditSeqRef.current = 0;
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
      setDraftScript(detail.script);
    }
  }, [detail.script]);

  // 停筆 0.9 秒自動秒存純畫面／字幕／高亮修改（不觸發耗時的語音重算）
  const flushVisualSave = useCallback(
    async (scriptToSave: EpisodeScriptInput, seqAtStart?: number) => {
      const targetSeq = seqAtStart ?? visualEditSeqRef.current;
      setAutoSaveStatus('saving');
      try {
        const resp = await fetch(`/api/episodes/${detail.episodeId}/visuals`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: scriptToSave.title,
            beats: scriptToSave.beats,
          }),
        });
        if (resp.ok) {
          await onRefresh();
          if (visualEditSeqRef.current === targetSeq) {
            setIsVisualDirty(false);
            setAutoSaveStatus('saved');
          }
        }
      } catch {
        // ignore transient network error
      }
    },
    [detail.episodeId, onRefresh]
  );

  useEffect(() => {
    if (!isVisualDirty || !draftScript) return;
    const seqSnapshot = visualEditSeqRef.current;
    const timer = setTimeout(() => {
      flushVisualSave(draftScript, seqSnapshot);
    }, 900);
    return () => clearTimeout(timer);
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

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const updateBeatAudioField = (index: number, patch: Partial<ScriptBeatInput>) => {
    if (!draftScript) return;
    audioEditSeqRef.current += 1;
    const nextBeats = [...draftScript.beats];
    nextBeats[index] = { ...nextBeats[index], ...patch };
    setDraftScript({ ...draftScript, beats: nextBeats });
    setIsAudioDirty(true);
  };

  const updateBeatVisualField = (index: number, patch: Partial<ScriptBeatInput>) => {
    if (!draftScript) return;
    visualEditSeqRef.current += 1;
    const nextBeats = [...draftScript.beats];
    nextBeats[index] = { ...nextBeats[index], ...patch };
    setDraftScript({ ...draftScript, beats: nextBeats });
    setIsVisualDirty(true);

    // 編輯任一幕的投影片或字幕時，自動將右側預覽跳轉至該幕展開處，確保立即看見修改結果
    const beatId = nextBeats[index]?.id;
    const compiled = detail.timeline?.beats.find((b) => b.id === beatId);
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

  const handleToggleChapter = (beatIdx: number, enabled: boolean) => {
    if (!draftScript) return;
    visualEditSeqRef.current += 1;
    const nextBeats = draftScript.beats.map((b, i) => {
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
    const renumbered = renumberChapters(nextBeats);
    setDraftScript({ ...draftScript, beats: renumbered });
    setIsVisualDirty(true);
  };

  const handleUpdateChapterTitle = (beatIdx: number, title: string) => {
    if (!draftScript) return;
    const target = draftScript.beats[beatIdx];
    if (!target?.chapter) return;
    updateBeatVisualField(beatIdx, {
      chapter: { ...target.chapter, title },
    });
  };

  const handleDeleteBeat = async (beatIdx: number) => {
    if (!draftScript || draftScript.beats.length <= 1) return;
    const targetBeat = draftScript.beats[beatIdx];
    const nextBeats = renumberChapters(
      draftScript.beats.filter((_, i) => i !== beatIdx)
    );
    const nextScript: EpisodeScriptInput = { ...draftScript, beats: nextBeats };
    setDraftScript(nextScript);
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
      await onRefresh();
      setIsAudioDirty(false);
      setIsVisualDirty(false);
      setAutoSaveStatus('saved');
      showToast(`🗑️ 已刪除「#${beatIdx + 1} ${targetBeat.id}」並重算章節與時間軸`);
    } catch (err: any) {
      alert(`刪除分鏡失敗：${err?.message || err}`);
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
    if (insertPreviewUrl) URL.revokeObjectURL(insertPreviewUrl);
    setInsertFile(null);
    setInsertPreviewUrl('');
  };

  const closeInsertModal = () => {
    if (insertingBeat) return;
    if (insertPreviewUrl) URL.revokeObjectURL(insertPreviewUrl);
    setInsertAtIndex(null);
    setInsertPrompt('');
    setInsertFile(null);
    setInsertPreviewUrl('');
  };

  const attachInsertFile = (file: File | null) => {
    if (insertPreviewUrl) URL.revokeObjectURL(insertPreviewUrl);
    if (!file) {
      setInsertFile(null);
      setInsertPreviewUrl('');
      return;
    }
    setInsertFile(file);
    setInsertPreviewUrl(URL.createObjectURL(file));
  };

  const applyInsertedBeat = (pos: number, newBeat: ScriptBeatInput) => {
    if (!draftScript) return;
    audioEditSeqRef.current += 1;
    const nextBeats = [...draftScript.beats];
    nextBeats.splice(pos, 0, newBeat);
    const renumbered = renumberChapters(nextBeats);
    setDraftScript({ ...draftScript, beats: renumbered });
    setIsAudioDirty(true);
    closeInsertModal();
    showToast(`➕ 已插入新幕（第 ${pos + 1} 幕），微調台詞與畫面後請點擊「儲存並重算語音」`);
  };

  const addBatchFiles = (fileList: FileList | File[]) => {
    const arr = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (arr.length === 0) return;
    setBatchItems((prev) => [
      ...prev,
      ...arr.map((file, idx) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${idx}`,
        file,
        previewUrl: URL.createObjectURL(file),
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 18) || `步驟 ${prev.length + idx + 1}`,
      })),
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
    if (!draftScript) return;
    audioEditSeqRef.current += 1;
    const newBeats = buildTutorialSkeletonBeats(
      draftScript.title || detail.episodeId,
      draftScript.beats.map((b) => b.id)
    );
    const renumbered = renumberChapters([...draftScript.beats, ...newBeats]);
    setDraftScript({ ...draftScript, beats: renumbered });
    setIsAudioDirty(true);
    showToast(`📋 已於尾端插入 ${newBeats.length} 幕教學標準骨架，可自由換圖改字後儲存重算語音！`);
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
              zoomOnAction: true,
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
      const renumbered = renumberChapters(nextBeats);
      setDraftScript({ ...draftScript, beats: renumbered });
      setIsAudioDirty(true);
      for (const item of batchItems) URL.revokeObjectURL(item.previewUrl);
      setBatchItems([]);
      setBatchOpen(false);
      showToast(
        `📸 已批次匯入 ${uploaded.length} 張截圖！請微調台詞與座標後點擊「儲存並重算語音」`
      );
    } catch (err: any) {
      alert(`批次多圖排鏡失敗：${err?.message || err}`);
    } finally {
      setBatchSubmitting(false);
    }
  };

  const handleInsertBlankBeat = async () => {
    if (!draftScript || insertAtIndex === null) return;
    const pos = insertAtIndex;
    const newId = generateNextBeatId(draftScript.beats);

    if (insertFile) {
      setInsertingBeat(true);
      try {
        const fd = new FormData();
        fd.append('file', insertFile);
        const r = await fetch(`/api/episodes/${encodeURIComponent(detail.episodeId)}/media`, {
          method: 'POST',
          body: fd,
        });
        if (!r.ok) throw new Error(await r.text());
        const data = await r.json();
        const text = insertPrompt.trim() || '補充說明這張圖片的關鍵重點與細節。';
        applyInsertedBeat(pos, {
          id: newId,
          narration: text,
          subtitleLines: [text],
          highlights: [],
          sfx: 'pop',
          visual: {
            type: 'image-spotlight',
            heading: insertPrompt.trim().slice(0, 18) || '圖片重點解析',
            imagePath: data.imagePath || '__demo__',
            zoomScale: 1.5,
            focuses: [
              { label: '重點區域', desc: text.slice(0, 28), x: 25, y: 25, width: 40, height: 40 },
            ],
          },
        });
      } catch (err: any) {
        alert(`圖片上傳失敗：${err?.message || err}`);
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
    if (!insertPrompt.trim() && !insertFile) {
      alert('請輸入想補充的內容一句話，或貼上／上傳一張圖片');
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
      if (insertFile) {
        fd.append('files', insertFile);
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
        visual: gen.visual,
      });
    } catch (err: any) {
      alert(`AI 生成新幕失敗：${err?.message || err}`);
    } finally {
      setInsertingBeat(false);
    }
  };

  const handleSelectVisualType = (beatIdx: number, newType: VisualBlockType) => {
    if (!draftScript) return;
    const targetBeat = draftScript.beats[beatIdx];
    const converted = convertVisualBlock(targetBeat.visual, newType, targetBeat.narration);
    updateBeatVisualField(beatIdx, { visual: converted });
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
        updateBeatVisualField(beatIdx, { visual: data.visual as VisualBlockSpec });
        const compiled = detail.timeline?.beats.find((b) => b.id === targetBeat.id);
        if (compiled && playerRef.current) {
          playerRef.current.seekTo(compiled.startFrame + 35);
        }
        showToast(`✨ AI 已根據台詞重新設計 ${targetBeat.id} 的畫面內容！`);
      }
    } catch (err: any) {
      alert(`單幕 AI 畫面重寫失敗：${err?.message || err}`);
    } finally {
      setRegeneratingBeatId(null);
    }
  };

  const handleSaveAndRebuild = async () => {
    if (!draftScript) return;
    playerRef.current?.pause();
    // 記下送出時的編輯序號：重算期間若又有新修改，成功後不可清掉其 dirty 旗標
    const audioSeqAtSave = audioEditSeqRef.current;
    const visualSeqAtSave = visualEditSeqRef.current;
    setSavingScript(true);
    try {
      const resp = await fetch(`/api/episodes/${detail.episodeId}/script`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: draftScript, forceAllVoices: false }),
      });
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => null);
        throw new Error(errJson?.detail || (await resp.text()) || `HTTP ${resp.status}`);
      }
      await onRefresh();
      if (audioEditSeqRef.current === audioSeqAtSave) setIsAudioDirty(false);
      if (visualEditSeqRef.current === visualSeqAtSave) setIsVisualDirty(false);
      setAutoSaveStatus('saved');
      showToast('✅ 已重算語音與精準時間軸！');
    } catch (err: any) {
      alert(`儲存失敗：${err?.message || err}`);
    } finally {
      setSavingScript(false);
    }
  };

  const handleStartRecord = async (beatId: string) => {
    try {
      playerRef.current?.pause();
      const rec = await startWavRecording();
      recorderRef.current = rec;
      setRecordingBeatId(beatId);
    } catch (err: any) {
      alert(`無法啟動麥克風：${err?.message || err}`);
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
      alert(`上傳錄音失敗：${err?.message || err}`);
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
      alert(`音檔替換失敗：${err?.message || err}`);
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
      alert(`還原失敗：${err?.message || err}`);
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
      alert(`派發修改失敗：${err?.message || err}`);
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
      alert(`啟動渲染失敗：${err?.message || err}`);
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
      alert(`匯出 PNG 失敗：${err?.message || err}`);
    } finally {
      setExportingStill(false);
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
      alert(`開啟資料夾失敗：${err?.message || err}`);
    }
  };

  const isAgentRunning = detail.job?.runState === 'RUN_STATE_RUNNING';
  const runningRenders = detail.renders.filter((r) => r.status === 'running');
  const compiledBeatMap = new Map(
    (detail.timeline?.beats || []).map((b) => [b.id, b])
  );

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

  // 0 延遲即時預覽時間軸：將草稿中的最新 visual / chapter / 字幕高亮直接疊合至播放器
  const liveTimeline: CompiledEpisodeTimeline | null = useMemo(() => {
    if (!detail.timeline) return null;
    if (!draftScript) return detail.timeline;
    const draftMap = new Map(draftScript.beats.map((b) => [b.id, b]));
    const fps = detail.timeline.fps || 30;

    return {
      ...detail.timeline,
      title: draftScript.title || detail.timeline.title,
      bgPattern: draftScript.bgPattern ?? detail.timeline.bgPattern,
      beats: detail.timeline.beats.map((tb) => {
        const db = draftMap.get(tb.id);
        if (!db) return tb;
        const lines =
          db.subtitleLines && db.subtitleLines.length > 0
            ? db.subtitleLines
            : [db.narration];
        const totalChars = Math.max(
          1,
          lines.reduce((acc, l) => acc + Math.max(1, l.trim().length), 0)
        );
        let cursor = tb.startFrame;
        const newSubs = lines.map((line, idx) => {
          const weight = Math.max(1, line.trim().length) / totalChars;
          const endFrame =
            idx === lines.length - 1
              ? tb.startFrame + tb.audioDurationFrames + Math.round(0.12 * fps)
              : cursor + Math.max(12, Math.round(tb.audioDurationFrames * weight));
          const cue = {
            id: `${tb.id}-sub-${idx + 1}`,
            text: line,
            highlights: db.highlights || [],
            startFrame: cursor,
            endFrame,
          };
          cursor = endFrame;
          return cue;
        });

        return {
          ...tb,
          chapter: db.chapter,
          visual: db.visual,
          sfx: db.sfx,
          transition: db.transition,
          visualScale: db.visualScale,
          fontScale: db.fontScale,
          subtitleLines: db.subtitleLines,
          highlights: db.highlights,
          subtitles: newSubs,
        };
      }),
    };
  }, [detail.timeline, draftScript]);

  // 若劇本與時間軸尚在初次產製中（或直連模型回報錯誤）
  if (!detail.timeline || !draftScript) {
    const isFailed = detail.job?.runState === 'RUN_STATE_FAILED';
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
              ? `❌ 單集 ${detail.episodeId} 劇本生成失敗`
              : `AI 引擎 (${describeEngine(detail.job?.runner, aiConfig)}) 正在為 ${detail.episodeId} 撰寫劇本與合成語音...`}
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, maxWidth: 560, lineHeight: 1.6 }}>
            {isFailed
              ? '請檢查左下角「⚙️ AI 引擎設定」中的本機 Ollama / API Key 狀態是否正常，修正後可重新建立任務。'
              : '系統正自動消化來源素材、規劃 2D 動態圖解積木，並執行 build_audio.py 對齊毫秒時間軸。完成瞬間此畫面將自動切換為 16:9 即時預覽工作台！'}
          </p>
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
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <input
              className="wb-input"
              value={draftScript.title}
              onChange={(e) => {
                visualEditSeqRef.current += 1;
                setDraftScript({ ...draftScript, title: e.target.value });
                setIsVisualDirty(true);
              }}
              style={{ fontWeight: 700, fontSize: 15, flex: 1 }}
            />
            <button
              className={`wb-btn ${isAudioDirty ? 'wb-btn-primary' : ''}`}
              onClick={handleSaveAndRebuild}
              disabled={savingScript}
              style={{ whiteSpace: 'nowrap' }}
            >
              {savingScript ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
              {savingScript
                ? '合成時間軸中...'
                : isAudioDirty
                  ? '儲存並重算語音 *'
                  : '重算語音時間軸'}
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
                  audioEditSeqRef.current += 1;
                  setDraftScript({ ...draftScript, voice: e.target.value });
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
                  audioEditSeqRef.current += 1;
                  setDraftScript({ ...draftScript, voice: e.target.value });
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
                list="wb-rate-presets"
                min={-50}
                max={100}
                step={1}
                value={parseInt((draftScript.rate || '+10%').replace(/[^\d+-]/g, ''), 10) || 0}
                onChange={(e) => {
                  const raw = parseInt(e.target.value, 10);
                  const pct = Number.isNaN(raw) ? 0 : Math.max(-50, Math.min(100, raw));
                  const formatted = `${pct >= 0 ? '+' : ''}${pct}%`;
                  audioEditSeqRef.current += 1;
                  setDraftScript({ ...draftScript, rate: formatted });
                  setIsAudioDirty(true);
                }}
                style={{ width: 72, padding: '5px 8px', fontSize: 12.5 }}
              />
              %
              <datalist id="wb-rate-presets">
                <option value="-10" />
                <option value="0" />
                <option value="5" />
                <option value="8" />
                <option value="10" />
                <option value="12" />
                <option value="15" />
                <option value="20" />
              </datalist>
            </label>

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
                  setDraftScript({ ...draftScript, subtitleLeadSeconds: Number(e.target.value) });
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
                  color: autoSaveStatus === 'saving' ? 'var(--accent-bright)' : 'var(--success)',
                }}
              >
                {autoSaveStatus === 'saving' ? '⏳ 儲存畫面中...' : '✓ 畫面已自動儲存'}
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

          {toastMsg && (
            <div
              style={{
                padding: '7px 12px',
                borderRadius: 8,
                background: 'var(--success-soft)',
                color: 'var(--success)',
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {toastMsg}
            </div>
          )}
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

            return (
              <React.Fragment key={beat.id}>
                <div
                  className="wb-card"
                  style={{
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                  }}
                >
                {/* 分鏡標頭：點擊編號跳轉播放器，點擊積木膠囊打開 27 種縮圖選單 */}
                {/* 第一列：分鏡編號、轉場選擇（左）與秒數、刪除按鈕（右） */}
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
                    <span
                      onClick={() => {
                        if (compiled && playerRef.current) {
                          playerRef.current.seekTo(compiled.startFrame);
                        }
                      }}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 7,
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-bright)',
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

                    <select
                      className="wb-select"
                      value={beat.transition ?? ''}
                      onChange={(e) => {
                        const val = e.target.value as TransitionType | '';
                        updateBeatVisualField(idx, {
                          transition: val === '' ? undefined : val,
                        });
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
                      title="點擊更換此幕的 2D 動態 UI 積木（共 83 種）"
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
                          updateBeatVisualField(idx, {
                            visualScale: pct === 100 ? undefined : Number((pct / 100).toFixed(2)),
                          });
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
                          updateBeatVisualField(idx, {
                            fontScale: pct === 115 ? undefined : Number((pct / 100).toFixed(2)),
                          });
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
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                    🎙️ 口播旁白台詞（按 Enter 換行即決定字幕斷句，改字才需點上方「儲存並重算語音」）
                  </span>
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
                        updateBeatVisualField(idx, {
                          narration: raw,
                          subtitleLines: nextSubs,
                        });
                      } else {
                        updateBeatAudioField(idx, {
                          narration: raw,
                          subtitleLines: nextSubs,
                        });
                      }
                    }}
                    style={{ fontSize: 13.5, lineHeight: 1.55, padding: '8px 10px' }}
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
                    onChange={(nextVis) => updateBeatVisualField(idx, { visual: nextVis })}
                  />
                </details>

                {/* 字幕高亮關鍵字 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    ✨ 字幕高亮詞
                  </span>
                  <input
                    className="wb-input"
                    placeholder="以頓號或逗號分隔（例如：Remotion 4、1920×1080）"
                    value={(beat.highlights || []).join('、')}
                    onChange={(e) =>
                      updateBeatVisualField(idx, {
                        highlights: e.target.value
                          .split(/[、,，]+/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    style={{ fontSize: 12, padding: '5px 9px', flex: 1 }}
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
                    {customFile ? `🎙️ 自備真人配音 (${customFile})` : '🤖 Edge TTS 自動配音'}
                  </span>

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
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
                          disabled={!!recordingBeatId}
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
                const items = Array.from(e.clipboardData?.items || []);
                const pastedImgs: File[] = [];
                for (const item of items) {
                  if (item.type.startsWith('image/')) {
                    const blob = item.getAsFile();
                    if (blob) {
                      const ext = item.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
                      pastedImgs.push(
                        new File([blob], `clipboard-${Date.now()}.${ext}`, { type: item.type })
                      );
                    }
                  }
                }
                if (pastedImgs.length > 0) {
                  e.preventDefault();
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
        <div className="wb-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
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
              key={`${detail.episodeId}-${detail.audioVersion}-${detail.timeline.totalFrames}`}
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
              initialFrame={Math.min(
                Math.max(0, detail.timeline.totalFrames - 1),
                (detail.timeline.beats[0]?.startFrame ?? 0) + 32
              )}
              durationInFrames={Math.max(1, detail.timeline.totalFrames)}
              fps={detail.timeline.fps || 30}
              compositionWidth={1920}
              compositionHeight={1080}
              style={{ width: '100%', height: '100%' }}
              controls
              acknowledgeRemotionLicense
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

      {/* 插入新幕彈窗（支援文字描述／貼圖上傳，AI 自動生成或快速插入空白幕） */}
      {insertAtIndex !== null && (
        <div className="wb-modal-backdrop" onClick={closeInsertModal}>
          <div
            className="wb-modal"
            style={{ width: 'min(540px, 94vw)' }}
            onClick={(e) => e.stopPropagation()}
            onPaste={(e) => {
              const items = Array.from(e.clipboardData?.items || []);
              const imgItem = items.find((it) => it.type.startsWith('image/'));
              if (imgItem) {
                const f = imgItem.getAsFile();
                if (f) {
                  e.preventDefault();
                  attachInsertFile(
                    new File([f], `insert-${Date.now()}.png`, { type: f.type || 'image/png' })
                  );
                }
              }
            }}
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
                ➕ 插入新幕（第 {insertAtIndex + 1} 幕位置）
              </div>
              <button className="wb-btn" onClick={closeInsertModal} disabled={insertingBeat}>
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                輸入這幕想講的一句話或重點，也可直接 <strong>Ctrl+V 貼上截圖</strong> 或上傳圖片，交由 AI 銜接前後文生成旁白與動畫畫面。
              </div>

              <textarea
                className="wb-textarea"
                rows={3}
                autoFocus
                placeholder="例如：這張架構圖說明資料如何從機台即時傳送到異常預警中心..."
                value={insertPrompt}
                onChange={(e) => setInsertPrompt(e.target.value)}
                disabled={insertingBeat}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <label className="wb-btn" style={{ padding: '5px 11px', fontSize: 12, cursor: 'pointer' }}>
                  <ImageIcon size={13} />
                  {insertFile ? '更換圖片' : '上傳圖片（或直接 Ctrl+V 貼圖）'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                    style={{ display: 'none' }}
                    onChange={(e) => attachInsertFile(e.target.files?.[0] || null)}
                    disabled={insertingBeat}
                  />
                </label>
                {insertFile && (
                  <button
                    type="button"
                    className="wb-pill"
                    style={{ color: 'var(--danger)' }}
                    onClick={() => attachInsertFile(null)}
                    disabled={insertingBeat}
                  >
                    <X size={11} /> 移除圖片 ({insertFile.name})
                  </button>
                )}
              </div>

              {insertPreviewUrl && (
                <div
                  style={{
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                    maxHeight: 180,
                    background: '#090d16',
                    display: 'flex',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={insertPreviewUrl}
                    alt="預覽圖片"
                    style={{ maxWidth: '100%', maxHeight: 180, objectFit: 'contain' }}
                  />
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 8,
                  paddingTop: 6,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  className="wb-btn"
                  onClick={handleInsertBlankBeat}
                  disabled={insertingBeat}
                >
                  插入空白幕（免等待）
                </button>
                <button
                  type="button"
                  className="wb-btn wb-btn-primary"
                  onClick={handleInsertBeatWithAi}
                  disabled={insertingBeat || (!insertPrompt.trim() && !insertFile)}
                >
                  {insertingBeat ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
                  {insertingBeat ? 'AI 生成中...' : 'AI 生成並插入'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 批次多圖一鍵排鏡彈窗 */}
      {batchOpen && (
        <div className="wb-modal-backdrop" onClick={closeBatchModal}>
          <div
            className="wb-card wb-modal-card"
            style={{ width: 'min(720px, 94vw)', maxHeight: '88vh', display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
            onPaste={(e) => {
              const items = e.clipboardData?.items;
              if (!items) return;
              const files: File[] = [];
              for (let i = 0; i < items.length; i += 1) {
                if (items[i].type.startsWith('image/')) {
                  const f = items[i].getAsFile();
                  if (f) files.push(f);
                }
              }
              if (files.length > 0) {
                e.preventDefault();
                addBatchFiles(files);
              }
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: 15 }}>📸 批次多圖一鍵排鏡（0 Token 秒速建幕）</span>
              <button type="button" className="wb-btn" style={{ padding: '4px 8px' }} onClick={closeBatchModal}>
                <X size={14} />
              </button>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.length) addBatchFiles(e.dataTransfer.files);
              }}
              onClick={() => batchFileInputRef.current?.click()}
              style={{
                padding: '20px 16px',
                borderRadius: 12,
                border: '2px dashed var(--accent-border)',
                background: 'rgba(255, 152, 0, 0.06)',
                textAlign: 'center',
                cursor: 'pointer',
              }}
            >
              <input
                ref={batchFileInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files?.length) addBatchFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-bright)' }}>
                點擊選取或一次拖曳多張教學截圖至此處（也支援 Ctrl+V 連貼）
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                支援 PNG / JPG / WEBP / GIF，依下方排列順序自動建立分鏡草稿
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>排鏡模式：</span>
              <button
                type="button"
                className="wb-pill"
                style={{
                  background: batchMode === 'per-beat' ? 'var(--accent-soft)' : undefined,
                  borderColor: batchMode === 'per-beat' ? 'var(--accent-bright)' : undefined,
                  color: batchMode === 'per-beat' ? 'var(--accent-bright)' : undefined,
                }}
                onClick={() => setBatchMode('per-beat')}
              >
                一圖一幕展開
              </button>
              <button
                type="button"
                className="wb-pill"
                style={{
                  background: batchMode === 'sequence' ? 'var(--accent-soft)' : undefined,
                  borderColor: batchMode === 'sequence' ? 'var(--accent-bright)' : undefined,
                  color: batchMode === 'sequence' ? 'var(--accent-bright)' : undefined,
                }}
                onClick={() => setBatchMode('sequence')}
              >
                合併成一幕步驟輪播
              </button>

              {batchMode === 'per-beat' && (
                <select
                  className="wb-select"
                  style={{ width: 'auto', padding: '4px 10px', fontSize: 12 }}
                  value={batchBlockType}
                  onChange={(e) => setBatchBlockType(e.target.value as any)}
                >
                  <option value="image-cursor-walkthrough">🖱️ 預設：滑鼠游標點擊演出</option>
                  <option value="image-callout-pins">🔢 預設：截圖 ①②③ 編號標註</option>
                  <option value="image-spotlight">🔦 預設：原圖聚光燈縮放</option>
                  <option value="image-split">📑 預設：原圖＋重點並列</option>
                </select>
              )}
            </div>

            {batchItems.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
                {batchItems.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '6px 10px',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-bright)', width: 24 }}>
                      #{idx + 1}
                    </span>
                    <img
                      src={item.previewUrl}
                      alt={item.title}
                      style={{ width: 64, height: 36, objectFit: 'cover', borderRadius: 4, flexShrink: 0 }}
                    />
                    <input
                      className="wb-input"
                      style={{ flex: 1, padding: '4px 8px', fontSize: 12.5 }}
                      value={item.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBatchItems((prev) => prev.map((x, i) => (i === idx ? { ...x, title: val } : x)));
                      }}
                    />
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '3px 7px', fontSize: 11.5 }}
                      disabled={idx === 0}
                      onClick={() => moveBatchItem(idx, -1)}
                      title="上移"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '3px 7px', fontSize: 11.5 }}
                      disabled={idx === batchItems.length - 1}
                      onClick={() => moveBatchItem(idx, 1)}
                      title="下移"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '3px 7px', color: 'var(--danger)' }}
                      onClick={() => removeBatchItem(idx)}
                      title="移除"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="wb-btn" onClick={closeBatchModal} disabled={batchSubmitting}>
                取消
              </button>
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                onClick={handleBatchInsert}
                disabled={batchItems.length === 0 || batchSubmitting}
              >
                {batchSubmitting ? <Loader2 size={14} className="spin" /> : <ImageIcon size={14} />}
                {batchSubmitting
                  ? '上傳並建立分鏡中...'
                  : `一鍵產生 ${batchMode === 'sequence' ? Math.ceil(batchItems.length / 5) : batchItems.length} 幕分鏡`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
