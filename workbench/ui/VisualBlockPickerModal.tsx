import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Thumbnail } from '@remotion/player';
import { Check, Search, X } from 'lucide-react';
import { SingleBlockPreview } from '../../src/components/EpisodePlayer';
import { ThemeName } from '../../src/theme/tokens';
import { VisualBlockSpec, VisualBlockType } from '../../src/types/episode';
import {
  BLOCK_CATEGORIES,
  BlockCategoryKey,
  VISUAL_CATALOG,
} from './visualCatalog';
import { acquireModalPasteLock } from './pasteCoordinator';

interface VisualBlockPickerModalProps {
  currentType: VisualBlockType | null;
  beatNumber: number;
  /** 記錄本集其他分鏡已使用的積木類型 -> 分鏡編號陣列，例如 { 'hero-orbit': [1] } */
  usedMap: Record<string, number[]>;
  themeName: ThemeName;
  title?: string;
  subtitle?: string;
  onSelect: (newType: VisualBlockType) => void;
  onClose: () => void;
}

/**
 * 捲動視區懶載入縮圖元件：
 * 首屏前 9 張立即渲染，其餘卡片在接近視區 280px 內才掛載 Remotion <Thumbnail />，
 * 確保 52+ 種積木同時開啟時依然 0 卡頓秒開！
 */
const LazyBlockThumbnail: React.FC<{
  visual: VisualBlockSpec;
  themeName: ThemeName;
  eager: boolean;
}> = ({ visual, themeName, eager }) => {
  const [visible, setVisible] = useState(eager);
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (visible) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { rootMargin: '280px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  return (
    <div ref={hostRef} style={{ width: '100%', height: 180 }}>
      {visible ? (
        <Thumbnail
          component={SingleBlockPreview}
          inputProps={{
            visual,
            themeName,
          }}
          compositionWidth={1920}
          compositionHeight={1080}
          frameToDisplay={45}
          durationInFrames={90}
          fps={30}
          style={{ width: '100%', height: 180 }}
        />
      ) : (
        <div
          style={{
            width: '100%',
            height: 180,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            fontSize: 12,
          }}
        >
          載入預覽中...
        </div>
      )}
    </div>
  );
};

export const VisualBlockPickerModal: React.FC<VisualBlockPickerModalProps> = ({
  currentType,
  beatNumber,
  usedMap,
  themeName,
  title,
  subtitle,
  onSelect,
  onClose,
}) => {
  const [category, setCategory] = useState<BlockCategoryKey>('all');
  const [query, setQuery] = useState('');

  useEffect(() => acquireModalPasteLock('visual-block-picker'), []);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: VISUAL_CATALOG.length };
    for (const item of VISUAL_CATALOG) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VISUAL_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div
        className="wb-modal"
        style={{ width: 'min(1160px, 96vw)', maxHeight: '90vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部標題與搜尋 */}
        <div
          style={{
            padding: '15px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: 16.5 }}>
              {title || `🎨 為第 #${beatNumber} 幕挑選動態視覺積木（共 ${VISUAL_CATALOG.length} 種）`}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {subtitle || '點選任一積木將自動搬移既有文字（0 Token 即時生效），之後亦可點「✨ AI 重寫此幕畫面」精修欄位'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ position: 'relative', width: 250 }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="wb-input"
                placeholder="搜尋名稱或代碼 (如 radar, fishbone)..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ padding: '7px 10px 7px 32px', fontSize: 13 }}
              />
            </div>
            <button className="wb-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* 8 大分類頁籤列（動態顯示各分類數量） */}
        <div
          style={{
            padding: '10px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            gap: 7,
            flexWrap: 'wrap',
            background: 'rgba(0,0,0,0.25)',
          }}
        >
          {BLOCK_CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              className={`wb-pill ${category === cat.key ? 'selected' : ''}`}
              onClick={() => setCategory(cat.key)}
            >
              {cat.key === 'all' ? `全部 (${categoryCounts.all})` : `${cat.label} (${categoryCounts[cat.key] || 0})`}
            </button>
          ))}
        </div>

        {/* 即時靜態縮圖畫廊（外層獨立捲動容器＋內層自然高度 Grid＋捲動視區懶載入） */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            padding: '18px 22px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(315px, 1fr))',
              gap: 16,
            }}
          >
            {filtered.map((item, idx) => {
              const isCurrent = item.type === currentType;
              const otherUsedBeats = (usedMap[item.type] || []).filter((n) => n !== beatNumber);

              return (
                <div
                  key={item.type}
                  data-block-type={item.type}
                  onClick={() => {
                    onSelect(item.type);
                    onClose();
                  }}
                  style={{
                    background: isCurrent ? 'var(--accent-soft)' : 'rgba(255,255,255,0.03)',
                    border: `1.5px solid ${
                      isCurrent ? 'var(--accent)' : 'var(--border-subtle)'
                    }`,
                    borderRadius: 14,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'transform 0.14s ease, border-color 0.14s ease',
                  }}
                >
                  {/* 16:9 真實 Remotion 元件靜態縮圖 */}
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: 180,
                      flexShrink: 0,
                      background: '#080604',
                      overflow: 'hidden',
                      pointerEvents: 'none',
                    }}
                  >
                    <LazyBlockThumbnail
                      visual={item.sampleVisual}
                      themeName={themeName}
                      eager={idx < 9}
                    />

                    {isCurrent && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'var(--accent)',
                          color: '#160d05',
                          fontSize: 11,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Check size={11} /> 目前選用
                      </span>
                    )}

                    {!isCurrent && otherUsedBeats.length > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          padding: '3px 9px',
                          borderRadius: 999,
                          background: 'rgba(15, 11, 8, 0.88)',
                          border: '1px solid rgba(250, 204, 21, 0.5)',
                          color: '#fde047',
                          fontSize: 11,
                          fontWeight: 700,
                        }}
                      >
                        本集已用於 #{otherUsedBeats.join(', #')}
                      </span>
                    )}
                  </div>

                  <div style={{ padding: '11px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontWeight: 800, fontSize: 14, color: 'var(--text-primary)' }}>
                        {item.label}
                      </span>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                          color: 'var(--accent-bright)',
                          background: 'rgba(255,152,0,0.12)',
                          padding: '2px 7px',
                          borderRadius: 5,
                        }}
                      >
                        {item.type}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
