import React from 'react';
import { Image as ImageIcon, Loader2, Sparkles, X } from 'lucide-react';

export interface InsertBeatModalProps {
  insertAtIndex: number | null;
  insertPrompt: string;
  insertFile: File | null;
  insertPreviewUrl: string;
  insertingBeat: boolean;
  onChangePrompt: (val: string) => void;
  onAttachFile: (file: File | null) => void;
  onClose: () => void;
  onInsertBlank: () => void;
  onInsertWithAi: () => void;
}

export const InsertBeatModal: React.FC<InsertBeatModalProps> = ({
  insertAtIndex,
  insertPrompt,
  insertFile,
  insertPreviewUrl,
  insertingBeat,
  onChangePrompt,
  onAttachFile,
  onClose,
  onInsertBlank,
  onInsertWithAi,
}) => {
  if (insertAtIndex === null) return null;

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div
        className="wb-modal"
        style={{ width: 'min(540px, 94vw)' }}
        onClick={(e) => e.stopPropagation()}
        onPaste={(e) => {
          const items = Array.from(e.clipboardData?.items || []);
          const imgItem = items.find((it) => it.type.startsWith('image/'));
          if (imgItem) {
            const f = imgItem.getAsFile();
            if (f) {
              e.preventDefault();
              onAttachFile(
                new File([f], `insert-${Date.now()}.png`, { type: f.type || 'image/png' })
              );
            }
          }
        }}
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
            輸入這幕想講的一句話或重點，也可直接 <strong>Ctrl+V 貼上截圖</strong> 或上傳圖片，交由 AI 銜接前後文生成旁白與動畫畫面。
          </div>

          <textarea
            className="wb-textarea"
            rows={3}
            autoFocus
            placeholder="例如：這張架構圖說明資料如何從機台即時傳送到異常預警中心..."
            value={insertPrompt}
            onChange={(e) => onChangePrompt(e.target.value)}
            disabled={insertingBeat}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <label className="wb-btn" style={{ padding: '5px 11px', fontSize: 12, cursor: 'pointer' }}>
              <ImageIcon size={13} />
              {insertFile ? '更換圖片' : '上傳圖片（或直接 Ctrl+V 貼圖）'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                style={{ display: 'none' }}
                onChange={(e) => onAttachFile(e.target.files?.[0] || null)}
                disabled={insertingBeat}
              />
            </label>
            {insertFile && (
              <button
                type="button"
                className="wb-pill"
                style={{ color: 'var(--danger)' }}
                onClick={() => onAttachFile(null)}
                disabled={insertingBeat}
              >
                <X size={11} /> 移除圖片 ({insertFile.name})
              </button>
            )}
          </div>

          {insertPreviewUrl && (
            <div
              style={{
                borderRadius: 8,
                overflow: 'hidden',
                border: '1px solid var(--border-subtle)',
                maxHeight: 180,
                background: '#090d16',
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <img
                src={insertPreviewUrl}
                alt="預覽圖片"
                style={{ maxWidth: '100%', maxHeight: 180, objectFit: 'contain' }}
              />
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
              disabled={insertingBeat || (!insertPrompt.trim() && !insertFile)}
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
