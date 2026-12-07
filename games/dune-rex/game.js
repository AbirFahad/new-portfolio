// Dune Rex: a 3D endless desert runner (three.js). Red & black palette from the portfolio site.
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const sstep = THREE.MathUtils.smoothstep;

const LANE = 3.4, ROAD_W = LANE * 3 + 1.8, GRAV = 58, JUMP = 17.5, SPAWN_Z = -190, CH = 100;
const SPEED0 = 30, SPEED_MAX = 75, ROAR_TIME = 6;
const RED = '#ee3f2c', ORANGE = '#ff6b35', AMBER = '#ffb340';

// Box overlap: x/z centred, y from the base up
function overlap(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 && a.y < b.y + b.h && b.y < a.y + a.h;
}
console.assert(overlap({ x: 0, y: 0, z: 0, w: .9, h: 1.8, d: 1.3 }, { x: 0, y: 0, z: .5, w: 1, h: 1.75, d: .8 }), 'same lane hits');
console.assert(!overlap({ x: 0, y: 0, z: 0, w: .9, h: 1.8, d: 1.3 }, { x: LANE, y: 0, z: 0, w: 2, h: 1.6, d: .8 }), 'next lane misses');
console.assert(!overlap({ x: 0, y: 0, z: 0, w: .9, h: 1, d: 1.3 }, { x: 0, y: 1.25, z: 0, w: 2, h: .95, d: 1 }), 'ducking passes under a flyer');

/* ---------- renderer, camera, sky ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true });
// phone or computer? Starts with a guess, then follows whatever the player really uses
let touchMode = false;
function setTouch(on) { touchMode = on; document.documentElement.classList.toggle('touch', on); }
setTouch(matchMedia('(pointer:coarse)').matches);
const buzz = (ms) => { if (touchMode) navigator.vibrate?.(ms); };
let pxRatio = Math.min(devicePixelRatio, touchMode ? 1.75 : 2);
renderer.setPixelRatio(pxRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
$('#stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x000000, 35, 220);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 900);

const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying float h; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-.02, .42, h)), 1.); \n#include <colorspace_fragment>\n }',
})));

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glow = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,210,150,1)'); r.addColorStop(.22, 'rgba(255,140,60,.55)'); r.addColorStop(1, 'rgba(238,63,44,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
function skyBody(color, size, glowSize) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CircleGeometry(size, 40), new THREE.MeshBasicMaterial({ color, fog: false })));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  s.scale.setScalar(glowSize); g.add(s);
  scene.add(g); return g;
}
const sun = skyBody(AMBER, 16, 150); sun.position.set(-50, 30, -370);
const moon = skyBody('#ffe6cc', 9, 70); moon.position.set(70, -60, -370);

const starPos = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) {
  const th = rand(0, Math.PI * 2), el = rand(.06, 1.4), r = 380;
  starPos.set([r * Math.cos(el) * Math.cos(th), r * Math.sin(el), r * Math.cos(el) * Math.sin(th)], i * 3);
}
const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffe8d0, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
scene.add(stars);

const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
const sunL = new THREE.DirectionalLight(0xffffff, 2);
sunL.castShadow = true;
sunL.shadow.mapSize.setScalar(touchMode ? 1024 : 2048);
Object.assign(sunL.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
sunL.shadow.bias = -0.0005;
// warm lantern glow ahead of the dino: switches on at night and in caves so obstacles stay readable
const lantern = new THREE.PointLight('#ffd2a8', 0, 60, 0);
scene.add(hemi, sunL, sunL.target, lantern);

/* ---------- materials & merged props ---------- */
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .9, ...o });
const vc = M('#ffffff', { vertexColors: true });
function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
// a coloured, already-placed piece; many pieces merge into one mesh = one draw call per prop
function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x, y, z); geo.userData.color = color; return geo;
}
const PB = (w, h, d, color, x, y, z, rx, ry, rz) => part(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
function merge(parts, mat = vc) {
  const geos = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  let o = 0;
  geos.forEach((g, i) => {
    const cnt = g.attributes.position.count; c.set(parts[i].userData.color);
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let k = 0; k < cnt; k++) { col[(o + k) * 3] = c.r; col[(o + k) * 3 + 1] = c.g; col[(o + k) * 3 + 2] = c.b; }
    o += cnt;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  return m;
}
const COL = { cactus: '#56703a', cactusDk: '#43592c', rock: '#9a3a22', rockDk: '#7a2c19', rockLt: '#b5502b', bone: '#efe6da', trunk: '#6b5040', leaf: '#5f7a3c', dry: '#8a6a3a', flower: RED };

/* ---------- day cycle: golden dusk -> night -> dusk, driven by score ---------- */
const DUSK = { top: '#3a1208', bot: '#ff7a3d', fog: '#e0652f', hs: '#ffd2a8', hg: '#6b2a14', sl: '#ffb36b', hi: 1.1, si: 2.6, cloud: '#ffb08a' };
const NIGHT = { top: '#07070c', bot: '#4a1a10', fog: '#3a1a12', hs: '#b08a96', hg: '#3a1c12', sl: '#ffe2c4', hi: 1, si: 1.5, cloud: '#4a2d32' }; // bright enough to read obstacles
const cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .92 });
const tc = new THREE.Color();
const mix = (out, a, b, k) => out.set(a).lerp(tc.set(b), k);
let night = 0;
function setCycle(k) {
  night = k;
  mix(skyU.top.value, DUSK.top, NIGHT.top, k); mix(skyU.bot.value, DUSK.bot, NIGHT.bot, k);
  mix(scene.fog.color, DUSK.fog, NIGHT.fog, k);
  mix(hemi.color, DUSK.hs, NIGHT.hs, k); mix(hemi.groundColor, DUSK.hg, NIGHT.hg, k); mix(sunL.color, DUSK.sl, NIGHT.sl, k);
  mix(cloudMat.color, DUSK.cloud, NIGHT.cloud, k);
  hemi.intensity = lerp(DUSK.hi, NIGHT.hi, k); sunL.intensity = lerp(DUSK.si, NIGHT.si, k);
  stars.material.opacity = sstep(k, .35, .9);
  sun.position.y = lerp(30, -70, k); moon.position.y = lerp(-60, 60, k);
}

/* ---------- ground: three chunks that loop ---------- */
const TW = 512, px = (x) => ((x + ROAD_W / 2) / ROAD_W) * TW;
function drawRoad(g, glowOnly) {
  g.fillStyle = glowOnly ? '#000' : '#7a3f1f'; g.fillRect(0, 0, TW, 256);
  if (!glowOnly) {
    g.fillStyle = '#5c2c15'; g.fillRect(0, 0, px(-1.5 * LANE), 256); g.fillRect(px(1.5 * LANE), 0, TW, 256);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,200,150'},${Math.random() * .1})`; g.fillRect(Math.random() * TW, Math.random() * 256, 2, 2); }
  }
  g.fillStyle = AMBER; for (const x of [-1.5 * LANE, 1.5 * LANE]) g.fillRect(px(x) - 3, 0, 6, 256);
  g.fillStyle = RED; for (const x of [-LANE / 2, LANE / 2]) g.fillRect(px(x) - 4, 50, 8, 156);
}
const trackMap = canvasTex(TW, 256, (g) => drawRoad(g, false));
const trackGlow = canvasTex(TW, 256, (g) => drawRoad(g, true));
for (const t of [trackMap, trackGlow]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, CH / 9); t.anisotropy = 8; }
const trackMat = new THREE.MeshStandardMaterial({ map: trackMap, emissive: '#ffffff', emissiveMap: trackGlow, emissiveIntensity: .7, roughness: 1 });
const reflectMat = M(RED, { emissive: RED, emissiveIntensity: 1.4 });

function sandHeight(x, z) {
  const w = (2 * Math.PI) / CH, ax = Math.abs(x), edge = ROAD_W / 2; // z terms use whole multiples of w so chunks tile seamlessly
  const ripple = .12 * Math.sin(z * w * 9 + x * .9) * sstep(ax, edge, edge + 1.5);
  const dune = sstep(ax, edge + 1.5, edge + 12) * (1.4 + Math.sin(x * .21 + Math.sin(z * w) * 2) * 1.5 + Math.sin(z * w * 4 + x * .33) * .9 + (ax - edge) * .04);
  return ripple + Math.max(0, dune);
}
const chunks = [];
for (let i = 0; i < 3; i++) {
  const geo = new THREE.PlaneGeometry(320, CH, 110, 50); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let v = 0; v < p.count; v++) p.setY(v, sandHeight(p.getX(v), p.getZ(v)));
  geo.computeVertexNormals();
  const c = new THREE.Group();
  const sand = new THREE.Mesh(geo, M('#c8743c')); sand.receiveShadow = true;
  const track = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, CH).rotateX(-Math.PI / 2), trackMat);
  track.position.y = .02; track.receiveShadow = true;
  // roadside posts with glowing reflectors, plus pebbles
  const posts = [], lights = [];
  for (let z = -CH / 2 + 6; z < CH / 2; z += 12.5) for (const s of [-1, 1]) {
    const x = s * (ROAD_W / 2 + .7);
    posts.push(PB(.2, 1.1, .2, '#2a2422', x, .55, z)); lights.push(PB(.24, .2, .24, RED, x, .95, z));
  }
  for (let k = 0; k < 40; k++) {
    const s = Math.random() < .5 ? -1 : 1, x = s * rand(ROAD_W / 2 + 1, ROAD_W / 2 + 6), z = rand(-CH / 2, CH / 2), r = rand(.15, .45);
    posts.push(part(new THREE.DodecahedronGeometry(r, 0), pick([COL.rock, COL.rockDk, '#a86a3c']), x, sandHeight(x, z) + r * .3, z));
  }
  c.add(sand, track, merge(posts), merge(lights, reflectMat));
  c.position.z = -i * CH; scene.add(c); chunks.push(c);
}
const groundY = (x, z) => sandHeight(x, z - chunks[0].position.z);

