import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { StoryboardBeat, StoryboardData } from '../types';
import { CATALOG_BY_TYPE } from '../visualCatalog';

interface StoryboardReviewProps {
  episodeId: string;
  initialStoryboard: StoryboardData;
  briefMarkdown?: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const StoryboardReview: React.FC<StoryboardReviewProps> = ({
  episodeId,
  initialStoryboard,
  briefMarkdown,
  onRefresh,
  onToast,
}) => {
  const [sb, setSb] = useState<StoryboardData>(initialStoryboard);
  const [saving, setSaving] = useState(false);
  const [regeneratingAll, setRegeneratingAll] = useState(false);
  const [regenBeatIdx, setRegenBeatIdx] = useState<number | null>(null);
  const [regenBriefIdx, setRegenBriefIdx] = useState<number | null>(null);
  const [approving, setApproving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const isDirtyRef = useRef(false);
  const lastEpisodeIdRef = useRef(episodeId);

  useEffect(() => {
    if (lastEpisodeIdRef.current !== episodeId) {
      lastEpisodeIdRef.current = episodeId;
      isDirtyRef.current = false;
      setSb(initialStoryboard);
      return;
    }
    // 有未儲存的本機修改（包含刪除、新增、重排、改字）時，不被背景輪詢刷新覆蓋
    if (!isDirtyRef.current) {
      setSb(initialStoryboard);
    }
  }, [episodeId, initialStoryboard]);

  const updateBeat = (idx: number, patch: Partial<StoryboardBeat>) => {
    isDirtyRef.current = true;
    setSb((prev) => ({
      ...prev,
      beats: prev.beats.map((b, i) => (i === idx ? { ...b, ...patch } : b)),
    }));
  };

  const moveBeat = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sb.beats.length) return;
    isDirtyRef.current = true;
    setSb((prev) => {
      const next = [...prev.beats];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, beats: next };
    });
  };

  const removeBeat = (idx: number) => {
    if (sb.beats.length <= 1) {
      onToast('⚠️ 分鏡大綱至少需保留 1 幕');
      return;
    }
    isDirtyRef.current = true;
    setSb((prev) => ({
      ...prev,
      beats: prev.beats.filter((_, i) => i !== idx),
    }));
  };

  const addBeat = () => {
    isDirtyRef.current = true;
    setSb((prev) => {
      const nextNum = prev.beats.length + 1;
      const newBeat: StoryboardBeat = {
        id: `beat-${String(nextNum).padStart(2, '0')}`,
        chapter: null,
        narration: '請在此填寫本幕口播台詞與重點說明。',
        subtitleLines: ['請在此填寫本幕口播台詞與重點說明。'],
        highlights: [],
        sfx: 'pop',
        transition: 'fade',
        visualType: 'step-pipeline',
        visualBrief: '請描述這幕畫面希望呈現的重點結構或圖解',
      };
      return { ...prev, beats: [...prev.beats, newBeat] };
    });
  };

  const handleSave = async (silent = false): Promise<StoryboardData | null> => {
    setSaving(true);
    try {
      const r = await fetch(`/api/episodes/${encodeURIComponent(episodeId)}/storyboard`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: sb.title, beats: sb.beats }),
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '儲存分鏡大綱失敗');
      }
      const data = await r.json();
      isDirtyRef.current = false;
      setSb(data.storyboard);
      if (!silent) onToast('✅ 已儲存分鏡大綱修改');
      return data.storyboard;
    } catch (err: any) {
      onToast(`❌ ${err?.message || '儲存失敗'}`);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateAll = async () => {
    setRegeneratingAll(true);
    try {
      const r = await fetch(
        `/api/episodes/${encodeURIComponent(episodeId)}/storyboard/regenerate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            feedback,
            storyboard: { title: sb.title, beats: sb.beats },
          }),
        }
      );
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || 'AI 重新規劃分鏡失敗');
      }
      const data = await r.json();
      isDirtyRef.current = false;
      setSb(data.storyboard);
      setFeedback('');
      onToast('✅ AI 已重新規劃整份分鏡大綱');
      await onRefresh();
    } catch (err: any) {
      onToast(`❌ ${err?.message || 'AI 重新規劃失敗'}`);
    } finally {
      setRegeneratingAll(false);
    }
  };

  const handleRegenerateBeat = async (idx: number) => {
    setRegenBeatIdx(idx);
    try {
      const r = await fetch(
        `/api/episodes/${encodeURIComponent(episodeId)}/storyboard/regenerate-beat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            beatIndex: idx,
            instruction: '',
            storyboard: { title: sb.title, beats: sb.beats },
          }),
        }
      );
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '單幕 AI 重寫失敗');
      }
      const data = await r.json();
      isDirtyRef.current = false;
      setSb(data.storyboard);
      onToast(`✅ 已重新生成第 ${idx + 1} 幕大綱`);
    } catch (err: any) {
      onToast(`❌ ${err?.message || '單幕重寫失敗'}`);
    } finally {
      setRegenBeatIdx(null);
    }
  };

  const handleApprove = async () => {
    setApproving(true);
    try {
      const r = await fetch(
        `/api/episodes/${encodeURIComponent(episodeId)}/storyboard/approve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyboard: { title: sb.title, beats: sb.beats },
          }),
        }
      );
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '啟動出片失敗');
      }
      isDirtyRef.current = false;
      onToast('🚀 已確認分鏡大綱，開始展開完整積木與合成語音...');
      await onRefresh();
    } catch (err: any) {
      onToast(`❌ ${err?.message || '確認出片失敗'}`);
      setApproving(false);
    }
  };

  const handleRegenerateBrief = async (idx: number) => {
    const beat = sb.beats[idx];
    const cleanNarration = (beat?.narration || '').trim();
    if (!cleanNarration) {
      onToast('⚠️ 請先填寫本幕口播文字，再產生畫面提示');
      return;
    }
    setRegenBriefIdx(idx);
    try {
      const bid = beat.id || `beat-${String(idx + 1).padStart(2, '0')}`;
      const r = await fetch(
        `/api/episodes/${encodeURIComponent(episodeId)}/beats/${encodeURIComponent(bid)}/regenerate-visual-brief`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            narration: cleanNarration,
            visualType: beat.visualType || '',
            episodeTitle: sb.title,
          }),
        }
      );
      if (!r.ok) {
        const err = await r.json().catch(() => ({}));
        throw new Error(err.detail || '產生畫面提示失敗');
      }
      const data = await r.json();
      if (data?.visualBrief) {
        updateBeat(idx, { visualBrief: String(data.visualBrief).trim() });
        onToast(`✨ 已依旁白重新產生第 ${idx + 1} 幕的畫面提示`);
      }
    } catch (err: any) {
      onToast(`❌ ${err?.message || '產生畫面提示失敗'}`);
    } finally {
      setRegenBriefIdx(null);
    }
  };

  const busy = regeneratingAll || regenBeatIdx !== null || regenBriefIdx !== null || approving;

  return (
    <div style={{ maxWidth: 960, margin: '28px auto 64px', padding: '0 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 頂部企劃總覽與主操作卡 */}
      <div className="wb-card" style={{ padding: 20, borderColor: 'var(--border-accent)', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: 'var(--accent-soft)',
                border: '1px solid var(--border-accent)',
                color: 'var(--accent-bright)',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              步驟 1 / 2 · 分鏡大綱審核
            </span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              目前共規劃 <strong style={{ color: 'var(--text-primary)' }}>{sb.beats.length}</strong> 幕（尚未合成語音，修改結構零負擔）
            </span>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="wb-btn"
              onClick={() => handleSave(false)}
              disabled={saving || busy}
              style={{ fontSize: 13 }}
            >
              {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
              暫存草稿
            </button>
            <button
              type="button"
              className="wb-btn wb-btn-primary"
              onClick={handleApprove}
              disabled={busy || sb.beats.length === 0}
              style={{ fontSize: 13.5, fontWeight: 700 }}
            >
              {approving ? <Loader2 size={15} className="spin" /> : <Rocket size={15} />}
              確認分鏡 → 生成完整畫面與語音
            </button>
          </div>
        </div>

        {/* 影片標題編輯 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <label style={{ fontSize: 12.5, color: 'var(--text-muted)', flexShrink: 0, fontWeight: 600 }}>
            單集標題
          </label>
          <input
            className="wb-input"
            value={sb.title}
            onChange={(e) => setSb((prev) => ({ ...prev, title: e.target.value }))}
            style={{ fontWeight: 700, fontSize: 15 }}
          />
        </div>

        {/* 整份 AI 重新規劃列 */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', paddingTop: 4, borderTop: '1px solid var(--border-subtle)' }}>
          <input
            className="wb-input"
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="不滿意整體結構？輸入修改意見（例如：濃縮成 8 幕、把第 3 幕拆開講更細），或留空直接重抽一版..."
            style={{ flex: 1, minWidth: 260, fontSize: 13 }}
            disabled={busy}
          />
          <button
            type="button"
            className="wb-btn"
            onClick={handleRegenerateAll}
            disabled={busy}
            style={{ fontSize: 13 }}
          >
            {regeneratingAll ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} style={{ color: 'var(--accent-bright)' }} />}
            {feedback.trim() ? '依意見重新規劃分鏡' : '整份重新規劃一版'}
          </button>
        </div>
      </div>

      {/* 各幕輕量分鏡清單 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {sb.beats.map((beat, idx) => {
          const blockLabel = CATALOG_BY_TYPE[beat.visualType as keyof typeof CATALOG_BY_TYPE]?.label || beat.visualType;
          const isBeatRegen = regenBeatIdx === idx;
          return (
            <div
              key={`${beat.id}-${idx}`}
              className="wb-card"
              style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              {/* 卡片頂欄：幕次、章節開關、推薦積木、排序與刪除、單幕 AI 重寫 */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      padding: '2px 9px',
                      borderRadius: 999,
                      background: 'var(--accent-soft)',
                      color: 'var(--accent-bright)',
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 700,
                      fontSize: 12,
                    }}
                  >
                    #{idx + 1}
                  </span>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(beat.chapter)}
                      onChange={(e) =>
                        updateBeat(idx, {
                          chapter: e.target.checked
                            ? { badgeText: String(idx + 1), title: `第 ${idx + 1} 段重點`, bgPattern: 'grid' }
                            : null,
                        })
                      }
                    />
                    章節
                  </label>

                  {beat.chapter && (
                    <input
                      className="wb-input"
                      value={beat.chapter.title}
                      onChange={(e) =>
                        updateBeat(idx, {
                          chapter: { ...beat.chapter!, title: e.target.value },
                        })
                      }
                      placeholder="章節短標題"
                      style={{ width: 190, padding: '4px 8px', fontSize: 12.5 }}
                    />
                  )}

                  <span
                    title={`AI 推薦積木型別：${beat.visualType}`}
                    style={{
                      padding: '3px 9px',
                      borderRadius: 6,
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      fontSize: 12,
                    }}
                  >
                    推薦積木：{blockLabel}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={() => handleRegenerateBeat(idx)}
                    disabled={busy}
                    title="由 AI 重新撰寫此幕字幕與畫面提示"
                    style={{ padding: '4px 9px', fontSize: 12 }}
                  >
                    {isBeatRegen ? <Loader2 size={12} className="spin" /> : <RefreshCw size={12} />}
                    AI 重寫此幕
                  </button>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={() => moveBeat(idx, -1)}
                    disabled={idx === 0 || busy}
                    title="上移一幕"
                    style={{ padding: '4px 7px' }}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={() => moveBeat(idx, 1)}
                    disabled={idx === sb.beats.length - 1 || busy}
                    title="下移一幕"
                    style={{ padding: '4px 7px' }}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className="wb-btn"
                    onClick={() => removeBeat(idx)}
                    disabled={busy}
                    title="刪除此幕"
                    style={{ padding: '4px 7px', color: 'var(--danger)' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* 雙欄文字編輯：字幕／口播文字 ＋ 畫面提示 */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                    口播／字幕文字（每換一行即為一條字幕）
                  </label>
                  <textarea
                    className="wb-textarea"
                    rows={3}
                    value={(beat.subtitleLines && beat.subtitleLines.length > 0 ? beat.subtitleLines : [beat.narration]).join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value.split('\n');
                      const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
                      updateBeat(idx, {
                        subtitleLines: lines,
                        narration: cleanLines.join(''),
                      });
                    }}
                    style={{ fontSize: 13, lineHeight: 1.5 }}
                  />
                </div>
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <label style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      畫面提示（AI 將依此描述展開圖解細節）
                    </label>
                    <button
                      type="button"
                      className="wb-btn"
                      disabled={busy || !(beat.narration || '').trim()}
                      onClick={() => handleRegenerateBrief(idx)}
                      title="根據目前口播與推薦積木類型，自動產生畫面提示"
                      style={{
                        padding: '2px 8px',
                        fontSize: 11,
                        height: 22,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {regenBriefIdx === idx ? (
                        <Loader2 size={11} className="spin" />
                      ) : (
                        <Sparkles size={11} />
                      )}
                      {regenBriefIdx === idx ? '產生中...' : '依旁白產生'}
                    </button>
                  </div>
                  <textarea
                    className="wb-textarea"
                    rows={3}
                    value={beat.visualBrief}
                    onChange={(e) => updateBeat(idx, { visualBrief: e.target.value })}
                    placeholder="描述這幕要呈現的畫面重點、數據或圖解關係..."
                    style={{ fontSize: 13, lineHeight: 1.5 }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 底部：新增一幕 ＋ 確認出片 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <button
          type="button"
          className="wb-btn"
          onClick={addBeat}
          disabled={busy}
          style={{ fontSize: 13 }}
        >
          <Plus size={14} /> 新增一幕
        </button>

        <button
          type="button"
          className="wb-btn wb-btn-primary"
          onClick={handleApprove}
          disabled={busy || sb.beats.length === 0}
          style={{ padding: '10px 20px', fontSize: 14, fontWeight: 700 }}
        >
          {approving ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
          確認分鏡（共 {sb.beats.length} 幕）→ 生成完整畫面與語音
        </button>
      </div>

      {briefMarkdown && (
        <details style={{ marginTop: 4 }}>
          <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 12.5 }}>
            檢視本次打包的製片需求書（BRIEF.md）
          </summary>
          <pre
            style={{
              marginTop: 8,
              padding: 12,
              borderRadius: 10,
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-subtle)',
              maxHeight: 240,
              overflow: 'auto',
              fontSize: 12,
              whiteSpace: 'pre-wrap',
              color: 'var(--text-secondary)',
            }}
          >
            {briefMarkdown}
          </pre>
        </details>
      )}
    </div>
  );
};
