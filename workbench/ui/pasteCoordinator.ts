/**
 * 全域剪貼簿貼圖協調器
 * 1. 管理 Modal 彈窗鎖定狀態：開啟批次排鏡、插入新幕或來源檢視等彈窗時，暫停背景元件的 Ctrl+V 監聽
 * 2. 追蹤單集編輯器中最後互動的圖片編輯區：避免多個分鏡或步驟同時搶接 window paste 事件
 * 3. 提供一致的剪貼簿圖片萃取與不重複檔名產生工具
 */

const activeModalLocks = new Set<string>();
const mountedEditors = new Set<string>();
const targetListeners = new Set<() => void>();
let activeEditorId: string | null = null;

function notifyTargetListeners(): void {
  for (const listener of targetListeners) {
    listener();
  }
}

export function acquireModalPasteLock(lockId: string): () => void {
  activeModalLocks.add(lockId);
  return () => {
    activeModalLocks.delete(lockId);
  };
}

export function hasActiveModalPasteLock(): boolean {
  return activeModalLocks.size > 0;
}

export function registerAnnotationEditor(editorId: string): () => void {
  mountedEditors.add(editorId);
  if (!activeEditorId || !mountedEditors.has(activeEditorId)) {
    activeEditorId = editorId;
  }
  notifyTargetListeners();
  return () => {
    mountedEditors.delete(editorId);
    if (activeEditorId === editorId) {
      const next = mountedEditors.values().next();
      activeEditorId = next.done ? null : next.value;
    }
    notifyTargetListeners();
  };
}

export function setActiveAnnotationEditor(editorId: string): void {
  if (!mountedEditors.has(editorId)) return;
  if (activeEditorId !== editorId) {
    activeEditorId = editorId;
    notifyTargetListeners();
  }
}

export function getActiveAnnotationEditor(): string | null {
  if (activeEditorId && mountedEditors.has(activeEditorId)) {
    return activeEditorId;
  }
  return null;
}

export function getAnnotationEditorCount(): number {
  return mountedEditors.size;
}

export function subscribePasteTargetChange(listener: () => void): () => void {
  targetListeners.add(listener);
  return () => {
    targetListeners.delete(listener);
  };
}

export function isEditableDomTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

export function extractClipboardImages(
  cd: DataTransfer | null | undefined,
  namePrefix = 'paste'
): File[] {
  if (!cd) return [];
  const files: File[] = [];
  const stamp = Date.now();

  if (cd.items && cd.items.length > 0) {
    for (let i = 0; i < cd.items.length; i += 1) {
      const item = cd.items[i];
      if (item.type && item.type.startsWith('image/')) {
        const blob = item.getAsFile();
        if (blob) {
          const ext = item.type.split('/')[1]?.replace('jpeg', 'jpg').split('+')[0] || 'png';
          files.push(
            new File([blob], `${namePrefix}-${stamp}-${files.length + 1}.${ext}`, {
              type: item.type,
            })
          );
        }
      }
    }
  }

  if (files.length === 0 && cd.files && cd.files.length > 0) {
    for (let i = 0; i < cd.files.length; i += 1) {
      const f = cd.files[i];
      if (f.type && f.type.startsWith('image/')) {
        const ext = f.type.split('/')[1]?.replace('jpeg', 'jpg').split('+')[0] || 'png';
        const safeName =
          f.name && f.name !== 'image.png' && f.name !== 'blob'
            ? f.name
            : `${namePrefix}-${stamp}-${files.length + 1}.${ext}`;
        files.push(new File([f], safeName, { type: f.type }));
      }
    }
  }

  return files;
}