/* ---------- scenery ---------- */
const SCN = {
  saguaro() {
    const p = [PB(.55, 3.2, .55, COL.cactus, 0, 1.6, 0), PB(.22, .22, .22, COL.flower, 0, 3.3, 0)];
    for (const s of [-1, 1]) if (Math.random() < .8) {
      const y = rand(1.1, 2.1), h = rand(.7, 1.3);
      p.push(PB(.6, .3, .3, COL.cactus, s * .45, y, 0), PB(.3, h, .3, COL.cactusDk, s * .7, y + h / 2, 0));
      if (Math.random() < .6) p.push(PB(.16, .16, .16, COL.flower, s * .7, y + h + .1, 0));
    }
    return merge(p);
  },
  joshua() {
    const p = [PB(.4, 2.4, .4, COL.trunk, 0, 1.2, 0, 0, 0, rand(-.15, .15))];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.6 + rand(0, .6), x = Math.cos(a) * .7, z = Math.sin(a) * .7, y = rand(2.2, 3);
      p.push(PB(.25, 1.3, .25, COL.trunk, x * .6, y - .3, z * .6, z * .7, 0, -x * .7));
      p.push(part(new THREE.OctahedronGeometry(.45, 0), COL.leaf, x, y + .5, z, 0, a, 0));
    }
    return merge(p);
  },
  barrel() {
    const p = [];
    for (let i = 0; i < 3; i++) {
      const x = rand(-.7, .7), z = rand(-.7, .7), h = rand(.5, .9), r = rand(.3, .45);
      p.push(part(new THREE.CylinderGeometry(r * .8, r, h, 7), COL.cactus, x, h / 2, z), PB(.18, .12, .18, COL.flower, x, h + .05, z));
    }
    return merge(p);
  },
  ocotillo() {
    const p = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, tilt = rand(.15, .35), h = rand(2.2, 3.4);
      p.push(PB(.08, h, .08, '#3b2a20', Math.cos(a) * tilt * h / 2, h / 2, Math.sin(a) * tilt * h / 2, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt));
      p.push(PB(.12, .3, .12, COL.flower, Math.cos(a) * tilt * h, h, Math.sin(a) * tilt * h));
    }
    return merge(p);
  },
  bush() {
    const p = [];
    for (let i = 0; i < 4; i++) p.push(part(new THREE.DodecahedronGeometry(rand(.35, .6), 0), pick([COL.leaf, '#4d6634', COL.dry]), rand(-.6, .6), .3, rand(-.6, .6)));
    for (let i = 0; i < 3; i++) p.push(PB(.1, .1, .1, pick([COL.flower, AMBER]), rand(-.6, .6), .75, rand(-.6, .6)));
    return merge(p);
  },
  skull() {
    const b = COL.bone;
    const p = [PB(.7, .5, .7, b, 0, .3, 0), PB(.45, .35, .5, b, 0, .2, -.5), PB(.14, .14, .05, '#1a1a1a', .18, .38, -.36), PB(.14, .14, .05, '#1a1a1a', -.18, .38, -.36),
      PB(.6, .14, .14, b, .55, .5, 0, 0, 0, .4), PB(.14, .4, .14, b, .85, .75, 0, 0, 0, -.3), PB(.6, .14, .14, b, -.55, .5, 0, 0, 0, -.4), PB(.14, .4, .14, b, -.85, .75, 0, 0, 0, .3)];
    for (let i = 0; i < 4; i++) p.push(PB(.12, .12, rand(.6, 1.1), b, rand(-1.4, 1.4), .06, rand(-1, 1.2), 0, rand(0, 3), 0));
    return merge(p);
  },
  rock() {
    const p = [part(new THREE.DodecahedronGeometry(1, 0).scale(rand(.9, 2.2), rand(.6, 1.5), rand(.9, 2)), COL.rock, 0, .3, 0, 0, rand(0, 6), 0)];
    if (Math.random() < .5) p.push(part(new THREE.DodecahedronGeometry(rand(.4, .8), 0), COL.rockDk, rand(1, 2), .2, rand(-1, 1)));
    return merge(p);
  },
  hoodoo() { // balanced rock spire
    const p = [], h = rand(6, 14);
    let y = 0, r = rand(1.6, 2.6);
    while (y < h) { const s = rand(1.2, 2.4); p.push(part(new THREE.CylinderGeometry(r * .85, r, s, 6), pick([COL.rock, COL.rockLt, COL.rockDk]), 0, y + s / 2, 0, 0, rand(0, 1), 0)); y += s; r *= rand(.78, .95); }
    p.push(part(new THREE.DodecahedronGeometry(r * 2.1, 0).scale(1.2, .7, 1.1), COL.rockLt, 0, y + r * .9, 0));
    return merge(p);
  },
  mesa() {
    const h = rand(14, 40), r = rand(8, 18);
    return merge([part(new THREE.CylinderGeometry(r * .8, r, h, 6), COL.rockDk, 0, h / 2 - 3, 0, 0, rand(0, 6), 0), part(new THREE.CylinderGeometry(r * .84, r * .8, 2, 6), COL.rockLt, 0, h - 2, 0)]);
  },
};
const props = [];
const RING = { near: [ROAD_W / 2 + 2, 34], mid: [36, 70], far: [75, 150] };
function placeProp(p, z) {
  const [a, b] = RING[p.userData.ring], x = (Math.random() < .5 ? -1 : 1) * rand(a, b);
  p.position.set(x, groundY(x, z) - (p.userData.ring === 'near' ? .1 : 1.5), z);
  p.rotation.y = rand(0, Math.PI * 2);
}
const nearTypes = ['saguaro', 'saguaro', 'joshua', 'barrel', 'ocotillo', 'bush', 'bush', 'rock', 'skull'];
for (let i = 0; i < 130; i++) {
  const ring = i < 22 ? 'far' : i < 42 ? 'mid' : 'near';
  const p = ring === 'far' ? SCN.mesa() : ring === 'mid' ? (Math.random() < .7 ? SCN.hoodoo() : SCN.rock()) : SCN[nearTypes[i % nearTypes.length]]();
  p.userData.ring = ring;
  if (ring === 'near') p.scale.setScalar(rand(.75, 1.35)); else if (ring === 'mid' && p.geometry.boundingSphere.radius < 4) p.scale.setScalar(rand(2, 4));
  placeProp(p, rand(-300, 25)); scene.add(p); props.push(p);
}

// a rock arch over the road now and then (decoration only)
const arch = merge([
  part(new THREE.TorusGeometry(ROAD_W / 2 + 3, 1.7, 6, 16, Math.PI), COL.rock),
  part(new THREE.TorusGeometry(ROAD_W / 2 + 3, 1.75, 6, 16, Math.PI).scale(1, 1, .4), COL.rockLt, 0, .3, 0),
  part(new THREE.DodecahedronGeometry(2.2, 0), COL.rockDk, ROAD_W / 2 + 3, 0, 0), part(new THREE.DodecahedronGeometry(2.4, 0), COL.rockDk, -ROAD_W / 2 - 3, 0, 0),
]);
arch.position.z = -260; scene.add(arch);

// tumbleweeds roll across the road
const weedMat = new THREE.MeshStandardMaterial({ color: COL.dry, wireframe: true });
const weeds = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 1), weedMat); m.userData.vx = 0; scene.add(m); return m; });
function resetWeed(w) { const s = Math.random() < .5 ? -1 : 1; w.position.set(-s * rand(20, 30), .6, rand(-140, -40)); w.userData.vx = s * rand(3, 7); }
weeds.forEach(resetWeed);

// clouds and a bird flock far away
const clouds = Array.from({ length: 16 }, () => {
  const p = [];
  for (let i = 0; i < 6; i++) p.push(part(new THREE.DodecahedronGeometry(rand(4, 8), 0).scale(1.6, .55, 1), '#ffffff', rand(-12, 12), rand(-1.5, 1.5), rand(-5, 5)));
  const m = merge(p, cloudMat); m.castShadow = m.receiveShadow = false;
  m.position.set(rand(-260, 260), rand(50, 95), rand(-340, -110)); m.scale.setScalar(rand(.8, 1.6)); scene.add(m); return m;
});
const birdMat = new THREE.MeshBasicMaterial({ color: '#1a0d0a', fog: false });
const flock = new THREE.Group(); flock.position.set(-160, 55, -260); scene.add(flock);
const birds = Array.from({ length: 7 }, (_, i) => {
  const b = new THREE.Group(); b.position.set(-Math.abs(i - 3) * 4, rand(-1, 1), (i - 3) * 4);
  const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.BoxGeometry(2.2, .15, .7), birdMat); w.position.x = s * 1.1; const pv = new THREE.Group(); pv.add(w); b.add(pv); return pv; });
  b.userData.wings = wings; b.userData.ph = rand(0, 6); flock.add(b); return b;
});

// drifting sand motes give a sense of speed
const DUST_N = 320, dustPos = new Float32Array(DUST_N * 3);
for (let i = 0; i < DUST_N; i++) dustPos.set([rand(-28, 28), rand(.2, 7), rand(-90, 12)], i * 3);
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffd2a8', size: .09, transparent: true, opacity: .55, depthWrite: false }));
scene.add(dust);

