import React, { useEffect, useState } from 'react';
import {
  Check,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Volume2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { AiEngineConfig, AiProviderType, TtsProviderType } from './types';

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

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  initialConfig,
  agyConnected,
  onClose,
  onSaved,
}) => {
  const [activeTab, setActiveTab] = useState<'llm' | 'tts'>('llm');
  const [cfg, setCfg] = useState<AiEngineConfig>({ ...initialConfig });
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
  }, []);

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
      <div className="wb-modal" style={{ width: 'min(700px, 94vw)' }} onClick={(e) => e.stopPropagation()}>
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
            ⚙️ AI 劇本與語音引擎設定（支援純內網／離線）
          </div>
          <button className="wb-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* 雙頁籤切換：LLM 劇本引擎 vs TTS 語音引擎 */}
        <div
          style={{
            display: 'flex',
            gap: 8,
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
              padding: '8px 14px',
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
              padding: '8px 14px',
              border: 'none',
              borderBottom: activeTab === 'tts' ? '2px solid var(--accent)' : '2px solid transparent',
              background: 'transparent',
              color: activeTab === 'tts' ? 'var(--accent-bright)' : 'var(--text-muted)',
              fontWeight: 700,
              fontSize: 13.5,
              cursor: 'pointer',
            }}
          >
            🎙️ 語音合成引擎 (TTS · 內網 / 離線備援)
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

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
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
                      'gemini',
                      '✨ Google Gemini API',
                      '支援 AI Studio 免費額度＋圖片/PDF 直讀',
                    ],
                    [
                      'openai_compat',
                      '🔑 OpenAI 相容端點',
                      '支援 OpenAI / OpenRouter / DeepSeek / 內網 vLLM',
                    ],
                  ] as const
                ).map(([key, title, desc]) => {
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
                    padding: 14,
                    borderRadius: 11,
                    background: 'rgba(0,0,0,0.32)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.6,
                  }}
                >
                  <div>
                    連線狀態：
                    <strong style={{ color: agyConnected ? 'var(--success)' : 'var(--warning)', marginLeft: 6 }}>
                      {agyConnected ? '🟢 已直連本機 Antigravity ConversationService' : '🟡 未偵測到連線（將以本機 Gemini CLI 備援）'}
                    </strong>
                  </div>
                </div>
              )}

              {cfg.provider === 'local' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'rgba(0,0,0,0.32)',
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

              {cfg.provider === 'gemini' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'rgba(0,0,0,0.32)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                      <label style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Gemini API Key
                      </label>
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noreferrer"
                        style={{ fontSize: 12, color: 'var(--accent-bright)' }}
                      >
                        取得免費 Key ↗
                      </a>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="wb-input"
                        type={showKey ? 'text' : 'password'}
                        value={cfg.geminiApiKey}
                        onChange={(e) => setCfg({ ...cfg, geminiApiKey: e.target.value })}
                        placeholder="AIzaSy..."
                      />
                      <button type="button" className="wb-btn" onClick={() => setShowKey((v) => !v)}>
                        {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 5 }}>
                      Gemini 模型 ID
                    </label>
                    <input
                      className="wb-input"
                      value={cfg.geminiModel}
                      onChange={(e) => setCfg({ ...cfg, geminiModel: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {cfg.provider === 'openai_compat' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'rgba(0,0,0,0.32)',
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
          ) : (
            /* TTS 語音合成引擎頁籤 */
            <>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                在沒有外網的環境下，可將語音引擎切換為「內網 TTS API（OpenAI `/v1/audio/speech` 相容）」或「Windows 本機離線語音」，並支援斷網時自動降級備援。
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

              {cfg.ttsProvider === 'openai_tts' && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 11,
                    background: 'rgba(0,0,0,0.32)',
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
                  background: 'rgba(0,0,0,0.26)',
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
                      當 Edge TTS 或內網 TTS 連線失敗時，<strong>自動無感降級為 Windows 本機離線語音</strong>
                    </span>
                  </label>
                )}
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
          ) : cfg.provider !== 'antigravity' ? (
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
