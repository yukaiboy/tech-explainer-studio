import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Code2, FormInput, Plus, Trash2 } from 'lucide-react';
import { ImageStepTransition, VisualBlockSpec } from '../../src/types/episode';
import { BeatSubtitleSpan } from '../../src/components/BeatPacingContext';
import {
  computeCursorWalkthroughSchedule,
  computeImageSequenceSchedule,
} from '../../src/components/blocks/ImageExplainBlocks';
import { ICON_OPTIONS, VISUAL_CATALOG } from './visualCatalog';
import { ImageAnnotationEditor } from './ImageAnnotationEditor';

const IMAGE_STEP_TRANSITION_OPTIONS: Array<{ value: ImageStepTransition; label: string }> = [
  { value: 'fade-zoom', label: '✨ 淡入縮放 (fade-zoom)' },
  { value: 'crossfade', label: '🌫️ 交叉淡化 (crossfade)' },
  { value: 'slide-left', label: '⬅️ 向左滑入 (slide-left)' },
  { value: 'slide-up', label: '⬆️ 向上滑入 (slide-up)' },
  { value: 'zoom-in', label: '🔍 縮放切換 (zoom-in)' },
  { value: 'none', label: '⚡ 無過場直切 (none)' },
];

const FIELD_LABELS: Record<string, string> = {
  headline: '主標題',
  subheadline: '副標題',
  heading: '區塊標題',
  title: '標題',
  subtitle: '副標題／說明',
  tag: '小標籤',
  text: '文字內容',
  desc: '說明文字',
  label: '名稱標籤',
  sublabel: '次要說明',
  value: '數值／指標',
  unit: '單位（如 ms、%）',
  trend: '趨勢標籤',
  icon: '圖示',
  guardIcon: '護欄圖示',
  highlight: '高亮強調',
  allowed: '允許權限',
  isFolder: '資料夾圖示',
  statusType: '狀態色調',
  windowTitle: '視窗標題',
  roleTitle: '角色／機制名稱',
  guardLabel: '安全護欄說明',
  terminalLines: '終端機指令輸出列',
  pills: '權限膠囊清單',
  badges: '漂浮徽章清單',
  left: '左側對比卡',
  right: '右側對比卡',
  externalLabel: '外部來源標籤',
  sandboxLabel: '沙盒邊界名稱',
  blockedText: '攔截提示文字',
  centerLabel: '中心文字',
  centerValue: '中心主數據',
  workerLabels: '外圍六邊形節點',
  leftHeader: '左欄表頭',
  rightHeader: '右欄表頭',
  rows: '對照表列項目',
  dimension: '比較維度',
  leftText: '左欄內容（受限）',
  rightText: '右欄內容（優勢）',
  leftLabel: '切換前標籤',
  rightLabel: '切換後標籤',
  leftDesc: '切換前說明',
  rightDesc: '切換後說明',
  switchRatio: '切換時間點比例 (0.2~0.8)',
  sources: '左側輸入節點',
  hub: '中央核心節點',
  targets: '右側輸出節點',
  headerBadge: '右上角徽章',
  rules: '規則清單',
  steps: '步驟卡片清單',
  stepNum: '步驟編號',
  bars: '長條圖資料列',
  stats: 'KPI 指標卡片',
  segments: '圓環分塊項目',
  milestones: '時間軸里程碑',
  phase: '階段標籤',
  beforeTitle: '改造前標題',
  beforePoints: '改造前痛點列',
  afterTitle: '升級後標題',
  afterPoints: '升級後優勢列',
  impactBadge: '中間演進徽章',
  language: '程式語言標示',
  lines: '程式碼行清單',
  kind: '行類型',
  code: '程式碼內容',
  actors: '時序圖參與角色',
  messages: '時序訊息箭頭',
  fromIndex: '起點角色索引 (0起)',
  toIndex: '終點角色索引 (0起)',
  style: '線條樣式',
  entries: '目錄樹節點',
  path: '檔案／目錄名稱',
  depth: '縮排層級 (0~4)',
  frontBadge: '正面徽章',
  frontTitle: '正面標題',
  frontDesc: '正面說明',
  backBadge: '背面徽章',
  backTitle: '背面標題',
  backDesc: '背面說明',
  centerHighlight: '中央強調詞',
  topItems: '上排跑馬燈項目',
  bottomItems: '下排跑馬燈項目',
  fromNum: '起始數值',
  toNum: '目標數值',
  checked: '已勾選',
  mainWord: '中央主標詞',
  bubbles: '氣泡標籤清單',
  fromText: '翻牌前文字',
  toText: '翻牌後文字',
  note: '右側備註',
  calloutTitle: '右側解說卡標題',
  calloutDesc: '右側解說卡內文',
  quote: '核心金句全文',
  author: '金句出處／作者',
  roleOrSource: '補充頭銜／來源',
  badge: '頂部膠囊標籤',
  items: '卡片項目清單',
  question: '提問 (Q)',
  answer: '解答 (A)',
  centerTitle: '中心主題',
  centerSub: '中心副標',
  branches: '放射分支節點',
  layers: '金字塔分層（由頂至底）',
  levelLabel: '層級代號',
  stages: '漏斗階段（由寬至窄）',
  metric: '轉換指標',
  sender: '發言角色',
  url: '網址列 URL',
  pageTitle: '網頁主標題',
  statusBadge: '右上狀態燈號',
  cards: '看板指標卡',
  appTitle: '手機 App 標題',
  screenSubtitle: '手機副標題',
  screenItems: '手機畫面項目',
  status: '狀態文字',
  sidePoints: '右側重點說明卡',
  chapterNum: '章節大編號',
  kicker: '頂部英文小標',
  tags: '底部標籤清單',
  previews: '右側搶先看卡片',
  points: '折線數據點／條列',
  seriesName: '主要數據線名稱',
  baselineName: '對照基準線名稱',
  axes: '雷達圖各維度評分',
  score: '新方案得分 (0~100)',
  baseline: '基準得分 (0~100)',
  maxValue: '最大滿分值',
  statusLabel: '儀表狀態燈號文字',
  subMetrics: '右側子指標清單',
  delta: '增減變化值',
  isTotal: '設為總計基準柱',
  colHeaders: '熱力圖欄位標題',
  rowLabel: '列名稱',
  cells: '各格數值（以逗號分隔）',
  xAxisLeft: 'X 軸左端標籤',
  xAxisRight: 'X 軸右端標籤',
  yAxisBottom: 'Y 軸底端標籤',
  yAxisTop: 'Y 軸頂端標籤',
  quadrantLabels: '四象限背景標題',
  x: 'X 座標 (0~100)',
  y: 'Y 座標 (0~100)',
  prosTitle: '左欄優勢標題',
  pros: '優勢清單',
  consTitle: '右欄限制標題',
  cons: '限制清單',
  verdict: '底部決策結論',
  tiers: '三欄方案卡片',
  featured: '主推高亮浮起',
  lanes: '跨角色泳道列',
  actor: '角色／系統名稱',
  nodes: '飛輪環繞節點',
  columns: '看板欄位 (待辦/進行/完成)',
  states: '狀態機節點',
  transitions: '狀態轉換條件',
  guard: '觸發護欄條件',
  method: 'HTTP 方法 (GET/POST)',
  endpoint: 'API 路徑',
  statusText: '回應狀態碼',
  latency: '耗時標示',
  requestLines: 'Request 內容行',
  responseLines: 'Response 內容行',
  relationLabel: '資料表關聯說明',
  tables: '資料表結構清單',
  tableName: '資料表名稱',
  fields: '欄位清單',
  dataType: '資料型別',
  keyKind: '鍵值類型',
  layerName: '架構分層名稱',
  modules: '層內模組清單',
  summaryBadge: '右上監控狀態標章',
  logs: '即時日誌列',
  time: '時間標記',
  level: '日誌等級',
  message: '日誌訊息',
  effectTitle: '右側問題結果（魚頭）',
  categories: '魚骨成因分類',
  causes: '具體成因清單',
  leftCircle: '左圓交集區塊',
  rightCircle: '右圓交集區塊',
  overlapTitle: '中央交集核心標題',
  // === 新增 29 種積木欄位標籤 ===
  triggerKey: '觸發快捷鍵／符號',
  commands: '指令選單項目',
  cmd: '指令名稱',
  commandLine: '執行的終端機指令',
  errorLines: '錯誤輸出與堆疊行',
  solutionBadge: '破題解決方案徽章',
  metricValue: '巨型焦點數值',
  metricLabel: '數據說明標籤',
  accentBadge: '頂部亮色徽章',
  words: '快閃痛點詞彙 (3~4個)',
  punchline: '最終核心主張句',
  teasers: '預告縮圖卡片清單',
  leftPole: '光譜左端標籤',
  rightPole: '光譜右端標籤',
  markers: '光譜定位標記點',
  position: '光譜位置 (0~100)',
  vertices: '三角三頂點項目',
  focusEdge: '取捨焦點邊線',
  focusNote: '取捨決策說明',
  highlightColIndex: '高亮欄位索引 (0起)',
  feature: '能力維度名稱',
  values: '各欄支援狀態／留存值',
  leftName: '左側參賽方案名稱',
  rightName: '右側參賽方案名稱',
  rounds: 'PK 對決回合清單',
  criterion: '評比項目',
  leftScore: '左方得分 (0~10)',
  rightScore: '右方得分 (0~10)',
  verdictBadge: '最終勝出徽章',
  triggerLabel: '管線觸發事件',
  gateLabel: '品質門檻條件',
  duration: '耗時標示',
  mainBranchLabel: '主分支名稱',
  branchName: '分支名稱',
  commitLabel: '提交說明',
  lane: '泳道類型 (main/feature/hotfix)',
  merged: '已合併回主幹',
  policyBadge: '重試策略徽章',
  attempts: '重試歷程清單',
  attempt: '重試次數標籤',
  delayLabel: '退避等待時間',
  result: '執行結果 (fail/success)',
  detail: '狀態細節',
  publishers: '事件發布者清單',
  busTopic: '事件匯流排主題',
  subscribers: '事件訂閱者清單',
  eventPayload: '流動封包名稱',
  totalDurationLabel: '總耗時標籤',
  spans: '火焰圖呼叫區段',
  startPct: '起始百分比 (0~100)',
  widthPct: '寬度百分比 (5~100)',
  durationMs: '區段耗時',
  isBottleneck: '標記效能瓶頸',
  periods: '觀察期欄位 (W1/W2...)',
  cohortLabel: '同期群名稱',
  series: '迷你折線數值陣列',
  positive: '正向趨勢色',
  slaTargetMs: 'SLA 延遲目標 (ms)',
  buckets: '百分位延遲項目',
  percentile: '百分位標籤 (P50/P95/P99)',
  valueMs: '延遲毫秒數',
  endpointBadge: '格式／端點標章',
  keyPath: 'JSON 鍵名',
  valuePreview: 'JSON 數值預覽',
  annotation: '右側白話註解',
  hops: '網路握手跳點清單',
  stepName: '握手階段名稱',
  fromNode: '發起端節點',
  toNode: '接收端節點',
  latencyLabel: '單跳延遲',
  totalLatencyBadge: '總握手耗時徽章',
  tierName: '記憶體／快取層級',
  capacityLabel: '容量規格',
  speedLabel: '存取速度',
  usagePct: '使用率百分比 (10~100)',
  networkLabel: '容器網路標籤',
  services: '容器微服務清單',
  image: '容器映像檔',
  port: '對外連接埠',
  dependsOn: '依賴服務名稱',
  pairs: '迷思與真相對照列',
  myth: '常見迷思',
  reality: '現實真相',
  statement: '核心一句話結論',
  supportingLine: '輔助說明句',
  terms: '核心術語詞典卡',
  term: '術語名稱',
  definition: '精準定義',
  analogy: '白話比喻',
  links: '模組依賴連線',
  critical: '標記關鍵／循環依賴',
  rings: '洋蔥同心圓分層 (由內到外)',
  fileName: '編輯器檔案名稱',
  contextBefore: '前文程式碼',
  removedLine: '舊程式碼（刪除）',
  suggestedLine: 'AI 建議程式碼',
  aiPromptNote: 'AI 行內說明氣泡',
  acceptLabel: '接受按鈕文字',
  toasts: '系統狀態 Toast 清單',
  timestamp: '時間戳記',
  viewBox: 'SVG 安全視窗 (預設 0 0 1600 760)',
  svgLayers: '分層 SVG 圖元字串清單',
  motion: '進場動畫模式',
  imagePath: '圖片檔案路徑 (media/...)',
  imageCaption: '圖片下方圖說',
  caption: '圖片說明',
  zoomScale: '聚光燈放大倍率 (1.0~2.4)',
  focuses: '聚光燈焦點區域清單',
  layout: '圖片位置',
  overlapDesc: '中央交集補充說明',
  rootTitle: '頂層根節點標題',
  rootSub: '頂層英文副標',
  childrenNodes: '下層子系統卡片',
  sub: '副標說明',
  sourceTitle: '左側總來源名稱',
  sourceTotal: '總量標示',
  flows: '右側分流目標列',
  targetTitle: '分流目標名稱',
  amountLabel: '佔比／數量文字',
  weight: '寬帶權重數值',
  pitfallTitle: '踩坑誤區標題',
  pitfallDesc: '踩坑風險說明',
  fixTitle: '正確解法標題',
  fixDesc: '最佳實踐說明',
  tipBadge: '解法右上標章',
  takeaways: '精華重點清單',
  channelLabel: '推播頻道名稱',
  notifications: '推播通知卡片',
  body: '通知內文',
  urgent: '緊急紅框告警',
  effect: '文字動畫特效模式',
  subline: '下方補充副標',
  highlightWords: '高亮關鍵字詞清單',
  align: '文字對齊方式',
  word: '核心單字 / 短詞',
  watermark: '背景巨型浮水印',
  authorOrSource: '出處 / 來源說明',
  showCursor: '顯示打字游標',
  severity: '警示色調風格',
  centerWord: '中央焦點關鍵詞',
  chips: '漂浮氣泡標籤清單',
  frameStyle: '截圖視窗外框樣式',
  zoomOnAction: '點擊時自動微縮放跟隨',
  action: '滑鼠動作類型',
  pins: '編號標註點清單',
  stepTitle: '步驟名稱',
  defaultTransition: '整幕預設切換效果',
  durationSec: '停留秒數（秒）',
  transition: '畫面切換效果',
  videoPath: '影片檔案路徑 (media/...)',
  muted: '靜音播放（避免與旁白重疊）',
  loop: '循環播放短片',
  startFromSec: '影片起始秒數',
  playbackRate: '播放倍速 (0.5~2.5)',
  shortcutKey: '快捷鍵提示 (如 Ctrl + V)',
};

