export const PRESENTS = 10;
export const HALF_WIDTH = 6.5;
export const SPEED = 8;
export const STEER_SPEED = 9;
export const DROP_FAR = 48;
export const DROP_NEAR = 29;
export const DROP_LEFT = 2;
export const DROP_RIGHT = 4;
export const GAP_MIN = 48;
export const GAP_MAX = 75;
export const SPAWN_AHEAD = 140;

const HOUSE_X = 6;
const FIRST_HOUSE = 78;
const STAR_REACH = 5;
const KEEP_BEHIND = 25;

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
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

export function createRound({ dist = 0, x = 0, random = Math.random } = {}) {
  const round = {
    dist, x, random,
    steer: 0,
    houses: [],
    stars: [],
    flights: [],
    target: null,
    dropped: 0,
    delivered: 0,
    events: [],
    last: { x: 0, d: dist },
  };
  addHouse(round, dist + FIRST_HOUSE, (random() - 0.5) * HOUSE_X);
  spawn(round);
  return round;
}

function addHouse(round, d, x) {
  const house = { d, x, done: false };
  for (const t of [0.3, 0.42, 0.54, 0.66]) {
    round.stars.push({ d: lerp(round.last.d, d, t), x: lerp(round.last.x, x, t) });
  }
  round.houses.push(house);
  round.last = house;
}

function spawn(round) {
  while (round.dropped < PRESENTS && round.last.d < round.dist + SPAWN_AHEAD) {
    addHouse(
      round,
      round.last.d + lerp(GAP_MIN, GAP_MAX, round.random()),
      lerp(-HOUSE_X, HOUSE_X, round.random()),
    );
  }
}

export function canDrop(house, x, dist) {
  const ahead = house.d - dist;
  const side = house.x - x;
  return !house.done && ahead >= DROP_NEAR && ahead <= DROP_FAR && side >= -DROP_LEFT && side <= DROP_RIGHT;
}

export function drop(round) {
  const house = round.target;
  if (!house || round.dropped >= PRESENTS) return null;
  house.done = true;
  round.target = null;
  round.dropped++;
  const flight = { house, t: 0, time: 0.4 + (house.d - round.dist) * 0.006 };
  round.flights.push(flight);
  return flight;
}

export function step(round, wantedSteer, dt) {
  const wanted = Number.isFinite(wantedSteer) ? clamp(wantedSteer, -1, 1) : 0;
  round.steer += (wanted - round.steer) * (1 - Math.exp(-dt * 8));
  round.x = clamp(round.x + round.steer * STEER_SPEED * dt, -HALF_WIDTH, HALF_WIDTH);
  // The sleigh stays beside the house until the present lands, so it never hides the house.
  for (const { house } of round.flights) {
    round.x = clamp(round.x, house.x - DROP_RIGHT, house.x + DROP_LEFT);
  }
  round.dist += SPEED * dt;
  spawn(round);

  for (const flight of round.flights) {
    flight.t = Math.min(1, flight.t + dt / flight.time);
    if (flight.t === 1) {
      round.delivered++;
      round.events.push({ type: 'delivered', house: flight.house });
    }
  }
  round.flights = round.flights.filter((f) => f.t < 1);

  round.stars = round.stars.filter((star) => {
    const ahead = star.d - round.dist;
    if (ahead <= STAR_REACH && ahead > STAR_REACH - 3 && Math.abs(star.x - round.x) < 1.9) {
      round.events.push({ type: 'star', star });
      return false;
    }
    return ahead > -KEEP_BEHIND;
  });
  round.houses = round.houses.filter((h) => h.d - round.dist > -KEEP_BEHIND);
  round.target = round.dropped < PRESENTS
    ? round.houses.find((h) => canDrop(h, round.x, round.dist)) ?? null
    : null;
}
