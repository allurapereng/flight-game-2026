// Island Courier: main loop, screens, scoring events and particles.
// Fixed 1/60 step, deterministic staging via ?shot=, window.__shotReady
// for the screenshot tool. No network, no external assets.
import { STEP, EVENT_HIT, EVENT_CRASH, EVENT_LANDED, EVENT_FUEL_EMPTY, EVENT_GO_AROUND } from './config.js';
import { createRun, onLanded, stageProgress } from './stages.js';
import { stepPlane } from './plane.js';
import { checkRings } from './rings.js';
import { checkCans, addFuel, fuelLow, FUEL_CAN } from './fuel.js';
import { drawScene } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');

let run = createRun(seed);
run.particles = [];
run.shake = 0;
run.muted = false;
run.input = null;
try {
  run.best = Number(localStorage.getItem('island-courier-best') || 0) || null;
} catch {
  run.best = null;
}

let screen = 'title';
let endTimer = -1;
let smokeTimer = 0;
let shotReady = false;

const audio = createAudio();

function saveBest() {
  if (run.best === null || run.score > run.best) {
    run.best = run.score;
    try {
      localStorage.setItem('island-courier-best', String(run.best));
    } catch { /* storage unavailable */ }
  }
}

function startRun() {
  audio.ensure();
  audio.click();
  run = createRun(seed);
  run.particles = [];
  run.shake = 0;
  run.muted = audio.muted;
  run.input = input;
  run.best = bestScore();
  run.banner = { text: 'STAGE 1 — ISLAND', sub: run.stage.mission };
  run.bannerUntil = 2.6;
  screen = 'play';
  endTimer = -1;
}

function bestScore() {
  try {
    return Number(localStorage.getItem('island-courier-best') || 0) || null;
  } catch {
    return null;
  }
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    run.particles.push({
      x, y,
      vx: Math.cos(a) * speed * (0.5 + (i % 3) * 0.25),
      vy: Math.sin(a) * speed * (0.5 + (i % 3) * 0.25),
      life: 0.7, maxLife: 0.7, color, size: 4,
    });
  }
}

const input = createInput(canvas, {
  onClick(x, y) {
    audio.ensure();
    if (screen === 'title') startRun();
    else if (screen === 'paused') screen = 'play';
    else if (screen === 'end') startRun();
  },
  onThrottle(v) {
    run.plane.throttle = v;
  },
});
run.input = input;

if (shot) {
  screen = applyShot(run, shot);
  run.best = run.best ?? 2450;
}

function update(dt) {
  const plane = run.plane;
  run.time += dt;
  if (run.shake > 0) run.shake = Math.max(0, run.shake - dt * 2.2);

  const prevDistance = plane.distance;
  const events = stepPlane(plane, input, run.stageIndex, run.seed, run.time, dt);

  // Rings and fuel cans crossed this step.
  const rings = checkRings(run.stage.rings, prevDistance, plane.distance, plane.y);
  for (const ring of rings.scored) {
    run.score += 100;
    run.ringsHit += 1;
    audio.ring();
    burst(400 + (ring.d - plane.distance), ring.y, '#F2C94C', 14, 120);
  }
  const cans = checkCans(run.stage.cans, prevDistance, plane.distance, plane.y);
  for (const can of cans) {
    addFuel(plane, FUEL_CAN);
    run.score += 25;
    run.cansHit += 1;
    audio.ring();
  }

  if (events & EVENT_HIT) {
    run.shake = 1;
    audio.thud();
    burst(400, plane.y + 10, '#E63946', 10, 140);
    run.banner = { text: `HIT! HULL ${3 - plane.damage}/3`, sub: 'Climb away from the terrain' };
    run.bannerUntil = run.time + 1.4;
  }
  if (events & EVENT_CRASH) {
    audio.crash();
    saveBest();
    screen = 'end';
  }
  if (events & EVENT_LANDED) {
    audio.thud();
    const scored = onLanded(run, events);
    burst(400, plane.y + 12, '#E9C46A', 18, 90);
    if (run.finished) endTimer = 1.4;
    void scored;
  }
  if (events & EVENT_FUEL_EMPTY) {
    run.banner = { text: 'FUEL EMPTY', sub: 'Engine out — glide to the runway!' };
    run.bannerUntil = run.time + 2.2;
  }
  if (events & EVENT_GO_AROUND) {
    run.banner = { text: 'GO AROUND', sub: 'Missed the runway — one more try (−12 fuel)' };
    run.bannerUntil = run.time + 2.2;
  }
  if (fuelLow(plane)) audio.fuelBeep(run.time);

  // Engine hum follows the throttle.
  audio.setEngine(plane.throttle, input.boost, screen === 'play');

  // Smoke trail while cruising.
  smokeTimer -= dt;
  if (smokeTimer <= 0 && plane.throttle > 0.5 && !plane.landed) {
    smokeTimer = 0.07;
    run.particles.push({
      x: 400 - 36, y: plane.y + 2,
      vx: -40, vy: 8,
      life: 0.6, maxLife: 0.6, color: 'rgba(244, 241, 222, 0.5)', size: 3,
    });
  }

  // Particles age.
  for (let i = run.particles.length - 1; i >= 0; i -= 1) {
    const p = run.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 30 * dt;
    if (p.life <= 0) run.particles.splice(i, 1);
  }

  if (endTimer > 0) {
    endTimer -= dt;
    if (endTimer <= 0) {
      saveBest();
      screen = 'end';
    }
  }
}

let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;

  if (input.pressed('pause') && (screen === 'play' || screen === 'paused')) {
    screen = screen === 'play' ? 'paused' : 'play';
    audio.click();
  }
  if (input.pressed('restart') && screen !== 'title') startRun();
  if (input.pressed('mute')) {
    audio.ensure();
    audio.setMuted(!audio.muted);
    run.muted = audio.muted;
  }
  if (input.pressed('confirm') && screen === 'title') startRun();

  if (screen === 'play') {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      update(STEP);
      acc -= STEP;
      guard += 1;
    }
    if (guard === 5) acc = 0;
  } else if (screen === 'title' || screen === 'end') {
    // Idle drift behind the menus: slow time so clouds move.
    run.time += dt * 0.4;
  }

  drawScene(ctx, run, run.particles, screen);
  if (!shotReady) {
    shotReady = true;
    window.__shotReady = true;
  }
}

window.__courier = {
  get screen() {
    return screen;
  },
  get run() {
    return run;
  },
  progress: () => stageProgress(run),
  version: 'v1',
};
window.__shotReady = false;
requestAnimationFrame(frame);