const ENUM_OPTIONS: Record<string, Array<{ value: string; label: string }>> = {
  statusType: [
    { value: 'negative', label: '🔴 負面痛點 (negative)' },
    { value: 'positive', label: '🟢 正面優勢 (positive)' },
    { value: 'neutral', label: '⚪ 中性說明 (neutral)' },
  ],
  kind: [
    { value: 'context', label: '一般程式碼／初始 (context)' },
    { value: 'remove', label: '➖ 刪除舊行 (remove)' },
    { value: 'add', label: '➕ 新增程式碼 (add)' },
    { value: 'initial', label: '⚪ 初始狀態 (initial)' },
    { value: 'active', label: '🟠 執行中 (active)' },
    { value: 'warning', label: '🔴 退避／警告 (warning)' },
    { value: 'done', label: '🟢 完成狀態 (done)' },
  ],
  sender: [
    { value: 'user', label: '👤 使用者 (user)' },
    { value: 'ai', label: '🤖 AI 系統 (ai)' },
  ],
  style: [
    { value: 'solid', label: '實線請求 (solid)' },
    { value: 'dashed', label: '虛線回應 (dashed)' },
  ],
  level: [
    { value: 'INFO', label: '🔵 INFO 一般資訊' },
    { value: 'WARN', label: '🟡 WARN 預警提示' },
    { value: 'ERROR', label: '🔴 ERROR 嚴重錯誤' },
    { value: 'OK', label: '🟢 OK 恢復正常' },
  ],
  keyKind: [
    { value: 'PK', label: '🔑 PK 主鍵' },
    { value: 'FK', label: '🔗 FK 外鍵' },
    { value: 'NONE', label: '一般欄位' },
  ],
  layout: [
    { value: 'left', label: '◀️ 左圖右文 (left)' },
    { value: 'right', label: '▶️ 左文右圖 (right)' },
  ],
  effect: [
    { value: 'bounce', label: '🏀 彈性跳入 (bounce)' },
    { value: 'reveal', label: '🎬 遮罩滑現 (reveal)' },
    { value: 'glitch', label: '⚡ RGB 故障風 (glitch)' },
    { value: 'typewriter', label: '⌨️ 打字機敲出 (typewriter)' },
    { value: 'pulse', label: '💓 呼吸脈動 (pulse)' },
    { value: 'wave', label: '🌊 波浪浮動 (wave)' },
  ],
  align: [
    { value: 'center', label: '置中對齊 (center)' },
    { value: 'left', label: '靠左對齊 (left)' },
  ],
  severity: [
    { value: 'danger', label: '🔴 警示紅故障 (danger)' },
    { value: 'accent', label: '🔵 主題強調色 (accent)' },
  ],
  frameStyle: [
    { value: 'macos', label: '🖥️ macOS 視窗外框 (macos)' },
    { value: 'tilt-3d', label: '📐 3D 微傾斜投影 (tilt-3d)' },
    { value: 'plain', label: '🖼️ 純淨無外框 (plain)' },
  ],
  action: [
    { value: 'click', label: '🖱️ 點擊觸發波紋 (click)' },
    { value: 'hover', label: '✨ 懸停聚焦提示 (hover)' },
  ],
  motion: [
    { value: 'stagger-up', label: '⬆️ 依序上浮 (stagger-up)' },
    { value: 'draw-in', label: '✍️ 線條描繪 (draw-in)' },
    { value: 'pulse', label: '💓 呼吸脈動 (pulse)' },
    { value: 'none', label: '靜態呈現 (none)' },
  ],
  lane: [
    { value: 'main', label: '主幹分支 (main)' },
    { value: 'feature', label: '功能分支 (feature)' },
    { value: 'hotfix', label: '緊急修復 (hotfix)' },
  ],
  result: [
    { value: 'success', label: '🟢 成功 (success)' },
    { value: 'fail', label: '🔴 失敗重試 (fail)' },
  ],
  focusEdge: [
    { value: 'top-left', label: '↖️ 左上邊 (top-left)' },
    { value: 'top-right', label: '↗️ 右上邊 (top-right)' },
    { value: 'bottom', label: '⬇️ 底邊 (bottom)' },
  ],
};

