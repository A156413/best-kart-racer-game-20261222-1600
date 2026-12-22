// Sunset Mesa circuit: a closed pseudo-3D road built from short segments.
// Each segment carries its world position, curve, hill and roadside scenery,
// plus the item-crate rows and the start/finish gantry the race logic reads.

export const SEG_LEN = 200;          // world units per segment
export const RUMBLE = 3;             // segments per rumble-strip colour swap
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAMERA_H = 1150;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_H * CAMERA_DEPTH;
export const DRAW_DIST = 150;        // segments drawn ahead of the camera
export const TOTAL_LAPS = 3;

const LENGTH = { none: 0, short: 8, medium: 15, long: 23 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 20, medium: 40, high: 60 };

export function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { x: 0, y: lastY(segments), z: n * SEG_LEN },
    p2: { x: 0, y, z: (n + 1) * SEG_LEN },
    sprites: [],
    crates: [],
    looped: false,
    fog: 0,
    clip: 0,
    color: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addStraight(segments, num = LENGTH.medium) {
  addRoad(segments, num, num, num, CURVE.none, HILL.none);
}
function addCurve(segments, num, curve, hill) {
  addRoad(segments, num, num, num, curve, hill);
}
function addHill(segments, num, hill) {
  addRoad(segments, num, num, num, CURVE.none, hill);
}
function addSCurves(segments) {
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.none);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.medium);
  addRoad(segments, LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, -HILL.medium);
}

export function easeIn(a, b, t) { return a + (b - a) * t * t; }
export function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}

// Deterministic scenery placement so every load (and every screenshot) matches.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BILLBOARDS = ['PEPPER!', 'MESA COLA', 'TURBO TUMBLE GP', 'CACTUS OIL', 'SUNSET GP', 'GO GO GO'];

export function buildTrack() {
  const segments = [];
  addStraight(segments, LENGTH.short);                    // start/finish straight
  addCurve(segments, LENGTH.medium, CURVE.easy, HILL.low);
  addHill(segments, LENGTH.short, HILL.medium);
  addCurve(segments, LENGTH.long, CURVE.medium, HILL.none);
  addStraight(segments, LENGTH.short);
  addSCurves(segments);
  addCurve(segments, LENGTH.long, -CURVE.medium, HILL.high);
  addHill(segments, LENGTH.medium, -HILL.medium);
  addCurve(segments, LENGTH.medium, CURVE.hard, -HILL.low);
  addStraight(segments, LENGTH.medium);
  addCurve(segments, LENGTH.medium, -CURVE.easy, HILL.low);
  addHill(segments, LENGTH.short, HILL.high);
  addCurve(segments, LENGTH.long, -CURVE.hard, -HILL.medium);
  addStraight(segments, LENGTH.short);

  // Close the loop: remove the net elevation drift with a gentle ramp over
  // the whole lap so the finish straight meets the start at the same height.
  const total = segments.length;
  const bounds = segments.map((seg) => seg.p1.y);
  bounds.push(segments[total - 1].p2.y);
  const drift = bounds[total] - bounds[0];
  for (let n = 0; n < total; n++) {
    segments[n].p1.y = bounds[n] - drift * (n / total);
    segments[n].p2.y = bounds[n + 1] - drift * ((n + 1) / total);
  }

  const trackLength = total * SEG_LEN;
  const rand = seededRandom(20261222);

  // Roadside scenery: cacti, rocks, palms, billboards, lamps and grandstands.
  for (let n = 10; n < total; n += 2) {
    const seg = segments[n];
    const side = rand() < 0.5 ? -1 : 1;
    const roll = rand();
    if (roll < 0.34) seg.sprites.push({ kind: 'cactus', offset: side * (1.7 + rand() * 2.6), scale: 0.8 + rand() * 0.9 });
    else if (roll < 0.52) seg.sprites.push({ kind: 'rock', offset: side * (1.6 + rand() * 3.2), scale: 0.7 + rand() * 1.1 });
    else if (roll < 0.66) seg.sprites.push({ kind: 'palm', offset: side * (1.8 + rand() * 2.2), scale: 0.9 + rand() * 0.7 });
    else if (roll < 0.74) seg.sprites.push({ kind: 'lamp', offset: side * 1.35, scale: 1 });
    if (n % 46 === 0) {
      seg.sprites.push({ kind: 'billboard', offset: (n % 92 === 0 ? -1 : 1) * 2.6, scale: 1.15, label: BILLBOARDS[(n / 46) % BILLBOARDS.length | 0] });
    }
    if (n % 90 === 30) seg.sprites.push({ kind: 'arch', offset: 0, scale: 1 });
  }
  // Grandstands and flag poles around the start/finish straight.
  for (let n = 0; n < 16; n += 4) {
    segments[(n + total - 6) % total].sprites.push({ kind: 'grandstand', offset: -3.4, scale: 1.25 });
    segments[(n + 2) % total].sprites.push({ kind: 'grandstand', offset: 3.4, scale: 1.25 });
  }
  for (let n = 0; n < total; n += 18) {
    segments[n].sprites.push({ kind: 'flag', offset: -1.45, scale: 1, hue: (n * 37) % 360 });
    segments[n].sprites.push({ kind: 'flag', offset: 1.45, scale: 1, hue: (n * 37 + 140) % 360 });
  }
  segments[0].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });

  // Item-crate rows: three floating crates across the road, evenly spaced.
  const crateRows = [];
  for (let n = 60; n < total; n += 85) {
    const seg = segments[n % total];
    seg.crates = [-0.55, 0, 0.55].map((offset) => ({ offset, taken: 0 }));
    crateRows.push(n % total);
  }

  return { segments, trackLength, crateRows };
}

export function findSegment(segments, z) {
  const n = segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return segments[(idx + n) % n];
}

// A top-down outline of the circuit for the HUD minimap, integrated from the
// segment curves so it matches the road the player actually drives.
export function buildMinimap(segments) {
  const points = [];
  let x = 0, y = 0, angle = -Math.PI / 2;
  // Scale the turning so the outline closes into one loop, like the circuit.
  const netCurve = segments.reduce((sum, seg) => sum + seg.curve, 0);
  const turn = netCurve !== 0 ? (Math.PI * 2) / netCurve : 0.004;
  for (let n = 0; n < segments.length; n += 4) {
    points.push({ x, y });
    angle += segments[n].curve * turn * 4;
    x += Math.cos(angle) * 4;
    y += Math.sin(angle) * 4;
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
  return points.map((p) => ({ x: (p.x - minX) / w, y: (p.y - minY) / h }));
}
