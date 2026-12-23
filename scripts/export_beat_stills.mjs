/**
 * 批次擷取 Remotion Composition 多個指定影格為 1920x1080 PNG
 * 只執行一次 bundle()，避免逐頁重編譯，供 PPTX 匯出器使用。
 *
 * 用法：node scripts/export_beat_stills.mjs --manifest <manifest.json>
 * manifest.json 格式：
 * {
 *   "compositionId": "StudioGuideHtmlEpisode",
 *   "inputProps": { "themeName": "...", "showSubtitles": false, ... },
 *   "tasks": [ { "frame": 120, "output": "C:/.../beat-00.png" }, ... ]
 * }
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--manifest' && argv[i + 1]) {
      args.manifest = argv[i + 1];
      i += 1;
    }
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.manifest || !fs.existsSync(args.manifest)) {
    console.error('[export_beat_stills] 找不到 manifest 檔案');
    process.exit(2);
  }
  const manifest = JSON.parse(fs.readFileSync(args.manifest, 'utf-8'));
  const compositionId = String(manifest.compositionId || '').trim();
  const inputProps = manifest.inputProps && typeof manifest.inputProps === 'object' ? manifest.inputProps : {};
  const tasks = Array.isArray(manifest.tasks) ? manifest.tasks : [];

  if (!compositionId || tasks.length === 0) {
    console.error('[export_beat_stills] manifest 缺少 compositionId 或 tasks');
    process.exit(2);
  }

  console.log(`PROGRESS 0/${tasks.length} 正在打包 Remotion 專案...`);
  const entryPoint = path.resolve(projectRoot, 'src', 'index.ts');
  const publicDir = path.resolve(projectRoot, 'public');
  const serveUrl = await bundle({
    entryPoint,
    publicDir,
  });

  const composition = await selectComposition({
    serveUrl,
    id: compositionId,
    inputProps,
  });

  const maxFrame = Math.max(0, (composition.durationInFrames || 1) - 1);
  let completed = 0;
  for (const item of tasks) {
    const targetFrame = Math.max(0, Math.min(maxFrame, Math.round(Number(item.frame) || 0)));
    const outPath = path.resolve(String(item.output));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    await renderStill({
      composition,
      serveUrl,
      output: outPath,
      frame: targetFrame,
      inputProps,
      imageFormat: 'png',
    });
    completed += 1;
    console.log(`PROGRESS ${completed}/${tasks.length} 已擷取第 ${completed} / ${tasks.length} 頁影格`);
  }

  console.log(`DONE ${completed}/${tasks.length}`);
}

main().catch((err) => {
  console.error('[export_beat_stills] 發生錯誤:', err && err.stack ? err.stack : String(err));
  process.exit(1);
});
