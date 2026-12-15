import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  BarChart3,
  BookOpen,
  Brain,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Clock,
  Compass,
  Cpu,
  FileText,
  Film,
  Gauge,
  Globe,
  Headphones,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Loader2,
  MessageSquare,
  Moon,
  Palette,
  Paperclip,
  Plus,
  Rocket,
  ScrollText,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Trash2,
  Upload,
  Wand2,
  Wrench,
  Youtube,
  Zap,
} from 'lucide-react';
import { AiEngineConfig, INNOLUX_TTS_VOICES, StagedSource, WorkbenchPreferences } from './types';
import { THEME_OPTIONS } from '../../src/theme/tokens';
import { SourceDrawerModal } from './SourceDrawerModal';
import {
  acquireModalPasteLock,
  extractClipboardImages,
  hasActiveModalPasteLock,
} from './pasteCoordinator';

export interface ComposerDraftPayload {
  key: number;
  prompt: string;
  episodeId: string;
}

interface QuickComposerProps {
  sources: StagedSource[];
  prefs: WorkbenchPreferences;
  aiConfig?: AiEngineConfig | null;
  engineConnected?: boolean;
  engineMessage?: string;
  uiTheme: 'dark' | 'light';
  onToggleUiTheme: (next: 'dark' | 'light') => void;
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
}

