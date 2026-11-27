// Node logic tests for Island Courier's pure rules (no browser needed):
// seeded RNG, terrain, plane physics, rings, fuel, landing and stages.
// Run: node tools/unit.mjs
import { createRun, loadStage, scoreLanding, advanceStage } from '../game/src/stages.js';
import { createPlane, stepPlane } from '../game/src/plane.js';
import { checkRings } from '../game/src/rings.js';
import { checkCans, addFuel, fuelLow } from '../game/src/fuel.js';
import { groundHeightAt, placeRoute, windPush, isOverRunway } from '../game/src/world.js';
import { mulberry32, noise1, fbm1 } from '../game/src/random.js';
import { EVENT_HIT, EVENT_CRASH, EVENT_LANDED, EVENT_GO_AROUND, EVENT_FUEL_EMPTY, STAGES } from '../game/src/config.js';

let pass = 0;
let fail = 0;
function check(name, ok, detail = '') {
  if (ok) pass += 1;
  else fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}
const STEP = 1 / 60;
const NO_INPUT = { up: false, down: false, left: false, right: false, boost: false, flare: false };

function flySteps(plane, stageIndex, seed, n, input) {
  let events = 0;
  let time = 0;
  for (let i = 0; i < n; i += 1) {
    time += STEP;
    events |= stepPlane(plane, input || NO_INPUT, stageIndex, seed, time, STEP);
  }
  return events;
}

// --- RNG / terrain determinism ---
{
  const a = mulberry32(7);
  const b = mulberry32(7);
  check('mulberry32 same seed same stream', a() === b() && a() === b());
  check('noise1 deterministic', noise1(12.34, 5) === noise1(12.34, 5));
  check('fbm1 deterministic', fbm1(3.21, 9) === fbm1(3.21, 9));
  check('fbm1 in [0,1]', fbm1(100.5, 3) >= 0 && fbm1(100.5, 3) <= 1);
  const g1 = groundHeightAt(5000, 0, 1);
  check('terrain deterministic', g1 === groundHeightAt(5000, 0, 1));
  check('terrain varies along route', groundHeightAt(1000, 0, 1) !== groundHeightAt(4000, 0, 1));
  check('runway strip is flat', groundHeightAt(8200, 0, 1) === groundHeightAt(8700, 0, 1));
  check('runway flat is below sea baseline', groundHeightAt(8200, 0, 1) < 640);
  const r1 = placeRoute(0, 1);
  const r2 = placeRoute(0, 1);
  check('route placement deterministic', JSON.stringify(r1) === JSON.stringify(r2));
  check('stage 1 has 5 rings + 2 cans', r1.rings.length === 5 && r1.cans.length === 2);
  check('rings sit above ground', r1.rings.every((r) => r.y < groundHeightAt(r.d, 0, 1) - 60));
  check('wind is 0 on island', windPush(10, 0, 1) === 0);
  check('wind nonzero in storm', Math.abs(windPush(10, 2, 1)) > 0);
  check('isOverRunway true on strip', isOverRunway(8600, 0) && !isOverRunway(1000, 0));
}

// --- plane physics ---
{
  const p = createPlane();
  const y0 = p.y;
  flySteps(p, 0, 1, 60, { ...NO_INPUT, up: true });
  check('pitch up climbs', p.y < y0 - 20, `y ${y0} -> ${p.y.toFixed(1)}`);
  const p2 = createPlane();
  flySteps(p2, 0, 1, 60, { ...NO_INPUT, down: true });
  check('pitch down descends', p2.y > 330 + 20, `y -> ${p2.y.toFixed(1)}`);
  const p3 = createPlane();
  flySteps(p3, 0, 1, 120, { ...NO_INPUT, right: true });
  check('bank right turns heading positive', p3.heading > 5, `hdg ${p3.heading.toFixed(1)}`);
  const p4 = createPlane();
  flySteps(p4, 0, 1, 120, NO_INPUT);
  check('level flight holds altitude', Math.abs(p4.y - 330) < 12, `y ${p4.y.toFixed(1)}`);
  check('cruise speed near base*throttle', p4.speed > 150 && p4.speed < 180, `spd ${p4.speed.toFixed(1)}`);
  const p5 = createPlane();
  flySteps(p5, 0, 1, 120, { ...NO_INPUT, boost: true });
  check('boost is faster than cruise', p5.speed > p4.speed + 40, `spd ${p5.speed.toFixed(1)}`);
  const p6 = createPlane();
  flySteps(p6, 0, 1, 120, { ...NO_INPUT, flare: true });
  check('flare slows the plane', p6.speed < p4.speed - 20, `spd ${p6.speed.toFixed(1)}`);
  check('ceiling clamps altitude', (() => {
    const p7 = createPlane();
    p7.y = 130;
    flySteps(p7, 0, 1, 240, { ...NO_INPUT, up: true });
    return p7.y >= 110;
  })());
}

