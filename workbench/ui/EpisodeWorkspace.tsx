import React, { useEffect, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import {
  Check,
  Download,
  Film,
  FolderOpen,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import { EpisodePlayer } from '../../src/components/EpisodePlayer';
import { EpisodeScriptInput, ScriptBeatInput } from '../../src/types/episode';
import { ThemeName } from '../../src/theme/tokens';
import { EpisodeDetailResponse } from './types';
import { ActiveWavRecorder, startWavRecording } from './wavRecorder';

interface EpisodeWorkspaceProps {
  detail: EpisodeDetailResponse;
  defaultTheme: ThemeName;
  defaultChannelName: string;
  onRefresh: () => Promise<void>;
}

export const EpisodeWorkspace: React.FC<EpisodeWorkspaceProps> = ({
  detail,
  defaultTheme,
  defaultChannelName,
  onRefresh,
}) => {
  const playerRef = useRef<PlayerRef | null>(null);
  const [draftScript, setDraftScript] = useState<EpisodeScriptInput | null>(detail.script);
  const [isDirty, setIsDirty] = useState(false);
  const [savingScript, setSavingScript] = useState(false);

  // 播放器即時預覽外觀控制
  const [themeName, setThemeName] = useState<ThemeName>(
    detail.job?.themeName || defaultTheme || 'amber'
  );
  const [channelName, setChannelName] = useState<string>(
    detail.job?.channelName || defaultChannelName || 'YuKai AI影片'
  );
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showBranding, setShowBranding] = useState(true);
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

  // 渲染請求狀態
  const [startingRender, setStartingRender] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  // 當切換不同單集，或非髒狀態下後端更新了劇本（例如 AI 修改完成），自動同步草稿
  useEffect(() => {
    setDraftScript(detail.script);
    setIsDirty(false);
    if (detail.job?.themeName) setThemeName(detail.job.themeName);
    if (detail.job?.channelName) setChannelName(detail.job.channelName);
  }, [detail.episodeId, detail.audioVersion]);

  useEffect(() => {
    if (!isDirty && detail.script) {
      setDraftScript(detail.script);
    }
  }, [detail.script, isDirty]);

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

  const updateBeat = (index: number, patch: Partial<ScriptBeatInput>) => {
    if (!draftScript) return;
    const nextBeats = [...draftScript.beats];
    nextBeats[index] = { ...nextBeats[index], ...patch };
    setDraftScript({ ...draftScript, beats: nextBeats });
    setIsDirty(true);
  };

  const handleSaveAndRebuild = async () => {
    if (!draftScript) return;
    setSavingScript(true);
    try {
      const resp = await fetch(`/api/episodes/${detail.episodeId}/script`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: draftScript, forceAllVoices: false }),
      });
      if (!resp.ok) throw new Error(await resp.text());
      setIsDirty(false);
      await onRefresh();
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
      showToast('✨ 已派發 Antigravity 修改單集，完成後將自動刷新！');
    } catch (err: any) {
      alert(`派發修改失敗：${err?.message || err}`);
    } finally {
      setSubmittingRevise(false);
    }
  };

  const handleTriggerRender = async (variant: 'full' | 'clean') => {
    setStartingRender(variant);
    try {
      const resp = await fetch(`/api/episodes/${detail.episodeId}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variant,
          themeName,
          channelName,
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
    await fetch('/api/open-path', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
  };

  const isAgentRunning = detail.job?.runState === 'RUN_STATE_RUNNING';
  const runningRenders = detail.renders.filter((r) => r.status === 'running');
  const compiledBeatMap = new Map(
    (detail.timeline?.beats || []).map((b) => [b.id, b])
  );

  // 若劇本與時間軸尚在由 Antigravity 初次產製中
  if (!detail.timeline || !draftScript) {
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
            borderColor: 'var(--border-accent)',
          }}
        >
          <Loader2 size={42} className="spin" style={{ color: 'var(--accent-bright)' }} />
          <h2 style={{ margin: 0, fontSize: 22 }}>
            Antigravity 正在為 `{detail.episodeId}` 撰寫分鏡劇本與合成台灣繁中語音...
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 14, maxWidth: 560, lineHeight: 1.6 }}>
            代理正自動消化你掛載的來源素材、規劃 2D 動態圖解積木，並執行 <code>build_audio.py</code> 對齊毫秒時間軸。完成瞬間此畫面將自動切換為 16:9 即時預覽工作台！
          </p>
          {detail.job?.summary && (
            <div
              style={{
                padding: '8px 14px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                color: 'var(--accent-bright)',
                fontSize: 13,
              }}
            >
              目前進度摘要：{detail.job.summary}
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
                setDraftScript({ ...draftScript, title: e.target.value });
                setIsDirty(true);
              }}
              style={{ fontWeight: 700, fontSize: 15, flex: 1 }}
            />
            <button
              className={`wb-btn ${isDirty ? 'wb-btn-primary' : ''}`}
              onClick={handleSaveAndRebuild}
              disabled={savingScript}
              style={{ whiteSpace: 'nowrap' }}
            >
              {savingScript ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
              {savingScript ? '合成時間軸中...' : isDirty ? '儲存並重算語音 *' : '重算時間軸'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 12.5 }}>
            <select
              className="wb-select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
              value={draftScript.voice || 'zh-TW-HsiaoChenNeural'}
              onChange={(e) => {
                setDraftScript({ ...draftScript, voice: e.target.value });
                setIsDirty(true);
              }}
            >
              <option value="zh-TW-HsiaoChenNeural">語音：曉臻 HsiaoChen</option>
              <option value="zh-TW-HsiaoYuNeural">語音：曉雨 HsiaoYu</option>
            </select>

            <select
              className="wb-select"
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12.5 }}
              value={draftScript.rate || '+10%'}
              onChange={(e) => {
                setDraftScript({ ...draftScript, rate: e.target.value });
                setIsDirty(true);
              }}
            >
              <option value="+0%">語速 +0%</option>
              <option value="+8%">語速 +8%</option>
              <option value="+10%">語速 +10%</option>
              <option value="+12%">語速 +12%</option>
              <option value="+15%">語速 +15%</option>
            </select>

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
              Antigravity 正在背景修改此單集，完成後將自動載入最新劇本與時間軸...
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
                {/* 分鏡標頭：點擊直接跳轉右側播放器影格 */}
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
                    onClick={() => {
                      if (compiled && playerRef.current) {
                        playerRef.current.seekTo(compiled.startFrame);
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      cursor: 'pointer',
                    }}
                    title="點擊跳轉播放器至此幕"
                  >
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-bright)',
                        fontWeight: 800,
                        fontSize: 12,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Play size={10} />
                      #{idx + 1} {beat.id}
                    </span>

                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: 6,
                        background: 'rgba(255,255,255,0.06)',
                        color: 'var(--text-secondary)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11.5,
                      }}
                    >
                      {beat.visual.type}
                    </span>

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

                {/* 口播旁白編輯框 */}
                <textarea
                  className="wb-textarea"
                  rows={2}
                  value={beat.narration}
                  onChange={(e) => updateBeat(idx, { narration: e.target.value })}
                  style={{ fontSize: 13.5, lineHeight: 1.55, padding: '8px 10px' }}
                />

                {/* 字幕分行與高亮關鍵字微調 */}
                <details>
                  <summary style={{ fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}>
                    微調雙行字幕與高亮關鍵字（{(beat.highlights || []).join('、') || '無高亮'}）
                  </summary>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 8 }}>
                    <textarea
                      className="wb-textarea"
                      rows={2}
                      placeholder="每行對應一幕動態字幕（建議 2 行內，每行不超過 24 字）"
                      value={(beat.subtitleLines || []).join('\n')}
                      onChange={(e) =>
                        updateBeat(idx, {
                          subtitleLines: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      style={{ fontSize: 12.5, padding: '7px 10px' }}
                    />
                    <input
                      className="wb-input"
                      placeholder="高亮關鍵字（以頓號或逗號分隔）"
                      value={(beat.highlights || []).join('、')}
                      onChange={(e) =>
                        updateBeat(idx, {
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
                timeline: detail.timeline,
                themeName,
                channelName,
                showSubtitles,
                showBranding,
                enableVoiceover,
                enableSfx,
              }}
              durationInFrames={Math.max(1, detail.timeline.totalFrames)}
              fps={detail.timeline.fps || 30}
              compositionWidth={1920}
              compositionHeight={1080}
              style={{ width: '100%', height: '100%' }}
              controls
              acknowledgeRemotionLicense
            />
          </div>

          {/* 播放器下方即時外觀開關列 */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              {(['amber', 'cyber', 'emerald'] as ThemeName[]).map((t) => (
                <button
                  key={t}
                  className={`wb-pill ${themeName === t ? 'selected' : ''}`}
                  onClick={() => setThemeName(t)}
                >
                  {t === 'amber' ? '🟠 暖橘' : t === 'cyber' ? '🔵 電光藍' : '🟢 駭客綠'}
                </button>
              ))}
              <button
                className={`wb-pill ${showSubtitles ? 'selected' : ''}`}
                onClick={() => setShowSubtitles((v) => !v)}
              >
                字幕 {showSubtitles ? 'ON' : 'OFF'}
              </button>
              <button
                className={`wb-pill ${showBranding ? 'selected' : ''}`}
                onClick={() => setShowBranding((v) => !v)}
              >
                角標 {showBranding ? 'ON' : 'OFF'}
              </button>
              <button
                className={`wb-pill ${enableSfx ? 'selected' : ''}`}
                onClick={() => setEnableSfx((v) => !v)}
              >
                音效 {enableSfx ? 'ON' : 'OFF'}
              </button>
            </div>

            <input
              className="wb-input"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="頻道浮水印名稱"
              style={{ width: 155, padding: '6px 10px', fontSize: 12.5 }}
            />
          </div>
        </div>

        {/* 渲染與成品輸出面板 */}
        <div className="wb-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700, fontSize: 14.5 }}>🎬 1080p MP4 渲染與字幕匯出</span>
            <button
              className="wb-btn"
              style={{ padding: '6px 11px', fontSize: 12.5 }}
              onClick={() => handleOpenFolder(detail.outputs.fullMp4Rel || 'out')}
            >
              <FolderOpen size={14} />
              開啟 out 資料夾
            </button>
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
              渲染乾淨無字幕版（供剪映／PR）
            </button>
          </div>

          {/* 進行中或近期渲染進度條 */}
          {detail.renders.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {detail.renders.slice(-2).map((r) => (
                <div
                  key={r.renderId}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'rgba(0,0,0,0.32)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                    <span style={{ fontWeight: 700 }}>
                      {r.variant === 'clean' ? '乾淨無字幕版' : '標準完整版'} ({r.outRel})
                    </span>
                    <span
                      style={{
                        color:
                          r.status === 'done'
                            ? 'var(--success)'
                            : r.status === 'failed'
                              ? 'var(--danger)'
                              : 'var(--accent-bright)',
                      }}
                    >
                      {r.status === 'done'
                        ? '✅ 渲染完成'
                        : r.status === 'failed'
                          ? '❌ 渲染失敗'
                          : `${r.progress}%`}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6,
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
                            : 'linear-gradient(90deg, #ff9800, #ffb74d)',
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </div>
                  <div
                    style={{
                      fontSize: 11.5,
                      color: 'var(--text-muted)',
                      fontFamily: 'var(--font-mono)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {r.error || r.lastLine}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 已產出的成品下載捷徑 */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
            {detail.outputs.fullMp4 && (
              <a
                href={detail.outputs.fullMp4}
                download
                className="wb-btn"
                style={{ borderColor: 'rgba(74, 222, 128, 0.4)', color: 'var(--success)' }}
              >
                <Check size={14} />
                下載完整版 MP4
              </a>
            )}
            {detail.outputs.cleanMp4 && (
              <a href={detail.outputs.cleanMp4} download className="wb-btn">
                <Download size={14} />
                下載乾淨無字幕 MP4
              </a>
            )}
            {detail.outputs.srt && (
              <a href={detail.outputs.srt} download className="wb-btn">
                <Download size={14} />
                下載 .SRT 時間軸字幕
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
