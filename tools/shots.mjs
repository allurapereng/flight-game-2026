// Screenshots for Island Courier: 4 real renders of the game's own code,
// JPEG, within the gate limits (long side <= 1280, short side >= 480, each
// <= 256 KiB). Reads shots.json in the repo. Run with the game served:
//   node serve.ts (in another shell) && node tools/shots.mjs
// (playwright-core lives in /tmp/pwtest/node_modules — dev tooling only.)
import { chromium } from '/tmp/pwtest/node_modules/playwright-core/index.mjs';
import { readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..');
const BASE = 'http://localhost:8080';
const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';
const shots = JSON.parse(readFileSync(join(REPO, 'shots.json'), 'utf8'));

const server = spawn('node', ['serve.ts'], { cwd: REPO, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

try {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: shot.viewport });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(BASE + '/' + shot.query, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 10000 });
    await page.waitForTimeout(200);
    const out = join(REPO, 'screenshots', shot.name);
    await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
    const size = statSync(out).size;
    console.log(`${shot.name}  ${shot.viewport.width}x${shot.viewport.height}  ${(size / 1024).toFixed(1)} KiB  ${size <= 262144 ? 'OK' : 'OVER 256 KiB'}  errors:${errors.length}${errors.length ? ' ' + errors.join(' | ') : ''}`);
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
