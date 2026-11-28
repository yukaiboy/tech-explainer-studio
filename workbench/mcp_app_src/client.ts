import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

interface SourceItem {
  id: string;
  kind: string;
  title: string;
  charCount: number;
  status: string;
  enabled: boolean;
}

interface EpisodeItem {
  episodeId: string;
  title: string;
  totalSeconds: number;
  beatCount: number;
  job?: { runState?: string };
  outputs?: { fullMp4?: string | null };
}

interface DashboardData {
  workbenchUrl: string;
  sources: SourceItem[];
  episodes: EpisodeItem[];
}

const app = new App({ name: 'TechExplainerWorkbench', version: '1.0.0' }, {});

let state: DashboardData = {
  workbenchUrl: 'http://127.0.0.1:4321',
  sources: [],
  episodes: [],
};

let sourceMode: 'rewrite' | 'verbatim' = 'rewrite';
let durationPreset: 'auto' | 'short' | 'standard' | 'deep' = 'auto';
let modelTier: 'flash' | 'pro' = 'flash';
let autoRenderMp4 = false;
let busyText = '';
let noticeText = '';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  text = ''
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, v);
  }
  if (text) node.textContent = text;
  return node;
}

async function callTool<T = any>(name: string, args: Record<string, any> = {}): Promise<T> {
  const res: any = await app.callServerTool({ name, arguments: args });
  if (res?.structuredContent) return res.structuredContent as T;
  const txt = res?.content?.[0]?.text;
  if (txt) {
    try {
      return JSON.parse(txt) as T;
    } catch {
      return txt as T;
    }
  }
  return {} as T;
}

