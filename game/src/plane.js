// Island Courier plane: throttle, pitch, bank, boost, flare, fuel drain,
// terrain hits and landing. Pure step function — no DOM, no rendering —
// so the unit tests can fly it headlessly.
import {
  BASE_SPEED,
  BOOST_MULT,
  FLARE_MULT,
  PITCH_ACCEL,
  MAX_VY,
  BANK_RATE,
  MAX_HEADING,
  FUEL_MAX,
  MAX_DAMAGE,
  LAND_MAX_SPEED,
  LAND_MAX_VY,
  CEILING_Y,
  PLANE_HALF,
  EVENT_NONE,
  EVENT_HIT,
  EVENT_CRASH,
  EVENT_LANDED,
  EVENT_FUEL_EMPTY,
  EVENT_GO_AROUND,
} from './config.js';
import { groundHeightAt, isOverRunway, isPastRunway, windPush } from './world.js';

export function createPlane() {
  return {
    y: 330,
    vy: 0,
    speed: 0,
    throttle: 0.72,
    heading: 0,
    bank: 0,
    distance: 0,
    fuel: FUEL_MAX,
    damage: 0,
    gearDown: false,
    invuln: 0,
    landed: false,
    crashed: false,
    fuelEmptyNotified: false,
  };
}

// input: { up, down, left, right, boost, flare } booleans.
// Returns an event bitmask for this step.
export function stepPlane(plane, input, stageIndex, seed, time, dt) {
  if (plane.landed || plane.crashed) return EVENT_NONE;
  let events = EVENT_NONE;

  // --- throttle / speed ---
  // Engine out (no fuel) means no thrust: the plane glides at 60 px/s.
  let target = BASE_SPEED * plane.throttle;
  if (input.boost && plane.fuel > 0) target *= BOOST_MULT;
  if (input.flare) target *= FLARE_MULT;
  if (plane.fuel <= 0) target = 60;
  plane.speed += (target - plane.speed) * Math.min(1, 2.2 * dt);

  // --- pitch ---
  if (input.up) plane.vy -= PITCH_ACCEL * dt;
  else if (input.down) plane.vy += PITCH_ACCEL * dt;
  else plane.vy *= Math.max(0, 1 - 1.6 * dt);
  if (input.flare) plane.vy -= 55 * dt; // flare trades speed for lift
  plane.vy += windPush(time, stageIndex, seed) * dt;
  if (plane.vy > MAX_VY) plane.vy = MAX_VY;
  if (plane.vy < -MAX_VY) plane.vy = -MAX_VY;

  // --- bank / heading ---
  const bankTarget = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  plane.bank += (bankTarget - plane.bank) * Math.min(1, 6 * dt);
  plane.heading += plane.bank * BANK_RATE * dt;
  if (plane.heading > MAX_HEADING) plane.heading = MAX_HEADING;
  if (plane.heading < -MAX_HEADING) plane.heading = -MAX_HEADING;

  // --- integrate ---
  plane.y += plane.vy * dt;
  plane.distance += plane.speed * dt;
  if (plane.y < CEILING_Y) {
    plane.y = CEILING_Y;
    if (plane.vy < 0) plane.vy = 0;
  }

  // --- fuel ---
  const drain = (0.5 + plane.throttle * 1.0 + (input.boost && plane.fuel > 0 ? 0.9 : 0)) * dt;
  plane.fuel = Math.max(0, plane.fuel - drain);
  if (plane.fuel <= 0 && !plane.fuelEmptyNotified) {
    plane.fuelEmptyNotified = true;
    events |= EVENT_FUEL_EMPTY;
  }
  // Engine out: the plane sinks.
  if (plane.fuel <= 0) {
    plane.vy += 60 * dt;
  }

  // Gear drops automatically low and slow, so a landing is possible.
  const ground = groundHeightAt(plane.distance, stageIndex, seed);
  plane.gearDown = ground - plane.y < 170 && plane.speed < 260;

  if (plane.invuln > 0) plane.invuln -= dt;

  // --- ground contact ---
  if (plane.y + PLANE_HALF >= ground) {
    const overRunway = isOverRunway(plane.distance, stageIndex);
    const gentle = Math.abs(plane.vy) < LAND_MAX_VY && plane.speed < LAND_MAX_SPEED;
    if (overRunway && gentle && plane.gearDown) {
      plane.y = ground - PLANE_HALF;
      plane.vy = 0;
      plane.landed = true;
      return events | EVENT_LANDED;
    }
    if (plane.invuln <= 0) {
      plane.damage += 1;
      plane.invuln = 1.2;
      plane.vy = -260;
      plane.y = ground - PLANE_HALF - 1;
      events |= EVENT_HIT;
      if (plane.damage >= MAX_DAMAGE) {
        plane.crashed = true;
        return events | EVENT_CRASH;
      }
    } else {
      plane.y = ground - PLANE_HALF - 1;
      if (plane.vy > 0) plane.vy = -Math.abs(plane.vy) * 0.4;
    }
  }

  // --- missed the runway entirely: circle back for another try ---
  if (isPastRunway(plane.distance, stageIndex)) {
    plane.distance -= 1400;
    plane.fuel = Math.max(0, plane.fuel - 12);
    events |= EVENT_GO_AROUND;
  }

  return events;
}
