import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, History, Loader2, Sparkles, Tag, X } from 'lucide-react';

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

const ALL_VERSIONS_VALUE = '__ALL__';

/** 解析 `程式碼` 與 [連結](url)，可重用於粗體內部 */
function renderCodeAndLinks(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRe = /(`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('`') && tok.endsWith('`')) {
      parts.push(
        <code
          key={`${keyPrefix}-c-${key++}`}
          style={{
            padding: '1px 6px',
            borderRadius: 5,
            background: 'var(--bg-inset)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--accent-bright)',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.88em',
          }}
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else {
      const mLink = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
      if (mLink) {
        parts.push(
          <span key={`${keyPrefix}-l-${key++}`} style={{ color: 'var(--accent-bright)', fontWeight: 600 }}>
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

/** 簡易行內 Markdown 排版：支援 **粗體**（內含 `程式碼`）、`程式碼` 與 [連結](url) */
function renderInlineText(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const boldRe = /\*\*([^*]+)\*\*/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = boldRe.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(...renderCodeAndLinks(text.slice(lastIdx, match.index), `p-${key++}`));
    }
    parts.push(
      <strong key={`b-${key++}`} style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
        {renderCodeAndLinks(match[1], `bi-${key}`)}
      </strong>
    );
    lastIdx = boldRe.lastIndex;
  }

  if (lastIdx < text.length) {
    parts.push(...renderCodeAndLinks(text.slice(lastIdx), `tail-${key++}`));
  }
  return parts;
}

const SECTION_BADGE_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  新增: {
    bg: 'var(--success-soft)',
    color: 'var(--success)',
    border: '1px solid rgba(22, 163, 74, 0.28)',
  },
  效能與架構優化: {
    bg: 'var(--accent-soft)',
    color: 'var(--accent-bright)',
    border: '1px solid var(--border-accent)',
  },
  修正: {
    bg: 'var(--warning-soft)',
    color: 'var(--warning)',
    border: '1px solid rgba(217, 119, 6, 0.28)',
  },
  變更: {
    bg: 'rgba(147, 51, 234, 0.12)',
    color: '#9333ea',
    border: '1px solid rgba(147, 51, 234, 0.28)',
  },
};

export const ChangelogModal: React.FC<ChangelogModalProps> = ({
  open,
  currentVersion,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [releases, setReleases] = useState<ChangelogRelease[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<string>(currentVersion);
  const [error, setError] = useState('');
  const bodyRef = useRef<HTMLDivElement | null>(null);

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
          const list: ChangelogRelease[] = Array.isArray(data.releases) ? data.releases : [];
          setReleases(list);
          if (list.length > 0) {
            const matched = list.find((r) => r.version === currentVersion);
            setSelectedVersion(matched ? matched.version : list[0].version);
          }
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
  }, [open, currentVersion]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [selectedVersion, open]);

  if (!open) return null;

  const isAllView = selectedVersion === ALL_VERSIONS_VALUE;
  const selectedIdx = releases.findIndex((r) => r.version === selectedVersion);
  const visibleReleases = isAllView
    ? releases
    : selectedIdx >= 0
      ? [releases[selectedIdx]]
      : releases.slice(0, 1);
  const newerRelease = !isAllView && selectedIdx > 0 ? releases[selectedIdx - 1] : null;
  const olderRelease =
    !isAllView && selectedIdx >= 0 && selectedIdx < releases.length - 1
      ? releases[selectedIdx + 1]
      : null;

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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <History size={18} color="var(--accent-bright)" />
            <span style={{ fontWeight: 800, fontSize: 15 }}>版本更新履歷</span>
            {releases.length > 0 ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                  <Tag
                    size={12}
                    style={{
                      position: 'absolute',
                      left: 11,
                      color: 'var(--accent-bright)',
                      pointerEvents: 'none',
                    }}
                  />
                  <select
                    className="wb-select"
                    aria-label="選擇查看版本"
                    value={selectedVersion}
                    onChange={(e) => setSelectedVersion(e.target.value)}
                    style={{
                      width: 'auto',
                      minWidth: 205,
                      padding: '5px 28px 5px 29px',
                      borderRadius: 999,
                      fontSize: 12.5,
                      fontWeight: 700,
                      background: 'var(--accent-soft)',
                      borderColor: 'var(--border-accent)',
                      color: 'var(--accent-bright)',
                      cursor: 'pointer',
                      appearance: 'none',
                    }}
                  >
                    {releases.map((rel, rIdx) => (
                      <option key={`${rel.version}-${rIdx}`} value={rel.version}>
                        v{rel.version}
                        {rIdx === 0 ? '（最新）' : ''}
                        {rel.date ? ` · ${rel.date}` : ''}
                      </option>
                    ))}
                    <option value={ALL_VERSIONS_VALUE}>
                      全部版本（共 {releases.length} 個）
                    </option>
                  </select>
                  <ChevronDown
                    size={13}
                    style={{
                      position: 'absolute',
                      right: 10,
                      color: 'var(--accent-bright)',
                      pointerEvents: 'none',
                    }}
                  />
                </div>

                <button
                  type="button"
                  className="wb-pill"
                  disabled={!newerRelease}
                  onClick={() => newerRelease && setSelectedVersion(newerRelease.version)}
                  title={newerRelease ? `切換至較新版本 v${newerRelease.version}` : '已是最新版本或目前檢視全部'}
                  style={{
                    padding: '4px 9px',
                    fontSize: 11.5,
                    opacity: newerRelease ? 1 : 0.42,
                    cursor: newerRelease ? 'pointer' : 'not-allowed',
                  }}
                >
                  <ChevronLeft size={13} />
                  上一版
                </button>
                <button
                  type="button"
                  className="wb-pill"
                  disabled={!olderRelease}
                  onClick={() => olderRelease && setSelectedVersion(olderRelease.version)}
                  title={olderRelease ? `切換至較舊版本 v${olderRelease.version}` : '已是最舊版本或目前檢視全部'}
                  style={{
                    padding: '4px 9px',
                    fontSize: 11.5,
                    opacity: olderRelease ? 1 : 0.42,
                    cursor: olderRelease ? 'pointer' : 'not-allowed',
                  }}
                >
                  下一版
                  <ChevronRight size={13} />
                </button>
              </div>
            ) : (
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
            )}
          </div>
          <button type="button" className="wb-btn" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div
          ref={bodyRef}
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
            visibleReleases.map((rel, idx) => {
              const isLatest = rel.version === releases[0]?.version;
              return (
                <div
                  key={`${rel.version}-${idx}`}
                  style={{
                    borderRadius: 12,
                    border: isLatest
                      ? '1px solid var(--border-accent)'
                      : '1px solid var(--border-subtle)',
                    background: isLatest ? 'var(--bg-elevated)' : 'var(--bg-card)',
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
                      bg: 'var(--bg-inset)',
                      color: 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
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
                              border: badge.border,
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