async function refreshDashboard() {
  try {
    const data = await callTool<DashboardData>('app_get_dashboard', {});
    if (data && Array.isArray(data.sources)) {
      state = data;
      renderUI();
    }
  } catch {
    // ignore transient errors
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function uploadBrowserFiles(files: File[]) {
  if (!files.length) return;
  busyText = `正在解析 ${files.length} 個檔案...`;
  renderUI();
  try {
    for (const f of files) {
      if (f.size > 8 * 1024 * 1024) {
        noticeText = `⚠️ ${f.name} 超過 8MB，大檔請點擊右上按鈕於完整瀏覽器工作台拖入`;
        continue;
      }
      const b64 = await fileToBase64(f);
      const data = await callTool<DashboardData>('app_upload_base64', {
        filename: f.name,
        base64Data: b64,
      });
      if (data?.sources) state = data;
    }
    noticeText = '✅ 來源已加入素材庫';
  } catch (err: any) {
    noticeText = `❌ 上傳失敗：${err?.message || err}`;
  } finally {
    busyText = '';
    renderUI();
  }
}

function renderUI() {
  const root = document.getElementById('app-root');
  if (!root) return;

  // 保留當前正在輸入的文字避免重繪遺失
  const prevPrompt = (document.getElementById('prompt-box') as HTMLTextAreaElement | null)?.value ?? '';
  const prevUrl = (document.getElementById('url-box') as HTMLInputElement | null)?.value ?? '';

  root.innerHTML = '';

  // 頂部標題與一鍵彈出完整 16:9 工作台按鈕
  const header = el('div', { class: 'hdr' });
  const titleWrap = el('div', { class: 'hdr-title' });
  titleWrap.appendChild(el('span', { class: 'badge' }, '🎬 Tech Explainer'));
  titleWrap.appendChild(el('span', { class: 'sub' }, '極速需求＆來源投遞台'));
  header.appendChild(titleWrap);

  const openWebBtn = el('button', { class: 'btn btn-outline' }, '🖥️ 16:9 預覽工作台');
  openWebBtn.onclick = async () => {
    const info = await callTool<{ workbenchUrl: string }>('app_ensure_server', {});
    const targetUrl = info?.workbenchUrl || state.workbenchUrl || 'http://127.0.0.1:4321';
    try {
      await app.openLink({ url: targetUrl });
    } catch {
      noticeText = `請於瀏覽器開啟：${targetUrl}`;
      renderUI();
    }
  };
  header.appendChild(openWebBtn);
  root.appendChild(header);

  if (busyText) {
    root.appendChild(el('div', { class: 'banner banner-busy' }, `⏳ ${busyText}`));
  } else if (noticeText) {
    root.appendChild(el('div', { class: 'banner banner-info' }, noticeText));
  }

  // 快速加入來源區
  const srcCard = el('div', { class: 'card' });
  srcCard.appendChild(
    el('div', { class: 'sec-label' }, `📚 掛載來源 (${state.sources.length}) · 支援 Ctrl+V 貼截圖`)
  );

  const urlRow = el('div', { class: 'row' });
  const urlInput = el('input', {
    id: 'url-box',
    class: 'inp',
    placeholder: '貼上文章 URL 或 YouTube 連結...',
  }) as HTMLInputElement;
  urlInput.value = prevUrl;
  const addUrlBtn = el('button', { class: 'btn' }, '＋ 網址');
  addUrlBtn.onclick = async () => {
    const v = urlInput.value.trim();
    if (!v) return;
    busyText = '正在擷取網址／YouTube...';
    renderUI();
    try {
      const data = await callTool<DashboardData>('app_add_url', { url: v });
      if (data?.sources) state = data;
      urlInput.value = '';
      noticeText = '✅ 已解析並加入來源';
    } catch (err: any) {
      noticeText = `❌ 解析失敗：${err?.message || err}`;
    } finally {
      busyText = '';
      renderUI();
    }
  };
  urlRow.appendChild(urlInput);
  urlRow.appendChild(addUrlBtn);
  srcCard.appendChild(urlRow);

  // 檔案上傳與貼文字按鈕列
  const actionRow = el('div', { class: 'row', style: 'margin-top:6px;' });
  const fileLabel = el('label', { class: 'btn', style: 'flex:1;justify-content:center;' }, '📄 選取文件 / 圖片');
  const fileInp = el('input', {
    type: 'file',
    multiple: 'true',
    accept: '.md,.txt,.pdf,.docx,.png,.jpg,.jpeg,.webp',
    style: 'display:none;',
  }) as HTMLInputElement;
  fileInp.onchange = () => {
    if (fileInp.files) uploadBrowserFiles(Array.from(fileInp.files));
  };
  fileLabel.appendChild(fileInp);

  const addTextToggleBtn = el('button', { class: 'btn', style: 'flex:1;justify-content:center;' }, '📝 貼入逐字稿／筆記');
  addTextToggleBtn.onclick = async () => {
    const pBox = document.getElementById('prompt-box') as HTMLTextAreaElement | null;
    const txt = pBox?.value.trim() || '';
    if (!txt) {
      noticeText = '💡 可先把長文貼在下方輸入框，再點「📝 貼入逐字稿／筆記」轉為獨立來源卡！';
      renderUI();
      return;
    }
    busyText = '正在轉存為文字來源卡...';
    if (pBox) pBox.value = '';
    renderUI();
    const data = await callTool<DashboardData>('app_add_text', { content: txt });
    if (data?.sources) state = data;
    busyText = '';
    noticeText = '✅ 已將輸入框文字收進來源卡！';
    renderUI();
  };

  actionRow.appendChild(fileLabel);
  actionRow.appendChild(addTextToggleBtn);
  srcCard.appendChild(actionRow);

  // 已掛載來源列表
  if (state.sources.length > 0) {
    const listWrap = el('div', { class: 'src-list' });
    for (const s of state.sources) {
      const item = el('div', { class: 'src-item' });
      const dot = s.status === 'ready' ? '🟢' : '🟡';
      item.appendChild(
        el('span', { class: 'src-name', title: s.title }, `${dot} [${s.kind.toUpperCase()}] ${s.title}`)
      );
      const delBtn = el('button', { class: 'del-btn', title: '移除' }, '×');
      delBtn.onclick = async () => {
        const data = await callTool<DashboardData>('app_delete_source', { sourceId: s.id });
        if (data?.sources) state = data;
        renderUI();
      };
      item.appendChild(delBtn);
      listWrap.appendChild(item);
    }
    srcCard.appendChild(listWrap);
  }
  root.appendChild(srcCard);

  // 需求輸入與膠囊控制區
  const promptCard = el('div', { class: 'card card-accent' });
  const promptBox = el('textarea', {
    id: 'prompt-box',
    class: 'inp',
    rows: '4',
    placeholder: '輸入解說主題、切入痛點或結構要求（若已掛載逐字稿可留空）...',
  }) as HTMLTextAreaElement;
  promptBox.value = prevPrompt;
  promptCard.appendChild(promptBox);

  const pills = el('div', { class: 'pills' });
  const mkPill = (label: string, active: boolean, onClick: () => void) => {
    const b = el('button', { class: active ? 'pill active' : 'pill' }, label);
    b.onclick = () => {
      onClick();
      renderUI();
    };
    return b;
  };

  pills.appendChild(mkPill('✨ AI 改寫', sourceMode === 'rewrite', () => (sourceMode = 'rewrite')));
  pills.appendChild(mkPill('📜 忠於逐字稿', sourceMode === 'verbatim', () => (sourceMode = 'verbatim')));
  pills.appendChild(mkPill('⚡ 自動片長', durationPreset === 'auto', () => (durationPreset = 'auto')));
  pills.appendChild(mkPill('⏱️ 1~2m', durationPreset === 'short', () => (durationPreset = 'short')));
  pills.appendChild(mkPill('🎯 3~4m', durationPreset === 'standard', () => (durationPreset = 'standard')));
  pills.appendChild(mkPill('Flash', modelTier === 'flash', () => (modelTier = 'flash')));
  pills.appendChild(mkPill('Pro', modelTier === 'pro', () => (modelTier = 'pro')));
  pills.appendChild(mkPill('直出 MP4', autoRenderMp4, () => (autoRenderMp4 = !autoRenderMp4)));
  promptCard.appendChild(pills);

  const launchBtn = el(
    'button',
    { class: 'btn btn-primary', style: 'width:100%;margin-top:8px;justify-content:center;padding:10px;' },
    autoRenderMp4 ? '🚀 開始製片＋直出 MP4' : '🚀 生成分鏡劇本＋語音預覽'
  );
  launchBtn.onclick = async () => {
    const pVal = promptBox.value.trim();
    if (!pVal && state.sources.length === 0) {
      noticeText = '⚠️ 請輸入需求描述或先加入至少一項來源素材';
      renderUI();
      return;
    }
    busyText = '正在派發 Antigravity 製片對話...';
    promptBox.value = '';
    renderUI();
    try {
      const res = await callTool<DashboardData & { createdEpisodeId?: string }>('app_create_job', {
        prompt: pVal,
        sourceMode,
        durationPreset,
        model: modelTier,
        autoRenderMp4,
      });
      if (res?.episodes) state = res;
      noticeText = `🎉 已建立任務 ${res?.createdEpisodeId || ''}！完成後可點上方「16:9 預覽工作台」觀看`;
    } catch (err: any) {
      noticeText = `❌ 建立失敗：${err?.message || err}`;
    } finally {
      busyText = '';
      renderUI();
    }
  };
  promptCard.appendChild(launchBtn);
  root.appendChild(promptCard);

  // 近期單集與任務進度列表
  const epCard = el('div', { class: 'card' });
  const epHdr = el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:6px;' });
  epHdr.appendChild(el('span', { class: 'sec-label', style: 'margin:0;' }, '🎞️ 單集狀態追蹤'));
  const outBtn = el('button', { class: 'btn', style: 'padding:3px 8px;font-size:11px;' }, '📂 out/');
  outBtn.onclick = () => callTool('app_open_out', {});
  epHdr.appendChild(outBtn);
  epCard.appendChild(epHdr);

  for (const ep of state.episodes.slice(0, 6)) {
    const row = el('div', { class: 'ep-row' });
    const running = ep.job?.runState === 'RUN_STATE_RUNNING';
    const icon = running ? '⏳' : ep.outputs?.fullMp4 ? '✅' : '🎞️';
    row.appendChild(el('span', { class: 'ep-title', title: ep.title }, `${icon} ${ep.title}`));
    row.appendChild(
      el(
        'span',
        { class: 'ep-meta' },
        running ? '製片中' : ep.totalSeconds ? `${Math.round(ep.totalSeconds)}s` : ep.episodeId
      )
    );
    epCard.appendChild(row);
  }
  root.appendChild(epCard);
}

// 剪貼簿貼圖支援
window.addEventListener('paste', (e: ClipboardEvent) => {
  const items = e.clipboardData?.items;
  if (!items) return;
  const imgs: File[] = [];
  for (let i = 0; i < items.length; i++) {
    if (items[i].type.startsWith('image/')) {
      const f = items[i].getAsFile();
      if (f) {
        imgs.push(new File([f], `paste-${Date.now()}.png`, { type: f.type }));
      }
    }
  }
  if (imgs.length) {
    e.preventDefault();
    uploadBrowserFiles(imgs);
  }
});

app.ontoolresult = (result: any) => {
  if (result?.structuredContent?.episodes) {
    state = result.structuredContent as DashboardData;
    renderUI();
  }
};

app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function boot() {
  renderUI();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  await refreshDashboard();
  setInterval(refreshDashboard, 4000);
}

boot();
