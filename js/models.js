import * as T from '../vendor/three/three.module.js';
import {
  INK, bake, ball, box, capsule, crate, cylinder, glowTexture, inked, part, place, ring, slab, tube,
} from './toon.js';

const PI = Math.PI;
const RED = '#e8343f';
const GOLD = '#ffc53d';
const WHITE = '#ffffff';
const SKIN = '#ffd0ab';
const BLUSH = '#ff9a9a';
const FUR = '#b87443';
const CREAM = '#f7d9ae';
const HORN = '#7a4a2b';

function starShape(s) {
  for (let i = 0; i <= 10; i++) {
    const r = i % 2 ? 0.3 : 0.6;
    const a = (i * PI) / 5 + PI / 2;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
}

function heartShape(s) {
  s.moveTo(0, -0.6);
  s.bezierCurveTo(-1.1, 0.1, -0.6, 0.85, 0, 0.35);
  s.bezierCurveTo(0.6, 0.85, 1.1, 0.1, 0, -0.6);
}

const LIGHTS = ['#ff5d6c', '#ffd84d', '#5dd36b', '#4fc3ff', '#ff8fd0'];
const small = { line: false };
const around = (count, make) => Array.from({ length: count }, (_, i) => {
  const a = (i / count) * PI * 2;
  return make(Math.sin(a), Math.cos(a), a, i);
});

const bow = (color, y) => [
  [-1, 1].map((side) => [
    part(ring(0.15, 0.055), color, { p: [side * 0.16, y + 0.12, 0], r: [0, 0.5 * side, side * 0.5], s: [1.1, 0.8, 1] }),
    part(crate(0.09, 0.03, 0.34), color, { p: [side * 0.14, y + 0.02, 0.16], r: [0, side * 0.6, 0], ...small }),
  ]),
  part(ball(0.09, 10), color, { p: [0, y + 0.08, 0] }),
];
const ribbons = (w, h, d, color) => [
  part(crate(w + 0.04, h + 0.03, 0.17), color, small),
  part(crate(0.17, h + 0.03, d + 0.04), color, small),
];
const dots = (w, h, d, color) => [-1, 1].map((side) => [[-0.25, 0.2], [0.25, 0.2], [-0.25, -0.2], [0.25, -0.2]].map(([u, y]) => [
  part(ball(0.06, 8), color, { p: [u, y, (side * d) / 2], s: [1, 1, 0.3], ...small }),
  part(ball(0.06, 8), color, { p: [(side * w) / 2, y, u], s: [0.3, 1, 1], ...small }),
]));
const stripes = (w, h, d, color) => [-0.27, 0.27].map((u) => [
  part(crate(0.12, h + 0.015, d + 0.02), color, { p: [u, 0, 0], ...small }),
  part(crate(w + 0.02, h + 0.015, 0.12), color, { p: [0, 0, u], ...small }),
]);

const GIFTS = [
  () => [part(box(0.78, 0.74, 0.78, 0.09), '#ff5d6c'), dots(0.78, 0.74, 0.78, WHITE), ribbons(0.78, 0.74, 0.78, '#fff3b0'), bow('#fff3b0', 0.37)],
  () => [part(box(0.8, 0.7, 0.8, 0.09), '#38b6ff'), stripes(0.8, 0.7, 0.8, '#8fdcff'), ribbons(0.8, 0.7, 0.8, WHITE), bow(WHITE, 0.35)],
  () => [
    part(cylinder(0.42, 0.42, 0.62, 22), '#5dd36b'), part(cylinder(0.46, 0.46, 0.2, 22), '#ff5d6c', { p: [0, 0.27, 0] }),
    around(8, (x, z) => part(ball(0.055, 8), '#fff3b0', { p: [x * 0.42, -0.08, z * 0.42], ...small })), bow('#ff5d6c', 0.37),
  ],
  () => [part(box(0.74, 0.78, 0.74, 0.09), GOLD), stripes(0.74, 0.78, 0.74, '#ffe28a'), ribbons(0.74, 0.78, 0.74, '#8a4fff'), bow('#8a4fff', 0.39)],
  () => [part(box(0.8, 0.72, 0.76, 0.09), '#b06bff'), dots(0.8, 0.72, 0.76, '#ffe066'), ribbons(0.8, 0.72, 0.76, '#ffe066'), bow('#ffe066', 0.36)],
  () => [part(box(0.72, 0.74, 0.8, 0.09), '#ff9be0'), dots(0.72, 0.74, 0.8, WHITE), ribbons(0.72, 0.74, 0.8, '#35c4a5'), bow('#35c4a5', 0.37)],
].map((make) => bake(make()));

export const gift = (i) => inked(GIFTS[i % GIFTS.length]);

const GIFT_SPOTS = [
  [-0.45, 0, 0.75], [0.45, 0, 0.75], [-0.45, 0, 1.6], [0.45, 0, 1.6],
  [-0.5, 0.74, 1.1], [0.5, 0.74, 1.2], [0, 0.74, 0.65], [0, 0.78, 1.65],
  [-0.2, 1.48, 1.05], [0.35, 1.45, 1.4],
];

function eye(x, y, z, r) {
  return [
    part(ball(r, 14), INK, { p: [x, y, z], s: [0.85, 1.15, 0.5], line: false }),
    part(ball(r * 0.36, 8), WHITE, { p: [x + r * 0.25, y + r * 0.45, z - r * 0.42], line: false }),
  ];
}

function santa() {
  const group = new T.Group();
  group.add(inked(bake(
    part(ball(0.9, 24), RED, { p: [0, 0.75, 0], s: [1, 1.02, 0.92] }),
    part(ring(0.86, 0.11), INK, { p: [0, 0.62, 0], r: [PI / 2, 0, 0], s: [1.03, 0.95, 1.2], line: false }),
    part(box(0.42, 0.34, 0.12, 0.06), GOLD, { p: [0, 0.62, -0.9] }),
    part(capsule(0.1, 0.6), WHITE, { p: [0, 1.05, -0.78], r: [-0.45, 0, 0], line: false }),
    around(11, (x, z) => part(ball(0.2, 10), WHITE, { p: [x * 0.5, 1.5, z * 0.5] })),
    part(ring(0.83, 0.13), WHITE, { p: [0, 0.18, 0], r: [PI / 2, 0, 0] }),
    part(crate(0.05, 0.5, 0.04), '#b3202f', { p: [0, 1.02, 0.8], r: [-0.42, 0, 0], ...small }),
    [-1, 1].map((side) => part(ball(0.07, 8), GOLD, { p: [side * 0.2, 0.62, 0.95], ...small })),
  )));

  const head = inked(bake(
    part(ball(0.62, 24), SKIN, { p: [0, 0.45, 0] }),
    part(ball(0.62, 20), WHITE, { p: [0, 0.1, -0.2], s: [0.98, 0.78, 0.8] }),
    part(ball(0.34, 14), WHITE, { p: [0, -0.25, -0.34], s: [1, 1.1, 0.8] }),
    part(ball(0.5, 16), WHITE, { p: [0, 0.35, 0.22], s: [1.22, 0.9, 0.9] }),
    [-1, 1].map((side) => [
      part(ball(0.2, 14), WHITE, { p: [side * 0.2, 0.3, -0.66], r: [0, 0, side * -0.35], s: [1.35, 0.75, 0.7] }),
      part(ball(0.13, 12), BLUSH, { p: [side * 0.38, 0.45, -0.46], s: [1, 0.75, 0.6], line: false }),
      part(capsule(0.045, 0.14), WHITE, { p: [side * 0.23, 0.8, -0.53], r: [0, 0, PI / 2 + side * 0.25], line: false }),
      eye(side * 0.22, 0.6, -0.56, 0.095),
    ]),
    part(ball(0.14, 14), '#ff8f80', { p: [0, 0.45, -0.7] }),
    around(12, (x, z) => part(ball(0.19, 10), WHITE, { p: [x * 0.55, 0.86 - z * 0.07, z * 0.55 + 0.03] })),
    part(ring(0.36, 0.035), '#b3202f', { p: [0.02, 1.27, 0.1], r: [PI / 2 + 0.25, 0.2, 0], ...small }),
    part(ring(0.235, 0.035), '#b3202f', { p: [0.1, 1.45, 0.15], r: [PI / 2 + 0.3, 0.5, 0], ...small }),
    part(cylinder(0.3, 0.56, 0.5, 20), RED, { p: [0, 1.12, 0.07], r: [0.15, 0, 0] }),
    part(cylinder(0.13, 0.31, 0.45, 16), RED, { p: [0.12, 1.5, 0.17], r: [0.3, 0, -0.55] }),
    part(ball(0.2, 14), WHITE, { p: [0.36, 1.68, 0.25] }),
  ));
  head.position.y = 1.72;

  const arm = (side) => {
    const mesh = inked(bake(
      part(capsule(0.25, 0.55), RED, { p: [0, 0, -0.35], r: [PI / 2, 0, 0] }),
      part(ring(0.2, 0.1), WHITE, { p: [0, 0, -0.78] }),
      part(ball(0.25, 14), '#2fae66', { p: [0, 0, -1] }),
      part(ball(0.11, 10), '#2fae66', { p: [side * -0.2, 0.12, -0.98] }),
      part(ball(0.07, 8), WHITE, { p: [0, 0.22, -1.02], s: [1, 0.5, 1], ...small }),
    ));
    mesh.position.set(side * 0.78, 1.15, -0.1);
    mesh.rotation.y = side * 0.45;
    return mesh;
  };
  const waving = arm(1);
  group.add(head, arm(-1), waving);
  return { group, head, waving };
}

function rudolph() {
  const group = new T.Group();
  group.add(inked(bake(
    part(capsule(0.62, 0.85), FUR, { p: [0, 1.3, 0], r: [PI / 2, 0, 0] }),
    part(capsule(0.5, 0.75), CREAM, { p: [0, 1.12, 0], r: [PI / 2, 0, 0], line: false }),
    part(ball(0.2, 14), WHITE, { p: [0, 1.72, 1], s: [0.9, 1.2, 0.9] }),
    part(capsule(0.36, 0.5), FUR, { p: [0, 1.85, -0.75], r: [-0.4, 0, 0] }),
    part(ring(0.62, 0.1), RED, { p: [0, 1.3, -0.1], s: [1.03, 1.03, 1.6] }),
    part(ring(0.42, 0.13), RED, { p: [0, 1.85, -0.78], r: [PI / 2 - 0.4, 0, 0] }),
    [-1.25, -0.8, -0.4, 0, 0.4, 0.8, 1.25].map((a) => part(ball(0.12, 10), GOLD, {
      p: [Math.sin(a) * 0.76, 1.3 + Math.cos(a) * 0.76, -0.1],
    })),
    part(new T.CylinderGeometry(0.67, 0.67, 0.78, 20, 1, true, -1.15, 2.3), '#2fae66', { p: [0, 1.3, 0.48], r: [-PI / 2, 0, 0], ...small }),
    [0.1, 0.86].map((z) => part(ring(0.67, 0.05, 2.3), GOLD, { p: [0, 1.3, z], r: [0, 0, PI / 2 - 1.15], ...small })),
    [[-0.55, 0.32], [0.55, 0.32], [-0.55, 0.65], [0.55, 0.65], [0, 0.48]].map(([a, z]) => part(ball(0.075, 8), WHITE, {
      p: [Math.sin(a) * 0.67, 1.3 + Math.cos(a) * 0.67, z], s: [1, 0.5, 1], ...small,
    })),
    [[-0.4, 1.68, 0.93], [0.42, 1.62, 0.93], [-0.5, 1.4, 0.98], [0.52, 1.35, 0.96]].map((p) => part(ball(0.075, 8), CREAM, { p, ...small })),
    part(ball(0.17, 12), GOLD, { p: [0, 1.6, -1.22] }),
  )));

  const head = new T.Group();
  head.position.set(0, 2.25, -0.85);
  head.add(inked(bake(
    part(ball(0.66, 24), FUR, { p: [0, 0.35, -0.1], s: [1, 0.95, 0.95] }),
    part(ball(0.44, 20), CREAM, { p: [0, 0.14, -0.62], s: [1.05, 0.82, 0.9] }),
    [-0.35, 0, 0.35].map((lean) => part(capsule(0.07, 0.16), HORN, { p: [lean * 0.35, 1, -0.2], r: [-0.4, 0, -lean] })),
    part(ring(0.15, 0.03, PI), INK, { p: [0, 0.03, -0.99], r: [0.25, 0, PI], line: false }),
    [-1, 1].map((side) => [
      part(ball(0.25, 14), FUR, { p: [side * 0.74, 0.55, 0.02], r: [0, 0, side * -1.15], s: [0.55, 1.15, 0.4] }),
      part(ball(0.15, 10), BLUSH, { p: [side * 0.76, 0.55, -0.07], r: [0, 0, side * -1.15], s: [0.5, 1.1, 0.4], line: false }),
      part(ball(0.21, 16), WHITE, { p: [side * 0.27, 0.57, -0.58], s: [0.9, 1.15, 0.6] }),
      eye(side * 0.25, 0.56, -0.7, 0.13),
      part(ball(0.12, 10), BLUSH, { p: [side * 0.5, 0.25, -0.55], s: [1, 0.7, 0.6], line: false }),
      part(tube([[side * 0.25, 0.85, 0], [side * 0.42, 1.25, 0.08], [side * 0.72, 1.6, 0]], 0.085), HORN),
      part(ball(0.095, 10), HORN, { p: [side * 0.72, 1.6, 0] }),
      part(capsule(0.06, 0.18), HORN, { p: [side * 0.24, 1.18, 0.1], r: [0.5, 0, side * 0.5] }),
      [[0.44, 1.16, 0.17], [0.64, 1.38, 0.13], [0.36, 1.62, 0.1]].map(([x, y, z], i) => part(ball(0.085, 8), LIGHTS[(i + (side > 0 ? 2 : 0)) % 5], { p: [side * x, y, z] })),
      part(capsule(0.08, 0.3), HORN, { p: [side * 0.38, 1.45, 0.04], r: [0, 0, side * 0.35] }),
      part(capsule(0.07, 0.24), HORN, { p: [side * 0.72, 1.28, 0.04], r: [0, 0, side * -1.25] }),
    ]),
  )));
  const nose = new T.Mesh(ball(0.23, 18), new T.MeshBasicMaterial({ color: '#ff1f2e' }));
  nose.position.set(0, 0.32, -1.06);
  const shine = new T.Mesh(ball(0.06, 8), new T.MeshBasicMaterial({ color: '#ffd9d9' }));
  shine.position.set(0.07, 0.1, -0.17);
  nose.add(shine);
  const glow = new T.Sprite(new T.SpriteMaterial({
    map: glowTexture, color: '#ff3636', transparent: true, depthWrite: false, fog: false,
  }));
  head.add(nose);
  group.add(head);

  const legShape = bake(
    part(capsule(0.17, 0.5), FUR, { p: [0, -0.35, 0] }),
    around(6, (x, z) => part(ball(0.09, 8), CREAM, { p: [x * 0.14, -0.62, z * 0.14] })),
    part(cylinder(0.19, 0.22, 0.2), INK, { p: [0, -0.78, 0] }),
    part(crate(0.04, 0.16, 0.04), '#6d5a86', { p: [0, -0.79, -0.2], ...small }),
  );
  const legs = [[-1, -0.45], [1, -0.45], [-1, 0.5], [1, 0.5]].map(([side, z]) => {
    const leg = inked(legShape);
    leg.position.set(side * 0.36, 0.95, z);
    group.add(leg);
    return leg;
  });
  return { group, head, nose, glow, legs };
}

function snowflake(size, color) {
  return [0, 1, 2].map((i) => place([
    part(capsule(size * 0.09, size * 1.8), color, small),
    [-1, 1].map((end) => [-1, 1].map((side) => part(capsule(size * 0.07, size * 0.35), color, {
      p: [side * size * 0.17, end * size * 0.68, 0], r: [0, 0, side * end * -0.8], ...small,
    }))),
  ], { r: [0, 0, (i * PI) / 3] }));
}

function sleighBack() {
  const frame = (w, h, r, color) => [
    [-1, 1].map((side) => part(capsule(r, h), color, { p: [side * w, 0, 0], ...small })),
    [-1, 1].map((side) => part(capsule(r, w * 2), color, { p: [0, (side * h) / 2, 0], r: [0, 0, PI / 2], ...small })),
  ];
  const swag = Array.from({ length: 11 }, (_, i) => {
    const u = i / 5 - 1;
    return [u * 1.05, 0.62 + 0.16 * Math.cos(u * PI * 2), 0.1];
  });
  return place([
    frame(0.92, 1, 0.05, GOLD),
    place(snowflake(0.34, WHITE), { p: [0, -0.1, 0] }),
    [-1, 1].map((side) => [
      place(snowflake(0.19, '#ffd9d9'), { p: [side * 0.62, -0.1, 0] }),
      [-0.36, 0.2].map((y) => part(ball(0.06, 8), GOLD, { p: [side * 0.34, y, 0], s: [1, 1, 0.5], ...small })),
      part(cylinder(0.05, 0.05, 0.3, 8), GOLD, { p: [side * 1.12, 0.95, -0.1] }),
      part(cylinder(0.15, 0.15, 0.3, 10), '#fff0a0', { p: [side * 1.12, 1.24, -0.1] }),
      part(cylinder(0.03, 0.21, 0.16, 10), GOLD, { p: [side * 1.12, 1.46, -0.1] }),
      part(cylinder(0.19, 0.19, 0.07, 10), GOLD, { p: [side * 1.12, 1.08, -0.1] }),
    ]),
    part(tube(swag, 0.1, 30), '#2f9e6e'),
    swag.map((p, i) => part(ball(0.095, 10), LIGHTS[i % 5], { p: [p[0], p[1] - 0.03, p[2] + 0.11] })),
  ], { p: [0, 1.3, 2.28], r: [0.15, 0, 0] });
}

function sleighBody() {
  const profile = (s) => {
    s.moveTo(-2, 0.5);
    s.lineTo(1.2, 0.5);
    s.bezierCurveTo(1.9, 0.5, 2.3, 0.9, 2.35, 1.5);
    s.bezierCurveTo(2.35, 1.85, 1.95, 1.85, 1.95, 1.55);
    s.bezierCurveTo(1.8, 1.05, 0.7, 1.05, 0.2, 1.25);
    s.bezierCurveTo(-0.8, 1.6, -1.5, 1.6, -2.35, 2.1);
    s.bezierCurveTo(-2.5, 1.4, -2.4, 0.8, -2, 0.5);
  };
  const edge = [[2.2, 1.78], [1.95, 1.5], [1.5, 1.22], [0.8, 1.14], [0.2, 1.27], [-0.8, 1.58], [-1.6, 1.75], [-2.35, 2.12]];
  return inked(bake(
    sleighBack(),
    [-1, 1].map((side) => [
      part(slab(profile, 0.14), RED, { p: [side * 1.12 - 0.07, 0, 0], r: [0, PI / 2, 0] }),
      part(tube(edge.map(([u, y]) => [side * 1.12, y, -u]), 0.1), GOLD),
      part(ball(0.2, 12), GOLD, { p: [side * 1.24, 1, -0.1], s: [0.4, 1, 1] }),
      place(snowflake(0.3, WHITE), { p: [side * 1.24, 1.25, 1.35], r: [0, PI / 2, 0] }),
      part(slab(starShape, 0.06, 0), GOLD, { p: [side * 1.24 - 0.03, 0.96, -0.85], r: [0, PI / 2, 0], s: [0.42, 0.42, 1], ...small }),
      part(slab(starShape, 0.06, 0), GOLD, { p: [side * 1.24 - 0.03, 1.05, 0.6], r: [0, PI / 2, 0], s: [0.42, 0.42, 1], ...small }),
      [-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((z) => part(ball(0.055, 8), WHITE, { p: [side * 1.22, 0.62, z], ...small })),
      part(tube([
        [side * 0.95, 0.12, 2.5], [side * 0.95, 0.08, 1.5], [side * 0.95, 0.08, -1.4], [side * 0.95, 0.35, -2.5],
        [side * 0.95, 0.95, -2.95], [side * 0.95, 1.3, -2.6], [side * 0.95, 1.05, -2.35],
      ], 0.1, 40), GOLD),
      [-1, 1.4].map((z) => part(cylinder(0.07, 0.07, 0.5, 8), GOLD, { p: [side * 0.95, 0.3, z] })),
    ]),
    part(box(2.2, 0.25, 3.7, 0.1), '#b3202f', { p: [0, 0.6, 0.2] }),
    part(box(2.2, 1.5, 0.22, 0.1), RED, { p: [0, 1.3, 2.15], r: [0.15, 0, 0] }),
    part(box(2.2, 0.95, 0.2, 0.09), RED, { p: [0, 1.05, -1.95], r: [-0.3, 0, 0] }),
    part(box(1.9, 0.7, 0.25, 0.1), '#8a4fff', { p: [0, 1.2, 0.25] }),
  ));
}

export function sleigh() {
  const group = new T.Group();
  const rider = santa();
  rider.group.position.set(0, 0.85, -0.6);
  const deer = rudolph();
  deer.group.position.set(0, 1.1, -5.9);
  const straps = inked(bake([-1, 1].map((side) => [
    part(tube([[-0.36, 1.98, -1.65], [side * 0.5, 2.15, -3], [side * 0.74, 2.7, -5], [side * 0.42, 2.95, -6.6]], 0.04), HORN),
    part(tube([[side * 0.95, 1.15, -2.75], [side * 0.85, 1.6, -4.3], [side * 0.68, 2.4, -5.95]], 0.06), GOLD),
  ])));
  const gifts = GIFT_SPOTS.map((spot, i) => {
    const mesh = gift(i);
    mesh.position.set(spot[0], spot[1] + 1.1, spot[2]);
    mesh.rotation.y = Math.sin(i * 5) * 0.25;
    group.add(mesh);
    return mesh;
  });
  group.add(sleighBody(), rider.group, deer.group, straps);
  return { group, rider, deer, gifts };
}

const ROOFS = ['#ff5d6c', '#3f8cff', '#8a5cff', '#ff9838'];
const WALLS = ['#fff0d0', '#ffdbe6', '#d8f3ff', '#e5f8d0'];
const TILES = ['#d93e50', '#2b6fe0', '#6d42df', '#e57b20'];
const HOUSE_X = 1.35;
const SLOPE = 0.68;
export const HOUSE_SIZE = 1.3;
export const CHIMNEY_TOP = 5.7;

const shade = (r) => part(new T.CircleGeometry(r, 20).rotateX(-PI / 2), '#a3b8e6', { p: [0.15, 0.06, 0.1], line: false });

const gable = (i) => [
  () => [part(ring(0.38, 0.14), '#2fae66', { p: [HOUSE_X, 3.4, 2.08] }), around(6, (x, y, a, n) => part(ball(0.075, 8), n % 2 ? RED : GOLD, { p: [HOUSE_X + x * 0.38, 3.4 + y * 0.38, 2.22], ...small }))],
  () => [part(ball(0.45, 18), WHITE, { p: [HOUSE_X, 3.4, 2.05], s: [1, 1, 0.2] }), part(ball(0.35, 18), '#ffe45c', { p: [HOUSE_X, 3.4, 2.12], s: [1, 1, 0.2], ...small }), part(crate(0.07, 0.7, 0.06), WHITE, { p: [HOUSE_X, 3.4, 2.2], ...small }), part(crate(0.7, 0.07, 0.06), WHITE, { p: [HOUSE_X, 3.4, 2.2], ...small })],
  () => [part(slab(heartShape, 0.1, 0.05), '#ff4d7a', { p: [HOUSE_X, 3.4, 2.02], s: 0.75 })],
  () => [part(slab(starShape, 0.1, 0.05), GOLD, { p: [HOUSE_X, 3.4, 2.02], s: 0.9 })],
][i]();

const HOUSES = ROOFS.map((roof, i) => bake(
  part(box(5, 2.9, 4, 0.2), WALLS[i], { p: [HOUSE_X, 1.4, 0] }),
  part(slab((s) => {
    s.moveTo(-2.3, 0);
    s.lineTo(2.3, 0);
    s.lineTo(0, 1.9);
    s.lineTo(-2.3, 0);
  }, 3.8, 0.05), WALLS[i], { p: [HOUSE_X, 2.7, -1.9] }),
  [-1, 1].map((side) => [
    part(box(3.7, 0.35, 4.9, 0.15), roof, { p: [HOUSE_X + side * 1.5, 3.6, 0], r: [0, 0, side * -0.68] }),
    part(box(2.6, 0.32, 4.6, 0.15), WHITE, { p: [HOUSE_X + side * 1.02, 4.25, 0], r: [0, 0, side * -0.68] }),
    part(ball(0.32, 10), WHITE, { p: [HOUSE_X + side * 2.2, 0.15, 2.3], s: [2.2, 1, 1] }),
  ]),
  [-1, 1].map((side) => place([
    [0, 1, 2].map((row) => Array.from({ length: 7 }, (_, n) => part(cylinder(0.33, 0.33, 0.1, 12), row % 2 ? ROOFS[i] : TILES[i], {
      p: [side * (0.55 + row * 0.42), 0.19 - row * 0.02, -2 + n * 0.67], ...small,
    }))),
    Array.from({ length: 6 }, (_, n) => part(ball(0.32, 10), WHITE, { p: [side * 0.72, 0.38, -2 + n * 0.8], s: [1, 0.55, 1.3], ...small })),
    [-1.35, -0.95, -0.5, 0.2, 0.75, 1.3].map((u, n) => part(cylinder(0.09, 0.01, 0.3 + (n % 3) * 0.13, 6), '#d8f1ff', {
      p: [u + side * 0.2, -0.32 - (n % 3) * 0.06, 2.38], r: [0, 0, side * SLOPE], ...small,
    })),
    [-1.5, -1, -0.5, 0, 0.5, 1].map((u, n) => part(ball(0.13, 10), LIGHTS[(n + i) % 5], { p: [u + side * 0.25, 0, 2.5] })),
  ], { p: [HOUSE_X + side * 1.5, 3.6, 0], r: [0, 0, side * -SLOPE] })),
  gable(i),
  part(box(1.3, 0.22, 0.7, 0.08), '#b9c3dc', { p: [HOUSE_X, 0.1, 2.35] }),
  [-1, 1].map((side) => [
    part(crate(0.26, 1.3, 0.08), ROOFS[i], { p: [HOUSE_X + side * 2.2, 1.85, 2.04] }),
    part(box(1.5, 0.2, 0.4, 0.08), WHITE, { p: [HOUSE_X + side * 1.35, 1.12, 2.15] }),
  ]),
  part(box(1.3, 2.9, 1.3, 0.1), '#c9553f', { p: [0, 4.1, 0] }),
  [[-0.3, 4.75], [0.32, 4.5], [-0.25, 5.15], [0.33, 5], [-0.28, 4.25], [0.2, 4.05]].map(([x, y]) => part(box(0.45, 0.2, 0.1, 0.04), '#e88468', { p: [x, y, 0.64], line: false })),
  [[-0.3, 4.6], [0.3, 4.85], [-0.2, 5.1]].map(([z, y]) => part(crate(0.1, 0.2, 0.45), '#e88468', { p: [0.62, y, z], ...small })),
  [[-0.62, 0, 0.36, 1.6], [0.62, 0, 0.36, 1.6], [0, -0.62, 1.6, 0.36], [0, 0.62, 1.6, 0.36]].map(
    ([x, z, w, d]) => part(box(w, 0.36, d, 0.15), WHITE, { p: [x, 5.6, z] }),
  ),
  part(cylinder(0.55, 0.55, 0.05), INK, { p: [0, 5.55, 0], line: false }),
));

const windows = (glass) => [-1, 1].map((side) => [
  part(box(1.25, 1.3, 0.16, 0.07), WHITE, { p: [HOUSE_X + side * 1.35, 1.85, 2.02] }),
  part(box(1, 1.05, 0.1, 0.04), glass, { p: [HOUSE_X + side * 1.35, 1.85, 2.1], line: false }),
]);

const ASLEEP = bake(
  windows('#5a78c8'),
  [-1, 1].map((side) => part(ring(0.3, 0.055, PI), INK, { p: [HOUSE_X + side * 1.35, 1.95, 2.18], r: [0, 0, PI], line: false })),
  part(box(0.95, 1.15, 0.14, 0.06), '#a8623a', { p: [HOUSE_X, 0.75, 2.02] }),
  part(ball(0.08, 8), GOLD, { p: [HOUSE_X + 0.32, 0.65, 2.14] }),
  part(ring(0.2, 0.075), '#2fae66', { p: [HOUSE_X, 0.95, 2.14] }),
  part(ball(0.07, 8), RED, { p: [HOUSE_X, 0.75, 2.24], ...small }),
);

const AWAKE = bake(
  windows('#ffe45c'),
  [-1, 1].map((side) => [
    part(ball(0.27, 16), INK, { p: [HOUSE_X + side * 1.35, 1.85, 2.16], s: [1, 1.25, 0.25], line: false }),
    part(ball(0.1, 8), WHITE, { p: [HOUSE_X + side * 1.35 + 0.09, 2.02, 2.24], line: false }),
    part(ball(0.26, 12), '#ff8fa3', { p: [HOUSE_X + side * 1.7, 0.85, 2], s: [1.2, 0.75, 0.3], line: false }),
  ]),
  part(slab((s) => s.absarc(0, 0, 0.75, PI, PI * 2), 0.1, 0.03), '#a3213c', { p: [HOUSE_X, 1.15, 2] }),
  [[0.1, 6.2, 0.24], [0.3, 6.7, 0.33], [0.65, 7.3, 0.42]].map(([x, y, q]) => part(ball(q, 12), '#f4f1ff', { p: [x, y, -0.2] })),
  part(ball(0.32, 12), '#ff7d8e', { p: [HOUSE_X, 0.68, 2.12], s: [1.1, 0.5, 0.2], line: false }),
);

const ARROW = bake(
  part(cylinder(0.36, 0.36, 0.9), '#ff3d6e', { p: [0, 1.4, 0] }),
  part(cylinder(0.85, 0.02, 1, 20), '#ff3d6e', { p: [0, 0.5, 0] }),
);

export function house(i) {
  const group = new T.Group();
  const asleep = inked(ASLEEP);
  const awake = inked(AWAKE);
  const arrow = inked(ARROW);
  awake.visible = false;
  group.add(inked(HOUSES[i % HOUSES.length]), asleep, awake, arrow);
  return { group, asleep, awake, arrow };
}

export const pine = (color, dressed) => bake(
  shade(1.5),
  part(cylinder(0.22, 0.28, 0.6, 10), '#8a5a3a', { p: [0, 0.3, 0] }),
  [[1.35, 1.5, 1.2], [1.05, 1.3, 2.1], [0.7, 1.2, 2.95]].map(([r, h, y]) => [
    part(cylinder(0.12, r, h, 14), color, { p: [0, y, 0] }),
    part(cylinder(0.1, r * 0.62, h * 0.55, 14), WHITE, { p: [0, y + h * 0.27, 0], line: false }),
  ]),
  dressed && [[1.24, 0.72, 8], [0.97, 1.6, 6], [0.62, 2.5, 5]].map(([r, y, count], row) => around(
    count, (x, z, a, i) => part(ball(0.13, 6), LIGHTS[(i + row) % 5], { p: [x * r, y, z * r] }),
  )),
  dressed ? part(slab(starShape, 0.1, 0.04), GOLD, { p: [0, 3.85, -0.05], s: 0.75 }) : part(ball(0.16, 10), WHITE, { p: [0, 3.55, 0] }),
);

export const fence = () => bake(
  [-1.6, -0.8, 0, 0.8, 1.6].map((x) => [
    part(crate(0.26, 1, 0.14), '#b9764a', { p: [x, 0.5, 0] }),
    part(ball(0.2, 8), WHITE, { p: [x, 1.05, 0], s: [1, 0.6, 0.8] }),
  ]),
  [0.35, 0.75].map((y) => part(crate(3.8, 0.13, 0.08), '#d08f5c', { p: [0, y, 0.08] })),
);

export const pond = () => bake(
  part(new T.CircleGeometry(1.1, 32).rotateX(-PI / 2), WHITE, { p: [0, -0.02, 0], ...small }),
  part(new T.CircleGeometry(1, 32).rotateX(-PI / 2), '#8fd4ff', small),
  part(new T.CircleGeometry(0.8, 32).rotateX(-PI / 2), '#a9e2ff', { p: [0.05, 0.01, 0.05], ...small }),
  [[-0.35, -0.2, 0.5], [-0.2, -0.05, 0.35], [0.35, 0.3, 0.45]].map(
    ([x, z, w]) => part(crate(w, 0.01, 0.05), WHITE, { p: [x, 0.02, z], r: [0, 0.6, 0], ...small }),
  ),
);

export const farHouse = () => bake(
  part(crate(3, 2.2, 2.6), '#9db4ee', { p: [0, 0.6, 0], ...small }),
  part(cylinder(0.01, 2.6, 2, 4), '#f1f5ff', { p: [0, 2.6, 0], r: [0, PI / 4, 0], ...small }),
  around(4, (x, z, a) => [-0.65, 0.65].map((u) => part(crate(0.7, 0.8, 0.05), '#ffe27a', {
    p: [x * (x ** 2 > 0.5 ? 1.52 : 0) + z * u, 0.8, z * (z ** 2 > 0.5 ? 1.32 : 0) - x * u], r: [0, a, 0], ...small,
  }))),
);

export const farPine = () => bake([[1.5, 2.6, 1.3], [1.05, 2.2, 2.8]].map(
  ([r, h, y]) => part(cylinder(0.02, r, h, 7), '#5f82cf', { p: [0, y, 0], ...small }),
));

export const snowman = () => bake(
  shade(1.2),
  part(ball(0.95, 18), WHITE, { p: [0, 0.8, 0] }),
  part(ball(0.68, 18), WHITE, { p: [0, 2.05, 0] }),
  part(ring(0.55, 0.15), RED, { p: [0, 1.58, 0], r: [PI / 2, 0, 0] }),
  part(cylinder(0.02, 0.13, 0.55, 10), '#ff9838', { p: [0, 2.05, 0.85], r: [PI / 2, 0, 0] }),
  [-1, 1].map((side) => [
    part(ball(0.1, 10), INK, { p: [side * 0.24, 2.25, 0.6], line: false }),
    part(ball(0.12, 8), BLUSH, { p: [side * 0.4, 1.98, 0.5], s: [1, 0.7, 0.6], line: false }),
    part(tube([[side * 0.8, 1.1, 0], [side * 1.3, 1.6, 0.1], [side * 1.5, 1.9, 0.1]], 0.07, 8), HORN),
    part(ball(0.19, 10), '#2fae66', { p: [side * 1.52, 1.95, 0.1] }),
  ]),
  [0.65, 1.05].map((y) => part(ball(0.1, 8), INK, { p: [0, y, 0.92], line: false })),
  part(cylinder(0.72, 0.72, 0.12), '#3f4a8a', { p: [0, 2.6, 0] }),
  part(cylinder(0.45, 0.5, 0.65), '#3f4a8a', { p: [0, 2.95, 0] }),
  part(cylinder(0.51, 0.52, 0.16), GOLD, { p: [0, 2.74, 0], line: false }),
);

export const candyCane = () => {
  const path = new T.CatmullRomCurve3([
    [0, 0, 0], [0, 1, 0], [0, 2.2, 0], [0.25, 2.85, 0], [0.8, 2.95, 0], [1.1, 2.4, 0],
  ].map((p) => new T.Vector3(...p)));
  return bake(
    shade(0.7),
    part(new T.TubeGeometry(path, 30, 0.22, 10), WHITE),
    part(ball(0.225, 10), WHITE, { p: [1.1, 2.4, 0] }),
    Array.from({ length: 7 }, (_, i) => {
      const t = 0.07 + i * 0.14;
      const p = path.getPointAt(t);
      const d = path.getTangentAt(t);
      return part(ring(0.19, 0.075), RED, { p: p.toArray(), r: [-PI / 2, Math.atan2(d.x, d.y) + 0.4, 0], line: false });
    }),
  );
};

export const bush = () => bake(
  shade(1.4),
  [[0, 0.55, 0, 0.8], [0.8, 0.4, 0.1, 0.55], [-0.8, 0.4, 0, 0.6]].map(([x, y, z, r]) => [
    part(ball(r, 11), '#2f9e6e', { p: [x, y, z] }),
    part(ball(r * 0.8, 10), WHITE, { p: [x, y + r * 0.42, z], s: [1, 0.75, 1], line: false }),
  ]),
  [[0.1, 0.45, 0.78], [-0.35, 0.65, 0.68], [0.45, 0.3, 0.72], [0.95, 0.4, 0.62], [-0.8, 0.35, 0.6], [-1.15, 0.5, 0.42]].map(
    (p) => part(ball(0.13, 6), RED, { p }),
  ),
);

export const cloud = () => bake(
  [[0, 0, 0, 1.2], [1.2, -0.2, 0.1, 0.85], [-1.2, -0.25, 0, 0.8], [0.5, 0.5, -0.2, 0.8]].map(
    ([x, y, z, r]) => part(ball(r, 16), WHITE, { p: [x, y, z] }),
  ),
);

export const star = () => bake(part(slab(starShape, 0.12, 0.09), GOLD, { p: [0, 0, -0.06] }));
export const heart = () => bake(part(slab(heartShape, 0.14, 0.09), '#ff4d7a', { p: [0, 0, -0.07] }));

export const moon = (color) => bake(
  part(ball(8, 32), color, { line: false }),
  [-1, 1].map((side) => [
    part(ring(0.95, 0.22, PI), INK, { p: [side * 2.6, 0.9, 7.6], r: [0, 0, PI], line: false }),
    part(ball(1.1, 12), BLUSH, { p: [side * 4.2, -1.1, 6.6], s: [1, 0.65, 0.3], line: false }),
  ]),
  part(ring(1.3, 0.24, PI), INK, { p: [0, -1, 8], r: [0, 0, PI], line: false }),
);
