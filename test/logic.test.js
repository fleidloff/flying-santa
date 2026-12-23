import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRESENTS, SPEED, DROP_AHEAD, DROP_BEHIND, DROP_SIDE, FALL_TIME, LEAD_IN, TILT_DEAD, TILT_FULL,
  canDrop, createRound, createTilt, drop, findTarget, isOpen, step, tiltDegrees,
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

const HOUSE_WIDTH = 7.9;
const HOUSE_DEPTH = 6.8;
// The chimney is not in the middle: the house reaches this far to its right.
const HOUSE_RIGHT = 5.8;
const SLEIGH_NOSE = 7;
// The camera shows a chimney until it is this far behind the sleigh.
const PICTURE_BEHIND = 13;
const STARTS = [0, 13.7, -5000.3, 5000.3];

function slide(round, steer, seconds, check = () => {}) {
  for (let i = 0; i < seconds * 30; i++) {
    step(round, steer, 1 / 30);
    check();
  }
}

test('a drop anywhere in the window scores exactly once with any steering', () => {
  for (const x of STARTS) {
    for (let ahead = -DROP_BEHIND; ahead <= DROP_AHEAD; ahead += 1) {
      for (let side = -DROP_SIDE; side <= DROP_SIDE; side += 0.5) {
        for (const steer of [-1, 0, 1]) {
          const round = createRound({ x, random: seeded(1) });
          const house = round.houses.find((h) => h.d > DROP_AHEAD + LEAD_IN && Math.abs(h.x - x) < 30);
          round.dist = house.d - ahead;
          round.x = house.x + side * (1 - 1e-9);
          round.target = findTarget(round);
          assert.equal(round.target, house);
          const flight = drop(round);
          assert.equal(flight.house, house);
          const dropAgain = () => {
            assert.ok(house.done);
            assert.notEqual(drop(round)?.house, house);
          };
          dropAgain();
          while (round.flights.includes(flight)) {
            step(round, steer, 1 / 60);
            assert.ok(house.d - round.dist > -PICTURE_BEHIND);
            dropAgain();
          }
          slide(round, -steer, 1, dropAgain);
          assert.equal(round.events.filter((e) => e.house === house).length, 1);
        }
      }
    }
  }
});

test('the drop window is larger than the house, but the sleigh is still above it', () => {
  const house = { d: 0, x: 0, done: false };
  const can = (ahead, side) => canDrop(house, side, -ahead);
  for (const side of [-DROP_SIDE, 0, DROP_SIDE]) {
    assert.ok(can(DROP_AHEAD, side) && can(-DROP_BEHIND, side));
    assert.ok(!can(DROP_AHEAD + 0.01, side) && !can(-DROP_BEHIND - 0.01, side));
  }
  for (const side of [-1, 1]) assert.ok(!can(0, side * (DROP_SIDE + 0.01)));
  assert.ok(DROP_SIDE >= HOUSE_RIGHT + 1);
  assert.ok((DROP_AHEAD + DROP_BEHIND) / SPEED >= 2);
  assert.ok(DROP_AHEAD - SLEIGH_NOSE - HOUSE_DEPTH / 2 < 3);
  assert.ok(DROP_BEHIND < HOUSE_DEPTH / 2);
});

test('a present needs the fall time to land and never falls without a target', () => {
  const house = { d: 0, x: 0, done: false };
  const round = createRound({ random: seeded(1) });
  assert.equal(drop(round), null);
  assert.equal(round.dropped, 0);
  round.target = house;
  const flight = drop(round);
  slide(round, 0, FALL_TIME / 2);
  assert.ok(Math.abs(flight.t - 0.5) < 0.05);
  assert.equal(round.delivered, 0);
  slide(round, 0, FALL_TIME / 2 + 0.1);
  assert.equal(round.delivered, 1);
});

test('a house is open at the start of a round only if it can still get a present', () => {
  assert.equal(LEAD_IN, 24);
  for (let dist = 0; dist < 100; dist += 1) {
    const start = createRound({ dist, random: seeded(5) });
    for (const house of start.houses.filter((h) => h.d >= dist - DROP_BEHIND)) {
      const round = createRound({ dist, x: house.x, random: seeded(5), cells: start.cells });
      const open = isOpen(round, house);
      round.dist = Math.max(round.dropFrom, house.d - DROP_AHEAD);
      step(round, 0, 0);
      assert.equal(round.target === house, open);
    }
  }
});

test('no house is a target until the camera is behind the sleigh, in every round', () => {
  for (let dist = 0; dist < 100; dist += 1) {
    const { cells, houses } = createRound({ dist, random: seeded(5) });
    for (const house of houses.filter((h) => h.d > dist && h.d < dist + 100)) {
      const round = createRound({ dist, x: house.x, random: seeded(5), cells });
      while (round.dist < dist + LEAD_IN - 1) {
        step(round, 0, 1 / 30);
        assert.equal(round.target, null);
      }
      slide(round, 0, 0.5);
      assert.equal(round.target, findTarget(round));
    }
  }
});

