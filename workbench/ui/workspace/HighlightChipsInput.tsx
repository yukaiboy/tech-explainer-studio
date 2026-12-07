import React, { useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';

interface HighlightChipsInputProps {
  highlights: string[];
  onChange: (next: string[]) => void;
}

/**
 * 字幕高亮關鍵字膠囊編輯器：
 * - 每個關鍵字以獨立標籤呈現，點 X 即可移除
 * - 按 Enter 或失焦自動加入；貼上含頓號／逗號／分號字串會自動拆分成多個標籤
 * - 中文輸入法組字期間按 Enter 不會誤送出
 */
export const HighlightChipsInput: React.FC<HighlightChipsInputProps> = ({
  highlights,
  onChange,
}) => {
  const [draft, setDraft] = useState('');
  const composingRef = useRef(false);

  const commitTokens = (raw: string) => {
    const tokens = raw
      .split(/[、,，;；\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;

    const existing = new Set(highlights);
    const merged = [...highlights];
    for (const t of tokens) {
      if (!existing.has(t)) {
        existing.add(t);
        merged.push(t);
      }
    }
    if (merged.length !== highlights.length) {
      onChange(merged);
    }
  };

  const handleAddDraft = () => {
    if (!draft.trim()) return;
    commitTokens(draft);
    setDraft('');
  };

  const removeAt = (idx: number) => {
    onChange(highlights.filter((_, i) => i !== idx));
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        flex: 1,
        padding: '5px 8px',
        borderRadius: 8,
        border: '1px solid var(--border-subtle)',
        background: 'rgba(0, 0, 0, 0.22)',
        minHeight: 34,
      }}
    >
      {highlights.map((kw, idx) => (
        <span
          key={`${kw}-${idx}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 7px 2px 9px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            background: 'rgba(255, 152, 0, 0.14)',
            border: '1px solid rgba(255, 167, 38, 0.35)',
            color: 'var(--accent-bright)',
            lineHeight: 1.35,
          }}
        >
          <span>{kw}</span>
          <button
            type="button"
            title={`移除「${kw}」`}
            onClick={() => removeAt(idx)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 1,
              borderRadius: 999,
            }}
          >
            <X size={11} />
          </button>
        </span>
      ))}

      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flex: 1, minWidth: 150 }}>
        <input
          value={draft}
          placeholder={
            highlights.length === 0
              ? '輸入關鍵字後按 Enter 新增（支援貼上頓號分隔詞）'
              : '輸入關鍵字後按 Enter...'
          }
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (composingRef.current || e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddDraft();
            } else if (e.key === 'Backspace' && !draft && highlights.length > 0) {
              removeAt(highlights.length - 1);
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData?.getData('text') || '';
            if (/[、,，;；\n]/.test(text)) {
              e.preventDefault();
              commitTokens(draft ? `${draft}、${text}` : text);
              setDraft('');
            }
          }}
          onBlur={() => {
            if (!composingRef.current && draft.trim()) {
              handleAddDraft();
            }
          }}
          style={{
            flex: 1,
            minWidth: 110,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            color: 'var(--text-primary)',
            fontSize: 12,
            padding: '2px 2px',
          }}
        />
        {draft.trim() && (
          <button
            type="button"
            className="wb-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleAddDraft}
            style={{ padding: '2px 7px', fontSize: 11 }}
            title="加入高亮詞"
          >
            <Plus size={11} /> 加入
          </button>
        )}
      </div>
    </div>
  );
};
