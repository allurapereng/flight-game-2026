// Local playtest for Island Courier: serve game/, open it in headless
// Chromium, collect console errors, and drive every screen (title -> play
// -> pause/resume -> ring -> fuel warning -> landing -> stage 2 -> crash
// -> end) plus the deterministic ?shot= states.
// Run: node tools/test.mjs
// (playwright-core lives in /tmp/pwtest/node_modules — dev tooling only,
// outside the repo so the entry stays clean; the game itself needs nothing.)
import { chromium } from '/tmp/pwtest/node_modules/playwright-core/index.mjs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILD = join(HERE, '..');
const BASE = 'http://localhost:8080';
const EXE = '/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome';

const results = [];
const errors = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

const server = spawn('node', ['serve.ts'], { cwd: BUILD, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));

let browser;
try {
  browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));
  page.on('request', (r) => {
    if (!r.url().startsWith(BASE)) errors.push('external request: ' + r.url());
  });

  const evalJs = (fn, ...args) => page.evaluate(fn, ...args);
  const state = () => evalJs(() => ({
    screen: window.__courier.screen,
    y: window.__courier.run.plane.y,
    dist: window.__courier.run.plane.distance,
    fuel: window.__courier.run.plane.fuel,
    score: window.__courier.run.score,
    stage: window.__courier.run.stageIndex,
    damage: window.__courier.run.plane.damage,
    speed: window.__courier.run.plane.speed,
  }));

  // --- title ---
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  check('title screen shows', (await state()).screen === 'title');
  check('canvas paints (non-blank pixels)', await evalJs(() => {
    const c = document.getElementById('game');
    const x = c.getContext('2d');
    const d = x.getImageData(0, 0, 1280, 720).data;
    let varied = 0;
    for (let i = 0; i < d.length; i += 400) if (d[i] !== d[0] || d[i + 1] !== d[1]) varied += 1;
    return varied > 50;
  }));
  check('shotReady set on title', await evalJs(() => window.__shotReady === true));

  // --- start + fly ---
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  let s = await state();
  check('Enter starts the run', s.screen === 'play');
  const dist0 = s.dist;
  await page.waitForTimeout(2000);
  s = await state();
  check('distance increases while flying', s.dist > dist0 + 200, `dist ${dist0.toFixed(0)} -> ${s.dist.toFixed(0)}`);
  check('speed is cruise-like', s.speed > 120 && s.speed < 260, `spd ${s.speed.toFixed(0)}`);
  check('fuel drains while flying', s.fuel < 100, `fuel ${s.fuel.toFixed(1)}`);

  // --- pitch control ---
  const y0 = s.y;
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowUp');
  s = await state();
  check('ArrowUp climbs', s.y < y0 - 25, `y ${y0.toFixed(0)} -> ${s.y.toFixed(0)}`);
  const yClimbed = s.y;
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowDown');
  s = await state();
  check('ArrowDown descends', s.y > yClimbed + 20, `y ${yClimbed.toFixed(0)} -> ${s.y.toFixed(0)}`);

  // --- pause / resume ---
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(200);
  check('P pauses', (await state()).screen === 'paused');
  const distPaused = (await state()).dist;
  await page.waitForTimeout(600);
  check('distance frozen while paused', Math.abs((await state()).dist - distPaused) < 1);
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(200);
  check('P resumes', (await state()).screen === 'play');

  // --- ring: line the plane up with the next ring and fly through ---
  await evalJs(() => {
    const run = window.__courier.run;
    const next = run.stage.rings.find((r) => !r.passed && !r.missed);
    run.plane.distance = next.d - 300;
    run.plane.y = next.y;
    run.plane.vy = 0;
  });
  const scoreBefore = (await state()).score;
  await page.waitForTimeout(2500);
  s = await state();
  check('flying through a ring scores +100', s.score >= scoreBefore + 100, `score ${scoreBefore} -> ${s.score}`);

  // --- fuel warning state ---
  await evalJs(() => { window.__courier.run.plane.fuel = 18; });
  await page.waitForTimeout(300);
  check('low fuel state readable', (await state()).fuel <= 25);

  // --- landing on the runway -> stage 2 ---
  await evalJs(() => {
    const run = window.__courier.run;
    const g = 614; // runway flat ground (SEA_Y - 26)
    run.plane.distance = run.stage.runwayAt + 200;
    run.plane.y = g - 14;
    run.plane.vy = 40;
    run.plane.speed = 150;
    run.plane.throttle = 0.4;
    run.plane.fuel = 60;
  });
  await page.waitForTimeout(1500);
  s = await state();
  check('landing advances to stage 2', s.stage === 1, `stage ${s.stage}`);
  check('delivery added score', s.score > scoreBefore + 100, `score ${s.score}`);

  // --- crash: two more terrain hits on stage 2 -> end screen ---
  await evalJs(() => {
    const run = window.__courier.run;
    run.plane.damage = 2;
    run.plane.invuln = 0;
    run.plane.y = 700;
    run.plane.vy = 200;
  });
  await page.waitForTimeout(1500);
  s = await state();
  check('3rd hit crashes to end screen', s.screen === 'end' && s.damage >= 3, `screen ${s.screen} dmg ${s.damage}`);

  // --- restart from end ---
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  s = await state();
  check('R restarts the run', s.screen === 'play' && s.stage === 0 && s.score === 0);

  // --- deterministic shots ---
  for (const shot of ['start', 'play', 'landing', 'end']) {
    await page.goto(`${BASE}/?shot=${shot}&seed=1`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 10000 });
    const scr = await evalJs(() => window.__courier.screen);
    const want = shot === 'start' ? 'title' : shot === 'end' ? 'end' : 'play';
    check(`shot=${shot} stages screen ${want}`, scr === want, `got ${scr}`);
  }

  // --- throttle slider via mouse ---
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.mouse.click(1230, 655); // near the right end of the slider
  await page.waitForTimeout(900);
  s = await state();
  check('mouse throttle slider moves throttle', s.speed > 170, `spd ${s.speed.toFixed(0)}`);

  const passed = results.filter((r) => r.ok).length;
  console.log(`\nplaytest: ${passed}/${results.length} passed, ${errors.length} console/page/network errors`);
  if (errors.length) console.log('errors:\n' + errors.join('\n'));
  process.exit(passed === results.length && errors.length === 0 ? 0 : 1);
} finally {
  if (browser) await browser.close();
  server.kill();
}
