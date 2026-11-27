// Stages: the three-mission run. One run carries the plane through Island,
// Canyon and Storm Ridge; a landing closes the stage, scores the delivery,
// and opens the next. The final landing ends the run.
import {
  STAGES,
  SCORE_DELIVERY,
  SCORE_SMOOTH,
  SCORE_FUEL_PER_UNIT,
  SMOOTH_VY,
  SMOOTH_SPEED,
  EVENT_LANDED,
} from './config.js';
import { placeRoute } from './world.js';
import { createPlane } from './plane.js';

export function createRun(seed) {
  return {
    seed,
    stageIndex: 0,
    stage: loadStage(0, seed),
    plane: createPlane(),
    score: 0,
    ringsHit: 0,
    cansHit: 0,
    deliveries: 0,
    banner: null, // { text, sub, until } shown briefly
    bannerUntil: 0,
    finished: false,
    crashed: false,
    time: 0,
  };
}

export function loadStage(stageIndex, seed) {
  const cfg = STAGES[stageIndex];
  const route = placeRoute(stageIndex, seed);
  return {
    index: stageIndex,
    name: cfg.name,
    mission: cfg.mission,
    weather: cfg.weather,
    rings: route.rings,
    cans: route.cans,
    runwayAt: cfg.runwayAt,
  };
}

// Score a landing: delivery + smooth bonus + fuel left. Returns the points.
export function scoreLanding(run) {
  const plane = run.plane;
  const smooth = Math.abs(plane.vy) < SMOOTH_VY && plane.speed < SMOOTH_SPEED;
  const fuelBonus = Math.round(plane.fuel * SCORE_FUEL_PER_UNIT);
  const points = SCORE_DELIVERY + fuelBonus + (smooth ? SCORE_SMOOTH : 0);
  run.score += points;
  run.deliveries += 1;
  return { points, smooth, fuelBonus };
}

// Advance after a landing. Returns 'next' or 'done'.
export function advanceStage(run) {
  if (run.stageIndex + 1 >= STAGES.length) {
    run.finished = true;
    return 'done';
  }
  run.stageIndex += 1;
  run.stage = loadStage(run.stageIndex, run.seed);
  run.plane = createPlane();
  // Keep the fuel the pilot landed with, topped up a little for the next leg.
  run.plane.fuel = 65;
  run.banner = {
    text: `STAGE ${run.stageIndex + 1} — ${run.stage.name}`,
    sub: run.stage.mission,
  };
  run.bannerUntil = run.time + 2.6;
  return 'next';
}

// Called from the main loop when the physics step reports a landing.
export function onLanded(run, events) {
  if (!(events & EVENT_LANDED)) return null;
  const scored = scoreLanding(run);
  const next = advanceStage(run);
  if (next === 'done') {
    run.banner = { text: 'ALL DELIVERED!', sub: 'Three parcels, three landings — run complete' };
    run.bannerUntil = run.time + 4;
  } else {
    run.banner = {
      text: 'DELIVERED!',
      sub: `+${scored.points} pts${scored.smooth ? ' · smooth landing' : ''} — next leg: ${run.stage.name}`,
    };
    run.bannerUntil = run.time + 2.6;
  }
  return scored;
}

export function stageProgress(run) {
  return {
    stage: run.stageIndex + 1,
    total: STAGES.length,
    name: run.stage.name,
    mission: run.stage.mission,
    ringsLeft: run.stage.rings.filter((r) => !r.passed && !r.missed).length,
    ringsTotal: run.stage.rings.length,
    distanceToRunway: Math.max(0, Math.round(run.stage.runwayAt - run.plane.distance)),
  };
}
