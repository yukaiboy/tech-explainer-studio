import { EpisodeScriptInput, ScriptBeatInput } from '../../src/types/episode';

/**
 * 產生 6 幕「功能教學標準骨架」分鏡清單：
 * ① 破題開場 -> ② 介面區域 ①②③ 導覽 -> ③ 滑鼠點擊操作 -> ④ 多步驟截圖輪播 -> ⑤ 避坑提醒 -> ⑥ 精華總結
 */
export function buildTutorialSkeletonBeats(
  topicTitle: string,
  existingIds: string[] = []
): ScriptBeatInput[] {
  const cleanTopic = topicTitle.trim() || '系統功能教學';
  const used = new Set(existingIds);
  let seq = 1;
  const nextId = () => {
    while (used.has(`beat-${String(seq).padStart(2, '0')}`)) {
      seq += 1;
    }
    const id = `beat-${String(seq).padStart(2, '0')}`;
    used.add(id);
    seq += 1;
    return id;
  };

  return [
    {
      id: nextId(),
      chapter: {
        badgeText: '1',
        title: '核心破題',
        bgPattern: 'grid',
      },
      narration: `今天帶大家快速上手「${cleanTopic}」，用最直覺的方式掌握核心操作流程。`,
      subtitleLines: [`今天帶大家快速上手「${cleanTopic}」`, '用最直覺的方式掌握核心操作流程'],
      highlights: [cleanTopic, '核心操作流程'],
      sfx: 'whoosh',
      transition: 'zoom-in',
      visual: {
        type: 'big-word-impact',
        kicker: 'FEATURE TUTORIAL',
        word: cleanTopic.slice(0, 10),
        watermark: 'TUTORIAL',
        subline: '三分鐘掌握介面重點、實際操作與常見避坑指南',
        badge: '實戰教學',
      },
    },
    {
      id: nextId(),
      narration: '首先先看整體畫面配置，我們把最重要的操作區域標註為一、二、三三個核心區塊。',
      subtitleLines: ['首先先看整體畫面配置，把重點標註為三個核心區塊'],
      highlights: ['整體畫面配置', '三個核心區塊'],
      sfx: 'pop',
      transition: 'wipe-right',
      visual: {
        type: 'image-callout-pins',
        heading: `${cleanTopic}：介面重點總覽`,
        imagePath: '__demo__',
        caption: '可於右側編輯器上傳或 Ctrl+V 貼上實際截圖，並拖曳 ①②③ 圓點調整位置',
        frameStyle: 'macos',
        pins: [
          { label: '輸入與參數區', desc: '設定基礎參數或匯入所需素材', x: 20, y: 48 },
          { label: '核心執行引擎', desc: '觸發主要功能處理與即時運算', x: 50, y: 48 },
          { label: '成果預覽與匯出', desc: '檢視輸出結果並一鍵存檔', x: 80, y: 48 },
        ],
      },
    },
    {
      id: nextId(),
      narration: '接著實際操作給你看，只要移動滑鼠點選這個主要按鈕，就能搭配快捷鍵快速完成動作。',
      subtitleLines: ['只要移動滑鼠點選主要按鈕，搭配快捷鍵就能快速完成'],
      highlights: ['點選主要按鈕', '快捷鍵'],
      sfx: 'whoosh',
      transition: 'slide-left',
      visual: {
        type: 'image-cursor-walkthrough',
        heading: '實際操作點擊示範',
        imagePath: '__demo__',
        caption: '點選或拖曳下方畫布可設定游標移動與點擊座標',
        zoomOnAction: false,
        frameStyle: 'macos',
        steps: [
          {
            label: '點選目標功能按鈕',
            desc: '觸發核心操作視窗',
            x: 35,
            y: 48,
            action: 'click',
            shortcutKey: 'Ctrl + V',
          },
          {
            label: '確認執行結果',
            desc: '檢查狀態燈號與輸出提示',
            x: 72,
            y: 48,
            action: 'hover',
          },
        ],
      },
    },
    {
      id: nextId(),
      chapter: {
        badgeText: '2',
        title: '進階步驟',
        bgPattern: 'dots',
      },
      narration: '完整的操作流程可以拆成三個連續步驟，依序執行就能確保每次輸出都穩定不漏掉細節。',
      subtitleLines: ['完整流程拆成三個連續步驟，確保每次輸出穩定不遺漏'],
      highlights: ['三個連續步驟', '穩定'],
      sfx: 'pop',
      transition: 'iris-reveal',
      visual: {
        type: 'image-sequence-steps',
        heading: '連續操作三步驟演進',
        frameStyle: 'macos',
        steps: [
          { imagePath: '__demo__', stepTitle: '準備輸入', caption: '步驟 01：匯入來源資料或截圖' },
          { imagePath: '__demo__', stepTitle: '參數微調', caption: '步驟 02：確認欄位與排版設定' },
          { imagePath: '__demo__', stepTitle: '一鍵完成', caption: '步驟 03：驗證並匯出最終成品' },
        ],
      },
    },
    {
      id: nextId(),
      narration: '操作時特別注意這一點，千萬不要忽略前置檢查，否則容易在輸出階段發生錯誤。',
      subtitleLines: ['操作時請注意前置檢查，避免在輸出階段發生錯誤'],
      highlights: ['前置檢查', '避免錯誤'],
      sfx: 'whoosh',
      transition: 'flip-3d',
      visual: {
        type: 'glitch-alert-text',
        tag: 'WARNING',
        headline: '別忘了先確認前置設定再匯出',
        subline: '可替換為你這套工具最常見的踩坑提醒與解法',
        severity: 'danger',
      },
    },
    {
      id: nextId(),
      narration: `以上就是「${cleanTopic}」的完整教學，把三個步驟記起來就能輕鬆上手，感謝收看，我們下次見！`,
      subtitleLines: [`以上就是「${cleanTopic}」的完整教學，感謝收看，我們下次見！`],
      highlights: [cleanTopic, '感謝收看'],
      sfx: 'chime',
      transition: 'fade',
      visual: {
        type: 'key-takeaways',
        heading: `${cleanTopic} · 三大重點回顧`,
        badge: 'SUMMARY',
        takeaways: [
          { title: '先掌握介面區塊', desc: '透過編號標註快速定位常用功能區域' },
          { title: '善用快捷操作', desc: '滑鼠點擊搭配快捷鍵大幅縮短作業時間' },
          { title: '遵守前置檢查', desc: '輸出前核對設定，確保成品一次到位' },
        ],
      },
    },
  ];
}

export function buildTutorialSkeletonScript(
  episodeId: string,
  title: string
): EpisodeScriptInput {
  return {
    episodeId,
    title: title.trim() || '功能教學影片',
    voice: 'zh-TW-HsiaoChenNeural',
    rate: '+10%',
    fps: 30,
    beats: buildTutorialSkeletonBeats(title),
  };
}
