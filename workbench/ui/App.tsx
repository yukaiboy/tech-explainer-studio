import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  History,
  Loader2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
  UploadCloud,
  Video,
} from 'lucide-react';
import {
  AiEngineConfig,
  EpisodeDetailResponse,
  EpisodeSummaryItem,
  StagedSource,
  WorkbenchPreferences,
} from './types';
import { ComposerDraftPayload, QuickComposer } from './QuickComposer';
import { LandingPage } from './components/LandingPage';
import { EpisodeWorkspace } from './EpisodeWorkspace';
import { AiSettingsModal } from './AiSettingsModal';
import { ChangelogModal } from './ChangelogModal';
import { acquireModalPasteLock } from './pasteCoordinator';

// 由 vite.config.ts 於建置時從 package.json 注入
declare const __APP_VERSION__: string;

const PREFS_STORAGE_KEY = 'tech_explainer_workbench_prefs_v1';
const UI_THEME_STORAGE_KEY = 'tech_explainer_ui_theme_v1';

type UiThemeMode = 'dark' | 'light';

function loadInitialUiTheme(): UiThemeMode {
  try {
    const raw = localStorage.getItem(UI_THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // ignore
  }
  return 'dark';
}

const DEFAULT_PREFS: WorkbenchPreferences = {
  sourceMode: 'rewrite',
  durationPreset: 'auto',
  customDurationSec: 15,
  tonePreset: 'popular',
  visualStylePreset: 'mixed',
  model: 'flash',
  themeName: 'innoluxDark',
  voice: 'zh-TW-HsiaoChenNeural',
  rate: '+10%',
  channelName: 'YuKai AI影片',
  autoRenderMp4: false,
  requireStoryboardReview: true,
};

function loadInitialPrefs(): WorkbenchPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_PREFS;
}

const BUILTIN_DEMO_IDS = new Set(['demo-agent', 'skill-store', 'slides-rescue']);

