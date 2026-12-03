#!/usr/bin/env node
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist-e2e');
const PROJECT_ID = 'expense-expert-d155a';
const PORT = 4173;
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function waitForUrl(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start >= timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
          return;
        }
        setTimeout(attempt, 400);
      });
    };
    attempt();
  });
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    const safeRel = path.normalize(decodeURIComponent(reqPath)).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(DIST_DIR, safeRel === '/' ? 'index.html' : safeRel);

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(PORT, HOST, () => resolve(server));
  });
}

function killProcessGroup(child) {
  if (!child || !child.pid) return;
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      // already exited
    }
  }
}

function getJavaMajorVersion() {
  try {
    const out = execSync('java -version 2>&1', { encoding: 'utf8' });
    const match = out.match(/version\s+"(\d+)(?:\.(\d+))?/);
    if (!match) return 0;
    const major = Number(match[1]);
    return major === 1 && match[2] ? Number(match[2]) : major;
  } catch {
    return 0;
  }
}

function findCachedFirestoreEmulatorJar() {
  const dir = path.join(os.homedir(), '.cache', 'firebase', 'emulators');
  if (!fs.existsSync(dir)) return null;
  const jars = fs
    .readdirSync(dir)
    .filter((f) => f.startsWith('cloud-firestore-emulator-') && f.endsWith('.jar'))
    .sort();
  if (jars.length === 0) return null;
  return path.join(dir, jars[jars.length - 1]);
}

async function main() {
  const cliArgs = process.argv.slice(2);
  const skipBuild = cliArgs.includes('--skip-build');
  const playwrightArgs = cliArgs.filter((a) => a !== '--skip-build');

  if (!skipBuild) {
    console.log('📦 Building Expo Web bundle for E2E (with Firebase Emulators)...');
    execSync('npx expo export --platform web --output-dir dist-e2e', {
      cwd: ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        EXPO_PUBLIC_USE_FIREBASE_EMULATORS: 'true',
      },
    });
  } else if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error('dist-e2e/index.html not found. Run without --skip-build first.');
  }

  console.log('🔥 Starting Firebase Auth & Firestore Emulators...');
  const childProcs = [];
  const javaMajor = getJavaMajorVersion();
  const cachedJar = findCachedFirestoreEmulatorJar();

  if (javaMajor >= 21) {
    childProcs.push(
      spawn(
        'firebase',
        [
          'emulators:start',
          '--config',
          'e2e/firebase.emulators.json',
          '--project',
          PROJECT_ID,
          '--only',
          'auth,firestore',
        ],
        {
          cwd: ROOT,
          detached: true,
          stdio: 'inherit',
        }
      )
    );
  } else if (cachedJar) {
    console.log(
      `ℹ️ Detected Java ${javaMajor}; launching Auth emulator + cached Firestore JAR (${path.basename(cachedJar)})...`
    );
    childProcs.push(
      spawn(
        'firebase',
        [
          'emulators:start',
          '--config',
          'e2e/firebase.emulators.json',
          '--project',
          PROJECT_ID,
          '--only',
          'auth',
        ],
        {
          cwd: ROOT,
          detached: true,
          stdio: 'inherit',
        }
      )
    );
    childProcs.push(
      spawn(
        'java',
        [
          '-jar',
          cachedJar,
          '--host',
          HOST,
          '--port',
          '8080',
          '--project_id',
          PROJECT_ID,
          '--rules',
          'e2e/firestore.rules',
        ],
        {
          cwd: ROOT,
          detached: true,
          stdio: 'inherit',
        }
      )
    );
  } else {
    throw new Error(
      `Java ${javaMajor} detected (< 21) and no cached cloud-firestore-emulator-*.jar found.`
    );
  }

  let server = null;
  const cleanup = () => {
    if (server) {
      server.close();
      server = null;
    }
    for (const proc of childProcs) {
      killProcessGroup(proc);
    }
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(143);
  });

  let exitCode = 1;
  try {
    await Promise.all([
      waitForUrl('http://127.0.0.1:9099/', 30000),
      waitForUrl('http://127.0.0.1:8080/', 30000),
    ]);

    server = await startStaticServer();
    console.log(`🌐 Serving dist-e2e on http://${HOST}:${PORT}`);

    exitCode = await new Promise((resolve) => {
      const pw = spawn('npx', ['playwright', 'test', ...playwrightArgs], {
        cwd: ROOT,
        stdio: 'inherit',
      });
      pw.on('exit', (code) => resolve(code ?? 1));
    });
  } finally {
    cleanup();
  }

  process.exit(exitCode);
}

main().catch((err) => {
  console.error('❌ E2E runner failed:', err);
  process.exit(1);
});
