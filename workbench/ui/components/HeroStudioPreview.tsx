import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Plus,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';

interface DemoBeat {
  readonly id: string;
  readonly badge: string;
  readonly chapterTitle: string;
  readonly transition: string;
  readonly duration: string;
  readonly blockLabel: string;
  readonly blockType: 'chat-bubbles' | 'step-pipeline' | 'bar-chart';
  readonly narration: string;
  readonly subtitlePrefix: string;
  readonly subtitleHighlight: string;
  readonly timecode: string;
  readonly progressPct: number;
}

type MiniThemeId = 'inxLight' | 'inxDark' | 'amber' | 'cyber';

interface MiniThemeSpec {
  readonly id: MiniThemeId;
  readonly label: string;
  readonly swatch: string;
  readonly stageBg: string;
  readonly stageText: string;
  readonly stageMuted: string;
  readonly stageAccent: string;
  readonly stageCard: string;
  readonly stageBorder: string;
}

const MINI_THEMES: readonly MiniThemeSpec[] = [
  {
    id: 'inxLight',
    label: '群創淺色',
    swatch: '#e0f2fe',
    stageBg: 'linear-gradient(180deg, #f8fbff 0%, #eef5fc 100%)',
    stageText: '#0f172a',
    stageMuted: '#64748b',
    stageAccent: '#0284c7',
    stageCard: '#ffffff',
    stageBorder: '#cbd5e1',
  },
  {
    id: 'inxDark',
    label: '群創深色',
    swatch: '#0f172a',
    stageBg: 'linear-gradient(180deg, #0b1220 0%, #111c33 100%)',
    stageText: '#f8fafc',
    stageMuted: '#94a3b8',
    stageAccent: '#38bdf8',
    stageCard: '#17233b',
    stageBorder: 'rgba(56, 189, 248, 0.28)',
  },
  {
    id: 'amber',
    label: '暖橘 Amber',
    swatch: '#ea580c',
    stageBg: 'linear-gradient(180deg, #17120e 0%, #231811 100%)',
    stageText: '#fff7ed',
    stageMuted: '#fdba74',
    stageAccent: '#fb923c',
    stageCard: '#261a12',
    stageBorder: 'rgba(251, 146, 60, 0.3)',
  },
  {
    id: 'cyber',
    label: '電光藍 Cyber',
    swatch: '#2563eb',
    stageBg: 'linear-gradient(180deg, #090d1a 0%, #0f172a 100%)',
    stageText: '#eff6ff',
    stageMuted: '#93c5fd',
    stageAccent: '#60a5fa',
    stageCard: '#131d36',
    stageBorder: 'rgba(96, 165, 250, 0.28)',
  },
];

const DEMO_BEATS: readonly DemoBeat[] = [
  {
    id: 'beat-01',
    badge: '1',
    chapterTitle: '深夜寫完簡報卻沒人看',
    transition: '推近縮放 (zoom-in)',
    duration: '9.5s',
    blockLabel: 'AI 雙向對話泡泡視窗',
    blockType: 'chat-bubbles',
    narration: '你花了一下午寫完超詳細的 Markdown 文件，做了十幾張架構圖，結果大家只回覆「收到！」。',
    subtitlePrefix: '你花了一下午寫完超詳細的 ',
    subtitleHighlight: 'Markdown 文件',
    timecode: '00:04',
    progressPct: 24,
  },
  {
    id: 'beat-02',
    badge: '2',
    chapterTitle: '聲音先行自動對軌',
    transition: '向左滑入 (slide-left)',
    duration: '8.2s',
    blockLabel: '橫向步驟流水線',
    blockType: 'step-pipeline',
    narration: '系統先合成語音並讀取毫秒長度，再反向鎖定 102 種 2D 動態積木影格，完全不會音畫不同步。',
    subtitlePrefix: '先合成語音再自動對齊 ',
    subtitleHighlight: '102 種動態積木',
    timecode: '00:46',
    progressPct: 58,
  },
  {
    id: 'beat-03',
    badge: '3',
    chapterTitle: '純本機 0 Token 渲染出片',
    transition: '淡入淡出 (fade)',
    duration: '7.8s',
    blockLabel: '橫向動態長條圖',
    blockType: 'bar-chart',
    narration: '微調任何文字與圖表都只在瀏覽器即時重繪，最後一鍵渲染 1080p MP4 與雙語字幕檔。',
    subtitlePrefix: '純本機即時重繪與一鍵渲染 ',
    subtitleHighlight: '1080p MP4',
    timecode: '01:32',
    progressPct: 88,
  },
];

export interface HeroStudioPreviewProps {
  readonly uiTheme: 'dark' | 'light';
}

