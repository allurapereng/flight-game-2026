// Island Courier renderer v3: 64-bit upgrade over the v2 (16-bit) look.
// Same layer pipeline and same deterministic rules as v2 — background,
// parallax, terrain, runway, pickups, plane, weather, overlays — one
// function per layer, no Math.random in the frame: every wobble is a
// function of time, so the same shot always renders the same frame.
// Pure canvas 2D, procedural; nothing is loaded.
// 64-bit = deeper colour depth (7-stop sky, 4-stop sea, gradient-filled
// sprites), layered sprites (rivets, glass glare, wing shading, shaded
// clouds with 3 layers), a third parallax layer (distant islands), and
// richer particles/weather. Readability is protected: HUD geometry,
// ring/fuel sizes and the plane silhouette are untouched.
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
import { groundHeightAt, farRidgeY, midHillY, runwayFlatAt } from './world.js';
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
    // 64-bit storm: 5 stops, mauve top through bruised purple to ink.
    sky.addColorStop(0, '#8A6A7E');
    sky.addColorStop(0.3, STORM_TOP);
    sky.addColorStop(0.55, STORM_MID);
    sky.addColorStop(0.8, '#33284A');
    sky.addColorStop(1, STORM_LOW);
  } else {
    // 64-bit sunset: 7 stops, pale gold up top to deep dusk at the bottom.
    sky.addColorStop(0, '#FBD35A');
    sky.addColorStop(0.18, '#F7B733');
    sky.addColorStop(0.38, SKY_TOP);
    sky.addColorStop(0.58, SKY_MID);
    sky.addColorStop(0.74, '#C65D7B');
    sky.addColorStop(0.88, '#8E4A6B');
    sky.addColorStop(1, SKY_LOW);
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Warm haze band hugging the horizon — the sky bleeding into the sea.
  const haze = ctx.createLinearGradient(0, SEA_Y - 130, 0, SEA_Y + 10);
  haze.addColorStop(0, 'rgba(255, 200, 120, 0)');
  haze.addColorStop(0.6, storm ? 'rgba(122, 90, 110, 0.18)' : 'rgba(255, 190, 110, 0.22)');
  haze.addColorStop(1, 'rgba(255, 190, 110, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, SEA_Y - 130, VIEW_W, 140);

  // Low sun with a halo; the storm dims it to a copper coin.
  const sunX = 980;
  const sunY = 250;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  halo.addColorStop(0, storm ? 'rgba(242, 201, 76, 0.30)' : 'rgba(255, 236, 180, 0.9)');
  halo.addColorStop(1, 'rgba(255, 236, 180, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 250, sunY - 250, 500, 500);
  // Second, wider and dimmer outer halo.
  const halo2 = ctx.createRadialGradient(sunX, sunY, 60, sunX, sunY, 340);
  halo2.addColorStop(0, storm ? 'rgba(242, 201, 76, 0.08)' : 'rgba(255, 236, 180, 0.25)');
  halo2.addColorStop(1, 'rgba(255, 236, 180, 0)');
  ctx.fillStyle = halo2;
  ctx.fillRect(sunX - 350, sunY - 350, 700, 700);
  // Third, faintest wash so the glow never bands at its edge.
  const halo3 = ctx.createRadialGradient(sunX, sunY, 180, sunX, sunY, 460);
  halo3.addColorStop(0, storm ? 'rgba(242, 201, 76, 0.04)' : 'rgba(255, 236, 180, 0.10)');
  halo3.addColorStop(1, 'rgba(255, 236, 180, 0)');
  ctx.fillStyle = halo3;
  ctx.fillRect(sunX - 470, sunY - 470, 940, 940);
  // Sun disc: radial gradient, hot core fading to a softer rim.
  const disc = ctx.createRadialGradient(sunX - 8, sunY - 8, 4, sunX, sunY, 52);
  disc.addColorStop(0, storm ? '#F2C94C' : '#FFFBE0');
  disc.addColorStop(0.6, storm ? '#E8B04B' : '#FFF3C4');
  disc.addColorStop(1, storm ? '#D89A3E' : '#F2C94C');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();

  // High thin cloud streaks, far above the puffy clouds — depth cue.
  for (let i = 0; i < 4; i += 1) {
    const sx = ((hash1(i * 17 + 2) * 1500 + time * 3) % 1500) - 110;
    const sy = 34 + hash1(i * 11 + 5) * 46;
    const sw = 120 + hash1(i * 7 + 9) * 160;
    ctx.fillStyle = storm ? 'rgba(140, 120, 150, 0.16)' : 'rgba(255, 240, 210, 0.22)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds drift slowly; storm clouds are low and dark. 64-bit shading:
  // three stacked ellipses per cloud — a dim base, a mid body, and a
  // bright top — plus a soft shadow ellipse underneath, so each cloud
  // reads as a volume instead of a flat blob.
  for (let i = 0; i < 9; i += 1) {
    const speed = 5 + i * 1.8;
    const cx = ((hash1(i * 7 + 3) * 1600 + time * speed) % 1500) - 110;
    const cy = 60 + hash1(i * 13 + 11) * 180;
    const cw = 90 + hash1(i * 5 + 1) * 130;
    const ch = 15 + hash1(i * 3 + 8) * 14;
    const base = storm ? 'rgba(24, 32, 52, 0.55)' : 'rgba(214, 190, 170, 0.28)';
    const mid = storm ? 'rgba(31, 42, 68, 0.8)' : 'rgba(244, 241, 222, 0.20)';
    const top = storm ? 'rgba(96, 84, 122, 0.55)' : 'rgba(255, 233, 201, 0.5)';
    const lit = storm ? 'rgba(150, 130, 170, 0.35)' : 'rgba(255, 248, 220, 0.65)';
    // Shadow under the cloud.
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.ellipse(cx, cy + ch * 0.55, cw * 0.95, ch * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = mid;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bright top.
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.ellipse(cx - cw * 0.08, cy - ch * 0.35, cw * 0.62, ch * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Hot rim on the sun side.
    ctx.fillStyle = lit;
    ctx.beginPath();
    ctx.ellipse(cx + cw * 0.22, cy - ch * 0.5, cw * 0.3, ch * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- layer 2: parallax ridges --------------------------------------------
// Third parallax layer (64-bit): distant island silhouettes, drifting
// at 8% of the flight speed so they feel far away. Fixed world spots,
// hazy purple-grey, one low mound and one peaked volcano each.
function drawFarIslands(ctx, run) {
  const dist = run.plane.distance;
  for (let k = 0; k < 3; k += 1) {
    const worldD = k * 2600 + 700 + hash1(k * 23 + 4) * 600;
    const sx = PLANE_X + (worldD - dist * 0.08);
    if (sx < -260 || sx > VIEW_W + 260) continue;
    const w = 220 + hash1(k * 9 + 1) * 140;
    const h = 200 + hash1(k * 5 + 7) * 80;
    const baseY = SEA_Y - 30;
    const storm = run.stage.weather === 'storm';
    ctx.fillStyle = storm ? 'rgba(58, 48, 74, 0.5)' : 'rgba(122, 88, 112, 0.42)';
    ctx.beginPath();
    ctx.moveTo(sx - w / 2, baseY);
    ctx.quadraticCurveTo(sx - w * 0.28, baseY - h * 0.55, sx - w * 0.08, baseY - h);
    ctx.quadraticCurveTo(sx + w * 0.05, baseY - h * 0.7, sx + w * 0.22, baseY - h * 0.45);
    ctx.quadraticCurveTo(sx + w * 0.4, baseY - h * 0.2, sx + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
    // Sunlit rim on the peak.
    ctx.strokeStyle = storm ? 'rgba(180, 150, 180, 0.25)' : 'rgba(255, 220, 160, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.08, baseY - h);
    ctx.quadraticCurveTo(sx + w * 0.05, baseY - h * 0.7, sx + w * 0.22, baseY - h * 0.45);
    ctx.stroke();
  }
}

function drawParallax(ctx, run) {
  const ridge = (fn, color, factor) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (let x = 0; x <= VIEW_W; x += 16) {
      const worldD = run.plane.distance * factor + (x - PLANE_X);
      ctx.lineTo(x, fn(worldD, run.seed));
    }
    ctx.lineTo(VIEW_W, VIEW_H);
    ctx.closePath();
    ctx.fill();
  };
  ridge(farRidgeY, 'rgba(160, 110, 90, 0.55)', 0.25);
  ridge(midHillY, 'rgba(52, 78, 96, 0.78)', 0.25);
  // Near ridge (64-bit): a darker, lower tree line scrolling faster, so
  // the parallax stack reads far → mid → near. Same shape family, new seed.
  const nearY = (d, seed) => midHillY(d, seed + 1700) + 90;
  ridge(nearY, 'rgba(38, 58, 74, 0.85)', 0.45);
}

// --- layer 3: sea, terrain, runway ----------------------------------------
function drawSeaAndTerrain(ctx, run) {
  const dist = run.plane.distance;
  const sea = ctx.createLinearGradient(0, SEA_Y - 40, 0, VIEW_H);
  // 64-bit sea: 4 stops, sunlit lite through mid to deep and a dark bed.
  sea.addColorStop(0, '#5A97B8');
  sea.addColorStop(0.35, '#4E8AB0');
  sea.addColorStop(0.7, SEA_DEEP);
  sea.addColorStop(1, '#12233C');
  ctx.fillStyle = sea;
  ctx.fillRect(0, SEA_Y - 40, VIEW_W, VIEW_H - SEA_Y + 40);

  // Bright horizon line where sea meets sky.
  ctx.fillStyle = 'rgba(255, 220, 140, 0.5)';
  ctx.fillRect(0, SEA_Y - 1, VIEW_W, 2);
  // Faint second horizon shimmer just below the first.
  ctx.fillStyle = 'rgba(255, 220, 140, 0.18)';
  ctx.fillRect(0, SEA_Y + 3, VIEW_W, 1);

  // Sun glitter on the water: a shimmering column under the sun, longer
  // and denser than v2, with a bright core and fading edges.
  for (let i = 0; i < 18; i += 1) {
    const t = i / 17;
    const spread = 40 + t * 150;
    const gx = 980 + wobble(run.time + i, i, 1.3) * spread;
    const gy = SEA_Y + 12 + i * 6;
    const gw = (70 - t * 20) * (1 - Math.abs(wobble(run.time, i + 40, 2)) * 0.3);
    ctx.fillStyle = `rgba(255, 220, 140, ${0.26 - t * 0.14})`;
    ctx.fillRect(gx - gw / 2, gy, gw, 2);
  }

  // 64-bit wave strokes: more of them, three widths, alpha by depth so
  // near waves read brighter than far ones.
  for (let i = 0; i < 36; i += 1) {
    const wx = ((hash1(i * 13 + 5) * 1600 + run.time * 12) % 1500) - 110;
    const wy = SEA_Y + 10 + hash1(i * 7 + 2) * 70;
    const ww = 24 + hash1(i * 3 + 9) * 44;
    const depth = (wy - SEA_Y) / 80;
    ctx.strokeStyle = `rgba(200, 225, 245, ${0.08 + depth * 0.18})`;
    ctx.lineWidth = hash1(i * 5 + 6) > 0.7 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + ww, wy);
    ctx.stroke();
  }
  // Whitecaps: short bright strokes that crest and break.
  for (let i = 0; i < 8; i += 1) {
    const wx = ((hash1(i * 29 + 3) * 1500 + run.time * 26) % 1500) - 110;
    const wy = SEA_Y + 14 + hash1(i * 11 + 8) * 56;
    ctx.strokeStyle = `rgba(240, 248, 255, ${0.35 + wobble(run.time, i, 1.1) * 0.15})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + 16 + hash1(i * 3 + 2) * 18, wy);
    ctx.stroke();
  }

  // Near ground: the collision terrain with a sandy crest.
  const ground = ctx.createLinearGradient(0, 420, 0, VIEW_H);
  ground.addColorStop(0, '#6B9478');
  ground.addColorStop(0.35, '#5C8266');
  ground.addColorStop(0.65, '#46684F');
  ground.addColorStop(1, '#2A4534');
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 16) {
    ctx.lineTo(x, groundHeightAt(dist + (x - PLANE_X), run.stageIndex, run.seed));
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();

  // Crest polyline, reused for the beach, strata and crest strokes.
  const crest = [];
  for (let x = 0; x <= VIEW_W; x += 16) {
    crest.push([x, groundHeightAt(dist + (x - PLANE_X), run.stageIndex, run.seed)]);
  }
  const strokeCrest = (offset, color, width, alpha) => {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    crest.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x, y + offset);
      else ctx.lineTo(x, y + offset);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  if (run.stageIndex === 0) {
    // Island beach: a sandy strip hugging the crest.
    strokeCrest(5, SAND, 10, 0.35);
  }
  if (run.stageIndex === 1) {
    // Canyon rock strata: four bands parallel to the crest, each with a
    // bright top edge so the layers read in depth.
    strokeCrest(18, '#B0703C', 6, 0.5);
    strokeCrest(16, '#E8A868', 2, 0.5);
    strokeCrest(38, '#8A5A30', 8, 0.5);
    strokeCrest(36, '#C08050', 2, 0.5);
    strokeCrest(62, '#6B4423', 10, 0.5);
    strokeCrest(60, '#9A6A40', 2, 0.5);
    strokeCrest(88, '#4E3018', 10, 0.5);
  }
  strokeCrest(0, SAND, 5, 1);
  strokeCrest(0, '#F2E6B8', 2, 1);

  // Foam where low land meets the water: white dashes along the crest
  // wherever the ground dips near sea level. Island stage only.
  if (run.stageIndex === 0) {
    ctx.strokeStyle = 'rgba(244, 250, 252, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < crest.length; i += 1) {
      const [x, y] = crest[i];
      if (y > SEA_Y - 24 && hash1(i * 7 + 21) > 0.45) {
        ctx.beginPath();
        ctx.moveTo(x, y + 3);
        ctx.lineTo(x + 12, y + 3 + wobble(run.time, i, 1.4) * 2);
        ctx.stroke();
      }
    }
  }

  // Ground texture: deterministic stipple dots and grass tufts on the
  // crest, so the terrain reads as ground instead of a flat fill.
  for (let i = 0; i < 48; i += 1) {
    const tx = hash1(i * 19 + 2) * VIEW_W;
    const worldD = dist + (tx - PLANE_X);
    const gy = groundHeightAt(worldD, run.stageIndex, run.seed);
    const ty = gy + 8 + hash1(i * 13 + 5) * Math.max(8, VIEW_H - gy - 12);
    if (ty > VIEW_H - 4) continue;
    ctx.fillStyle = `rgba(20, 40, 26, ${0.18 + hash1(i * 3 + 8) * 0.2})`;
    ctx.beginPath();
    ctx.arc(tx, ty, 1.5 + hash1(i * 7 + 1) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7FA96B';
  ctx.lineWidth = 1.5;
  for (let x = 24; x < VIEW_W; x += 48) {
    if (hash1(x * 0.37 + 3) < 0.55) continue;
    const worldD = dist + (x - PLANE_X);
    const gy = groundHeightAt(worldD, run.stageIndex, run.seed);
    if (gy > SEA_Y - 8) continue;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x - 3, gy - 7);
    ctx.moveTo(x, gy);
    ctx.lineTo(x, gy - 8);
    ctx.moveTo(x, gy);
    ctx.lineTo(x + 3, gy - 7);
    ctx.stroke();
  }

  // Canyon rock spires: small dark triangles rising off the crest.
  if (run.stageIndex === 1) {
    for (let k = 0; k < 6; k += 1) {
      if (hash1(k * 17 + 4) < 0.5) continue;
      const worldD = dist - 300 + k * 260 + (hash1(k * 3 + 9) - 0.5) * 90;
      const px = PLANE_X + (worldD - dist);
      if (px < 20 || px > VIEW_W - 20) continue;
      const gy = groundHeightAt(worldD, run.stageIndex, run.seed);
      const h = 26 + hash1(k * 11 + 2) * 30;
      ctx.fillStyle = '#5A3A22';
      ctx.beginPath();
      ctx.moveTo(px - 14, gy);
      ctx.lineTo(px, gy - h);
      ctx.lineTo(px + 14, gy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(232, 168, 104, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, gy - h);
      ctx.lineTo(px + 14, gy);
      ctx.stroke();
    }
  }

  // Island palms: deterministic from hash(distance), on land above the
  // sea and outside the flat runway zone. Visual only, max ~6 on screen.
  // 64-bit: 6 fronds, coconuts, a shaded two-tone trunk.
  if (run.stageIndex === 0) {
    let drawn = 0;
    for (let k = 0; k < 8 && drawn < 6; k += 1) {
      const worldD = dist - 200 + k * 220 + (hash1(k * 3 + 1) - 0.5) * 80;
      const px = PLANE_X + (worldD - dist);
      if (px < 0 || px > VIEW_W) continue;
      const gy = groundHeightAt(worldD, run.stageIndex, run.seed);
      if (gy >= SEA_Y - 6) continue;
      if (runwayFlatAt(worldD, run.stage) !== null) continue;
      const lean = (hash1(k * 5 + 2) - 0.5) * 4;
      const topX = px + lean;
      const topY = gy - 14;
      ctx.strokeStyle = '#8A5A30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, gy);
      ctx.lineTo(topX, topY);
      ctx.stroke();
      ctx.strokeStyle = '#6B4423';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, gy);
      ctx.lineTo(topX, topY);
      ctx.stroke();
      // Coconuts.
      ctx.fillStyle = '#5A3A22';
      ctx.beginPath();
      ctx.arc(topX - 3, topY + 2, 2.5, 0, Math.PI * 2);
      ctx.arc(topX + 3, topY + 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Six drooping fronds.
      ctx.strokeStyle = '#3A7D44';
      ctx.lineWidth = 2;
      const fronds = [
        [-14, 3, -7, -7], [-10, -4, -4, -9], [-3, -8, 2, -10],
        [4, -8, 8, -9], [9, -5, 13, -2], [13, 1, 15, 5],
      ];
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of fronds) {
        ctx.moveTo(topX, topY);
        ctx.quadraticCurveTo(topX + x1, topY + y1, topX + x2, topY + y2);
      }
      ctx.stroke();
      drawn += 1;
    }
    // Low bushes on the beach grass.
    for (let k = 0; k < 5; k += 1) {
      const worldD = dist - 100 + k * 300 + (hash1(k * 7 + 6) - 0.5) * 100;
      const px = PLANE_X + (worldD - dist);
      if (px < 10 || px > VIEW_W - 10) continue;
      const gy = groundHeightAt(worldD, run.stageIndex, run.seed);
      if (gy >= SEA_Y - 6) continue;
      if (runwayFlatAt(worldD, run.stage) !== null) continue;
      ctx.fillStyle = '#2F6B3A';
      ctx.beginPath();
      ctx.arc(px, gy - 4, 7 + hash1(k * 3 + 2) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(127, 169, 107, 0.7)';
      ctx.beginPath();
      ctx.arc(px - 2, gy - 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRunway(ctx, run, time) {
  const cfg = run.stage;
  const dist = run.plane.distance;
  const startX = PLANE_X + (cfg.runwayAt - dist);
  const endX = PLANE_X + (cfg.runwayAt + 1100 - dist);
  if (endX < -40 || startX > VIEW_W + 40) return;
  const groundY = SEA_Y - 26;
  const storm = cfg.weather === 'storm';
  // Deck: gradient, lighter at the near edge, darker toward the far end.
  const deck = ctx.createLinearGradient(startX, 0, endX, 0);
  deck.addColorStop(0, storm ? '#464B58' : '#565660');
  deck.addColorStop(1, storm ? '#2E323C' : '#3E3E46');
  ctx.fillStyle = deck;
  ctx.fillRect(startX, groundY, endX - startX, 12);
  // Deck edge: bright lip along the top, dark line under it.
  ctx.fillStyle = 'rgba(244, 241, 222, 0.5)';
  ctx.fillRect(startX, groundY, endX - startX, 1.5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(startX, groundY + 11, endX - startX, 1);
  // Centre dashes on every deck, not just the island strip.
  ctx.fillStyle = storm ? HUD_ACCENT : '#F4F1DE';
  for (let x = startX + 20; x < endX - 30; x += 70) {
    ctx.fillRect(x, groundY + 4, 34, 4);
  }
  // Arrestor wires: two thin dark cables across the deck.
  ctx.strokeStyle = 'rgba(20, 22, 28, 0.7)';
  ctx.lineWidth = 1.5;
  for (const wx of [startX + 260, startX + 420]) {
    if (wx < endX - 20) {
      ctx.beginPath();
      ctx.moveTo(wx, groundY + 1);
      ctx.lineTo(wx, groundY + 11);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(storm ? 'CV-09' : '09', startX + 60, groundY - 12);
  ctx.textAlign = 'left';
  if (storm) {
    // Carrier island tower at the far end of the deck.
    const tower = ctx.createLinearGradient(endX - 90, 0, endX - 44, 0);
    tower.addColorStop(0, '#343945');
    tower.addColorStop(1, '#23262E');
    ctx.fillStyle = tower;
    ctx.fillRect(endX - 90, groundY - 64, 46, 64);
    // Antenna mast with a blinking red beacon.
    ctx.strokeStyle = '#1A1D24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(endX - 67, groundY - 64);
    ctx.lineTo(endX - 67, groundY - 84);
    ctx.stroke();
    const blink = Math.floor(time * 2) % 2 === 0;
    const beacon = ctx.createRadialGradient(endX - 67, groundY - 86, 1, endX - 67, groundY - 86, 9);
    beacon.addColorStop(0, blink ? 'rgba(255, 59, 48, 0.9)' : 'rgba(255, 59, 48, 0.25)');
    beacon.addColorStop(1, 'rgba(255, 59, 48, 0)');
    ctx.fillStyle = beacon;
    ctx.beginPath();
    ctx.arc(endX - 67, groundY - 86, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blink ? '#FF3B30' : '#8A2A24';
    ctx.beginPath();
    ctx.arc(endX - 67, groundY - 86, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Rotating radar bar on the mast.
    const ra = time * 1.2;
    ctx.strokeStyle = '#C9CFD8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(endX - 67 - Math.cos(ra) * 9, groundY - 74 - Math.sin(ra) * 3);
    ctx.lineTo(endX - 67 + Math.cos(ra) * 9, groundY - 74 + Math.sin(ra) * 3);
    ctx.stroke();
    ctx.fillStyle = HUD_ACCENT;
    ctx.fillRect(endX - 84, groundY - 58, 34, 6);
    ctx.fillStyle = '#F4F1DE';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('TOWER', endX - 84, groundY - 30);
    // 64-bit carrier detail: two rows of lit tower windows, amber
    // deck-edge lights with glow, and a tie-down dot row.
    ctx.fillStyle = '#FFD27A';
    ctx.fillRect(endX - 80, groundY - 52, 8, 6);
    ctx.fillRect(endX - 68, groundY - 52, 8, 6);
    ctx.fillRect(endX - 56, groundY - 52, 8, 6);
    ctx.fillStyle = 'rgba(255, 210, 122, 0.6)';
    ctx.fillRect(endX - 80, groundY - 40, 6, 4);
    ctx.fillRect(endX - 68, groundY - 40, 6, 4);
    ctx.fillRect(endX - 56, groundY - 40, 6, 4);
    for (let x = startX + 30; x < endX - 20; x += 90) {
      const g = ctx.createRadialGradient(x, groundY + 1, 1, x, groundY + 1, 8);
      g.addColorStop(0, 'rgba(255, 179, 71, 0.9)');
      g.addColorStop(1, 'rgba(255, 179, 71, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, groundY + 1, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFB347';
      ctx.beginPath();
      ctx.arc(x, groundY + 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(244, 241, 222, 0.35)';
    for (let x = startX + 50; x < endX - 20; x += 44) {
      ctx.beginPath();
      ctx.arc(x, groundY + 8, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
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
    const glow = ctx.createRadialGradient(x, ring.y, ring.r * 0.3, x, ring.y, ring.r * 1.8);
    glow.addColorStop(0, `rgba(242, 201, 76, ${0.35 * pulse})`);
    glow.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - ring.r * 1.9, ring.y - ring.r * 1.9, ring.r * 3.8, ring.r * 3.8);
    // Soft gold disc inside the ring so the hole reads as lit air.
    const inner = ctx.createRadialGradient(x, ring.y, 2, x, ring.y, ring.r);
    inner.addColorStop(0, `rgba(242, 201, 76, ${0.10 * pulse})`);
    inner.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = RING_COLOR;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    // Outer hairline ring and bright inner rim — the 64-bit bevel.
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.r + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 190, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, ring.y, ring.r - 8, 0, Math.PI * 2);
    ctx.stroke();
    // Four orbiting sparkles, deterministic angles from time.
    for (let s = 0; s < 4; s += 1) {
      const a = time * 1.6 + (s * Math.PI) / 2 + ring.d;
      const sx = x + Math.cos(a) * (ring.r + 2);
      const sy = ring.y + Math.sin(a) * (ring.r + 2);
      ctx.fillStyle = `rgba(255, 240, 190, ${0.5 + Math.sin(time * 5 + s * 2) * 0.3})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chevron above, and the distance to the ring under it.
    ctx.fillStyle = RING_COLOR;
    ctx.beginPath();
    ctx.moveTo(x, ring.y - ring.r - 26);
    ctx.lineTo(x - 12, ring.y - ring.r - 8);
    ctx.lineTo(x + 12, ring.y - ring.r - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(244, 241, 222, 0.85)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.max(0, Math.round(ring.d - dist))} m`, x, ring.y + ring.r + 22);
    ctx.textAlign = 'left';
  }
  for (const can of run.stage.cans) {
    if (can.taken) continue;
    const x = PLANE_X + (can.d - dist);
    if (x < -40 || x > VIEW_W + 40) continue;
    const y = can.y + Math.sin(time * 3 + can.d) * 5;
    // Gradient body: light top, green core, dark base.
    const body = ctx.createLinearGradient(x - 17, y - 22, x + 17, y + 22);
    body.addColorStop(0, '#7BE3A8');
    body.addColorStop(0.45, '#2ECC71');
    body.addColorStop(1, '#1E9E54');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(x - 17, y - 22, 34, 44, 7);
    ctx.fill();
    // Cap on top and a dark base line.
    ctx.fillStyle = '#1E7A46';
    ctx.fillRect(x - 8, y - 26, 16, 5);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(x - 15, y + 18, 30, 2);
    // 16-bit white highlight stripe down the left side of the can.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(x - 13, y - 18, 5, 36);
    ctx.fillStyle = '#F4F1DE';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('F', x, y + 7);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(46, 204, 113, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 30 + Math.sin(time * 5) * 3, 0, Math.PI * 2);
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
    ctx.ellipse(PLANE_X, ground + 6, 64, 10, 0, 0, Math.PI * 2);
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
  // 16-bit: the plane draws 1.4x bigger in frame (~112 px wide).
  ctx.scale(1.4, 1.4);
  // Gear compensation: the lowest drawn point (wheel) is at local y 22,
  // i.e. 22 x 1.4 = 30.8 px below the physics centre, which sits at
  // ground - 14. Lift the drawing by 17 screen px (17 / 1.4 local units)
  // so the wheels touch the runway instead of sinking into it.
  if (plane.gearDown || plane.landed) ctx.translate(0, -17 / 1.4);
  ctx.rotate(plane.bank * 0.28 + plane.vy / 900);

  // Exhaust puffs while boosting: 5 fading puffs behind the tail,
  // positions deterministic from wobble, growing as they cool.
  if (run.input && run.input.boost && plane.fuel > 0) {
    for (let i = 0; i < 5; i += 1) {
      const px = -44 - i * 11 - wobble(time, i, 5) * 4;
      const py = wobble(time, i + 10, 3) * 3;
      ctx.fillStyle = `rgba(200, 200, 200, ${0.3 - i * 0.05})`;
      ctx.beginPath();
      ctx.arc(px, py, 4 + i * 0.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 - i * 0.04})`;
      ctx.beginPath();
      ctx.arc(px - 1, py - 1, 2 + i * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Boost flame, inside the same transform as the body: outer glow,
  // orange body, yellow core.
  if (run.input && run.input.boost && plane.fuel > 0) {
    ctx.fillStyle = 'rgba(255, 159, 28, 0.35)';
    ctx.beginPath();
    ctx.moveTo(-34, -6);
    ctx.lineTo(-34 - flameLen - 34, 0);
    ctx.lineTo(-34, 7);
    ctx.closePath();
    ctx.fill();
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
  // Tail fin with a white tip stripe.
  ctx.fillStyle = PLANE_RED;
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.lineTo(-40, -22);
  ctx.lineTo(-30, -22);
  ctx.lineTo(-18, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 241, 222, 0.85)';
  ctx.beginPath();
  ctx.moveTo(-35, -19);
  ctx.lineTo(-30, -22);
  ctx.lineTo(-27, -18);
  ctx.lineTo(-32, -15);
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
  // Fuselage: vertical gradient — sunlit top, body cream, shaded belly.
  const body = ctx.createLinearGradient(0, -11, 0, 10);
  body.addColorStop(0, '#FFFDF2');
  body.addColorStop(0.45, PLANE_BODY);
  body.addColorStop(1, '#C9C4AC');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-20, -11, 6, -9);
  ctx.quadraticCurveTo(30, -7, 40, 0);
  ctx.quadraticCurveTo(30, 8, 4, 9);
  ctx.quadraticCurveTo(-22, 10, -34, 0);
  ctx.closePath();
  ctx.fill();
  // 64-bit detail: fuselage outline, two thin panel seams, rivet dots
  // along the seams, and the tail registration NC-64.
  ctx.strokeStyle = 'rgba(43, 47, 56, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.quadraticCurveTo(-20, -11, 6, -9);
  ctx.quadraticCurveTo(30, -7, 40, 0);
  ctx.quadraticCurveTo(30, 8, 4, 9);
  ctx.quadraticCurveTo(-22, 10, -34, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#C9C4AC';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.moveTo(14, -8);
  ctx.lineTo(14, 8);
  ctx.stroke();
  ctx.fillStyle = 'rgba(43, 47, 56, 0.4)';
  for (const [rx, ry] of [[-8, -6], [-8, 0], [-8, 6], [14, -5], [14, 0], [14, 5]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(43, 47, 56, 0.75)';
  ctx.font = '700 7px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NC-64', -22, -4);
  ctx.textAlign = 'left';
  // Red courier stripe.
  ctx.fillStyle = PLANE_RED;
  ctx.fillRect(-28, -2, 52, 5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(-28, -2, 52, 1.5);
  // Cockpit glass: dark glass, bright glare, thin reflection streak.
  const glass = ctx.createLinearGradient(6, -13, 26, -1);
  glass.addColorStop(0, '#3A5A7A');
  glass.addColorStop(1, '#1F3247');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.ellipse(16, -7, 10, 6, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.8)';
  ctx.beginPath();
  ctx.ellipse(18, -8, 6, 3.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(12, -10);
  ctx.lineTo(20, -11);
  ctx.stroke();
  // Main wing toward the viewer: gradient, red tip, darker underside.
  const wing = ctx.createLinearGradient(0, 2, 0, 22);
  wing.addColorStop(0, '#F2EDDA');
  wing.addColorStop(1, '#C9C4AC');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-2, 2);
  ctx.lineTo(-14, 22);
  ctx.lineTo(-4, 22);
  ctx.lineTo(10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PLANE_RED;
  ctx.beginPath();
  ctx.moveTo(-12, 19);
  ctx.lineTo(-14, 22);
  ctx.lineTo(-4, 22);
  ctx.lineTo(-6, 19);
  ctx.closePath();
  ctx.fill();
  // Navigation lights: red port, green starboard, white tail strobe.
  // 64-bit glow halo around each light; alpha follows the blink, with a
  // bright core dot so the light reads even when the blink is off.
  const navGlow = (x, y, rgb) => {
    const a = blink ? 0.55 : 0.25;
    const g = ctx.createRadialGradient(x, y, 1, x, y, 12);
    g.addColorStop(0, `rgba(${rgb}, ${a})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 12, 0, Math.PI * 2);
    ctx.fill();
  };
  navGlow(-10, 20, '255, 59, 48');
  ctx.fillStyle = '#FF3B30';
  ctx.beginPath();
  ctx.arc(-10, 20, blink ? 4 : 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(-10, 20, 1.2, 0, Math.PI * 2);
  ctx.fill();
  navGlow(6, 3, '46, 204, 113');
  ctx.fillStyle = '#2ECC71';
  ctx.beginPath();
  ctx.arc(6, 3, blink ? 4 : 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(6, 3, 1.2, 0, Math.PI * 2);
  ctx.fill();
  navGlow(-34, 0, '255, 255, 255');
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-34, 0, blink ? 3.5 : 2, 0, Math.PI * 2);
  ctx.fill();
  // Landing gear when down: struts with a highlight, wheels with hubs.
  if (plane.gearDown || plane.landed) {
    ctx.strokeStyle = '#2B2F38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-12, 16);
    ctx.moveTo(16, 8);
    ctx.lineTo(16, 16);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(-13, 15);
    ctx.moveTo(15, 8);
    ctx.lineTo(15, 15);
    ctx.stroke();
    ctx.fillStyle = '#1A1D24';
    ctx.beginPath();
    ctx.arc(-12, 18, 4, 0, Math.PI * 2);
    ctx.arc(16, 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8A93A6';
    ctx.beginPath();
    ctx.arc(-12, 18, 1.5, 0, Math.PI * 2);
    ctx.arc(16, 18, 1.5, 0, Math.PI * 2);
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
    // Bright core on larger particles — dust and sparks read as lit.
    if (p.size >= 4) {
      ctx.globalAlpha = a * 0.6;
      ctx.fillStyle = '#FFF6D8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, run, time) {
  if (run.stage.weather !== 'storm') return;
  // Rain streaks, positions from hashed drops and time. Denser than v2.
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 120; i += 1) {
    const rx = ((hash1(i * 31) * 1400 + time * 320) % 1400) - 60;
    const ry = ((hash1(i * 17) * 800 + time * 520) % 800) - 40;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 8, ry + 22);
  }
  ctx.stroke();
  // Rain splashes where drops hit the sea.
  ctx.strokeStyle = 'rgba(200, 220, 245, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i += 1) {
    const sx = ((hash1(i * 23 + 7) * 1500 + time * 60) % 1500) - 110;
    const sy = SEA_Y + 8 + hash1(i * 13 + 3) * 50;
    const ph = (time * 2 + i) % 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 1 + ph * 4, Math.PI, 0);
    ctx.stroke();
  }
  // Lightning: one flash per ~7 s, bolt seeded by the flash index.
  // flashHold (set by the end shot) keeps one flash on for the picture.
  const cycle = time % 7;
  if (cycle < 0.18 || run.flashHold) {
    const a = run.flashHold ? 0.22 : cycle < 0.09 ? 0.28 : 0.12;
    ctx.fillStyle = `rgba(220, 230, 255, ${a})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const flashIndex = Math.floor(time / 7);
    // Main bolt plus a thinner branch bolt.
    for (let b = 0; b < 2; b += 1) {
      ctx.strokeStyle = b === 0 ? 'rgba(255, 255, 240, 0.9)' : 'rgba(255, 255, 240, 0.5)';
      ctx.lineWidth = b === 0 ? 3 : 1.5;
      ctx.beginPath();
      let bx = 900 + b * 60;
      let by = 0;
      ctx.moveTo(bx, by);
      for (let s = 0; s < 6; s += 1) {
        bx += (hash1(s * 7 + flashIndex * 13 + b * 31) - 0.5) * 70;
        by += 90;
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
    }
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
  // Gold rule under the title.
  ctx.fillStyle = HUD_ACCENT;
  ctx.fillRect(VIEW_W / 2 - 160, 258, 320, 3);
  ctx.fillStyle = 'rgba(242, 201, 76, 0.5)';
  ctx.fillRect(VIEW_W / 2 - 160, 261, 320, 1);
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
  drawFarIslands(ctx, run);
  drawParallax(ctx, run);
  drawSeaAndTerrain(ctx, run);
  drawRunway(ctx, run, time);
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
