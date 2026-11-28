import React, { useState } from 'react';
import { Check, ExternalLink, Trash2, X } from 'lucide-react';
import { StagedSource } from './types';

interface SourceDrawerModalProps {
  source: StagedSource;
  onClose: () => void;
  onSave: (sourceId: string, updates: { title: string; content: string }) => Promise<void>;
  onDelete: (sourceId: string) => Promise<void>;
}

export const SourceDrawerModal: React.FC<SourceDrawerModalProps> = ({
  source,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState(source.title);
  const [content, setContent] = useState(source.content);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(source.id, { title, content });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div className="wb-modal" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ flex: 1 }}>
            <input
              className="wb-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ fontWeight: 700, fontSize: 15 }}
            />
          </div>
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="wb-btn"
              title="開啟原始連結"
            >
              <ExternalLink size={15} />
              原始網頁
            </a>
          )}
          <button className="wb-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            padding: '16px 20px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            flex: 1,
          }}
        >
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--text-muted)' }}>
            <span>類型：{source.kind.toUpperCase()}</span>
            <span>•</span>
            <span>字數：{content.length.toLocaleString()} 字</span>
            <span>•</span>
            <span>預估口播：約 {Math.max(1, Math.round(content.length / 4.3))} 秒</span>
            {source.extractionMethod && (
              <>
                <span>•</span>
                <span>解析器：{source.extractionMethod}</span>
              </>
            )}
          </div>

          {source.warning && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--warning-soft)',
                border: '1px solid rgba(250, 204, 21, 0.38)',
                color: '#fde047',
                fontSize: 13,
              }}
            >
              ⚠️ {source.warning}
            </div>
          )}

          {source.kind === 'image' && (
            <div
              style={{
                background: '#0c0907',
                borderRadius: 12,
                padding: 12,
                border: '1px solid var(--border-subtle)',
                textAlign: 'center',
              }}
            >
              <img
                src={`/api/sources/${source.id}/raw`}
                alt={source.title}
                style={{ maxWidth: '100%', maxHeight: 280, borderRadius: 8, objectFit: 'contain' }}
              />
            </div>
          )}

          <label style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
            {source.kind === 'image'
              ? '圖片補充說明（選填，將連同原圖一併交給 Antigravity 讀取）：'
              : '已擷取內容預覽（可直接刪減廣告雜訊或補充重點）：'}
          </label>
          <textarea
            className="wb-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={source.kind === 'image' ? 4 : 15}
            style={{ fontFamily: 'var(--font-mono)', fontSize: 13, lineHeight: 1.6 }}
          />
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
          <button
            className="wb-btn"
            style={{ color: 'var(--danger)', borderColor: 'rgba(255, 92, 119, 0.35)' }}
            onClick={async () => {
              await onDelete(source.id);
              onClose();
            }}
          >
            <Trash2 size={15} />
            移除此來源
          </button>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="wb-btn" onClick={onClose}>
              取消
            </button>
            <button className="wb-btn wb-btn-primary" onClick={handleSave} disabled={saving}>
              <Check size={16} />
              {saving ? '儲存中...' : '儲存修剪內容'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
