import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Cpu,
  Film,
  Layers,
  MessageSquare,
  Moon,
  Plus,
  Settings,
  Sun,
  Video,
} from 'lucide-react';
import { EpisodeSummaryItem, VisualStylePreset } from '../types';
import { HeroStudioPreview } from './HeroStudioPreview';

export interface LandingPageProps {
  readonly episodes: readonly EpisodeSummaryItem[];
  readonly uiTheme: 'dark' | 'light';
  readonly appVersion: string;
  readonly onToggleUiTheme: (next: 'dark' | 'light') => void;
  readonly onEnterComposer: (preset?: VisualStylePreset) => void;
  readonly onOpenEpisode: (episodeId: string) => void;
  readonly onOpenSettings: () => void;
}

const PIPELINE_STEPS = [
  {
    num: '01',
    title: '素材與逐字稿萃取',
    desc: '自動解析 Prompt、PDF 論文、技術文件或 YouTube 字幕，拆解為結構化分鏡 Beats。',
  },
  {
    num: '02',
    title: 'Edge / Gemini TTS 精準對軌',
    desc: '生成自然繁體中文語音旁白並鎖定毫秒級影格時間軸，確保畫面轉場與聲音零誤差同步。',
  },
  {
    num: '03',
    title: 'Remotion 1080p 60fps 渲染',
    desc: '程式化驅動 2D 向量動態元件與轉場音效，一鍵輸出高幀率、無鋸齒的科技解說成片。',
  },
] as const;

const BLOCK_CATEGORIES = [
  { preset: 'arch' as VisualStylePreset, label: '架構流程圖', Icon: Cpu },
  { preset: 'data' as VisualStylePreset, label: '數據儀表板', Icon: BarChart3 },
  { preset: 'mixed' as VisualStylePreset, label: '終端機與程式碼', Icon: Layers },
  { preset: 'mockup' as VisualStylePreset, label: '對話與系統介面', Icon: MessageSquare },
] as const;

