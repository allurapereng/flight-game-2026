// Island Courier HUD: lit instruments, fuel gauge, score and mission.
// All text is drawn from controlled strings — no external fonts, no network.
import {
  VIEW_W,
  VIEW_H,
  HUD_BG,
  HUD_ACCENT,
  HUD_OK,
  HUD_BAD,
  PLANE_RED,
  FUEL_MAX,
} from './config.js';
import { fuelLow } from './fuel.js';

export const THROTTLE_SLIDER = { x: 1050, y: 648, w: 190, h: 14 };

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(37, 43, 56, 0.88)';
  ctx.strokeStyle = 'rgba(242, 201, 76, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bigNumber(ctx, label, value, unit, x, y, accent) {
  ctx.fillStyle = '#8A93A6';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = accent || '#F4F1DE';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(value, x, y + 32);
  ctx.fillStyle = '#8A93A6';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(unit, x + ctx.measureText(value).width + 8, y + 32);
}

export function drawHud(ctx, run) {
  const plane = run.plane;
  const stage = run.stage;

  // --- top instrument bar: ALT / SPD / HDG ---
  panel(ctx, 16, 14, 560, 64);
  const altFt = Math.max(0, Math.round((620 - plane.y) * 4));
  const spdKt = Math.round(plane.speed * 0.9);
  const hdg = Math.round(90 + plane.heading);
  bigNumber(ctx, 'ALTITUDE', String(altFt), 'FT', 34, 32, plane.y < 220 ? HUD_ACCENT : '#F4F1DE');
  bigNumber(ctx, 'SPEED', String(spdKt), 'KT', 220, 32, plane.speed > 300 ? HUD_BAD : '#F4F1DE');
  bigNumber(ctx, 'HEADING', String(hdg).padStart(3, '0'), '°', 400, 32);

  // --- mission + score, top right ---
  // Row 1: stage label left, score right. Row 2: mission alone, so the
  // long mission line can never collide with the score.
  panel(ctx, VIEW_W - 316, 14, 300, 64);
  ctx.fillStyle = '#8A93A6';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`STAGE ${run.stageIndex + 1}/3 · ${stage.name}`, VIEW_W - 300, 32);
  ctx.fillStyle = HUD_ACCENT;
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${run.score}`, VIEW_W - 32, 34);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(stage.mission, VIEW_W - 300, 56);

  // --- damage hearts, under the instruments ---
  for (let i = 0; i < 3; i += 1) {
    const x = 34 + i * 30;
    const y = 96;
    ctx.fillStyle = i < 3 - plane.damage ? HUD_OK : 'rgba(230, 57, 70, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#252B38';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('♥', x, y + 4);
    ctx.textAlign = 'left';
  }
  // rings remaining
  const left = stage.rings.filter((r) => !r.passed && !r.missed).length;
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(`◉ RINGS ${stage.rings.length - left}/${stage.rings.length}`, 140, 101);

  // --- fuel gauge, bottom left ---
  panel(ctx, 16, VIEW_H - 66, 300, 50);
  ctx.fillStyle = '#8A93A6';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('FUEL', 30, VIEW_H - 44);
  const fw = 210;
  const fx = 78;
  const fy = VIEW_H - 52;
  ctx.fillStyle = '#10141C';
  ctx.beginPath();
  ctx.roundRect(fx, fy, fw, 16, 5);
  ctx.fill();
  const frac = plane.fuel / FUEL_MAX;
  const low = fuelLow(plane);
  ctx.fillStyle = low ? (Math.floor(run.time * 4) % 2 === 0 ? HUD_BAD : '#FF8A7A') : frac > 0.5 ? HUD_OK : HUD_ACCENT;
  if (frac > 0) {
    ctx.beginPath();
    ctx.roundRect(fx, fy, Math.max(8, fw * frac), 16, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#F4F1DE';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(`${Math.round(plane.fuel)}%`, fx + fw + 10, fy + 13);
  if (low) {
    ctx.fillStyle = HUD_BAD;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('LOW FUEL', 30, VIEW_H - 24);
  }

  // --- throttle slider, bottom right (mouse) ---
  const s = THROTTLE_SLIDER;
  panel(ctx, s.x - 14, s.y - 26, s.w + 28, 52);
  ctx.fillStyle = '#8A93A6';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('THROTTLE', s.x, s.y - 10);
  ctx.fillStyle = '#10141C';
  ctx.beginPath();
  ctx.roundRect(s.x, s.y, s.w, s.h, 7);
  ctx.fill();
  ctx.fillStyle = HUD_ACCENT;
  ctx.beginPath();
  ctx.roundRect(s.x, s.y, s.w * plane.throttle, s.h, 7);
  ctx.fill();
  const kx = s.x + s.w * plane.throttle;
  ctx.fillStyle = '#F4F1DE';
  ctx.beginPath();
  ctx.arc(kx, s.y + s.h / 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#252B38';
  ctx.font = '800 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✈', kx, s.y + s.h / 2 + 3);
  ctx.textAlign = 'left';

  // --- runway distance readout ---
  const toRunway = Math.max(0, Math.round(stage.runwayAt - plane.distance));
  ctx.fillStyle = 'rgba(244, 241, 222, 0.85)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`RUNWAY ${toRunway} m`, VIEW_W / 2, VIEW_H - 18);
  ctx.textAlign = 'left';
}

export function throttleHit(x, y) {
  const s = THROTTLE_SLIDER;
  return x >= s.x - 14 && x <= s.x + s.w + 14 && y >= s.y - 26 && y <= s.y + 26;
}

export function throttleValueAt(x) {
  const s = THROTTLE_SLIDER;
  return Math.min(1, Math.max(0.35, (x - s.x) / s.w));
}

export { PLANE_RED };
