import { IconName } from '../../src/components/IconResolver';
import { VisualBlockSpec, VisualBlockType } from '../../src/types/episode';

export type BlockCategoryKey =
  | 'all'
  | 'intro'
  | 'compare'
  | 'flow'
  | 'data'
  | 'tech'
  | 'callout'
  | 'structure'
  | 'mockup';

export const BLOCK_CATEGORIES: Array<{ key: BlockCategoryKey; label: string }> = [
  { key: 'all', label: '全部 (52)' },
  { key: 'intro', label: '🌟 開場破題' },
  { key: 'compare', label: '⚖️ 對比決策' },
  { key: 'flow', label: '🔄 流程看板' },
  { key: 'data', label: '📊 數據趨勢' },
  { key: 'tech', label: '💻 系統技術' },
  { key: 'callout', label: '💡 重點踩坑' },
  { key: 'structure', label: '🏛️ 結構根因' },
  { key: 'mockup', label: '📱 互動推播' },
];

export const ICON_OPTIONS: Array<{ value: IconName; label: string }> = [
  { value: 'star', label: '✨ 四芒星 (star)' },
  { value: 'zap', label: '⚡ 閃電 (zap)' },
  { value: 'wand', label: '🪄 魔杖 (wand)' },
  { value: 'check', label: '✅ 打勾 (check)' },
  { value: 'alert', label: '⚠️ 警告 (alert)' },
  { value: 'x', label: '❌ 叉號 (x)' },
  { value: 'shield', label: '🛡️ 防護盾 (shield)' },
  { value: 'lock', label: '🔒 上鎖 (lock)' },
  { value: 'unlock', label: '🔓 解鎖 (unlock)' },
  { value: 'cpu', label: '🧠 處理器 (cpu)' },
  { value: 'layers', label: '📚 分層 (layers)' },
  { value: 'terminal', label: '⌨️ 終端機 (terminal)' },
  { value: 'code', label: '💻 程式碼 (code)' },
  { value: 'git', label: '🌿 分支 (git)' },
  { value: 'folder', label: '📁 資料夾 (folder)' },
  { value: 'file', label: '📄 文件 (file)' },
  { value: 'image', label: '🖼️ 圖片 (image)' },
  { value: 'type', label: '🔤 文字 (type)' },
  { value: 'globe', label: '🌐 全球網路 (globe)' },
  { value: 'laptop', label: '💻 筆電 (laptop)' },
  { value: 'smartphone', label: '📱 手機 (smartphone)' },
  { value: 'bot', label: '🤖 機器人 (bot)' },
  { value: 'wrench', label: '🔧 工具 (wrench)' },
  { value: 'thumbs-up', label: '👍 按讚 (thumbs-up)' },
  { value: 'help', label: '❓ 問號 (help)' },
];

export interface VisualCatalogItem {
  type: VisualBlockType;
  label: string;
  category: Exclude<BlockCategoryKey, 'all'>;
  desc: string;
  sampleVisual: VisualBlockSpec;
}

