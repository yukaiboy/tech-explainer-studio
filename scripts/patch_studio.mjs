import fs from 'node:fs';
import path from 'node:path';

// 修復 Remotion Studio 在 Windows 中文輸入法（IME）或瀏覽器自動填入時 e.key 為 undefined 導致的崩潰
const targets = [
  path.join(
    process.cwd(),
    'node_modules',
    '@remotion',
    'studio',
    'dist',
    'helpers',
    'use-keybinding.js'
  ),
  path.join(
    process.cwd(),
    'node_modules',
    '@remotion',
    'studio',
    'dist',
    'esm',
    'helpers',
    'use-keybinding.js'
  ),
];

let patchedCount = 0;
for (const targetFile of targets) {
  if (fs.existsSync(targetFile)) {
    let src = fs.readFileSync(targetFile, 'utf8');
    // 先還原可能重複嵌套的舊修補字串，再寫入乾淨且冪等的防護寫法
    src = src.replace(
      /\(typeof e\.key === 'string' \? \(typeof e\.key === 'string' \? e\.key\.toLowerCase\(\) : ''\) : ''\)/g,
      "String(e.key ?? '').toLowerCase()"
    );
    src = src.replace(
      /\(typeof e\.key === 'string' \? e\.key\.toLowerCase\(\) : ''\)/g,
      "String(e.key ?? '').toLowerCase()"
    );
    if (src.includes('e.key.toLowerCase()')) {
      src = src.replaceAll('e.key.toLowerCase()', "String(e.key ?? '').toLowerCase()");
    }
    fs.writeFileSync(targetFile, src, 'utf8');
    patchedCount++;
  }
}

if (patchedCount > 0) {
  console.log(`[patch_studio] 已確認 ${patchedCount} 個 Studio 按鍵監聽檔案具備中文輸入法防護。`);
}

// 清除 webpack 快取確保重啟 Studio 立即載入修補後程式碼
const cacheDir = path.join(process.cwd(), 'node_modules', '.cache');
if (fs.existsSync(cacheDir)) {
  fs.rmSync(cacheDir, { recursive: true, force: true });
}
