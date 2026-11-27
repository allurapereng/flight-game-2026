// Island Courier renderer v2: full rewrite after the v1 playtest.
// Cleaner layer pipeline — background, parallax, terrain, runway, pickups,
// plane, weather, overlays — one function per layer, no duplicated
// transforms, and no Math.random in the frame: every wobble is a function
// of time, so the same shot always renders the same frame.
// Pure canvas 2D, procedural; nothing is loaded.
import {
  VIEW_W,
  VIEW_H,
  PLANE_X,
  SKY_TOP,
  SKY_MID,
  SKY_LOW,
  STORM_TOP,
  STORM_MID,
  STORM_LOW,
  SEA_DEEP,
  SEA_LITE,
  SAND,
  PLANE_BODY,
  PLANE_RED,
  HUD_BG,
  HUD_ACCENT,
  HUD_OK,
  HUD_BAD,
  RING_COLOR,
  SEA_Y,
} from './config.js';
import { groundHeightAt, farRidgeY, midHillY } from './world.js';
import { drawHud } from './hud.js';
import { hash1 } from './random.js';

// Deterministic wobble in [-1, 1] from time — replaces Math.random in v1.
function wobble(time, salt, freq) {
  return Math.sin(time * freq + salt * 12.9898) * 0.5 + Math.sin(time * freq * 2.7 + salt * 4.7) * 0.5;
}