/* ---------- the dino ---------- */
function makeDino() {
  const g = new THREE.Group();
  const bone = M('#f1e9df', { emissive: RED, emissiveIntensity: 0 }), belly = M('#e3cdb6'), red = M(RED, { emissive: RED, emissiveIntensity: .45 });
  const dark = M('#1c1c1c'), white = M('#ffffff'), scarfM = M('#d6301d', { emissive: RED, emissiveIntensity: .25 });
  const body = new THREE.Group(); body.position.y = 1.15; g.add(body);
  box(.92, .92, 1.0, bone, 0, 0, 0, body);
  box(.82, .84, .5, bone, 0, .02, -.6, body);
  box(.86, .8, .5, bone, 0, .04, .62, body);
  box(.7, .24, 1.3, belly, 0, -.4, -.15, body);
  box(.62, .72, .56, bone, 0, .55, -.72, body);
  box(.72, .2, .66, scarfM, 0, .32, -.72, body);
  for (const [y, z, s] of [[.52, -.62, .2], [.55, -.2, .26], [.55, .22, .24], [.5, .62, .2]]) box(s, s, s, red, 0, y, z, body);

  // scarf tail flutters behind the neck
  const scarf = []; let sp = body;
  for (const [w, l, off] of [[.44, .5, [0, .5, -.42]], [.38, .46, [0, 0, .5]], [.3, .42, [0, 0, .46]]]) {
    const s = new THREE.Group(); s.position.set(...off); sp.add(s); box(w, .07, l, scarfM, 0, 0, l / 2, s); scarf.push(s); sp = s;
  }

  // chibi head: big, round-ish, short snout, huge sparkly eyes, blush
  const head = new THREE.Group(); head.position.set(0, 1.08, -.95); head.scale.setScalar(1.3); body.add(head);
  const blush = M('#ff8f86', { emissive: '#ff6b6b', emissiveIntensity: .25 });
  box(.84, .7, .76, bone, 0, .02, 0, head);
  box(.62, .14, .6, bone, 0, .42, 0, head);
  box(.7, .34, .48, bone, 0, -.12, -.56, head);
  for (const [y, z, s, r] of [[.56, -.12, .16, .3], [.6, .06, .2, 0], [.54, .24, .14, -.3]]) box(s, s * 1.3, s, red, 0, y, z, head).rotation.x = r;
  const eyes = [], xEyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * .43, .1, -.18); head.add(e);
    box(.06, .32, .3, white, 0, 0, 0, e); box(.05, .24, .2, dark, s * .02, -.02, -.03, e); box(.04, .08, .08, white, s * .05, .05, -.08, e);
    eyes.push(e);
    const x = new THREE.Group(); x.position.copy(e.position); x.visible = false; head.add(x);
    box(.06, .32, .06, dark, 0, 0, 0, x).rotation.x = .8; box(.06, .32, .06, dark, 0, 0, 0, x).rotation.x = -.8;
    xEyes.push(x);
    box(.04, .1, .18, blush, s * .43, -.17, -.2, head);
    box(.06, .05, .05, dark, s * .14, .0, -.81, head);
    box(.06, .08, .05, white, s * .16, -.33, -.74, head);
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -.28, .1); head.add(jaw);
  box(.62, .14, .78, bone, 0, -.06, -.42, jaw);
  box(.36, .04, .5, red, 0, .03, -.38, jaw);
  // dizzy stars, shown after a crash
  const dizzy = new THREE.Group(); dizzy.position.y = .75; dizzy.visible = false; head.add(dizzy);
  const starM = M(AMBER, { emissive: AMBER, emissiveIntensity: 1.2 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, st = new THREE.Mesh(new THREE.OctahedronGeometry(.11, 0), starM); st.position.set(Math.cos(a) * .5, 0, Math.sin(a) * .5); dizzy.add(st); }

  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * .46, -.05, -.62); body.add(a);
    box(.15, .32, .17, bone, 0, -.12, 0, a); box(.13, .13, .3, bone, 0, -.26, -.12, a); box(.06, .07, .09, dark, 0, -.27, -.3, a);
    return a;
  });
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * .34, -.15, .4); body.add(hip);
    box(.42, .66, .62, bone, 0, -.22, 0, hip);
    const knee = new THREE.Group(); knee.position.set(0, -.5, .12); hip.add(knee);
    box(.26, .42, .3, bone, 0, -.18, 0, knee); box(.42, .14, .62, bone, 0, -.42, -.12, knee);
    for (const dx of [-.13, 0, .13]) box(.07, .07, .1, dark, dx, -.44, -.47, knee);
    return { hip, knee };
  });
  const tail = []; let tp = body;
  [[.66, .6, .6], [.5, .46, .55], [.36, .34, .55], [.22, .22, .5]].forEach(([w, h, l], i) => {
    const s = new THREE.Group(); s.position.set(0, i ? .05 : .05, i ? tail[i - 1].userData.l : .85); tp.add(s);
    box(w, h, l, bone, 0, 0, l / 2, s); box(.14, .14, .14, red, 0, h / 2 + .04, l / 2, s);
    s.userData.l = l; tail.push(s); tp = s;
  });
  const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshBasicMaterial({ color: AMBER, wireframe: true, transparent: true, opacity: .45 }));
  shield.position.y = 1.25; shield.visible = false; g.add(shield);
  g.userData = { body, head, jaw, tail, legs, arms, shield, eyes, xEyes, dizzy, scarf, bone };
  return g;
}
const dino = makeDino(); scene.add(dino);
const D = dino.userData;

/* ---------- obstacles, embers, gems, power-ups ---------- */
const char = M('#5a3530', { emissive: '#3a140c', emissiveIntensity: .8 }), flowerM = M(RED, { emissive: RED, emissiveIntensity: 1.3 });
const OB = {
  cactus() {
    return { mesh: merge([PB(.7, 1.8, .7, COL.cactus, 0, .9, 0), PB(.55, .3, .3, COL.cactus, -.5, .85, 0), PB(.3, .7, .3, COL.cactusDk, -.75, 1.2, 0),
      PB(.5, .3, .3, COL.cactus, .45, 1.1, 0), PB(.28, .5, .28, COL.cactusDk, .68, 1.35, 0), PB(.26, .26, .26, COL.flower, 0, 1.9, 0)]), hit: { w: 1, h: 1.75, d: .8, y: 0 } };
  },
  twin() {
    return { mesh: merge([PB(.6, 1.4, .6, COL.cactus, -.6, .7, 0), PB(.65, 1.6, .65, COL.cactusDk, .55, .8, .1), PB(.5, .6, .5, COL.cactus, 0, .3, -.2),
      PB(.2, .2, .2, COL.flower, -.6, 1.5, 0), PB(.2, .2, .2, COL.flower, .55, 1.7, .1)]), hit: { w: 2, h: 1.6, d: .9, y: 0 } };
  },
  boulder() {
    const g = new THREE.Group(), r = merge([part(new THREE.DodecahedronGeometry(.85, 0), COL.rock), PB(.3, .3, .3, COL.rockDk, .6, .3, .3)]);
    r.position.y = .82; g.add(r);
    return { mesh: g, hit: { w: 1.5, h: 1.5, d: 1.3, y: 0 }, spin: r };
  },
  flyer() {
    const g = new THREE.Group();
    box(.5, .35, 1.2, char, 0, 0, 0, g); box(.32, .28, .55, char, 0, .06, -.78, g); box(.14, .32, .5, flowerM, 0, .28, -.6, g);
    box(.08, .08, .08, M(AMBER, { emissive: AMBER, emissiveIntensity: 2 }), .17, .1, -.95, g); box(.08, .08, .08, M(AMBER, { emissive: AMBER, emissiveIntensity: 2 }), -.17, .1, -.95, g);
    const wings = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.x = s * .22; box(1.5, .06, .7, char, s * .75, 0, 0, p); box(.6, .06, .4, flowerM, s * 1.3, .01, .2, p); g.add(p); return p; });
    // high flyers: duck under; low flyers: jump over
    const fy = Math.random() < .55 ? 1.8 : .75;
    g.position.y = fy;
    return { mesh: g, hit: { w: 2, h: .95, d: 1, y: fy - .55 }, wings, fy };
  },
  stalactite() { // hangs from a cave roof: only a ducking dino fits under
    const p = [PB(ROAD_W + 2, .8, 1.4, COL.rockDk, 0, 5.2, 0)];
    for (let x = -ROAD_W / 2; x <= ROAD_W / 2; x += .9) {
      const h = Math.abs(x) < 1.6 ? 3.7 - Math.abs(x) * .3 : rand(1.2, 3);
      p.push(part(new THREE.ConeGeometry(rand(.3, .45), h, 5), pick([COL.rock, COL.rockDk]), x + rand(-.15, .15), 5 - h / 2, rand(-.3, .3), Math.PI));
    }
    return { mesh: merge(p), hit: { w: ROAD_W, h: 5, d: .9, y: 1.25 } };
  },
  totem() { // too tall to jump: switch lanes
    const p = []; let y = 0;
    for (let i = 0; i < 4; i++) { const h = rand(1, 1.4); p.push(PB(1.5 - i * .1, h, 1.3, i % 2 ? COL.rockLt : COL.rock, 0, y + h / 2, 0, 0, rand(-.2, .2), 0)); p.push(PB(.3, .2, .05, RED, 0, y + h * .6, -.66)); y += h; }
    p.push(part(new THREE.OctahedronGeometry(.4, 0), AMBER, 0, y + .4, 0));
    return { mesh: merge(p), hit: { w: 1.6, h: 6, d: 1.3, y: 0 } };
  },
};

