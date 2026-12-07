import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';

const root = process.cwd();
const isWin = process.platform === 'win32';
const shouldOpenBrowser = process.argv.includes('--open');

const pyBin = isWin
  ? path.join(root, '.venv', 'Scripts', 'python.exe')
  : path.join(root, '.venv', 'bin', 'python');
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');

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
    req.setTimeout(3000, () => {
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

/** 啟動前先強制清除佔用 4320 / 4321 的舊行程（含 Uvicorn reloader 子樹），避免卡住或連到舊進程 */
function killPreviousListeners(ports) {
  const pids = new Set();

  if (isWin) {
    const res = spawnSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' });
    const lines = (res.stdout || '').split(/\r?\n/);
    for (const line of lines) {
      if (!line.includes('LISTENING')) continue;
      const parts = line.trim().split(/\s+/);
      if (parts.length < 5) continue;
      const localAddr = parts[1] || '';
      const pid = parts[parts.length - 1];
      if (!pid || pid === '0' || pid === String(process.pid)) continue;
      for (const port of ports) {
        if (localAddr.endsWith(`:${port}`)) {
          pids.add(pid);
        }
      }
    }

    for (const pid of pids) {
      spawnSync('taskkill', ['/F', '/T', '/PID', pid], { stdio: 'ignore' });
    }
  } else {
    for (const port of ports) {
      const res = spawnSync('lsof', ['-ti', `:${port}`], { encoding: 'utf8' });
      for (const pid of (res.stdout || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
        if (pid !== String(process.pid)) pids.add(pid);
      }
    }
    for (const pid of pids) {
      spawnSync('kill', ['-9', pid], { stdio: 'ignore' });
    }
  }

  return pids.size;
}

async function main() {
  // 確保本機單集註冊表 src/episodes/registry.ts 已建立並同步
  spawnSync(process.execPath, [path.join(root, 'scripts', 'sync_registry.mjs')], {
    cwd: root,
    stdio: 'ignore',
  });

  const killedCount = killPreviousListeners([UI_PORT, API_PORT]);
  if (killedCount > 0) {
    console.log(`🧹 已自動關閉 ${killedCount} 個先前的背景工作台行程，準備全新啟動...`);
    await new Promise((r) => setTimeout(r, 500));
  }

  console.log(`🚀 正在啟動 Tech Explainer 製片工作台（API: ${API_PORT} / Web UI: ${UI_PORT}）...`);

  const children = [];

  const apiProc = spawn(pyBin, ['-m', 'workbench.server.app'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, WORKBENCH_API_PORT: String(API_PORT) },
  });
  children.push(apiProc);

  const uiProc = spawn(process.execPath, [viteBin, '--host', '--port', String(UI_PORT), '--strictPort'], {
    cwd: root,
    stdio: 'inherit',
  });
  children.push(uiProc);

  if (shouldOpenBrowser) {
    let opened = false;
    for (let i = 0; i < 80; i++) {
      await new Promise((r) => setTimeout(r, 400));
      const [uiOk, apiOk] = await Promise.all([
        checkUrlReady(`http://127.0.0.1:${UI_PORT}`),
        checkUrlReady(`http://127.0.0.1:${API_PORT}/openapi.json`),
      ]);
      if (uiOk && apiOk) {
        console.log(`🌐 前後端皆已就緒，正在開啟瀏覽器：${UI_URL}`);
        openBrowser(UI_URL);
        opened = true;
        break;
      }
    }
    if (!opened) {
      console.log(`⚠️ 自動開啟瀏覽器逾時，請手動開啟：${UI_URL}`);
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