test('the closest of two houses is the target', () => {
  const [far, close] = [{ d: 2, x: -4, done: false }, { d: 12, x: 3, done: false }];
  assert.equal(findTarget({ houses: [far, close], x: 0, dist: 0 }), close);
  assert.equal(findTarget({ houses: [close, far], x: 0, dist: 0 }), close);
  close.done = true;
  assert.equal(findTarget({ houses: [far, close], x: 0, dist: 0 }), far);
});

test('every row has a house in reach from any x, also after a long slide and a late start', () => {
  for (let seed = 0; seed < 20; seed++) {
    for (const x of STARTS) {
      for (const before of [-1, 0, 1]) {
        const round = createRound({ x, random: seeded(seed) });
        slide(round, before, 10 + (seed % 7));
        let row = Math.min(...round.houses.filter((h) => h.d - round.dist > DROP_AHEAD + 30).map((h) => h.row));
        for (let n = 0; n < 6; n++, row++) {
          const inRow = () => round.houses.filter((h) => h.row === row);
          const nearest = () => inRow().sort((a, b) => Math.abs(a.x - round.x) - Math.abs(b.x - round.x))[0];
          // Steer away until every house of the row before is out of the drop window.
          while (round.houses.some((h) => h.row === row - 1 && h.d - round.dist >= -DROP_BEHIND)) step(round, before, 1 / 30);
          const house = nearest();
          let window = 0;
          while (house.d - round.dist >= -DROP_BEHIND) {
            step(round, house.x - round.x, 1 / 30);
            if (round.target === house) window += 1 / 30;
          }
          assert.ok(window >= 1, `window ${window}s, seed ${seed}, x ${x}, before ${before}`);
        }
      }
    }
  }
});

test('houses never overlap and always fill the picture around the sleigh', () => {
  for (const x of STARTS) {
    for (const steer of [-1, 0, 1]) {
      const round = createRound({ x, random: seeded(x + steer) });
      for (let second = 0; second < 40; second++) {
        slide(round, steer, 1);
        const { houses } = round;
        assert.ok(houses.length < 400);
        houses.forEach((a, i) => {
          for (const b of houses.slice(i + 1)) {
            assert.ok(Math.abs(a.x - b.x) > HOUSE_WIDTH || Math.abs(a.d - b.d) > HOUSE_DEPTH);
          }
        });
        for (let ahead = -140; ahead <= 150; ahead += 25) {
          for (let side = -200; side <= 200; side += 25) {
            assert.ok(houses.some((h) => Math.abs(h.x - round.x - side) <= 28 && Math.abs(h.d - round.dist - ahead) <= 50));
          }
        }
      }
    }
  }
});

test('houses stay the same and stay done after sliding away and back, also in the next round', () => {
  for (const x of STARTS) {
    for (const steer of [-1, 1]) {
      const round = createRound({ x, random: seeded(3) });
      const ahead = round.houses.filter((h) => h.d > 100 && Math.abs(h.x - x) < 60);
      const copies = ahead.map((h) => ({ ...h, done: true }));
      for (const h of ahead) h.done = true;
      slide(round, steer, 5);
      slide(round, -steer, 5);
      const next = createRound({ dist: round.dist, x: round.x, random: round.random, cells: round.cells });
      for (const { houses } of [round, next]) {
        assert.deepEqual(houses.filter((h) => ahead.includes(h)), copies);
        for (const h of copies) assert.equal(houses.filter((o) => o.row === h.row && Math.abs(o.x - h.x) < HOUSE_WIDTH).length, 1);
      }
    }
  }
});

test('a round ends after ten presents far from the start, and the next one can be played', () => {
  for (const x of STARTS) {
    for (const side of [-1, 1]) {
      let round = createRound({ x, random: seeded(7) });
      slide(round, side, 60);
      assert.ok((round.x - x) * side > 500);
      for (let n = 0; n < 2; n++) {
        for (let i = 0; i < 60 * 100; i++) {
          const next = round.houses
            .filter((h) => !h.done && h.d - round.dist >= -DROP_BEHIND && h.d - round.dist < 110)
            .sort((a, b) => Math.abs(a.x - round.x) - Math.abs(b.x - round.x))[0];
          step(round, i % 700 === 0 ? NaN : next ? next.x - round.x : side, 1 / 60);
          drop(round);
          assert.ok(round.dropped <= PRESENTS);
        }
        assert.equal(round.delivered, PRESENTS);
        assert.equal(round.dropped, PRESENTS);
        assert.equal(round.target, null);
        round = createRound({ dist: round.dist, x: round.x, random: round.random, cells: round.cells });
      }
    }
  }
});
