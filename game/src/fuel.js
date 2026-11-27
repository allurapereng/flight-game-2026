// Fuel: the tank, the warning band, and the fuel cans hung on the route.
// A can is collected by flying through it, same crossing test as rings.
import { FUEL_MAX, FUEL_CAN, SCORE_CAN } from './config.js';

export function checkCans(cans, prevDistance, distance, planeY) {
  const taken = [];
  for (const can of cans) {
    if (can.taken) continue;
    if (prevDistance < can.d && distance >= can.d && Math.abs(planeY - can.y) < 46) {
      can.taken = true;
      taken.push(can);
    }
  }
  return taken;
}

export function addFuel(plane, amount) {
  plane.fuel = Math.min(FUEL_MAX, plane.fuel + amount);
  return plane.fuel;
}

export function fuelLow(plane) {
  return plane.fuel > 0 && plane.fuel <= 25;
}

export function canScore(takenCount) {
  return takenCount * SCORE_CAN;
}

export { FUEL_CAN };