// a rock tunnel over the track, lit by glowing crystals; built once, cloned per cave
const CAVE_L = 46;
const caveTpl = (() => {
  const rock = [], crys = [], wx = ROAD_W / 2 + 1.6;
  for (let z = 0; z >= -CAVE_L; z -= 3.2) {
    for (const s of [-1, 1]) {
      rock.push(part(new THREE.DodecahedronGeometry(rand(2.2, 2.8), 0), pick([COL.rock, COL.rockDk]), s * wx, rand(1, 2.5), z));
      if (Math.random() < .6) crys.push(part(new THREE.OctahedronGeometry(rand(.25, .45), 0).scale(.6, 1.6, .6), pick([RED, AMBER, ORANGE]), s * (wx - 2.3), rand(.4, 3), z + rand(-1, 1), 0, 0, s * rand(.2, .6)));
      const h = rand(.5, 1.2);
      rock.push(part(new THREE.ConeGeometry(rand(.2, .35), h, 5), COL.rockDk, s * rand(2.6, 5), 5.2 - h / 2, z + rand(-1, 1), Math.PI));
    }
    rock.push(PB(ROAD_W + 5, 1.2, 3.4, COL.rockDk, 0, 5.8, z));
    rock.push(part(new THREE.DodecahedronGeometry(rand(2.6, 3.4), 0).scale(1.6, .8, 1), pick([COL.rock, COL.rockLt, COL.rockDk]), rand(-4, 4), 7, z));
  }
  for (const z of [0, -CAVE_L]) for (let x = -wx; x <= wx; x += 2.2) rock.push(part(new THREE.DodecahedronGeometry(rand(1.6, 2.2), 0), pick([COL.rockLt, COL.rock]), x, rand(5.6, 6.6), z)); // the mouths
  const g = new THREE.Group();
  g.add(merge(rock), merge(crys, new THREE.MeshStandardMaterial({ vertexColors: true, emissive: ORANGE, emissiveIntensity: .9, flatShading: true })));
  return g;
})();
const emberGeo = new THREE.OctahedronGeometry(.3);
const emberMat = new THREE.MeshStandardMaterial({ color: AMBER, emissive: ORANGE, emissiveIntensity: 1.6, flatShading: true });
const gemMat = new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: 1.3, flatShading: true, metalness: .3, roughness: .2 });
const beamMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const POW = {
  shield: () => new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 0), new THREE.MeshStandardMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: .9, wireframe: true })),
  magnet: () => new THREE.Mesh(new THREE.TorusGeometry(.4, .13, 8, 16, Math.PI * 1.4), new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: .9 })),
  x2: () => new THREE.Mesh(new THREE.TetrahedronGeometry(.55), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffd9b0', emissiveIntensity: .7, flatShading: true })),
  roar: () => new THREE.Mesh(new THREE.TorusKnotGeometry(.3, .1, 48, 6), new THREE.MeshStandardMaterial({ color: RED, emissive: ORANGE, emissiveIntensity: 1.2, flatShading: true })),
};
const POW_TIME = { shield: 15, magnet: 10, x2: 10, roar: ROAR_TIME };
const POW_LABEL = { shield: 'Shield', magnet: 'Magnet', x2: '×2 Score', roar: 'Roar mode' };

let things = [];
function addThing(kind, lane, z, extra = {}) {
  const t = { kind, lane, ...extra };
  t.mesh.position.x = lane * LANE; t.mesh.position.z = z;
  scene.add(t.mesh); things.push(t); return t;
}
function addObstacle(lane, z, type) {
  if (!type) {
    const types = ['cactus', 'cactus', 'twin', 'boulder'];
    if (score > 250) types.push('flyer', 'flyer');
    if (score > 500) types.push('totem');
    type = pick(types);
  }
  return addThing('ob', lane, z, { type, ...OB[type]() });
}
function addEmber(lane, z, y) { const mesh = new THREE.Mesh(emberGeo, emberMat); mesh.position.y = y; addThing('ember', lane, z, { mesh }); }
function addGem(lane, z, y = 1.3) {
  const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(.5, 0).scale(.8, 1.3, .8), gemMat); mesh.position.y = y;
  addThing('gem', lane, z, { mesh });
}
function addPower(lane, z) {
  const type = pick(['shield', 'magnet', 'x2', 'roar', 'shield', 'magnet']), mesh = POW[type]();
  mesh.position.y = 1.3;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 8, 12, 1, true), beamMat); beam.position.y = 2.7; mesh.add(beam);
  addThing('pow', lane, z, { type, mesh });
}
// a cave covers all three lanes; its stalactites span the road, so every lane has to duck
function addCave(z) {
  addThing('cave', 0, z, { mesh: caveTpl.clone(), len: CAVE_L });
  const n = score > 1000 ? 3 : 2;
  for (let i = 0; i < n; i++) addObstacle(0, z - 10 - i * (CAVE_L - 20) / (n - 1), 'stalactite');
  const lane = pick([-1, 0, 1]);
  for (let j = 0; j < 12; j++) addEmber(lane, z - 4 - j * 3.4, .55);
  return CAVE_L;
}
// returns extra distance the pattern uses so the next row waits
function spawnRow(z) {
  if (score > 300 && Math.random() < .1) return addCave(z);
  const lanes = [-1, 0, 1].sort(() => Math.random() - .5);
  if (score > 700 && Math.random() < .15) { // slalom: weave through three staggered obstacles
    const s = pick([-1, 1]);
    [s, 0, -s].forEach((l, i) => { addObstacle(l, z - i * 18, pick(['cactus', 'twin', 'boulder'])); addEmber(-l || s, z - i * 18 - 6, 1); });
    return 36;
  }
  const blocked = Math.random() < Math.min(.15 + score / 4000, .55) ? 2 : 1;
  const obs = lanes.slice(0, blocked).map((l) => addObstacle(l, z, blocked === 2 && Math.random() < .5 ? pick(['cactus', 'boulder', 'flyer']) : null));
  const free = lanes[blocked], r = Math.random();
  if (r < .08 && score > 120) addPower(free, z);
  else if (r < .14) addGem(free, z);
  else if (r < .65) for (let j = 0; j < 6; j++) addEmber(free, z - j * 2.8, 1);
  const o = obs[0];
  if (o.hit.y > 1) for (let j = -1; j <= 1; j++) addEmber(lanes[0], z + j * 2, .55); // under a high flyer: duck to grab them
  else if (o.type !== 'totem' && Math.random() < .35) // ember arc over a jumpable obstacle, gem at the top sometimes
    for (let j = -2; j <= 2; j++) j === 0 && Math.random() < .3 ? addGem(lanes[0], z, 2.9) : addEmber(lanes[0], z + j * 2, 1.1 + 1.8 * (1 - (j / 2.6) ** 2));
  return 0;
}

/* ---------- particles ---------- */
const partGeo = new THREE.BoxGeometry(.18, .18, .18);
const dustMat = M('#e9a46a'), burstMat = M(RED, { emissive: RED, emissiveIntensity: 1 }), sparkMat = M(AMBER, { emissive: ORANGE, emissiveIntensity: 1.4 }), rockBits = M(COL.rock);
const parts = Array.from({ length: 160 }, () => { const m = new THREE.Mesh(partGeo, dustMat); m.visible = false; scene.add(m); return { m, v: new THREE.Vector3(), life: 0 }; });
function burst(n, x, y, z, mat, spd = 4) {
  for (const p of parts) {
    if (n <= 0) break;
    if (p.life > 0) continue;
    p.m.material = mat; p.m.position.set(x + rand(-.3, .3), y, z + rand(-.3, .3));
    p.v.set(rand(-1, 1) * spd, rand(.4, 1.4) * spd, rand(-1, 1) * spd); p.life = rand(.5, .9); p.m.visible = true; n--;
  }
}

/* ---------- sound (tiny synth, no files) ---------- */
let actx, muted = localStorage.getItem('duneRexMuted') === '1';
function tone(f1, f2, dur, type = 'square', vol = .05, delay = 0) {
  if (muted) return;
  actx ??= new AudioContext();
  const t = actx.currentTime + delay, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  jump: () => tone(380, 720, .14), jump2: () => tone(560, 1100, .14),
  ember: (c) => tone(1100 + c * 120, 1700 + c * 150, .07, 'sine', .06),
  gem: () => { tone(900, 1800, .12, 'sine', .08); tone(1350, 2400, .16, 'sine', .06, .08); },
  power: () => { tone(520, 520, .1, 'triangle', .07); tone(780, 780, .1, 'triangle', .07, .09); tone(1040, 1040, .16, 'triangle', .07, .18); },
  milestone: () => { tone(900, 900, .08); tone(1350, 1350, .12, 'square', .05, .1); },
  bonus: () => tone(700, 1000, .09, 'triangle', .06),
  shieldHit: () => tone(300, 900, .25, 'triangle', .08),
  smash: () => tone(160, 50, .25, 'sawtooth', .08),
  roar: () => { tone(140, 60, .9, 'sawtooth', .1); tone(210, 70, .8, 'square', .05, .05); },
  thud: () => tone(140, 60, .15, 'triangle', .08),
  crash: () => { tone(220, 40, .5, 'sawtooth', .09); tone(120, 30, .6, 'square', .06); },
};

