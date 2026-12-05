import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileText,
  Globe,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Plus,
  Rocket,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Youtube,
} from 'lucide-react';
import { AiEngineConfig, INNOLUX_TTS_VOICES, StagedSource, WorkbenchPreferences } from './types';
import { THEME_OPTIONS } from '../../src/theme/tokens';
import { SourceDrawerModal } from './SourceDrawerModal';

export interface ComposerDraftPayload {
  key: number;
  prompt: string;
  episodeId: string;
}

interface QuickComposerProps {
  sources: StagedSource[];
  prefs: WorkbenchPreferences;
  aiConfig?: AiEngineConfig | null;
  initialDraft?: ComposerDraftPayload | null;
  onChangePrefs: (next: WorkbenchPreferences) => void;
  onAddUrl: (urlText: string) => Promise<void>;
  onAddText: (title: string, content: string) => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
  onUpdateSource: (
    id: string,
    updates: Partial<Pick<StagedSource, 'title' | 'content' | 'enabled'>>
  ) => Promise<void>;
  onDeleteSource: (id: string) => Promise<void>;
  onClearSources: () => Promise<void>;
  onSubmitJob: (
    prompt: string,
    customEpisodeId: string,
    overwriteExisting: boolean
  ) => Promise<void>;
  onCreateFromTemplate?: (title: string, customEpisodeId: string) => Promise<void>;
}