/** 產品官網首頁：非對稱 Hero、互動預覽、真實近期專案牆與 Audio-First 工作流介紹 */
export const LandingPage: React.FC<LandingPageProps> = ({
  episodes,
  uiTheme,
  appVersion,
  onToggleUiTheme,
  onEnterComposer,
  onOpenEpisode,
  onOpenSettings,
}) => {
  const scrollToProjects = () => {
    document.getElementById('landing-recent-projects')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="wb-landing">
      {/* 1. 頂部極簡導覽列 */}
      <header className="wb-landing-nav">
        <div className="wb-landing-nav-inner">
          <div className="wb-landing-brand">
            <span className="wb-rail-brand" style={{ marginBottom: 0 }}>
              TE
            </span>
            <span className="wb-studio-brand-title">TECH EXPLAINER STUDIO</span>
          </div>

          <nav className="wb-landing-links" aria-label="主導覽">
            <button type="button" className="wb-landing-link active">
              官網首頁
            </button>
            <button
              type="button"
              className="wb-landing-link"
              onClick={() => onEnterComposer()}
            >
              AI 創作台
            </button>
            <button
              type="button"
              className="wb-landing-link"
              onClick={scrollToProjects}
            >
              近期專案 ({episodes.length})
            </button>
          </nav>

          <div className="wb-landing-nav-actions">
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

            <button
              type="button"
              className="wb-btn wb-btn-primary"
              style={{ padding: '8px 16px', fontSize: 13 }}
              onClick={() => onEnterComposer()}
            >
              開始製作影片
            </button>
          </div>
        </div>
      </header>

      <main className="wb-landing-main">
        {/* 2. 非對稱雙欄 Hero */}
        <section className="wb-landing-hero">
          <div className="wb-hero-copy">
            <div className="wb-hero-badge" style={{ alignSelf: 'flex-start' }}>
              <span className="wb-hero-dot" />
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                AUDIO-FIRST · 101+1 種 2D 動態圖解
              </span>
            </div>

            <h1 className="wb-landing-h1">
              用聲音與程式化動態圖解，重新定義科技影片剪輯
            </h1>

            <p className="wb-landing-lead">
              從 Prompt、技術文件 PDF 或 YouTube 連結出發，自動萃取核心架構並生成 Edge / Gemini TTS 語音旁白，精準對軌 101+1 種 2D 向量視覺積木，一鍵渲染 1080p 60fps 專業科技解說影片。
            </p>

            <div className="wb-landing-cta-row">
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                style={{ padding: '12px 22px', fontSize: 14.5 }}
                onClick={() => onEnterComposer()}
              >
                進入 AI 製片台
                <ArrowRight size={16} />
              </button>

              <button
                type="button"
                className="wb-btn"
                style={{ padding: '12px 18px', fontSize: 14 }}
                onClick={scrollToProjects}
              >
                瀏覽範例作品
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          <div className="wb-hero-visual">
            <HeroStudioPreview uiTheme={uiTheme} />
          </div>
        </section>

        {/* 3. 近期專案與範例作品牆 */}
        <section id="landing-recent-projects" className="wb-landing-section">
          <div className="wb-section-header">
            <div>
              <div className="wb-section-kicker">01 / RECENT PROJECTS</div>
              <h2 className="wb-section-title">近期專案與範例作品</h2>
            </div>

            <button
              type="button"
              className="wb-btn wb-btn-primary"
              style={{ padding: '8px 15px', fontSize: 13 }}
              onClick={() => onEnterComposer()}
            >
              <Plus size={15} />
              新增劇集
            </button>
          </div>

          {episodes.length > 0 ? (
            <div className="wb-project-grid">
              {episodes.slice(0, 4).map((ep, idx) => (
                <article
                  key={ep.episodeId}
                  className="wb-project-card"
                  onClick={() => onOpenEpisode(ep.episodeId)}
                >
                  <div className="wb-project-thumb">
                    <span className="wb-project-spec-tag">1080P 60FPS</span>
                    <div className="wb-project-thumb-diagram">
                      <span className="wb-thumb-node">0{idx + 1}</span>
                      <span className="wb-thumb-line" />
                      <span className="wb-thumb-node accent">
                        <Film size={13} />
                        {ep.beatCount || 0} BEATS
                      </span>
                      <span className="wb-thumb-line" />
                      <span className="wb-thumb-node">
                        {ep.outputs.fullMp4 ? 'MP4 READY' : 'TIMELINE'}
                      </span>
                    </div>
                  </div>

                  <div className="wb-project-body">
                    <h3 className="wb-project-title">{ep.title}</h3>
                    <div className="wb-project-meta">
                      <span>
                        {ep.totalSeconds > 0 ? `${Math.round(ep.totalSeconds)}s` : '待編譯'} ·{' '}
                        {ep.beatCount} 幕 · {ep.episodeId}
                      </span>
                      <span className="wb-project-open-link">
                        開啟剪輯室 <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="wb-empty-projects">
              <Video size={26} style={{ color: 'var(--accent)' }} />
              <div style={{ fontWeight: 700, fontSize: 15 }}>尚未建立任何解說專案</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                點擊右上角「新增劇集」或「進入 AI 製片台」，立即用一句話或一份文件生成你的第一部科技解說影片。
              </div>
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                onClick={() => onEnterComposer()}
              >
                立即建立第一部作品
              </button>
            </div>
          )}
        </section>

        {/* 4. Audio-First 引擎與 101+1 視覺積木非對稱 Bento 區塊 */}
        <section className="wb-landing-section wb-bento-split">
          <div className="wb-bento-card">
            <div className="wb-section-kicker">02 / PIPELINE ARCHITECTURE</div>
            <h2 className="wb-section-title" style={{ marginBottom: 16 }}>
              Audio-First 聲音先行製片引擎
            </h2>

            <div className="wb-pipeline-grid">
              {PIPELINE_STEPS.map((step) => (
                <div key={step.num} className="wb-pipeline-step">
                  <div className="wb-pipeline-num">{step.num}</div>
                  <div className="wb-pipeline-title">{step.title}</div>
                  <div className="wb-pipeline-desc">{step.desc}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="wb-bento-card">
            <div className="wb-section-kicker">03 / VISUAL BLOCKS</div>
            <h2 className="wb-section-title" style={{ marginBottom: 16 }}>
              101+1 種不重複 2D 視覺積木
            </h2>

            <div className="wb-block-cat-grid">
              {BLOCK_CATEGORIES.map(({ label, Icon }) => (
                <div key={label} className="wb-block-cat-btn">
                  <Icon size={16} style={{ color: 'var(--accent)' }} />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 5. 極簡頁尾 */}
      <footer className="wb-landing-footer">
        <div className="wb-landing-footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="wb-studio-brand-title">TECH EXPLAINER STUDIO</span>
            <span className="wb-kbd">v{appVersion} · Audio-First Engine</span>
          </div>
          <button
            type="button"
            className="wb-landing-link"
            onClick={onOpenSettings}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Settings size={14} />
            AI 引擎設定
          </button>
        </div>
      </footer>
    </div>
  );
};