/* ---------- background music: a looping desert groove, synthesized on the fly ---------- */
// 32 sixteenth-note steps (two bars). Semitones above A2; null = rest.
const BASS = [0, null, 0, null, 12, null, 0, null, 3, null, 0, null, 5, null, 7, null, 0, null, 0, null, 12, null, 0, null, 10, null, 7, null, 5, null, 3, null];
const LEAD = [24, null, null, 27, null, 29, null, 27, 24, null, 22, null, 24, null, null, null, 27, null, null, 29, null, 31, null, 29, 27, null, 24, null, 22, null, null, null];
const LEAD2 = [31, null, 29, null, 27, null, 24, null, 27, null, 29, null, 31, null, 34, null, 36, null, null, 34, null, 31, null, 29, 27, null, 24, null, 27, null, null, null];
const music = { bus: null, filter: null, noise: null, next: 0, step: 0, bar: 0, target: -1 };
const hz = (n) => 110 * 2 ** (n / 12);
function initMusic() {
  if (music.bus || !actx) return;
  music.filter = actx.createBiquadFilter(); music.filter.type = 'lowpass'; music.filter.frequency.value = 18000;
  music.bus = actx.createGain(); music.bus.gain.value = 0;
  music.bus.connect(music.filter).connect(actx.destination);
  const buf = actx.createBuffer(1, actx.sampleRate * .5, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music.noise = buf; music.next = actx.currentTime + .1;
}
function voice(freq, t, dur, type, vol, glide = 1) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (glide !== 1) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(music.bus); o.start(t); o.stop(t + dur + .02);
}
function hiss(t, dur, vol, freq) {
  const n = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  n.buffer = music.noise; f.type = 'highpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  n.connect(f).connect(g).connect(music.bus); n.start(t); n.stop(t + dur + .02);
}
// called every frame: schedules notes a little ahead, sets volume and the cave muffle
function updateMusic() {
  if (!actx) return;
  initMusic();
  const now = actx.currentTime;
  const target = muted ? 0 : state === 'run' ? .55 : state === 'menu' ? 0 : .18;
  if (target !== music.target) { music.bus.gain.setTargetAtTime(target, now, .35); music.target = target; }
  music.filter.frequency.setTargetAtTime(18000 - caveK * 17000, now, .1); // caves sound muffled
  if (music.next < now - .3) music.next = now + .05; // tab was asleep: don't burst out a backlog
  const stepLen = 60 / (124 + Math.min(26, Math.max(0, speed - SPEED0) * .55)) / 4; // tempo climbs with speed
  while (music.next < now + .2) {
    const t = music.next, i = music.step % 32, lead = music.bar % 4 < 2 ? LEAD : LEAD2;
    if (i % 4 === 0) voice(150, t, .16, 'sine', .5, .28); // kick
    if (i % 8 === 4) hiss(t, .14, .22, 1800); // snare
    if (i % 2 === 1) hiss(t, .04, .08, 7000); // hat
    if (BASS[i] !== null) voice(hz(BASS[i] - 12) * 2, t, stepLen * 1.8, 'triangle', .32);
    if (lead[i] !== null && music.bar % 8 !== 6) voice(hz(lead[i] - 12), t, stepLen * 2.6, 'square', .07); // lead rests for two bars out of eight
    if (power.roar > 0 && i % 2 === 0) voice(hz(36 + (i % 8)), t, stepLen, 'sawtooth', .04); // roar mode adds a buzzing arp
    music.next += stepLen; music.step++; if (music.step % 32 === 0) music.bar += 2;
  }
}

/* ---------- game state ---------- */
const P = { lane: 0, y: 0, vy: 0, jumps: 0, duck: false, duckT: 0, flip: 0, laneT: -9, hold: false };
const bank = { magnet: 0, x2: 0 }; // phones keep these until you tap their button
let state = 'menu', score = 0, embers = 0, speed = 0, sinceSpawn = 0, nextGap = 60, shake = 0, deadT = 0, invuln = 0, nextMilestone = 500;
let meter = 0, streak = 0, streakT = 0, smashes = 0, timeScale = 1;
let hi = +localStorage.getItem('duneRexHi') || 0;
const power = { shield: 0, magnet: 0, x2: 0, roar: 0 };
const combo = () => Math.min(5, 1 + Math.floor(streak / 5));
const mult = () => (power.x2 > 0 ? 2 : 1);