export const QuickComposer: React.FC<QuickComposerProps> = ({
  sources,
  prefs,
  aiConfig,
  initialDraft,
  onChangePrefs,
  onAddUrl,
  onAddText,
  onUploadFiles,
  onUpdateSource,
  onDeleteSource,
  onClearSources,
  onSubmitJob,
  onCreateFromTemplate,
}) => {
  const [prompt, setPrompt] = useState(initialDraft?.prompt ?? '');
  const [customEpisodeId, setCustomEpisodeId] = useState(initialDraft?.episodeId ?? '');
  const [urlInput, setUrlInput] = useState('');
  const [showUrlBar, setShowUrlBar] = useState(false);
  const [showTextModal, setShowTextModal] = useState(false);
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [showAdvancedBar, setShowAdvancedBar] = useState(Boolean(initialDraft?.episodeId));
  const [inspectSource, setInspectSource] = useState<StagedSource | null>(null);
  const [ingestingLabel, setIngestingLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 當從側邊欄點擊「重新編輯條件」回填舊任務時，同步預填 Prompt 與原單集 ID
  useEffect(() => {
    if (!initialDraft) return;
    setPrompt(initialDraft.prompt);
    setCustomEpisodeId(initialDraft.episodeId);
    if (initialDraft.episodeId) {
      setShowAdvancedBar(true);
    }
    setErrorMsg('');
  }, [initialDraft]);

  // 支援全頁 Ctrl+V 直接貼上截圖
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            const ext = item.type.split('/')[1] || 'png';
            const named = new File([f], `screenshot-${Date.now()}.${ext}`, {
              type: item.type,
            });
            imageFiles.push(named);
          }
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        setIngestingLabel('正在讀取剪貼簿截圖...');
        setErrorMsg('');
        try {
          await onUploadFiles(imageFiles);
        } catch (err: any) {
          setErrorMsg(err?.message || '貼上截圖失敗');
        } finally {
          setIngestingLabel('');
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [onUploadFiles]);

  const handleUrlSubmit = async () => {
    if (!urlInput.trim()) return;
    setIngestingLabel('正在抓取網址／YouTube 內容...');
    setErrorMsg('');
    try {
      await onAddUrl(urlInput);
      setUrlInput('');
      setShowUrlBar(false);
    } catch (err: any) {
      setErrorMsg(err?.message || '解析網址失敗');
    } finally {
      setIngestingLabel('');
    }
  };

  const handleTextSubmit = async () => {
    if (!textBody.trim()) return;
    setIngestingLabel('正在建立文字來源卡...');
    setErrorMsg('');
    try {
      await onAddText(textTitle, textBody);
      setTextTitle('');
      setTextBody('');
      setShowTextModal(false);
    } catch (err: any) {
      setErrorMsg(err?.message || '新增文字失敗');
    } finally {
      setIngestingLabel('');
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIngestingLabel(`正在解析 ${files.length} 個檔案...`);
    setErrorMsg('');
    try {
      await onUploadFiles(Array.from(files));
    } catch (err: any) {
      setErrorMsg(err?.message || '檔案上傳解析失敗');
    } finally {
      setIngestingLabel('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLaunch = async () => {
    const enabledCount = sources.filter((s) => s.enabled).length;
    if (!prompt.trim() && enabledCount === 0) {
      setErrorMsg('請輸入影片需求描述，或至少掛載一項參考來源！');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const shouldOverwrite =
        Boolean(initialDraft?.episodeId) &&
        customEpisodeId.trim() === initialDraft?.episodeId;
      await onSubmitJob(prompt, customEpisodeId, shouldOverwrite);
      setPrompt('');
      setCustomEpisodeId('');
    } catch (err: any) {
      setErrorMsg(err?.message || '發起製片任務失敗');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTemplateLaunch = async () => {
    if (!onCreateFromTemplate) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const title = prompt.trim().split(/\r?\n/)[0].slice(0, 28) || '功能實戰教學';
      await onCreateFromTemplate(title, customEpisodeId);
      setPrompt('');
      setCustomEpisodeId('');
    } catch (err: any) {
      setErrorMsg(err?.message || '建立教學骨架單集失敗');
    } finally {
      setSubmitting(false);
    }
  };

  const enabledSources = sources.filter((s) => s.enabled);

  const renderSourceIcon = (kind: StagedSource['kind']) => {
    switch (kind) {
      case 'youtube':
        return <Youtube size={14} style={{ color: '#ff5c77' }} />;
      case 'url':
        return <Globe size={14} style={{ color: '#38bdf8' }} />;
      case 'image':
        return <ImageIcon size={14} style={{ color: '#c084fc' }} />;
      case 'text':
        return <ClipboardPaste size={14} style={{ color: '#4ade80' }} />;
      default:
        return <FileText size={14} style={{ color: '#ffb74d' }} />;
    }
  };

  return (
    <div
      style={{
        maxWidth: 960,
        margin: '0 auto',
        padding: '32px 28px 56px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}
    >
      {/* 1. 精簡標題區 */}
      <div style={{ textAlign: 'center', marginBottom: 2 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '4px 13px',
            borderRadius: 999,
            background: 'var(--accent-soft)',
            border: '1px solid var(--border-accent)',
            color: 'var(--accent-bright)',
            fontSize: 12,
            fontWeight: 700,
            marginBottom: 10,
          }}
        >
          <Sparkles size={13} />
          Audio-First · 91+1 種 2D 動態圖解製片台
        </div>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em' }}>
          今天想拆解什麼硬核主題？
        </h1>
        <p style={{ margin: '7px 0 0', color: 'var(--text-muted)', fontSize: 14 }}>
          輸入主題大綱，或直接拖入文件、貼上網址／YouTube／按{' '}
          <kbd
            style={{
              padding: '1px 6px',
              borderRadius: 5,
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.1)',
              fontSize: 11.5,
              fontFamily: 'var(--font-mono)',
            }}
          >
            Ctrl+V
          </kbd>{' '}
          貼入架構截圖，自動生成不重複動態分鏡與配音。
        </p>
      </div>

      {/* 2. 一體化創作輸入與參考來源艙 */}
      <div
        className="wb-card"
        style={{
          padding: 0,
          overflow: 'hidden',
          borderColor: 'rgba(255, 167, 38, 0.34)',
          boxShadow: '0 16px 44px rgba(0, 0, 0, 0.45)',
        }}
      >
        {/* 主題描述輸入框 */}
        <div style={{ padding: '16px 18px 12px' }}>
          <textarea
            className="wb-textarea"
            rows={4}
            placeholder="描述你想講解的主題、切入痛點或結構重點（例如：「用 USB-C 比喻解釋 MCP 協議，對比傳統 API 痛點，最後給出 3 個實戰場景」；若已掛載逐字稿可留空）..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            style={{
              fontSize: 15,
              lineHeight: 1.65,
              border: '1px solid rgba(255, 180, 90, 0.12)',
              background: 'rgba(8, 6, 4, 0.52)',
              borderRadius: 11,
              padding: '12px 14px',
              resize: 'vertical',
            }}
          />
        </div>

        {/* 整合式來源掛載工具列 */}
        <div
          style={{
            padding: '11px 18px',
            background: 'rgba(0, 0, 0, 0.28)',
            borderTop: '1px solid rgba(255, 180, 90, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <Paperclip size={14} style={{ color: 'var(--accent-bright)' }} />
            <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>參考素材</span>
            {sources.length > 0 ? (
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-bright)',
                  fontSize: 11.5,
                  fontWeight: 700,
                }}
              >
                已啟用 {enabledSources.length} / {sources.length} 項
              </span>
            ) : (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                （選填 · 可直接拖曳 PDF / Word / MD / 圖片至此視窗）
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="wb-btn"
              style={{ padding: '6px 11px', fontSize: 12.5 }}
              onClick={() => setShowUrlBar((v) => !v)}
            >
              <Globe size={14} style={{ color: '#38bdf8' }} />
              網址 / YouTube
            </button>
            <button
              type="button"
              className="wb-btn"
              style={{ padding: '6px 11px', fontSize: 12.5 }}
              onClick={() => setShowTextModal(true)}
            >
              <ClipboardPaste size={14} style={{ color: '#4ade80' }} />
              貼上長文 / 逐字稿
            </button>
            <button
              type="button"
              className="wb-btn"
              style={{ padding: '6px 11px', fontSize: 12.5 }}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} style={{ color: '#ffb74d' }} />
              上傳文件 / 圖片
            </button>
            {sources.length > 0 && (
              <button
                type="button"
                className="wb-btn"
                onClick={onClearSources}
                title="清空所有已掛載來源"
                style={{ padding: '6px 9px', color: 'var(--text-muted)' }}
              >
                <Trash2 size={13} />
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".md,.txt,.pdf,.docx,.pptx,.html,.htm,.json,.csv,.srt,.png,.jpg,.jpeg,.webp,.gif"
              style={{ display: 'none' }}
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
          </div>
        </div>

        {/* 動態展開：網址輸入列 ／ 擷取進度 ／ 已掛載來源卡片 */}
        {(showUrlBar || ingestingLabel || sources.length > 0) && (
          <div
            style={{
              padding: '12px 18px 15px',
              background: 'rgba(0, 0, 0, 0.18)',
              borderTop: '1px solid rgba(255, 255, 255, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {showUrlBar && (
              <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                <textarea
                  className="wb-textarea"
                  rows={2}
                  placeholder="貼上網頁文章 URL 或 YouTube 影片連結（支援多行一次貼入多個連結）..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleUrlSubmit();
                    }
                  }}
                  style={{ fontSize: 13.5, padding: '8px 11px' }}
                />
                <button
                  type="button"
                  className="wb-btn wb-btn-primary"
                  style={{ whiteSpace: 'nowrap', height: 38, padding: '0 14px', fontSize: 13 }}
                  onClick={handleUrlSubmit}
                  disabled={!!ingestingLabel || !urlInput.trim()}
                >
                  <Plus size={15} />
                  解析加入
                </button>
              </div>
            )}

            {ingestingLabel && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 9,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent-bright)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                <Loader2 size={15} className="spin" />
                {ingestingLabel}
              </div>
            )}

            {sources.length > 0 && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))',
                  gap: 9,
                }}
              >
                {sources.map((src) => (
                  <div
                    key={src.id}
                    onClick={() => setInspectSource(src)}
                    style={{
                      padding: '9px 12px',
                      borderRadius: 10,
                      background: src.enabled ? 'rgba(255, 255, 255, 0.04)' : 'rgba(255, 255, 255, 0.015)',
                      border: `1px solid ${src.enabled ? 'var(--border-subtle)' : 'rgba(255,255,255,0.05)'}`,
                      opacity: src.enabled ? 1 : 0.5,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <input
                        type="checkbox"
                        checked={src.enabled}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => onUpdateSource(src.id, { enabled: e.target.checked })}
                        style={{ accentColor: '#ff9800', cursor: 'pointer' }}
                      />
                      {renderSourceIcon(src.kind)}
                      <span
                        style={{
                          flex: 1,
                          fontWeight: 700,
                          fontSize: 13,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={src.title}
                      >
                        {src.title}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: 11.5,
                        color: 'var(--text-muted)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: src.status === 'ready' ? 'var(--success)' : 'var(--warning)',
                          }}
                        />
                        {src.status === 'ready' ? '已就緒' : '待代理補讀'}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {src.kind === 'image' ? '多模態圖片' : `${src.charCount.toLocaleString()} 字`}
                        {src.extractedImages && src.extractedImages.length > 0 && (
                          <span
                            style={{
                              color: 'var(--accent-bright)',
                              fontWeight: 600,
                            }}
                            title={`已自動萃取 ${src.extractedImages.length} 張視覺圖片供 AI 多模態參考`}
                          >
                            · 🖼 {src.extractedImages.length} 圖
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. 2x2 對齊式製片規格面板（徹底解決折行凌亂問題） */}
      <div className="wb-spec-grid">
        {/* 規格卡 1：80+1 種動態視覺積木傾向 */}
        <div className="wb-spec-card">
          <div className="wb-spec-title">
            <span>🎨 視覺積木傾向（80+1 種不重複）</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>VISUAL LAYOUT</span>
          </div>

          <div className="wb-seg-row" style={{ gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {(
              [
                ['mixed', '🎨 全自動豐富混搭'],
                ['data', '📊 偏重數據與看板'],
                ['arch', '🏗️ 偏重系統與程式碼'],
                ['mockup', '💬 偏重對話與介面'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`wb-seg-btn ${(prefs.visualStylePreset || 'mixed') === val ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, visualStylePreset: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 規格卡 2：口吻與推理等級 */}
        <div className="wb-spec-card">
          <div className="wb-spec-title">
            <span>🎙️ 講解口吻與推理模型</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>TONE &amp; MODEL</span>
          </div>

          <div className="wb-seg-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {(
              [
                ['popular', '💡 通俗科普'],
                ['hardcore', '🛠️ 硬核架構'],
                ['tutorial', '🧭 實戰教學'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`wb-seg-btn ${prefs.tonePreset === val ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, tonePreset: val })}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="wb-seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`wb-seg-btn ${prefs.model === 'flash' ? 'selected' : ''}`}
              onClick={() => onChangePrefs({ ...prefs, model: 'flash' })}
            >
              ⚡ Flash 極速生成
            </button>
            <button
              type="button"
              className={`wb-seg-btn ${prefs.model === 'pro' ? 'selected' : ''}`}
              onClick={() => onChangePrefs({ ...prefs, model: 'pro' })}
            >
              🧠 Pro 深度推理
            </button>
          </div>
        </div>

        {/* 規格卡 3：腳本處理與片長 */}
        <div className="wb-spec-card">
          <div className="wb-spec-title">
            <span>📝 腳本模式與目標片長</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>SCRIPT &amp; LENGTH</span>
          </div>

          <div className="wb-seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <button
              type="button"
              className={`wb-seg-btn ${prefs.sourceMode === 'rewrite' ? 'selected' : ''}`}
              onClick={() => onChangePrefs({ ...prefs, sourceMode: 'rewrite' })}
            >
              ✨ AI 統整改寫解說
            </button>
            <button
              type="button"
              className={`wb-seg-btn ${prefs.sourceMode === 'verbatim' ? 'selected' : ''}`}
              onClick={() => onChangePrefs({ ...prefs, sourceMode: 'verbatim' })}
            >
              📜 忠於原逐字稿
            </button>
          </div>

          <div className="wb-seg-row" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
            {(
              [
                ['auto', '⚡ 自動'],
                ['short', '⏱ 1~2m'],
                ['standard', '🎯 3~4m'],
                ['deep', '📚 5m+'],
                ['custom', '🎛 自訂'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`wb-seg-btn ${prefs.durationPreset === val ? 'selected' : ''}`}
                onClick={() =>
                  onChangePrefs({
                    ...prefs,
                    durationPreset: val,
                    customDurationSec: prefs.customDurationSec || 15,
                  })
                }
              >
                {label}
              </button>
            ))}
          </div>

          {prefs.durationPreset === 'custom' && (() => {
            const sec = Math.max(5, Math.min(600, Math.round(prefs.customDurationSec || 15)));
            const estBeats = Math.max(1, Math.round(sec / 8));
            const estChars = Math.round(sec * 4.2);
            return (
              <div className="wb-custom-duration-row">
                <div className="wb-custom-duration-input-wrap">
                  <span className="wb-custom-duration-label">目標秒數</span>
                  <input
                    type="number"
                    className="wb-custom-duration-input"
                    min={5}
                    max={600}
                    step={5}
                    value={prefs.customDurationSec ?? 15}
                    onChange={(e) => {
                      const raw = parseInt(e.target.value, 10);
                      onChangePrefs({
                        ...prefs,
                        customDurationSec: Number.isNaN(raw) ? 0 : raw,
                      });
                    }}
                    onBlur={() => {
                      const clamped = Math.max(
                        5,
                        Math.min(600, Math.round(prefs.customDurationSec || 15))
                      );
                      if (clamped !== prefs.customDurationSec) {
                        onChangePrefs({ ...prefs, customDurationSec: clamped });
                      }
                    }}
                  />
                  <span className="wb-custom-duration-unit">秒</span>
                </div>

                <div className="wb-custom-duration-presets">
                  {[10, 15, 30, 45].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`wb-mini-chip ${sec === s ? 'selected' : ''}`}
                      onClick={() => onChangePrefs({ ...prefs, customDurationSec: s })}
                    >
                      {s}s
                    </button>
                  ))}
                </div>

                <span className="wb-custom-duration-hint">
                  約 {estBeats} 幕 · ~{estChars} 字
                </span>
              </div>
            );
          })()}
        </div>

        {/* 規格卡 4：主題配色與台灣繁中配音 */}
        <div className="wb-spec-card">
          <div className="wb-spec-title">
            <span>🎧 主題色系與旁白配音</span>
            <button
              type="button"
              onClick={() => setShowAdvancedBar((v) => !v)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--accent-bright)',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              <Sliders size={11} />
              頻道／代號
              {showAdvancedBar ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          </div>

          <div className="wb-seg-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {THEME_OPTIONS.map(({ name, dotColor, shortLabel }) => (
              <button
                key={name}
                type="button"
                className={`wb-seg-btn ${prefs.themeName === name ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, themeName: name })}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: dotColor,
                    flexShrink: 0,
                  }}
                />
                {shortLabel}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.9fr', gap: 8 }}>
            {aiConfig?.ttsProvider === 'innolux_tts' ? (
              <select
                className="wb-select"
                style={{ padding: '7px 10px', fontSize: 12.5 }}
                value={
                  INNOLUX_TTS_VOICES.some(([vId]) => vId === prefs.voice)
                    ? prefs.voice
                    : aiConfig.innoluxTtsVoice || 'Kore'
                }
                onChange={(e) => onChangePrefs({ ...prefs, voice: e.target.value })}
              >
                {INNOLUX_TTS_VOICES.map(([vId, vLabel]) => (
                  <option key={vId} value={vId}>
                    INNOLUX 語音：{vLabel}
                  </option>
                ))}
              </select>
            ) : (
              <select
                className="wb-select"
                style={{ padding: '7px 10px', fontSize: 12.5 }}
                value={
                  prefs.voice === 'zh-TW-HsiaoYuNeural'
                    ? 'zh-TW-HsiaoYuNeural'
                    : 'zh-TW-HsiaoChenNeural'
                }
                onChange={(e) => onChangePrefs({ ...prefs, voice: e.target.value })}
              >
                <option value="zh-TW-HsiaoChenNeural">語音：曉臻（沉穩清晰）</option>
                <option value="zh-TW-HsiaoYuNeural">語音：曉雨（輕快親切）</option>
              </select>
            )}

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                color: 'var(--text-muted)',
                padding: '0 8px',
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.03)',
                border: '1px solid var(--border-subtle)',
              }}
              title="輸入語速增減百分比（-50 ～ +100，例如輸入 5 即為 +5%）"
            >
              語速
              <input
                type="number"
                className="wb-input"
                list="qc-rate-presets"
                min={-50}
                max={100}
                step={1}
                value={parseInt((prefs.rate || '+10%').replace(/[^\d+-]/g, ''), 10) || 0}
                onChange={(e) => {
                  const raw = parseInt(e.target.value, 10);
                  const pct = Number.isNaN(raw) ? 0 : Math.max(-50, Math.min(100, raw));
                  onChangePrefs({ ...prefs, rate: `${pct >= 0 ? '+' : ''}${pct}%` });
                }}
                style={{ width: 64, padding: '5px 6px', fontSize: 12.5, border: 'none', background: 'transparent' }}
              />
              %
              <datalist id="qc-rate-presets">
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
          </div>
        </div>
      </div>

      {/* 選用展開：頻道角標名稱與自訂單集英文 ID */}
      {showAdvancedBar && (
        <div
          className="wb-card"
          style={{
            padding: '13px 16px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 14,
            background: 'rgba(255, 255, 255, 0.02)',
          }}
        >
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
              右上角頻道浮水印名稱
            </label>
            <input
              className="wb-input"
              style={{ padding: '8px 11px', fontSize: 13 }}
              value={prefs.channelName}
              onChange={(e) => onChangePrefs({ ...prefs, channelName: e.target.value })}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
              自訂單集英文代號（選填，留空將自動編號）
            </label>
            <input
              className="wb-input"
              style={{ padding: '8px 11px', fontSize: 13 }}
              placeholder="例如 mcp-architecture"
              value={customEpisodeId}
              onChange={(e) => setCustomEpisodeId(e.target.value)}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: 'var(--danger-soft)',
            border: '1px solid rgba(255, 92, 119, 0.4)',
            color: '#ff8da1',
            fontSize: 13.5,
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* 4. 底部發射行動列 */}
      <div
        className="wb-card"
        style={{
          padding: '13px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 14,
          background: 'rgba(31, 22, 17, 0.72)',
        }}
      >
        <label
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            fontSize: 13.5,
            color: 'var(--text-secondary)',
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={prefs.autoRenderMp4}
            onChange={(e) => onChangePrefs({ ...prefs, autoRenderMp4: e.target.checked })}
            style={{ accentColor: '#ff9800', width: 16, height: 16, cursor: 'pointer' }}
          />
          <div>
            <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              全自動一條龍直出 MP4
            </div>
            <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
              未勾選則先產出「劇本＋語音即時預覽」，微調滿意後再一鍵渲染
            </div>
          </div>
        </label>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {onCreateFromTemplate && (
            <button
              type="button"
              className="wb-btn"
              style={{ padding: '12px 16px', fontSize: 13.5, borderRadius: 11 }}
              onClick={handleTemplateLaunch}
              disabled={submitting || !!ingestingLabel}
              title="不需等待 AI，直接用 6 幕標準教學骨架建立新單集並合成語音"
            >
              📋 教學骨架開拍（免 AI）
            </button>
          )}
          <button
            type="button"
            className="wb-btn wb-btn-primary"
            style={{ padding: '12px 26px', fontSize: 15, borderRadius: 11 }}
            onClick={handleLaunch}
            disabled={submitting || !!ingestingLabel}
          >
            {submitting ? <Loader2 size={18} className="spin" /> : <Rocket size={18} />}
            {submitting
              ? '正在啟動 AI 製片...'
              : prefs.autoRenderMp4
                ? '開始全自動製片＋渲染 MP4'
                : '生成分鏡劇本＋語音預覽'}
          </button>
        </div>
      </div>

      {/* 貼上純文字／逐字稿彈窗 */}
      {showTextModal && (
        <div className="wb-modal-backdrop" onClick={() => setShowTextModal(false)}>
          <div className="wb-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)', fontWeight: 700 }}>
              📝 貼上參考長文、筆記或口播逐字稿
            </div>
            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                className="wb-input"
                placeholder="來源標題（選填，留空將自動擷取首行）"
                value={textTitle}
                onChange={(e) => setTextTitle(e.target.value)}
              />
              <textarea
                className="wb-textarea"
                rows={12}
                placeholder="在此貼上文章段落、研究筆記或已寫好的口播逐字稿..."
                value={textBody}
                onChange={(e) => setTextBody(e.target.value)}
              />
            </div>
            <div
              style={{
                padding: '14px 20px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
              }}
            >
              <button className="wb-btn" onClick={() => setShowTextModal(false)}>
                取消
              </button>
              <button
                className="wb-btn wb-btn-primary"
                onClick={handleTextSubmit}
                disabled={!textBody.trim()}
              >
                加入來源庫
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 檢視／修剪單一來源抽屜 */}
      {inspectSource && (
        <SourceDrawerModal
          source={inspectSource}
          onClose={() => setInspectSource(null)}
          onSave={async (id, updates) => {
            await onUpdateSource(id, updates);
          }}
          onDelete={onDeleteSource}
        />
      )}
    </div>
  );
};
