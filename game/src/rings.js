// Target rings: fly through the glowing ring to score. A ring is passed
// when the plane crosses its distance while inside its radius.
import { SCORE_RING } from './config.js';

// Check every ring against the flown segment [prevDistance, distance].
// Returns { scored, missed } lists of ring objects.
export function checkRings(rings, prevDistance, distance, planeY) {
  const scored = [];
  const missed = [];
  for (const ring of rings) {
    if (ring.passed || ring.missed) continue;
    if (prevDistance < ring.d && distance >= ring.d) {
      if (Math.abs(planeY - ring.y) < ring.r) {
        ring.passed = true;
        scored.push(ring);
      } else {
        ring.missed = true;
        missed.push(ring);
      }
    }
  }
  return { scored, missed };
}

export function ringsRemaining(rings) {
  return rings.filter((r) => !r.passed && !r.missed).length;
}

export function ringsScore(scoredCount) {
  return scoredCount * SCORE_RING;
}
