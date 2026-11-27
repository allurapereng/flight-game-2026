// Deterministic randomness for Island Courier: a seeded PRNG plus 1D value
// noise. Every terrain hill, ring height and gust in the game comes from
// these functions, so the same seed always builds the same route.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cheap integer hash -> [0, 1). Stable for any integer input.
export function hash1(n) {
  let h = (n | 0) * 374761393;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// 1D value noise: interpolate hashed lattice values, smoothstepped.
export function noise1(x, seed) {
  const xi = Math.floor(x);
  const xf = x - xi;
  const a = hash1(xi * 1013 + seed * 7919);
  const b = hash1((xi + 1) * 1013 + seed * 7919);
  return a + (b - a) * smooth(xf);
}

// Fractal noise: two octaves, returns roughly [0, 1].
export function fbm1(x, seed) {
  const low = noise1(x * 0.5, seed);
  const high = noise1(x * 2.0, seed + 17);
  return low * 0.65 + high * 0.35;
}

// Convenience wrapper: next(), range(a, b), int(a, b), pick(array).
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(a, b) {
      return a + (b - a) * next();
    },
    int(a, b) {
      return a + Math.floor(next() * (b - a + 1));
    },
    pick(arr) {
      return arr[Math.floor(next() * arr.length)];
    },
  };
}