/** 首頁右側迷你工作台預覽卡：高度還原雙欄製片剪輯室（左劇本分鏡／右 16:9 預覽、主題與匯出） */
export const HeroStudioPreview: React.FC<HeroStudioPreviewProps> = ({ uiTheme }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [themeId, setThemeId] = useState<MiniThemeId>(
    uiTheme === 'dark' ? 'inxDark' : 'inxLight'
  );
  const [showSubtitles, setShowSubtitles] = useState(true);
  const [showBranding, setShowBranding] = useState(true);

  useEffect(() => {
    setThemeId(uiTheme === 'dark' ? 'inxDark' : 'inxLight');
  }, [uiTheme]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % DEMO_BEATS.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [playing]);

  const beat = DEMO_BEATS[activeIdx];
  const theme = MINI_THEMES.find((t) => t.id === themeId) || MINI_THEMES[0];

  return (
    <div className="wb-mini-wb" aria-label="Tech Explainer Studio 工作台介面預覽">
      {/* 頂部工作台列 */}
      <div className="wb-mini-topbar">
        <div className="wb-mini-topbar-left">
          <span className="wb-mini-logo">TE</span>
          <span className="wb-mini-ep-title">寫完文件就能出片！Tech Explainer Studio 實戰指南</span>
        </div>
        <div className="wb-mini-topbar-right">
          <span className="wb-mini-spec">1920×1080 · 30 FPS</span>
          <span className="wb-live-pill">LIVE</span>
        </div>
      </div>

      {/* 雙欄工作台主體 */}
      <div className="wb-mini-body">
        {/* 左欄：分鏡與劇本編輯 */}
        <div className="wb-mini-left">
          <div className="wb-mini-toolbar">
            <span className="wb-mini-tool-pill">
              <Plus size={10} /> 插入新幕
            </span>
            <span className="wb-mini-tool-pill accent">
              <Layers size={10} /> 批次多圖排鏡
            </span>
          </div>

          {/* 當前分鏡卡 */}
          <div className="wb-mini-beat-card">
            <div className="wb-mini-beat-head">
              <span className="wb-mini-beat-id">
                #{activeIdx + 1} {beat.id}
              </span>
              <span className="wb-mini-beat-select">
                {beat.transition} <ChevronDown size={10} />
              </span>
              <span className="wb-mini-beat-dur">{beat.duration}</span>
            </div>

            <div className="wb-mini-beat-tools">
              <span className="wb-mini-block-pill">
                <Sparkles size={10} style={{ color: 'var(--accent-bright)' }} />
                {beat.blockLabel}
                <ChevronDown size={9} />
              </span>
              <span className="wb-mini-ai-rewrite">
                <Wand2 size={9} /> AI 重寫
              </span>
            </div>

            <div className="wb-mini-chapter-row">
              <span className="wb-mini-chap-badge">
                <Check size={9} /> 章節 {beat.badge}
              </span>
              <span className="wb-mini-chap-input">{beat.chapterTitle}</span>
            </div>

            <div className="wb-mini-narration">{beat.narration}</div>

            <div className="wb-mini-form-footer">
              <span>已展開視覺欄位表單 · 停筆 1 秒自動秒存（0 Token）</span>
            </div>
          </div>

          {/* 分鏡快速切換列表 */}
          <div className="wb-mini-beat-tabs">
            {DEMO_BEATS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`wb-mini-beat-tab ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => {
                  setActiveIdx(idx);
                  setPlaying(false);
                }}
              >
                <span>#{idx + 1}</span>
                <span className="wb-mini-beat-tab-name">{item.chapterTitle}</span>
              </button>
            ))}
          </div>

          {/* 底部 AI 指令輸入條 */}
          <div className="wb-mini-ai-bar">
            <span className="wb-mini-ai-placeholder">輸入對本集的修改指令，或 Ctrl+V 貼圖...</span>
            <span className="wb-mini-ai-send">
              <Send size={9} /> AI 修改
            </span>
          </div>
        </div>

        {/* 右欄：16:9 舞台預覽 + 配色主題 + MP4 匯出 */}
        <div className="wb-mini-right">
          {/* 16:9 模擬播放器 */}
          <div className="wb-mini-player" style={{ background: theme.stageBg, color: theme.stageText }}>
            <div className="wb-mini-stage-top">
              <span className="wb-mini-stage-chap">
                <span className="wb-mini-stage-num" style={{ background: theme.stageAccent }}>
                  {beat.badge}
                </span>
                {beat.chapterTitle}
              </span>
              {showBranding && (
                <span className="wb-mini-stage-brand" style={{ color: theme.stageAccent }}>
                  STUDIO
                </span>
              )}
            </div>

            {/* 依當前 Beat 切換不同 2D 積木縮圖 */}
            <div className="wb-mini-stage-center">
              {beat.blockType === 'chat-bubbles' && (
                <div
                  className="wb-mini-macwin"
                  style={{ background: theme.stageCard, borderColor: theme.stageBorder }}
                >
                  <div className="wb-mini-macbar" style={{ borderColor: theme.stageBorder }}>
                    <span className="wb-dot r" />
                    <span className="wb-dot y" />
                    <span className="wb-dot g" />
                    <span className="wb-mini-mactitle" style={{ color: theme.stageMuted }}>
                      團隊技術分享群組
                    </span>
                  </div>
                  <div className="wb-mini-chat-body">
                    <div
                      className="wb-mini-bubble right"
                      style={{ background: theme.stageAccent, color: '#ffffff' }}
                    >
                      新架構的 Markdown 規格寫好了，大家有空看一下！
                    </div>
                    <div
                      className="wb-mini-bubble left"
                      style={{
                        background:
                          theme.id === 'inxLight' ? '#e2e8f0' : 'rgba(255,255,255,0.08)',
                        color: theme.stageText,
                      }}
                    >
                      收到！
                    </div>
                  </div>
                </div>
              )}

              {beat.blockType === 'step-pipeline' && (
                <div className="wb-mini-steps">
                  {['01 合成語音', '02 讀取毫秒', '03 對齊影格'].map((step, i) => (
                    <div
                      key={step}
                      className="wb-mini-step-box"
                      style={{
                        background: theme.stageCard,
                        borderColor: i === 2 ? theme.stageAccent : theme.stageBorder,
                      }}
                    >
                      <span style={{ color: theme.stageAccent, fontWeight: 700, fontSize: 9 }}>
                        STEP {i + 1}
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 600 }}>{step.slice(3)}</span>
                    </div>
                  ))}
                </div>
              )}

              {beat.blockType === 'bar-chart' && (
                <div
                  className="wb-mini-chart-box"
                  style={{ background: theme.stageCard, borderColor: theme.stageBorder }}
                >
                  {[
                    { label: '表單微調', pct: 95, hi: true },
                    { label: '語音對軌', pct: 78, hi: false },
                    { label: '本機渲染', pct: 64, hi: false },
                  ].map((row) => (
                    <div key={row.label} className="wb-mini-bar-row">
                      <span style={{ color: theme.stageMuted }}>{row.label}</span>
                      <div className="wb-mini-bar-track">
                        <div
                          className="wb-mini-bar-fill"
                          style={{
                            width: `${row.pct}%`,
                            background: row.hi ? theme.stageAccent : theme.stageMuted,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {showSubtitles && (
              <div className="wb-mini-stage-sub">
                {beat.subtitlePrefix}
                <span style={{ color: theme.stageAccent, fontWeight: 700 }}>
                  {beat.subtitleHighlight}
                </span>
              </div>
            )}

            <div className="wb-mini-stage-progress">
              <div
                className="wb-mini-stage-progress-fill"
                style={{ width: `${beat.progressPct}%`, background: theme.stageAccent }}
              />
            </div>
          </div>

          {/* 播放器控制條 */}
          <div className="wb-mini-transport">
            <button
              type="button"
              className="wb-mini-playbtn"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? '暫停預覽' : '播放預覽'}
            >
              {playing ? <Pause size={11} /> : <Play size={11} />}
            </button>
            <span className="wb-mini-timecode">{beat.timecode} / 01:58</span>
            <div className="wb-mini-scrub">
              <div className="wb-mini-scrub-fill" style={{ width: `${beat.progressPct}%` }} />
            </div>
          </div>

          {/* 配色主題與畫面元素開關 */}
          <div className="wb-mini-settings-box">
            <div className="wb-mini-settings-label">配色主題（可點選預覽）</div>
            <div className="wb-mini-theme-grid">
              {MINI_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`wb-mini-theme-chip ${themeId === t.id ? 'active' : ''}`}
                  onClick={() => setThemeId(t.id)}
                >
                  <span className="wb-mini-swatch" style={{ background: t.swatch }} />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            <div className="wb-mini-toggle-row">
              <button
                type="button"
                className={`wb-mini-toggle ${showSubtitles ? 'on' : ''}`}
                onClick={() => setShowSubtitles((v) => !v)}
              >
                字幕
              </button>
              <button
                type="button"
                className={`wb-mini-toggle ${showBranding ? 'on' : ''}`}
                onClick={() => setShowBranding((v) => !v)}
              >
                角標
              </button>
              <span className="wb-mini-toggle on">進度條</span>
              <span className="wb-mini-toggle on">音效</span>
            </div>
          </div>

          {/* 底部 MP4 渲染條 */}
          <div className="wb-mini-export-bar">
            <span className="wb-mini-export-title">
              <Film size={11} style={{ color: 'var(--accent-bright)' }} />
              MP4 渲染與字幕匯出
            </span>
            <div className="wb-mini-export-actions">
              <span className="wb-mini-export-btn">
                <ImageIcon size={10} /> PNG
              </span>
              <span className="wb-mini-export-btn primary">
                <Download size={10} /> 渲染 MP4
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
