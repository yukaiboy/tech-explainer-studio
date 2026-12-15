import React, { useEffect, useRef } from 'react';
import { Image as ImageIcon, Loader2, Trash2, X } from 'lucide-react';
import { acquireModalPasteLock, extractClipboardImages } from '../pasteCoordinator';

export interface BatchImageItem {
  id: string;
  file: File;
  previewUrl: string;
  title: string;
}

export interface BatchImageModalProps {
  open: boolean;
  batchMode: 'per-beat' | 'sequence';
  batchBlockType: 'image-cursor-walkthrough' | 'image-callout-pins' | 'image-spotlight' | 'image-split';
  batchItems: BatchImageItem[];
  batchSubmitting: boolean;
  fileInputRef: React.RefObject<HTMLInputElement>;
  onClose: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onChangeMode: (mode: 'per-beat' | 'sequence') => void;
  onChangeBlockType: (
    blockType: 'image-cursor-walkthrough' | 'image-callout-pins' | 'image-spotlight' | 'image-split'
  ) => void;
  onUpdateTitle: (idx: number, title: string) => void;
  onMoveItem: (idx: number, delta: -1 | 1) => void;
  onRemoveItem: (idx: number) => void;
  onSubmit: () => void;
}

export const BatchImageModal: React.FC<BatchImageModalProps> = ({
  open,
  batchMode,
  batchBlockType,
  batchItems,
  batchSubmitting,
  fileInputRef,
  onClose,
  onAddFiles,
  onChangeMode,
  onChangeBlockType,
  onUpdateTitle,
  onMoveItem,
  onRemoveItem,
  onSubmit,
}) => {
  const onAddFilesRef = useRef(onAddFiles);
  onAddFilesRef.current = onAddFiles;
  const submittingRef = useRef(batchSubmitting);
  submittingRef.current = batchSubmitting;

  useEffect(() => {
    if (!open) return;
    const releaseLock = acquireModalPasteLock('batch-image-modal');
    const onWindowPaste = (e: ClipboardEvent) => {
      if (submittingRef.current) return;
      const files = extractClipboardImages(e.clipboardData, 'paste');
      if (files.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        onAddFilesRef.current(files);
      }
    };
    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('paste', onWindowPaste);
      releaseLock();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div
        className="wb-card wb-modal-card"
        style={{
          width: 'min(720px, 94vw)',
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 800, fontSize: 15 }}>📸 批次多圖一鍵排鏡（0 Token 秒速建幕）</span>
          <button type="button" className="wb-btn" style={{ padding: '4px 8px' }} onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files?.length) onAddFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          style={{
            padding: '20px 16px',
            borderRadius: 12,
            border: '2px dashed var(--accent-border)',
            background: 'rgba(255, 152, 0, 0.06)',
            textAlign: 'center',
            cursor: 'pointer',
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files?.length) onAddFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-bright)' }}>
            點擊選取或一次拖曳多張教學截圖至此處（也支援 Ctrl+V 連貼）
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
            支援 PNG / JPG / WEBP / GIF，依下方排列順序自動建立分鏡草稿
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>排鏡模式：</span>
          <button
            type="button"
            className="wb-pill"
            style={{
              background: batchMode === 'per-beat' ? 'var(--accent-soft)' : undefined,
              borderColor: batchMode === 'per-beat' ? 'var(--accent-bright)' : undefined,
              color: batchMode === 'per-beat' ? 'var(--accent-bright)' : undefined,
            }}
            onClick={() => onChangeMode('per-beat')}
          >
            一圖一幕展開
          </button>
          <button
            type="button"
            className="wb-pill"
            style={{
              background: batchMode === 'sequence' ? 'var(--accent-soft)' : undefined,
              borderColor: batchMode === 'sequence' ? 'var(--accent-bright)' : undefined,
              color: batchMode === 'sequence' ? 'var(--accent-bright)' : undefined,
            }}
            onClick={() => onChangeMode('sequence')}
          >
            合併成一幕步驟輪播
          </button>

          {batchMode === 'per-beat' && (
            <select
              className="wb-select"
              style={{ width: 'auto', padding: '4px 10px', fontSize: 12 }}
              value={batchBlockType}
              onChange={(e) => onChangeBlockType(e.target.value as any)}
            >
              <option value="image-cursor-walkthrough">🖱️ 預設：滑鼠游標點擊演出</option>
              <option value="image-callout-pins">🔢 預設：截圖 ①②③ 編號標註</option>
              <option value="image-spotlight">🔦 預設：原圖聚光燈縮放</option>
              <option value="image-split">📑 預設：原圖＋重點並列</option>
            </select>
          )}
        </div>

        {batchItems.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 260, overflowY: 'auto' }}>
            {batchItems.map((item, idx) => (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '6px 10px',
                  borderRadius: 8,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-bright)', width: 24 }}>
                  #{idx + 1}
                </span>
                <img
                  src={item.previewUrl}
                  alt={item.title}
                  style={{ width: 64, height: 36, objectFit: 'cover', borderRadius: 4, flexShrink: 0 }}
                />
                <input
                  className="wb-input"
                  style={{ flex: 1, padding: '4px 8px', fontSize: 12.5 }}
                  value={item.title}
                  onChange={(e) => onUpdateTitle(idx, e.target.value)}
                />
                <button
                  type="button"
                  className="wb-btn"
                  style={{ padding: '3px 7px', fontSize: 11.5 }}
                  disabled={idx === 0}
                  onClick={() => onMoveItem(idx, -1)}
                  title="上移"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="wb-btn"
                  style={{ padding: '3px 7px', fontSize: 11.5 }}
                  disabled={idx === batchItems.length - 1}
                  onClick={() => onMoveItem(idx, 1)}
                  title="下移"
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="wb-btn"
                  style={{ padding: '3px 7px', color: 'var(--danger)' }}
                  onClick={() => onRemoveItem(idx)}
                  title="移除"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="wb-btn" onClick={onClose} disabled={batchSubmitting}>
            取消
          </button>
          <button
            type="button"
            className="wb-btn wb-btn-primary"
            onClick={onSubmit}
            disabled={batchItems.length === 0 || batchSubmitting}
          >
            {batchSubmitting ? <Loader2 size={14} className="spin" /> : <ImageIcon size={14} />}
            {batchSubmitting
              ? '上傳並建立分鏡中...'
              : `一鍵產生 ${batchMode === 'sequence' ? Math.ceil(batchItems.length / 5) : batchItems.length} 幕分鏡`}
          </button>
        </div>
      </div>
    </div>
  );
};