// --- fuel ---
{
  const p = createPlane();
  flySteps(p, 0, 1, 600, NO_INPUT);
  check('fuel drains over 10 s', p.fuel < 100 && p.fuel > 70, `fuel ${p.fuel.toFixed(1)}`);
  check('fuelLow flags at <=25', fuelLow({ fuel: 20 }) && !fuelLow({ fuel: 60 }));
  addFuel(p, 35);
  check('fuel can refills (capped at 100)', p.fuel <= 100);
  const p2 = createPlane();
  p2.fuel = 0.05;
  const ev = flySteps(p2, 0, 1, 120, NO_INPUT);
  check('fuel empty event fires', (ev & EVENT_FUEL_EMPTY) !== 0);
  check('engine out sinks and slows', p2.speed < 120);
  const cans = [{ d: 1000, y: 300, taken: false }];
  const got = checkCans(cans, 900, 1100, 300);
  check('fuel can collected on crossing', got.length === 1 && cans[0].taken);
  const missed = checkCans([{ d: 1000, y: 300, taken: false }], 900, 1100, 500);
  check('fuel can missed when off-line', missed.length === 0);
}

// --- rings ---
{
  const rings = [{ d: 1000, y: 300, r: 50, passed: false, missed: false }];
  const hit = checkRings(rings, 900, 1100, 310);
  check('ring passed inside radius', hit.scored.length === 1 && rings[0].passed);
  const rings2 = [{ d: 1000, y: 300, r: 50, passed: false, missed: false }];
  const miss = checkRings(rings2, 900, 1100, 420);
  check('ring missed outside radius', miss.missed.length === 1 && rings2[0].missed);
  const rings3 = [{ d: 1000, y: 300, r: 50, passed: false, missed: false }];
  checkRings(rings3, 1100, 1300, 300);
  check('ring not judged before crossing', !rings3[0].passed && !rings3[0].missed);
}

// --- damage / crash ---
{
  const p = createPlane();
  const g = groundHeightAt(0, 0, 1);
  p.y = g - 10;
  p.vy = 200;
  let ev = stepPlane(p, NO_INPUT, 0, 1, 1, STEP);
  check('terrain hit damages once', (ev & EVENT_HIT) !== 0 && p.damage === 1);
  check('hit bounces the plane up', p.vy < 0);
  // Invulnerable window: a second immediate hit does not count.
  p.y = groundHeightAt(p.distance, 0, 1) - 10;
  p.vy = 200;
  ev = stepPlane(p, NO_INPUT, 0, 1, 1.01, STEP);
  check('invulnerability blocks double hit', p.damage === 1);
  // Three real hits = crash.
  const p2 = createPlane();
  let crashed = false;
  for (let hit = 0; hit < 3; hit += 1) {
    p2.invuln = 0;
    p2.y = groundHeightAt(p2.distance, 0, 1) - 10;
    p2.vy = 200;
    const e2 = stepPlane(p2, NO_INPUT, 0, 1, 1 + hit, STEP);
    if (e2 & EVENT_CRASH) crashed = true;
  }
  check('3 hits = crash', crashed && p2.crashed && p2.damage === 3);
}

// --- landing ---
{
  const p = createPlane();
  p.distance = 8500; // on the runway strip
  p.y = groundHeightAt(8500, 0, 1) - 14;
  p.vy = 60;
  p.speed = 150;
  const ev = stepPlane(p, NO_INPUT, 0, 1, 1, STEP);
  check('gentle touchdown on runway lands', (ev & EVENT_LANDED) !== 0 && p.landed);
  const p2 = createPlane();
  p2.distance = 8500;
  p2.y = groundHeightAt(8500, 0, 1) - 14;
  p2.vy = 60;
  p2.speed = 400; // too fast
  const ev2 = stepPlane(p2, NO_INPUT, 0, 1, 1, STEP);
  check('fast touchdown does not land', (ev2 & EVENT_LANDED) === 0 && !p2.landed);
  const p3 = createPlane();
  p3.distance = 3000; // rough terrain, not runway
  p3.y = groundHeightAt(3000, 0, 1) - 14;
  p3.vy = 60;
  p3.speed = 150;
  const ev3 = stepPlane(p3, NO_INPUT, 0, 1, 1, STEP);
  check('touchdown off-runway does not land', (ev3 & EVENT_LANDED) === 0);
  // Go around: flying past the runway end resets distance.
  const p4 = createPlane();
  p4.distance = 8200 + 1100 + 700 + 5;
  p4.y = 300;
  const ev4 = stepPlane(p4, NO_INPUT, 0, 1, 1, STEP);
  check('past runway = go around', (ev4 & EVENT_GO_AROUND) !== 0 && p4.distance < 8200 + 1100);
}

// --- stages / scoring ---
{
  const run = createRun(1);
  check('run starts at stage 1 island', run.stageIndex === 0 && run.stage.name === 'ISLAND');
  check('3 stages defined', STAGES.length === 3);
  const s1 = loadStage(1, 1);
  check('stage 2 is canyon with wind', s1.weather === 'wind' && s1.name === 'CANYON');
  const s2 = loadStage(2, 1);
  check('stage 3 is storm ridge', s2.weather === 'storm' && s2.name === 'STORM RIDGE');
  // Score a smooth landing.
  run.plane.fuel = 40;
  run.plane.vy = 50;
  run.plane.speed = 150;
  const scored = scoreLanding(run);
  check('delivery scores 500 + fuel + smooth', scored.points === 500 + 40 * 3 + 200, `pts ${scored.points}`);
  check('smooth flag true', scored.smooth);
  const next = advanceStage(run);
  check('advance moves to stage 2', next === 'next' && run.stageIndex === 1);
  run.stageIndex = 2;
  run.stage = loadStage(2, 1);
  const done = advanceStage(run);
  check('landing stage 3 finishes the run', done === 'done' && run.finished);
}

console.log(`\nunit: ${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
