import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPluginAssetDir = path.resolve(
  'C:/Users/yukai/.gemini/config/plugins/explainer-workbench/assets'
);

const result = await esbuild.build({
  entryPoints: [path.join(__dirname, 'client.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2022'],
  write: false,
});

const jsCode = result.outputFiles[0].text;

const html = `<!doctype html>
<html lang="zh-TW">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Tech Explainer 製片台</title>
<style>
  :root {
    --bg: #0e0a07;
    --card: #1b130e;
    --border: rgba(255, 175, 80, 0.2);
    --accent: #ff9800;
    --accent-bright: #ffb74d;
    --txt: #fffdf9;
    --muted: #a39384;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 12px;
    background: var(--bg);
    color: var(--txt);
    font-family: var(--font-sans, 'Microsoft JhengHei UI', system-ui, sans-serif);
    font-size: 12.5px;
  }
  #app-root { display: flex; flex-direction: column; gap: 10px; }
  .hdr { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .hdr-title { display: flex; flex-direction: column; gap: 2px; }
  .badge { font-weight: 800; font-size: 14px; color: var(--accent-bright); }
  .sub { font-size: 11px; color: var(--muted); }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 11px;
    padding: 10px;
  }
  .card-accent { border-color: rgba(255, 167, 38, 0.45); }
  .sec-label { font-weight: 700; font-size: 12px; margin-bottom: 7px; color: #f3eadf; }
  .row { display: flex; gap: 6px; align-items: center; }
  .inp {
    width: 100%;
    background: rgba(0, 0, 0, 0.42);
    border: 1px solid var(--border);
    border-radius: 8px;
    color: var(--txt);
    padding: 7px 9px;
    font-size: 12.5px;
    font-family: inherit;
    outline: none;
  }
  .inp:focus { border-color: var(--accent); }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 6px 10px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.05);
    color: var(--txt);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn:hover { border-color: var(--accent-bright); }
  .btn-outline { border-color: rgba(255, 167, 38, 0.5); color: var(--accent-bright); }
  .btn-primary {
    background: linear-gradient(135deg, #ff9800, #f57c00);
    color: #190f05;
    border-color: #ffb74d;
    font-weight: 800;
  }
  .pills { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
  .pill {
    padding: 4px 9px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: rgba(255,255,255,0.03);
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
  }
  .pill.active {
    background: rgba(255, 152, 0, 0.18);
    border-color: var(--accent);
    color: var(--accent-bright);
  }
  .src-list { display: flex; flex-direction: column; gap: 5px; margin-top: 8px; }
  .src-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 7px;
    background: rgba(255,255,255,0.03);
  }
  .src-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; font-size: 11.5px; }
  .del-btn {
    border: none;
    background: transparent;
    color: #ff6b85;
    cursor: pointer;
    font-size: 15px;
    line-height: 1;
    padding: 0 4px;
  }
  .ep-row {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 5px 4px;
    border-top: 1px solid rgba(255,255,255,0.05);
    font-size: 11.5px;
  }
  .ep-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
  .ep-meta { color: var(--muted); white-space: nowrap; }
  .banner {
    padding: 7px 10px;
    border-radius: 8px;
    font-size: 11.5px;
  }
  .banner-busy { background: rgba(255, 152, 0, 0.16); color: var(--accent-bright); }
  .banner-info { background: rgba(74, 222, 128, 0.12); color: #86efac; }
</style>
</head>
<body>
  <div id="app-root"></div>
  <script>${jsCode}</script>
</body>
</html>`;

fs.mkdirSync(outPluginAssetDir, { recursive: true });
const targetHtml = path.join(outPluginAssetDir, 'app.html');
fs.writeFileSync(targetHtml, html, 'utf8');
console.log(`[build_mcp_app] 已打包單一檔案 MCP App (${(html.length / 1024).toFixed(1)} KB) -> ${targetHtml}`);
