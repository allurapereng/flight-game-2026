// Deterministic screenshot staging for Island Courier. `?shot=` puts the
// game in a fixed, readable state and the main loop then raises
// window.__shotReady after the first frame, exactly like the kit starter.
// Shots: start (title), play (chase + ring), landing (runway + DELIVERED),
// end (storm + carrier + end screen). Seed picks the route; default 1.
import { PLANE_HALF } from './config.js';
import { groundHeightAt } from './world.js';
import { loadStage } from './stages.js';

function dust(run, x, y, n) {
  for (let i = 0; i < n; i += 1) {
    run.particles.push({
      x: x + (i - n / 2) * 8,
      y: y - 4 - (i % 3) * 4,
      vx: (i % 5 - 2) * 22,
      vy: -20 - (i % 4) * 12,
      life: 0.9,
      maxLife: 0.9,
      color: '#E9C46A',
      size: 5,
    });
  }
}

export function applyShot(run, shot) {
  const plane = run.plane;
  if (shot === 'play') {
    // Mid-stage-1, the third ring waiting ahead, HUD lit, fuel mid-tank.
    // The first two rings are already banked, so the visible ring is the
    // one the plane is flying at.
    run.time = 12.5;
    const target = run.stage.rings[2];
    run.stage.rings[0].passed = true;
    run.stage.rings[1].passed = true;
    plane.distance = target.d - 420;
    plane.y = target.y;
    plane.vy = -30;
    plane.speed = 210;
    plane.throttle = 0.72;
    plane.fuel = 72;
    plane.heading = 4;
    run.score = 200;
    run.ringsHit = 2;
    return 'play';
  }
  if (shot === 'landing') {
    // Wheels on the runway, dust in the air, DELIVERED! banner up.
    run.time = 20.0;
    plane.distance = run.stage.runwayAt + 320;
    plane.y = groundHeightAt(plane.distance, 0, run.seed) - PLANE_HALF;
    plane.vy = 0;
    plane.speed = 130;
    plane.throttle = 0.4;
    plane.gearDown = true;
    plane.landed = true;
    plane.fuel = 41;
    run.score = 1150;
    run.ringsHit = 5;
    run.deliveries = 1;
    for (const r of run.stage.rings) r.passed = true;
    run.banner = { text: 'DELIVERED!', sub: '+680 pts · smooth landing — next leg: CANYON' };
    run.bannerUntil = run.time + 60; // hold the banner for the shot
    dust(run, 400, plane.y + 12, 18);
    return 'play';
  }
  if (shot === 'end') {
    // Storm Ridge finale: carrier deck, lightning mid-flash, end screen.
    run.stageIndex = 2;
    run.stage = loadStage(2, run.seed);
    run.time = 14.05; // lightning cycle 0.05 -> flash on
    plane.distance = run.stage.runwayAt + 420;
    plane.y = groundHeightAt(plane.distance, 2, run.seed) - PLANE_HALF;
    plane.vy = 0;
    plane.speed = 110;
    plane.gearDown = true;
    plane.landed = true;
    plane.fuel = 18;
    run.score = 2450;
    run.ringsHit = 13;
    run.cansHit = 4;
    run.deliveries = 3;
    run.finished = true;
    run.best = 2450;
    run.flashHold = true; // hold one lightning flash for the shot
    return 'end';
  }
  // Default: title screen over the island at golden hour.
  run.time = 12.0;
  plane.distance = 3000;
  plane.y = 300;
  plane.speed = 200;
  plane.throttle = 0.72;
  return 'title';
}