export const App: React.FC = () => {
  const [uiTheme, setUiTheme] = useState<UiThemeMode>(loadInitialUiTheme);
  const [showLanding, setShowLanding] = useState(true);
  const [prefs, setPrefs] = useState<WorkbenchPreferences>(loadInitialPrefs);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', uiTheme);
    try {
      localStorage.setItem(UI_THEME_STORAGE_KEY, uiTheme);
    } catch {
      // ignore
    }
  }, [uiTheme]);
  const [sources, setSources] = useState<StagedSource[]>([]);
  const [episodes, setEpisodes] = useState<EpisodeSummaryItem[]>([]);
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);
  const [activeDetail, setActiveDetail] = useState<EpisodeDetailResponse | null>(null);
  const [agyConnected, setAgyConnected] = useState<boolean | null>(null);
  const [agyMessage, setAgyMessage] = useState('');
  const [engineConnected, setEngineConnected] = useState<boolean>(false);
  const [engineMessage, setEngineMessage] = useState('');
  const [aiConfig, setAiConfig] = useState<AiEngineConfig | null>(null);
  const [showAiModal, setShowAiModal] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [confirmDeleteEp, setConfirmDeleteEp] = useState<EpisodeSummaryItem | null>(null);
  const [deletingEpId, setDeletingEpId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState('');
  const [confirmRegenEp, setConfirmRegenEp] = useState<EpisodeSummaryItem | null>(null);
  const [regenEpId, setRegenEpId] = useState<string | null>(null);
  const [regenError, setRegenError] = useState('');
  const [restoringEpId, setRestoringEpId] = useState<string | null>(null);
  const [composerDraft, setComposerDraft] = useState<ComposerDraftPayload | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showChangelogModal, setShowChangelogModal] = useState(false);

  useEffect(() => {
    if (!showAiModal && !showChangelogModal && !confirmDeleteEp && !confirmRegenEp) return;
    return acquireModalPasteLock('app-shell-modal');
  }, [showAiModal, showChangelogModal, confirmDeleteEp, confirmRegenEp]);
  const [appVersion, setAppVersion] = useState<string>(() =>
    typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.1.0'
  );

  // 按 Esc 快速收合左側抽屜
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const handlePrefsChange = (next: WorkbenchPreferences) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const fetchHealth = useCallback(async () => {
    try {
      const [rHealth, rAi] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/ai-config'),
      ]);
      if (rHealth.ok) {
        const data = await rHealth.json();
        if (typeof data.version === 'string' && data.version) {
          setAppVersion(data.version);
        }
        setAgyConnected(Boolean(data.antigravity?.connected));
        setAgyMessage(data.antigravity?.message || '');
        if (data.engine && typeof data.engine.connected === 'boolean') {
          setEngineConnected(Boolean(data.engine.connected));
          setEngineMessage(data.engine.message || '');
        } else {
          setEngineConnected(Boolean(data.antigravity?.connected));
          setEngineMessage(data.antigravity?.message || '');
        }
      }
      if (rAi.ok) {
        const aiData = await rAi.json();
        if (aiData.config) {
          setAiConfig(aiData.config);
          if (aiData.config.defaultChannelName) {
            setPrefs((prev) => ({ ...prev, channelName: aiData.config.defaultChannelName }));
          }
        }
      }
    } catch {
      setAgyConnected(false);
      setEngineConnected(false);
    }
  }, []);

  const fetchSources = useCallback(async () => {
    const r = await fetch('/api/sources');
    if (r.ok) {
      const data = await r.json();
      setSources(data.sources || []);
    }
  }, []);

  const fetchEpisodes = useCallback(async (): Promise<boolean> => {
    try {
      const r = await fetch('/api/episodes');
      if (r.ok) {
        const data = await r.json();
        setEpisodes(data.episodes || []);
        return true;
      }
    } catch {
      // 後端剛啟動尚未就緒時允許靜默重試
    }
    return false;
  }, []);

  const fetchActiveDetail = useCallback(async (epId: string) => {
    const r = await fetch(`/api/episodes/${epId}`);
    if (r.ok) {
      const data: EpisodeDetailResponse = await r.json();
      setActiveDetail(data);
    } else if (r.status === 404) {
      // 若單集在伺服器上不存在（例如換機部署或已被刪除），自動退出該分鏡頁避免無限 404 輪詢
      setActiveEpisodeId((cur) => (cur === epId ? null : cur));
      setActiveDetail(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initLoad = async () => {
      fetchHealth();
      fetchSources();
      const ok = await fetchEpisodes();
      if (!ok && !cancelled) {
        for (const delay of [800, 1600, 3000]) {
          await new Promise((r) => setTimeout(r, delay));
          if (cancelled) break;
          fetchHealth();
          fetchSources();
          if (await fetchEpisodes()) break;
        }
      }
    };
    initLoad();
    return () => {
      cancelled = true;
    };
  }, [fetchHealth, fetchSources, fetchEpisodes]);

  // 切換單集時載入完整明細
  useEffect(() => {
    if (!activeEpisodeId) {
      setActiveDetail(null);
      return;
    }
    fetchActiveDetail(activeEpisodeId);
  }, [activeEpisodeId, fetchActiveDetail]);

  const hasActiveWork = useMemo(
    () =>
      episodes.some(
        (e) =>
          e.job?.runState === 'RUN_STATE_RUNNING' ||
          (e.activeRenders && e.activeRenders.length > 0)
      ) ||
      activeDetail?.job?.runState === 'RUN_STATE_RUNNING' ||
      Boolean(activeDetail?.renders?.some((r) => r.status === 'running')),
    [episodes, activeDetail]
  );

  const pollingInFlightRef = useRef(false);

  // 定期輪詢進行中任務與渲染進度（僅依賴 hasActiveWork / activeEpisodeId，避免每次資料更新重建計時器）
  useEffect(() => {
    const runPoll = async () => {
      if (document.visibilityState !== 'visible' || pollingInFlightRef.current) return;
      pollingInFlightRef.current = true;
      try {
        await fetchEpisodes();
        if (activeEpisodeId) {
          await fetchActiveDetail(activeEpisodeId);
        }
      } finally {
        pollingInFlightRef.current = false;
      }
    };

    const intervalMs = hasActiveWork ? 2500 : 15000;
    const timer = setInterval(runPoll, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void runPoll();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [hasActiveWork, activeEpisodeId, fetchEpisodes, fetchActiveDetail]);

  const handleAddUrl = async (urlText: string) => {
    const r = await fetch('/api/sources/url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: urlText }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.detail || '解析網址失敗');
    }
    const data = await r.json();
    setSources(data.sources || []);
  };

  const handleAddText = async (title: string, content: string) => {
    const r = await fetch('/api/sources/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.detail || '新增文字失敗');
    }
    const data = await r.json();
    setSources(data.sources || []);
  };

  const uploadQueueRef = useRef<Promise<void>>(Promise.resolve());

  const handleUploadFiles = useCallback((files: File[]) => {
    const task = uploadQueueRef.current.then(async () => {
      let latest: StagedSource[] | null = null;
      for (const f of files) {
        const form = new FormData();
        form.append('file', f);
        const r = await fetch('/api/sources/upload', { method: 'POST', body: form });
        if (!r.ok) {
          const err = await r.json().catch(() => ({}));
          throw new Error(err.detail || `上傳 ${f.name} 失敗`);
        }
        const data = await r.json();
        latest = data.sources || [];
      }
      if (latest !== null) {
        setSources(latest);
      }
    });
    uploadQueueRef.current = task.catch(() => {});
    return task;
  }, []);

  const handleUpdateSource = async (
    id: string,
    updates: Partial<Pick<StagedSource, 'title' | 'content' | 'enabled'>>
  ) => {
    const r = await fetch(`/api/sources/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (r.ok) {
      const data = await r.json();
      setSources(data.sources || []);
    }
  };

  const handleDeleteSource = async (id: string) => {
    const r = await fetch(`/api/sources/${id}`, { method: 'DELETE' });
    if (r.ok) {
      const data = await r.json();
      setSources(data.sources || []);
    }
  };

  const handleClearSources = async () => {
    const r = await fetch('/api/sources', { method: 'DELETE' });
    if (r.ok) setSources([]);
  };

  const handleConfirmDeleteEpisode = async () => {
    if (!confirmDeleteEp) return;
    const targetId = confirmDeleteEp.episodeId;
    setDeletingEpId(targetId);
    setDeleteError('');
    try {
      const r = await fetch(`/api/episodes/${targetId}`, { method: 'DELETE' });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '刪除單集失敗');
      }
      const data = await r.json();
      setEpisodes(data.episodes || []);
      if (activeEpisodeId === targetId) {
        setActiveEpisodeId(null);
      }
      setConfirmDeleteEp(null);
    } catch (err: any) {
      setDeleteError(err?.message || '刪除單集失敗');
    } finally {
      setDeletingEpId(null);
    }
  };

  const handleConfirmRegenerateEpisode = async () => {
    if (!confirmRegenEp) return;
    const targetId = confirmRegenEp.episodeId;
    setRegenEpId(targetId);
    setRegenError('');
    try {
      const r = await fetch(`/api/episodes/${targetId}/regenerate`, { method: 'POST' });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '立即重新產生失敗');
      }
      setConfirmRegenEp(null);
      await fetchEpisodes();
      setActiveEpisodeId(targetId);
      await fetchActiveDetail(targetId);
    } catch (err: any) {
      setRegenError(err?.message || '立即重新產生失敗');
    } finally {
      setRegenEpId(null);
    }
  };

  const handleRestoreToComposer = async (ep: EpisodeSummaryItem) => {
    setRestoringEpId(ep.episodeId);
    try {
      const r = await fetch(`/api/episodes/${ep.episodeId}/restore-to-composer`, {
        method: 'POST',
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '載入原任務條件失敗');
      }
      const data = await r.json();
      setSources(data.sources || []);
      if (data.draft) {
        handlePrefsChange({
          ...prefs,
          sourceMode: data.draft.sourceMode || prefs.sourceMode,
          durationPreset: data.draft.durationPreset || prefs.durationPreset,
          customDurationSec:
            typeof data.draft.customDurationSec === 'number'
              ? data.draft.customDurationSec
              : prefs.customDurationSec ?? 15,
          tonePreset: data.draft.tonePreset || prefs.tonePreset,
          visualStylePreset: data.draft.visualStylePreset || prefs.visualStylePreset,
          model: data.draft.model || prefs.model,
          themeName: data.draft.themeName || prefs.themeName,
          voice: data.draft.voice || prefs.voice,
          rate: data.draft.rate || prefs.rate,
          channelName: data.draft.channelName ?? prefs.channelName,
          autoRenderMp4: Boolean(data.draft.autoRenderMp4),
        });
        setComposerDraft({
          key: Date.now(),
          prompt: data.draft.prompt || '',
          episodeId: data.draft.episodeId || ep.episodeId,
        });
      }
      setActiveEpisodeId(null);
      setDrawerOpen(false);
    } catch (err: any) {
      alert(err?.message || '回填任務條件失敗');
    } finally {
      setRestoringEpId(null);
    }
  };

  const handleSubmitJob = async (
    prompt: string,
    customEpisodeId: string,
    overwriteExisting = false
  ) => {
    const enabledIds = sources.filter((s) => s.enabled).map((s) => s.id);
    const r = await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        episodeId: customEpisodeId,
        sourceIds: enabledIds,
        sourceMode: prefs.sourceMode,
        durationPreset: prefs.durationPreset,
        customDurationSec:
          prefs.durationPreset === 'custom'
            ? Math.max(5, Math.min(900, Math.round(prefs.customDurationSec || 15)))
            : undefined,
        tonePreset: prefs.tonePreset,
        visualStylePreset: prefs.visualStylePreset || 'mixed',
        model: prefs.model,
        themeName: prefs.themeName,
        voice: prefs.voice,
        rate: prefs.rate,
        channelName: prefs.channelName,
        autoRenderMp4: prefs.autoRenderMp4,
        requireStoryboardReview: prefs.requireStoryboardReview ?? true,
        clearStagedAfterSubmit: true,
        overwriteExisting,
      }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({}));
      throw new Error(err.detail || '發起製片任務失敗');
    }
    const data = await r.json();
    setSources([]);
    setComposerDraft(null);
    await fetchEpisodes();
    if (data.job?.episodeId) {
      setShowLanding(false);
      setActiveEpisodeId(data.job.episodeId);
    }
  };

  if (showLanding && !activeEpisodeId) {
    return (
      <>
        <LandingPage
          episodes={episodes}
          uiTheme={uiTheme}
          appVersion={appVersion}
          onToggleUiTheme={setUiTheme}
          onEnterComposer={(preset) => {
            if (preset) {
              handlePrefsChange({ ...prefs, visualStylePreset: preset });
            }
            setShowLanding(false);
          }}
          onOpenEpisode={(episodeId) => {
            setShowLanding(false);
            setActiveEpisodeId(episodeId);
          }}
          onOpenSettings={() => setShowAiModal(true)}
        />
        <ChangelogModal
          open={showChangelogModal}
          currentVersion={appVersion}
          onClose={() => setShowChangelogModal(false)}
        />
        {showAiModal && aiConfig && (
          <AiSettingsModal
            initialConfig={aiConfig}
            agyConnected={agyConnected}
            onClose={() => setShowAiModal(false)}
            onSaved={(next) => {
              setAiConfig(next);
              if (typeof next.defaultChannelName === 'string') {
                handlePrefsChange({ ...prefs, channelName: next.defaultChannelName });
              }
              fetchEpisodes();
            }}
          />
        )}
      </>
    );
  }

  return (
    <div
      className="wb-shell"
      onDragOver={(e) => {
        e.preventDefault();
        if (!activeEpisodeId) setIsDraggingOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingOver(false);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (activeEpisodeId) return;
        const dropped = Array.from(e.dataTransfer.files || []);
        if (dropped.length > 0) {
          await handleUploadFiles(dropped);
        }
      }}
    >
      {isDraggingOver && !activeEpisodeId && (
        <div className="wb-drop-overlay">
          <UploadCloud size={48} style={{ color: 'var(--accent-bright)' }} />
          <div style={{ fontSize: 20, fontWeight: 800 }}>放開滑鼠立即匯入來源素材</div>
          <div style={{ fontSize: 13.5, color: 'var(--text-muted)' }}>
            支援 PDF、Word (.docx)、Markdown、TXT 與架構圖片／螢幕截圖
          </div>
        </div>
      )}

      {/* 左側極簡收合導覽條（56px） */}
      <div className="wb-rail">
        <button
          type="button"
          className="wb-rail-brand"
          style={{ border: 'none', cursor: 'pointer' }}
          title="返回產品官網首頁"
          onClick={() => {
            setActiveEpisodeId(null);
            setShowLanding(true);
            setDrawerOpen(false);
          }}
        >
          TE
        </button>

        <button
          type="button"
          className="wb-rail-btn"
          title="展開單集任務抽屜"
          onClick={() => setDrawerOpen(true)}
        >
          <PanelLeftOpen size={17} />
          {episodes.length > 0 && <span className="wb-rail-badge">{episodes.length}</span>}
        </button>

        <button
          type="button"
          className={`wb-rail-btn ${!activeEpisodeId ? 'active' : ''}`}
          title="新建解說影片"
          onClick={() => {
            setComposerDraft(null);
            setActiveEpisodeId(null);
            setDrawerOpen(false);
          }}
        >
          <Plus size={17} />
        </button>

        {episodes.some(
          (e) =>
            e.job?.runState === 'RUN_STATE_RUNNING' ||
            (e.activeRenders && e.activeRenders.length > 0)
        ) && (
          <button
            type="button"
            className="wb-rail-btn"
            title="有進行中任務，點擊展開查看"
            onClick={() => setDrawerOpen(true)}
            style={{ borderColor: 'var(--border-accent)', color: 'var(--accent-bright)' }}
          >
            <Loader2 size={16} className="spin" />
          </button>
        )}

        <div style={{ flex: 1 }} />

        <button
          type="button"
          className="wb-rail-btn"
          title={uiTheme === 'dark' ? '切換為淺色紙感介面' : '切換為深色石墨介面'}
          onClick={() => setUiTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        >
          {uiTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button
          type="button"
          className="wb-rail-btn"
          title={`版本更新履歷 (v${appVersion})`}
          onClick={() => setShowChangelogModal(true)}
        >
          <History size={16} />
        </button>

        <button
          type="button"
          className="wb-rail-btn"
          title="AI 引擎與語音設定"
          onClick={() => setShowAiModal(true)}
        >
          <Settings size={16} />
        </button>
      </div>

      {/* 抽屜開啟時的半透明背景遮罩 */}
      {drawerOpen && (
        <div
          className="wb-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* 左側抽屜式作品與任務欄 */}
      <aside className={`wb-sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="wb-brand" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="wb-brand-badge">
              <Video size={18} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontWeight: 800, fontSize: 14.5 }}>Tech Explainer</span>
                <button
                  type="button"
                  className="wb-pill"
                  onClick={() => setShowChangelogModal(true)}
                  title="查看版本更新履歷"
                  style={{
                    padding: '1px 7px',
                    fontSize: 10.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: 'var(--accent-soft)',
                    borderColor: 'var(--border-accent)',
                    color: 'var(--accent-bright)',
                  }}
                >
                  v{appVersion}
                </button>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>動態圖解製片工作台</div>
            </div>
          </div>
          <button
            type="button"
            className="wb-ep-del-btn"
            title="收合側邊欄 (Esc)"
            onClick={() => setDrawerOpen(false)}
          >
            <PanelLeftClose size={16} />
          </button>
        </div>

        <button
          className="wb-new-btn"
          onClick={() => {
            setComposerDraft(null);
            setActiveEpisodeId(null);
            setDrawerOpen(false);
          }}
        >
          <Plus size={17} />
          新建解說影片
        </button>

        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', padding: '4px 6px 0', fontWeight: 700 }}>
          單集作品與進行中任務 ({episodes.length})
        </div>

        <div className="wb-ep-list">
          {episodes.map((ep) => {
            const isRunning = ep.job?.runState === 'RUN_STATE_RUNNING';
            const isRendering = ep.activeRenders && ep.activeRenders.length > 0;
            const selected = activeEpisodeId === ep.episodeId;
            const isDemo = BUILTIN_DEMO_IDS.has(ep.episodeId);

            return (
              <div
                key={ep.episodeId}
                role="button"
                tabIndex={0}
                className={`wb-ep-item ${selected ? 'active' : ''}`}
                onClick={() => {
                  setActiveEpisodeId(ep.episodeId);
                  setDrawerOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveEpisodeId(ep.episodeId);
                    setDrawerOpen(false);
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
                  {isRunning || isRendering ? (
                    <Loader2 size={13} className="spin" style={{ color: 'var(--accent-bright)', flexShrink: 0 }} />
                  ) : ep.outputs.fullMp4 ? (
                    <CheckCircle2 size={13} style={{ color: 'var(--success)', flexShrink: 0 }} />
                  ) : (
                    <Film size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                  )}
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: 13,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      flex: 1,
                    }}
                    title={ep.title}
                  >
                    {ep.title}
                  </span>
                  <button
                    type="button"
                    className="wb-ep-del-btn"
                    disabled={isRunning || isRendering || regenEpId === ep.episodeId}
                    title={`以原本條件立即重新產生 ${ep.episodeId}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRegenError('');
                      setConfirmRegenEp(ep);
                    }}
                  >
                    <RotateCcw size={13} />
                  </button>
                  <button
                    type="button"
                    className="wb-ep-del-btn"
                    disabled={isRunning || isRendering || restoringEpId === ep.episodeId}
                    title={`帶入原本條件與素材回到拆解輸入畫面`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRestoreToComposer(ep);
                    }}
                  >
                    {restoringEpId === ep.episodeId ? (
                      <Loader2 size={13} className="spin" />
                    ) : (
                      <Pencil size={13} />
                    )}
                  </button>
                  <button
                    type="button"
                    className="wb-ep-del-btn"
                    title={`刪除單集 ${ep.episodeId}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteError('');
                      setConfirmDeleteEp(ep);
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 11.5,
                    color: 'var(--text-muted)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span>{ep.episodeId}</span>
                    {isDemo && (
                      <span
                        style={{
                          fontSize: 10,
                          padding: '0px 5px',
                          borderRadius: 4,
                          background: 'rgba(255,255,255,0.06)',
                          color: 'var(--text-muted)',
                        }}
                      >
                        範例
                      </span>
                    )}
                  </span>
                  <span>
                    {isRunning
                      ? ep.job?.phase === 'storyboard_planning'
                        ? '規劃分鏡大綱...'
                        : 'AI 製片中...'
                      : isRendering
                        ? `渲染 ${ep.activeRenders[0].progress}%`
                        : ep.totalSeconds > 0
                          ? `${Math.round(ep.totalSeconds)}s · ${ep.beatCount}幕`
                          : ep.hasStoryboard
                            ? `待審核分鏡 · ${ep.beatCount}幕`
                            : '待編譯'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* 底部 AI 引擎狀態與設定按鈕 */}
        <button
          type="button"
          onClick={() => setShowAiModal(true)}
          title={
            engineConnected
              ? `點擊設定 AI 與語音引擎${engineMessage ? `（${engineMessage}）` : ''}`
              : `引擎未連線：${engineMessage || agyMessage || '請點擊檢查設定'}`
          }
          style={{
            width: '100%',
            padding: '9px 11px',
            borderRadius: 10,
            background: 'rgba(255,255,255,0.035)',
            border: '1px solid var(--border-subtle)',
            fontSize: 11.5,
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            textAlign: 'left',
          }}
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
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {!aiConfig || aiConfig.provider === 'antigravity'
              ? agyConnected
                ? '引擎：Antigravity'
                : '引擎：本機 CLI 備援'
              : aiConfig.provider === 'local'
                ? `本機 AI：${aiConfig.localModel}`
                : aiConfig.provider === 'innolux'
                  ? `INNOLUX：${aiConfig.innoluxModel}`
                  : `自訂 API：${aiConfig.openaiModel}`}
            {aiConfig?.ttsProvider === 'innolux_tts'
              ? ' · INNOLUX語音'
              : aiConfig?.ttsProvider === 'openai_tts'
                ? ' · 內網TTS'
                : aiConfig?.ttsProvider === 'windows_sapi'
                  ? ' · 離線TTS'
                  : ''}
          </span>
          <Settings size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        </button>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right', paddingTop: 2 }}>
          v{__APP_VERSION__}
        </div>
      </aside>

      {/* 主畫面：新任務輸入台 vs 單集快編預覽台 */}
      <main className="wb-main">
        {!activeEpisodeId ? (
          <QuickComposer
            sources={sources}
            prefs={prefs}
            aiConfig={aiConfig}
            engineConnected={engineConnected}
            engineMessage={engineMessage}
            uiTheme={uiTheme}
            onToggleUiTheme={setUiTheme}
            initialDraft={composerDraft}
            onChangePrefs={handlePrefsChange}
            onAddUrl={handleAddUrl}
            onAddText={handleAddText}
            onUploadFiles={handleUploadFiles}
            onUpdateSource={handleUpdateSource}
            onDeleteSource={handleDeleteSource}
            onClearSources={handleClearSources}
            onSubmitJob={handleSubmitJob}
          />
        ) : activeDetail ? (
          <EpisodeWorkspace
            detail={activeDetail}
            defaultTheme={prefs.themeName}
            defaultChannelName={prefs.channelName}
            aiConfig={aiConfig}
            onRefresh={async () => {
              await fetchEpisodes();
              await fetchActiveDetail(activeEpisodeId);
            }}
          />
        ) : (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--text-muted)' }}>
            <Loader2 size={28} className="spin" />
          </div>
        )}
      </main>

      <ChangelogModal
        open={showChangelogModal}
        currentVersion={appVersion}
        onClose={() => setShowChangelogModal(false)}
      />

      {showAiModal && aiConfig && (
        <AiSettingsModal
          initialConfig={aiConfig}
          agyConnected={agyConnected}
          onClose={() => setShowAiModal(false)}
          onSaved={(next) => {
            setAiConfig(next);
            if (typeof next.defaultChannelName === 'string') {
              handlePrefsChange({ ...prefs, channelName: next.defaultChannelName });
            }
            fetchEpisodes();
            if (activeEpisodeId) {
              fetchActiveDetail(activeEpisodeId);
            }
          }}
        />
      )}

      {/* 立即重新產生確認視窗 */}
      {confirmRegenEp && (
        <div
          className="wb-modal-backdrop"
          onClick={() => !regenEpId && setConfirmRegenEp(null)}
        >
          <div
            className="wb-modal"
            style={{ width: 'min(460px, 92vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: '18px 22px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontWeight: 800,
                fontSize: 16,
                color: 'var(--accent-bright)',
              }}
            >
              <RotateCcw size={18} style={{ color: 'var(--accent-bright)' }} />
              確定要以原本條件立即重新產生嗎？
            </div>

            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                  {confirmRegenEp.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                  ID: {confirmRegenEp.episodeId}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  模型：
                  {aiConfig?.provider === 'innolux'
                    ? aiConfig.innoluxModel
                    : aiConfig?.provider === 'openai_compat'
                      ? aiConfig.openaiModel
                      : aiConfig?.provider === 'local'
                        ? aiConfig.localModel
                        : confirmRegenEp.job?.model || 'flash'}{' '}
                  · 語速：{confirmRegenEp.job?.rate || '+10%'} · 來源素材：{confirmRegenEp.job?.sourceCount ?? 0} 項
                </div>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                將直接沿用此任務當初的條件與素材重新呼叫 AI 編寫劇本並重算配音，**覆蓋**目前單集（不會影響你目前拆解畫面裡的暫存素材）。
              </div>

              {regenError && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--danger-soft)',
                    color: '#ff8da1',
                    fontSize: 12.5,
                  }}
                >
                  {regenError}
                </div>
              )}
            </div>

            <div
              style={{
                padding: '12px 22px 16px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
              }}
            >
              <button
                type="button"
                className="wb-btn wb-btn-secondary"
                disabled={!!regenEpId}
                onClick={() => setConfirmRegenEp(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="wb-btn wb-btn-primary"
                disabled={!!regenEpId}
                onClick={handleConfirmRegenerateEpisode}
              >
                {regenEpId ? <Loader2 size={14} className="spin" /> : <RotateCcw size={14} />}
                {regenEpId ? '啟動中...' : '確認立即重跑'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 單集刪除確認視窗 */}
      {confirmDeleteEp && (
        <div
          className="wb-modal-backdrop"
          onClick={() => !deletingEpId && setConfirmDeleteEp(null)}
        >
          <div
            className="wb-modal"
            style={{ width: 'min(460px, 92vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: '18px 22px 14px',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontWeight: 800,
                fontSize: 16,
                color: '#ff8da1',
              }}
            >
              <AlertTriangle size={18} style={{ color: 'var(--danger)' }} />
              確定要刪除此單集作品嗎？
            </div>

            <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  padding: '11px 14px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.035)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                  {confirmDeleteEp.title}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                  ID: {confirmDeleteEp.episodeId}
                </div>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                將一併移除此單集的劇本 JSON、時間軸、配音音檔（<code>public/audio/{confirmDeleteEp.episodeId}</code>）與已匯出的 MP4／SRT 檔案，刪除後無法復原。
              </div>

              {deleteError && (
                <div
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: 'var(--danger-soft)',
                    color: '#ff8da1',
                    fontSize: 12.5,
                  }}
                >
                  {deleteError}
                </div>
              )}
            </div>

            <div
              style={{
                padding: '14px 22px',
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 10,
              }}
            >
              <button
                type="button"
                className="wb-btn"
                disabled={!!deletingEpId}
                onClick={() => setConfirmDeleteEp(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="wb-btn"
                disabled={!!deletingEpId}
                onClick={handleConfirmDeleteEpisode}
                style={{
                  background: 'var(--danger)',
                  borderColor: 'var(--danger)',
                  color: '#180609',
                  fontWeight: 800,
                }}
              >
                {deletingEpId ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
                {deletingEpId ? '刪除清理中...' : '確認永久刪除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
