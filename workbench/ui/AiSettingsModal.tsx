import React, { useEffect, useState } from 'react';
import {
  Check,
  Cpu,
  Eye,
  EyeOff,
  FolderOpen,
  Loader2,
  RefreshCw,
  Volume2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  AiEngineConfig,
  AiProviderType,
  INNOLUX_LLM_MODELS,
  INNOLUX_TTS_VOICES,
  TtsProviderType,
} from './types';

interface AiSettingsModalProps {
  initialConfig: AiEngineConfig;
  agyConnected: boolean | null;
  onClose: () => void;
  onSaved: (next: AiEngineConfig) => void;
}

interface SapiVoiceInfo {
  name: string;
  culture: string;
  gender: string;
}

const DEFAULT_INNOLUX_TTS_ENDPOINT =
  'http://innoai.cminl.oa/agency/proxy/google/v1beta/models/gemini-3.1-flash-tts-preview:generateContent';

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  initialConfig,
  agyConnected,
  onClose,
  onSaved,
}) => {
  const [activeTab, setActiveTab] = useState<'llm' | 'tts' | 'output'>('llm');
  const [cfg, setCfg] = useState<AiEngineConfig>({
    defaultChannelName: 'YuKai AI影片',
    outputDir: 'out',
    innoluxTtsEndpoint: DEFAULT_INNOLUX_TTS_ENDPOINT,
    innoluxTtsApiKey: '',
    innoluxTtsVoice: 'Kore',
    ...initialConfig,
    innoluxApiKey: initialConfig.innoluxApiKey ?? '',
    innoluxModel: initialConfig.innoluxModel || 'gemini-3-flash-preview',
  });
  const [resolvedOutPath, setResolvedOutPath] = useState('');
  const [managedBySkillStore, setManagedBySkillStore] = useState(false);
  const [serverModels, setServerModels] = useState<Array<{ name: string; label: string; platform: string }> | null>(null);
  const [pickingFolder, setPickingFolder] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [localModels, setLocalModels] = useState<string[]>([]);
  const [sapiVoices, setSapiVoices] = useState<SapiVoiceInfo[]>([]);
  const [detecting, setDetecting] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/ai-config/tts-voices')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.voices) setSapiVoices(data.voices);
      })
      .catch(() => {});

    fetch('/api/ai-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.resolvedOutputDir) setResolvedOutPath(data.resolvedOutputDir);
        if (data?.managedBy === 'skill-store') {
          setManagedBySkillStore(true);
          setCfg((prev) => ({ ...prev, provider: 'innolux' }));
          if (Array.isArray(data.serverModels)) {
            setServerModels(data.serverModels);
          }
        }
      })
      .catch(() => {});
  }, []);

  const handlePickFolder = async () => {
    setPickingFolder(true);
    setStatusMsg(null);
    try {
      const r = await fetch('/api/pick-folder', { method: 'POST' });
      const data = await r.json();
      if (data?.ok && data.path) {
        setCfg((prev) => ({ ...prev, outputDir: data.path }));
        setResolvedOutPath(data.path);
        setStatusMsg({ ok: true, text: `📂 已選取輸出路徑：${data.path}` });
      } else if (data?.message) {
        setStatusMsg({ ok: false, text: `⚠️ ${data.message}` });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: `❌ 開啟資料夾選擇器失敗：${err?.message || err}` });
    } finally {
      setPickingFolder(false);
    }
  };

  const handleOpenCurrentOutputFolder = async () => {
    try {
      const r = await fetch('/api/open-path', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'out' }),
      });
      const data = await r.json();
      if (data?.opened) {
        setStatusMsg({ ok: true, text: `📂 已在檔案總管開啟：${data.opened}` });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: `❌ 開啟資料夾失敗：${err?.message || err}` });
    }
  };

  const setProvider = (p: AiProviderType) => {
    setCfg((prev) => ({ ...prev, provider: p }));
    setStatusMsg(null);
  };

  const setTtsProvider = (tp: TtsProviderType) => {
    setCfg((prev) => ({ ...prev, ttsProvider: tp }));
    setStatusMsg(null);
  };

  const handleDetectLocalModels = async (overrideBase?: string) => {
    const base = overrideBase || cfg.localBaseUrl;
    setDetecting(true);
    setStatusMsg(null);
    try {
      const params = new URLSearchParams({
        baseUrl: base,
        apiKey: cfg.localApiKey || '',
      });
      const r = await fetch(`/api/ai-config/local-models?${params.toString()}`);
      const data = await r.json();
      const models: string[] = data.models || [];
      setLocalModels(models);
      if (models.length > 0) {
        if (!models.includes(cfg.localModel)) {
          setCfg((prev) => ({ ...prev, localBaseUrl: base, localModel: models[0] }));
        }
        setStatusMsg({ ok: true, text: `✅ 偵測到 ${models.length} 個本機模型！` });
      } else {
        setStatusMsg({
          ok: false,
          text: '⚠️ 未偵測到執行中的本機模型，請確認 Ollama 或 LM Studio Server 已啟動',
        });
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: `❌ 偵測失敗：${err?.message || err}` });
    } finally {
      setDetecting(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    try {
      if (activeTab === 'llm') {
        const r = await fetch('/api/ai-config/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg),
        });
        const data = await r.json();
        setStatusMsg({ ok: Boolean(data.ok), text: data.message || '測試完成' });
      } else {
        const r = await fetch('/api/ai-config/test-tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg),
        });
        const data = await r.json();
        setStatusMsg({ ok: Boolean(data.ok), text: data.message || '語音測試完成' });
        if (data.ok && data.audioBase64) {
          const audio = new Audio(`data:${data.mimeType || 'audio/mpeg'};base64,${data.audioBase64}`);
          audio.play().catch(() => {});
        }
      }
    } catch (err: any) {
      setStatusMsg({ ok: false, text: `❌ 連線測試失敗：${err?.message || err}` });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/ai-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      onSaved(data.config);
      onClose();
    } catch (err: any) {
      setStatusMsg({ ok: false, text: `❌ 儲存失敗：${err?.message || err}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div className="wb-modal" style={{ width: 'min(740px, 95vw)' }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 16 }}>
            ⚙️ 工作台全域設定（AI / 語音 / 品牌角標與輸出路徑）
          </div>
          <button className="wb-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* 三頁籤切換：LLM 劇本引擎 / TTS 語音引擎 / 品牌角標與輸出路徑 */}
        <div
          style={{
            display: 'flex',
            gap: 6,
            flexWrap: 'wrap',
            padding: '12px 20px 0',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('llm');
              setStatusMsg(null);
            }}
            style={{
              padding: '8px 13px',
              border: 'none',
              borderBottom: activeTab === 'llm' ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'transparent',
              color: activeTab === 'llm' ? 'var(--accent-bright)' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            🧠 文字／劇本引擎 (LLM)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('tts');
              setStatusMsg(null);
            }}
            style={{
              padding: '8px 13px',
              border: 'none',
              borderBottom: activeTab === 'tts' ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'transparent',
              color: activeTab === 'tts' ? 'var(--accent-bright)' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            🎙️ 語音合成引擎 (TTS)
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('output');
              setStatusMsg(null);
            }}
            style={{
              padding: '8px 13px',
              border: 'none',
              borderBottom: activeTab === 'output' ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'transparent',
              color: activeTab === 'output' ? 'var(--accent-bright)' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            🎬 影片角標與輸出路徑
          </button>
        </div>

        <div
          style={{
            padding: '16px 20px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 15,
          }}
        >
          {activeTab === 'llm' ? (
            <>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                設定檔僅存於本機 <code>workbench/.ai_config.json</code>（已受 Git 忽略保護）。切換為本機／內網端點即可在無外網環境產出劇本。
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: managedBySkillStore ? '1fr' : '1fr 1fr', gap: 10 }}>
                {(
                  [
                    [
                      'antigravity',
                      '⚡ Antigravity 對話引擎',
                      agyConnected ? '目前本機已連線，免填 Key' : '需開啟 Antigravity 視窗',
                    ],
                    [
                      'local',
                      '🏠 本機／內網 Ollama & LM Studio',
                      '100% 免費免訂閱，跑自己顯卡／內網伺服器',
                    ],
                    [
                      'innolux',
                      '🏭 INNOLUX API',
                      '群創內網 InnoAI 代理（支援 Google Gemini / Azure GPT 模型）',
                    ],
                    [
                      'openai_compat',
                      '🔑 OpenAI 相容端點',
                      '支援 OpenAI / OpenRouter / DeepSeek / 內網 vLLM',
                    ],
                  ] as const
                )
                  .filter(([key]) => !managedBySkillStore || key === 'innolux')
                  .map(([key, title, desc]) => {
                  const active = cfg.provider === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setProvider(key)}
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: 12,
                        border: `1px solid ${active ? 'var(--border-accent)' : 'var(--border-subtle)'}`,
                        background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.025)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: active ? 'var(--accent-bright)' : 'inherit' }}>
                        {title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>{desc}</div>
                    </button>
                  );
                })}
              </div>

              {cfg.provider === 'antigravity' && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 10,
                    background: agyConnected ? 'var(--success-soft)' : 'var(--warning-soft)',
                    border: `1px solid ${agyConnected ? 'rgba(22, 163, 74, 0.32)' : 'rgba(217, 119, 6, 0.32)'}`,
                    fontSize: 13,
                    color: 'var(--text-primary)',
                    lineHeight: 1.55,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      flexShrink: 0,
                      background: agyConnected ? 'var(--success)' : 'var(--warning)',
                    }}
                  />
                  <span>
                    連線狀態：
                    <strong style={{ color: agyConnected ? 'var(--success)' : 'var(--warning)', marginLeft: 4 }}>
                      {agyConnected ? '已直連本機 Antigravity ConversationService' : '未偵測到連線（將以本機 Gemini CLI 備援）'}
                    </strong>
                  </span>
                </div>
              )}

              {cfg.provider === 'local' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>快速帶入：</span>
                    <button
                      type="button"
                      className="wb-pill"
                      onClick={() => {
                        const url = 'http://127.0.0.1:11434/v1';
                        setCfg({ ...cfg, localBaseUrl: url, localApiKey: 'ollama' });
                        handleDetectLocalModels(url);
                      }}
                    >
                      <Cpu size={12} /> Ollama (11434)
                    </button>
                    <button
                      type="button"
                      className="wb-pill"
                      onClick={() => {
                        const url = 'http://127.0.0.1:1234/v1';
                        setCfg({ ...cfg, localBaseUrl: url, localApiKey: 'lm-studio' });
                        handleDetectLocalModels(url);
                      }}
                    >
                      <Cpu size={12} /> LM Studio (1234)
                    </button>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
                      本機或內網 LLM Base URL（OpenAI 相容 `/v1`）
                    </label>
                    <input
                      className="wb-input"
                      value={cfg.localBaseUrl}
                      onChange={(e) => setCfg({ ...cfg, localBaseUrl: e.target.value })}
                      placeholder="http://127.0.0.1:11434/v1"
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                      <label style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        模型名稱（建議 14B 以上繁中能力佳模型）
                      </label>
                      <button
                        type="button"
                        className="wb-btn"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => handleDetectLocalModels()}
                        disabled={detecting}
                      >
                        {detecting ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />}
                        偵測模型列表
                      </button>
                    </div>

                    {localModels.length > 0 ? (
                      <select
                        className="wb-select"
                        value={cfg.localModel}
                        onChange={(e) => setCfg({ ...cfg, localModel: e.target.value })}
                      >
                        {localModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="wb-input"
                        value={cfg.localModel}
                        onChange={(e) => setCfg({ ...cfg, localModel: e.target.value })}
                        placeholder="例如 qwen2.5:14b"
                      />
                    )}
                  </div>
                </div>
              )}

              {cfg.provider === 'innolux' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
                      INNOLUX API Key（以 <code>X-API-KEY</code> 認證）
                      {managedBySkillStore && (
                        <span style={{ marginLeft: 8, color: 'var(--accent-bright)', fontSize: 11.5 }}>
                          🔒 由 Skill Store 託管帶入（僅可於 Skill Store 修改）
                        </span>
                      )}
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="wb-input"
                        type={!managedBySkillStore && showKey ? 'text' : 'password'}
                        value={cfg.innoluxApiKey || ''}
                        onChange={(e) => {
                          if (!managedBySkillStore) setCfg({ ...cfg, innoluxApiKey: e.target.value });
                        }}
                        readOnly={managedBySkillStore}
                        disabled={managedBySkillStore}
                        style={managedBySkillStore ? { opacity: 0.72, cursor: 'not-allowed' } : undefined}
                        placeholder={managedBySkillStore ? '由 Skill Store 自動帶入' : '請輸入群創 InnoAI API Key'}
                      />
                      {!managedBySkillStore && (
                        <button type="button" className="wb-btn" onClick={() => setShowKey((v) => !v)}>
                          {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
                      選擇模型（INNOLUX 內網代理）
                      {managedBySkillStore && (
                        <span style={{ marginLeft: 8, color: 'var(--text-muted)', fontSize: 11.5 }}>
                          （清單同步自 Skill Store Server）
                        </span>
                      )}
                    </label>
                    {(() => {
                      const activeModels =
                        managedBySkillStore && serverModels !== null ? serverModels : INNOLUX_LLM_MODELS;
                      const isEmptyManaged = managedBySkillStore && serverModels !== null && serverModels.length === 0;
                      const selectedVal = activeModels.some((m) => m.name === cfg.innoluxModel)
                        ? cfg.innoluxModel
                        : activeModels[0]?.name || '';
                      return (
                        <select
                          className="wb-select"
                          value={selectedVal}
                          disabled={isEmptyManaged}
                          style={isEmptyManaged ? { opacity: 0.65, cursor: 'not-allowed' } : undefined}
                          onChange={(e) => setCfg({ ...cfg, innoluxModel: e.target.value })}
                        >
                          {isEmptyManaged && <option value="">無法連線至 Skill Store Server 取得模型清單</option>}
                          {activeModels.some((m) => m.platform === 'google') && (
                            <optgroup label="Google (Gemini)">
                              {activeModels
                                .filter((m) => m.platform === 'google')
                                .map((m) => (
                                  <option key={m.name} value={m.name}>
                                    {m.label}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                          {activeModels.some((m) => m.platform === 'azure') && (
                            <optgroup label="Azure (OpenAI)">
                              {activeModels
                                .filter((m) => m.platform === 'azure')
                                .map((m) => (
                                  <option key={m.name} value={m.name}>
                                    {m.label}
                                  </option>
                                ))}
                            </optgroup>
                          )}
                        </select>
                      );
                    })()}
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 5, lineHeight: 1.45 }}>
                      代理端點：<code>http://innoai.cminl.oa/agency/proxy</code>（Google 模型走原生 Passthrough 並支援圖片／PDF 直讀，Azure 模型走 OpenAI 相容端點）。
                    </div>
                  </div>
                </div>
              )}

              {cfg.provider === 'openai_compat' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>快速帶入：</span>
                    {(
                      [
                        ['OpenAI', 'https://api.openai.com/v1', 'gpt-4o-mini'],
                        ['OpenRouter', 'https://openrouter.ai/api/v1', 'anthropic/claude-3.5-sonnet'],
                        ['DeepSeek', 'https://api.deepseek.com/v1', 'deepseek-chat'],
                        ['Groq', 'https://api.groq.com/openai/v1', 'llama-3.3-70b-versatile'],
                      ] as const
                    ).map(([label, bUrl, defModel]) => (
                      <button
                        key={label}
                        type="button"
                        className="wb-pill"
                        onClick={() => setCfg({ ...cfg, openaiBaseUrl: bUrl, openaiModel: defModel })}
                      >
                        <Zap size={11} /> {label}
                      </button>
                    ))}
                  </div>
                  <input
                    className="wb-input"
                    value={cfg.openaiBaseUrl}
                    onChange={(e) => setCfg({ ...cfg, openaiBaseUrl: e.target.value })}
                    placeholder="API Base URL"
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="wb-input"
                      type={showKey ? 'text' : 'password'}
                      value={cfg.openaiApiKey}
                      onChange={(e) => setCfg({ ...cfg, openaiApiKey: e.target.value })}
                      placeholder="API Key（內網若免驗證可留空）"
                    />
                    <button type="button" className="wb-btn" onClick={() => setShowKey((v) => !v)}>
                      {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  <input
                    className="wb-input"
                    value={cfg.openaiModel}
                    onChange={(e) => setCfg({ ...cfg, openaiModel: e.target.value })}
                    placeholder="Model ID"
                  />
                </div>
              )}
            </>
          ) : activeTab === 'tts' ? (
            /* TTS 語音合成引擎頁籤 */
            <>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                在沒有外網的環境下，可將語音引擎切換為「INNOLUX 語音（群創內網 Gemini TTS）」、「內網 TTS API（OpenAI `/v1/audio/speech` 相容）」或「Windows 本機離線語音」，並支援斷網時自動降級備援。
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 9 }}>
                {(
                  [
                    [
                      'edge',
                      '☁️ Microsoft Edge TTS（預設 · 需外網）',
                      '免費台灣繁中自然女聲（曉臻 / 曉雨），需連外網使用',
                    ],
                    [
                      'innolux_tts',
                      '🏭 INNOLUX 語音（群創內網 Gemini TTS）',
                      '群創內網 gemini-3.1-flash-tts-preview 原生語音合成，需填寫 API Key',
                    ],
                    [
                      'openai_tts',
                      '🏢 內網 TTS API（OpenAI /v1/audio/speech 相容）',
                      '支援 Kokoro-FastAPI、GPT-SoVITS、CosyVoice、Fish Speech 等內網語音伺服器',
                    ],
                    [
                      'windows_sapi',
                      '💻 本機離線 TTS（Windows 內建 SAPI5 · 0 網路依賴）',
                      '純離線執行，免外網、免 GPU、免額外安裝套件',
                    ],
                  ] as const
                ).map(([key, title, desc]) => {
                  const active = cfg.ttsProvider === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTtsProvider(key)}
                      style={{
                        textAlign: 'left',
                        padding: '11px 14px',
                        borderRadius: 11,
                        border: `1px solid ${active ? 'var(--border-accent)' : 'var(--border-subtle)'}`,
                        background: active ? 'var(--accent-soft)' : 'rgba(255,255,255,0.025)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: active ? 'var(--accent-bright)' : 'inherit' }}>
                        {title}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 3 }}>{desc}</div>
                    </button>
                  );
                })}
              </div>

              {cfg.ttsProvider === 'innolux_tts' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 11,
                  }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      INNOLUX API Key（必填，以 <code>X-API-KEY</code> 認證）
                      {managedBySkillStore && (
                        <span style={{ marginLeft: 8, color: 'var(--accent-bright)', fontSize: 11.5 }}>
                          🔒 由 Skill Store 託管帶入（僅可於 Skill Store 修改）
                        </span>
                      )}
                    </label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="wb-input"
                        type={!managedBySkillStore && showKey ? 'text' : 'password'}
                        value={cfg.innoluxTtsApiKey || ''}
                        onChange={(e) => {
                          if (!managedBySkillStore) setCfg({ ...cfg, innoluxTtsApiKey: e.target.value });
                        }}
                        readOnly={managedBySkillStore}
                        disabled={managedBySkillStore}
                        style={managedBySkillStore ? { opacity: 0.72, cursor: 'not-allowed' } : undefined}
                        placeholder={managedBySkillStore ? '由 Skill Store 自動帶入' : '請貼上群創 InnoAI API Key'}
                      />
                      {!managedBySkillStore && (
                        <button type="button" className="wb-btn" onClick={() => setShowKey((v) => !v)}>
                          {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      語音聲線（Gemini 預建聲線）
                    </label>
                    <select
                      className="wb-select"
                      value={cfg.innoluxTtsVoice || 'Kore'}
                      onChange={(e) => setCfg({ ...cfg, innoluxTtsVoice: e.target.value })}
                    >
                      {INNOLUX_TTS_VOICES.map(([vId, vLabel]) => (
                        <option key={vId} value={vId}>
                          {vLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        Gemini Passthrough 端點 URL
                      </label>
                      {cfg.innoluxTtsEndpoint !== DEFAULT_INNOLUX_TTS_ENDPOINT && (
                        <button
                          type="button"
                          className="wb-pill"
                          onClick={() => setCfg({ ...cfg, innoluxTtsEndpoint: DEFAULT_INNOLUX_TTS_ENDPOINT })}
                        >
                          重設為預設端點
                        </button>
                      )}
                    </div>
                    <input
                      className="wb-input"
                      value={cfg.innoluxTtsEndpoint || DEFAULT_INNOLUX_TTS_ENDPOINT}
                      onChange={(e) => setCfg({ ...cfg, innoluxTtsEndpoint: e.target.value })}
                      placeholder={DEFAULT_INNOLUX_TTS_ENDPOINT}
                    />
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 5, lineHeight: 1.45 }}>
                      模型：<code>gemini-3.1-flash-tts-preview</code> · 自動將回傳的 24 kHz 單聲道 16-bit PCM 補上 WAV 檔頭存檔播放。
                    </div>
                  </div>
                </div>
              )}

              {cfg.ttsProvider === 'openai_tts' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 11,
                  }}
                >
                  <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>常見內網預設：</span>
                    <button
                      type="button"
                      className="wb-pill"
                      onClick={() =>
                        setCfg({
                          ...cfg,
                          ttsBaseUrl: 'http://127.0.0.1:8880/v1',
                          ttsModel: 'kokoro',
                          ttsVoice: 'zf_xiaoxiao',
                        })
                      }
                    >
                      Kokoro-FastAPI (8880)
                    </button>
                    <button
                      type="button"
                      className="wb-pill"
                      onClick={() =>
                        setCfg({
                          ...cfg,
                          ttsBaseUrl: 'https://api.openai.com/v1',
                          ttsModel: 'tts-1',
                          ttsVoice: 'alloy',
                        })
                      }
                    >
                      OpenAI TTS
                    </button>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      內網 TTS Base URL（系統會自動呼叫 `/audio/speech`）
                    </label>
                    <input
                      className="wb-input"
                      value={cfg.ttsBaseUrl}
                      onChange={(e) => setCfg({ ...cfg, ttsBaseUrl: e.target.value })}
                      placeholder="http://192.168.1.50:8880/v1"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                        Model 名稱
                      </label>
                      <input
                        className="wb-input"
                        value={cfg.ttsModel}
                        onChange={(e) => setCfg({ ...cfg, ttsModel: e.target.value })}
                        placeholder="kokoro / tts-1"
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                        聲線 (Voice ID)
                      </label>
                      <input
                        className="wb-input"
                        value={cfg.ttsVoice}
                        onChange={(e) => setCfg({ ...cfg, ttsVoice: e.target.value })}
                        placeholder="zf_xiaoxiao / alloy"
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      API Key（內網免驗證可留空）
                    </label>
                    <input
                      className="wb-input"
                      type={showKey ? 'text' : 'password'}
                      value={cfg.ttsApiKey}
                      onChange={(e) => setCfg({ ...cfg, ttsApiKey: e.target.value })}
                      placeholder="選填"
                    />
                  </div>
                </div>
              )}

              {/* Windows 本機離線語音選擇（當選 windows_sapi 或開啟降級備援時皆可預先設定） */}
              <div
                style={{
                  padding: 13,
                  borderRadius: 11,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Windows 離線語音角色（共偵測到 {sapiVoices.length} 個系統聲線）
                  </label>
                </div>
                <select
                  className="wb-select"
                  value={cfg.ttsOfflineVoice}
                  onChange={(e) => setCfg({ ...cfg, ttsOfflineVoice: e.target.value })}
                >
                  <option value="">自動優先挑選繁體中文語音（如 Microsoft Hanhan）</option>
                  {sapiVoices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.culture} · {v.gender})
                    </option>
                  ))}
                </select>

                {cfg.ttsProvider !== 'windows_sapi' && (
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 12.5,
                      color: 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={cfg.ttsFallbackOffline !== 'false'}
                      onChange={(e) =>
                        setCfg({
                          ...cfg,
                          ttsFallbackOffline: e.target.checked ? 'true' : 'false',
                        })
                      }
                      style={{ accentColor: '#ff9800', width: 15, height: 15 }}
                    />
                    <span>
                      當 Edge TTS、INNOLUX 語音或內網 TTS 連線失敗時，<strong>自動無感降級為 Windows 本機離線語音</strong>
                    </span>
                  </label>
                )}
              </div>
            </>
          ) : (
            /* 第三頁籤：影片右上角品牌角標與產出檔案路徑 */
            <>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                設定全域預設的「影片右上角品牌／頻道名稱」與「MP4／SRT 產出儲存資料夾」，儲存後將自動套用至所有新建與匯出任務。
              </div>

              {/* 1. 影片右上角預設品牌／頻道角標名稱 */}
              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 11,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    🏷️ 影片右上角預設品牌／頻道名稱
                  </label>

                  {/* 即時膠囊外觀預覽 */}
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 12px',
                      borderRadius: 999,
                      background: 'linear-gradient(135deg, #ff9800, #f57c00)',
                      color: '#140c05',
                      fontSize: 12,
                      fontWeight: 800,
                      boxShadow: '0 2px 12px rgba(255,152,0,0.32)',
                    }}
                  >
                    ✦ {(cfg.defaultChannelName ?? '').trim() || '（未填寫）'}
                  </span>
                </div>

                <input
                  className="wb-input"
                  value={cfg.defaultChannelName ?? ''}
                  onChange={(e) => setCfg({ ...cfg, defaultChannelName: e.target.value })}
                  placeholder="例如：YuKai AI影片、智慧產線戰情室、技術研發中心..."
                />
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  此名稱會顯示於 16:9 影片畫面右上角的膠囊浮水印中（單一影片內仍可個別開關或覆寫）。
                </div>
              </div>

              {/* 2. MP4 與 SRT 產出檔案儲存路徑 */}
              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: 'var(--bg-inset)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 11,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)' }}>
                    📂 產出影片 (MP4) 與字幕 (SRT) 儲存路徑
                  </label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="wb-pill"
                      onClick={() => setCfg({ ...cfg, outputDir: 'out' })}
                    >
                      重設預設 (out)
                    </button>
                    <button
                      type="button"
                      className="wb-pill"
                      onClick={handleOpenCurrentOutputFolder}
                    >
                      <FolderOpen size={12} /> 開啟目前資料夾
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="wb-input"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}
                    value={cfg.outputDir ?? 'out'}
                    onChange={(e) => setCfg({ ...cfg, outputDir: e.target.value })}
                    placeholder="例如：out 或 D:\Videos\TechExplainer"
                  />
                  <button
                    type="button"
                    className="wb-btn"
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={handlePickFolder}
                    disabled={pickingFolder}
                  >
                    {pickingFolder ? <Loader2 size={15} className="spin" /> : <FolderOpen size={15} />}
                    瀏覽選擇...
                  </button>
                </div>

                <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  支援專案相對路徑（預設 <code>out</code>）或電腦任意磁碟絕對路徑（如 <code>D:\Videos</code>）；若資料夾不存在，儲存時會自動建立。
                  {resolvedOutPath && (
                    <div style={{ marginTop: 4, color: 'var(--accent-bright)', fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                      目前實際路徑：{resolvedOutPath}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {statusMsg && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: statusMsg.ok ? 'var(--success-soft)' : 'var(--danger-soft)',
                border: `1px solid ${statusMsg.ok ? 'rgba(74,222,128,0.4)' : 'rgba(255,92,119,0.4)'}`,
                color: statusMsg.ok ? 'var(--success)' : '#ff8da1',
                fontSize: 13,
              }}
            >
              {statusMsg.text}
            </div>
          )}
        </div>

        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {activeTab === 'tts' ? (
            <button className="wb-btn" onClick={handleTest} disabled={testing}>
              {testing ? <Loader2 size={15} className="spin" /> : <Volume2 size={15} />}
              {testing ? '正在合成試聽...' : '試聽語音合成'}
            </button>
          ) : activeTab === 'llm' && cfg.provider !== 'antigravity' ? (
            <button className="wb-btn" onClick={handleTest} disabled={testing}>
              {testing ? <Loader2 size={15} className="spin" /> : <Wifi size={15} />}
              {testing ? '測試連線中...' : '測試模型連線'}
            </button>
          ) : (
            <span />
          )}

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="wb-btn" onClick={onClose}>
              取消
            </button>
            <button className="wb-btn wb-btn-primary" onClick={handleSave} disabled={saving}>
              <Check size={16} />
              {saving ? '儲存中...' : '儲存並套用設定'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
