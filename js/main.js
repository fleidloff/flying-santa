import * as T from '../vendor/three/three.module.js';
import { PRESENTS, SPEED, clamp, createRound, createTilt, drop, isOpen, step } from './logic.js';
import { INK, glowTexture, inkedInstances, snowToon } from './toon.js';
import { canFullscreen, isFullscreen, toggleFullscreen } from './fullscreen.js';
import * as models from './models.js';
import * as sound from './sound.js';

const $ = (id) => document.getElementById(id);
const body = document.body;

const german = navigator.language?.toLowerCase().startsWith('de');
const text = german ? {
  title: 'Santa fliegt!', start: 'Los!', space: 'Leertaste', paused: 'Pause', resume: 'Weiter',
  party: 'Hurra!', next: 'Nochmal', drop: 'Geschenk abwerfen', mute: 'Ton aus', fullscreen: 'Vollbild', pause: 'Pause',
  how: 'Kippe das Gerät oder drücke die Pfeiltasten links und rechts. Drücke die Leertaste oder den Knopf, um ein Geschenk abzuwerfen.',
  near: 'Ein Haus! Jetzt abwerfen!', delivered: (n) => `Geschenk ${n} von ${PRESENTS} ist da!`,
  progress: (n) => `${n} von ${PRESENTS} Geschenken`, done: 'Hurra! Alle Geschenke sind da!',
  fail: 'Santa kann auf diesem Gerät nicht fliegen. Bitte probiere einen anderen Browser.',
} : {
  title: 'Flying Santa', start: 'Go!', space: 'Space', paused: 'Pause', resume: 'Go on',
  party: 'Hooray!', next: 'Again', drop: 'Drop a present', mute: 'Mute', fullscreen: 'Full screen', pause: 'Pause',
  how: 'Tilt the device or press the left and right arrow keys. Press space or the button to drop a present.',
  near: 'A house! Drop now!', delivered: (n) => `Present ${n} of ${PRESENTS} delivered!`,
  progress: (n) => `${n} of ${PRESENTS} presents`, done: 'Hooray! All presents delivered!',
  fail: 'Santa cannot fly on this device. Please try another browser.',
};
document.documentElement.lang = german ? 'de' : 'en';
document.title = text.title;
for (const el of document.querySelectorAll('[data-t]')) el.textContent = text[el.dataset.t];
for (const id of ['drop', 'mute', 'fullscreen', 'pause']) $(id).setAttribute('aria-label', text[id]);
const say = (message) => { $('live').textContent = message; };

const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const handheld = matchMedia('(pointer: coarse)').matches;
body.dataset.steer = handheld ? 'tilt' : 'keys';

let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas: $('stage'), antialias: true, powerPreference: 'high-performance' });
} catch {
  body.dataset.state = 'fail';
  say(text.fail);
}
if (renderer) run();

