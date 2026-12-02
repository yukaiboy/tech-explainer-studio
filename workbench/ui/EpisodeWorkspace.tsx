import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import {
  Check,
  ChevronDown,
  Download,
  Film,
  FolderOpen,
  Loader2,
  Mic,
  Palette,
  Play,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Upload,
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
import { PreviewSettingsPanel } from './PreviewSettingsPanel';
import { AiEngineConfig, EpisodeDetailResponse, RenderQualityPreset } from './types';
import { ActiveWavRecorder, startWavRecording } from './wavRecorder';
import { CATALOG_BY_TYPE, convertVisualBlock } from './visualCatalog';
import { VisualBlockPickerModal } from './VisualBlockPickerModal';
import { VisualBlockEditor } from './VisualBlockEditor';

interface EpisodeWorkspaceProps {
  detail: EpisodeDetailResponse;
  defaultTheme: ThemeName;
  defaultChannelName: string;
  aiConfig: AiEngineConfig | null;
  onRefresh: () => Promise<void>;
}

/** 比對字幕與旁白時只看文字本身（去除空白與標點），與後端 build_audio 的 _text_key 一致 */
const textKey = (s: string): string => s.replace(/[\s\p{P}\p{S}]/gu, '');

/** 依實際執行的引擎（job.runner 或目前 AI 設定的 provider）顯示名稱，避免寫死成 Antigravity */
const describeEngine = (runner: string | undefined, aiConfig: AiEngineConfig | null): string => {
  switch (runner) {
    case 'openai_compat':
      return `自訂 API（${aiConfig?.openaiModel || '未設定模型'}）`;
    case 'local':
      return `本機 AI（${aiConfig?.localModel || '未設定模型'}）`;
    case 'gemini':
      return `Gemini（${aiConfig?.geminiModel || '未設定模型'}）`;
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

  // 視覺積木挑選器彈窗與單幕 AI 重寫狀態
  const [pickerBeatIndex, setPickerBeatIndex] = useState<number | null>(null);
  const [regeneratingBeatId, setRegeneratingBeatId] = useState<string | null>(null);
  const [dismissedRenderIds, setDismissedRenderIds] = useState<string[]>([]);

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

  // AI 自然語言修改指令
  const [reviseInput, setReviseInput] = useState('');
  const [reviseModel, setReviseModel] = useState<'flash' | 'pro'>('flash');
  const [submittingRevise, setSubmittingRevise] = useState(false);

  // 單段真人錄音狀態
  const [recordingBeatId, setRecordingBeatId] = useState<string | null>(null);
  const [recordSec, setRecordSec] = useState(0);
  const recorderRef = useRef<ActiveWavRecorder | null>(null);
  const [uploadingAudioBeatId, setUploadingAudioBeatId] = useState<string | null>(null);

  // 渲染請求狀態與畫質壓縮預設
  const [qualityPreset, setQualityPreset] = useState<RenderQualityPreset>('high');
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

  /** 0 Token 一鍵將該幕最新「口播台詞」同步拆分至雙行字幕，並更新投影片主文字欄位 */
  const handleSyncNarrationToSlide = (beatIdx: number) => {
    if (!draftScript) return;
    const beat = draftScript.beats[beatIdx];
    const clean = (beat.narration || '').trim();
    if (!clean) return;

    // 此幕已有手動編輯的標題、副標題或字幕時，先跳出確認，避免被旁白直接蓋掉；全部空白則直接填入
    const existingVis = beat.visual as Record<string, any>;
    const existingTexts = [
      ...['quote', 'author', 'headline', 'subheadline', 'heading', 'title', 'subtitle', 'pageTitle', 'appTitle', 'centerTitle', 'rootTitle', 'effectTitle'].map((k) => existingVis[k]),
      ...(beat.subtitleLines || []),
    ];
    const hasExistingText = existingTexts.some((v) => typeof v === 'string' && v.trim());
    if (hasExistingText && !window.confirm('此幕已有投影片標題／副標題或底部字幕，同步台詞將會覆寫，確定要繼續嗎？')) return;

    const clauses = clean
      .split(/[，。！？；：]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    let nextSubs: string[];
    if (clean.length <= 22) {
      nextSubs = [clean];
    } else if (clauses.length >= 2) {
      const mid = Math.ceil(clauses.length / 2);
      nextSubs = [clauses.slice(0, mid).join('，'), clauses.slice(mid).join('，')];
    } else {
      const half = Math.ceil(clean.length / 2);
      nextSubs = [clean.slice(0, half), clean.slice(half)];
    }

    const mainHeadline = clauses[0] || clean.slice(0, 22);
    const subText = clauses.slice(1).join('，') || '';
    const anyVis = { ...(beat.visual as Record<string, any>) };

    if ('quote' in anyVis) {
      anyVis.quote = clean;
      if ('author' in anyVis && subText) anyVis.author = subText.slice(0, 24);
    } else if ('headline' in anyVis) {
      anyVis.headline = mainHeadline;
      if ('subheadline' in anyVis) anyVis.subheadline = subText;
    } else if ('heading' in anyVis) {
      anyVis.heading = mainHeadline;
    } else if ('title' in anyVis) {
      anyVis.title = mainHeadline;
      if ('subtitle' in anyVis) anyVis.subtitle = subText;
    } else if ('pageTitle' in anyVis) {
      anyVis.pageTitle = mainHeadline;
    } else if ('appTitle' in anyVis) {
      anyVis.appTitle = mainHeadline;
    } else if ('centerTitle' in anyVis) {
      anyVis.centerTitle = mainHeadline;
    } else if ('rootTitle' in anyVis) {
      anyVis.rootTitle = mainHeadline;
    } else if ('effectTitle' in anyVis) {
      anyVis.effectTitle = mainHeadline;
    }

    updateBeatVisualField(beatIdx, {
      visual: anyVis as VisualBlockSpec,
      subtitleLines: nextSubs,
    });
    showToast('🔄 已將台詞同步帶入此幕「投影片標題／金句」與「底部雙行字幕」！');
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
    if (!reviseInput.trim()) return;
    setSubmittingRevise(true);
    try {
      const resp = await fetch(`/api/episodes/${detail.episodeId}/revise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: reviseInput, model: reviseModel }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      setReviseInput('');
      await onRefresh();
      showToast(`✨ 已派發 ${describeEngine(aiConfig?.provider, aiConfig)} 修改單集，完成後將自動刷新！`);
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
          themeName,
          channelName,
          showProgressBar,
          enableVoiceover,
          enableSfx,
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
            <select
              className="wb-select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
              value={draftScript.voice || 'zh-TW-HsiaoChenNeural'}
              onChange={(e) => {
                audioEditSeqRef.current += 1;
                setDraftScript({ ...draftScript, voice: e.target.value });
                setIsAudioDirty(true);
              }}
            >
              <option value="zh-TW-HsiaoChenNeural">語音：曉臻 HsiaoChen</option>
              <option value="zh-TW-HsiaoYuNeural">語音：曉雨 HsiaoYu</option>
            </select>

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
          {draftScript.beats.map((beat, idx) => {
            const compiled = compiledBeatMap.get(beat.id);
            const sec = compiled
              ? (compiled.durationInFrames / (detail.timeline?.fps || 30)).toFixed(1)
              : null;
            const customFile = detail.customAudioBeats[beat.id];
            const isRecThis = recordingBeatId === beat.id;
            const isUploadingThis = uploadingAudioBeatId === beat.id;

            return (
              <div
                key={beat.id}
                className="wb-card"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                {/* 分鏡標頭：點擊編號跳轉播放器，點擊積木膠囊打開 27 種縮圖選單 */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      onClick={() => {
                        if (compiled && playerRef.current) {
                          playerRef.current.seekTo(compiled.startFrame);
                        }
                      }}
                      style={{
                        padding: '3px 8px',
                        borderRadius: 6,
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-bright)',
                        fontWeight: 800,
                        fontSize: 12,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        cursor: 'pointer',
                      }}
                      title="點擊跳轉播放器至此幕"
                    >
                      <Play size={10} />
                      #{idx + 1} {beat.id}
                    </span>

                    {/* 轉場運鏡選擇下拉選單（預設依分鏡序自動輪替） */}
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
                        padding: '2px 7px',
                        fontSize: 11.5,
                        height: 24,
                        width: 'auto',
                      }}
                    >
                      <option value="">🎞️ 自動輪替轉場</option>
                      <option value="fade">淡入淡出 (fade)</option>
                      <option value="zoom-in">推進縮放 (zoom-in)</option>
                      <option value="slide-left">橫移切入 (slide-left)</option>
                      <option value="slide-up">上滑浮現 (slide-up)</option>
                      <option value="blur-dissolve">柔焦溶鏡 (blur-dissolve)</option>
                      <option value="none">無微動態 (none)</option>
                    </select>

                    {/* 單幕積木整體縮放控制（75% ～ 140%，預設 100%） */}
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                      }}
                      title="調整此幕積木與文字的整體縮放比例（75% ～ 140%）"
                    >
                      🔍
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
                        style={{ width: 54, padding: '2px 5px', fontSize: 11.5, height: 24 }}
                      />
                      %
                      <datalist id="wb-scale-presets">
                        <option value="85" />
                        <option value="100" />
                        <option value="110" />
                        <option value="120" />
                        <option value="130" />
                      </datalist>
                    </label>

                    {/* 單幕純字體大小倍率（75% ～ 150%，不縮放卡片外框） */}
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                      }}
                      title="僅調整此幕積木內的文字字體大小（75% ～ 150%，不縮放卡片外框與圖示）"
                    >
                      🔤
                      <input
                        type="number"
                        className="wb-input"
                        list="wb-font-scale-presets"
                        min={75}
                        max={150}
                        step={5}
                        value={Math.round((beat.fontScale ?? 1) * 100)}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          const pct = Number.isNaN(raw) ? 100 : Math.max(75, Math.min(150, raw));
                          updateBeatVisualField(idx, {
                            fontScale: pct === 100 ? undefined : Number((pct / 100).toFixed(2)),
                          });
                        }}
                        style={{ width: 54, padding: '2px 5px', fontSize: 11.5, height: 24 }}
                      />
                      %
                      <datalist id="wb-font-scale-presets">
                        <option value="85" />
                        <option value="100" />
                        <option value="115" />
                        <option value="125" />
                        <option value="140" />
                      </datalist>
                    </label>

                    {/* 可點擊的 UI 視覺積木選擇膠囊 */}
                    <button
                      type="button"
                      onClick={() => {
                        if (compiled && playerRef.current) {
                          playerRef.current.seekTo(compiled.startFrame + 35);
                        }
                        setPickerBeatIndex(idx);
                      }}
                      style={{
                        padding: '3px 9px',
                        borderRadius: 6,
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
                      title="點擊更換此幕的 2D 動態 UI 積木（共 52 種）"
                    >
                      <Palette size={12} style={{ color: 'var(--accent-bright)' }} />
                      <span>{CATALOG_BY_TYPE[beat.visual.type]?.label || beat.visual.type}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--text-muted)' }}>
                        ({beat.visual.type})
                      </span>
                      <ChevronDown size={12} style={{ color: 'var(--accent-bright)' }} />
                    </button>

                    {/* 單幕 AI 畫面重寫按鈕 */}
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '2px 8px', fontSize: 11.5 }}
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

                    {beat.chapter && (
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          background: 'rgba(56, 189, 248, 0.14)',
                          color: '#7dd3fc',
                          fontSize: 11.5,
                        }}
                      >
                        章節 {beat.chapter.badgeText}：{beat.chapter.title}
                      </span>
                    )}
                  </div>

                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {sec ? `${sec}s` : ''}
                  </span>
                </div>

                {/* 口播旁白編輯框（清楚標示用途並提供一鍵同步至投影片＆字幕） */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                      🎙️ 口播旁白台詞（決定配音念法，改完請點上方「儲存並重算語音」）
                    </span>
                    <button
                      type="button"
                      className="wb-pill"
                      style={{ padding: '2px 9px', fontSize: 11 }}
                      onClick={() => handleSyncNarrationToSlide(idx)}
                      title="將上方旁白文字一鍵帶入下方的投影片畫面與底部字幕（0 Token）"
                    >
                      ⤵ 同步台詞至投影片與字幕
                    </button>
                  </div>
                  <textarea
                    className="wb-textarea"
                    rows={2}
                    value={beat.narration}
                    onChange={(e) => updateBeatAudioField(idx, { narration: e.target.value })}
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
                    onChange={(nextVis) => updateBeatVisualField(idx, { visual: nextVis })}
                  />
                </details>

                {/* 字幕分行與高亮關鍵字微調 */}
                <details>
                  <summary style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}>
                    微調雙行字幕與高亮關鍵字（{(beat.highlights || []).join('、') || '無高亮'}）
                  </summary>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 8 }}>
                    <textarea
                      className="wb-textarea"
                      rows={2}
                      placeholder="字幕需與旁白文字相同，只調整換行（建議每行不超過 24 字）"
                      value={(beat.subtitleLines || []).join('\n')}
                      onChange={(e) =>
                        updateBeatVisualField(idx, {
                          subtitleLines: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      style={{ fontSize: 12.5, padding: '7px 10px' }}
                    />
                    {textKey((beat.subtitleLines || []).join('')) !== textKey(beat.narration) && (
                      <span style={{ fontSize: 11.5, color: 'var(--warning)' }}>
                        ⚠️ 字幕文字與旁白不一致，儲存並重算時會改以旁白自動切行
                      </span>
                    )}
                    <input
                      className="wb-input"
                      placeholder="高亮關鍵字（以頓號或逗號分隔）"
                      value={(beat.highlights || []).join('、')}
                      onChange={(e) =>
                        updateBeatVisualField(idx, {
                          highlights: e.target.value
                            .split(/[、,，]+/)
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      style={{ fontSize: 12.5, padding: '7px 10px' }}
                    />
                  </div>
                </details>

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
            );
          })}
        </div>

        {/* 底部固定：AI 自然語言修改單集框 */}
        <div
          className="wb-card"
          style={{
            padding: '11px 14px',
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            borderColor: 'rgba(255, 167, 38, 0.35)',
          }}
        >
          <Sparkles size={16} style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
          <input
            className="wb-input"
            placeholder="對本集下修改指令（如：把第 2 幕換成對比圖、縮短結尾台詞）..."
            value={reviseInput}
            onChange={(e) => setReviseInput(e.target.value)}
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
            disabled={submittingRevise || !reviseInput.trim()}
          >
            {submittingRevise ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
            AI 修改
          </button>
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
              channelName={channelName}
              onChannelNameChange={setChannelName}
            />
          </div>
        </div>

        {/* 渲染與成品輸出面板 */}
        <div className="wb-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, fontSize: 14.5 }}>🎬 MP4 渲染與字幕匯出</span>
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
    </div>
  );
};
