import React, { useEffect, useState } from 'react';
import { History, Loader2, Sparkles, Tag, X } from 'lucide-react';

interface ChangelogItem {
  text: string;
  level: number;
}

interface ChangelogSection {
  title: string;
  items: ChangelogItem[];
}

interface ChangelogRelease {
  version: string;
  date: string;
  sections: ChangelogSection[];
}

interface ChangelogModalProps {
  open: boolean;
  currentVersion: string;
  onClose: () => void;
}

/** 簡易行內 Markdown 排版：支援 **粗體**、`程式碼` 與 [連結](url) */
function renderInlineText(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      parts.push(
        <strong key={key++} style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          style={{
            padding: '1px 6px',
            borderRadius: 5,
            background: 'rgba(255,255,255,0.08)',
            color: 'var(--accent-bright)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.9em',
          }}
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else {
      const mLink = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
      if (mLink) {
        parts.push(
          <span key={key++} style={{ color: 'var(--accent-bright)' }}>
            {mLink[1]}
          </span>
        );
      } else {
        parts.push(tok);
      }
    }
    lastIdx = tokenRe.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }
  return parts;
}

const SECTION_BADGE_STYLE: Record<string, { bg: string; color: string }> = {
  新增: { bg: 'rgba(34, 197, 94, 0.14)', color: '#4ade80' },
  效能與架構優化: { bg: 'rgba(56, 189, 248, 0.14)', color: '#38bdf8' },
  修正: { bg: 'rgba(249, 115, 22, 0.15)', color: '#fb923c' },
  變更: { bg: 'rgba(168, 85, 247, 0.15)', color: '#c084fc' },
};

export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  open,
  currentVersion,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [releases, setReleases] = useState<ChangelogRelease[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    fetch('/api/changelog')
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data) => {
        if (!cancelled) {
          setReleases(Array.isArray(data.releases) ? data.releases : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(`載入更新履歷失敗：${err?.message || err}`);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="wb-modal-backdrop" onClick={onClose}>
      <div
        className="wb-modal"
        style={{
          width: 'min(760px, 94vw)',
          maxHeight: '86vh',
          display: 'flex',
          flexDirection: 'column',
        }}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <History size={18} color="var(--accent-bright)" />
            <span style={{ fontWeight: 800, fontSize: 15 }}>版本更新履歷</span>
            <span
              className="wb-pill"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--border-accent)',
                color: 'var(--accent-bright)',
                fontWeight: 700,
              }}
            >
              <Tag size={11} /> 目前版本 v{currentVersion}
            </span>
          </div>
          <button type="button" className="wb-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            padding: '16px 20px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)', padding: 16 }}>
              <Loader2 size={16} className="spin" />
              正在讀取 CHANGELOG.md...
            </div>
          )}

          {error && (
            <div style={{ color: '#f87171', fontSize: 13, padding: 10 }}>{error}</div>
          )}

          {!loading && !error && releases.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>尚無版本更新紀錄。</div>
          )}

          {!loading &&
            releases.map((rel, idx) => {
              const isLatest = idx === 0;
              return (
                <div
                  key={`${rel.version}-${idx}`}
                  style={{
                    borderRadius: 12,
                    border: isLatest
                      ? '1px solid var(--border-accent)'
                      : '1px solid var(--border-subtle)',
                    background: isLatest
                      ? 'rgba(255, 152, 0, 0.04)'
                      : 'rgba(255, 255, 255, 0.025)',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 800, fontSize: 15, color: 'var(--text-primary)' }}>
                        v{rel.version}
                      </span>
                      {isLatest && (
                        <span
                          className="wb-pill"
                          style={{
                            fontSize: 10.5,
                            padding: '2px 8px',
                            background: 'var(--accent-soft)',
                            color: 'var(--accent-bright)',
                            borderColor: 'var(--border-accent)',
                          }}
                        >
                          <Sparkles size={10} /> 最新版本
                        </span>
                      )}
                    </div>
                    {rel.date && (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        {rel.date}
                      </span>
                    )}
                  </div>

                  {rel.sections.map((sec) => {
                    const badge = SECTION_BADGE_STYLE[sec.title] || {
                      bg: 'rgba(255,255,255,0.08)',
                      color: 'var(--text-secondary)',
                    };
                    return (
                      <div key={sec.title} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div>
                          <span
                            style={{
                              display: 'inline-block',
                              fontSize: 11.5,
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: 6,
                              background: badge.bg,
                              color: badge.color,
                            }}
                          >
                            {sec.title}
                          </span>
                        </div>
                        <ul
                          style={{
                            margin: 0,
                            paddingLeft: 18,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 5,
                          }}
                        >
                          {sec.items.map((it, iIdx) => (
                            <li
                              key={iIdx}
                              style={{
                                fontSize: 13,
                                lineHeight: 1.55,
                                color: 'var(--text-secondary)',
                                marginLeft: it.level > 0 ? 18 : 0,
                              }}
                            >
                              {renderInlineText(it.text)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