function run() {
  // The runners stay above the target arrow and the smoke of a bouncing house.
  const FLY_HEIGHT = 13;
  const CHIMNEY_TOP = models.CHIMNEY_TOP * models.HOUSE_SIZE;
  // From here the chimney shows below the sleigh on the screen when a present lands, and above the drop button.
  const CAMERA_UP = 24;
  const CAMERA_BACK = 30;
  const UPRIGHT = { pitch: 0.82, fov: 60 };
  const WIDE = { pitch: 0.75, fov: 46 };
  const BEHIND = 150;
  const AHEAD = 150;
  const SIDE = 200;
  const ARROW_AHEAD = 105;
  const ARROW_SIDE = 40;
  const FLAKE_SIDE = 80;
  const THEMES = [
    { top: '#1b2f86', low: '#8fb4f5', snow: '#cfdefa', drift: '#b3c8f5', nearHill: '#95b4f0', hill: '#7295e0', tree: '#2fa878', moon: '#ffe9a8', stars: 1 },
    { top: '#6a4fc4', low: '#ffc2a6', snow: '#f7d9dc', drift: '#f5bccb', nearHill: '#fbb3b0', hill: '#f09aa8', tree: '#2fae9a', moon: '#ffd257', stars: 0.4 },
    { top: '#2f9df0', low: '#d3f5ff', snow: '#e3f0fa', drift: '#bfe2f7', nearHill: '#b9e7fa', hill: '#9bd8f5', tree: '#ff86bd', moon: '#ffdf4d', stars: 0 },
    { top: '#241a5e', low: '#5fd6bb', snow: '#c5e6e4', drift: '#9fd8d3', nearHill: '#55c2b0', hill: '#3fa8a0', tree: '#6a7cf0', moon: '#fff3cf', stars: 1 },
  ];

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(55, 1, 0.5, 320);
  scene.fog = new T.Fog(THEMES[0].low, 85, 148);
  const sunlight = new T.DirectionalLight('#fff4e0', 2.5);
  sunlight.position.set(-5, 9, 7);
  scene.add(sunlight, new T.HemisphereLight('#ffffff', '#b9c4ff', 1.3));

  const colours = {
    top: new T.Color(THEMES[0].top), low: scene.fog.color, snow: snowToon.color, hill: new T.Color(THEMES[0].hill),
    nearHill: new T.Color(THEMES[0].nearHill), drift: new T.Color(THEMES[0].drift),
  };
  colours.snow.set(THEMES[0].snow);
  const wantedColours = Object.fromEntries(Object.keys(colours).map((k) => [k, new T.Color(THEMES[0][k])]));
  let wantedStars = 1;

  const backdrop = new T.Group();
  const sky = new T.Mesh(new T.SphereGeometry(250, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: colours.top }, low: { value: colours.low } },
    vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
      void main() {
        gl_FragColor = vec4(mix(low, top, smoothstep(-0.16, 0.42, h)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3;
  const flat = (options) => Object.assign(new T.MeshBasicMaterial({ fog: false, ...options }), { defines: { NO_BEND: '' } });
  const hills = new T.InstancedMesh(new T.CircleGeometry(1, 96, 0, Math.PI), flat(), 14);
  hills.material.color = colours.hill;
  hills.frustumCulled = false;
  const dummy = new T.Object3D();
  const put = (mesh, i, x, y, z, s = 1, ry = 0, rz = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, rz);
    if (typeof s === 'number') dummy.scale.setScalar(s);
    else dummy.scale.set(...s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    put(hills, i, Math.sin(a) * 185, -60, Math.cos(a) * 185, [80, 44 + (i * 7) % 12, 1], a + Math.PI);
  }
  const nearHills = new T.InstancedMesh(hills.geometry, flat(), 14);
  nearHills.material.color = colours.nearHill;
  nearHills.frustumCulled = false;
  const villageMaterial = flat({ vertexColors: true });
  const farHouses = new T.InstancedMesh(models.farHouse(), villageMaterial, 28);
  const farPines = new T.InstancedMesh(models.farPine(), villageMaterial, 56);
  farHouses.frustumCulled = farPines.frustumCulled = false;
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * Math.PI * 2;
    const rise = 34 + (i * 5) % 7;
    put(nearHills, i, Math.sin(a) * 150, -60, Math.cos(a) * 150, [75, rise, 1], a + Math.PI);
    const onHill = (mesh, n, along, s) => {
      const height = -60.3 + rise * Math.sqrt(1 - (along / 75) ** 2);
      put(mesh, n, Math.sin(a) * 147 + Math.cos(a) * along, height, Math.cos(a) * 147 - Math.sin(a) * along, s, a);
    };
    [-4, 3].forEach((along, n) => onHill(farHouses, i * 2 + n, along + (i % 3) * 4, 1.3 + n * 0.3));
    [-15, -10, 9, 16].forEach((along, n) => onHill(farPines, i * 4 + n, along + (i % 3) * 3, 1.2 + (n % 2) * 0.5));
  }
  const moonMaterial = flat({ vertexColors: true });
  const moon = new T.Mesh(models.moon(THEMES[0].moon), moonMaterial);
  moon.scale.setScalar(1.4);
  moon.position.set(-40, 17, 196);
  moon.rotation.y = Math.atan2(40, -196);
  moon.renderOrder = -1;
  const nightStars = new T.Points(new T.BufferGeometry(), Object.assign(new T.PointsMaterial({
    map: glowTexture, size: 5, transparent: true, depthWrite: false, fog: false,
  }), { defines: { NO_BEND: '' } }));
  const starSpots = [];
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2;
    const h = 0.02 + 0.9 * Math.random();
    const r = Math.sqrt(1 - h * h);
    starSpots.push(Math.sin(a) * r * 230, h * 230, Math.cos(a) * r * 230);
  }
  nightStars.geometry.setAttribute('position', new T.Float32BufferAttribute(starSpots, 3));
  nightStars.renderOrder = -2;
  backdrop.add(sky, nightStars, hills, nearHills, farHouses, farPines, moon);
  scene.add(backdrop);

  const ground = new T.Mesh(new T.PlaneGeometry(440, 330, 60, 80).rotateX(-Math.PI / 2), snowToon.clone());
  ground.material.color = colours.snow;
  const travelled = { value: 0 };
  ground.material.onBeforeCompile = (shader) => {
    shader.uniforms.travelled = travelled;
    shader.uniforms.drift = { value: colours.drift };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float travelled; varying vec2 spot;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        spot = (modelMatrix * vec4(position, 1.0)).xz - vec2(0.0, travelled);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 drift; varying vec2 spot;')
      .replace('#include <color_fragment>', `
        float swell = sin(spot.x * 0.13 + 2.2 * sin(spot.y * 0.06)) + sin(spot.y * 0.17 + 1.4 * sin(spot.x * 0.09));
        float bands = 0.5 * smoothstep(0.1, 0.16, swell) + 0.5 * smoothstep(0.9, 0.96, swell);
        diffuseColor.rgb = mix(diffuseColor.rgb, drift, bands);`);
  };
  ground.position.z = -10;
  ground.frustumCulled = false;
  scene.add(ground);

  // Everything that stands on the ground lives in this group. It slides past the sleigh.
  const land = new T.Group();
  scene.add(land);

  let round = createRound();
  const views = new Map();
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const either = (lo, hi) => random(lo, hi) * (Math.random() < 0.5 ? -1 : 1);

  const scenery = [
    { geometry: models.pine(THEMES[0].tree, true), count: 140, y: 0, size: [0.8, 1.5] },
    { geometry: models.pine(THEMES[0].tree, false), count: 240, y: 0, size: [0.8, 1.6] },
    { geometry: models.fence(), count: 80, y: 0, size: [0.9, 1.2], turn: 0.5 },
    { geometry: models.snowman(), count: 70, y: 0, size: [0.9, 1.25], turn: 0.5 },
    { geometry: models.candyCane(), count: 80, y: 0, size: [0.9, 1.4], turn: 0.6 },
    { geometry: models.bush(), count: 200, y: 0, size: [0.8, 1.4], turn: 0.6 },
    { geometry: models.cloud(), count: 50, y: 4.5, size: [1, 1.9], turn: 0.4, radius: 2 },
    { geometry: new T.SphereGeometry(1, 20, 10), count: 220, y: -0.3, size: [2, 6], flat: 0.28, material: snowToon, radius: 1 },
    {
      geometry: models.pond(), count: 80, y: 0.1, size: [2.5, 5], radius: 1,
      material: new T.MeshBasicMaterial({ vertexColors: true }),
    },
  ].map((kind) => {
    const mesh = inkedInstances(kind.geometry, kind.count, kind.material, !kind.material);
    land.add(mesh);
    const items = Array.from({ length: kind.count }, () => {
      const item = { s: random(...kind.size), turn: either(0, kind.turn ?? Math.PI) };
      settle(kind, item, () => {
        item.d = randomD();
        item.x = randomX();
      });
      return item;
    });
    return { ...kind, mesh, items };
  });

  function randomD() {
    return round.dist + random(-BEHIND, AHEAD);
  }
  function randomX() {
    return round.x + random(-SIDE, SIDE);
  }

  function settle(kind, item, move) {
    const room = 6.5 + (kind.radius ?? 0) * item.s;
    const front = kind.material ? room : 24;
    do move();
    while (round.houses.some((h) => item.d - h.d < room && h.d - item.d < front
      && Math.abs(item.x - h.x - 1.35 * models.HOUSE_SIZE) < room));
  }

  function recycleScenery() {
    for (const kind of scenery) {
      for (const item of kind.items) {
        if (item.d - round.dist < -BEHIND) {
          item.d += BEHIND + AHEAD;
          settle(kind, item, () => { item.x = randomX(); });
        } else if (Math.abs(item.x - round.x) > SIDE) {
          item.x += item.x < round.x ? 2 * SIDE : -2 * SIDE;
          settle(kind, item, () => { item.d = randomD(); });
        }
      }
    }
  }

  const frustum = new T.Frustum();
  const viewMatrix = new T.Matrix4();
  // The radius also covers the bend of the ground, which the frustum does not know.
  const reach = new T.Sphere(new T.Vector3(), 16);
  const HOUSE_RADIUS = 8;
  // While the camera looks back, a house in full fog still shows as a silhouette in front of the hills.
  function hideFoggedHouses() {
    const behindSleigh = cameraMix > 0.99;
    for (const [h, view] of views) {
      reach.center.set(h.x + 1.35 * models.HOUSE_SIZE, 5, round.dist - h.d).applyMatrix4(camera.matrixWorldInverse);
      view.group.visible = !behindSleigh || -reach.center.z - HOUSE_RADIUS < scene.fog.far;
    }
  }

  function drawScenery() {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const kind of scenery) {
      let count = 0;
      for (const item of kind.items) {
        reach.center.set(item.x, kind.y, round.dist - item.d);
        if (!frustum.intersectsSphere(reach)) continue;
        put(kind.mesh, count++, item.x, kind.y, -item.d, [item.s, item.s * (kind.flat ?? 1), item.s], item.turn);
      }
      for (const mesh of kind.mesh.children) mesh.count = count;
      kind.mesh.matrices.needsUpdate = true;
    }
  }

  const shadowMaterial = new T.MeshBasicMaterial({ map: glowTexture, color: INK, transparent: true, opacity: 0.22, depthWrite: false });
  const shadow = new T.Mesh(new T.PlaneGeometry(6, 12).rotateX(-Math.PI / 2), shadowMaterial);
  shadow.position.set(0, 0.14, -2);
  scene.add(shadow);

  const sleigh = models.sleigh();
  sleigh.group.position.y = FLY_HEIGHT;
  sleigh.group.scale.setScalar(0.9);
  scene.add(sleigh.group, sleigh.deer.glow);

  const FLAKES = 1400;
  const flakes = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({
    map: glowTexture, size: 0.5, transparent: true, depthWrite: false, opacity: 0.95,
  }));
  flakes.frustumCulled = false;
  const flakeSpots = new Float32Array(FLAKES * 3);
  for (let i = 0; i < FLAKES; i++) flakeSpots.set([random(-FLAKE_SIDE, FLAKE_SIDE), random(0, 34), random(-65, 20)], i * 3);
  flakes.geometry.setAttribute('position', new T.BufferAttribute(flakeSpots, 3));
  scene.add(flakes);

  function createBurst(geometry, material, count, { fall, tints, outline }) {
    const mesh = inkedInstances(geometry, count, material, outline);
    mesh.visible = false;
    scene.add(mesh);
    if (tints) for (let i = 0; i < count; i++) mesh.children[0].setColorAt(i, new T.Color(tints[i % tints.length]));
    const bits = Array.from({ length: count }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, s: 1 }));
    let next = 0;
    return {
      emit(x, y, z, amount, speed, size, carried) {
        for (let n = 0; n < amount; n++) {
          const a = random(0, Math.PI * 2);
          const out = Math.sqrt(Math.random()) * speed;
          Object.assign(bits[next], {
            x, y, z, vx: Math.cos(a) * out, vz: Math.sin(a) * out + (carried ? SPEED : 0),
            vy: random(0.5, 1.4) * speed, life: random(1.1, 1.9), spin: random(-6, 6), s: random(0.7, 1.2) * size,
          });
          next = (next + 1) % count;
        }
      },
      update(dt) {
        let alive = false;
        bits.forEach((bit, i) => {
          if (bit.life > 0) {
            alive = true;
            bit.life -= dt;
            bit.vy -= fall * dt;
            bit.x += bit.vx * dt;
            bit.y += bit.vy * dt;
            bit.z += bit.vz * dt;
          }
          const s = bit.life > 0 ? bit.s * Math.min(1, bit.life * 3) : 0;
          const wobble = outline ? Math.sin(bit.life * bit.spin) * 0.4 : bit.life * bit.spin;
          put(mesh, i, bit.x, bit.y, bit.z, s, wobble, outline ? 0 : wobble);
        });
        if (alive || mesh.visible) mesh.matrices.needsUpdate = true;
        mesh.visible = alive;
      },
    };
  }
  const confetti = createBurst(
    new T.PlaneGeometry(0.4, 0.26), new T.MeshBasicMaterial({ side: T.DoubleSide }), 260,
    { fall: 9, tints: ['#ff5d6c', '#ffc53d', '#5dd36b', '#38b6ff', '#b06bff', '#ffffff'] },
  );
  const hearts = createBurst(models.heart(), undefined, 18, { fall: -1, outline: true });
  const bits = (amount) => (calmQuery.matches ? Math.ceil(amount / 5) : amount);

  let state = 'start';
  let clock = 0;
  let playTime = 0;
  let partyTime = 0;
  let roundNumber = 0;
  let cameraMix = 0;
  let deerLooksBack = 0;
  let cheer = 0;
  let refill = 0;
  let hadTarget = false;
  const flying = new Map();

  function setState(next) {
    state = next;
    body.dataset.state = next;
    releaseAll();
    const button = document.querySelector(`[data-for="${next}"] .go`);
    if (button) button.focus({ preventScroll: true });
    else document.activeElement?.blur();
    syncDropButton();
  }

  const progressIcons = Array.from({ length: PRESENTS }, () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#icon-gift');
    svg.append(use);
    $('progress').append(svg);
    return svg;
  });
  function showProgress() {
    progressIcons.forEach((icon, i) => icon.classList.toggle('on', i < round.delivered));
    $('progress').setAttribute('aria-label', text.progress(round.delivered));
  }

  function syncDropButton() {
    const visible = state === 'play' && round.target !== null;
    if (visible === hadTarget) return;
    hadTarget = visible;
    $('drop').hidden = !visible;
    if (visible) {
      sound.play.near();
      say(text.near);
    }
  }

  function newRound() {
    const theme = THEMES[roundNumber % THEMES.length];
    for (const key of Object.keys(wantedColours)) wantedColours[key].set(theme[key]);
    wantedStars = theme.stars;
    scenery[0].mesh.setGeometry(models.pine(theme.tree, true));
    scenery[1].mesh.setGeometry(models.pine(theme.tree, false));
    moon.geometry.dispose();
    moon.geometry = models.moon(theme.moon);
    round = createRound({ dist: round.dist, x: round.x, cells: round.cells });
    refill = 0;
    showProgress();
  }

  function play() {
    sound.wake();
    newRound();
    playTime = 0;
    tilt.recentre();
    setState('play');
    sound.play.start();
    keepAwake();
  }

  function pause() {
    if (state !== 'play') return;
    setState('paused');
    sound.sleep();
  }

  function resume() {
    tilt.recentre();
    sound.wake();
    setState('play');
    keepAwake();
  }

  function party() {
    partyTime = 0;
    $('next').classList.add('wait');
    setState('party');
    say(text.done);
    sound.play.party();
  }

  function keepAwake() {
    navigator.wakeLock?.request('screen').catch(() => {});
  }

  function dropPresent() {
    if (state !== 'play') return;
    const flight = drop(round);
    if (!flight) return;
    const index = PRESENTS - round.dropped;
    const mesh = models.gift(index);
    // Below the tail, so the present never falls through the sleigh.
    flight.from = new T.Vector3(round.x, FLY_HEIGHT - 0.6, 3);
    mesh.position.copy(flight.from);
    scene.add(mesh);
    flying.set(flight, mesh);
    sound.play.drop();
    syncDropButton();
  }

  const held = new Set();
  const touches = new Map();
  const tilt = createTilt();
  let tiltSteer = 0;
  let tiltWorks = false;
  let tiltDenied = false;

  function releaseAll() {
    held.clear();
    touches.clear();
    tiltSteer = 0;
    showHeld();
  }
  function showHeld() {
    const sides = [...touches.values()];
    document.querySelector('#pads .left').classList.toggle('held', sides.includes(-1));
    document.querySelector('#pads .right').classList.toggle('held', sides.includes(1));
  }

  const KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  addEventListener('keydown', (e) => {
    if (e.key === 'Meta') held.clear();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code in KEYS) {
      if (state === 'play') held.add(e.code);
      e.preventDefault();
    } else if (e.code === 'Space') {
      if (state === 'play' || e.repeat) e.preventDefault();
      if (e.repeat) return;
      if (state === 'play') dropPresent();
      else pressMainButton(e);
    } else if (e.code === 'Enter') {
      if (e.repeat) e.preventDefault();
      else pressMainButton(e);
    } else if (e.code === 'Escape' && !e.repeat && !isFullscreen()) {
      if (state === 'paused') resume();
      else pause();
    }
  });
  addEventListener('keyup', (e) => {
    held.delete(e.code);
    if (e.code === 'Space' && state === 'play') e.preventDefault();
  });
  function pressMainButton(e) {
    if (document.activeElement?.tagName === 'BUTTON') return;
    const button = document.querySelector(`[data-for="${state}"] .go:not(.wait)`);
    if (!button) return;
    e.preventDefault();
    button.click();
  }

  const stage = $('stage');
  const hold = (e) => {
    touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1);
    showHeld();
  };
  const letGo = (e) => {
    if (touches.delete(e.pointerId)) showHeld();
  };
  stage.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || e.button !== 0) return;
    hold(e);
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) hold(e);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(type, letGo);
  for (const type of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }

  function onTilt(e) {
    if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
    tiltWorks = true;
    if (state === 'play') {
      tiltSteer = tilt.read(e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0, performance.now());
    }
  }
  if (handheld) addEventListener('deviceorientation', onTilt);

  let starting = false;
  $('start').addEventListener('click', async () => {
    if (starting) return;
    starting = true;
    sound.wake();
    if (handheld) {
      try {
        const answer = await window.DeviceOrientationEvent?.requestPermission?.();
        tiltDenied = answer === 'denied';
      } catch {
        tiltDenied = true;
      }
    }
    play();
    if (document.hidden) pause();
  });
  $('next').addEventListener('click', () => {
    if (state !== 'party') return;
    roundNumber++;
    play();
  });
  $('resume').addEventListener('click', () => state === 'paused' && resume());
  $('pause').addEventListener('click', pause);
  $('drop').addEventListener('pointerdown', dropPresent);
  $('drop').addEventListener('click', (e) => {
    if (e.detail === 0) dropPresent();
  });

  function showMute() {
    $('mute').setAttribute('aria-pressed', sound.isMuted());
  }
  $('mute').addEventListener('click', () => {
    sound.setMuted(!sound.isMuted());
    if (state !== 'paused') sound.wake();
    showMute();
  });

  const showFullscreen = () => $('fullscreen').setAttribute('aria-pressed', isFullscreen());
  $('fullscreen').hidden = !canFullscreen();
  $('fullscreen').addEventListener('click', () => toggleFullscreen());
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(type, showFullscreen);

  document.querySelector('.tools').addEventListener('click', (e) => {
    if (e.detail > 0) e.target.closest('.tool')?.blur();
  });

  addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', () => {
    releaseAll();
    if (document.hidden) {
      pause();
      sound.sleep();
    } else if (state === 'party') sound.wake();
  });

  let width = 0;
  let height = 0;
  let ratio = 0;
  function fitScreen() {
    const w = innerWidth;
    const h = innerHeight;
    const r = Math.min(devicePixelRatio || 1, 2);
    if (w < 1 || h < 1) return false;
    if (w !== width || h !== height || r !== ratio) {
      [width, height, ratio] = [w, h, r];
      renderer.setPixelRatio(r);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
    }
    return true;
  }

  function moveCamera(dt) {
    const wanted = state === 'play' || state === 'paused' ? 1 : 0;
    cameraMix = calmQuery.matches ? wanted : cameraMix + (wanted - cameraMix) * (1 - Math.exp(-dt * 2.6));
    const mix = T.MathUtils.smoothstep(cameraMix, 0, 1);
    const tall = clamp((1.25 - camera.aspect) / 0.8, 0, 1);
    const orbit = calmQuery.matches || state === 'play' ? 0 : Math.sin(clock * 0.4) * 0.15;
    const view = camera.aspect < 1 ? UPRIGHT : WIDE;
    const lerp = T.MathUtils.lerp;
    const angle = lerp(2.55 + orbit + tall * 0.2, 0, mix);
    const distance = lerp(13 + tall * 6.5, CAMERA_BACK, mix);
    camera.position.set(
      round.x + Math.sin(angle) * distance,
      FLY_HEIGHT + lerp(4, CAMERA_UP, mix),
      -2 * (1 - mix) + Math.cos(angle) * distance,
    );
    camera.lookAt(
      round.x,
      FLY_HEIGHT + lerp(2.4, CAMERA_UP - 25 * Math.sin(view.pitch), mix),
      lerp(-2.2, CAMERA_BACK - 25 * Math.cos(view.pitch), mix),
    );
    camera.fov = lerp(48, view.fov, mix);
    camera.updateProjectionMatrix();
    backdrop.position.copy(camera.position);
    const { nose, glow } = sleigh.deer;
    nose.getWorldPosition(glow.position);
    glow.position.lerp(camera.position, -1.3 / glow.position.distanceTo(camera.position));
  }

  function animateSleigh(dt) {
    const calm = calmQuery.matches ? 0.3 : 1;
    const { group, rider, deer, gifts } = sleigh;
    group.position.set(round.x, FLY_HEIGHT + Math.sin(clock * 2.4) * 0.14 * calm, 0);
    group.rotation.set(Math.sin(clock * 2.4 + 1) * 0.02 * calm, -round.steer * 0.22, -round.steer * 0.3 * calm);
    shadow.position.x = round.x;

    deer.legs.forEach((leg, i) => {
      leg.rotation.x = Math.sin(clock * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.65;
    });
    deerLooksBack = Math.max(0, deerLooksBack - dt);
    const back = deerLooksBack > 0.25 ? 2.3 : 0;
    const turn = -back || -round.steer * 0.5 + Math.sin(clock * 0.9) * 0.15;
    deer.head.rotation.y += (turn - deer.head.rotation.y) * (1 - Math.exp(-dt * 9));
    deer.head.rotation.x = Math.sin(clock * 4.5) * 0.06 * calm;
    deer.glow.scale.setScalar(2.5 + Math.sin(clock * 5) * 0.4 * calm);

    cheer = state === 'party' || state === 'start' ? 1 : Math.max(0, cheer - dt);
    const wave = Math.min(1, cheer * 3);
    rider.waving.rotation.x = wave * 1.5;
    rider.waving.rotation.y = 0.45 - wave * (1.05 + Math.sin(clock * 8) * 0.3);
    rider.head.rotation.z = Math.sin(clock * 2.4) * 0.06 * calm + round.steer * 0.12;
    rider.group.position.y = 0.85 + wave * Math.abs(Math.sin(clock * 6)) * 0.12 * calm;

    refill = Math.min(1, refill + dt * 1.2);
    gifts.forEach((mesh, i) => {
      mesh.visible = i < PRESENTS - round.dropped;
      const t = clamp(refill * 2.2 - i * 0.12, 0.001, 1);
      mesh.scale.setScalar(t < 1 ? t * (1 + Math.sin(t * Math.PI) * 0.5) : 1);
    });
  }

  function animateHouses(dt) {
    land.position.z = round.dist;
    travelled.value = round.dist;
    ground.position.x = round.x;
    const marking = (state === 'play' || state === 'paused') && round.dropped < PRESENTS;
    for (const h of round.houses) {
      if (views.has(h)) continue;
      const view = models.house(Math.floor(Math.random() * 4));
      view.group.position.set(h.x, 0, -h.d);
      view.happy = 0;
      view.lit = false;
      land.add(view.group);
      views.set(h, view);
    }
    for (const [h, view] of views) {
      if (!round.houses.includes(h)) {
        land.remove(view.group);
        views.delete(h);
        continue;
      }
      const ahead = h.d - round.dist;
      const grow = clamp(Math.min((ARROW_AHEAD - ahead) / 10, (ARROW_SIDE - Math.abs(h.x - round.x)) / 5), 0, 1);
      view.arrow.visible = marking && isOpen(round, h) && grow > 0;
      const near = h === round.target;
      view.arrow.position.y = models.CHIMNEY_TOP + 0.3 + Math.abs(Math.sin(clock * (near ? 6 : 3.5))) * 0.5;
      view.arrow.scale.setScalar(near ? 1.2 : grow * Math.max(0.8, ahead / 70));
      view.arrow.rotation.y = clock * 2;
      view.asleep.visible = !view.lit;
      view.awake.visible = view.lit;
      view.happy = Math.max(0, view.happy - dt);
      // The sleigh can hide the arrow of the target, so the whole house moves too.
      const bounce = near && !calmQuery.matches ? Math.sin(clock * 12) * 0.04 : Math.sin(view.happy * 14) * view.happy * 0.16;
      view.group.scale.set(1 - bounce * 0.6, 1 + bounce, 1 - bounce * 0.6).multiplyScalar(models.HOUSE_SIZE);
    }
  }

  const chimney = new T.Vector3();
  function animateFlights() {
    for (const [flight, mesh] of flying) {
      const { t, from, house } = flight;
      mesh.position.lerpVectors(from, chimney.set(house.x, CHIMNEY_TOP, round.dist - house.d), t * t);
      mesh.rotation.set(t * 1.5, t * 3, 0);
      mesh.scale.setScalar(Math.min(1, 0.3 + t * 7) * (1.9 - 0.8 * t));
      if (t >= 1) {
        scene.remove(mesh);
        flying.delete(flight);
      }
    }
  }

  function animateWeather(dt, slid) {
    const blend = 1 - Math.exp(-dt * 2);
    for (const key of Object.keys(colours)) colours[key].lerp(wantedColours[key], blend);
    nightStars.material.opacity += (wantedStars - nightStars.material.opacity) * blend;
    const sideways = Math.sin(clock * 0.7) * 0.8 * dt - slid;
    for (let i = 0; i < FLAKES * 3; i += 3) {
      flakeSpots[i] += sideways;
      flakeSpots[i + 1] -= 2.2 * dt;
      flakeSpots[i + 2] += SPEED * 0.8 * dt;
      if (Math.abs(flakeSpots[i]) > FLAKE_SIDE) flakeSpots[i] -= Math.sign(flakeSpots[i]) * 2 * FLAKE_SIDE;
      if (flakeSpots[i + 1] < 0) flakeSpots[i + 1] += 34;
      if (flakeSpots[i + 2] > 20) flakeSpots[i + 2] -= 85;
    }
    flakes.position.x = round.x;
    flakes.geometry.attributes.position.needsUpdate = true;
  }

  function handle(event) {
    const view = views.get(event.house);
    const z = round.dist - event.house.d;
    if (view) {
      view.lit = true;
      view.happy = 1.3;
    }
    confetti.emit(event.house.x, CHIMNEY_TOP, z, bits(60), 6.5, 1.1, true);
    hearts.emit(event.house.x, CHIMNEY_TOP + 0.5, z, bits(5), 2.2, 1.1, true);
    cheer = 1.4;
    deerLooksBack = 1.3;
    sound.play.delivered();
    showProgress();
    say(text.delivered(round.delivered));
  }

  function update(dt) {
    clock += dt;
    let steer = 0;
    if (state === 'play') {
      playTime += dt;
      if (handheld) body.dataset.steer = tiltWorks && !tiltDenied ? 'tilt' : tiltDenied || playTime > 1.2 ? 'touch' : 'tilt';
      let manual = 0;
      for (const code of held) manual += KEYS[code];
      for (const side of touches.values()) manual += side;
      steer = held.size || touches.size ? clamp(manual, -1, 1) : tiltSteer;
    }
    const fromX = round.x;
    step(round, steer, dt);
    animateFlights();
    for (const event of round.events.splice(0)) if (state === 'play') handle(event);
    syncDropButton();
    if (state === 'play' && round.delivered === PRESENTS && cheer === 0) party();
    if (state === 'party') {
      const before = partyTime;
      partyTime += dt;
      if (Math.floor(before / 0.55) !== Math.floor(partyTime / 0.55) || before === 0) {
        confetti.emit(round.x + either(1, 6), FLY_HEIGHT + random(2, 6), either(1, 5) - 2, bits(34), 5, 1, false);
        hearts.emit(round.x + either(1, 4), FLY_HEIGHT + 2, -2, 1, 2, 0.9, false);
      }
      if (partyTime > 1.8 && $('next').classList.contains('wait')) {
        $('next').classList.remove('wait');
        $('next').focus({ preventScroll: true });
      }
    }
    recycleScenery();
    animateHouses(dt);
    animateSleigh(dt);
    animateWeather(dt, round.x - fromX);
    confetti.update(dt);
    hearts.update(dt);
  }

  let last = null;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last === null ? 0 : clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (!fitScreen()) return;
    if (state !== 'paused') update(dt);
    moveCamera(dt);
    drawScenery();
    hideFoggedHouses();
    renderer.render(scene, camera);
  }

  showProgress();
  showMute();
  showFullscreen();
  setState('start');
  requestAnimationFrame(frame);
}