// --- layer 1: sky, sun, clouds ------------------------------------------
function drawBackground(ctx, run, time) {
  const storm = run.stage.weather === 'storm';
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  if (storm) {
    sky.addColorStop(0, STORM_TOP);
    sky.addColorStop(0.55, STORM_MID);
    sky.addColorStop(1, STORM_LOW);
  } else {
    sky.addColorStop(0, SKY_TOP);
    sky.addColorStop(0.5, SKY_MID);
    sky.addColorStop(1, SKY_LOW);
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Low sun with a halo; the storm dims it to a copper coin.
  const sunX = 980;
  const sunY = 250;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 200);
  halo.addColorStop(0, storm ? 'rgba(242, 201, 76, 0.30)' : 'rgba(255, 236, 180, 0.9)');
  halo.addColorStop(1, 'rgba(255, 236, 180, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 210, sunY - 210, 420, 420);
  ctx.fillStyle = storm ? '#E8B04B' : '#FFF3C4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();

  // Clouds drift slowly; storm clouds are low and dark.
  ctx.fillStyle = storm ? 'rgba(31, 42, 68, 0.8)' : 'rgba(244, 241, 222, 0.20)';
  for (let i = 0; i < 7; i += 1) {
    const speed = 5 + i * 1.8;
    const cx = ((hash1(i * 7 + 3) * 1600 + time * speed) % 1500) - 110;
    const cy = 60 + hash1(i * 13 + 11) * 180;
    const cw = 90 + hash1(i * 5 + 1) * 130;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, 15 + hash1(i * 3 + 8) * 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- layer 2: parallax ridges --------------------------------------------
function drawParallax(ctx, run) {
  const ridge = (fn, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 16) {
      const worldD = run.plane.distance * 0.25 + (x - PLANE_X);
      ctx.lineTo(x, fn(worldD, run.seed));
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
  };
  ridge(farRidgeY, 'rgba(90, 70, 110, 0.55)');
  ridge(midHillY, 'rgba(60, 80, 90, 0.65)');
}

// --- layer 3: sea, terrain, runway ----------------------------------------
function drawSeaAndTerrain(ctx, run) {
  const dist = run.plane.distance;
  const sea = ctx.createLinearGradient(0, SEA_Y - 40, 0, VIEW_H);
  sea.addColorStop(0, SEA_LITE);
  sea.addColorStop(1, SEA_DEEP);
  ctx.fillStyle = sea;
  ctx.fillRect(0, SEA_Y - 40, VIEW_W, VIEW_H - SEA_Y + 40);

  // Sun glitter on the water: a shimmering band under the sun.
  ctx.fillStyle = 'rgba(255, 220, 140, 0.20)';
  for (let i = 0; i < 10; i += 1) {
    const gx = 860 + wobble(run.time + i, i, 1.3) * 130;
    const gy = SEA_Y + 12 + i * 8;
    ctx.fillRect(gx, gy, 60 + i * 8, 2);
  }

  // Near ground: the collision terrain with a sandy crest.
  const ground = ctx.createLinearGradient(0, 420, 0, VIEW_H);
  ground.addColorStop(0, '#46684F');
  ground.addColorStop(1, '#2C4636');
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 16) {
    ctx.lineTo(x, groundHeightAt(dist + (x - PLANE_X), run.stageIndex, run.seed));
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = SAND;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 16) {
    const y = groundHeightAt(dist + (x - PLANE_X), run.stageIndex, run.seed);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawRunway(ctx, run) {
  const cfg = run.stage;
  const dist = run.plane.distance;
  const startX = PLANE_X + (cfg.runwayAt - dist);
  const endX = PLANE_X + (cfg.runwayAt + 1100 - dist);
  if (endX < -40 || startX > VIEW_W + 40) return;
  const groundY = SEA_Y - 26;
  const storm = cfg.weather === 'storm';
  ctx.fillStyle = storm ? '#3A3F4A' : '#4A4A52';
  ctx.fillRect(startX, groundY, endX - startX, 12);
  ctx.fillStyle = storm ? HUD_ACCENT : '#F4F1DE';
  for (let x = startX + 20; x < endX - 30; x += 70) {
    ctx.fillRect(x, groundY + 4, 34, 4);
  }
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(storm ? 'CV-09' : '09', startX + 60, groundY - 12);
  ctx.textAlign = 'left';
  if (storm) {
    // Carrier island tower at the far end of the deck.
    ctx.fillStyle = '#2B2F38';
    ctx.fillRect(endX - 90, groundY - 64, 46, 64);
    ctx.fillStyle = HUD_ACCENT;
    ctx.fillRect(endX - 84, groundY - 58, 34, 6);
    ctx.fillStyle = '#F4F1DE';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('TOWER', endX - 84, groundY - 44);
  }
}

// --- layer 4: rings and fuel cans -----------------------------------------
function drawPickups(ctx, run, time) {
  const dist = run.plane.distance;
  for (const ring of run.stage.rings) {
    if (ring.passed) continue;
    const x = PLANE_X + (ring.d - dist);
    if (x < -90 || x > VIEW_W + 90) continue;
    const pulse = 0.75 + Math.sin(time * 4 + ring.d) * 0.25;
    const glow = ctx.createRadialGradient(x, ring.y, ring.r * 0.3, x, ring.y, ring.r * 1.5);
    glow.addColorStop(0, `rgba(242, 201, 76, ${0.35 * pulse})`);
    glow.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - ring.r * 1.6, ring.y - ring.r * 1.6, ring.r * 3.2, ring.r * 3.2);
    ctx.strokeStyle = RING_COLOR;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 241, 222, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.r - 8, 0, Math.PI * 2);
    ctx.stroke();
    // Chevron above, and the distance to the ring under it.
    ctx.fillStyle = RING_COLOR;
    ctx.beginPath();
    ctx.moveTo(x, ring.y - ring.r - 26);
    ctx.lineTo(x - 12, ring.y - ring.r - 8);
    ctx.lineTo(x + 12, ring.y - ring.r - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 241, 222, 0.85)';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.max(0, Math.round(ring.d - dist))} m`, x, ring.y + ring.r + 22);
    ctx.textAlign = 'left';
  }
  for (const can of run.stage.cans) {
    if (can.taken) continue;
    const x = PLANE_X + (can.d - dist);
    if (x < -40 || x > VIEW_W + 40) continue;
    const y = can.y + Math.sin(time * 3 + can.d) * 5;
    ctx.fillStyle = '#2ECC71';
    ctx.beginPath();
    ctx.roundRect(x - 14, y - 18, 28, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#F4F1DE';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F', x, y + 6);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(46, 204, 113, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 26 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// --- layer 5: the courier plane -------------------------------------------
function drawPlane(ctx, run, time) {
  const plane = run.plane;
  const blink = Math.floor(time * 2) % 2 === 0;
  const flameLen = 14 + wobble(time, 3, 22) * 6;

  // Soft shadow on the ground when the plane is low.
  const ground = groundHeightAt(plane.distance, run.stageIndex, run.seed);
  const heightAbove = Math.max(0, ground - plane.y);
  if (heightAbove < 260) {
    const a = (1 - heightAbove / 260) * 0.3;
    ctx.fillStyle = `rgba(20, 24, 36, ${a})`;
    ctx.beginPath();
    ctx.ellipse(PLANE_X, ground + 6, 46, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Speed lines while boosting.
  if (run.input && run.input.boost && plane.fuel > 0) {
    ctx.strokeStyle = 'rgba(244, 241, 222, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const ly = 120 + hash1(i * 11) * 480;
      const lx = ((hash1(i * 7) * 1400 - time * 900) % 1400 + 1400) % 1400 - 60;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 90, ly);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(PLANE_X, plane.y);
  ctx.rotate(plane.bank * 0.28 + plane.vy / 900);

  // Boost flame, inside the same transform as the body.
  if (run.input && run.input.boost && plane.fuel > 0) {
    ctx.fillStyle = '#FF9F1C';
    ctx.beginPath();
    ctx.moveTo(-34, -4);
    ctx.lineTo(-34 - flameLen - 22, 0);
    ctx.lineTo(-34, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFE66D';
    ctx.beginPath();
    ctx.moveTo(-34, -2);
    ctx.lineTo(-34 - flameLen, 0);
    ctx.lineTo(-34, 3);
    ctx.closePath();
    ctx.fill();
  }
  // Tail fin.
  ctx.fillStyle = PLANE_RED;
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.lineTo(-40, -22);
  ctx.lineTo(-30, -22);
  ctx.lineTo(-18, -6);
  ctx.closePath();
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = '#D8D3BC';
  ctx.beginPath();
  ctx.moveTo(-8, -2);
  ctx.lineTo(-26, -16);
  ctx.lineTo(-18, -16);
  ctx.lineTo(2, -3);
  ctx.closePath();
  ctx.fill();
  // Fuselage.
  ctx.fillStyle = PLANE_BODY;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-20, -11, 6, -9);
  ctx.quadraticCurveTo(30, -7, 40, 0);
  ctx.quadraticCurveTo(30, 8, 4, 9);
  ctx.quadraticCurveTo(-22, 10, -34, 0);
  ctx.closePath();
  ctx.fill();
  // Red courier stripe.
  ctx.fillStyle = PLANE_RED;
  ctx.fillRect(-28, -2, 52, 5);
  // Cockpit glass.
  ctx.fillStyle = '#2D4059';
  ctx.beginPath();
  ctx.ellipse(16, -7, 10, 6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.8)';
  ctx.beginPath();
  ctx.ellipse(18, -8, 6, 3.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  // Main wing toward the viewer.
  ctx.fillStyle = '#E8E3CC';
  ctx.beginPath();
  ctx.moveTo(-2, 2);
  ctx.lineTo(-14, 22);
  ctx.lineTo(-4, 22);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  // Navigation lights: red port, green starboard, white tail strobe.
  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.arc(-10, 20, blink ? 4 : 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2ECC71';
  ctx.beginPath();
  ctx.arc(6, 3, blink ? 4 : 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-34, 0, blink ? 3.5 : 2, 0, Math.PI * 2);
  ctx.fill();
  // Landing gear when down.
  if (plane.gearDown || plane.landed) {
    ctx.strokeStyle = '#2B2F38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-12, 16);
    ctx.moveTo(16, 8);
    ctx.lineTo(16, 16);
    ctx.stroke();
    ctx.fillStyle = '#1A1D24';
    ctx.beginPath();
    ctx.arc(-12, 18, 4, 0, Math.PI * 2);
    ctx.arc(16, 18, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- layer 6: particles, rain, lightning ----------------------------------
function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a * 0.9;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, run, time) {
  if (run.stage.weather !== 'storm') return;
  // Rain streaks, positions from hashed drops and time.
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const rx = ((hash1(i * 31) * 1400 + time * 320) % 1400) - 60;
    const ry = ((hash1(i * 17) * 800 + time * 520) % 800) - 40;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 8, ry + 22);
  }
  ctx.stroke();
  // Lightning: one flash per ~7 s, bolt seeded by the flash index.
  // flashHold (set by the end shot) keeps one flash on for the picture.
  const cycle = time % 7;
  if (cycle < 0.18 || run.flashHold) {
    const a = run.flashHold ? 0.22 : cycle < 0.09 ? 0.28 : 0.12;
    ctx.fillStyle = `rgba(220, 230, 255, ${a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const flashIndex = Math.floor(time / 7);
    ctx.strokeStyle = 'rgba(255, 255, 240, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    let bx = 900;
    let by = 0;
    ctx.moveTo(bx, by);
    for (let s = 0; s < 6; s += 1) {
      bx += (hash1(s * 7 + flashIndex * 13) - 0.5) * 70;
      by += 90;
      ctx.lineTo(bx, by);
    }
    ctx.stroke();
  }
}

// --- layer 7: overlays -----------------------------------------------------
function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(20, 24, 36, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawTitle(ctx) {
  dim(ctx, 0.42);
  ctx.textAlign = 'center';
  ctx.fillStyle = HUD_ACCENT;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('MAKE.FUN · FLIGHT GAME', VIEW_W / 2, 150);
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText('ISLAND COURIER', VIEW_W / 2, 240);
  ctx.fillStyle = '#E76F51';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText('— STORM EDITION —', VIEW_W / 2, 285);
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillText('Fly the canyon rings, mind the fuel, and land every parcel.', VIEW_W / 2, 330);
  ctx.fillText('Three stages: Island · Canyon · Storm Ridge.', VIEW_W / 2, 358);
  ctx.fillStyle = HUD_BG;
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 200, 400, 400, 56, 12);
  ctx.fill();
  ctx.strokeStyle = HUD_ACCENT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = HUD_ACCENT;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO FLY', VIEW_W / 2, 436);
  ctx.fillStyle = '#C9CFD8';
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText('↑ ↓ pitch · ← → bank · SHIFT boost · SPACE flare · P pause · M mute', VIEW_W / 2, 500);
  ctx.fillText('Drag the THROTTLE slider with the mouse. Land gently on the runway.', VIEW_W / 2, 526);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  dim(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 330);
  ctx.font = '400 19px system-ui, sans-serif';
  ctx.fillText('Press P or click to resume · R to restart the run', VIEW_W / 2, 375);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, run) {
  dim(ctx, 0.55);
  ctx.textAlign = 'center';
  if (run.finished) {
    ctx.fillStyle = HUD_ACCENT;
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('ALL DELIVERED!', VIEW_W / 2, 290);
    ctx.fillStyle = '#F4F1DE';
    ctx.font = '400 20px system-ui, sans-serif';
    ctx.fillText('Three parcels, three landings — the islands eat tonight.', VIEW_W / 2, 335);
  } else {
    ctx.fillStyle = '#E63946';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('CRASHED', VIEW_W / 2, 290);
    ctx.fillStyle = '#F4F1DE';
    ctx.font = '400 20px system-ui, sans-serif';
    ctx.fillText('Three hits and the courier is down. The parcels will wait.', VIEW_W / 2, 335);
  }
  ctx.fillStyle = HUD_ACCENT;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${run.score}`, VIEW_W / 2, 400);
  ctx.fillStyle = '#C9CFD8';
  ctx.font = '400 18px system-ui, sans-serif';
  ctx.fillText(`Rings ${run.ringsHit} · Fuel cans ${run.cansHit} · Deliveries ${run.deliveries}`, VIEW_W / 2, 440);
  if (run.best !== null && run.best !== undefined) {
    ctx.fillText(`Best score: ${run.best}`, VIEW_W / 2, 470);
  }
  ctx.fillStyle = HUD_BG;
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - 130, 500, 260, 50, 10);
  ctx.fill();
  ctx.strokeStyle = HUD_ACCENT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = HUD_ACCENT;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('↻  PRESS R TO FLY AGAIN', VIEW_W / 2, 533);
  ctx.textAlign = 'left';
}

function drawBanner(ctx, run) {
  if (!run.banner || run.time > run.bannerUntil) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(37, 43, 56, 0.85)';
  const w = 560;
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - w / 2, 130, w, 86, 12);
  ctx.fill();
  ctx.strokeStyle = HUD_ACCENT;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = HUD_ACCENT;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText(run.banner.text, VIEW_W / 2, 168);
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '400 16px system-ui, sans-serif';
  ctx.fillText(run.banner.sub, VIEW_W / 2, 196);
  ctx.textAlign = 'left';
}

// --- main entry ------------------------------------------------------------
export function drawScene(ctx, run, particles, screen) {
  const time = run.time;
  const shake = run.shake > 0 ? run.shake : 0;
  ctx.save();
  if (shake > 0) {
    ctx.translate(wobble(time, 91, 31) * shake * 6, wobble(time, 47, 27) * shake * 6);
  }
  drawBackground(ctx, run, time);
  drawParallax(ctx, run);
  drawSeaAndTerrain(ctx, run);
  drawRunway(ctx, run);
  drawPickups(ctx, run, time);
  drawPlane(ctx, run, time);
  drawParticles(ctx, particles);
  drawWeather(ctx, run, time);
  ctx.restore();

  if (screen === 'play' || screen === 'paused') drawHud(ctx, run);
  drawBanner(ctx, run);
  if (screen === 'title') drawTitle(ctx);
  if (screen === 'paused') drawPaused(ctx);
  if (screen === 'end') drawEnd(ctx, run);

  if (run.muted) {
    ctx.fillStyle = 'rgba(244, 241, 222, 0.8)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', VIEW_W - 20, VIEW_H - 90);
    ctx.textAlign = 'left';
  }
}

export { HUD_OK, HUD_BAD };