export const QuickComposer: React.FC<QuickComposerProps> = ({
  sources,
  prefs,
  aiConfig,
  engineConnected = true,
  engineMessage = '',
  uiTheme,
  onToggleUiTheme,
  initialDraft,
  onChangePrefs,
  onAddUrl,
  onAddText,
  onUploadFiles,
  onUpdateSource,
  onDeleteSource,
  onClearSources,
  onSubmitJob,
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

  useEffect(() => {
    if (!showTextModal && !inspectSource) return;
    return acquireModalPasteLock('quick-composer-modal');
  }, [showTextModal, inspectSource]);

  const onUploadFilesRef = useRef(onUploadFiles);
  onUploadFilesRef.current = onUploadFiles;

  // 支援全頁 Ctrl+V 直接貼上截圖（彈窗開啟時暫停背景貼圖）
  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (hasActiveModalPasteLock()) return;
      const imageFiles = extractClipboardImages(e.clipboardData, 'screenshot');
      if (imageFiles.length > 0) {
        e.preventDefault();
        setIngestingLabel(`正在讀取剪貼簿截圖（${imageFiles.length} 張）...`);
        setErrorMsg('');
        try {
          await onUploadFilesRef.current(imageFiles);
        } catch (err: any) {
          setErrorMsg(err?.message || '貼上截圖失敗');
        } finally {
          setIngestingLabel('');
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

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
    <div className="wb-studio-page">
      {/* 1. 頂部製片台狀態列 */}
      <header className="wb-studio-topbar">
        <div className="wb-studio-topbar-left">
          <span className="wb-studio-brand-title">TECH EXPLAINER STUDIO</span>
          <div className="wb-hero-badge">
            <span className="wb-hero-dot" />
            <span>Audio-First · 101+1 種 2D 動態圖解</span>
          </div>
        </div>

        <div className="wb-studio-topbar-right">
          <div className="wb-theme-toggle-pill" role="group" aria-label="介面深淺色切換">
            <button
              type="button"
              className={`wb-theme-toggle-btn ${uiTheme === 'light' ? 'active' : ''}`}
              onClick={() => onToggleUiTheme('light')}
              title="切換為淺色紙感介面"
            >
              <Sun size={13} />
              淺色
            </button>
            <button
              type="button"
              className={`wb-theme-toggle-btn ${uiTheme === 'dark' ? 'active' : ''}`}
              onClick={() => onToggleUiTheme('dark')}
              title="切換為深色石墨介面"
            >
              <Moon size={13} />
              深色
            </button>
          </div>

          <div className="wb-studio-shortcut-hint" title="在任何地方按 Ctrl+V 可直接貼上截圖">
            <kbd className="wb-kbd">Ctrl+V</kbd>
            <span>貼圖</span>
          </div>
        </div>
      </header>

      {/* 2. 主標題與副標 */}
      <div className="wb-studio-subbar">
        <div className="wb-studio-subbar-left">
          <h1 className="wb-hero-title">今天想拆解什麼硬核主題？</h1>
          <p className="wb-hero-sub">
            輸入技術關鍵字、貼上論文或長文逐字稿，或直接拖曳架構圖與 PDF 文件至下方工作區。
          </p>
        </div>
        <div
          className="wb-studio-status-chip"
          title={
            engineConnected
              ? engineMessage || 'AI 引擎連線正常'
              : `引擎未連線：${engineMessage || '請至左下角 AI 引擎設定檢查'}`
          }
        >
          <span
            className={!engineConnected ? 'wb-pulse' : ''}
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              flexShrink: 0,
              background: engineConnected ? '#22c55e' : '#ef4444',
              boxShadow: engineConnected
                ? '0 0 6px rgba(34, 197, 94, 0.55)'
                : '0 0 6px rgba(239, 68, 68, 0.55)',
            }}
          />
          <span>
            {engineConnected
              ? '引擎就緒 · 支援繁體中文語音合成'
              : '引擎未連線 · 請檢查 AI 設定'}
          </span>
        </div>
      </div>

      {/* 3. 雙欄工作區（左側創作畫布 60% ＋ 右側規格檢查器 40%） */}
      <div className="wb-studio-grid">
        {/* 左側：創作畫布 + 底部行動列 */}
        <div className="wb-studio-canvas-col">
          <div className="wb-composer-dock">
            <div className="wb-dock-header">
              <span className="wb-dock-label">
                01 / TOPIC PROMPT
              </span>
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                支援 Markdown 與程式碼片段
              </span>
            </div>

            <textarea
              className="wb-composer-textarea"
              placeholder="描述你想講解的主題、切入痛點或結構重點（例如：「用 USB-C 比喻解釋 MCP 協議，對比傳統 API 痛點，最後給出 3 個實戰場景」；若已掛載逐字稿可留空）..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />

            {/* 整合式來源掛載工具列 */}
            <div className="wb-source-toolbar">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="wb-toolbar-btn"
                  onClick={() => setShowUrlBar((v) => !v)}
                >
                  <Globe size={14} style={{ color: '#38bdf8' }} />
                  網址 / YouTube
                </button>
                <button
                  type="button"
                  className="wb-toolbar-btn"
                  onClick={() => setShowTextModal(true)}
                >
                  <ClipboardPaste size={14} style={{ color: '#34d399' }} />
                  貼上長文 / 逐字稿
                </button>
                <button
                  type="button"
                  className="wb-toolbar-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} style={{ color: '#fbbf24' }} />
                  上傳文件 / 圖片
                </button>
                {sources.length > 0 && (
                  <button
                    type="button"
                    className="wb-toolbar-btn"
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

              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12 }}>
                <Paperclip size={13} style={{ color: 'var(--accent-bright)' }} />
                {sources.length > 0 ? (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'var(--accent-soft)',
                      border: '1px solid rgba(245, 158, 11, 0.25)',
                      color: 'var(--accent-bright)',
                      fontSize: 11.5,
                      fontWeight: 700,
                    }}
                  >
                    已掛載 {enabledSources.length} / {sources.length} 個來源
                  </span>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>
                    選填 · 可拖曳 PDF / Word / MD / 圖片至此
                  </span>
                )}
              </div>
            </div>

        {/* 動態展開：網址輸入列 ／ 擷取進度 ／ 已掛載來源卡片 */}
        {(showUrlBar || ingestingLabel || sources.length > 0) && (
          <div
            style={{
              padding: '12px 18px 15px',
              background: 'var(--bg-inset)',
              borderTop: '1px solid var(--border-subtle)',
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

                    {src.kind === 'image' && (
                      <div
                        style={{
                          height: 76,
                          borderRadius: 7,
                          overflow: 'hidden',
                          background: 'rgba(0, 0, 0, 0.28)',
                          border: '1px solid rgba(255, 255, 255, 0.08)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <img
                          src={`/api/sources/${encodeURIComponent(src.id)}/raw`}
                          alt={src.title}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          }}
                        />
                      </div>
                    )}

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

          {/* 底部發射行動列 */}
          <div className="wb-launch-bar">
            <button
              type="button"
              role="switch"
              aria-checked={prefs.autoRenderMp4}
              onClick={() => onChangePrefs({ ...prefs, autoRenderMp4: !prefs.autoRenderMp4 })}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                fontSize: 13.5,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                flex: '1 1 240px',
                minWidth: 0,
                background: 'transparent',
                border: 'none',
                padding: 0,
                textAlign: 'left',
                fontFamily: 'var(--font-sans)',
              }}
            >
              <span
                className="wb-switch-track"
                style={{
                  width: 36,
                  height: 20,
                  background: prefs.autoRenderMp4 ? 'var(--accent)' : 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <span
                  className="wb-switch-thumb"
                  style={{
                    width: 16,
                    height: 16,
                    transform: prefs.autoRenderMp4 ? 'translateX(16px)' : 'translateX(0)',
                  }}
                />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  全自動一條龍直出 MP4
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                  未開啟則先產出「劇本＋語音即時預覽」，微調滿意後再一鍵渲染
                </div>
              </div>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={prefs.requireStoryboardReview ?? true}
              onClick={() =>
                onChangePrefs({
                  ...prefs,
                  requireStoryboardReview: !(prefs.requireStoryboardReview ?? true),
                })
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
                fontSize: 13.5,
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                flex: '1 1 240px',
                minWidth: 0,
                background: 'transparent',
                border: 'none',
                padding: 0,
                textAlign: 'left',
                fontFamily: 'var(--font-sans)',
              }}
            >
              <span
                className="wb-switch-track"
                style={{
                  width: 36,
                  height: 20,
                  background:
                    (prefs.requireStoryboardReview ?? true)
                      ? 'var(--accent)'
                      : 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <span
                  className="wb-switch-thumb"
                  style={{
                    width: 16,
                    height: 16,
                    transform:
                      (prefs.requireStoryboardReview ?? true)
                        ? 'translateX(16px)'
                        : 'translateX(0)',
                  }}
                />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  先審核分鏡大綱再出片
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>
                  先產出各幕字幕與畫面提示供確認修改，滿意後再展開積木與合成語音
                </div>
              </div>
            </button>

            <button
              type="button"
              className="wb-btn wb-btn-primary"
              style={{ padding: '11px 22px', fontSize: 14, borderRadius: 11, whiteSpace: 'nowrap' }}
              onClick={handleLaunch}
              disabled={submitting || !!ingestingLabel}
            >
              {submitting ? <Loader2 size={17} className="spin" /> : <Rocket size={17} />}
              {submitting
                ? '正在啟動 AI 製片...'
                : (prefs.requireStoryboardReview ?? true)
                  ? '規劃分鏡大綱'
                  : prefs.autoRenderMp4
                    ? '開始全自動製片＋渲染 MP4'
                    : '生成分鏡劇本＋語音預覽'}
            </button>
          </div>
        </div>

        {/* 右側：製片規格檢查器（Inspector Panel） */}
        <aside className="wb-inspector-panel">
          {/* 區塊 1：視覺積木傾向 */}
          <div className="wb-inspector-section">
            <div className="wb-spec-title">
              <span className="wb-spec-title-left">01 VISUAL LAYOUT</span>
              <span className="wb-spec-code">視覺積木傾向</span>
            </div>

            <div className="wb-seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
              {(
                [
                  ['mixed', '全自動豐富混搭', Layers],
                  ['data', '偏重數據與看板', BarChart3],
                  ['arch', '偏重系統與程式碼', Cpu],
                  ['mockup', '偏重對話與介面', MessageSquare],
                ] as const
              ).map(([val, label, Icon]) => (
                <button
                  key={val}
                  type="button"
                  className={`wb-seg-btn ${(prefs.visualStylePreset || 'mixed') === val ? 'selected' : ''}`}
                  onClick={() => onChangePrefs({ ...prefs, visualStylePreset: val })}
                >
                  <Icon size={13.5} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* 區塊 2：講解口吻與推理模型 */}
          <div className="wb-inspector-section">
            <div className="wb-spec-title">
              <span className="wb-spec-title-left">02 TONE &amp; MODEL</span>
              <span className="wb-spec-code">講解口吻與推理模型</span>
            </div>

            <div className="wb-seg-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {(
                [
                  ['popular', '通俗科普', Lightbulb],
                  ['hardcore', '硬核架構', Wrench],
                  ['tutorial', '實戰教學', Compass],
                ] as const
              ).map(([val, label, Icon]) => (
                <button
                  key={val}
                  type="button"
                  className={`wb-seg-btn ${prefs.tonePreset === val ? 'solid-selected' : ''}`}
                  onClick={() => onChangePrefs({ ...prefs, tonePreset: val })}
                >
                  <Icon size={13.5} />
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
                <Zap size={13.5} />
                Flash 極速生成
              </button>
              <button
                type="button"
                className={`wb-seg-btn ${prefs.model === 'pro' ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, model: 'pro' })}
              >
                <Brain size={13.5} />
                Pro 深度推理
              </button>
            </div>
          </div>

          {/* 區塊 3：腳本模式與目標片長 */}
          <div className="wb-inspector-section">
            <div className="wb-spec-title">
              <span className="wb-spec-title-left">03 SCRIPT &amp; LENGTH</span>
              <span className="wb-spec-code">腳本模式與目標片長</span>
            </div>

            <div className="wb-seg-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                className={`wb-seg-btn ${prefs.sourceMode === 'rewrite' ? 'solid-selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, sourceMode: 'rewrite' })}
              >
                <Wand2 size={13.5} />
                AI 統整改寫解說
              </button>
              <button
                type="button"
                className={`wb-seg-btn ${prefs.sourceMode === 'verbatim' ? 'solid-selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, sourceMode: 'verbatim' })}
              >
                <ScrollText size={13.5} />
                忠於原逐字稿
              </button>
            </div>

            <div className="wb-seg-row" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              {(
                [
                  ['auto', prefs.sourceMode === 'verbatim' ? '依原稿' : '自動', Zap],
                  ['short', '1~2m', Clock],
                  ['standard', '3~4m', Target],
                  ['deep', '5~6m', BookOpen],
                  ['long', '8~10m', Film],
                  ['custom', '自訂', SlidersHorizontal],
                ] as const
              ).map(([val, label, Icon]) => (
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
                  <Icon size={13} />
                  {label}
                </button>
              ))}
            </div>

            {prefs.sourceMode === 'verbatim' && prefs.durationPreset === 'auto' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11.5,
                  color: 'var(--accent-bright)',
                  marginTop: 2,
                }}
              >
                <ScrollText size={13} />
                忠於原逐字稿：自動依原稿字數完整分段，不限制幕數與刪減內容
              </div>
            )}

            {prefs.durationPreset === 'custom' && (() => {
              const sec = Math.max(5, Math.min(900, Math.round(prefs.customDurationSec || 15)));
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
                      max={900}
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
                          Math.min(900, Math.round(prefs.customDurationSec || 15))
                        );
                        if (clamped !== prefs.customDurationSec) {
                          onChangePrefs({ ...prefs, customDurationSec: clamped });
                        }
                      }}
                    />
                    <span className="wb-custom-duration-unit">秒</span>
                  </div>

                  <div className="wb-custom-duration-presets">
                    {[15, 30, 180, 300, 480, 600].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`wb-mini-chip ${sec === s ? 'selected' : ''}`}
                        onClick={() => onChangePrefs({ ...prefs, customDurationSec: s })}
                      >
                        {s >= 60 ? `${s / 60}m` : `${s}s`}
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

          {/* 區塊 4：主題配色與台灣繁中配音 */}
          <div className="wb-inspector-section">
            <div className="wb-spec-title">
              <span className="wb-spec-title-left">04 THEME &amp; VOICE</span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <span className="wb-spec-code">主題色系與旁白配音</span>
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
                    padding: 0,
                  }}
                >
                  <Sliders size={11.5} />
                  頻道
                  {showAdvancedBar ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              </div>
            </div>

            <div className="wb-seg-row" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              {THEME_OPTIONS.map(({ name, dotColor, shortLabel }) => {
                const isSelected = prefs.themeName === name;
                return (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    className={`wb-seg-btn ${isSelected ? 'selected' : ''}`}
                    style={{ padding: '6px 6px', fontSize: 11.5, gap: 5 }}
                    onClick={() => onChangePrefs({ ...prefs, themeName: name })}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: dotColor,
                        flexShrink: 0,
                        boxShadow: isSelected ? `0 0 8px ${dotColor}` : 'none',
                        border: '1px solid rgba(255,255,255,0.2)',
                      }}
                    />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: 8 }}>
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
                className="wb-rate-box"
                title="輸入語速增減百分比（-50 ～ +100，例如輸入 5 即為 +5%）"
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Gauge size={13} />
                  語速
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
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
                    style={{
                      width: 48,
                      padding: '5px 4px',
                      fontSize: 12.5,
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      textAlign: 'right',
                      border: 'none',
                      background: 'transparent',
                      boxShadow: 'none',
                    }}
                  />
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>%</span>
                </span>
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

            {/* 選用展開：頻道角標名稱與自訂單集英文 ID */}
            {showAdvancedBar && (
              <div
                style={{
                  marginTop: 4,
                  padding: '10px 12px',
                  borderRadius: 10,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 10,
                  background: 'rgba(9, 9, 11, 0.55)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div>
                  <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                    右上角頻道浮水印名稱
                  </label>
                  <input
                    className="wb-input"
                    style={{ padding: '6px 9px', fontSize: 12.5 }}
                    value={prefs.channelName}
                    onChange={(e) => onChangePrefs({ ...prefs, channelName: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                    自訂單集英文代號（選填）
                  </label>
                  <input
                    className="wb-input"
                    style={{ padding: '6px 9px', fontSize: 12.5 }}
                    placeholder="例如 mcp-architecture"
                    value={customEpisodeId}
                    onChange={(e) => setCustomEpisodeId(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </aside>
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
