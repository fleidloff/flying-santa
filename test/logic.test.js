import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESENTS, HALF_WIDTH, DROP_FAR, DROP_NEAR, DROP_LEFT, DROP_RIGHT, TILT_DEAD, TILT_FULL,
  canDrop, createRound, createTilt, drop, step, tiltDegrees,
} from '../js/logic.js';

const rad = Math.PI / 180;
const mul = (a, b) => a.map((row) => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
const rotX = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const rotY = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const rotZ = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];

// Pose of a device whose screen content is upright for the player, as the browser reports it.
function heldDevice(screenAngle, pitch, roll) {
  const m = mul(mul(rotX(pitch * rad), rotZ(-roll * rad)), rotZ(screenAngle * rad));
  let beta = Math.asin(Math.max(-1, Math.min(1, m[2][1])));
  let gamma = Math.atan2(-m[2][0], m[2][2]);
  if (m[2][2] < 0) {
    beta = beta >= 0 ? Math.PI - beta : -Math.PI - beta;
    gamma = Math.atan2(m[2][0], -m[2][2]);
  }
  return [beta / rad, gamma / rad];
}

const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

test('tilt right steers right in every screen orientation and pitch', () => {
  for (const angle of [0, 90, 180, 270, -90]) {
    for (let pitch = 20; pitch <= 120; pitch += 1) {
      let before = -Infinity;
      for (let roll = -40; roll <= 40; roll += 5) {
        const degrees = tiltDegrees(...heldDevice(angle, pitch, roll), angle);
        assert.ok(degrees > before, `angle ${angle} pitch ${pitch} roll ${roll}`);
        if (roll === 0) assert.ok(Math.abs(degrees) < 1e-6);
        else assert.equal(Math.sign(degrees), Math.sign(roll));
        before = degrees;
      }
    }
  }
});

test('tilt does not jump where gamma flips near pitch 90', () => {
  for (const angle of [0, 90, 180, 270]) {
    for (const roll of [-15, -5, 0, 5, 15]) {
      let before = null;
      for (let pitch = 85; pitch <= 95; pitch += 0.1) {
        const degrees = tiltDegrees(...heldDevice(angle, pitch, roll), angle);
        if (before !== null) assert.ok(Math.abs(degrees - before) < 0.5);
        before = degrees;
      }
    }
  }
});

test('tilt has a neutral position, a dead zone, a limit and settles after rotation', () => {
  const tilt = createTilt();
  const read = (angle, roll, now) => tilt.read(...heldDevice(angle, 90, roll), angle, now);
  assert.equal(read(0, 5, 0), 0);
  assert.equal(Math.abs(read(0, 5 + TILT_DEAD - 0.5, 10)), 0);
  assert.ok(read(0, 5 + TILT_DEAD + 2, 20) > 0);
  assert.ok(read(0, 5 - TILT_DEAD - 2, 30) < 0);
  assert.equal(read(0, 5 + TILT_FULL + 20, 40), 1);
  assert.equal(read(90, 30, 100), 0);
  assert.equal(read(90, 0, 700), 0);
  assert.equal(read(90, TILT_FULL + 1, 710), 1);
  assert.equal(tilt.read(null, null, 0, 800), 0);
  assert.equal(tilt.read(NaN, 1, 0, 800), 0);
});

test('a drop anywhere in the window always scores exactly once', () => {
  for (let ahead = DROP_NEAR; ahead <= DROP_FAR; ahead += 0.5) {
    for (let side = -DROP_RIGHT; side <= DROP_LEFT; side += 0.25) {
      for (const steer of [-1, 0, 1]) {
        const round = createRound({ random: seeded(1) });
        const house = round.houses[0];
        round.dist = house.d - ahead;
        round.x = house.x + side;
        round.target = round.houses.find((h) => canDrop(h, round.x, round.dist)) ?? null;
        assert.equal(round.target, house);
        assert.ok(drop(round));
        assert.equal(drop(round), null);
        while (round.flights.length) {
          step(round, steer, 1 / 60);
          assert.ok(house.x - round.x >= -DROP_LEFT - 1e-9 && house.x - round.x <= DROP_RIGHT + 1e-9);
          assert.ok(house.d - round.dist > 24);
        }
        assert.equal(round.delivered, 1);
        assert.deepEqual(round.events.filter((e) => e.type === 'delivered').map((e) => e.house), [house]);
      }
    }
  }
});

test('every house can be reached from the far edge, also when the player starts late', () => {
  for (let seed = 0; seed < 300; seed++) {
    for (const edge of [-1, 1]) {
      const round = createRound({ random: seeded(seed) });
      const seen = new Set();
      let window = 0;
      while (seen.size < 12) {
        const next = round.houses.find((h) => h.d - round.dist >= DROP_NEAR);
        if (!seen.has(next)) {
          if (seen.size) assert.ok(window >= 1, `window ${window}s, seed ${seed}`);
          seen.add(next);
          window = 0;
          round.x = edge * HALF_WIDTH;
          round.steer = edge;
        }
        const late = next.d - round.dist > 55;
        step(round, late ? edge : next.x - 1 - round.x, 1 / 30);
        if (round.target === next) window += 1 / 30;
      }
    }
  }
});

test('a round ends after ten presents and the sleigh stays inside', () => {
  const round = createRound({ random: seeded(7) });
  for (let i = 0; i < 60 * 60 * 5; i++) {
    const next = round.houses.find((h) => !h.done);
    step(round, i % 700 === 0 ? NaN : next ? next.x - 1 - round.x : 1, 1 / 60);
    drop(round);
    assert.ok(Math.abs(round.x) <= HALF_WIDTH);
  }
  assert.equal(round.delivered, PRESENTS);
  assert.equal(round.dropped, PRESENTS);
  assert.equal(round.houses.length, 0);
});