const CONTEXT_ENUM_OPTIONS: Record<string, Record<string, Array<{ value: string; label: string }>>> = {
  'code-diff': {
    kind: [
      { value: 'context', label: '一般程式碼 (context)' },
      { value: 'remove', label: '➖ 刪除舊行 (remove)' },
      { value: 'add', label: '➕ 新增程式碼 (add)' },
    ],
  },
  'state-machine': {
    kind: [
      { value: 'initial', label: '⚪ 初始狀態 (initial)' },
      { value: 'active', label: '🟠 執行中 (active)' },
      { value: 'warning', label: '🔴 退避／警告 (warning)' },
      { value: 'done', label: '🟢 完成狀態 (done)' },
    ],
  },
  'cicd-pipeline': {
    status: [
      { value: 'pass', label: '🟢 通過 (pass)' },
      { value: 'running', label: '🟠 執行中 (running)' },
      { value: 'fail', label: '🔴 失敗 (fail)' },
    ],
  },
  'latency-percentile': {
    status: [
      { value: 'good', label: '🟢 正常 (good)' },
      { value: 'warn', label: '🟡 偏高 (warn)' },
      { value: 'critical', label: '🔴 長尾超標 (critical)' },
    ],
  },
};

const NUMERIC_ARRAY_KEYS = new Set(['cells', 'values', 'series']);

