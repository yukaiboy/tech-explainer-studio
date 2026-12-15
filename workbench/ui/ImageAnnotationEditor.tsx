import React, { useEffect, useId, useRef, useState } from 'react';
import { Crosshair, Image as ImageIcon, Loader2, Plus, Upload, X } from 'lucide-react';
import { ImageSpotlightFocus } from '../../src/types/episode';
import {
  extractClipboardImages,
  getActiveAnnotationEditor,
  getAnnotationEditorCount,
  hasActiveModalPasteLock,
  isEditableDomTarget,
  registerAnnotationEditor,
  setActiveAnnotationEditor,
  subscribePasteTargetChange,
} from './pasteCoordinator';

export interface ImagePointMarker {
  label: string;
  desc?: string;
  x: number;
  y: number;
}

interface ImageAnnotationEditorProps {
  episodeId?: string;
  imagePath: string;
  onChangeImagePath: (nextPath: string) => void;
  mediaType?: 'image' | 'video';
  focuses?: ImageSpotlightFocus[];
  onChangeFocuses?: (nextFocuses: ImageSpotlightFocus[]) => void;
  points?: ImagePointMarker[];
  onChangePoints?: (nextPoints: ImagePointMarker[]) => void;
  pointModeLabel?: string;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface RectPct {
  x: number;
  y: number;
  width: number;
  height: number;
}

type DragSession =
  | {
      mode: 'move';
      index: number;
      startX: number;
      startY: number;
      orig: RectPct;
    }
  | {
      mode: 'resize';
      index: number;
      handle: ResizeHandle;
      startX: number;
      startY: number;
      orig: RectPct;
    }
  | {
      mode: 'draw';
      isNew: boolean;
      targetIndex: number;
      startX: number;
      startY: number;
    }
  | {
      mode: 'move-point';
      index: number;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    };

const HANDLE_SPECS: Array<{
  id: ResizeHandle;
  cursor: string;
  style: React.CSSProperties;
}> = [
  { id: 'nw', cursor: 'nwse-resize', style: { top: -5, left: -5 } },
  { id: 'n', cursor: 'ns-resize', style: { top: -5, left: '50%', transform: 'translateX(-50%)' } },
  { id: 'ne', cursor: 'nesw-resize', style: { top: -5, right: -5 } },
  { id: 'e', cursor: 'ew-resize', style: { top: '50%', right: -5, transform: 'translateY(-50%)' } },
  { id: 'se', cursor: 'nwse-resize', style: { bottom: -5, right: -5 } },
  { id: 's', cursor: 'ns-resize', style: { bottom: -5, left: '50%', transform: 'translateX(-50%)' } },
  { id: 'sw', cursor: 'nesw-resize', style: { bottom: -5, left: -5 } },
  { id: 'w', cursor: 'ew-resize', style: { top: '50%', left: -5, transform: 'translateY(-50%)' } },
];

const DEMO_SVG_DATA =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
      <rect width="960" height="540" fill="#0f172a"/>
      <rect x="90" y="160" width="210" height="200" rx="18" fill="#1e293b" stroke="#38bdf8" stroke-width="2.5"/>
      <text x="195" y="265" text-anchor="middle" fill="#f8fafc" font-size="24" font-family="sans-serif" font-weight="bold">輸入來源</text>
      <rect x="375" y="135" width="220" height="250" rx="20" fill="#172554" stroke="#f59e0b" stroke-width="3"/>
      <text x="485" y="265" text-anchor="middle" fill="#fbbf24" font-size="26" font-family="sans-serif" font-weight="bold">AI 視覺引擎</text>
      <rect x="670" y="160" width="200" height="200" rx="18" fill="#1e293b" stroke="#34d399" stroke-width="2.5"/>
      <text x="770" y="265" text-anchor="middle" fill="#f8fafc" font-size="24" font-family="sans-serif" font-weight="bold">動態輸出</text>
    </svg>`
  );

function resolveEditorImgSrc(imagePath: string): string {
  const clean = (imagePath || '').trim();
  if (!clean || clean === '__demo__') return DEMO_SVG_DATA;
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('data:') ||
    clean.startsWith('/')
  ) {
    return clean;
  }
  return `/${clean.replace(/^public\//, '')}`;
}

const MIN_BOX_PCT = 3;

export const ImageAnnotationEditor: React.FC<ImageAnnotationEditorProps> = ({
  episodeId,
  imagePath,
  onChangeImagePath,
  mediaType = 'image',
  focuses,
  onChangeFocuses,
  points,
  onChangePoints,
  pointModeLabel = '標註點',
}) => {
  const [mediaList, setMediaList] = useState<string[]>([]);
  const [videoList, setVideoList] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number>(0);
  const [drawNewMode, setDrawNewMode] = useState(false);
  const [addPointMode, setAddPointMode] = useState(false);

  // 拖曳或縮放過程中的 60fps 本地暫存框，放開滑鼠時一次寫回劇本
  const [liveEdit, setLiveEdit] = useState<{ index: number; rect: RectPct } | null>(null);
  const [livePointEdit, setLivePointEdit] = useState<{ index: number; x: number; y: number } | null>(null);
  const [drawPreview, setDrawPreview] = useState<RectPct | null>(null);

  const dragSessionRef = useRef<DragSession | null>(null);
  const liveEditRef = useRef<{ index: number; rect: RectPct } | null>(null);
  const livePointEditRef = useRef<{ index: number; x: number; y: number } | null>(null);
  const drawPreviewRef = useRef<RectPct | null>(null);
  const focusesRef = useRef<ImageSpotlightFocus[]>(focuses || []);
  const onChangeFocusesRef = useRef(onChangeFocuses);
  const pointsRef = useRef<ImagePointMarker[]>(points || []);
  const onChangePointsRef = useRef(onChangePoints);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const editorId = useId();
  const episodeIdRef = useRef(episodeId);
  const onChangeImagePathRef = useRef(onChangeImagePath);
  const uploadingRef = useRef(uploading);

  const [isActivePasteTarget, setIsActivePasteTarget] = useState(false);
  const [editorCount, setEditorCount] = useState(1);

  episodeIdRef.current = episodeId;
  onChangeImagePathRef.current = onChangeImagePath;
  uploadingRef.current = uploading;
  focusesRef.current = focuses || [];
  onChangeFocusesRef.current = onChangeFocuses;
  pointsRef.current = points || [];
  onChangePointsRef.current = onChangePoints;

  useEffect(() => {
    if (!episodeId) return;
    fetch(`/api/episodes/${encodeURIComponent(episodeId)}/media`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.images)) setMediaList(data.images);
        if (Array.isArray(data?.videos)) setVideoList(data.videos);
      })
      .catch(() => {});
  }, [episodeId]);

  useEffect(() => {
    if (!episodeId) return;
    const onMediaUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ episodeId?: string; images?: string[]; videos?: string[] }>).detail;
      if (!detail || detail.episodeId !== episodeId) return;
      if (Array.isArray(detail.images)) setMediaList(detail.images);
      if (Array.isArray(detail.videos)) setVideoList(detail.videos);
    };
    window.addEventListener('wb-episode-media-updated', onMediaUpdated);
    return () => window.removeEventListener('wb-episode-media-updated', onMediaUpdated);
  }, [episodeId]);

  const toPct = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { xPct: 0, yPct: 0 };
    const rect = el.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / Math.max(1, rect.height)) * 100));
    return { xPct, yPct };
  };

  // 綁定 window 層級拖曳事件，即使滑鼠移出圖片邊界也能順暢完成縮放／移動
  useEffect(() => {
    const handleWindowMove = (e: MouseEvent) => {
      const session = dragSessionRef.current;
      if (!session) return;
      const pt = toPct(e.clientX, e.clientY);

      if (session.mode === 'move') {
        const dx = pt.xPct - session.startX;
        const dy = pt.yPct - session.startY;
        const nextX = Math.max(0, Math.min(100 - session.orig.width, session.orig.x + dx));
        const nextY = Math.max(0, Math.min(100 - session.orig.height, session.orig.y + dy));
        const nextRect: RectPct = {
          x: Number(nextX.toFixed(1)),
          y: Number(nextY.toFixed(1)),
          width: session.orig.width,
          height: session.orig.height,
        };
        const nextLive = { index: session.index, rect: nextRect };
        liveEditRef.current = nextLive;
        setLiveEdit(nextLive);
        return;
      }

      if (session.mode === 'resize') {
        const dx = pt.xPct - session.startX;
        const dy = pt.yPct - session.startY;
        let left = session.orig.x;
        let top = session.orig.y;
        let right = session.orig.x + session.orig.width;
        let bottom = session.orig.y + session.orig.height;

        if (session.handle.includes('w')) {
          left = Math.max(0, Math.min(right - MIN_BOX_PCT, left + dx));
        }
        if (session.handle.includes('e')) {
          right = Math.min(100, Math.max(left + MIN_BOX_PCT, right + dx));
        }
        if (session.handle.includes('n')) {
          top = Math.max(0, Math.min(bottom - MIN_BOX_PCT, top + dy));
        }
        if (session.handle.includes('s')) {
          bottom = Math.min(100, Math.max(top + MIN_BOX_PCT, bottom + dy));
        }

        const nextRect: RectPct = {
          x: Number(left.toFixed(1)),
          y: Number(top.toFixed(1)),
          width: Number((right - left).toFixed(1)),
          height: Number((bottom - top).toFixed(1)),
        };
        const nextLive = { index: session.index, rect: nextRect };
        liveEditRef.current = nextLive;
        setLiveEdit(nextLive);
        return;
      }

      if (session.mode === 'draw') {
        const x = Math.min(session.startX, pt.xPct);
        const y = Math.min(session.startY, pt.yPct);
        const width = Math.abs(pt.xPct - session.startX);
        const height = Math.abs(pt.yPct - session.startY);
        const rect: RectPct = {
          x: Number(x.toFixed(1)),
          y: Number(y.toFixed(1)),
          width: Number(width.toFixed(1)),
          height: Number(height.toFixed(1)),
        };
        drawPreviewRef.current = rect;
        setDrawPreview(rect);
        return;
      }

      if (session.mode === 'move-point') {
        const dx = pt.xPct - session.startX;
        const dy = pt.yPct - session.startY;
        const nextX = Number(Math.max(2, Math.min(98, session.origX + dx)).toFixed(1));
        const nextY = Number(Math.max(2, Math.min(98, session.origY + dy)).toFixed(1));
        const nextPt = { index: session.index, x: nextX, y: nextY };
        livePointEditRef.current = nextPt;
        setLivePointEdit(nextPt);
      }
    };

    const handleWindowUp = () => {
      const session = dragSessionRef.current;
      if (!session) return;
      dragSessionRef.current = null;

      if (session.mode === 'move-point') {
        const ptCb = onChangePointsRef.current;
        const curPts = pointsRef.current;
        const finalPt = livePointEditRef.current;
        livePointEditRef.current = null;
        setLivePointEdit(null);
        if (ptCb && finalPt) {
          ptCb(
            curPts.map((p, i) =>
              i === finalPt.index ? { ...p, x: finalPt.x, y: finalPt.y } : p
            )
          );
        }
        return;
      }

      const cb = onChangeFocusesRef.current;
      const current = focusesRef.current;

      if ((session.mode === 'move' || session.mode === 'resize') && cb) {
        const finalEdit = liveEditRef.current;
        liveEditRef.current = null;
        setLiveEdit(null);
        if (finalEdit) {
          const next = current.map((f, i) =>
            i === finalEdit.index ? { ...f, ...finalEdit.rect } : f
          );
          cb(next);
        }
        return;
      }

      if (session.mode === 'draw' && cb) {
        const rect = drawPreviewRef.current;
        drawPreviewRef.current = null;
        setDrawPreview(null);
        if (rect && rect.width >= MIN_BOX_PCT && rect.height >= MIN_BOX_PCT) {
          if (session.isNew || current.length === 0) {
            const nextIdx = current.length;
            cb([
              ...current,
              {
                label: `重點區域 ${nextIdx + 1}`,
                desc: '',
                ...rect,
              },
            ]);
            setSelectedIdx(nextIdx);
            setDrawNewMode(false);
          } else {
            const targetIdx = Math.min(session.targetIndex, current.length - 1);
            cb(current.map((f, i) => (i === targetIdx ? { ...f, ...rect } : f)));
          }
        }
      }
    };

    window.addEventListener('mousemove', handleWindowMove);
    window.addEventListener('mouseup', handleWindowUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMove);
      window.removeEventListener('mouseup', handleWindowUp);
    };
  }, []);

  const handleUploadFile = async (file: File) => {
    const targetEpisodeId = episodeIdRef.current;
    if (!targetEpisodeId) {
      setUploadError('尚未載入單集 ID，無法上傳媒體');
      return;
    }
    setUploading(true);
    uploadingRef.current = true;
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const r = await fetch(`/api/episodes/${encodeURIComponent(targetEpisodeId)}/media`, {
        method: 'POST',
        body: fd,
      });
      if (!r.ok) {
        const rawText = await r.text();
        let detail = rawText;
        try {
          const parsed = JSON.parse(rawText);
          if (parsed?.detail) detail = String(parsed.detail);
        } catch {
          // keep rawText
        }
        throw new Error(detail ? `HTTP ${r.status}: ${detail.slice(0, 180)}` : `HTTP ${r.status}`);
      }
      const data = await r.json();
      if (Array.isArray(data.images)) setMediaList(data.images);
      if (Array.isArray(data.videos)) setVideoList(data.videos);
      window.dispatchEvent(
        new CustomEvent('wb-episode-media-updated', {
          detail: { episodeId: targetEpisodeId, images: data.images, videos: data.videos },
        })
      );
      if (data.mediaPath || data.imagePath) {
        onChangeImagePathRef.current(data.mediaPath || data.imagePath);
      }
    } catch (err: any) {
      console.error('媒體上傳失敗', err);
      setUploadError(`上傳失敗：${err?.message || '未知網路或伺服器錯誤'}`);
    } finally {
      setUploading(false);
      uploadingRef.current = false;
    }
  };

  const handleUploadFileRef = useRef(handleUploadFile);
  handleUploadFileRef.current = handleUploadFile;

  useEffect(() => {
    if (!episodeId || mediaType === 'video') {
      setIsActivePasteTarget(false);
      return;
    }

    const syncTargetState = () => {
      setIsActivePasteTarget(getActiveAnnotationEditor() === editorId);
      setEditorCount(getAnnotationEditorCount());
    };

    const unregister = registerAnnotationEditor(editorId);
    const unsubscribe = subscribePasteTargetChange(syncTargetState);
    syncTargetState();

    const onWindowPaste = (e: ClipboardEvent) => {
      if (hasActiveModalPasteLock() || uploadingRef.current) return;

      const targetEl = e.target;
      const isInsideSelf =
        targetEl instanceof Node && Boolean(containerRef.current?.contains(targetEl));

      if (isInsideSelf) {
        setActiveAnnotationEditor(editorId);
      } else {
        if (isEditableDomTarget(targetEl)) return;
        if (getActiveAnnotationEditor() !== editorId) return;
      }

      const imgs = extractClipboardImages(e.clipboardData, 'paste');
      if (imgs.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        handleUploadFileRef.current(imgs[0]);
      }
    };

    window.addEventListener('paste', onWindowPaste);
    return () => {
      window.removeEventListener('paste', onWindowPaste);
      unsubscribe();
      unregister();
    };
  }, [episodeId, mediaType, editorId]);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (!episodeId || uploading) return;
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
    const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
    if ((mediaType === 'video' && isVideo) || (mediaType !== 'video' && isImage)) {
      handleUploadFile(file);
    } else {
      setUploadError(
        mediaType === 'video'
          ? `不支援的影片格式：${file.name}（僅支援 MP4 / WebM / MOV）`
          : `不支援的圖片格式：${file.name}（僅支援 PNG / JPG / WEBP / GIF / BMP）`
      );
    }
  };

  const handleStageMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (onChangePoints) {
      e.preventDefault();
      const pt = toPct(e.clientX, e.clientY);
      const x = Number(pt.xPct.toFixed(1));
      const y = Number(pt.yPct.toFixed(1));
      const list = points || [];
      if (addPointMode || list.length === 0) {
        const next = [
          ...list,
          { label: `${pointModeLabel} ${list.length + 1}`, desc: '', x, y },
        ];
        onChangePoints(next);
        setSelectedPointIdx(next.length - 1);
        setAddPointMode(false);
      } else {
        const safeIdx = Math.min(selectedPointIdx, list.length - 1);
        onChangePoints(list.map((p, i) => (i === safeIdx ? { ...p, x, y } : p)));
      }
      return;
    }
    if (!onChangeFocuses) return;
    e.preventDefault();
    const pt = toPct(e.clientX, e.clientY);
    dragSessionRef.current = {
      mode: 'draw',
      isNew: drawNewMode || !(focuses && focuses.length > 0),
      targetIndex: selectedIdx,
      startX: pt.xPct,
      startY: pt.yPct,
    };
    const initRect = { x: pt.xPct, y: pt.yPct, width: 0, height: 0 };
    drawPreviewRef.current = initRect;
    setDrawPreview(initRect);
  };

  const startMoveBox = (e: React.MouseEvent, idx: number, box: ImageSpotlightFocus) => {
    if (!onChangeFocuses || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setDrawNewMode(false);
    setSelectedIdx(idx);
    const pt = toPct(e.clientX, e.clientY);
    const orig: RectPct = { x: box.x, y: box.y, width: box.width, height: box.height };
    dragSessionRef.current = {
      mode: 'move',
      index: idx,
      startX: pt.xPct,
      startY: pt.yPct,
      orig,
    };
    const initLive = { index: idx, rect: orig };
    liveEditRef.current = initLive;
    setLiveEdit(initLive);
  };

  const startResizeBox = (
    e: React.MouseEvent,
    idx: number,
    handle: ResizeHandle,
    box: ImageSpotlightFocus
  ) => {
    if (!onChangeFocuses || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setDrawNewMode(false);
    setSelectedIdx(idx);
    const pt = toPct(e.clientX, e.clientY);
    const orig: RectPct = { x: box.x, y: box.y, width: box.width, height: box.height };
    dragSessionRef.current = {
      mode: 'resize',
      index: idx,
      handle,
      startX: pt.xPct,
      startY: pt.yPct,
      orig,
    };
    const initLive = { index: idx, rect: orig };
    liveEditRef.current = initLive;
    setLiveEdit(initLive);
  };

  const handleDeleteFocus = (e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!onChangeFocuses || !focuses) return;
    const next = focuses.filter((_, i) => i !== idx);
    onChangeFocuses(next);
    setSelectedIdx((prev) => Math.max(0, Math.min(prev, next.length - 1)));
  };

  const safeSelectedIdx = focuses && focuses.length > 0 ? Math.min(selectedIdx, focuses.length - 1) : 0;
  const safeSelectedPointIdx = points && points.length > 0 ? Math.min(selectedPointIdx, points.length - 1) : 0;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onMouseDownCapture={() => {
        if (mediaType !== 'video') setActiveAnnotationEditor(editorId);
      }}
      onFocusCapture={() => {
        if (mediaType !== 'video') setActiveAnnotationEditor(editorId);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
      style={{
        padding: '10px 12px',
        borderRadius: 10,
        background: isDragging
          ? 'rgba(255, 152, 0, 0.16)'
          : isActivePasteTarget && editorCount > 1
            ? 'rgba(255, 152, 0, 0.1)'
            : 'rgba(255, 152, 0, 0.06)',
        border: isDragging
          ? '2px dashed var(--accent-bright)'
          : isActivePasteTarget && editorCount > 1
            ? '1.5px solid var(--accent-bright)'
            : '1px solid var(--border-accent)',
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        outline: 'none',
        transition: 'background 0.15s, border-color 0.15s',
      }}
    >
      {/* 圖片來源選擇與上傳列 */}
      {uploadError && (
        <div
          style={{
            padding: '7px 10px',
            borderRadius: 7,
            background: 'rgba(239, 68, 68, 0.14)',
            border: '1px solid rgba(239, 68, 68, 0.45)',
            color: '#fca5a5',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <span>❌ {uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError('')}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#fca5a5',
              cursor: 'pointer',
              padding: 2,
              display: 'inline-flex',
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-bright)', display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <ImageIcon size={13} />{' '}
          {mediaType === 'video'
            ? '錄影短片素材設定（支援拖拉上傳 MP4 / WebM / MOV）'
            : '原圖素材與標註設定（支援拖拉圖片或直接 Ctrl+V 貼上截圖）'}
          {mediaType !== 'video' && editorCount > 1 && (
            <span
              className="wb-pill"
              style={{
                fontSize: 10.5,
                padding: '1px 7px',
                background: isActivePasteTarget ? 'var(--accent-soft)' : 'rgba(255,255,255,0.04)',
                borderColor: isActivePasteTarget ? 'var(--accent-bright)' : 'var(--border-subtle)',
                color: isActivePasteTarget ? 'var(--accent-bright)' : 'var(--text-muted)',
              }}
            >
              {isActivePasteTarget ? '✓ 目前貼圖目標' : '點擊此區後按 Ctrl+V 貼圖'}
            </span>
          )}
        </span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {(mediaType === 'video' ? videoList : mediaList).length > 0 && (
            <select
              className="wb-select"
              style={{ width: 'auto', padding: '4px 8px', fontSize: 11.5 }}
              value={(mediaType === 'video' ? videoList : mediaList).includes(imagePath) ? imagePath : ''}
              onChange={(e) => {
                if (e.target.value) onChangeImagePath(e.target.value);
              }}
            >
              <option value="">
                {mediaType === 'video' ? '選擇本集已上傳影片...' : '選擇本集已上傳圖片...'}
              </option>
              {(mediaType === 'video' ? videoList : mediaList).map((m) => (
                <option key={m} value={m}>
                  {m.split('/').pop()}
                </option>
              ))}
            </select>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={
              mediaType === 'video'
                ? 'video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov'
                : 'image/png,image/jpeg,image/webp,image/gif,image/bmp'
            }
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="wb-btn"
            style={{ padding: '4px 10px', fontSize: 11.5 }}
            onClick={() => fileInputRef.current?.click()}
            disabled={!episodeId || uploading}
          >
            {uploading ? <Loader2 size={12} className="spin" /> : <Upload size={12} />}
            {mediaType === 'video' ? '上傳／替換影片' : '上傳／替換圖片'}
          </button>
        </div>
      </div>

      {mediaType === 'video' && imagePath && imagePath !== '__demo__' && (
        <video
          src={resolveEditorImgSrc(imagePath)}
          controls
          muted
          style={{
            width: '100%',
            maxHeight: 220,
            borderRadius: 8,
            background: '#090d16',
            border: '1px solid var(--border-subtle)',
          }}
        />
      )}

      {/* 互動式滑鼠拖曳畫框標註畫布（僅 image-spotlight 顯示） */}
      {onChangeFocuses && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              <Crosshair size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {drawNewMode || !focuses?.length
                ? '在下方圖片按住滑鼠拖曳，即可新增焦點框'
                : '點擊框內拖曳移動位置、拉動 8 個控點縮放大小，或在空白處拖曳重畫'}
            </span>
            <button
              type="button"
              className="wb-pill"
              style={{
                borderColor: drawNewMode ? 'var(--accent-bright)' : undefined,
                color: drawNewMode ? 'var(--accent-bright)' : undefined,
              }}
              onClick={() => setDrawNewMode((v) => !v)}
            >
              <Plus size={11} /> {drawNewMode ? '取消新增模式' : '拖曳新增焦點框'}
            </button>
          </div>

          {focuses && focuses.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {focuses.map((f, i) => {
                const active = !drawNewMode && i === safeSelectedIdx;
                const disp = liveEdit && liveEdit.index === i ? liveEdit.rect : f;
                return (
                  <button
                    key={`${f.label}-${i}`}
                    type="button"
                    className="wb-pill"
                    style={{
                      background: active ? 'var(--accent-soft)' : undefined,
                      borderColor: active ? 'var(--accent-bright)' : undefined,
                      color: active ? 'var(--accent-bright)' : undefined,
                    }}
                    onClick={() => {
                      setDrawNewMode(false);
                      setSelectedIdx(i);
                    }}
                  >
                    #{i + 1} {f.label} ({Math.round(disp.x)}%, {Math.round(disp.y)}% · {Math.round(disp.width)}×{Math.round(disp.height)}%)
                  </button>
                );
              })}
            </div>
          )}

          <div
            ref={stageRef}
            onMouseDown={handleStageMouseDown}
            style={{
              position: 'relative',
              width: '100%',
              borderRadius: 8,
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
              cursor: drawNewMode ? 'crosshair' : 'default',
              userSelect: 'none',
              background: '#090d16',
            }}
          >
            <img
              src={resolveEditorImgSrc(imagePath)}
              alt="標註預覽"
              draggable={false}
              style={{ width: '100%', height: 'auto', display: 'block', pointerEvents: 'none' }}
            />

            {(focuses || []).map((f, i) => {
              const active = !drawNewMode && i === safeSelectedIdx;
              const disp = liveEdit && liveEdit.index === i ? liveEdit.rect : f;
              const nearTop = disp.y < 10;

              return (
                <div
                  key={`box-${i}`}
                  onMouseDown={(e) => startMoveBox(e, i, f)}
                  style={{
                    position: 'absolute',
                    left: `${disp.x}%`,
                    top: `${disp.y}%`,
                    width: `${disp.width}%`,
                    height: `${disp.height}%`,
                    border: active ? '2.5px solid #ff9800' : '2px dashed rgba(56, 189, 248, 0.85)',
                    background: active ? 'rgba(255, 152, 0, 0.16)' : 'rgba(56, 189, 248, 0.08)',
                    borderRadius: 4,
                    boxSizing: 'border-box',
                    cursor: 'move',
                    zIndex: active ? 5 : 2,
                  }}
                >
                  {/* 編號與名稱標籤（靠近圖片頂部時自動內縮避免被裁切） */}
                  <span
                    style={{
                      position: 'absolute',
                      top: nearTop ? 3 : -22,
                      left: nearTop ? 4 : 0,
                      padding: '1px 6px',
                      borderRadius: 4,
                      fontSize: 10.5,
                      fontWeight: 800,
                      background: active ? '#ff9800' : '#0284c7',
                      color: '#fff',
                      whiteSpace: 'nowrap',
                      pointerEvents: 'none',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.4)',
                    }}
                  >
                    #{i + 1} {f.label}
                  </span>

                  {/* 選取中的焦點框：右上角快捷刪除按鈕 + 8 向縮放控點 */}
                  {active && (
                    <>
                      <button
                        type="button"
                        onMouseDown={(e) => handleDeleteFocus(e, i)}
                        title="刪除此焦點框"
                        style={{
                          position: 'absolute',
                          top: nearTop ? 3 : -22,
                          right: nearTop ? 4 : 0,
                          width: 18,
                          height: 18,
                          borderRadius: 4,
                          border: 'none',
                          background: 'rgba(239, 68, 68, 0.92)',
                          color: '#fff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          padding: 0,
                          zIndex: 8,
                        }}
                      >
                        <X size={11} />
                      </button>

                      {HANDLE_SPECS.map((h) => (
                        <div
                          key={h.id}
                          onMouseDown={(e) => startResizeBox(e, i, h.id, f)}
                          style={{
                            position: 'absolute',
                            width: 10,
                            height: 10,
                            borderRadius: 2,
                            background: '#ffffff',
                            border: '2px solid #ff9800',
                            boxShadow: '0 1px 4px rgba(0,0,0,0.55)',
                            cursor: h.cursor,
                            zIndex: 7,
                            ...h.style,
                          }}
                        />
                      ))}
                    </>
                  )}
                </div>
              );
            })}

            {drawPreview && drawPreview.width > 1 && drawPreview.height > 1 && (
              <div
                style={{
                  position: 'absolute',
                  left: `${drawPreview.x}%`,
                  top: `${drawPreview.y}%`,
                  width: `${drawPreview.width}%`,
                  height: `${drawPreview.height}%`,
                  border: '2px solid #22c55e',
                  background: 'rgba(34, 197, 94, 0.2)',
                  borderRadius: 4,
                  pointerEvents: 'none',
                  zIndex: 10,
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* 互動式點擊定位畫布（image-cursor-walkthrough / image-callout-pins 顯示） */}
      {onChangePoints && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              <Crosshair size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              {addPointMode || !points?.length
                ? `在下方圖片點一下，即可新增${pointModeLabel}`
                : `點選下方圖片任何位置，即可更新「#${safeSelectedPointIdx + 1}」的座標`}
            </span>
            <button
              type="button"
              className="wb-pill"
              style={{
                borderColor: addPointMode ? 'var(--accent-bright)' : undefined,
                color: addPointMode ? 'var(--accent-bright)' : undefined,
              }}
              onClick={() => setAddPointMode((v) => !v)}
            >
              <Plus size={11} /> {addPointMode ? '取消新增模式' : `點擊新增${pointModeLabel}`}
            </button>
          </div>

          {points && points.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {points.map((pt, i) => {
                const active = !addPointMode && i === safeSelectedPointIdx;
                return (
                  <button
                    key={`${pt.label}-${i}`}
                    type="button"
                    className="wb-pill"
                    style={{
                      background: active ? 'var(--accent-soft)' : undefined,
                      borderColor: active ? 'var(--accent-bright)' : undefined,
                      color: active ? 'var(--accent-bright)' : undefined,
                    }}
                    onClick={() => {
                      setAddPointMode(false);
                      setSelectedPointIdx(i);
                    }}
                  >
                    #{i + 1} {pt.label} ({Math.round(pt.x)}%, {Math.round(pt.y)}%)
                  </button>
                );
              })}
            </div>
          )}

          <div
            ref={stageRef}
            onMouseDown={handleStageMouseDown}
            style={{
              position: 'relative',
              width: '100%',
              borderRadius: 8,
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
              cursor: 'crosshair',
              userSelect: 'none',
              background: '#090d16',
            }}
          >
            <img
              src={resolveEditorImgSrc(imagePath)}
              alt="點擊定位預覽"
              draggable={false}
              style={{ width: '100%', height: 'auto', display: 'block', pointerEvents: 'none' }}
            />
            {(points || []).map((pt, i) => {
              const active = !addPointMode && i === safeSelectedPointIdx;
              const dispX = livePointEdit && livePointEdit.index === i ? livePointEdit.x : pt.x;
              const dispY = livePointEdit && livePointEdit.index === i ? livePointEdit.y : pt.y;
              return (
                <div
                  key={`pt-${i}`}
                  onMouseDown={(e) => {
                    if (e.button !== 0 || !onChangePoints) return;
                    e.preventDefault();
                    e.stopPropagation();
                    setAddPointMode(false);
                    setSelectedPointIdx(i);
                    const p = toPct(e.clientX, e.clientY);
                    dragSessionRef.current = {
                      mode: 'move-point',
                      index: i,
                      startX: p.xPct,
                      startY: p.yPct,
                      origX: pt.x,
                      origY: pt.y,
                    };
                    const initPt = { index: i, x: pt.x, y: pt.y };
                    livePointEditRef.current = initPt;
                    setLivePointEdit(initPt);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${dispX}%`,
                    top: `${dispY}%`,
                    transform: 'translate(-50%, -50%)',
                    width: active ? 28 : 24,
                    height: active ? 28 : 24,
                    borderRadius: '50%',
                    background: active ? '#ff9800' : '#0284c7',
                    border: '2.5px solid #ffffff',
                    color: '#fff',
                    fontSize: 12,
                    fontWeight: 900,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 3px 10px rgba(0,0,0,0.55)',
                    cursor: 'grab',
                    zIndex: active ? 6 : 3,
                  }}
                >
                  {i + 1}
                  {active && (points?.length || 0) > 1 && onChangePoints && (
                    <button
                      type="button"
                      title="刪除此標註點"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const next = (points || []).filter((_, idx) => idx !== i);
                        onChangePoints(next);
                        setSelectedPointIdx((prev) => Math.max(0, Math.min(prev, next.length - 1)));
                      }}
                      style={{
                        position: 'absolute',
                        top: -8,
                        right: -8,
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        border: '1.5px solid #fff',
                        background: '#ef4444',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
