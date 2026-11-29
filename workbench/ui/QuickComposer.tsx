import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  FileText,
  Globe,
  Image as ImageIcon,
  Loader2,
  Plus,
  Rocket,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Youtube,
} from 'lucide-react';
import { StagedSource, WorkbenchPreferences } from './types';
import { SourceDrawerModal } from './SourceDrawerModal';

interface QuickComposerProps {
  sources: StagedSource[];
  prefs: WorkbenchPreferences;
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
  onSubmitJob: (prompt: string, customEpisodeId: string) => Promise<void>;
}

export const QuickComposer: React.FC<QuickComposerProps> = ({
  sources,
  prefs,
  onChangePrefs,
  onAddUrl,
  onAddText,
  onUploadFiles,
  onUpdateSource,
  onDeleteSource,
  onClearSources,
  onSubmitJob,
}) => {
  const [prompt, setPrompt] = useState('');
  const [customEpisodeId, setCustomEpisodeId] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [showUrlBar, setShowUrlBar] = useState(false);
  const [showTextModal, setShowTextModal] = useState(false);
  const [textTitle, setTextTitle] = useState('');
  const [textBody, setTextBody] = useState('');
  const [showStylePanel, setShowStylePanel] = useState(false);
  const [inspectSource, setInspectSource] = useState<StagedSource | null>(null);
  const [ingestingLabel, setIngestingLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      await onSubmitJob(prompt, customEpisodeId);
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
        return <Youtube size={15} style={{ color: '#ff5c77' }} />;
      case 'url':
        return <Globe size={15} style={{ color: '#38bdf8' }} />;
      case 'image':
        return <ImageIcon size={15} style={{ color: '#c084fc' }} />;
      case 'text':
        return <ClipboardPaste size={15} style={{ color: '#4ade80' }} />;
      default:
        return <FileText size={15} style={{ color: '#ffb74d' }} />;
    }
  };

  return (
    <div
      style={{
        maxWidth: 940,
        margin: '0 auto',
        padding: '36px 28px 64px',
        display: 'flex',
        flexDirection: 'column',
        gap: 22,
      }}
    >
      {/* 標題區 */}
      <div style={{ textAlign: 'center', marginBottom: 4 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 14px',
            borderRadius: 999,
            background: 'var(--accent-soft)',
            border: '1px solid var(--border-accent)',
            color: 'var(--accent-bright)',
            fontSize: 12.5,
            fontWeight: 700,
            marginBottom: 12,
          }}
        >
          <Sparkles size={14} />
          Audio-First 2D 動態圖解製片台
        </div>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em' }}>
          今天想拆解什麼硬核主題？
        </h1>
        <p style={{ margin: '8px 0 0', color: 'var(--text-muted)', fontSize: 14.5 }}>
          任意拖入文件、貼上網址／YouTube／逐字稿，或直接按 <kbd style={{ padding: '2px 6px', borderRadius: 5, background: 'rgba(255,255,255,0.08)', fontSize: 12 }}>Ctrl+V</kbd> 貼入架構截圖，一鍵交由 Antigravity 產出分鏡動畫與台灣繁中配音。
        </p>
      </div>

      {/* 來源掛載面板 */}
      <div className="wb-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14.5 }}>📚 參考來源素材庫</span>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              （已啟用 {enabledSources.length} / {sources.length} 項）
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="wb-btn" onClick={() => setShowUrlBar((v) => !v)}>
              <Globe size={15} style={{ color: '#38bdf8' }} />
              網址 / YouTube
            </button>
            <button className="wb-btn" onClick={() => setShowTextModal(true)}>
              <ClipboardPaste size={15} style={{ color: '#4ade80' }} />
              貼上長文 / 逐字稿
            </button>
            <button className="wb-btn" onClick={() => fileInputRef.current?.click()}>
              <Upload size={15} style={{ color: '#ffb74d' }} />
              上傳文件 / 圖片
            </button>
            {sources.length > 0 && (
              <button
                className="wb-btn"
                onClick={onClearSources}
                title="清空所有來源"
                style={{ color: 'var(--text-muted)' }}
              >
                <Trash2 size={14} />
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".md,.txt,.pdf,.docx,.json,.csv,.srt,.png,.jpg,.jpeg,.webp,.gif"
              style={{ display: 'none' }}
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
          </div>
        </div>

        {/* 快速網址輸入列 */}
        {showUrlBar && (
          <div
            style={{
              display: 'flex',
              gap: 10,
              alignItems: 'flex-start',
              background: 'rgba(0,0,0,0.28)',
              padding: 12,
              borderRadius: 11,
              border: '1px solid var(--border-subtle)',
            }}
          >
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
            />
            <button
              className="wb-btn wb-btn-primary"
              style={{ whiteSpace: 'nowrap', height: 42 }}
              onClick={handleUrlSubmit}
              disabled={!!ingestingLabel || !urlInput.trim()}
            >
              <Plus size={16} />
              解析加入
            </button>
          </div>
        )}

        {ingestingLabel && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'var(--accent-soft)',
              color: 'var(--accent-bright)',
              fontSize: 13.5,
              fontWeight: 600,
            }}
          >
            <Loader2 size={16} className="spin" />
            {ingestingLabel}
          </div>
        )}

        {/* 來源卡片網格 */}
        {sources.length === 0 ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '1px dashed rgba(255, 180, 90, 0.24)',
              borderRadius: 12,
              padding: '22px 16px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            拖曳 PDF / Word / Markdown / 圖片至此，或點擊上方按鈕加入網址、YouTube 與逐字稿（亦支援無來源直接輸入主題）
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))',
              gap: 10,
            }}
          >
            {sources.map((src) => (
              <div
                key={src.id}
                onClick={() => setInspectSource(src)}
                style={{
                  padding: '11px 13px',
                  borderRadius: 11,
                  background: src.enabled ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.015)',
                  border: `1px solid ${src.enabled ? 'var(--border-subtle)' : 'rgba(255,255,255,0.05)'}`,
                  opacity: src.enabled ? 1 : 0.55,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 7,
                  transition: 'all 0.14s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
                      fontSize: 13.5,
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
                  <img
                    src={`/api/sources/${src.id}/raw`}
                    alt={src.title}
                    style={{
                      width: '100%',
                      height: 84,
                      objectFit: 'cover',
                      borderRadius: 7,
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  />
                )}

                {src.kind === 'youtube' && src.thumbnailUrl && (
                  <img
                    src={src.thumbnailUrl}
                    alt={src.title}
                    style={{
                      width: '100%',
                      height: 84,
                      objectFit: 'cover',
                      borderRadius: 7,
                      border: '1px solid rgba(255,255,255,0.08)',
                    }}
                  />
                )}

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: src.status === 'ready' ? 'var(--success)' : 'var(--warning)',
                      }}
                    />
                    {src.status === 'ready' ? '已擷取就緒' : '待代理補讀'}
                  </span>
                  <span>
                    {src.kind === 'image' ? '多模態原圖' : `${src.charCount.toLocaleString()} 字`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 核心需求輸入與快捷控制卡片 */}
      <div
        className="wb-card"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          borderColor: 'rgba(255, 167, 38, 0.32)',
          boxShadow: '0 14px 40px rgba(0, 0, 0, 0.42)',
        }}
      >
        <textarea
          className="wb-textarea"
          rows={4}
          placeholder="輸入你想講解的重點、切入痛點或結構要求（例如：「用 USB-C 比喻解釋 MCP 協議，對比傳統 API 串接痛點，最後給出 3 個實戰場景」；若已掛載完整逐字稿可留空）..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          style={{ fontSize: 15, lineHeight: 1.65, border: 'none', background: 'rgba(0,0,0,0.32)' }}
        />

        {/* 快捷膠囊設定列 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          {/* 第一排：來源模式 ＋ 片長 */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 2 }}>來源模式：</span>
            <button
              type="button"
              className={`wb-pill ${prefs.sourceMode === 'rewrite' ? 'selected' : ''}`}
              onClick={() => onChangePrefs({ ...prefs, sourceMode: 'rewrite' })}
            >
              ✨ AI 統整改寫解說
            </button>
            <button
              type="button"
              className={`wb-pill ${prefs.sourceMode === 'verbatim' ? 'selected' : ''}`}
              onClick={() => onChangePrefs({ ...prefs, sourceMode: 'verbatim' })}
            >
              📜 忠於原逐字稿（僅拆鏡配圖）
            </button>

            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 10, marginRight: 2 }}>
              片長：
            </span>
            {(
              [
                ['auto', '⚡ 依來源自動'],
                ['short', '⏱️ 短精華 (1~2m)'],
                ['standard', '🎯 標準 (3~4m)'],
                ['deep', '📚 深度 (5m+)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`wb-pill ${prefs.durationPreset === val ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, durationPreset: val })}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 第二排：口吻 ＋ 模型 ＋ 收合外觀語音設定 */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 2 }}>口吻：</span>
              {(
                [
                  ['popular', '💡 通俗科普'],
                  ['hardcore', '🛠️ 硬核架構拆解'],
                  ['tutorial', '🧭 步驟實戰教學'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`wb-pill ${prefs.tonePreset === val ? 'selected' : ''}`}
                  onClick={() => onChangePrefs({ ...prefs, tonePreset: val })}
                >
                  {label}
                </button>
              ))}

              <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 10, marginRight: 2 }}>
                模型：
              </span>
              <button
                type="button"
                className={`wb-pill ${prefs.model === 'flash' ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, model: 'flash' })}
              >
                ⚡ Flash 極速
              </button>
              <button
                type="button"
                className={`wb-pill ${prefs.model === 'pro' ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, model: 'pro' })}
              >
                🧠 Pro 深度＋自訂積木
              </button>
            </div>

            <button
              type="button"
              className="wb-pill"
              onClick={() => setShowStylePanel((v) => !v)}
            >
              <Sliders size={13} />
              外觀與語音 ({prefs.themeName} / {prefs.voice.includes('HsiaoYu') ? '曉雨' : '曉臻'})
              {showStylePanel ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          {/* 第三排：27 種視覺積木風格傾向（嚴格單集不重複） */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 2 }}>
              畫面積木傾向（27 種不重複）：
            </span>
            {(
              [
                ['mixed', '🎨 全自動豐富混搭'],
                ['data', '📊 偏重數據與看板'],
                ['arch', '🏗️ 偏重系統與程式碼'],
                ['mockup', '💬 偏重對話與介面模擬'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`wb-pill ${(prefs.visualStylePreset || 'mixed') === val ? 'selected' : ''}`}
                onClick={() => onChangePrefs({ ...prefs, visualStylePreset: val })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 可收合的外觀與語音設定 */}
        {showStylePanel && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: 12,
              padding: 14,
              borderRadius: 11,
              background: 'rgba(0,0,0,0.3)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
                配色主題
              </label>
              <select
                className="wb-select"
                value={prefs.themeName}
                onChange={(e) => onChangePrefs({ ...prefs, themeName: e.target.value as any })}
              >
                <option value="amber">Amber 暗黑暖橘（經典）</option>
                <option value="cyber">Cyber 極客電光藍</option>
                <option value="emerald">Emerald 翡翠駭客綠</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
                台灣繁中配音員
              </label>
              <select
                className="wb-select"
                value={prefs.voice}
                onChange={(e) => onChangePrefs({ ...prefs, voice: e.target.value })}
              >
                <option value="zh-TW-HsiaoChenNeural">曉臻 HsiaoChen（沉穩清晰）</option>
                <option value="zh-TW-HsiaoYuNeural">曉雨 HsiaoYu（輕快親切）</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
                口播語速
              </label>
              <select
                className="wb-select"
                value={prefs.rate}
                onChange={(e) => onChangePrefs({ ...prefs, rate: e.target.value })}
              >
                <option value="+0%">標準 (+0%)</option>
                <option value="+8%">微快 (+8%)</option>
                <option value="+10%">推薦明快 (+10%)</option>
                <option value="+12%">緊湊 (+12%)</option>
                <option value="+15%">高速 (+15%)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
                右上角頻道名稱
              </label>
              <input
                className="wb-input"
                value={prefs.channelName}
                onChange={(e) => onChangePrefs({ ...prefs, channelName: e.target.value })}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)', marginBottom: 5 }}>
                自訂單集英文代號（選填）
              </label>
              <input
                className="wb-input"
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

        {/* 底部送出列（含兩階段 vs 直出 MP4 切換） */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            paddingTop: 6,
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13.5,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={prefs.autoRenderMp4}
              onChange={(e) => onChangePrefs({ ...prefs, autoRenderMp4: e.target.checked })}
              style={{ accentColor: '#ff9800', width: 16, height: 16 }}
            />
            <span>
              <strong>全自動一條龍直出 MP4</strong>
              <span style={{ color: 'var(--text-muted)', marginLeft: 6, fontSize: 12.5 }}>
                （未勾選則預設先產出「劇本＋語音預覽」，確認無誤再一鍵渲染）
              </span>
            </span>
          </label>

          <button
            className="wb-btn wb-btn-primary"
            style={{ padding: '12px 24px', fontSize: 15 }}
            onClick={handleLaunch}
            disabled={submitting || !!ingestingLabel}
          >
            {submitting ? <Loader2 size={18} className="spin" /> : <Rocket size={18} />}
            {submitting
              ? '正在派發 Antigravity...'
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
