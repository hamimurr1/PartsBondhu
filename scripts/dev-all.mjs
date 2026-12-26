import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const FRONTEND_PORT = Number(process.env.FRONTEND_PORT || 5173);

function readBackendEnvConfig() {
  const cfg = { PORT: 5000, DB_HOST: '127.0.0.1', DB_PORT: 3306 };
  const envPath = path.join(BACKEND_DIR, '.env');
  if (!fs.existsSync(envPath)) return cfg;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (key === 'PORT' && Number(val)) cfg.PORT = Number(val);
    else if (key === 'DB_HOST' && val) cfg.DB_HOST = val;
    else if (key === 'DB_PORT' && Number(val)) cfg.DB_PORT = Number(val);
  }
  return cfg;
}

function checkPortBindError(port, host) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.once('error', (err) => {
      resolve(err.code === 'EADDRINUSE');
    });
    srv.listen({ port, host, exclusive: true }, () => {
      srv.close(() => resolve(false));
    });
  });
}

async function isPortListening(port, host = null) {
  if (host) {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let settled = false;
      const finish = (open) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(open);
      };
      socket.setTimeout(400);
      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));
      socket.connect(port, host);
    });
  }
  const [v4Loop, v6Loop, v4Any] = await Promise.all([
    checkPortBindError(port, '127.0.0.1'),
    checkPortBindError(port, '::1'),
    checkPortBindError(port, '0.0.0.0'),
  ]);
  return v4Loop || v6Loop || v4Any;
}

function pipePrefixed(stream, prefix, colorCode, target) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      target.write(`${colorCode}${prefix}\x1b[0m ${line}\n`);
    }
  });
  stream.on('end', () => {
    if (buffer) {
      target.write(`${colorCode}${prefix}\x1b[0m ${buffer}\n`);
      buffer = '';
    }
  });
}

function killProcessTree(child) {
  if (!child || child.exitCode !== null || child.killed) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  }
}

async function main() {
  const { PORT: backendPort, DB_HOST: dbHost, DB_PORT: dbPort } = readBackendEnvConfig();

  // Prevent duplicate server processes & port conflicts cleanly
  const [frontendBusy, backendBusy, dbReady] = await Promise.all([
    isPortListening(FRONTEND_PORT),
    isPortListening(backendPort),
    isPortListening(dbPort, dbHost),
  ]);

  if (frontendBusy || backendBusy) {
    if (backendBusy) {
      console.error(`\x1b[31m[dev:all] Port ${backendPort} is already in use by an existing backend process.\x1b[0m`);
    }
    if (frontendBusy) {
      console.error(`\x1b[31m[dev:all] Port ${FRONTEND_PORT} is already in use by an existing frontend process.\x1b[0m`);
    }
    console.error('[dev:all] Stop duplicate server processes before running "npm run dev:all".');
    process.exit(1);
  }

  console.log('\x1b[36m[dev:all]\x1b[0m Starting PartsBondhu Full-Stack Development Environment...');
  console.log(`\x1b[36m[dev:all]\x1b[0m Frontend (Vite):   http://localhost:${FRONTEND_PORT}`);
  console.log(`\x1b[36m[dev:all]\x1b[0m Backend (Express): http://localhost:${backendPort}/api/v1`);
  if (!dbReady) {
    console.warn(
      `\x1b[33m[dev:all] Warning: MySQL/MariaDB on ${dbHost}:${dbPort} does not appear reachable yet. Start XAMPP MySQL if needed.\x1b[0m`
    );
  }

  const detached = process.platform !== 'win32';
  const backendProc = spawn(process.execPath, ['--watch', 'server.js'], {
    cwd: BACKEND_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached,
    windowsHide: true,
    env: { ...process.env },
  });

  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  const frontendProc = spawn(
    process.execPath,
    [viteBin, '--port', String(FRONTEND_PORT), '--strictPort'],
    {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached,
      windowsHide: true,
      env: { ...process.env },
    }
  );

  pipePrefixed(backendProc.stdout, '[API]', '\x1b[34m', process.stdout);
  pipePrefixed(backendProc.stderr, '[API]', '\x1b[31m', process.stderr);
  pipePrefixed(frontendProc.stdout, '[WEB]', '\x1b[32m', process.stdout);
  pipePrefixed(frontendProc.stderr, '[WEB]', '\x1b[31m', process.stderr);

  let shuttingDown = false;
  const shutdown = (reason, code = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n\x1b[33m[dev:all]\x1b[0m ${reason} — stopping frontend and backend cleanly...`);
    killProcessTree(frontendProc);
    killProcessTree(backendProc);
    process.exit(code);
  };

  process.on('SIGINT', () => shutdown('Received Ctrl+C (SIGINT)', 0));
  process.on('SIGTERM', () => shutdown('Received SIGTERM', 0));
  process.on('exit', () => {
    killProcessTree(frontendProc);
    killProcessTree(backendProc);
  });

  backendProc.on('exit', (code, signal) => {
    if (!shuttingDown) {
      shutdown(`Backend exited (${signal || `code ${code}`})`, code && code !== 0 ? code : 1);
    }
  });

  frontendProc.on('exit', (code, signal) => {
    if (!shuttingDown) {
      shutdown(`Frontend exited (${signal || `code ${code}`})`, code && code !== 0 ? code : 1);
    }
  });
}

main().catch((err) => {
  console.error(`[dev:all] Startup failed: ${err.message}`);
  process.exit(1);
});