export const VISUAL_CATALOG: VisualCatalogItem[] = [
  {
    type: 'hero-orbit',
    label: '星軌開場破題',
    category: 'intro',
    desc: '旋轉星軌四芒星＋漂浮膠囊徽章，適合開場與章節大破題',
    sampleVisual: {
      type: 'hero-orbit',
      headline: '次世代 AI 自動化架構',
      subheadline: '高可靠 × 低延遲 × 全流程視覺化',
      badges: [
        { text: '痛點：人工串接易出錯', icon: 'alert' },
        { text: '解法：模組化智慧管線', icon: 'wand' },
      ],
    },
  },
  {
    type: 'quote-callout',
    label: '巨型引號金句卡',
    category: 'intro',
    desc: '震撼大字金句＋出處標註，適合核心觀點定調與結尾昇華',
    sampleVisual: {
      type: 'quote-callout',
      quote: '真正的自動化不是把人工搬上雲端，而是讓系統具備自我驗證閉環。',
      author: '架構設計核心鐵律',
      roleOrSource: 'System Engineering',
      badge: 'CORE INSIGHT',
    },
  },
  {
    type: 'comparison-split',
    label: '左右雙卡 PK 對比',
    category: 'compare',
    desc: '左紅痛點 vs 右亮優勢雙卡對決，定位差異一目了然',
    sampleVisual: {
      type: 'comparison-split',
      heading: '傳統監控 vs 智慧看板系統',
      left: {
        tag: '舊做法',
        title: '全表輪詢拖慢效能',
        subtitle: '資料庫負載過高，畫面死板難維護',
        icon: 'alert',
        highlight: false,
        statusType: 'negative',
      },
      right: {
        tag: '新方案',
        title: '事件驅動即時推播',
        subtitle: '毫秒級增量更新，支援深色大螢幕輪播',
        icon: 'check',
        highlight: true,
        statusType: 'positive',
      },
    },
  },
  {
    type: 'before-after',
    label: '前後演進對照卡',
    category: 'compare',
    desc: '改造前多項痛點 ➔ 發光箭頭與效益徽章 ➔ 改造後升級清單',
    sampleVisual: {
      type: 'before-after',
      heading: '導入自動化工作流前後變化',
      beforeTitle: '手動維運階段',
      beforePoints: ['每次部署需手動核對 12 項設定', '異常發生半小時後才收到回報'],
      afterTitle: '智慧產線階段',
      afterPoints: ['一鍵自動驗證並零停機上線', '3 秒內自動攔截異常並推播告警'],
      impactBadge: '效率提升 8x',
    },
  },
  {
    type: 'mode-toggle',
    label: '視窗滑動開關切換',
    category: 'compare',
    desc: 'macOS 視窗內膠囊開關動態滑動並觸發點擊音效',
    sampleVisual: {
      type: 'mode-toggle',
      windowTitle: 'Execution Mode',
      leftLabel: '被動輪詢 Polling',
      rightLabel: '主動串流 Streaming',
      leftDesc: '固定每分鐘全量撈取，浪費運算資源',
      rightDesc: '資料異動瞬間推送，頻寬節省 90%',
      switchRatio: 0.35,
    },
  },
  {
    type: 'checklist-table',
    label: '多維度總結對照表',
    category: 'compare',
    desc: '多列維度雙欄紅叉 vs 綠勾總結比較表',
    sampleVisual: {
      type: 'checklist-table',
      leftHeader: '傳統腳本工具',
      rightHeader: '企業級平台架構',
      rows: [
        { dimension: '部署門檻', leftText: '需手動配環境', rightText: '單一執行檔即開即用' },
        { dimension: '權限管控', leftText: '金鑰明碼外露', rightText: '沙盒加密集中控管' },
        { dimension: '擴充彈性', leftText: '改一處壞全身', rightText: '插件熱插拔自動載入' },
      ],
    },
  },
  {
    type: 'step-pipeline',
    label: '橫向步驟流水線',
    category: 'flow',
    desc: 'STEP 01 → 02 → 03 橫向卡片依序推進',
    sampleVisual: {
      type: 'step-pipeline',
      heading: '三步完成自動化部署閉環',
      steps: [
        { stepNum: '01', title: '匯入來源', desc: '自動清洗多格式文件', icon: 'file' },
        { stepNum: '02', title: '智慧編譯', desc: '對齊結構與安全校驗', icon: 'cpu' },
        { stepNum: '03', title: '一鍵發布', desc: '即時推播至生產環境', icon: 'zap' },
      ],
    },
  },
  {
    type: 'milestone-timeline',
    label: '演進時間軸里程碑',
    category: 'flow',
    desc: '發光橫軸進度軌＋上下交錯里程碑節點卡',
    sampleVisual: {
      type: 'milestone-timeline',
      heading: '技術架構三階段演進史',
      milestones: [
        { phase: '2024 Q1', title: '單體原型', desc: '驗證核心業務閉環', icon: 'folder' },
        { phase: '2025 Q2', title: '微服務拆分', desc: '導入佇列與讀寫分離', icon: 'layers' },
        { phase: '2026 NOW', title: 'AI 原生調度', desc: '全自動化自癒產線', icon: 'star' },
      ],
    },
  },
  {
    type: 'topology-flow',
    label: '資料流拓撲連線圖',
    category: 'flow',
    desc: '左多源輸入 → 中央核心引擎 → 右多目標輸出動態虛線流向',
    sampleVisual: {
      type: 'topology-flow',
      sources: [
        { label: '感測器日誌', sublabel: '每秒萬筆事件', icon: 'terminal' },
        { label: '工單系統', sublabel: 'REST Webhook', icon: 'file' },
      ],
      hub: { label: '即時規則引擎', sublabel: 'Stream Aggregator', icon: 'cpu' },
      targets: [
        { label: '電視牆看板', sublabel: '毫秒級更新', icon: 'laptop' },
        { label: '異常推播', sublabel: '行動端即時告警', icon: 'smartphone' },
      ],
    },
  },
  {
    type: 'funnel-flow',
    label: '轉換與篩選漏斗圖',
    category: 'flow',
    desc: '由寬至窄逐層過濾收斂，標註各階段比例指標',
    sampleVisual: {
      type: 'funnel-flow',
      heading: '海量警報智慧降噪漏斗',
      stages: [
        { label: '原始系統事件', metric: '10,000 筆', desc: '全廠機台每秒回報訊號' },
        { label: '規則去重聚合', metric: '320 筆', desc: '合併同源重複抖動訊號' },
        { label: '根因精準告警', metric: '5 筆關鍵', desc: '直指真正需處理的核心異常' },
      ],
    },
  },
  {
    type: 'bar-chart',
    label: '動態長條圖對比',
    category: 'data',
    desc: '橫向動態生長數值條＋單位與高亮勝出標記',
    sampleVisual: {
      type: 'bar-chart',
      heading: '查詢回應延遲實測對比（越低越快）',
      unit: ' ms',
      bars: [
        { label: '傳統全表掃描', value: 840, sublabel: '高負載易逾時', highlight: false },
        { label: '快取索引查詢', value: 190, sublabel: '一般優化', highlight: false },
        { label: '記憶體串流看板', value: 28, sublabel: '極速零卡頓', highlight: true },
      ],
    },
  },
  {
    type: 'stat-counter',
    label: '大數字 KPI 看板',
    category: 'data',
    desc: '巨型跳動數字＋成長趨勢膠囊，視覺衝擊力最強',
    sampleVisual: {
      type: 'stat-counter',
      heading: '上線首月核心量化成效',
      stats: [
        { value: '99.95%', label: '服務可用率', trend: '↑ 零重大事故', icon: 'shield', highlight: true },
        { value: '4.8x', label: '吞吐量提升', trend: '同硬體實測', icon: 'zap', highlight: false },
        { value: '-72%', label: '維運人力工時', trend: '自動化巡檢', icon: 'thumbs-up', highlight: false },
      ],
    },
  },
  {
    type: 'donut-chart',
    label: '動態圓環佔比圖',
    category: 'data',
    desc: 'SVG 多色圓環掃描動畫＋中心主數據與右側圖例卡',
    sampleVisual: {
      type: 'donut-chart',
      heading: '運算資源分配結構',
      centerValue: '78%',
      centerLabel: '核心推論佔比',
      segments: [
        { label: 'AI 模型推論', value: 78, desc: 'GPU 主力負載', highlight: true },
        { label: '資料前處理', value: 14, desc: '清洗與向量化', highlight: false },
        { label: '系統監控日誌', value: 8, desc: '輕量常駐背景', highlight: false },
      ],
    },
  },
  {
    type: 'code-diff',
    label: '程式碼紅綠 Diff 視窗',
    category: 'tech',
    desc: 'macOS 視窗展示修改前後程式碼或設定檔紅刪綠增對比',
    sampleVisual: {
      type: 'code-diff',
      windowTitle: 'pipeline.config.ts',
      language: 'TypeScript',
      lines: [
        { kind: 'context', code: 'export const monitorConfig = {' },
        { kind: 'remove', code: "  fetchStrategy: 'full_table_scan'," },
        { kind: 'remove', code: '  refreshIntervalMs: 60000,' },
        { kind: 'add', code: "  fetchStrategy: 'incremental_cdc_stream'," },
        { kind: 'add', code: '  refreshIntervalMs: 1000,' },
        { kind: 'context', code: '};' },
      ],
    },
  },
  {
    type: 'sequence-diagram',
    label: 'API 互動時序圖',
    category: 'tech',
    desc: '多系統角色垂直生命線＋橫向動態請求／回應飛梭箭頭',
    sampleVisual: {
      type: 'sequence-diagram',
      heading: '即時認證與資料推播時序',
      actors: ['瀏覽器看板', 'API Gateway', '快取引擎'],
      messages: [
        { fromIndex: 0, toIndex: 1, label: '1. 建立 WebSocket 訂閱', style: 'solid' },
        { fromIndex: 1, toIndex: 2, label: '2. 註冊變更監聽', style: 'solid' },
        { fromIndex: 2, toIndex: 0, label: '3. 毫秒級推送差異封包', style: 'dashed' },
      ],
    },
  },
  {
    type: 'file-tree',
    label: '專案目錄架構樹',
    category: 'tech',
    desc: '左側縮排檔案樹高亮重點模組＋右側架構設計解說卡',
    sampleVisual: {
      type: 'file-tree',
      windowTitle: 'tech-studio/',
      entries: [
        { path: 'src/', depth: 0, isFolder: true },
        { path: 'components/blocks/', depth: 1, isFolder: true, highlight: true, note: '27 種積木' },
        { path: 'episodes/', depth: 1, isFolder: true, note: '劇本與時間軸' },
        { path: 'scripts/build_audio.py', depth: 0, highlight: true, note: '語音對齊引擎' },
      ],
      calloutTitle: '高內聚模組化目錄',
      calloutDesc: '畫面元件、單集資料與語音管線完全解耦，擴充維護零負擔。',
    },
  },
  {
    type: 'system-prompt',
    label: '終端機視窗＋權限膠囊',
    category: 'tech',
    desc: '左側終端機指令輸出或系統護欄卡＋右側打勾／打叉權限清單',
    sampleVisual: {
      type: 'system-prompt',
      windowTitle: 'security-policy — bash',
      roleTitle: '執行期安全守門員',
      guardLabel: '最小權限原則強制生效',
      guardIcon: 'shield',
      terminalLines: ['$ verify-sandbox --strict', '✓ 網路白名單檢查通過', '✓ 機密憑證隔離完成'],
      pills: [
        { label: '允許讀取核准來源', allowed: true },
        { label: '允許輸出報表成品', allowed: true },
        { label: '禁止存取外部未知端點', allowed: false },
      ],
    },
  },
  {
    type: 'sandbox-diagram',
    label: '沙盒安全隔離邊界圖',
    category: 'tech',
    desc: '外部探針＋粉紅動態虛線隔離牆＋內部受保護視窗',
    sampleVisual: {
      type: 'sandbox-diagram',
      externalLabel: '未授權外部請求',
      sandboxLabel: '內網安全隔離沙盒',
      windowTitle: 'Core Database',
      blockedText: '自動攔截越權寫入',
    },
  },
  {
    type: 'feature-grid',
    label: '多格特色 Bento 網格',
    category: 'callout',
    desc: '3～6 格玻璃擬態圖示卡片網格，適合盤點多功能亮點',
    sampleVisual: {
      type: 'feature-grid',
      heading: '四大核心競爭優勢',
      items: [
        { title: '極速載入', desc: '毫秒級快取預熱不卡頓', icon: 'zap', badge: 'FAST' },
        { title: '離線可用', desc: '純內網無外網環境照常運作', icon: 'shield', badge: 'OFFLINE' },
        { title: '自由換膚', desc: '內建三套高質感科技主題', icon: 'wand' },
        { title: '開放擴充', desc: '標準 JSON 介面輕鬆串接', icon: 'code' },
      ],
    },
  },
  {
    type: 'prompt-template',
    label: '黃金規則清單視窗',
    category: 'callout',
    desc: 'macOS 視窗內逐條彈出標籤與重點說明清單',
    sampleVisual: {
      type: 'prompt-template',
      windowTitle: '架構設計三大黃金準則',
      headerBadge: 'GOLDEN RULES',
      rules: [
        { tag: '單一職責', desc: '每個模組只專注做好一件事', icon: 'layers' },
        { tag: '失敗降級', desc: '外部服務異常時自動切換本機備援', icon: 'shield' },
        { tag: '可觀測性', desc: '關鍵指標全程結構化記錄', icon: 'terminal' },
      ],
    },
  },
  {
    type: 'faq-cards',
    label: 'Q&A 問答解惑卡組',
    category: 'callout',
    desc: '醒目 Q 提問＋A 解答雙層卡片，適合破除迷思與常見問題',
    sampleVisual: {
      type: 'faq-cards',
      heading: '導入前最常被問的兩個問題',
      items: [
        {
          question: '沒有外網的封閉廠區也能正常執行嗎？',
          answer: '完全沒問題！系統支援對接內網 LLM 與本機離線語音備援。',
        },
        {
          question: '既有舊資料需要全部重寫格式嗎？',
          answer: '不需重寫，內建自動解析器可直接匯入 PDF、Word 與既有文稿。',
        },
      ],
    },
  },
  {
    type: 'hex-swarm',
    label: '六邊形蜂巢協作矩陣',
    category: 'structure',
    desc: '中心主控六邊形＋外圍 6 顆子節點發光連線矩陣',
    sampleVisual: {
      type: 'hex-swarm',
      centerLabel: '調度中樞',
      workerLabels: ['資料擷取', '語意解析', '規則校驗', '語音合成', '動畫編譯', '成品輸出'],
      title: '多模組平行協作引擎',
      subtitle: '各司其職、自動串聯閉環',
    },
  },
  {
    type: 'mind-map',
    label: '放射狀心智架構圖',
    category: 'structure',
    desc: '中央主題圓盤＋貝茲曲線放射連接四周子節點卡片',
    sampleVisual: {
      type: 'mind-map',
      centerTitle: '智慧產線看板',
      centerSub: '四大核心支柱',
      branches: [
        { title: 'WIP 在製品追蹤', desc: '即時掌握站點瓶頸', icon: 'layers' },
        { title: '良率異常告警', desc: '低於門檻自動變色', icon: 'alert' },
        { title: '電視牆自動輪播', desc: '全螢幕零閃爍切換', icon: 'laptop' },
        { title: '低負載快取層', desc: '保護生產資料庫', icon: 'shield' },
      ],
    },
  },
  {
    type: 'pyramid-layers',
    label: '金字塔分層架構圖',
    category: 'structure',
    desc: '由底層地基至頂層應用逐層堆疊亮起的分層架構',
    sampleVisual: {
      type: 'pyramid-layers',
      heading: '企業數據價值金字塔',
      layers: [
        { levelLabel: 'L3 決策層', title: '即時戰情指揮看板', desc: '管理層秒讀關鍵異常' },
        { levelLabel: 'L2 聚合層', title: '串流指標運算引擎', desc: '自動計算良率與稼動率' },
        { levelLabel: 'L1 採集層', title: '機台與製程原始日誌', desc: '高可靠全天候收集底座' },
      ],
    },
  },
  {
    type: 'chat-bubbles',
    label: 'AI 雙向對話泡泡視窗',
    category: 'mockup',
    desc: '模擬使用者提問與 AI／系統助理一來一往對話情境',
    sampleVisual: {
      type: 'chat-bubbles',
      windowTitle: 'AI 產線助理對話實況',
      messages: [
        { sender: 'user', text: '幫我查一下目前 B 產線為什麼亮黃燈？' },
        {
          sender: 'ai',
          tag: '已查詢即時指標 (18ms)',
          text: 'B 產線第 3 站待料超過 12 分鐘，已自動通知物料組補料！',
        },
      ],
    },
  },
  {
    type: 'browser-mockup',
    label: '瀏覽器網頁看板示意',
    category: 'mockup',
    desc: '擬真瀏覽器網址列＋狀態綠燈＋三欄即時指標卡片畫面',
    sampleVisual: {
      type: 'browser-mockup',
      url: 'https://kanban.factory.internal/live',
      pageTitle: '全廠即時製程戰情看板',
      statusBadge: 'LIVE 1s 更新',
      cards: [
        { label: '今日直通良率', value: '99.2%', desc: '高於目標 +0.7%', icon: 'check' },
        { label: '在製品總量', value: '1,420', desc: '各站流速正常', icon: 'layers' },
        { label: '待處理異常', value: '0 件', desc: '全線綠燈順暢', icon: 'shield' },
      ],
    },
  },
  {
    type: 'phone-mockup',
    label: '行動 App 外框示意',
    category: 'mockup',
    desc: '左側直式手機動態島畫面＋右側重點操作亮點解說',
    sampleVisual: {
      type: 'phone-mockup',
      appTitle: '行動巡檢通',
      screenSubtitle: '工程師隨身告警中心',
      screenItems: [
        { title: '產線溫度監控', status: '正常 23°C', icon: 'check' },
        { title: '推播通知通道', status: '即時連線', icon: 'zap' },
        { title: '遠端快速簽核', status: '已授權', icon: 'lock' },
      ],
      sidePoints: [
        { title: '異常推播不漏接', desc: '離開座位也能第一時間收到機台告警' },
        { title: '一鍵指派處理人', desc: '手機直接回報處理進度，全團隊同步更新' },
      ],
    },
  },
  // ── 新增 25 款（#28 ~ #52）──────────────────────────────────────────
  {
    type: 'chapter-spotlight',
    label: '巨型章節聚光燈',
    category: 'intro',
    desc: '巨型縷空編號＋聚光燈大標題與關鍵字標籤，適合章節轉場',
    sampleVisual: {
      type: 'chapter-spotlight',
      chapterNum: '02',
      kicker: 'CORE ARCHITECTURE',
      title: '從被動查詢走向事件驅動',
      subtitle: '徹底解開高併發監控的資料庫瓶頸',
      tags: ['低延遲推播', '讀寫分離', '即時快取'],
    },
  },
  {
    type: 'split-headline',
    label: '雙欄破題搶先看',
    category: 'intro',
    desc: '左側震撼大標題＋右側三大重點預告卡，適合全片綱要導覽',
    sampleVisual: {
      type: 'split-headline',
      kicker: 'ROADMAP',
      headline: '三大升級打造零死角智慧監控',
      subheadline: '三分鐘掌握從資料收集到告警閉環的關鍵設計',
      previews: [
        { title: '架構解耦快取', desc: '查詢延遲降低 85%', icon: 'layers' },
        { title: '動態輪播看板', desc: '深色高對比電視牆', icon: 'laptop' },
        { title: '秒級異常推播', desc: '跨裝置即時通知', icon: 'zap' },
      ],
    },
  },
  {
    type: 'line-trend',
    label: '折線趨勢面積圖',
    category: 'data',
    desc: '漸層面積＋動態描繪折線與峰值高亮，適合呈現成長或良率走勢',
    sampleVisual: {
      type: 'line-trend',
      heading: '導入快取後產線查詢吞吐量趨勢',
      unit: '%',
      points: [
        { label: '第 1 週', value: 48 },
        { label: '第 2 週', value: 64 },
        { label: '第 3 週', value: 82 },
        { label: '第 4 週', value: 97, highlight: true },
      ],
    },
  },
  {
    type: 'radar-chart',
    label: '多維蜘蛛網雷達圖',
    category: 'data',
    desc: '五維／六維能力多邊形展開＋基準虛線對照，適合綜合戰力評估',
    sampleVisual: {
      type: 'radar-chart',
      heading: '新舊監控平台五維能力評分',
      seriesName: '新一代看板',
      baselineName: '傳統系統',
      axes: [
        { label: '即時性', score: 95, baseline: 42 },
        { label: '擴充性', score: 88, baseline: 45 },
        { label: '安全性', score: 92, baseline: 55 },
        { label: '可視化', score: 96, baseline: 38 },
        { label: '維運效率', score: 90, baseline: 40 },
      ],
    },
  },
  {
    type: 'gauge-meter',
    label: '半圓稼動率儀表板',
    category: 'data',
    desc: '動態指針弧線掃描＋右側子指標卡，適合 OEE 稼動率、良率與健康度',
    sampleVisual: {
      type: 'gauge-meter',
      heading: '全廠設備綜合稼動率 (OEE)',
      value: 94.6,
      maxValue: 100,
      unit: '%',
      statusLabel: '● 優於目標基準 (+4.6%)',
      subMetrics: [
        { label: '時間稼動率', value: '98.2%' },
        { label: '性能稼動率', value: '97.1%' },
        { label: '良品率指標', value: '99.2%' },
      ],
    },
  },
  {
    type: 'waterfall-chart',
    label: '瀑布增減橋接圖',
    category: 'data',
    desc: '基準值經各項正負貢獻橋接至最終結果，適合耗時拆解與成本分析',
    sampleVisual: {
      type: 'waterfall-chart',
      heading: 'API 回應延遲優化拆解',
      unit: 'ms',
      steps: [
        { label: '原始延遲', delta: 420, isTotal: true },
        { label: '索引優化', delta: -180 },
        { label: '快取命中', delta: -175 },
        { label: '最終延遲', delta: 65, isTotal: true },
      ],
    },
  },
  {
    type: 'heatmap-grid',
    label: '矩陣熱力分布圖',
    category: 'data',
    desc: '依數值深淺著色的二維矩陣格，適合時段負載、風險與機台狀態分布',
    sampleVisual: {
      type: 'heatmap-grid',
      heading: '各班別產線良率熱力分布 (%)',
      colHeaders: ['早班', '午班', '晚班', '夜班'],
      rows: [
        { rowLabel: 'SMT 產線 A', cells: [94, 98, 92, 96] },
        { rowLabel: '測試產線 B', cells: [82, 89, 74, 88] },
        { rowLabel: '包裝產線 C', cells: [97, 99, 95, 98] },
      ],
    },
  },
  {
    type: 'quadrant-matrix',
    label: '2×2 象限散點矩陣',
    category: 'compare',
    desc: '雙軸四象限散點定位＋右上黃金象限高亮，適合優先順序與技術選型',
    sampleVisual: {
      type: 'quadrant-matrix',
      heading: '自動化專案投資報酬定位矩陣',
      xAxisLeft: '導入難度高',
      xAxisRight: '導入速度快',
      yAxisBottom: '效益有限',
      yAxisTop: '商業價值高',
      quadrantLabels: ['策略長線投資', '黃金優先落地', '暫緩評估區', '快速小勝項目'],
      items: [
        { label: '舊系統重寫', x: 24, y: 74 },
        { label: '手動報表微調', x: 72, y: 28 },
        { label: 'AI 智慧看板', x: 82, y: 84, highlight: true },
      ],
    },
  },
  {
    type: 'pros-cons',
    label: '優缺點雙欄權衡卡',
    category: 'compare',
    desc: '左綠勾優勢 vs 右紅警限制＋底部決策結論膠囊，適合客觀評估',
    sampleVisual: {
      type: 'pros-cons',
      heading: '本機開源模型部署優劣勢權衡',
      prosTitle: '核心優勢 (Pros)',
      pros: ['機密資料 100% 不出內網', '長期大量呼叫零 Token 費用'],
      consTitle: '潛在限制 (Cons)',
      cons: ['需自備 GPU 顯示卡硬體', '超長上下文推理略遜頂級雲端'],
      verdict: '內部機密任務走本機模型，通用複雜推理走混合雲',
    },
  },
  {
    type: 'three-tier-cards',
    label: '三欄方案並列卡',
    category: 'compare',
    desc: '輕量／標準／旗艦三欄並列且主推款浮起發光，適合版本與架構分級',
    sampleVisual: {
      type: 'three-tier-cards',
      heading: '三階段漸進式導入規模',
      tiers: [
        { tag: 'TIER 1', title: '單站試點', metric: '1 週上線', points: ['零程式碼快速掛載', '驗證關鍵指標'] },
        { tag: 'RECOMMENDED', title: '跨部門連線', metric: '主力架構', points: ['整合內網 SSO 權限', '雙向即時告警推播', '自動排程備份'], featured: true },
        { tag: 'ENTERPRISE', title: '全廠區叢集', metric: '高可用 HA', points: ['異地雙活容災', 'PB 級歷史稽核'] },
      ],
    },
  },
  {
    type: 'swimlane-board',
    label: '跨角色泳道交接圖',
    category: 'flow',
    desc: '橫向分層角色泳道與步驟串聯，適合呈現跨系統或跨部門協作交接',
    sampleVisual: {
      type: 'swimlane-board',
      heading: '跨系統異常簽核處理泳道',
      lanes: [
        { actor: '現場感測層', icon: 'cpu', steps: ['偵測數值超標', '封裝事件訊息'] },
        { actor: '中樞規則引擎', icon: 'zap', steps: ['比對告警閾值', '分派責任群組'] },
        { actor: '值班工程師', icon: 'smartphone', steps: ['手機收到推播並一鍵簽核'] },
      ],
    },
  },
  {
    type: 'loop-flywheel',
    label: '閉環飛輪強化循環',
    category: 'flow',
    desc: '旋轉虛線光環＋中心核心與環繞節點，適合呈現正向循環與持續演進',
    sampleVisual: {
      type: 'loop-flywheel',
      centerTitle: '數據自進化飛輪',
      centerSub: '越用越精準的閉環',
      nodes: [
        { title: '實況資料採集', desc: '全天候自動記錄', icon: 'file' },
        { title: 'AI 異常標記', desc: '提煉高價值特徵', icon: 'wand' },
        { title: '專家覆核微調', desc: '修正邊界案例', icon: 'check' },
        { title: '模型熱更新', desc: '推論準確率再升級', icon: 'zap' },
      ],
    },
  },
  {
    type: 'kanban-board',
    label: '三欄 WIP 看板系統',
    category: 'flow',
    desc: '待處理／進行中 WIP／已完成三欄任務看板，適合敏捷開發與產線排程',
    sampleVisual: {
      type: 'kanban-board',
      heading: '即時工單 WIP 流量控管看板',
      columns: [
        { title: '待處理佇列', badge: '3', cards: [{ title: '批次韌體版本檢查', tag: 'BACKLOG' }] },
        { title: '進行中 WIP', badge: 'WIP 2/3', cards: [{ title: 'A2 線視覺瑕疵檢測', tag: 'IN PROGRESS', highlight: true }] },
        { title: '已驗證完成', badge: '28', cards: [{ title: '晨會自動化日報派送', tag: 'DONE' }] },
      ],
    },
  },
  {
    type: 'state-machine',
    label: '狀態機轉換護欄圖',
    category: 'flow',
    desc: '狀態節點＋條件中括號護欄箭頭，適合工作流狀態、重試機制與生命週期',
    sampleVisual: {
      type: 'state-machine',
      heading: '自動化任務安全狀態機',
      states: [
        { name: 'PENDING 待命', desc: '排入佇列', kind: 'initial' },
        { name: 'RUNNING 執行', desc: '沙盒隔離運算', kind: 'active' },
        { name: 'BACKOFF 重試', desc: '逾時自動退避', kind: 'warning' },
        { name: 'SUCCESS 完成', desc: '寫入不可變紀錄', kind: 'done' },
      ],
      transitions: [
        { fromIndex: 0, toIndex: 1, guard: '取得鎖定' },
        { fromIndex: 1, toIndex: 2, guard: 'API 逾時' },
        { fromIndex: 2, toIndex: 3, guard: '驗證通過' },
      ],
    },
  },
  {
    type: 'api-endpoint',
    label: 'API 請求與回應雙窗',
    category: 'tech',
    desc: '頂部路由狀態列＋左右 Request / Response JSON 對照，適合後端串接解說',
    sampleVisual: {
      type: 'api-endpoint',
      method: 'POST',
      endpoint: '/api/v1/episodes/visuals',
      statusText: '200 OK',
      latency: '5.5ms',
      requestLines: ['{', '  "beatId": "beat-01",', '  "visualType": "bar-chart"', '}'],
      responseLines: ['{', '  "ok": true,', '  "rebuiltTts": false', '}'],
    },
  },
  {
    type: 'db-schema',
    label: '資料表 PK/FK 關聯卡',
    category: 'tech',
    desc: '多張資料庫表格結構＋主鍵 PK／外鍵 FK 標章與關聯箭頭，適合資料建模',
    sampleVisual: {
      type: 'db-schema',
      heading: '核心主細表索引關聯設計',
      relationLabel: '1 : N 外鍵關聯',
      tables: [
        {
          tableName: 'production_lines',
          fields: [
            { name: 'line_id', dataType: 'UUID', keyKind: 'PK' },
            { name: 'plant_code', dataType: 'VARCHAR(16)', keyKind: 'NONE' },
          ],
        },
        {
          tableName: 'sensor_events',
          fields: [
            { name: 'event_id', dataType: 'BIGINT', keyKind: 'PK' },
            { name: 'line_id', dataType: 'UUID', keyKind: 'FK' },
            { name: 'payload', dataType: 'JSONB', keyKind: 'NONE' },
          ],
        },
      ],
    },
  },
  {
    type: 'architecture-layers',
    label: '橫向系統分層架構',
    category: 'tech',
    desc: '由上而下展示層／核心層／資料層水平模組堆疊，適合平台全景架構圖',
    sampleVisual: {
      type: 'architecture-layers',
      heading: '企業級智慧資料平台分層架構',
      layers: [
        { layerName: '決策展示層', badge: 'PRESENTATION', modules: ['電視牆看板', 'Web 工作台', '行動戰情室'] },
        { layerName: '中樞服務層', badge: 'CORE ENGINE', modules: ['權限閘道', 'AI 推論調度', '規則告警器'], highlight: true },
        { layerName: '資料底座層', badge: 'STORAGE', modules: ['PostgreSQL', 'Redis 快取', '物件儲存'] },
      ],
    },
  },
  {
    type: 'log-stream',
    label: '即時監控日誌滾動流',
    category: 'tech',
    desc: '深色終端機時間戳＋INFO/WARN/ERROR/OK 色標日誌流，適合除錯與監控實況',
    sampleVisual: {
      type: 'log-stream',
      windowTitle: 'cluster-watchdog.log',
      summaryBadge: 'AUTO-HEAL ON',
      logs: [
        { time: '10:02:11', level: 'INFO', message: '完成 24 個邊緣節點心跳健康檢查' },
        { time: '10:02:14', level: 'WARN', message: '節點 #07 記憶體使用率達 86% 預警線' },
        { time: '10:02:15', level: 'OK', message: '自動觸發負載分流，系統恢復平穩運行' },
      ],
    },
  },
  {
    type: 'fishbone-cause',
    label: '魚骨圖根因分析',
    category: 'structure',
    desc: '上下四大成因骨幹匯聚至右側問題魚頭，極適合故障復盤與異常根因拆解',
    sampleVisual: {
      type: 'fishbone-cause',
      effectTitle: '尖峰時段報表查詢逾時',
      categories: [
        { name: '資料庫層', causes: ['全表掃描未走索引', '讀寫共用同一實例'], icon: 'layers' },
        { name: 'API 設計', causes: ['一次回傳十萬筆明細'], icon: 'code' },
        { name: '前端輪詢', causes: ['每 2 秒重複拉取全量'], icon: 'laptop' },
        { name: '資源配置', causes: ['連線池上限過低'], icon: 'wrench' },
      ],
    },
  },
  {
    type: 'venn-diagram',
    label: '雙圓交集文氏圖',
    category: 'structure',
    desc: '左右雙圓動態靠攏聚焦中央黃金交集核心，適合跨領域定位與共通點分析',
    sampleVisual: {
      type: 'venn-diagram',
      heading: 'AI 工程化落地的黃金交集',
      leftCircle: { title: '領域專業知識', points: ['標準作業規範', '異常判斷經驗'] },
      rightCircle: { title: '自動化軟體工程', points: ['高可靠 API 管線', '權限與沙盒保護'] },
      overlapTitle: '高可靠企業 Agent',
      overlapDesc: '兼具專家準度與系統穩定度',
    },
  },
  {
    type: 'org-tree',
    label: '樹狀層級拆解圖',
    category: 'structure',
    desc: '頂層根節點正交分叉展開多個子系統卡片，適合組織分工與模組拆解',
    sampleVisual: {
      type: 'org-tree',
      rootTitle: '全自動化製片中樞',
      rootSub: 'Master Coordinator',
      childrenNodes: [
        { title: '多來源擷取器', sub: 'Ingestor', items: ['網頁與字幕提取', '文件圖片解析'] },
        { title: '視覺編排引擎', sub: 'Director', items: ['52 種積木選配', '嚴格去重校驗'], highlight: true },
        { title: '語音與渲染器', sub: 'Builder', items: ['離線 TTS 備援', '1080p MP4 輸出'] },
      ],
    },
  },
  {
    type: 'sankey-flow',
    label: '桑基分流比例圖',
    category: 'structure',
    desc: '依權重粗細繪製平滑分流寬帶，適合流量去向、能源分配與預算拆解',
    sampleVisual: {
      type: 'sankey-flow',
      heading: '每日十萬筆請求智慧分流佔比',
      sourceTitle: '總進入流量',
      sourceTotal: '100%',
      flows: [
        { targetTitle: '邊緣快取直接秒回', amountLabel: '68%', weight: 68, highlight: true },
        { targetTitle: '輕量本機模型處理', amountLabel: '24%', weight: 24 },
        { targetTitle: '深度推理叢集運算', amountLabel: '8%', weight: 8 },
      ],
    },
  },
  {
    type: 'warning-pitfall',
    label: '踩坑警報與正解卡',
    category: 'callout',
    desc: '上方紅框常見地雷＋下方綠框最佳實踐解法，適合技術避坑指南',
    sampleVisual: {
      type: 'warning-pitfall',
      heading: '資料庫連線設計常見地雷',
      pitfallTitle: '每次請求都重新建立資料庫連線',
      pitfallDesc: '高併發瞬間耗盡 Socket 資源，導致整個服務雪崩拒絕連線',
      fixTitle: '統一透過 Connection Pool 連線池複用',
      fixDesc: '限制最大活躍連線數並設定逾時回收，吞吐量立即提升 8 倍',
      tipBadge: 'BEST PRACTICE',
    },
  },
  {
    type: 'key-takeaways',
    label: '編號精華總結清單',
    category: 'callout',
    desc: '醒目 01/02/03 編號橫幅重點條列，極適合章節小結與片尾收斂回顧',
    sampleVisual: {
      type: 'key-takeaways',
      heading: '本集三大核心重點回顧',
      badge: 'KEY TAKEAWAYS',
      takeaways: [
        { title: '聲音先行鎖定節奏', desc: '先有配音毫秒數，再驅動動畫影格零誤差同步' },
        { title: '52 種動態積木零重複', desc: '豐富的圖表與架構版型讓長片依然保持新鮮感' },
        { title: '離線內網隨時可跑', desc: '內建本機模型與系統離線語音雙重備援' },
      ],
    },
  },
  {
    type: 'notification-feed',
    label: '即時推播通知堆疊',
    category: 'mockup',
    desc: '時間軸推播卡片逐一彈出＋緊急紅框告警高亮，適合呈現事件通知情境',
    sampleVisual: {
      type: 'notification-feed',
      heading: '跨平台異常告警推播實況',
      channelLabel: 'OPS ALERT CHANNEL',
      notifications: [
        { time: '剛剛', title: '爐溫偏移超標預警 (#B4)', body: '已自動觸發保護降載並同步派發檢修單', urgent: true, icon: 'alert' },
        { time: '2 分鐘前', title: '每小時批次備份完成', body: '快照雜湊校驗通過，耗時 1.8 秒', icon: 'check' },
        { time: '5 分鐘前', title: '新版本看板配置已生效', body: '全廠 12 面電視牆已完成無感熱更新', icon: 'zap' },
      ],
    },
  },
];

