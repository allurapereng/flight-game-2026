// Island Courier world: deterministic terrain, ring and fuel-can placement,
// wind, and the runway. Everything is a pure function of (distance, stage,
// seed), so a route replays exactly.
import {
  SEA_Y,
  STAGES,
} from './config.js';
import { fbm1, makeRng } from './random.js';

// Ground height (canvas y) at a flown distance. Hills rise from the sea
// baseline; the runway strip itself is flattened.
export function groundHeightAt(distance, stageIndex, seed) {
  const cfg = STAGES[stageIndex];
  const flat = runwayFlatAt(distance, cfg);
  if (flat !== null) return flat;
  const hills = fbm1(distance * 0.00045, seed + stageIndex * 131);
  const ridge = fbm1(distance * 0.0016 + 40, seed + stageIndex * 57);
  const height = hills * cfg.terrainAmp + ridge * cfg.terrainAmp * 0.45;
  return SEA_Y - height;
}

// The runway and its overrun are flat ground, so a landing is fair.
export function runwayFlatAt(distance, cfg) {
  const start = cfg.runwayAt - 60;
  const end = cfg.runwayAt + 1100 + 700;
  if (distance >= start && distance <= end) return SEA_Y - 26;
  return null;
}

export function isOverRunway(distance, stageIndex) {
  const cfg = STAGES[stageIndex];
  return distance >= cfg.runwayAt && distance <= cfg.runwayAt + 1100;
}

export function isPastRunway(distance, stageIndex) {
  const cfg = STAGES[stageIndex];
  return distance > cfg.runwayAt + 1100 + 700;
}

// Far parallax ridge line (no collision): slow, soft mountains.
export function farRidgeY(distance, seed) {
  const h = fbm1(distance * 0.00012, seed + 900);
  return 300 - h * 150;
}

// Mid parallax hills: between the far ridge and the near ground.
export function midHillY(distance, seed) {
  const h = fbm1(distance * 0.00025, seed + 500);
  return 470 - h * 130;
}

// Wind as a vertical push on the plane (px/s^2), 0 on the island stage,
// a steady sway in the canyon, gusts in the storm. Deterministic in time.
export function windPush(time, stageIndex, seed) {
  const cfg = STAGES[stageIndex];
  if (cfg.wind === 0) return 0;
  const sway = Math.sin(time * 0.9 + seed) * 34 * cfg.wind;
  const gust = Math.sin(time * 2.7 + seed * 2.3) * Math.sin(time * 0.53) * 66 * cfg.wind;
  return sway + gust;
}

// Place rings and fuel cans along a stage route. Rings sit inside the
// flyable band with a gap from the ground so they are always reachable.
export function placeRoute(stageIndex, seed) {
  const cfg = STAGES[stageIndex];
  const rng = makeRng(seed * 31 + stageIndex * 977 + 5);
  const rings = [];
  const span = cfg.runwayAt - 1400;
  for (let i = 0; i < cfg.rings; i += 1) {
    const d = 900 + (span * (i + 0.5)) / cfg.rings + rng.range(-140, 140);
    const ground = groundHeightAt(d, stageIndex, seed);
    const top = 190;
    const bottom = ground - 90;
    const y = rng.range(top, Math.max(top + 40, bottom));
    rings.push({ d, y, r: cfg.ringRadius, passed: false, missed: false });
  }
  const cans = [];
  for (let i = 0; i < cfg.cans; i += 1) {
    const d = 2400 + (span * (i + 0.7)) / cfg.cans + rng.range(-200, 200);
    const ground = groundHeightAt(d, stageIndex, seed);
    cans.push({ d, y: Math.min(ground - 130, 420), taken: false });
  }
  return { rings, cans };
}