function moveArrayItem<T>(arr: T[], idx: number, delta: -1 | 1): T[] {
  const target = idx + delta;
  if (target < 0 || target >= arr.length) return arr;
  const next = [...arr];
  const [item] = next.splice(idx, 1);
  next.splice(target, 0, item);
  return next;
}

function createDefaultArrayItem(sample: Record<string, any> | undefined): Record<string, any> {
  if (!sample) return { title: '新項目', desc: '' };
  const next: Record<string, any> = {};
  for (const [k, v] of Object.entries(sample)) {
    if (typeof v === 'boolean') next[k] = false;
    else if (typeof v === 'number') next[k] = v;
    else if (k === 'icon' || k === 'guardIcon') next[k] = 'star';
    else if (k in ENUM_OPTIONS) next[k] = ENUM_OPTIONS[k][0].value;
    else next[k] = '';
  }
  return next;
}

interface VisualBlockEditorProps {
  visual: VisualBlockSpec;
  episodeId?: string;
  beatDurationSec?: number;
  beatAudioDurationSec?: number;
  beatSubtitles?: BeatSubtitleSpan[];
  onChange: (nextVisual: VisualBlockSpec | ((prevVisual: VisualBlockSpec) => VisualBlockSpec)) => void;
}

export const VisualBlockEditor: React.FC<VisualBlockEditorProps> = ({
  visual,
  episodeId,
  beatDurationSec,
  beatAudioDurationSec,
  beatSubtitles,
  onChange,
}) => {
  const [mode, setMode] = useState<'form' | 'json'>('form');
  const [jsonText, setJsonText] = useState(() => JSON.stringify(visual, null, 2));
  const [jsonError, setJsonError] = useState('');

  useEffect(() => {
    setJsonText(JSON.stringify(visual, null, 2));
    setJsonError('');
  }, [visual]);

  const anyVis = visual as Record<string, any>;
  const currentMeta = VISUAL_CATALOG.find((item) => item.type === visual.type);

  const setField = (key: string, val: any) => {
    onChange((prevVis) => ({ ...(prevVis as Record<string, any>), [key]: val }) as VisualBlockSpec);
  };

  const renderScalarInput = (
    key: string,
    val: any,
    onValChange: (nextVal: any) => void
  ) => {
    if (key === 'icon' || key === 'guardIcon') {
      return (
        <select
          className="wb-select"
          style={{ padding: '5px 8px', fontSize: 12 }}
          value={val || 'star'}
          onChange={(e) => onValChange(e.target.value)}
        >
          {ICON_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    const enumOpts = CONTEXT_ENUM_OPTIONS[visual.type]?.[key] ?? ENUM_OPTIONS[key];
    if (enumOpts) {
      return (
        <select
          className="wb-select"
          style={{ padding: '5px 8px', fontSize: 12 }}
          value={val || enumOpts[0].value}
          onChange={(e) => onValChange(e.target.value)}
        >
          {enumOpts.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    if (typeof val === 'boolean') {
      return (
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={val}
            onChange={(e) => onValChange(e.target.checked)}
            style={{ accentColor: '#ff9800' }}
          />
          {FIELD_LABELS[key] || key}
        </label>
      );
    }

    if (typeof val === 'number') {
      return (
        <input
          type="number"
          step={key === 'switchRatio' ? '0.05' : '1'}
          className="wb-input"
          style={{ padding: '5px 8px', fontSize: 12.5 }}
          value={val}
          onChange={(e) => onValChange(parseFloat(e.target.value) || 0)}
        />
      );
    }

    if (key === 'quote' || key === 'calloutDesc') {
      return (
        <textarea
          className="wb-textarea"
          rows={2}
          style={{ padding: '6px 9px', fontSize: 12.5 }}
          value={val ?? ''}
          onChange={(e) => onValChange(e.target.value)}
        />
      );
    }

    return (
      <input
        className="wb-input"
        style={{ padding: '5px 8px', fontSize: 12.5 }}
        value={val ?? ''}
        onChange={(e) => onValChange(e.target.value)}
      />
    );
  };

  type ObjectUpdater =
    | Record<string, any>
    | ((prevObj: Record<string, any>) => Record<string, any>);

  const renderObjectFields = (
    obj: Record<string, any>,
    onObjChange: (nextObj: ObjectUpdater) => void
  ) => {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
        {Object.entries(obj).map(([k, v]) => {
          if (k === 'type') return null;
          const setProp = (nv: any) =>
            onObjChange((prevObj) => ({ ...prevObj, [k]: nv }));
          if (typeof v === 'boolean') {
            return (
              <div key={k} style={{ display: 'flex', alignItems: 'center', paddingTop: 14 }}>
                {renderScalarInput(k, v, setProp)}
              </div>
            );
          }
          // 巢狀數值陣列（例如 heatmap-grid 的 cells、cohort-retention 的 values）
          if (
            Array.isArray(v) &&
            ((v.length > 0 && typeof v[0] === 'number') || (v.length === 0 && NUMERIC_ARRAY_KEYS.has(k)))
          ) {
            return (
              <div key={k} style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>
                  {FIELD_LABELS[k] || k}
                </label>
                <input
                  className="wb-input"
                  style={{ padding: '5px 8px', fontSize: 12.5, fontFamily: 'var(--font-mono)' }}
                  value={(v as number[]).join(', ')}
                  onChange={(e) => {
                    const nums = e.target.value
                      .split(/[,，\s]+/)
                      .filter(Boolean)
                      .map((s) => parseFloat(s) || 0);
                    setProp(nums);
                  }}
                />
              </div>
            );
          }
          // 巢狀字串陣列（例如 swimlane steps、tier points、fishbone causes）
          if (Array.isArray(v) && (v.length === 0 || typeof v[0] === 'string')) {
            return (
              <div key={k} style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>
                  {FIELD_LABELS[k] || k}（以頓號「、」或逗號分隔）
                </label>
                <input
                  className="wb-input"
                  style={{ padding: '5px 8px', fontSize: 12.5 }}
                  value={(v as string[]).join('、')}
                  onChange={(e) => {
                    const arr = e.target.value
                      .split(/[、,，]+/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    setProp(arr);
                  }}
                />
              </div>
            );
          }
          // 巢狀物件陣列（例如 kanban columns.cards、db-schema tables.fields）
          if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'object') {
            const subArr = v as Array<Record<string, any>>;
            return (
              <div key={k} style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {FIELD_LABELS[k] || k} ({subArr.length})
                  </label>
                  <button
                    type="button"
                    className="wb-btn"
                    style={{ padding: '1px 7px', fontSize: 10.5 }}
                    onClick={() =>
                      onObjChange((prevObj) => {
                        const cur = Array.isArray(prevObj[k]) ? prevObj[k] : subArr;
                        return {
                          ...prevObj,
                          [k]: [...cur, createDefaultArrayItem(cur[cur.length - 1])],
                        };
                      })
                    }
                  >
                    <Plus size={10} /> 新增子項
                  </button>
                </div>
                {subArr.map((subItem, sIdx) => (
                  <div
                    key={sIdx}
                    style={{
                      padding: '6px 8px',
                      borderRadius: 6,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 10.5, color: 'var(--text-muted)', fontWeight: 700 }}>
                        子項 #{sIdx + 1}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {subArr.length > 1 && (
                          <>
                            <button
                              type="button"
                              className="wb-btn"
                              title="上移一格"
                              style={{ padding: '1px 5px', fontSize: 10.5 }}
                              disabled={sIdx === 0}
                              onClick={() =>
                                onObjChange((prevObj) => ({
                                  ...prevObj,
                                  [k]: moveArrayItem(Array.isArray(prevObj[k]) ? prevObj[k] : subArr, sIdx, -1),
                                }))
                              }
                            >
                              <ArrowUp size={10} />
                            </button>
                            <button
                              type="button"
                              className="wb-btn"
                              title="下移一格"
                              style={{ padding: '1px 5px', fontSize: 10.5 }}
                              disabled={sIdx === subArr.length - 1}
                              onClick={() =>
                                onObjChange((prevObj) => ({
                                  ...prevObj,
                                  [k]: moveArrayItem(Array.isArray(prevObj[k]) ? prevObj[k] : subArr, sIdx, 1),
                                }))
                              }
                            >
                              <ArrowDown size={10} />
                            </button>
                            <button
                              type="button"
                              className="wb-btn"
                              title="移除此子項"
                              style={{ padding: '1px 5px', fontSize: 10.5, color: 'var(--danger)' }}
                              onClick={() =>
                                onObjChange((prevObj) => ({
                                  ...prevObj,
                                  [k]: (Array.isArray(prevObj[k]) ? prevObj[k] : subArr).filter(
                                    (_: any, i: number) => i !== sIdx
                                  ),
                                }))
                              }
                            >
                              <Trash2 size={10} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {renderObjectFields(subItem, (leafOrUpdater) => {
                      onObjChange((prevObj) => {
                        const prevList = Array.isArray(prevObj[k]) ? prevObj[k] : subArr;
                        if (sIdx < 0 || sIdx >= prevList.length) return prevObj;
                        const copy = [...prevList];
                        copy[sIdx] =
                          typeof leafOrUpdater === 'function'
                            ? leafOrUpdater(copy[sIdx] || {})
                            : leafOrUpdater;
                        return { ...prevObj, [k]: copy };
                      });
                    })}
                  </div>
                ))}
              </div>
            );
          }
          if (k === 'imagePath') {
            return (
              <div key={k} style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)' }}>
                  {FIELD_LABELS[k] || k}
                </label>
                {renderScalarInput(k, v, setProp)}
                <ImageAnnotationEditor
                  episodeId={episodeId}
                  imagePath={String(v || '')}
                  onChangeImagePath={setProp}
                />
              </div>
            );
          }
          return (
            <div key={k} style={{ gridColumn: k === 'code' || k === 'text' || k === 'answer' || k === 'question' ? '1 / -1' : undefined }}>
              <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 3 }}>
                {FIELD_LABELS[k] || k}
              </label>
              {renderScalarInput(k, v, setProp)}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        marginTop: 6,
        padding: '10px 12px',
        borderRadius: 10,
        background: 'var(--bg-panel)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* 表單 vs JSON 切換列 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 11.5, color: 'var(--accent-bright)', fontWeight: 700 }}>
          修改後右側預覽即時同步，停筆 2.5 秒自動存檔（0 Token）
        </span>
        <button
          type="button"
          className="wb-pill"
          style={{ padding: '3px 9px', fontSize: 11.5 }}
          onClick={() => setMode((m) => (m === 'form' ? 'json' : 'form'))}
        >
          {mode === 'form' ? (
            <>
              <Code2 size={12} /> 切換 JSON 原始碼
            </>
          ) : (
            <>
              <FormInput size={12} /> 切換視覺化表單
            </>
          )}
        </button>
      </div>

      {mode === 'json' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <textarea
            className="wb-textarea"
            rows={10}
            style={{ fontFamily: 'var(--font-mono)', fontSize: 12, lineHeight: 1.5 }}
            value={jsonText}
            onChange={(e) => {
              const raw = e.target.value;
              setJsonText(raw);
              try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && parsed.type) {
                  setJsonError('');
                  onChange(parsed as VisualBlockSpec);
                } else {
                  setJsonError('JSON 物件必須包含有效的 type 欄位');
                }
              } catch (err: any) {
                setJsonError(`JSON 語法錯誤：${err?.message}`);
              }
            }}
          />
          {jsonError && (
            <div style={{ fontSize: 11.5, color: 'var(--danger)' }}>{jsonError}</div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {visual.type === 'video-clip' && (
            <ImageAnnotationEditor
              episodeId={episodeId}
              mediaType="video"
              imagePath={visual.videoPath}
              onChangeImagePath={(nextPath) => setField('videoPath', nextPath)}
            />
          )}
          {(visual.type === 'image-spotlight' ||
            visual.type === 'image-split' ||
            visual.type === 'image-cursor-walkthrough' ||
            visual.type === 'image-callout-pins' ||
            visual.type === 'lower-third-card') && (
            <ImageAnnotationEditor
              episodeId={episodeId}
              imagePath={visual.imagePath || ''}
              onChangeImagePath={(nextPath) => setField('imagePath', nextPath)}
              focuses={visual.type === 'image-spotlight' ? visual.focuses : undefined}
              onChangeFocuses={
                visual.type === 'image-spotlight'
                  ? (nextFocuses) => setField('focuses', nextFocuses)
                  : undefined
              }
              points={
                visual.type === 'image-cursor-walkthrough'
                  ? visual.steps
                  : visual.type === 'image-callout-pins'
                    ? visual.pins
                    : undefined
              }
              pointModeLabel={
                visual.type === 'image-cursor-walkthrough' ? '游標動作點' : '編號標註點'
              }
              onChangePoints={
                visual.type === 'image-cursor-walkthrough'
                  ? (nextPts) => {
                      const prevSteps = visual.steps || [];
                      setField(
                        'steps',
                        nextPts.map((pt, idx) => ({
                          ...pt,
                          action: prevSteps[idx]?.action || 'click',
                          ...(prevSteps[idx]?.shortcutKey !== undefined
                            ? { shortcutKey: prevSteps[idx].shortcutKey }
                            : {}),
                          ...(prevSteps[idx]?.durationSec !== undefined
                            ? { durationSec: prevSteps[idx].durationSec }
                            : {}),
                        }))
                      );
                    }
                  : visual.type === 'image-callout-pins'
                    ? (nextPts) => setField('pins', nextPts)
                    : undefined
              }
            />
          )}
          {visual.type === 'image-cursor-walkthrough' && (() => {
            const fps = 30;
            const totalFrames = Math.max(36, Math.round((beatDurationSec || 10) * fps));
            const audioFrames = beatAudioDurationSec
              ? Math.max(30, Math.round(beatAudioDurationSec * fps))
              : totalFrames;
            const schedule = computeCursorWalkthroughSchedule(
              visual.steps || [],
              totalFrames,
              fps,
              beatSubtitles || [],
              audioFrames
            );
            return (
              <div
                style={{
                  fontSize: 11.5,
                  padding: '7px 10px',
                  borderRadius: 8,
                  background: 'rgba(56, 189, 248, 0.06)',
                  border: '1px solid rgba(56, 189, 248, 0.24)',
                  color: schedule.overflowScaled ? '#fbbf24' : 'var(--text-muted)',
                  lineHeight: 1.5,
                }}
              >
                {beatDurationSec ? (
                  <>
                    ⏱️ 本幕總長 <strong>{beatDurationSec.toFixed(1)}s</strong>（切換區間{' '}
                    <strong>{schedule.totalSec.toFixed(1)}s</strong>）
                    {schedule.specifiedSumSec > 0 ? (
                      <>
                        {' '}｜ 已指定步驟 <strong>{schedule.specifiedSumSec.toFixed(1)}s</strong>
                        {schedule.overflowScaled && '（⚠️ 超出總長，已等比縮放對齊）'}
                      </>
                    ) : schedule.alignedToSubtitles ? (
                      <> ｜ ✨ 預設已自動對齊 <strong>{beatSubtitles?.length || 0} 段字幕句首</strong>（下方仍可填入秒數微調）</>
                    ) : (
                      <> ｜ 留空秒數將依口播自動切分（或於下方各項目手動填入停留秒數）</>
                    )}
                  </>
                ) : (
                  '⏱️ 留空停留秒數將優先貼齊口播字幕句段；亦可於下方各步驟手動填入停留秒數精準對拍。'
                )}
              </div>
            );
          })()}
          {visual.type === 'image-sequence-steps' && (() => {
            const fps = 30;
            const totalFrames = Math.max(36, Math.round((beatDurationSec || 10) * fps));
            const schedule = computeImageSequenceSchedule(visual.steps || [], totalFrames, fps);
            return (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: '9px 11px',
                  borderRadius: 8,
                  background: 'rgba(255, 152, 0, 0.05)',
                  border: '1px solid rgba(255, 167, 38, 0.22)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    🎬 整幕預設切換效果
                  </label>
                  <select
                    className="wb-select"
                    style={{ padding: '4px 8px', fontSize: 12, minWidth: 190 }}
                    value={visual.defaultTransition || 'fade-zoom'}
                    onChange={(e) => setField('defaultTransition', e.target.value as ImageStepTransition)}
                  >
                    {IMAGE_STEP_TRANSITION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div
                  style={{
                    fontSize: 11.5,
                    color: schedule.overflowScaled ? '#fbbf24' : 'var(--text-muted)',
                    lineHeight: 1.45,
                  }}
                >
                  {beatDurationSec ? (
                    <>
                      ⏱️ 本幕旁白總長 <strong>{beatDurationSec.toFixed(1)}s</strong>
                      {schedule.specifiedSumSec > 0 && (
                        <> ｜ 已指定 <strong>{schedule.specifiedSumSec.toFixed(1)}s</strong></>
                      )}
                      {schedule.overflowScaled ? (
                        <> ｜ ⚠️ 指定總秒數超過本幕長度，將自動等比縮放塞入本幕</>
                      ) : schedule.autoCount > 0 ? (
                        <>
                          {' '}｜ 未填秒數的 {schedule.autoCount} 張圖將平分剩餘{' '}
                          <strong>{Math.max(0, beatDurationSec - schedule.specifiedSumSec).toFixed(1)}s</strong>
                        </>
                      ) : schedule.specifiedSumSec < beatDurationSec ? (
                        <> ｜ 最後一張圖將自然停留至本幕結束</>
                      ) : null}
                    </>
                  ) : (
                    '⏱️ 留空停留秒數將自動平分本幕時長；儲存並重算語音後會顯示本幕精確秒數。'
                  )}
                </div>
              </div>
            );
          })()}
          {Object.entries(anyVis).map(([key, val]) => {
            if (key === 'type') return null;
            if (visual.type === 'image-sequence-steps' && key === 'defaultTransition') return null;

            const catalogDefaultArr = Array.isArray((currentMeta?.sampleVisual as any)?.[key])
              ? ((currentMeta?.sampleVisual as any)[key] as any[])
              : undefined;
            const inferredIsObjectArray =
              Array.isArray(val) &&
              ((val.length > 0 && typeof val[0] === 'object' && val[0] !== null) ||
                (val.length === 0 &&
                  catalogDefaultArr &&
                  catalogDefaultArr.length > 0 &&
                  typeof catalogDefaultArr[0] === 'object' &&
                  catalogDefaultArr[0] !== null));

            // 1. 字串陣列（如 beforePoints, terminalLines, workerLabels, actors）
            if (Array.isArray(val) && !inferredIsObjectArray && (val.length === 0 || typeof val[0] === 'string')) {
              const strArr: string[] = val;
              return (
                <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {FIELD_LABELS[key] || key} ({strArr.length})
                    </label>
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => setField(key, [...strArr, '新增項目'])}
                    >
                      <Plus size={11} /> 新增
                    </button>
                  </div>
                  {strArr.map((line, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                      <input
                        className="wb-input"
                        style={{ padding: '5px 8px', fontSize: 12.5, flex: 1 }}
                        value={line}
                        onChange={(e) => {
                          const next = [...strArr];
                          next[idx] = e.target.value;
                          setField(key, next);
                        }}
                      />
                      {strArr.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="wb-btn"
                            title="上移一格"
                            style={{ padding: '4px 6px' }}
                            disabled={idx === 0}
                            onClick={() => setField(key, moveArrayItem(strArr, idx, -1))}
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="wb-btn"
                            title="下移一格"
                            style={{ padding: '4px 6px' }}
                            disabled={idx === strArr.length - 1}
                            onClick={() => setField(key, moveArrayItem(strArr, idx, 1))}
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className="wb-btn"
                            title="移除"
                            style={{ padding: '4px 7px', color: 'var(--danger)' }}
                            onClick={() => setField(key, strArr.filter((_, i) => i !== idx))}
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              );
            }

            // 2. 物件陣列（如 bars, stats, items, steps, rules, messages, lines...）
            if (Array.isArray(val)) {
              const objArr: Array<Record<string, any>> = val;
              return (
                <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                      {FIELD_LABELS[key] || key} ({objArr.length})
                    </label>
                    <button
                      type="button"
                      className="wb-btn"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() =>
                        setField(key, [
                          ...objArr,
                          createDefaultArrayItem(objArr[objArr.length - 1] ?? catalogDefaultArr?.[0]),
                        ])
                      }
                    >
                      <Plus size={11} /> 新增一項
                    </button>
                  </div>

                  {objArr.map((itemObj, idx) => {
                    const isImageSeqStep = visual.type === 'image-sequence-steps' && key === 'steps';
                    const isCursorStep = visual.type === 'image-cursor-walkthrough' && key === 'steps';
                    const hasTimedStep = isImageSeqStep || isCursorStep;
                    const totalFrames = Math.max(36, Math.round((beatDurationSec || 10) * 30));
                    const audioFrames = beatAudioDurationSec
                      ? Math.max(30, Math.round(beatAudioDurationSec * 30))
                      : totalFrames;
                    const stepSchedule = isImageSeqStep
                      ? computeImageSequenceSchedule(visual.steps || [], totalFrames, 30)
                      : isCursorStep
                        ? computeCursorWalkthroughSchedule(
                            visual.steps || [],
                            totalFrames,
                            30,
                            beatSubtitles || [],
                            audioFrames
                          )
                        : null;
                    const effectiveSec = stepSchedule?.timings[idx]?.effectiveSec;
                    const filteredItemObj = hasTimedStep
                      ? Object.fromEntries(
                          Object.entries(itemObj).filter(
                            ([subK]) => subK !== 'durationSec' && subK !== 'transition'
                          )
                        )
                      : itemObj;

                    return (
                      <div
                        key={idx}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 8,
                          background: 'var(--bg-card)',
                          border: '1px solid var(--border-subtle)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                              項目 #{idx + 1}
                            </span>
                            {hasTimedStep && effectiveSec !== undefined && (
                              <span
                                className="wb-pill"
                                style={{ fontSize: 10.5, padding: '1px 6px' }}
                                title="此步驟在本幕中實際停留時間"
                              >
                                實際約 {effectiveSec.toFixed(1)}s
                              </span>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            {objArr.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  className="wb-btn"
                                  title="上移一格"
                                  style={{ padding: '2px 6px', fontSize: 11 }}
                                  disabled={idx === 0}
                                  onClick={() => setField(key, moveArrayItem(objArr, idx, -1))}
                                >
                                  <ArrowUp size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="wb-btn"
                                  title="下移一格"
                                  style={{ padding: '2px 6px', fontSize: 11 }}
                                  disabled={idx === objArr.length - 1}
                                  onClick={() => setField(key, moveArrayItem(objArr, idx, 1))}
                                >
                                  <ArrowDown size={11} />
                                </button>
                                <button
                                  type="button"
                                  className="wb-btn"
                                  style={{ padding: '2px 6px', fontSize: 11, color: 'var(--danger)' }}
                                  onClick={() => setField(key, objArr.filter((_, i) => i !== idx))}
                                >
                                  <Trash2 size={11} /> 移除
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        {renderObjectFields(filteredItemObj, (subOrUpdater) => {
                          onChange((prevVis) => {
                            const prevAny = prevVis as Record<string, any>;
                            const prevArr = Array.isArray(prevAny[key])
                              ? (prevAny[key] as Array<Record<string, any>>)
                              : objArr;
                            if (idx < 0 || idx >= prevArr.length) return prevVis;
                            const curItem = prevArr[idx] || {};
                            const nextSub =
                              typeof subOrUpdater === 'function'
                                ? subOrUpdater(curItem)
                                : subOrUpdater;
                            const nextArr = [...prevArr];
                            nextArr[idx] = hasTimedStep
                              ? {
                                  ...nextSub,
                                  ...(curItem.durationSec !== undefined
                                    ? { durationSec: curItem.durationSec }
                                    : {}),
                                  ...(curItem.transition !== undefined
                                    ? { transition: curItem.transition }
                                    : {}),
                                }
                              : nextSub;
                            return { ...prevAny, [key]: nextArr } as VisualBlockSpec;
                          });
                        })}
                        {hasTimedStep && (
                          <div
                            style={{
                              display: isImageSeqStep ? 'grid' : 'block',
                              gridTemplateColumns: isImageSeqStep ? '1fr 1.35fr' : undefined,
                              gap: 8,
                              paddingTop: 4,
                              borderTop: '1px dashed var(--border-subtle)',
                            }}
                          >
                            <div>
                              <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>
                                {isCursorStep
                                  ? '⏱️ 停留秒數（留空自動對齊口播）'
                                  : '⏱️ 停留秒數（留空自動）'}
                              </label>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                placeholder={isCursorStep ? '自動對齊' : '自動平分'}
                                className="wb-input"
                                style={{ padding: '4px 8px', fontSize: 12 }}
                                value={itemObj.durationSec ?? ''}
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  const nextArr = [...objArr];
                                  const updated = { ...itemObj };
                                  if (raw === '') {
                                    delete updated.durationSec;
                                  } else {
                                    const num = parseFloat(raw);
                                    if (Number.isFinite(num) && num > 0) {
                                      updated.durationSec = num;
                                    } else {
                                      delete updated.durationSec;
                                    }
                                  }
                                  nextArr[idx] = updated;
                                  setField(key, nextArr);
                                }}
                              />
                            </div>
                            {isImageSeqStep && (
                              <div>
                                <label style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>
                                  🎬 進入切換效果
                                </label>
                                <select
                                  className="wb-select"
                                  style={{ padding: '4px 8px', fontSize: 12 }}
                                  value={itemObj.transition || ''}
                                  onChange={(e) => {
                                    const raw = e.target.value;
                                    const nextArr = [...objArr];
                                    const updated = { ...itemObj };
                                    if (!raw) {
                                      delete updated.transition;
                                    } else {
                                      updated.transition = raw as ImageStepTransition;
                                    }
                                    nextArr[idx] = updated;
                                    setField(key, nextArr);
                                  }}
                                >
                                  <option value="">跟隨整幕預設</option>
                                  {IMAGE_STEP_TRANSITION_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            }

            // 3. 單一巢狀物件（如 comparison-split 的 left / right，或 topology-flow 的 hub）
            if (val && typeof val === 'object') {
              return (
                <div
                  key={key}
                  style={{
                    padding: '9px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-bright)', marginBottom: 6 }}>
                    {FIELD_LABELS[key] || key}
                  </div>
                  {renderObjectFields(val, (subOrUpdater) =>
                    onChange((prevVis) => {
                      const prevAny = prevVis as Record<string, any>;
                      const curSub = prevAny[key] || val;
                      const nextSub =
                        typeof subOrUpdater === 'function' ? subOrUpdater(curSub) : subOrUpdater;
                      return { ...prevAny, [key]: nextSub } as VisualBlockSpec;
                    })
                  )}
                </div>
              );
            }

            // 4. 頂層純量欄位（字串、數值、布林、icon）
            return (
              <div key={key}>
                <label style={{ display: 'block', fontSize: 11.5, color: 'var(--text-secondary)', marginBottom: 3 }}>
                  {FIELD_LABELS[key] || key}
                </label>
                {renderScalarInput(key, val, (nv) => setField(key, nv))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
