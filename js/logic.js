export const PRESENTS = 10;
export const SPEED = 8;
export const STEER_SPEED = 9;
// The drop window around the chimney, in metres. The present keeps the speed of the sleigh,
// so the window reaches farther ahead of the chimney than behind it.
export const DROP_AHEAD = 13;
export const DROP_BEHIND = 3;
export const DROP_SIDE = 7;
export const FALL_TIME = 1;
// The camera needs this distance to swing behind the sleigh at the start of a round.
export const LEAD_IN = 24;

// One house stands in each cell, at most JITTER away from the cell centre.
const CELL_X = 28;
const CELL_D = 50;
const JITTER_X = 8;
const JITTER_D = 7;
const SPAWN_AHEAD = 185;
const SPAWN_SIDE = 220;
const KEEP_BEHIND = 170;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rad = Math.PI / 180;

export function tiltDegrees(beta, gamma, screenAngle) {
  const b = beta * rad;
  const g = gamma * rad;
  const a = screenAngle * rad;
  const upX = -Math.cos(b) * Math.sin(g);
  const upY = Math.sin(b);
  const alongScreenRight = upX * Math.cos(a) - upY * Math.sin(a);
  return Math.asin(clamp(-alongScreenRight, -1, 1)) / rad;
}

export const TILT_DEAD = 3;
export const TILT_FULL = 18;
const TILT_SETTLE_MS = 500;
const TILT_MAX_NEUTRAL = 12;

export function createTilt() {
  let neutral = null;
  let angle = null;
  let readyAt = 0;
  return {
    recentre() {
      neutral = null;
    },
    read(beta, gamma, screenAngle, now) {
      if (![beta, gamma, screenAngle].every(Number.isFinite)) return 0;
      if (angle !== null && screenAngle !== angle) {
        neutral = null;
        readyAt = now + TILT_SETTLE_MS;
      }
      angle = screenAngle;
      if (now < readyAt) return 0;
      const degrees = tiltDegrees(beta, gamma, screenAngle);
      neutral ??= clamp(degrees, -TILT_MAX_NEUTRAL, TILT_MAX_NEUTRAL);
      const off = degrees - neutral;
      const size = clamp((Math.abs(off) - TILT_DEAD) / (TILT_FULL - TILT_DEAD), 0, 1);
      return Math.sign(off) * size;
    },
  };
}

export function createRound({ dist = 0, x = 0, random = Math.random, cells = new Map() } = {}) {
  const round = {
    dist, x, random, cells,
    dropFrom: dist + LEAD_IN,
    steer: 0,
    houses: [],
    flights: [],
    target: null,
    dropped: 0,
    delivered: 0,
    events: [],
  };
  spawn(round);
  return round;
}

function spawn(round) {
  const { cells, dist, x, random } = round;
  const jitter = (size) => (random() * 2 - 1) * size;
  const firstRow = Math.ceil((dist - KEEP_BEHIND) / CELL_D);
  for (const [key, house] of cells) if (house.row < firstRow) cells.delete(key);
  for (let row = firstRow; row * CELL_D <= dist + SPAWN_AHEAD; row++) {
    for (let col = Math.ceil((x - SPAWN_SIDE) / CELL_X); col * CELL_X <= x + SPAWN_SIDE; col++) {
      const key = `${row},${col}`;
      if (cells.has(key)) continue;
      cells.set(key, { row, d: row * CELL_D + jitter(JITTER_D), x: col * CELL_X + jitter(JITTER_X), done: false });
    }
  }
  round.houses = [...cells.values()];
}

export function canDrop(house, x, dist) {
  const ahead = house.d - dist;
  return !house.done && ahead >= -DROP_BEHIND && ahead <= DROP_AHEAD && Math.abs(house.x - x) <= DROP_SIDE;
}

export const isOpen = (round, house) =>
  !house.done && house.d >= Math.max(round.dist, round.dropFrom) - DROP_BEHIND;

export function findTarget({ houses, x, dist }) {
  return houses.filter((h) => canDrop(h, x, dist))
    .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
}

export function drop(round) {
  const house = round.target;
  if (!house || round.dropped >= PRESENTS) return null;
  house.done = true;
  round.target = null;
  round.dropped++;
  const flight = { house, t: 0 };
  round.flights.push(flight);
  return flight;
}

export function step(round, wantedSteer, dt) {
  const wanted = Number.isFinite(wantedSteer) ? clamp(wantedSteer, -1, 1) : 0;
  round.steer += (wanted - round.steer) * (1 - Math.exp(-dt * 8));
  round.x += round.steer * STEER_SPEED * dt;
  round.dist += SPEED * dt;
  spawn(round);

  for (const flight of round.flights) {
    flight.t = Math.min(1, flight.t + dt / FALL_TIME);
    if (flight.t === 1) {
      round.delivered++;
      round.events.push({ type: 'delivered', house: flight.house });
    }
  }
  round.flights = round.flights.filter((f) => f.t < 1);

  round.target = round.dropped < PRESENTS && round.dist >= round.dropFrom ? findTarget(round) : null;
}