export const CATALOG_BY_TYPE: Record<VisualBlockType, VisualCatalogItem> = Object.fromEntries(
  VISUAL_CATALOG.map((item) => [item.type, item])
) as Record<VisualBlockType, VisualCatalogItem>;

/**
 * 0 Token 智慧欄位搬移器：
 * 在前端切換積木類型瞬間，自動從舊積木提取標題、副標與列點文字，無損帶入新積木結構中！
 */
export function convertVisualBlock(
  oldVis: VisualBlockSpec,
  targetType: VisualBlockType,
  narration: string
): VisualBlockSpec {
  if (oldVis.type === targetType) return oldVis;

  const anyVis = oldVis as Record<string, any>;
  const title: string =
    anyVis.headline ||
    anyVis.heading ||
    anyVis.title ||
    anyVis.pageTitle ||
    anyVis.appTitle ||
    anyVis.centerTitle ||
    anyVis.rootTitle ||
    anyVis.effectTitle ||
    anyVis.pitfallTitle ||
    anyVis.endpoint ||
    anyVis.windowTitle ||
    anyVis.quote?.slice(0, 20) ||
    narration.slice(0, 18) ||
    '核心重點解析';

  const sub: string =
    anyVis.subheadline ||
    anyVis.subtitle ||
    anyVis.centerSub ||
    anyVis.screenSubtitle ||
    anyVis.guardLabel ||
    '';

  const extractedItems: Array<{ title: string; desc: string; icon: IconName }> = [];

  if (Array.isArray(anyVis.items)) {
    for (const it of anyVis.items) {
      extractedItems.push({
        title: it.title || it.question || '重點項目',
        desc: it.desc || it.answer || '',
        icon: it.icon || 'zap',
      });
    }
  } else if (Array.isArray(anyVis.steps)) {
    for (const s of anyVis.steps) {
      extractedItems.push({ title: s.title || '步驟', desc: s.desc || '', icon: s.icon || 'zap' });
    }
  } else if (Array.isArray(anyVis.milestones)) {
    for (const m of anyVis.milestones) {
      extractedItems.push({ title: m.title || '階段', desc: m.desc || '', icon: m.icon || 'star' });
    }
  } else if (Array.isArray(anyVis.rules)) {
    for (const r of anyVis.rules) {
      extractedItems.push({ title: r.tag || '規則', desc: r.desc || '', icon: r.icon || 'star' });
    }
  } else if (Array.isArray(anyVis.stats)) {
    for (const st of anyVis.stats) {
      extractedItems.push({
        title: `${st.label || '指標'} ${st.value || ''}`.trim(),
        desc: st.trend || '',
        icon: st.icon || 'zap',
      });
    }
  } else if (Array.isArray(anyVis.bars)) {
    for (const b of anyVis.bars) {
      extractedItems.push({
        title: b.label || '項目',
        desc: `${b.value}${anyVis.unit || ''} ${b.sublabel || ''}`.trim(),
        icon: b.highlight ? 'check' : 'layers',
      });
    }
  } else if (Array.isArray(anyVis.rows)) {
    for (const r of anyVis.rows) {
      extractedItems.push({
        title: r.dimension || '維度',
        desc: `${r.leftText || ''} → ${r.rightText || ''}`,
        icon: 'check',
      });
    }
  } else if (anyVis.left && anyVis.right) {
    extractedItems.push({
      title: anyVis.left.title || '傳統做法',
      desc: anyVis.left.subtitle || '',
      icon: anyVis.left.icon || 'alert',
    });
    extractedItems.push({
      title: anyVis.right.title || '升級方案',
      desc: anyVis.right.subtitle || '',
      icon: anyVis.right.icon || 'check',
    });
  } else if (Array.isArray(anyVis.badges)) {
    for (const b of anyVis.badges) {
      extractedItems.push({ title: b.text || '重點', desc: '', icon: b.icon || 'star' });
    }
  } else if (Array.isArray(anyVis.branches)) {
    for (const b of anyVis.branches) {
      extractedItems.push({ title: b.title || '分支', desc: b.desc || '', icon: b.icon || 'star' });
    }
  } else if (Array.isArray(anyVis.points)) {
    for (const p of anyVis.points) {
      extractedItems.push({
        title: p.label || String(p),
        desc: typeof p.value === 'number' ? `${p.value}${anyVis.unit || ''}` : '',
        icon: p.highlight ? 'star' : 'zap',
      });
    }
  } else if (Array.isArray(anyVis.axes)) {
    for (const a of anyVis.axes) {
      extractedItems.push({ title: a.label || '維度', desc: `${a.score}`, icon: 'star' });
    }
  } else if (Array.isArray(anyVis.takeaways)) {
    for (const t of anyVis.takeaways) {
      extractedItems.push({ title: t.title || '重點', desc: t.desc || '', icon: 'check' });
    }
  } else if (Array.isArray(anyVis.previews)) {
    for (const p of anyVis.previews) {
      extractedItems.push({ title: p.title || '預告', desc: p.desc || '', icon: p.icon || 'star' });
    }
  } else if (Array.isArray(anyVis.nodes)) {
    for (const nd of anyVis.nodes) {
      extractedItems.push({ title: nd.title || '節點', desc: nd.desc || '', icon: nd.icon || 'zap' });
    }
  } else if (Array.isArray(anyVis.notifications)) {
    for (const nt of anyVis.notifications) {
      extractedItems.push({ title: nt.title || '通知', desc: nt.body || '', icon: nt.icon || 'zap' });
    }
  }

  const clauses = narration
    .split(/[，。！？；：]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  while (extractedItems.length < 4) {
    const idx = extractedItems.length;
    extractedItems.push({
      title: clauses[idx]?.slice(0, 14) || `關鍵重點 ${idx + 1}`,
      desc: clauses[idx + 1]?.slice(0, 24) || narration.slice(0, 24),
      icon: idx === 0 ? 'zap' : idx === 1 ? 'check' : 'star',
    });
  }

  switch (targetType) {
    case 'hero-orbit':
      return {
        type: 'hero-orbit',
        headline: title,
        subheadline: sub || clauses[0] || '',
        badges: extractedItems.slice(0, 2).map((x) => ({ text: x.title, icon: x.icon })),
      };
    case 'quote-callout':
      return {
        type: 'quote-callout',
        quote: narration,
        author: title,
        roleOrSource: sub,
        badge: 'KEY INSIGHT',
      };
    case 'comparison-split':
      return {
        type: 'comparison-split',
        heading: title,
        left: {
          tag: '舊做法',
          title: extractedItems[0].title,
          subtitle: extractedItems[0].desc || '傳統受限模式',
          icon: 'alert',
          highlight: false,
          statusType: 'negative',
        },
        right: {
          tag: '新方案',
          title: extractedItems[1].title,
          subtitle: extractedItems[1].desc || '高效升級架構',
          icon: 'check',
          highlight: true,
          statusType: 'positive',
        },
      };
    case 'before-after':
      return {
        type: 'before-after',
        heading: title,
        beforeTitle: extractedItems[0].title,
        beforePoints: [extractedItems[0].desc || '人工繁瑣耗時', '缺乏即時回饋閉環'],
        afterTitle: extractedItems[1].title,
        afterPoints: [extractedItems[1].desc || '自動化快速完成', extractedItems[2].desc || '穩定高擴充性'],
        impactBadge: '全面升級',
      };
    case 'mode-toggle':
      return {
        type: 'mode-toggle',
        windowTitle: title,
        leftLabel: extractedItems[0].title.slice(0, 12),
        rightLabel: extractedItems[1].title.slice(0, 12),
        leftDesc: extractedItems[0].desc || '切換前傳統狀態',
        rightDesc: extractedItems[1].desc || '切換後高效狀態',
        switchRatio: 0.38,
      };
    case 'checklist-table':
      return {
        type: 'checklist-table',
        leftHeader: '傳統方案',
        rightHeader: '新架構優勢',
        rows: extractedItems.slice(0, 3).map((x) => ({
          dimension: x.title.slice(0, 10),
          leftText: '受限／手動處理',
          rightText: x.desc || x.title,
        })),
      };
    case 'step-pipeline':
      return {
        type: 'step-pipeline',
        heading: title,
        steps: extractedItems.slice(0, 3).map((x, i) => ({
          stepNum: `0${i + 1}`,
          title: x.title,
          desc: x.desc || '關鍵執行環節',
          icon: x.icon,
        })),
      };
    case 'milestone-timeline':
      return {
        type: 'milestone-timeline',
        heading: title,
        milestones: extractedItems.slice(0, 3).map((x, i) => ({
          phase: `STAGE 0${i + 1}`,
          title: x.title,
          desc: x.desc || '階段推進重點',
          icon: x.icon,
        })),
      };
    case 'topology-flow':
      return {
        type: 'topology-flow',
        sources: [{ label: extractedItems[0].title, sublabel: extractedItems[0].desc, icon: extractedItems[0].icon }],
        hub: { label: title, sublabel: sub || '核心處理引擎', icon: 'cpu' },
        targets: [{ label: extractedItems[1].title, sublabel: extractedItems[1].desc, icon: extractedItems[1].icon }],
      };
    case 'funnel-flow':
      return {
        type: 'funnel-flow',
        heading: title,
        stages: extractedItems.slice(0, 3).map((x, i) => ({
          label: x.title,
          metric: `${100 - i * 35}%`,
          desc: x.desc || '層層精煉收斂',
        })),
      };
    case 'bar-chart':
      return {
        type: 'bar-chart',
        heading: title,
        unit: '%',
        bars: [
          { label: extractedItems[0].title, value: 38, sublabel: extractedItems[0].desc, highlight: false },
          { label: extractedItems[1].title, value: 92, sublabel: extractedItems[1].desc, highlight: true },
        ],
      };
    case 'stat-counter':
      return {
        type: 'stat-counter',
        heading: title,
        stats: extractedItems.slice(0, 3).map((x, i) => ({
          value: i === 0 ? '3.5x' : i === 1 ? '99%' : '100%',
          label: x.title,
          trend: x.desc || '↑ 關鍵指標',
          icon: x.icon,
          highlight: i === 0,
        })),
      };
    case 'donut-chart':
      return {
        type: 'donut-chart',
        heading: title,
        centerValue: '80%',
        centerLabel: '核心佔比',
        segments: [
          { label: extractedItems[0].title, value: 80, desc: extractedItems[0].desc, highlight: true },
          { label: extractedItems[1].title, value: 20, desc: extractedItems[1].desc, highlight: false },
        ],
      };
    case 'code-diff':
      return {
        type: 'code-diff',
        windowTitle: 'config.ts',
        language: 'Code',
        lines: [
          { kind: 'remove', code: `// 舊設定：${extractedItems[0].title}` },
          { kind: 'add', code: `// 新架構：${extractedItems[1].title}` },
          { kind: 'context', code: `// 目標：${title}` },
        ],
      };
    case 'sequence-diagram':
      return {
        type: 'sequence-diagram',
        heading: title,
        actors: [extractedItems[0].title.slice(0, 10), '核心中樞', extractedItems[1].title.slice(0, 10)],
        messages: [
          { fromIndex: 0, toIndex: 1, label: '1. 發起請求與參數', style: 'solid' },
          { fromIndex: 1, toIndex: 2, label: '2. 執行核心處理', style: 'solid' },
          { fromIndex: 2, toIndex: 0, label: '3. 回傳即時結果', style: 'dashed' },
        ],
      };
    case 'file-tree':
      return {
        type: 'file-tree',
        windowTitle: 'workspace/',
        entries: [
          { path: 'src/', depth: 0, isFolder: true },
          { path: extractedItems[0].title.slice(0, 18), depth: 1, highlight: true, note: '重點模組' },
          { path: extractedItems[1].title.slice(0, 18), depth: 1, note: '輔助模組' },
        ],
        calloutTitle: title,
        calloutDesc: sub || narration.slice(0, 40),
      };
    case 'system-prompt':
      return {
        type: 'system-prompt',
        windowTitle: title,
        roleTitle: extractedItems[0].title,
        guardLabel: sub || narration.slice(0, 26),
        guardIcon: 'shield',
        pills: [
          { label: extractedItems[0].title, allowed: true },
          { label: extractedItems[1].title, allowed: true },
          { label: '禁止未授權高風險操作', allowed: false },
        ],
      };
    case 'sandbox-diagram':
      return {
        type: 'sandbox-diagram',
        externalLabel: extractedItems[0].title,
        sandboxLabel: title,
        windowTitle: extractedItems[1].title,
        blockedText: sub || '安全邊界保護中',
      };
    case 'feature-grid':
      return {
        type: 'feature-grid',
        heading: title,
        items: extractedItems.slice(0, 3).map((x) => ({
          title: x.title,
          desc: x.desc || narration.slice(0, 24),
          icon: x.icon,
        })),
      };
    case 'prompt-template':
      return {
        type: 'prompt-template',
        windowTitle: title,
        headerBadge: 'KEY POINTS',
        rules: extractedItems.slice(0, 3).map((x) => ({
          tag: x.title,
          desc: x.desc || narration.slice(0, 26),
          icon: x.icon,
        })),
      };
    case 'faq-cards':
      return {
        type: 'faq-cards',
        heading: title,
        items: [
          { question: `${extractedItems[0].title}？`, answer: extractedItems[0].desc || narration.slice(0, 40) },
          { question: `${extractedItems[1].title}？`, answer: extractedItems[1].desc || title },
        ],
      };
    case 'hex-swarm':
      return {
        type: 'hex-swarm',
        centerLabel: title.slice(0, 8),
        workerLabels: [
          extractedItems[0].title.slice(0, 8),
          extractedItems[1].title.slice(0, 8),
          extractedItems[2].title.slice(0, 8),
          extractedItems[3].title.slice(0, 8),
          '品質驗證',
          '即時同步',
        ],
        title,
        subtitle: sub || narration.slice(0, 28),
      };
    case 'mind-map':
      return {
        type: 'mind-map',
        centerTitle: title.slice(0, 12),
        centerSub: sub.slice(0, 16),
        branches: extractedItems.slice(0, 4).map((x) => ({
          title: x.title,
          desc: x.desc,
          icon: x.icon,
        })),
      };
    case 'pyramid-layers':
      return {
        type: 'pyramid-layers',
        heading: title,
        layers: extractedItems.slice(0, 3).map((x, i) => ({
          levelLabel: `L${3 - i}`,
          title: x.title,
          desc: x.desc || '架構關鍵分層',
        })),
      };
    case 'chat-bubbles':
      return {
        type: 'chat-bubbles',
        windowTitle: title,
        messages: [
          { sender: 'user', text: `關於「${title}」的核心重點是什麼？` },
          { sender: 'ai', tag: extractedItems[0].title, text: narration.slice(0, 52) },
        ],
      };
    case 'browser-mockup':
      return {
        type: 'browser-mockup',
        url: 'https://dashboard.studio.local/view',
        pageTitle: title,
        statusBadge: 'LIVE',
        cards: extractedItems.slice(0, 3).map((x, i) => ({
          label: x.title,
          value: `0${i + 1}`,
          desc: x.desc,
          icon: x.icon,
        })),
      };
    case 'phone-mockup':
      return {
        type: 'phone-mockup',
        appTitle: title.slice(0, 12),
        screenSubtitle: sub || '行動端即時檢視',
        screenItems: extractedItems.slice(0, 3).map((x) => ({
          title: x.title.slice(0, 10),
          status: '就緒',
          icon: x.icon,
        })),
        sidePoints: extractedItems.slice(0, 2).map((x) => ({
          title: x.title,
          desc: x.desc || narration.slice(0, 28),
        })),
      };
    case 'chapter-spotlight':
      return {
        type: 'chapter-spotlight',
        chapterNum: '01',
        kicker: 'CHAPTER FOCUS',
        title,
        subtitle: sub || clauses[0] || narration.slice(0, 26),
        tags: extractedItems.slice(0, 3).map((x) => x.title.slice(0, 10)),
      };
    case 'split-headline':
      return {
        type: 'split-headline',
        kicker: 'KEY OVERVIEW',
        headline: title,
        subheadline: sub || narration.slice(0, 34),
        previews: extractedItems.slice(0, 3).map((x) => ({
          title: x.title,
          desc: x.desc || '關鍵環節解析',
          icon: x.icon,
        })),
      };
    case 'line-trend':
      return {
        type: 'line-trend',
        heading: title,
        unit: '%',
        points: extractedItems.slice(0, 4).map((x, i, arr) => ({
          label: x.title.slice(0, 8),
          value: 45 + i * 16,
          highlight: i === arr.length - 1,
        })),
      };
    case 'radar-chart':
      return {
        type: 'radar-chart',
        heading: title,
        seriesName: '升級架構',
        baselineName: '傳統基準',
        axes: [
          ...extractedItems.slice(0, 4).map((x, i) => ({
            label: x.title.slice(0, 8),
            score: 86 + (i % 3) * 4,
            baseline: 42 + i * 4,
          })),
          { label: '整體穩定度', score: 94, baseline: 48 },
        ],
      };
    case 'gauge-meter':
      return {
        type: 'gauge-meter',
        heading: title,
        value: 94.5,
        maxValue: 100,
        unit: '%',
        statusLabel: sub || '● 指標表現優異',
        subMetrics: extractedItems.slice(0, 3).map((x, i) => ({
          label: x.title,
          value: x.desc.slice(0, 10) || `${92 + i * 3}%`,
        })),
      };
    case 'waterfall-chart':
      return {
        type: 'waterfall-chart',
        heading: title,
        unit: '',
        steps: [
          { label: extractedItems[0].title.slice(0, 8), delta: 100, isTotal: true },
          { label: extractedItems[1].title.slice(0, 8), delta: -35 },
          { label: extractedItems[2].title.slice(0, 8), delta: -25 },
          { label: '優化結果', delta: 40, isTotal: true },
        ],
      };
    case 'heatmap-grid':
      return {
        type: 'heatmap-grid',
        heading: title,
        colHeaders: ['維度 A', '維度 B', '維度 C', '維度 D'],
        rows: extractedItems.slice(0, 3).map((x, rIdx) => ({
          rowLabel: x.title.slice(0, 10),
          cells: [78 + rIdx * 6, 88 + rIdx * 4, 84 + rIdx * 5, 92 + rIdx * 3],
        })),
      };
    case 'quadrant-matrix':
      return {
        type: 'quadrant-matrix',
        heading: title,
        xAxisLeft: '導入成本高',
        xAxisRight: '導入速度快',
        yAxisBottom: '影響範圍小',
        yAxisTop: '核心效益高',
        quadrantLabels: ['策略長線區', '黃金優先象限', '觀察評估區', '快速迭代區'],
        items: extractedItems.slice(0, 3).map((x, i, arr) => ({
          label: x.title.slice(0, 10),
          x: i === arr.length - 1 ? 80 : 28 + i * 34,
          y: i === arr.length - 1 ? 82 : 34 + i * 24,
          highlight: i === arr.length - 1,
        })),
      };
    case 'pros-cons':
      return {
        type: 'pros-cons',
        heading: title,
        prosTitle: '核心優勢 (Pros)',
        pros: [extractedItems[0].title, extractedItems[1].title],
        consTitle: '注意事項 (Cons)',
        cons: [extractedItems[2].title, extractedItems[3].title],
        verdict: sub || narration.slice(0, 28),
      };
    case 'three-tier-cards':
      return {
        type: 'three-tier-cards',
        heading: title,
        tiers: [
          { tag: 'BASIC', title: extractedItems[0].title, metric: '基礎層', points: [extractedItems[0].desc || '快速啟用'] },
          { tag: 'RECOMMENDED', title: extractedItems[1].title, metric: '主力層', points: [extractedItems[1].desc || '核心推薦方案', sub || '高擴充彈性'], featured: true },
          { tag: 'PRO', title: extractedItems[2].title, metric: '進階層', points: [extractedItems[2].desc || '完整防護治理'] },
        ],
      };
    case 'swimlane-board':
      return {
        type: 'swimlane-board',
        heading: title,
        lanes: extractedItems.slice(0, 3).map((x) => ({
          actor: x.title.slice(0, 10),
          icon: x.icon,
          steps: [x.desc || '接收輸入請求', '完成處理並交接'],
        })),
      };
    case 'loop-flywheel':
      return {
        type: 'loop-flywheel',
        centerTitle: title.slice(0, 10),
        centerSub: sub.slice(0, 16) || '持續正向強化閉環',
        nodes: extractedItems.slice(0, 4).map((x) => ({
          title: x.title.slice(0, 10),
          desc: x.desc.slice(0, 16) || '推進下一階段',
          icon: x.icon,
        })),
      };
    case 'kanban-board':
      return {
        type: 'kanban-board',
        heading: title,
        columns: [
          { title: '待處理佇列', badge: '2', cards: [{ title: extractedItems[0].title, tag: 'QUEUE' }] },
          { title: '進行中 WIP', badge: 'ACTIVE', cards: [{ title: extractedItems[1].title, tag: 'RUNNING', highlight: true }] },
          { title: '已完成交付', badge: 'DONE', cards: [{ title: extractedItems[2].title, tag: 'VERIFIED' }] },
        ],
      };
    case 'state-machine':
      return {
        type: 'state-machine',
        heading: title,
        states: [
          { name: extractedItems[0].title.slice(0, 10), desc: '初始狀態', kind: 'initial' },
          { name: extractedItems[1].title.slice(0, 10), desc: '核心執行', kind: 'active' },
          { name: extractedItems[2].title.slice(0, 10), desc: '驗證完成', kind: 'done' },
        ],
        transitions: [
          { fromIndex: 0, toIndex: 1, guard: '觸發條件' },
          { fromIndex: 1, toIndex: 2, guard: '校驗通過' },
        ],
      };
    case 'api-endpoint':
      return {
        type: 'api-endpoint',
        method: 'POST',
        endpoint: '/api/v1/execute',
        statusText: '200 OK',
        latency: '14ms',
        requestLines: ['{', `  "topic": "${title.slice(0, 14)}",`, `  "action": "${extractedItems[0].title.slice(0, 12)}"`, '}'],
        responseLines: ['{', '  "ok": true,', `  "result": "${extractedItems[1].title.slice(0, 14)}"`, '}'],
      };
    case 'db-schema':
      return {
        type: 'db-schema',
        heading: title,
        relationLabel: '1 : N 關聯',
        tables: [
          {
            tableName: 'main_records',
            fields: [
              { name: 'id', dataType: 'UUID', keyKind: 'PK' },
              { name: 'name', dataType: 'VARCHAR', keyKind: 'NONE' },
            ],
          },
          {
            tableName: 'detail_logs',
            fields: [
              { name: 'log_id', dataType: 'BIGINT', keyKind: 'PK' },
              { name: 'record_id', dataType: 'UUID', keyKind: 'FK' },
              { name: 'payload', dataType: 'JSONB', keyKind: 'NONE' },
            ],
          },
        ],
      };
    case 'architecture-layers':
      return {
        type: 'architecture-layers',
        heading: title,
        layers: extractedItems.slice(0, 3).map((x, i) => ({
          layerName: x.title.slice(0, 10),
          badge: `LAYER ${i + 1}`,
          modules: [x.desc.slice(0, 10) || '核心模組 A', '協作模組 B'],
          highlight: i === 1,
        })),
      };
    case 'log-stream':
      return {
        type: 'log-stream',
        windowTitle: `${title.slice(0, 14)}.log`,
        summaryBadge: 'LIVE MONITOR',
        logs: [
          { time: '10:00:01', level: 'INFO', message: extractedItems[0].title },
          { time: '10:00:03', level: 'WARN', message: extractedItems[1].title },
          { time: '10:00:04', level: 'OK', message: extractedItems[2].title },
        ],
      };
    case 'fishbone-cause':
      return {
        type: 'fishbone-cause',
        effectTitle: title,
        categories: extractedItems.slice(0, 4).map((x) => ({
          name: x.title.slice(0, 10),
          causes: [x.desc || '關鍵影響成因'],
          icon: x.icon,
        })),
      };
    case 'venn-diagram':
      return {
        type: 'venn-diagram',
        heading: title,
        leftCircle: { title: extractedItems[0].title, points: [extractedItems[0].desc || '核心能力 A'] },
        rightCircle: { title: extractedItems[1].title, points: [extractedItems[1].desc || '核心能力 B'] },
        overlapTitle: sub.slice(0, 12) || '最佳協同效益',
        overlapDesc: extractedItems[2].title,
      };
    case 'org-tree':
      return {
        type: 'org-tree',
        rootTitle: title,
        rootSub: sub.slice(0, 20) || 'System Hierarchy',
        childrenNodes: extractedItems.slice(0, 3).map((x, i) => ({
          title: x.title,
          sub: `Module 0${i + 1}`,
          items: [x.desc || '核心職責項目'],
          highlight: i === 1,
        })),
      };
    case 'sankey-flow':
      return {
        type: 'sankey-flow',
        heading: title,
        sourceTitle: '總輸入規模',
        sourceTotal: '100%',
        flows: [
          { targetTitle: extractedItems[0].title, amountLabel: '60%', weight: 60, highlight: true },
          { targetTitle: extractedItems[1].title, amountLabel: '25%', weight: 25 },
          { targetTitle: extractedItems[2].title, amountLabel: '15%', weight: 15 },
        ],
      };
    case 'warning-pitfall':
      return {
        type: 'warning-pitfall',
        heading: title,
        pitfallTitle: extractedItems[0].title,
        pitfallDesc: extractedItems[0].desc || '容易引發效能瓶頸或維護風險的舊做法',
        fixTitle: extractedItems[1].title,
        fixDesc: extractedItems[1].desc || narration.slice(0, 36),
        tipBadge: 'BEST PRACTICE',
      };
    case 'key-takeaways':
      return {
        type: 'key-takeaways',
        heading: title,
        badge: 'KEY TAKEAWAYS',
        takeaways: extractedItems.slice(0, 3).map((x) => ({
          title: x.title,
          desc: x.desc || narration.slice(0, 28),
        })),
      };
    case 'notification-feed':
      return {
        type: 'notification-feed',
        heading: title,
        channelLabel: 'LIVE ALERTS',
        notifications: extractedItems.slice(0, 3).map((x, i) => ({
          time: i === 0 ? '剛剛' : `${i * 2} 分鐘前`,
          title: x.title,
          body: x.desc || narration.slice(0, 26),
          urgent: i === 0,
          icon: x.icon,
        })),
      };
  }
}
