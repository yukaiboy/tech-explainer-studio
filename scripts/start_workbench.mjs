import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const isWin = process.platform === 'win32';
const shouldOpenBrowser = process.argv.includes('--open');

const pyBin = isWin
  ? path.join(root, '.venv', 'Scripts', 'python.exe')
  : path.join(root, '.venv', 'bin', 'python');
const npxBin = isWin ? 'npx.cmd' : 'npx';

const UI_PORT = 4320;
const API_PORT = 4321;
const UI_URL = `http://localhost:${UI_PORT}`;

function checkUrlReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

function openBrowser(url) {
  if (isWin) {
    spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
  } else {
    spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  }
}

async function main() {
  const [apiAlreadyUp, uiAlreadyUp] = await Promise.all([
    checkUrlReady(`http://127.0.0.1:${API_PORT}/api/health`),
    checkUrlReady(UI_URL),
  ]);

  if (apiAlreadyUp && uiAlreadyUp) {
    console.log(`✅ 製片工作台已在背景運行中：${UI_URL}`);
    if (shouldOpenBrowser) {
      openBrowser(UI_URL);
    }
    return;
  }

  console.log(`🚀 正在啟動 Tech Explainer 製片工作台（API: ${API_PORT} / Web UI: ${UI_PORT}）...`);

  const children = [];

  if (!apiAlreadyUp) {
    const apiProc = spawn(pyBin, ['-m', 'workbench.server.app'], {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, WORKBENCH_API_PORT: String(API_PORT) },
    });
    children.push(apiProc);
  } else {
    console.log(`ℹ️ 後端 API (${API_PORT}) 已在運行，直接複用。`);
  }

  if (!uiAlreadyUp) {
    const uiProc = spawn(npxBin, ['vite', '--port', String(UI_PORT), '--strictPort'], {
      cwd: root,
      stdio: 'inherit',
      shell: isWin,
    });
    children.push(uiProc);
  } else {
    console.log(`ℹ️ 前端介面 (${UI_PORT}) 已在運行，直接複用。`);
  }

  if (shouldOpenBrowser) {
    for (let i = 0; i < 25; i++) {
      await new Promise((r) => setTimeout(r, 350));
      const ready = await checkUrlReady(UI_URL);
      if (ready) {
        console.log(`🌐 正在開啟瀏覽器：${UI_URL}`);
        openBrowser(UI_URL);
        break;
      }
    }
  }

  const shutdown = () => {
    for (const c of children) {
      try {
        c.kill();
      } catch {
        // ignore
      }
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