const pad = (n) => String(Math.floor(n)).padStart(5, '0');
$('#hi').textContent = pad(hi); $('#menuHi').textContent = Math.floor(hi);
const muteBtn = $('#muteBtn');
const syncMute = () => { muteBtn.setAttribute('aria-pressed', muted); muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound'); };
syncMute();

const pills = {};
for (const k of Object.keys(POW)) {
  const el = document.createElement('div'); el.className = 'pill pill-' + k; el.hidden = true;
  el.innerHTML = `${POW_LABEL[k]}<i></i>`; $('#powers').append(el); pills[k] = el;
}

// floating "+points" text above the dino
const popV = new THREE.Vector3();
function pop(text, cls = '') {
  popV.set(dino.position.x, P.y + 2.9, 0).project(camera);
  const el = document.createElement('div'); el.className = 'pop ' + cls; el.textContent = text;
  el.style.left = (popV.x * .5 + .5) * innerWidth + rand(-30, 30) + 'px'; el.style.top = (-popV.y * .5 + .5) * innerHeight + 'px';
  el.addEventListener('animationend', () => el.remove()); $('#pops').append(el);
}
function banner(text) { const b = $('#banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function addScore(n, label, cls) { score += n * mult(); if (label) pop(`${label} +${n * mult()}`, cls); }

// each bonus explains itself the first time it happens (remembered per browser)
const TIPS = {
  jump: '<b>Jump +15</b> for clearing an obstacle in your lane',
  close: '<b>Close call +25</b> for dodging into the next lane at the last moment',
  duck: '<b>Duck +15</b> for sliding under a flyer or stalactite',
  cave: '<b>Cave ahead!</b> Hold <kbd>↓</kbd> or swipe down to duck under the stalactites',
  combo: '<b>Ember chain</b>: every 5 embers in a row raise the multiplier, up to ×5',
  gem: '<b>Gems</b> are worth +100 and fill the roar meter fast',
  meter: '<b>Roar meter full!</b> Press <kbd>E</kbd> or tap Roar to go invincible',
  smash: '<b>Smash +50</b>: in roar mode, crash through anything',
};
// the same tips in phone words
const TIPS_TOUCH = {
  cave: '<b>Cave ahead!</b> Swipe down once: you stay low until you are out',
  meter: '<b>Roar is ready!</b> Tap the glowing Roar button to go invincible',
  bank: '<b>Power saved.</b> Tap its button when you need it',
};
const seenTips = new Set(JSON.parse(localStorage.getItem('duneRexTips') || '[]'));
const tipQ = [];
function tip(k) {
  if (seenTips.has(k)) return;
  seenTips.add(k); localStorage.setItem('duneRexTips', JSON.stringify([...seenTips]));
  tipQ.push(touchMode && TIPS_TOUCH[k] || TIPS[k]); if (tipQ.length === 1) showTip();
}
function showTip() {
  const el = $('#tip'); el.innerHTML = tipQ[0]; el.classList.add('show');
  setTimeout(() => { el.classList.remove('show'); tipQ.shift(); if (tipQ.length) setTimeout(showTip, 400); }, 3600);
}

function show(id) { for (const s of ['menu', 'paused', 'over', 'board']) $('#' + s).hidden = s !== id; $('#hud').hidden = id === 'menu'; }

function start() {
  for (const t of things) scene.remove(t.mesh);
  things = [];
  Object.assign(P, { lane: 0, y: 0, vy: 0, jumps: 0, duck: false, duckT: 0, flip: 0, laneT: -9, hold: false });
  bank.magnet = bank.x2 = 0; touch = null;
  Object.assign(power, { shield: 0, magnet: 0, x2: 0, roar: 0 });
  score = 0; embers = 0; speed = SPEED0; sinceSpawn = 0; nextGap = 90; invuln = 0; nextMilestone = 500;
  meter = 0; streak = 0; smashes = 0; timeScale = 1; caveK = 0; $('#pops').replaceChildren();
  dino.position.set(0, 0, 0); dino.rotation.set(0, 0, 0); D.body.rotation.set(0, 0, 0); setDead(false);
  coachStart();
  state = 'run'; document.activeElement?.blur(); show(null);
  if (!muted) actx ??= new AudioContext(); // start() runs from a click or key, so audio may begin here
}
function pause(on) {
  if (on && state === 'run') { state = 'pause'; show('paused'); }
  else if (!on && state === 'pause') { state = 'run'; show(null); clock.getDelta(); }
}
function roar() {
  if (state !== 'run' || meter < 1 || power.roar > 0) return;
  meter = 0; startRoar();
}
function startRoar() { power.roar = ROAR_TIME; sfx.roar(); buzz(120); shake = .35; banner('ROAR!'); burst(20, dino.position.x, 1.5, 0, burstMat, 5); }
function setDead(on) {
  D.dizzy.visible = on; for (const e of D.eyes) e.visible = !on; for (const x of D.xEyes) x.visible = on;
}
function gameOver() {
  state = 'over'; deadT = 0; buzz([60, 40, 120]); $('#coach').hidden = true; touch = null; shake = .6; timeScale = .2; sfx.crash(); flashHit(); pop('OUCH!', 'ouch');
  Object.assign(P, { vy: 11, vz: 7, spin: 9, bounces: 0 });
  dino.scale.set(1, 1, 1); setDead(true);
  burst(30, dino.position.x, 1.2, 0, burstMat, 6); burst(14, dino.position.x, 1.5, 0, sparkMat, 4);
  const best = score > hi;
  if (best) { hi = score; localStorage.setItem('duneRexHi', Math.floor(hi)); }
  $('#oScore').textContent = Math.floor(score); $('#oBest').textContent = Math.floor(hi); $('#oEmbers').textContent = embers; $('#oSmash').textContent = smashes;
  $('#newBest').hidden = !best; $('#hi').textContent = pad(hi); $('#menuHi').textContent = Math.floor(hi);
  setTimeout(() => { if (state === 'over') { show('over'); lbOpen(); } }, 1600);
}

/* ---------- leaderboard (saved online, the same for everyone) ---------- */
const LB_URL = 'https://script.google.com/macros/s/AKfycbxVseAwNIT83ueStX3aTf6Utbpq3d2GEZL7WG4jgVlNRsKO8nEX9zpqAJfR2K-FBETQ/exec'; // the Google Apps Script link; empty = leaderboard hidden
const lbSay = (t) => { $('#lbMsg').textContent = t; };
function lbDraw(top, me) {
  for (const ol of document.querySelectorAll('.lb-list')) {
    ol.replaceChildren(...top.map(([n, s]) => {
      const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b');
      a.textContent = n; b.textContent = s; li.append(a, b);
      if (n === me) li.className = 'me';
      return li;
    }));
    if (!top.length) ol.innerHTML = '<li class="none">No scores yet. Be the first!</li>';
  }
}
async function lbCall(opt) {
  const r = await fetch(LB_URL, { ...opt, signal: AbortSignal.timeout?.(15000) });
  return r.json();
}
async function lbLoad() {
  for (const ol of document.querySelectorAll('.lb-list')) if (!ol.children.length) ol.innerHTML = '<li class="none">Loading…</li>';
  try { const d = await lbCall(); if (!$('#lbForm').hidden) lbDraw(d.top); }
  catch { for (const ol of document.querySelectorAll('.lb-list')) if (ol.querySelector('.none')) ol.innerHTML = '<li class="none">Could not load the leaderboard.</li>'; }
}
function lbOpen() {
  if (!LB_URL) return;
  $('#lb').hidden = $('#lbForm').hidden = false; $('#lbSave').disabled = false; lbSay('');
  $('#lbForm').hidden = score < 1;
  $('#lbName').value = localStorage.getItem('duneRexName') || '';
  lbLoad();
}
if (LB_URL) {
  $('#boardBtn').hidden = false;
  $('#boardBtn').onclick = () => { $('#lbForm').hidden = false; show('board'); $('#hud').hidden = true; lbLoad(); };
  $('#boardClose').onclick = () => show('menu');
  $('#lbForm').onsubmit = async (e) => {
    e.preventDefault();
    const name = $('#lbName').value.trim(), run = score;
    if (!name) return;
    $('#lbSave').disabled = true; $('#lbName').blur(); lbSay('Saving…');
    try {
      const d = await lbCall({ method: 'POST', body: JSON.stringify({ name, score: Math.floor(run) }) });
      if (d.error) throw d.error;
      localStorage.setItem('duneRexName', d.name);
      if (state !== 'over' || score !== run) return; // already on the next run
      $('#lbForm').hidden = true; lbDraw(d.top, d.name);
      lbSay(d.rank ? `Saved! ${d.name} is number ${d.rank}.` : 'Saved! Not in the top 50 yet.');
    } catch (err) {
      if (state !== 'over' || score !== run) return;
      $('#lbSave').disabled = false; lbSay(typeof err === 'string' ? err : 'Could not save. Try again.');
    }
  };
}

/* ---------- input ---------- */
function move(dir) {
  if (state !== 'run') return;
  const l = Math.max(-1, Math.min(1, P.lane + dir));
  if (l !== P.lane) { P.lane = l; P.laneT = clockT; coachDone('side'); }
}
function jump() {
  if (state !== 'run') return;
  if (touchMode) { P.duck = P.hold = false; P.duckT = 0; }
  coachDone('up');
  if (P.y <= 0) { P.vy = JUMP; P.jumps = 1; sfx.jump(); burst(5, dino.position.x, .1, .3, dustMat, 2); }
  else if (P.jumps < 2) { P.vy = JUMP * .85; P.jumps = 2; P.flip = 1; sfx.jump2(); }
}
function duck(on, timed = 0) {
  if (state !== 'run') return;
  if (on) coachDone('down');
  P.duck = on; P.duckT = timed;
  if (on && P.y > 0) P.vy = Math.min(P.vy, -30); // slam down
}
const toggleMute = () => { muted = !muted; localStorage.setItem('duneRexMuted', muted ? '1' : '0'); syncMute(); if (!muted) { actx ??= new AudioContext(); actx.resume(); } };
addEventListener('keydown', (e) => {
  if (e.target.closest?.('#lbForm')) return; // typing a name
  const k = e.code;
  if (touchMode && /^(Space|Enter|Arrow|Key)/.test(k)) setTouch(false);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
  if (k === 'KeyM') return toggleMute();
  if (k === 'KeyP' || k === 'Escape') return pause(state === 'run');
  if (state === 'menu' || (state === 'over' && deadT > .9)) { if (k === 'Space' || k === 'Enter') start(); return; }
  if (state === 'pause' && (k === 'Space' || k === 'Enter')) return pause(false);
  if (e.repeat) return;
  if (k === 'ArrowLeft' || k === 'KeyA') move(-1);
  else if (k === 'ArrowRight' || k === 'KeyD') move(1);
  else if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') jump();
  else if (k === 'ArrowDown' || k === 'KeyS') duck(true);
  else if (k === 'KeyE' || k === 'ShiftLeft' || k === 'ShiftRight') roar();
});
addEventListener('keyup', (e) => { if ((e.code === 'ArrowDown' || e.code === 'KeyS') && !P.duckT) P.duck = false; });

/* touch: a swipe acts the moment it is clear, not when the finger lifts.
   Keep the finger down after a swipe down to stay low; keep sliding to make the next move. */
let touch = null;
const stage = renderer.domElement, SWIPE = 26;
const myTouch = (e) => touch && [...e.changedTouches].find((f) => f.identifier === touch.id);
addEventListener('touchstart', () => { if (!touchMode) setTouch(true); }, { passive: true });
stage.addEventListener('touchstart', (e) => {
  const f = e.changedTouches[0];
  if (touch?.held) P.hold = false;
  touch = { id: f.identifier, x: f.clientX, y: f.clientY, at: performance.now(), moved: false, held: false };
}, { passive: true });
stage.addEventListener('touchmove', (e) => {
  const f = myTouch(e); if (!f) return;
  const dx = f.clientX - touch.x, dy = f.clientY - touch.y, ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < SWIPE) return;
  const dir = ax > ay ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  touch.x = f.clientX; touch.y = f.clientY; touch.moved = true;
  // one long swipe is one lane; a second lane needs a longer slide or a change of direction
  const now = performance.now();
  if (dir === touch.dir && (now - touch.dirAt < 180 || dir === 'down' || dir === 'up')) return;
  touch.dir = dir; touch.dirAt = now;
  if (dir === 'left') move(-1);
  else if (dir === 'right') move(1);
  else if (dir === 'up') jump();
  else { duck(true, .7); P.hold = touch.held = true; }
}, { passive: true });
function touchEnd(e) {
  if (!myTouch(e)) return;
  if (touch.held) P.hold = false;
  // a tap jumps, except while crawling through a cave (there is no room, so it would only hurt)
  if (e.type === 'touchend' && !touch.moved && performance.now() - touch.at < 350 && !(P.duck && caveDuck())) jump();
  touch = null;
}
stage.addEventListener('touchend', (e) => { e.preventDefault(); touchEnd(e); }); // no fake mouse click after a touch
stage.addEventListener('touchcancel', touchEnd);

// phone power buttons
const useAbility = (k) => {
  if (state !== 'run') return;
  if (k === 'roar') return roar();
  if (!bank[k]) return;
  bank[k] = 0; power[k] = POW_TIME[k]; sfx.power(); buzz(30); banner(POW_LABEL[k]);
};
for (const b of $('#abilities').children) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); useAbility(b.dataset.k); });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

// first phone run: show each move until the player does it (remembered per browser)
const COACH = [['side', 'Swipe left or right to switch lane'], ['up', 'Tap or swipe up to jump'], ['down', 'Swipe down to duck. Hold to stay low']];
let coachI = 99;
function coachShow() {
  const c = $('#coach'), s = COACH[coachI];
  c.hidden = !s; if (!s) { localStorage.setItem('duneRexCoach', '1'); return; }
  c.className = 'coach ' + s[0]; c.querySelector('b').textContent = s[1];
}
function coachStart() { if (touchMode && !localStorage.getItem('duneRexCoach')) { coachI = 0; coachShow(); } else { coachI = 99; $('#coach').hidden = true; } }
function coachDone(k) { if (COACH[coachI]?.[0] === k) { coachI++; buzz(15); coachShow(); } }

stage.addEventListener('mousedown', () => { if (state === 'run') jump(); });

$('#startBtn').onclick = start;
$('#againBtn').onclick = start;
$('#resumeBtn').onclick = () => pause(false);
$('#pauseBtn').onclick = () => pause(state === 'run');
$('#roarBtn').onclick = roar;
muteBtn.onclick = toggleMute;
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
let baseFov = 60;
function resize() {
  const a = innerWidth / innerHeight;
  camera.aspect = a; baseFov = 60 + (a < 1 ? (1 - a) * 38 : 0); // portrait phones see all three lanes
  camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize); resize();

/* ---------- main loop ---------- */
const clock = new THREE.Clock();
let t = 0, clockT = 0, camT = 0, blinkT = 2;
const hud = { score: '', embers: -1, meter: -1, combo: 0 };
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), menuPos = new THREE.Vector3(), menuLook = new THREE.Vector3(0, 1.5, 0);
const chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3(), overPos = new THREE.Vector3(), overLook = new THREE.Vector3();
let overT = 0, caveK = 0;

