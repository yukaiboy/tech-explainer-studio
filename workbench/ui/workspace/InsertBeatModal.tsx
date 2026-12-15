import React, { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { VisualBlockType } from '../../../src/types/episode';
import { CATALOG_BY_TYPE } from '../visualCatalog';
import { acquireModalPasteLock, extractClipboardImages } from '../pasteCoordinator';

export interface InsertImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

export interface InsertBeatModalProps {
  insertAtIndex: number | null;
  insertPrompt: string;
  insertImages: InsertImageItem[];
  maxImages?: number;
  selectedVisualType: VisualBlockType | null;
  insertingBeat: boolean;
  suspendPaste?: boolean;
  onChangePrompt: (val: string) => void;
  onAddImages: (files: FileList | File[]) => void;
  onMoveImage: (index: number, delta: -1 | 1) => void;
  onRemoveImage: (index: number) => void;
  onOpenVisualPicker: () => void;
  onClearVisualType: () => void;
  onClose: () => void;
  onInsertBlank: () => void;
  onInsertWithAi: () => void;
}

export const InsertBeatModal: React.FC<InsertBeatModalProps> = ({
  insertAtIndex,
  insertPrompt,
  insertImages,
  maxImages = 6,
  selectedVisualType,
  insertingBeat,
  suspendPaste = false,
  onChangePrompt,
  onAddImages,
  onMoveImage,
  onRemoveImage,
  onOpenVisualPicker,
  onClearVisualType,
  onClose,
  onInsertBlank,
  onInsertWithAi,
}) => {
  const onAddImagesRef = useRef(onAddImages);
  onAddImagesRef.current = onAddImages;
  const insertingRef = useRef(insertingBeat);
  insertingRef.current = insertingBeat;
  const suspendRef = useRef(suspendPaste);
  suspendRef.current = suspendPaste;

  const isOpen = insertAtIndex !== null;

  useEffect(() => {
    if (!isOpen) return;
    const releaseLock = acquireModalPasteLock('insert-beat-modal');
    const onWindowPaste = (e: ClipboardEvent) => {
      if (insertingRef.current || suspendRef.current) return;
      const files = extractClipboardImages(e.clipboardData, 'insert');
      if (files.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        onAddImagesRef.current(files);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('paste', onWindowPaste);
      releaseLock();
    };
  }, [isOpen]);

  if (insertAtIndex === null) return null;

  const selectedSpec = selectedVisualType ? CATALOG_BY_TYPE[selectedVisualType] : null;
  const reachedMax = insertImages.length >= maxImages;

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div
        className="wb-modal"
        style={{ width: 'min(620px, 95vw)', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 800, fontSize: 15 }}>
            ➕ 插入新幕（第 {insertAtIndex + 1} 幕位置）
          </div>
          <button className="wb-btn" onClick={onClose} disabled={insertingBeat}>
            <X size={15} />
          </button>
        </div>

        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            輸入這幕想講的一句話或重點，可連續 <strong>Ctrl+V 貼上多張截圖</strong> 或多選上傳圖片，並可選填指定「視覺積木」，交由 AI 銜接前後文生成旁白與動畫畫面。
          </div>

          <textarea
            className="wb-textarea"
            rows={3}
            autoFocus
            placeholder="例如：這兩張畫面說明資料如何從機台即時傳送到異常預警中心..."
            value={insertPrompt}
            onChange={(e) => onChangePrompt(e.target.value)}
            disabled={insertingBeat}
          />

          {/* 視覺積木挑選列 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '9px 12px',
              borderRadius: 8,
              border: '1px solid var(--border-subtle)',
              background: 'rgba(255, 255, 255, 0.02)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>指定視覺積木（選填）</div>
              {selectedVisualType ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: 13 }}>
                    {selectedSpec?.label || selectedVisualType}
                  </span>
                  <span className="wb-pill" style={{ fontSize: 11 }}>
                    {selectedVisualType}
                  </span>
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary, #cbd5e1)' }}>
                  ✨ AI 自動推薦（依提示詞與圖片自動選角）
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {selectedVisualType && (
                <button
                  type="button"
                  className="wb-btn"
                  style={{ padding: '5px 9px', fontSize: 12, color: 'var(--danger)' }}
                  onClick={onClearVisualType}
                  disabled={insertingBeat}
                >
                  <X size={12} /> 改回自動
                </button>
              )}
              <button
                type="button"
                className="wb-btn"
                style={{ padding: '5px 11px', fontSize: 12 }}
                onClick={onOpenVisualPicker}
                disabled={insertingBeat}
              >
                <LayoutGrid size={13} />
                {selectedVisualType ? '更換積木' : '挑選積木'}
              </button>
            </div>
          </div>

          {/* 多張圖片上傳列 */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <label
              className="wb-btn"
              style={{
                padding: '5px 11px',
                fontSize: 12,
                cursor: reachedMax || insertingBeat ? 'not-allowed' : 'pointer',
                opacity: reachedMax || insertingBeat ? 0.55 : 1,
              }}
            >
              <ImageIcon size={13} />
              {insertImages.length > 0
                ? `新增圖片 (${insertImages.length}/${maxImages})`
                : `上傳圖片（可多選 / Ctrl+V 連貼，最多 ${maxImages} 張）`}
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onAddImages(e.target.files);
                  }
                  e.target.value = '';
                }}
                disabled={insertingBeat || reachedMax}
              />
            </label>
            {insertImages.length > 1 && (
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                可點左右箭頭調整圖片順序，AI 會全部納入參考
              </span>
            )}
          </div>

          {/* 多張圖片預覽卡片清單 */}
          {insertImages.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: 10,
              }}
            >
              {insertImages.map((item, idx) => (
                <div
                  key={item.id}
                  style={{
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: '1px solid var(--border-subtle)',
                    background: '#090d16',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      height: 104,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: '#090d16',
                    }}
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        left: 6,
                        padding: '1px 6px',
                        borderRadius: 999,
                        fontSize: 10.5,
                        fontWeight: 700,
                        background: 'rgba(15, 23, 42, 0.85)',
                        color: '#f8fafc',
                        border: '1px solid rgba(255,255,255,0.12)',
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <button
                      type="button"
                      title="移除此圖片"
                      onClick={() => onRemoveImage(idx)}
                      disabled={insertingBeat}
                      style={{
                        position: 'absolute',
                        top: 5,
                        right: 5,
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        border: 'none',
                        background: 'rgba(15, 23, 42, 0.85)',
                        color: '#f87171',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <div
                    style={{
                      padding: '5px 7px',
                      borderTop: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <span
                      title={item.file.name}
                      style={{
                        fontSize: 11,
                        color: 'var(--text-muted)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                      }}
                    >
                      {item.file.name}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <button
                        type="button"
                        className="wb-btn"
                        title="前移"
                        style={{ padding: '2px 5px', fontSize: 11 }}
                        onClick={() => onMoveImage(idx, -1)}
                        disabled={insertingBeat || idx === 0}
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        className="wb-btn"
                        title="後移"
                        style={{ padding: '2px 5px', fontSize: 11 }}
                        onClick={() => onMoveImage(idx, 1)}
                        disabled={insertingBeat || idx === insertImages.length - 1}
                      >
                        <ArrowRight size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              paddingTop: 6,
              borderTop: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              className="wb-btn"
              onClick={onInsertBlank}
              disabled={insertingBeat}
            >
              插入空白幕（免等待）
            </button>
            <button
              type="button"
              className="wb-btn wb-btn-primary"
              onClick={onInsertWithAi}
              disabled={insertingBeat || (!insertPrompt.trim() && insertImages.length === 0)}
            >
              {insertingBeat ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
              {insertingBeat ? 'AI 生成中...' : 'AI 生成並插入'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
