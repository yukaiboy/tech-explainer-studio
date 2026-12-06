import React, { useEffect, useState } from 'react';
import { Pause, Play, Volume2 } from 'lucide-react';

interface DemoBeat {
  readonly id: string;
  readonly label: string;
  readonly caption: string;
  readonly timecode: string;
  readonly progressPct: number;
  readonly activeBlocks: readonly string[];
}

const DEMO_BEATS: readonly DemoBeat[] = [
  {
    id: '01',
    label: '01 Intro',
    caption: '「傳統連續記憶體配置，往往造成超過六成的 VRAM 內部碎片浪費。」',
    timecode: '00:12:08',
    progressPct: 18,
    activeBlocks: ['P0', 'P1'],
  },
  {
    id: '02',
    label: '02 Problem',
    caption: '「當並發請求暴增時，靜態預留空間會直接卡死推論吞吐量。」',
    timecode: '00:28:19',
    progressPct: 42,
    activeBlocks: ['P0', 'P2', 'P3'],
  },
  {
    id: '03',
    label: '03 PagedAttention',
    caption: '「透過非連續的實體記憶體分頁，消除高達 60% 的 KV Cache 內部碎片。」',
    timecode: '00:48:12',
    progressPct: 68,
    activeBlocks: ['P0', 'P2', 'P5'],
  },
  {
    id: '04',
    label: '04 Benchmark',
    caption: '「實測在相同 GPU 記憶體下，並行處理請求數提升至原本的 2.8 倍。」',
    timecode: '01:14:05',
    progressPct: 90,
    activeBlocks: ['P0', 'P1', 'P2', 'P3', 'P5'],
  },
];

const WAVE_BARS = [
  28, 52, 74, 40, 88, 65, 92, 48, 70, 82, 36, 60, 95, 54, 78, 44, 86, 62, 50, 72,
  38, 64, 80, 46, 70, 56, 42, 68, 52, 34, 60, 48,
];

/** 首頁右側即時互動製片預覽卡，展示「劇本 → 動態圖解 → 語音時間軸」同步結構 */
export const HeroStudioPreview: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(2);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % DEMO_BEATS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [playing]);

  const beat = DEMO_BEATS[activeIdx];

  return (
    <div className="wb-hero-preview-card">
      {/* 頂部檔案與規格列 */}
      <div className="wb-preview-topbar">
        <span className="wb-preview-filename">EP.04_KV_CACHE_PAGEDATTENTION.tsx</span>
        <div className="wb-preview-meta">
          <span>1920×1080 · 60 FPS</span>
          <span className="wb-live-pill">LIVE</span>
        </div>
      </div>

      {/* 16:9 向量圖解舞台模擬 */}
      <div className="wb-preview-stage">
        <div className="wb-preview-stage-meta">
          <span>BEAT 0{activeIdx + 1} / 04 · {beat.label.toUpperCase()}</span>
          <span>{beat.timecode}</span>
        </div>

        <div className="wb-preview-diagram">
          <div className="wb-diag-box">
            <div className="wb-diag-title">LOGICAL KV</div>
            <div className="wb-diag-row active">
              <span>Block 0</span>
              <span>[T1..T4]</span>
            </div>
            <div className="wb-diag-row active">
              <span>Block 1</span>
              <span>[T5..T8]</span>
            </div>
            <div className="wb-diag-row">
              <span>Block 2</span>
              <span>[Empty]</span>
            </div>
          </div>

          <div className="wb-diag-arrow">
            <span>→</span>
            <span className="wb-diag-arrow-label">PAGE TABLE</span>
            <span>→</span>
          </div>

          <div className="wb-diag-box">
            <div className="wb-diag-title">PHYSICAL GPU VRAM</div>
            <div className="wb-vram-grid">
              {['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'Free', 'Free'].map((slot, idx) => {
                const isUsed = beat.activeBlocks.includes(slot);
                return (
                  <div
                    key={`${slot}-${idx}`}
                    className={`wb-vram-cell ${isUsed ? 'used' : ''}`}
                  >
                    {slot}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="wb-preview-subtitle">{beat.caption}</div>
      </div>

      {/* 底部語音波形與多節拍時間軸 */}
      <div className="wb-preview-timeline">
        <div className="wb-preview-transport">
          <button
            type="button"
            className="wb-preview-playbtn"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? '暫停預覽' : '播放預覽'}
          >
            {playing ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <span className="wb-preview-tts">
            <Volume2 size={13} style={{ color: 'var(--accent)' }} />
            Edge TTS · zh-TW-HsiaoChenNeural
          </span>
          <span className="wb-preview-time">
            {beat.timecode.slice(0, 5)} / 03:42
          </span>
        </div>

        <div className="wb-preview-tracks">
          <div className="wb-preview-beat-tabs">
            {DEMO_BEATS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`wb-preview-beat-tab ${idx === activeIdx ? 'active' : ''}`}
                onClick={() => {
                  setActiveIdx(idx);
                  setPlaying(false);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="wb-preview-waveform" aria-hidden="true">
            {WAVE_BARS.map((h, i) => {
              const barPct = ((i + 1) / WAVE_BARS.length) * 100;
              return (
                <span
                  key={i}
                  className={`wb-wave-bar ${barPct <= beat.progressPct ? 'filled' : ''}`}
                  style={{ height: `${Math.max(22, h)}%` }}
                />
              );
            })}
            <span
              className="wb-preview-playhead"
              style={{ left: `${beat.progressPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