function update(rawDt) {
  if (state === 'over') timeScale = damp(timeScale, 1, 1.5, rawDt);
  const dt = rawDt * (state === 'over' ? timeScale : 1);
  t += dt; clockT += rawDt;
  const running = state === 'run';
  const roaring = power.roar > 0;
  if (running) speed = Math.min(SPEED_MAX, speed + dt * .6);
  else if (state === 'over') speed = damp(speed, 0, 3, dt);
  else if (state === 'menu') speed = 0;
  const dz = speed * (roaring ? 1.25 : 1) * dt;

  // world scroll
  for (const c of chunks) { c.position.z += dz; if (c.position.z > CH * .7) c.position.z -= CH * 3; }
  for (const p of props) { p.position.z += dz * (p.userData.ring === 'far' ? .6 : 1); if (p.position.z > 30) placeProp(p, p.position.z - 330); }
  arch.position.z += dz; if (arch.position.z > 30) arch.position.z = -rand(350, 650);
  for (const w of weeds) {
    w.position.x += w.userData.vx * dt; w.position.z += dz;
    w.position.y = .6 + Math.abs(Math.sin(t * 3 + w.id)) * .9; w.rotation.z -= w.userData.vx * dt / .6;
    if (Math.abs(w.position.x) > 32 || w.position.z > 15) resetWeed(w);
  }
  for (const c of clouds) { c.position.x += dt * 2.5; if (c.position.x > 280) c.position.x = -280; }
  flock.position.x += dt * 9; if (flock.position.x > 200) flock.position.set(-200, rand(45, 70), rand(-300, -200));
  for (const b of birds) { const f = Math.sin(t * 6 + b.userData.ph) * .5; b.userData.wings[0].rotation.z = f; b.userData.wings[1].rotation.z = -f; }
  const dp = dustGeo.attributes.position;
  for (let i = 0; i < DUST_N; i++) {
    let z = dp.getZ(i) + dz * 1.1 + dt;
    if (z > 12) { z -= 102; dp.setX(i, rand(-28, 28)); }
    dp.setZ(i, z); dp.setX(i, dp.getX(i) + Math.sin(t + i) * dt * .5);
  }
  dp.needsUpdate = true;

  if (running) {
    score += speed * dt * .55 * mult();
    if (score >= nextMilestone) { banner(nextMilestone + ' points!'); nextMilestone += 500; sfx.milestone(); }
    sinceSpawn += dz;
    if (sinceSpawn > nextGap) { sinceSpawn = -spawnRow(SPAWN_Z); nextGap = speed * rand(.85, 1.3); }
    for (const k in power) if (power[k] > 0) power[k] = Math.max(0, power[k] - dt);
    invuln = Math.max(0, invuln - dt);
    if ((streakT -= dt) <= 0) streak = 0;
    // swipe duck: lasts a moment on the ground, as long as the finger stays down, or until the cave is over
    if (P.duckT > 0 && P.y <= 0 && !P.hold && !caveDuck() && (P.duckT -= dt) <= 0) { P.duckT = 0; P.duck = false; }

    const wasAir = P.y > 0;
    P.vy -= GRAV * dt; P.y += P.vy * dt;
    if (caveK > .5 && P.y > 2.9) { P.y = 2.9; P.vy = Math.min(P.vy, 0); } // bonk on the cave roof
    if (P.y <= 0) { if (wasAir) { burst(8, dino.position.x, .1, .2, dustMat, 2.5); if (roaring) shake = .12; } P.y = 0; P.vy = 0; P.jumps = 0; }
    if (roaring && Math.random() < .6) burst(1, dino.position.x + rand(-.5, .5), P.y + rand(.5, 2), .6, burstMat, 1);
  }

  // dino pose
  const tx = P.lane * LANE, lean = tx - dino.position.x;
  if (state !== 'over') {
    dino.position.x = damp(dino.position.x, tx, 13, dt);
    dino.position.y = P.y;
    dino.rotation.z = lean * -.06; dino.rotation.y = lean * .09;
    const low = P.duck && P.y <= 0, big = roaring ? 1.3 : 1;
    dino.scale.x = damp(dino.scale.x, big, 8, dt);
    dino.scale.y = damp(dino.scale.y, big * (low ? .55 : 1), 20, dt);
    dino.scale.z = damp(dino.scale.z, big * (low ? 1.15 : 1), 20, dt);
    D.bone.emissiveIntensity = roaring ? .35 + Math.sin(t * 14) * .2 : damp(D.bone.emissiveIntensity, 0, 6, dt);
    if ((blinkT -= dt) <= 0) blinkT = rand(2, 5);
    for (const e of D.eyes) e.scale.y = blinkT < .12 ? .15 : 1;
    if (running) {
      // plain T-rex trot: upright body, legs cycling, little arms pumping, tail swaying for balance
      const ph = t * (10 + speed * .15);
      D.legs.forEach((l, i) => {
        const s = Math.sin(ph + i * Math.PI);
        if (P.y > 0) { l.hip.rotation.x = damp(l.hip.rotation.x, i ? -.4 : .6, 12, dt); l.knee.rotation.x = damp(l.knee.rotation.x, -.7, 12, dt); }
        else { l.hip.rotation.x = s * .75; l.knee.rotation.x = -Math.max(0, -s) * 1.1; }
      });
      D.arms.forEach((a, i) => { a.rotation.x = -.35 + Math.sin(ph + i * Math.PI) * .35; a.rotation.z = 0; });
      D.body.position.y = 1.15 + Math.abs(Math.sin(ph)) * .08;
      D.tail.forEach((s, i) => { s.rotation.y = Math.sin(ph * .5 - i * .7) * .15; s.rotation.x = 0; });
      D.head.rotation.x = Math.sin(ph * 2) * .05; D.head.rotation.y = damp(D.head.rotation.y, 0, 6, dt); D.head.rotation.z = damp(D.head.rotation.z, 0, 6, dt);
      D.jaw.rotation.x = damp(D.jaw.rotation.x, roaring ? .55 + Math.sin(t * 20) * .1 : 0, 10, dt);
      P.flip = Math.max(0, P.flip - dt * 2.6);
      D.body.rotation.x = -.08 - (P.flip > 0 ? (1 - P.flip) * Math.PI * 2 : 0);
      if (P.y <= 0 && Math.random() < .15) burst(1, dino.position.x + rand(-.3, .3), .1, .6, dustMat, 1.5);
    } else { // menu idle: breathe, look around, roar now and then
      D.body.position.y = 1.15 + Math.sin(t * 2) * .03; D.body.rotation.x = 0;
      D.head.rotation.y = Math.sin(t * .7) * .45; D.head.rotation.x = Math.sin(t * 1.1) * .08;
      D.head.rotation.z = Math.sin(t * .5) * .12; // curious head tilt
      for (const a of D.arms) { a.rotation.x = Math.sin(t * 2.4) * .2; a.rotation.z = 0; }
      D.jaw.rotation.x = Math.max(0, Math.sin(t * .9) - .85) * 3.5;
      D.tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 1.3 - i * .6) * .15; });
      for (const l of D.legs) { l.hip.rotation.x = damp(l.hip.rotation.x, 0, 6, dt); l.knee.rotation.x = damp(l.knee.rotation.x, 0, 6, dt); }
    }
    // segments are chained, so only the root sets the angle; the rest ripple around zero
    D.scarf.forEach((s, i) => {
      const wave = Math.sin(t * (running ? 16 : 4) - i * 1.4) * (running ? .35 : .1);
      s.rotation.x = i ? wave : (running ? .3 : .7) + wave * .4; s.rotation.y = Math.sin(t * 3 + i) * .12;
    });
  } else { // knocked into the air, tumble, bounce twice, land belly-up with feet twitching
    deadT += dt;
    const FLOOR = -.62; // body pivot sits this low when lying on its back
    if (P.bounces < 3) {
      P.vy -= GRAV * .7 * dt; dino.position.y += P.vy * dt; dino.position.z += P.vz * dt;
      D.body.rotation.x += P.spin * dt;
      if (dino.position.y <= FLOOR && P.vy < 0) {
        dino.position.y = FLOOR; P.bounces++; P.vy = P.bounces < 3 ? -P.vy * .38 : 0; P.vz *= .4; P.spin *= .45;
        shake = Math.max(shake, .18); burst(10, dino.position.x, .1, dino.position.z, dustMat, 3); sfx.thud();
      }
    } else {
      const k = Math.round((D.body.rotation.x - Math.PI / 2) / (Math.PI * 2)); // nearest belly-up angle
      D.body.rotation.x = damp(D.body.rotation.x, Math.PI / 2 + k * Math.PI * 2, 10, dt);
      const tw = Math.max(0, 1.4 - deadT * .6);
      D.legs.forEach((l, i) => { l.hip.rotation.x = Math.sin(deadT * 22 + i * 2) * .35 * tw; l.knee.rotation.x = -.6; });
    }
    D.body.position.y = 1.15; dino.rotation.z = damp(dino.rotation.z, 0, 6, dt); dino.rotation.y = damp(dino.rotation.y, 0, 6, dt);
    D.jaw.rotation.x = damp(D.jaw.rotation.x, .45, 8, dt);
    D.tail.forEach((s, i) => { s.rotation.y = Math.sin(deadT * 6 - i) * .08 * Math.max(0, 1 - deadT * .3); });
    D.dizzy.rotation.y += dt * 5; D.dizzy.position.y = .75 + Math.sin(deadT * 4) * .05;
  }
  D.shield.visible = power.shield > 0 && (power.shield > 3 || Math.sin(t * 20) > 0);
  D.shield.rotation.y += dt; D.shield.rotation.x += dt * .5;

  // obstacles, embers, gems, power-ups
  if (state !== 'menu') {
    const low = P.duck && P.y <= 0;
    const me = { x: dino.position.x, y: P.y, z: 0, w: .9, h: low ? 1 : 1.8, d: 1.3 };
    let inCave = 0;
    for (const o of things) {
      o.mesh.position.z += dz;
      const m = o.mesh;
      if (o.kind === 'cave') {
        if (m.position.z > -70) tip('cave');
        if (m.position.z > -2 && m.position.z < o.len + 2) inCave = 1;
        continue;
      }
      if (o.kind === 'ob') {
        if (o.spin) o.spin.rotation.x -= dz / .85;
        if (o.wings) { const f = Math.sin(t * 12) * .6; o.wings[0].rotation.z = f; o.wings[1].rotation.z = -f; m.position.y = o.fy + Math.sin(t * 4 + m.position.z) * .08; }
        if (!running || o.dead) continue;
        if (!o.passed && m.position.z > 1.2) { // bonuses for skill
          o.passed = true;
          const dx = Math.abs(m.position.x - dino.position.x), inLane = dx < LANE / 2 || o.type === 'stalactite';
          if (inLane && P.y > o.hit.y + o.hit.h - .2) { addScore(15, 'Jump', ''); bump(.04); tip('jump'); }
          else if (inLane && o.hit.y > 1) { addScore(15, 'Duck', ''); bump(.04); sfx.bonus(); tip('duck'); }
          else if (!inLane && dx < LANE * 1.2 && clockT - P.laneT < .45) { addScore(25, 'Close call', 'hot'); bump(.06); sfx.bonus(); tip('close'); }
        }
        if (!invuln && overlap(me, { x: m.position.x, z: m.position.z, ...o.hit })) {
          if (roaring) {
            o.dead = true; m.visible = false; smashes++; shake = .2; sfx.smash();
            burst(16, m.position.x, 1, m.position.z, o.type === 'flyer' ? burstMat : rockBits, 6); addScore(50, 'Smash', 'hot'); tip('smash');
          } else if (power.shield > 0) {
            power.shield = 0; invuln = 1; o.dead = true; m.visible = false; sfx.shieldHit(); shake = .25;
            burst(18, m.position.x, 1, m.position.z, sparkMat, 5); flashHit(); pop('Shield broke', 'hot');
          } else { gameOver(); break; }
        }
      } else {
        m.rotation.y += dt * 3;
        m.position.y += Math.sin(t * 3 + m.position.z) * dt * .3;
        if (running && (power.magnet > 0 || roaring) && o.kind !== 'pow' && m.position.z > -22 && m.position.z < 2) {
          m.position.x = damp(m.position.x, dino.position.x, 10, dt); m.position.y = damp(m.position.y, P.y + 1, 10, dt); m.position.z = damp(m.position.z, 0, 6, dt);
        }
        const dx = m.position.x - dino.position.x, dy = m.position.y - (P.y + 1), dzz = m.position.z;
        if (running && !o.dead && dx * dx + dy * dy + dzz * dzz < 1.6) {
          o.dead = true; m.visible = false;
          if (o.kind === 'ember') {
            embers++; streak++; streakT = 1.6; addScore(10 * combo()); bump(.025); sfx.ember(combo());
            if (combo() > 1) tip('combo');
            burst(3, m.position.x, m.position.y, 0, sparkMat, 2);
          } else if (o.kind === 'gem') { addScore(100, 'Gem', 'gem'); bump(.2); tip('gem'); sfx.gem(); burst(14, m.position.x, m.position.y, 0, burstMat, 3.5); }
          else {
            if (touchMode && o.type === 'roar' && meter < 1 && power.roar <= 0) { meter = 1; sfx.power(); banner('Roar ready!'); tip('meter'); }
            else if (o.type === 'roar') startRoar();
            else if (touchMode && o.type in bank && !bank[o.type]) { bank[o.type] = 1; sfx.power(); banner(POW_LABEL[o.type] + ' saved'); tip('bank'); }
            else { power[o.type] = POW_TIME[o.type]; sfx.power(); banner(POW_LABEL[o.type]); }
            buzz(30);
            burst(12, m.position.x, m.position.y, 0, sparkMat, 3.5);
          }
        }
      }
    }
    caveK = damp(caveK, inCave, 4, dt);
    things = things.filter((o) => { if (o.mesh.position.z > 16 + (o.len || 0) || (o.dead && o.kind !== 'ob')) { scene.remove(o.mesh); return false; } return true; });
  }

  // particles
  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt;
    p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); p.m.position.z += dz * .5;
    if (p.m.position.y < .05) { p.m.position.y = .05; p.v.y *= -.3; }
    p.m.scale.setScalar(Math.max(.01, p.life * 1.4)); p.m.rotation.x += dt * 6;
    if (p.life <= 0) p.m.visible = false;
  }

  // sky: one full dusk -> night -> dusk loop every 1600 points
  setCycle(.5 - .5 * Math.cos((score / 1600) * Math.PI * 2));
  reflectMat.emissiveIntensity = .6 + night * 1.6;
  hemi.intensity *= 1 - caveK * .3; sunL.intensity *= 1 - caveK * .5; // caves are dimmer, but never pitch black
  lantern.intensity = Math.max(night, caveK) * 2.2; lantern.position.set(dino.position.x, 4, -10);

  // camera: orbit the dino on the menu, chase cam in play
  camT = damp(camT, state === 'menu' ? 0 : 1, 2.5, rawDt);
  menuPos.set(3 + Math.sin(t * .3) * .8, 2.1, -6); menuLook.y = camera.aspect < 1 ? 2.3 : 1.5; // portrait: lift the dino above the menu buttons
  chasePos.set(dino.position.x * .5, 4.8 + (roaring ? .8 : 0) - caveK * 1.3, 10); // duck the camera under cave roofs
  chaseLook.set(dino.position.x * .6, 1.3, -14);
  camPos.lerpVectors(menuPos, chasePos, camT); camLook.lerpVectors(menuLook, chaseLook, camT);
  // crash cam: swoop down beside the fallen dino
  overT = damp(overT, state === 'over' ? 1 : 0, 2.2, rawDt);
  if (overT > .001) {
    overPos.set(dino.position.x + 3.2, 2.2, dino.position.z + 4.6); overLook.set(dino.position.x, .7, dino.position.z);
    camPos.lerp(overPos, overT); camLook.lerp(overLook, overT);
  }
  if (shake > 0) { shake -= rawDt; camPos.x += rand(-1, 1) * shake * .6; camPos.y += rand(-1, 1) * shake * .6; }
  camera.position.copy(camPos); camera.lookAt(camLook);
  const fov = baseFov + Math.max(0, speed - SPEED0) * .3 + (roaring ? 6 : 0);
  if (Math.abs(camera.fov - fov) > .05) { camera.fov = damp(camera.fov, fov, 4, rawDt); camera.updateProjectionMatrix(); }

  sunL.position.set(dino.position.x - 10, 18, -16); sunL.target.position.set(dino.position.x, 0, -4);
  updateHud();
}

function bump(n) { if (power.roar > 0) return; meter = Math.min(1, meter + n); if (meter >= 1) tip('meter'); }
function updateHud() {
  const st = pad(score);
  if (st !== hud.score) { $('#score').textContent = st; hud.score = st; }
  if (embers !== hud.embers) { $('#embers').textContent = embers; hud.embers = embers; }
  const mv = power.roar > 0 ? power.roar / ROAR_TIME : meter;
  if (Math.abs(mv - hud.meter) > .003) { $('#meter').style.setProperty('--p', mv); hud.meter = mv; }
  const ready = meter >= 1 && power.roar <= 0 && state === 'run';
  $('#meterWrap').classList.toggle('ready', ready); $('#meterWrap').classList.toggle('active', power.roar > 0);
  $('#roarBtn').hidden = !ready;
  if (touchMode) { // phone power buttons
    const A = $('#abilities'); A.hidden = state !== 'run';
    for (const b of A.children) {
      const k = b.dataset.k, on = k === 'roar' ? ready : bank[k] > 0;
      b.classList.toggle('ready', on); b.classList.toggle('active', power[k] > 0);
      if (k === 'roar') { b.style.setProperty('--p', mv.toFixed(2)); b.setAttribute('aria-disabled', !ready); } else b.hidden = !on;
    }
  }
  const c = combo();
  if (c !== hud.combo) { const el = $('#combo'); el.textContent = 'Ember chain ×' + c; el.hidden = c < 2; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); hud.combo = c; }
  $('#mult').hidden = !(power.x2 > 0);
  for (const k in pills) { const on = power[k] > 0; pills[k].hidden = !on; if (on) pills[k].style.setProperty('--p', power[k] / POW_TIME[k]); }
}

// true from just before a cave until its last stalactite is behind you
function caveDuck() {
  return touchMode && things.some((o) => o.kind === 'cave' && o.mesh.position.z > -speed * .5 && o.mesh.position.z < o.len - 6);
}

function flashHit() { const f = $('#hitFlash'); f.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on'))); }

let slowT = 0, slowN = 0;
setCycle(0);
renderer.setAnimationLoop(() => {
  const raw = clock.getDelta(), dt = Math.min(raw, .05);
  // slow phone? draw a little less sharp so the run stays smooth
  if (touchMode && state === 'run' && raw < .2) {
    slowT += raw;
    if (++slowN === 90) { if (slowT / 90 > 1 / 42 && pxRatio > .9) { pxRatio = Math.max(.9, pxRatio * .8); renderer.setPixelRatio(pxRatio); } slowT = slowN = 0; }
  }
  if (state !== 'pause') update(dt);
  updateMusic();
  renderer.render(scene, camera);
});
