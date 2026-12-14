// 3D neighbourhood hero: procedural Nigerian estate street, grid power + day/night.
// No model or image downloads: all geometry and textures are generated here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const hero = document.getElementById('top');
const canvas = document.getElementById('scene');
const tag = document.getElementById('solarTag'), houseTag = document.getElementById('houseTag'), talk = document.getElementById('talk');
let talkHouse = null, talkUntil = 0; // a neighbour complains once per power cut
const hint = document.getElementById('dragHint');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
performance.mark('hero3d-start');
// let the page paint and become tappable before the heavy scene build
await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); // after first paint
await new Promise(r => window.requestIdleCallback ? requestIdleCallback(r, { timeout: 500 }) : setTimeout(r, 60));
// lite: slower phones render only on change (no traffic, no idle drift); also switched on at runtime if frames stay slow
let lite = matchMedia('(max-width: 900px)').matches && ((navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4);
const small = () => innerWidth < 900;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
} catch (e) { hero.classList.add('no3d'); throw e; }
let PR = Math.min(devicePixelRatio, small() ? 1.25 : 1.6); renderer.setPixelRatio(PR);
{ // no real GPU (software rendering): draw only on change and at low resolution, or every frame costs the CPU
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)){ lite = true; PR = .75; renderer.setPixelRatio(PR); }
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // scene is static: redraw shadows only when the light moves

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 1, 1000);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

/* ---------------- canvas textures ---------------- */
const rnd = mulberry(7);
function mulberry(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function tex(size, draw, repeat = 1, srgb = true){
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function noise(g, s, base, amp, n = 2600, r = 2){
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++){ const v = (rnd() - .5) * amp; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(rnd()*s, rnd()*s, r*rnd()+1, r*rnd()+1); }
}
const T = {
  render: tex(256, (g, s) => { noise(g, s, '#fff', .07, 4000); for (let i = 0; i < 14; i++){ g.fillStyle = `rgba(90,70,40,${.03 + rnd()*.04})`; g.fillRect(rnd()*s, s*.8 + rnd()*s*.2, 30 + rnd()*60, 8 + rnd()*20); } }),
  roof: tex(256, (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); const rows = 8, h = s/rows; for (let r = 0; r < rows; r++){ const y = r*h; const grd = g.createLinearGradient(0, y, 0, y+h); grd.addColorStop(0, '#d9d9d9'); grd.addColorStop(.85, '#fff'); grd.addColorStop(1, '#8a8a8a'); g.fillStyle = grd; g.fillRect(0, y, s, h); for (let x = (r%2)*16; x < s; x += 32){ g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y, 2, h); } } noise(g, s, 'rgba(0,0,0,0)', .12, 3000, 1.5); }),
  pave: tex(256, (g, s) => { g.fillStyle = '#7a4a3a'; g.fillRect(0, 0, s, s); const w = 32, h = 16; for (let y = 0; y < s; y += h) for (let x = ((y/h)%2)*w/2 - w; x < s; x += w){ const k = .85 + rnd()*.3; g.fillStyle = `rgb(${160*k|0},${92*k|0},${70*k|0})`; g.fillRect(x+1, y+1, w-2, h-2); } noise(g, s, 'rgba(0,0,0,0)', .08, 1500); }, 1),
  soil: tex(512, (g, s) => { noise(g, s, '#a7714c', .16, 9000, 3); for (let i = 0; i < 90; i++){ g.fillStyle = `rgba(${70+rnd()*40|0},${110+rnd()*40|0},${50+rnd()*20|0},${.25+rnd()*.35})`; g.beginPath(); g.ellipse(rnd()*s, rnd()*s, 10+rnd()*40, 6+rnd()*26, rnd()*3, 0, 7); g.fill(); } }, 1),
  asphalt: tex(256, (g, s) => { noise(g, s, '#4b4c4f', .14, 9000, 1.5); for (let i = 0; i < 8; i++){ g.strokeStyle = 'rgba(20,20,20,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(rnd()*s, rnd()*s); for (let k = 0; k < 4; k++) g.lineTo(rnd()*s, rnd()*s); g.stroke(); } }, 1),
  cells: tex(256, (g, s) => { g.fillStyle = '#16264f'; g.fillRect(0, 0, s, s); const cw = s/6, ch = s/10; for (let x = 0; x < 6; x++) for (let y = 0; y < 10; y++){ const grd = g.createLinearGradient(x*cw, y*ch, (x+1)*cw, (y+1)*ch); grd.addColorStop(0, '#24407e'); grd.addColorStop(1, '#152a5c'); g.fillStyle = grd; g.fillRect(x*cw+2, y*ch+2, cw-4, ch-4); } g.fillStyle = 'rgba(200,210,230,.35)'; for (let x = 1; x < 6; x++) g.fillRect(x*cw-1, 0, 1, s); }),
  wood: tex(256, (g, s) => { g.fillStyle = '#7a4a2c'; g.fillRect(0, 0, s, s); for (let x = 0; x < s; x += 16){ const k = .8 + rnd()*.35; g.fillStyle = `rgb(${150*k|0},${96*k|0},${60*k|0})`; g.fillRect(x + 2, 0, 12, s); } for (let i = 0; i < 400; i++){ g.fillStyle = `rgba(60,30,10,${rnd()*.15})`; g.fillRect(rnd()*s, rnd()*s, 1, 10 + rnd()*30); } }),
  stone: tex(256, (g, s) => { g.fillStyle = '#6d655a'; g.fillRect(0, 0, s, s); for (let y = 0; y < s; y += 14) for (let x = -rnd()*40; x < s; x += 30 + rnd()*50){ const k = .75 + rnd()*.4; g.fillStyle = `rgb(${196*k|0},${184*k|0},${164*k|0})`; g.fillRect(x + 1, y + 1, 28 + rnd()*40, 12); } }),
  grass: tex(256, (g, s) => { noise(g, s, '#5e8a3a', .07, 14000, 1); for (let i = 0; i < 2600; i++){ g.strokeStyle = rnd() > .5 ? 'rgba(140,180,80,.22)' : 'rgba(30,60,20,.2)'; g.lineWidth = 1; const x = rnd()*s, y = rnd()*s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5)*2, y - 3 - rnd()*3); g.stroke(); } }),
  interior: tex(128, (g, s) => { const grd = g.createLinearGradient(0, 0, 0, s); grd.addColorStop(0, '#fff3d9'); grd.addColorStop(.6, '#ffc987'); grd.addColorStop(1, '#a8652c'); g.fillStyle = grd; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(70,40,20,.55)'; g.fillRect(0, 0, s*.14, s); g.fillRect(s*.86, 0, s*.14, s); g.fillStyle = 'rgba(60,35,20,.5)'; g.fillRect(s*.3, s*.66, s*.4, s*.34); }, 1),
  cityMap: tex(128, (g, s) => { g.fillStyle = '#a9b0ba'; g.fillRect(0, 0, s, s); const c = s/4; for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++){ g.fillStyle = rnd() > .5 ? '#2e3a4c' : '#3a475a'; g.fillRect(x*c + 4, y*c + 6, c - 8, c - 12); } }),
  cityEmi: tex(128, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); const c = s/4; for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++){ const r = rnd(); if (r < .55) { g.fillStyle = r < .1 ? '#cfe3ff' : `rgb(255,${200 + rnd()*40|0},${130 + rnd()*60|0})`; g.fillRect(x*c + 4, y*c + 6, c - 8, c - 12); } } }),
  radial: tex(128, (g, s) => { const grd = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.5, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, s, s); }, 1, false),
};
T.radial.wrapS = T.radial.wrapT = T.interior.wrapS = T.interior.wrapT = THREE.ClampToEdgeWrapping;

/* ---------------- materials ---------------- */
const std = (o) => new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, ...o });
const M = {
  trim: std({ color: '#efebe3', map: T.render }), plinth: std({ color: '#5f5a55' }), coping: std({ color: '#cfc6b6', map: T.render }),
  door: std({ color: '#5a3a26', roughness: .6 }), gate: std({ color: '#25282d', metalness: .6, roughness: .45 }),
  pave: std({ map: T.pave, roughness: .9 }), soil: std({ map: T.soil, roughness: 1 }), asphalt: std({ map: T.asphalt, roughness: .95 }),
  kerb: std({ color: '#b9b3a8', map: T.render }), drain: std({ color: '#2f2e2b' }), stripe: std({ color: '#d8d2c2', roughness: .8 }),
  tank: std({ color: '#141414', roughness: .45 }), steel: std({ color: '#7a7f86', metalness: .7, roughness: .4 }),
  panel: std({ map: T.cells, metalness: .45, roughness: .22, envMapIntensity: 1.4 }), alu: std({ color: '#c9cdd2', metalness: .9, roughness: .35 }),
  tyre: std({ color: '#151515', roughness: .9 }), carGlass: std({ color: '#151c24', metalness: .6, roughness: .12 }),
  leaf: std({ color: '#3f6b2c', roughness: .9 }), leaf2: std({ color: '#557d33', roughness: .9 }), frond: std({ color: '#4d7a2a', roughness: .8, side: THREE.DoubleSide }),
  trunk: std({ color: '#6b5440' }), pole: std({ color: '#8d8a84', map: T.render }), wire: std({ color: '#111', roughness: .6 }),
  slab: std({ color: '#f4f1ea', map: T.render, roughness: .7 }), frame: std({ color: '#2a2d31', metalness: .6, roughness: .4 }),
  wood: std({ map: T.wood, roughness: .65 }), stone: std({ map: T.stone, roughness: .95 }), grass: std({ map: T.grass, roughness: 1 }),
  railGlass: new THREE.MeshStandardMaterial({ color: '#cfe8ef', transparent: true, opacity: .32, roughness: .05, metalness: .3, depthWrite: false }),
  hedge: std({ color: '#2f5a25', roughness: .95 }), bloom: std({ color: '#c42f7c', roughness: .8 }), leaf3: std({ color: '#6b7f2e', roughness: .9 }),
  water: std({ color: '#2aa7c9', roughness: .05, metalness: .2, emissive: '#22c4ff', emissiveIntensity: 0 }),
  city: std({ map: T.cityMap, emissiveMap: T.cityEmi, emissive: '#ffffff', emissiveIntensity: 0, roughness: .35, metalness: .4 }),
  box: std({ color: '#f1f1ef', roughness: .5 }), brand: std({ color: '#DB560D', roughness: .45, metalness: .15 }), led: new THREE.MeshBasicMaterial({ color: '#2bd46b' }),
  ao: new THREE.MeshBasicMaterial({ color: '#000', map: T.radial, transparent: true, opacity: .42, depthWrite: false }),
};
const WALLS = ['#f3f1ec', '#e6ddcf', '#dcd8d1', '#efe4d2', '#d2ccc2'].map(c => std({ color: c, map: T.render }));
const ACCENT = ['#4f5357', '#7d746a', '#3d4650', '#a8988a'].map(c => std({ color: c, map: T.render, roughness: .8 }));
const ROOFS = ['#2b2d31', '#3d4148', '#4a3a2e', '#2f3a46'].map(c => std({ color: c, map: T.roof, roughness: .7, metalness: .15 }));
const CARS = ['#c9ccd1', '#f1f1ee', '#7a1f1f', '#1f2b44'].map(c => std({ color: c, metalness: .55, roughness: .3, envMapIntensity: 1.2 }));
const glass = () => std({ color: '#1c2631', metalness: .6, roughness: .1, emissive: '#ffffff', emissiveMap: T.interior, emissiveIntensity: 0 });
const lampMat = new THREE.MeshStandardMaterial({ color: '#ddd', emissive: '#ffd59a', emissiveIntensity: 0 });
const poolMat = new THREE.MeshBasicMaterial({ color: '#ffb35c', map: T.radial, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const solarPoolMat = poolMat.clone();
const solarLamp = lampMat.clone();
const headMat = new THREE.MeshBasicMaterial({ color: '#fff1cc', map: T.radial, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
const headLamp = new THREE.MeshBasicMaterial({ color: '#fffbe8' }), tailLamp = new THREE.MeshBasicMaterial({ color: '#d1121b' });

/* ---------------- geometry buckets (merged at the end) ---------------- */
const buckets = new Map();
const tmp = new THREE.Object3D();
function put(mat, geo, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, opts = {}){
  tmp.position.set(x, y, z); tmp.rotation.set(opts.rx || 0, ry, opts.rz || 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix();
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.applyMatrix4(opts.matrix ? opts.matrix.clone().premultiply(tmp.matrix) : tmp.matrix);
  if (!buckets.has(mat)) buckets.set(mat, []);
  buckets.get(mat).push(g);
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// boxes with world-scaled UVs so textures keep a real-world size
function wbox(w, h, d, s = .25){
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++){ const k = f*4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] * s, uv.getY(k) * dims[f][1] * s); }
  return g;
}
function plane(w, d, rep){ const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI/2); if (rep){ const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)*w*rep, uv.getY(i)*d*rep); } return g; }

// hip roof over a w x d footprint, ridge along the longer side
function hipRoof(w, d, h, o = .6){
  const turn = d > w; if (turn) [w, d] = [d, w];
  const W = w/2 + o, D = d/2 + o, r = W - D;
  const A = [-r, h, 0], B = [r, h, 0], c1 = [-W, 0, -D], c2 = [W, 0, -D], c3 = [W, 0, D], c4 = [-W, 0, D];
  const faces = [[c1, c2, B, 'x'], [c1, B, A, 'x'], [c3, c4, A, 'x'], [c3, A, B, 'x'], [c2, c3, B, 'z'], [c4, c1, A, 'z']];
  const pos = [], uv = [];
  for (const [a, b, c, ax] of faces){
    let tri = [a, b, c];
    const n = new THREE.Vector3().crossVectors(new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), new THREE.Vector3(...c).sub(new THREE.Vector3(...a)));
    if (n.y < 0) tri = [a, c, b];
    for (const p of tri){ pos.push(...p); uv.push(ax === 'x' ? p[0]*.5 : p[2]*.5, (ax === 'x' ? Math.abs(p[2]) : Math.abs(p[0])) * .55); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  if (turn) g.rotateY(Math.PI/2);
  return g;
}

await new Promise(r => setTimeout(r, 0)); // yield: keep the page responsive during the build
/* ---------------- modern building kit ---------------- */
const winMats = [], plots = [], cars = [];
function shadowBlob(x, z, w, d){ put(M.ao, plane(w, d), x, .03, z); }
// local frame: x along the street, -z toward the road; f = -1 mirrors for the south side
function kit(cx, cz, f){
  const P = (x, z) => [cx + x, cz + z * f];
  const B = (mat, w, h, d, x, y0, z, geo) => { const [a, b] = P(x, z); put(mat, geo || wbox(w, h, d), a, y0 + h/2, b); };
  // window: axis 'z' sits on a front/back wall, 'x' on a side wall; bars = mullions
  const W = (g, x, z, w, h, y0, axis = 'z', bars = 0) => {
    const Z = axis === 'z', bx = (a, b) => Z ? box(a, h + b, b === .18 ? .1 : .16) : box(b === .18 ? .1 : .16, h + b, a);
    B(M.frame, 0, h + .18, 0, x, y0 - .09, z, Z ? box(w + .18, h + .18, .1) : box(.1, h + .18, w + .18));
    B(g, 0, h, 0, x, y0, z, Z ? box(w, h, .14) : box(.14, h, w));
    for (let i = 1; i <= bars; i++){ const o = -w/2 + i * w/(bars + 1); B(M.frame, 0, h, 0, Z ? x + o : x, y0, Z ? z : z + o, Z ? box(.07, h, .18) : box(.18, h, .07)); }
  };
  return { P, B, W };
}

// two storeys, cantilevered upper box, timber cladding, full-height glass, glass balcony
function villa(cx, cz, f, o){
  const { B, W } = kit(cx, cz, f), g = o.win;
  B(M.plinth, 14.3, .35, 10.3, 0, 0, 0);
  B(o.wall, 14, 3.3, 10, 0, .35, 0);
  B(M.slab, 14.5, .32, 10.5, 0, 3.65, 0);
  B(o.wall2, 11, 3.2, 9, 1.5, 3.97, -1);
  B(M.slab, 11.5, .55, 9.5, 1.5, 7.17, -1);
  B(M.wood, 3.4, 3.2, .14, -2.3, 3.97, -5.56);
  W(g, 2.3, -5.04, 6.6, 2.75, .55, 'z', 3);
  B(M.door, 1.3, 2.8, .14, -4.7, .35, -5.04);
  B(M.frame, 3.2, .16, 2, -4.7, 3.25, -6);
  W(g, 3.9, -5.56, 4.4, 1.95, 4.5, 'z', 2);
  B(M.slab, 5.4, .22, 1.4, 3.9, 3.97, -6.2);
  B(M.railGlass, 0, 1, 0, 3.9, 4.19, -6.86, box(5.4, 1, .05));
  W(g, 7.04, 0, 3, 1.7, 1.1, 'x', 1); W(g, -7.04, 1.5, 2.4, 1.7, 1.1, 'x');
  W(g, 7.04, -1, 3.4, 1.6, 4.6, 'x', 1); W(g, -4.04, -1, 2.2, 1.6, 4.6, 'x');
  for (const x of [-4, 0, 4]) W(g, x, 5.04, 2, 1.7, 1.1, 'z');
  for (const x of [-1, 4]) W(g, x, 3.54, 2.2, 1.6, 4.6, 'z');
  shadowBlob(cx, cz, 18, 14);
  return { top: 7.72, x: cx + 1.5, z: cz - f, rx: 1.5, rz: -1 };
}
// duplex: stone feature column with a tall stair window, low dark hip roof with deep eaves
function duplex(cx, cz, f, o){
  const { P, B, W } = kit(cx, cz, f), g = o.win;
  B(M.plinth, 12.3, .35, 10.3, 0, 0, 0);
  B(o.wall, 12, 6.5, 10, 0, .35, 0);
  B(M.slab, 12.3, .22, 10.3, 0, 3.5, 0);
  B(M.stone, 2.8, 7, .3, -3.5, .35, -5.13);
  W(g, -3.5, -5.3, 1, 5.3, .9, 'z');
  W(g, 2.2, -5.04, 3.8, 2.2, .85, 'z', 2); W(g, 2.2, -5.04, 3.8, 1.9, 4.3, 'z', 2);
  B(M.door, 1.2, 2.5, .14, -.9, .35, -5.04); B(M.frame, 2.6, .14, 1.5, -.9, 3.0, -5.75);
  W(g, 6.04, -1.5, 2.4, 1.7, 1.1, 'x'); W(g, 6.04, -1.5, 2.4, 1.7, 4.4, 'x'); W(g, -6.04, 1, 2, 1.6, 4.4, 'x');
  for (const x of [-3, 2.5]){ W(g, x, 5.04, 2.2, 1.7, 1.1, 'z'); W(g, x, 5.04, 2.2, 1.6, 4.4, 'z'); }
  B(M.slab, 13.8, .22, 11.8, 0, 6.85, 0);
  const [a, b] = P(0, 0); put(o.roof, hipRoof(12, 10, 1.4, .8), a, 7.07, b);
  shadowBlob(cx, cz, 16, 14);
  return { top: 8.5, x: cx, z: cz };
}
// single storey, thin flat roof floating over a deep front overhang, stone + timber
function bungalow(cx, cz, f, o){
  const { B, W } = kit(cx, cz, f), g = o.win;
  B(M.plinth, 13.3, .35, 10.3, 0, 0, 0);
  B(o.wall, 13, 3.6, 10, 0, .35, 0);
  B(M.slab, 15.2, .32, 11.8, 0, 3.95, -.5);
  B(M.frame, 15.24, .1, 11.84, 0, 3.92, -.5);
  B(M.stone, 4, 3.6, .22, 4.4, .35, -5.11);
  B(M.wood, 2.2, 3.6, .14, -5.3, .35, -5.07);
  W(g, -.6, -5.04, 5, 2.5, .75, 'z', 3);
  B(M.door, 1.2, 2.7, .14, 4.4, .35, -5.24);
  W(g, 6.54, 0, 3, 1.7, 1.1, 'x', 1); W(g, -6.54, 1, 2.6, 1.7, 1.1, 'x', 1);
  for (const x of [-4, 0, 4]) W(g, x, 5.04, 2.2, 1.7, 1.1, 'z');
  shadowBlob(cx, cz, 17, 14);
  return { top: 4.3, x: cx, z: cz };
}
// three town houses with staggered fronts and different parapet heights
function terrace(cx, cz, f, o){
  const { B, W } = kit(cx, cz, f), g = o.win;
  [[-5, 0, 6.9], [0, -.9, 7.3], [5, 0, 6.9]].forEach(([x, dz, h], k) => {
    const wall = k === 1 ? o.wall2 : o.wall;
    B(M.plinth, 5.1, .35, 10.2, x, 0, dz);
    B(wall, 4.9, h - .35, 10, x, .35, dz);
    B(M.slab, 5.1, .4, 10.2, x, h, dz);
    W(g, x + .6, dz - 5.04, 2.6, 2.2, .8, 'z', 1);
    B(M.door, 1, 2.4, .14, x - 1.5, .35, dz - 5.04);
    W(g, x, dz - 5.04, 3.2, 1.8, 4.2, 'z', 2);
    B(M.slab, 3.8, .2, 1, x, 3.75, dz - 5.5);
    B(M.railGlass, 0, .95, 0, x, 3.95, dz - 5.98, box(3.8, .95, .05));
    W(g, x, dz + 5.04, 2.4, 1.6, 1.1, 'z'); W(g, x, dz + 5.04, 2.4, 1.6, 4.2, 'z');
  });
  B(M.wood, .5, 6.5, .2, -2.5, .35, -5.2); B(M.wood, .5, 6.5, .2, 2.5, .35, -5.2);
  shadowBlob(cx, cz, 18, 14);
  return { top: 7.7, x: cx, z: cz };
}
// five-floor apartment block with a glass-railed balcony stack
function apartments(cx, cz, f, o){
  const { B, W } = kit(cx, cz, f), g = o.win, F = 3.1, N = 5;
  B(M.plinth, 14.3, .4, 12.3, 0, 0, 0);
  B(o.wall, 14, F * N, 12, 0, .4, 0);
  B(M.stone, 3, F * N + .6, .3, -5.5, .4, -6.12);
  for (let k = 0; k < N; k++){
    const y = .4 + k * F;
    B(M.slab, 14.4, .2, 12.4, 0, y + F - .1, 0);
    W(g, 1.6, -6.04, 7, 1.9, y + .7, 'z', 3);
    B(M.slab, 7.6, .18, 1.5, 1.6, y + .45, -6.75);
    B(M.railGlass, 0, 1, 0, 1.6, y + .63, -7.48, box(7.6, 1, .05));
    for (const z of [-3, 2.5]) { W(g, 7.04, z, 2.4, 1.7, y + .8, 'x'); W(g, -7.04, z, 2.4, 1.7, y + .8, 'x'); }
    for (const x of [-4, 0, 4]) W(g, x, 6.04, 2.2, 1.7, y + .8, 'z');
  }
  B(M.slab, 14.6, .6, 12.6, 0, .4 + F * N, 0);
  for (const x of [-3, 0, 3]) B(M.tank, 0, 1.6, 0, x, 1 + F * N, 3, new THREE.CylinderGeometry(.8, .8, 1.6, 20));
  shadowBlob(cx, cz, 19, 17);
  return { top: F * N + 1, x: cx, z: cz };
}

// solar panels on a tilted rack facing the road; returns nothing, adds to buckets
function panels(x0, z0, y, cols, rows, face, tilt = .24){
  const rot = new THREE.Matrix4().makeRotationX(-tilt * face), pane = box(1.05, .05, 1.75), frame = box(1.1, .045, 1.8);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++){
    const lx = x0 + c * 1.16, lz = z0 + r * 1.86 * face;
    put(M.alu, frame, lx, y - .03, lz, 0, 1, 1, 1, { matrix: rot });
    put(M.panel, pane, lx, y, lz, 0, 1, 1, 1, { matrix: rot });
  }
}
// the client's showcase: three levels, brand-orange bands, timber fins, solar canopy on the roof terrace
function solarHome(cx, cz, f, o){
  const { P, B, W } = kit(cx, cz, f), g = o.win, white = WALLS[0];
  B(M.plinth, 15.3, .35, 10.3, 0, 0, 0);
  B(white, 15, 3.4, 10, 0, .35, 0);
  B(M.brand, 15.6, .35, 10.6, 0, 3.75, 0);
  B(white, 15, 3.2, 10, 0, 4.1, 0);
  B(M.brand, 15.7, .45, 10.7, 0, 7.3, 0);
  B(solarLamp, 15.2, .06, .12, 0, 7.24, -5.36);                 // LED cove under the roof edge
  B(solarLamp, 15.2, .06, .12, 0, 3.69, -5.31);
  // ground: glass wall, entrance portal
  W(g, 1.8, -5.04, 9, 2.8, .55, 'z', 5);
  B(M.wood, 2.2, 3.4, .2, -5.6, .35, -5.12);
  B(M.door, 1.2, 2.7, .14, -5.6, .35, -5.25);
  // first floor: glass behind vertical timber fins, balcony on the left
  W(g, 2.6, -5.04, 8.6, 2.5, 4.4, 'z');
  for (let k = 0; k < 15; k++) B(M.wood, .12, 3.2, .45, -1.6 + k * .6, 4.1, -5.35);
  W(g, -5, -5.04, 3.4, 2.2, 4.5, 'z', 1);
  B(M.slab, 4.4, .2, 1.4, -5, 4.1, -5.75);
  B(M.railGlass, 0, 1, 0, -5, 4.3, -6.4, box(4.4, 1, .05));
  for (const y of [1.1, 4.5]){ W(g, 7.54, -1, 3.4, 1.8, y, 'x', 1); W(g, -7.54, 1, 2.6, 1.8, y, 'x'); for (const x of [-4.5, 0, 4.5]) W(g, x, 5.04, 2.4, 1.7, y, 'z'); }
  // roof: penthouse at the back, solar canopy over the front terrace
  B(ACCENT[0], 7, 3, 5, 3.5, 7.75, 2.5);
  W(g, 3.5, -.04, 5, 2, 8.2, 'z', 2);
  B(M.brand, 7.6, .3, 5.6, 3.5, 10.75, 2.5);
  B(M.railGlass, 0, 1, 0, 0, 7.75, -5.3, box(15.4, 1, .05));
  for (const [x, z] of [[-6.8, -4.4], [.4, -4.4], [-6.8, 1.2], [.4, 1.2]]) B(M.frame, .14, 2.6, .14, x, 7.75, z);
  B(M.frame, 7.6, .12, .12, -3.2, 10.3, -4.4); B(M.frame, 7.6, .12, .12, -3.2, 10.6, 1.2);
  const [ax, az] = P(-6.1, -4.1); panels(ax, az, 10.6, 6, 3, f);
  const [bx, bz] = P(1.3, 1.1); panels(bx, bz, 11.3, 5, 2, f);
  for (let k = 0; k < 7; k++) B(solarLamp, .16, .16, .16, -6.8 + k * 2.3, .35, -5.6);   // facade uplights
  shadowBlob(cx, cz, 19, 15);
  return { top: 11.4, x: cx, z: cz };
}

function compound(cx, cz, face, type, opts){
  const PW = 17, PD = 19, wallH = 2.1, frontZ = cz - (PD/2) * face, gap = 4.6, fw = (PW - gap)/2;
  // lawn, with a paved drive from the gate to the house
  put(M.grass, plane(PW - .4, PD - .4, .25), cx, .035, cz);
  put(M.pave, plane(gap + .4, 7, .5), cx - 4.4 + 4.4 * (type === apartments), .045, cz - 6 * face);
  const wall = opts.fence, seg = (x, z, w, d) => { put(wall, wbox(w, wallH, d), x, wallH/2, z); put(M.frame, wbox(w + .06, .14, d + .06), x, wallH + .07, z); };
  seg(cx, cz + (PD/2) * face, PW, .22);
  seg(cx - PW/2, cz, .22, PD); seg(cx + PW/2, cz, .22, PD);
  const gx = cx - 4.4 + 4.4 * (type === apartments);
  seg(cx - PW/2 + (gx - gap/2 - (cx - PW/2))/2, frontZ, gx - gap/2 - (cx - PW/2), .22);
  seg(gx + gap/2 + (cx + PW/2 - gx - gap/2)/2, frontZ, cx + PW/2 - gx - gap/2, .22);
  // sliding gate: dark frame with horizontal slats
  put(M.gate, box(gap - .1, .1, .08), gx, 2.0, frontZ); put(M.gate, box(gap - .1, .1, .08), gx, .15, frontZ);
  for (let k = 0; k < 9; k++) put(M.wood, box(gap - .2, .13, .06), gx, .35 + k * .19, frontZ);
  for (const s of [-1, 1]){ const px = gx + s * (gap/2 + .25); put(M.stone, wbox(.5, 2.4, .5), px, 1.2, frontZ); put(opts.solar ? solarLamp : lampMat, box(.2, .2, .2), px, 2.5, frontZ); }
  // hedge inside the front wall, bougainvillea spilling over it
  const hx = gx + gap/2 + (cx + PW/2 - gx - gap/2)/2, hw = cx + PW/2 - gx - gap/2 - 1;
  if (hw > 2) put(M.hedge, new RoundedBoxGeometry(hw, 1.1, .9, 2, .35), hx, .55, frontZ + .7 * face);
  for (let k = 0; k < 6; k++) put(k % 3 ? M.bloom : M.hedge, new THREE.IcosahedronGeometry(.55 + rnd() * .3, 1), cx + PW/2 - 1 - rnd() * 2.5, 1.9 + rnd() * .7, frontZ + (rnd() - .3) * .9 * face);
  const h = type(cx + (opts.dx || 0), cz + 1.5 * face, face, opts);
  if (type !== apartments && type !== terrace){
    const tx = cx + PW/2 - 1.6, tz = cz + (PD/2 - 1.6) * face;
    put(M.tank, new THREE.CylinderGeometry(.75, .75, 1.6, 20), tx, .8, tz); shadowBlob(tx, tz, 2.4, 2.4);
  }
  if (opts.car != null) parkedCar(gx, cz - (PD/2 - 3.2) * face, CARS[opts.car], Math.PI/2 + .04);
  if (opts.solar){ // solar carport
    const zc = cz - (PD/2 - 3.4) * face;
    for (const a of [-1.7, 1.7]) for (const b of [-2.6, 2.6]) put(M.frame, box(.12, 2.5, .12), gx + a, 1.25, zc + b);
    put(M.frame, box(3.8, .12, 6), gx, 2.55, zc);
    panels(gx - 1.16, zc - 2.3 * face, 2.75, 3, 3, face, .08);
  }
  if (opts.pool){ // lit pool in the front garden
    const [px, pz] = [cx + 4, cz - 6.3 * face];
    put(M.slab, wbox(6.8, .22, 3.4), px, .11, pz); put(M.water, plane(6, 2.6), px, .23, pz);
  }
  // invisible box for tap-to-focus
  const hit = new THREE.Mesh(box(PW, h.top + 1, PD)); hit.position.set(cx, (h.top + 1)/2, cz); hit.updateMatrixWorld();
  plots.push({ hit, ...h, solar: !!opts.solar, kind: opts.kind, win: opts.winRef });
  return h;
}

function carParts(paint){
  return [[paint, new RoundedBoxGeometry(4.5, .75, 1.85, 3, .24), 0, .6, 0], [M.carGlass, new RoundedBoxGeometry(2.5, .64, 1.66, 3, .26), -.25, 1.2, 0],
    ...[-1.45, 1.45].flatMap(a => [-.88, .88].map(b => { const w = new THREE.CylinderGeometry(.34, .34, .24, 16); w.rotateX(Math.PI/2); return [M.tyre, w, a, .34, b]; }))];
}
function parkedCar(x, z, paint, ry){
  const m = new THREE.Matrix4().makeRotationY(ry);
  for (const [mat, g, a, y, b] of carParts(paint)) put(mat, g, 0, 0, 0, 0, 1, 1, 1, { matrix: new THREE.Matrix4().makeTranslation(x, 0, z).multiply(m).multiply(new THREE.Matrix4().makeTranslation(a, y, b)) });
  shadowBlob(x, z, 3.4, 5.6);
}
// cars driving the estate road, headlights on at night
function drivingCar(paint, lane, dir, speed, x){
  const g = new THREE.Group();
  for (const [mat, geo, a, y, b] of carParts(paint)){ const m = new THREE.Mesh(geo, mat); m.position.set(a, y, b); g.add(m); }
  const ao = new THREE.Mesh(plane(5.6, 3.2), M.ao); ao.position.y = .04; g.add(ao);
  const beam = new THREE.Mesh(plane(9, 4.2), headMat); beam.position.set(7, .1, 0); g.add(beam);
  for (const b of [-.6, .6]){ const hl = new THREE.Mesh(box(.06, .16, .34), headLamp); hl.position.set(2.27, .7, b); g.add(hl); const tl = new THREE.Mesh(box(.06, .14, .3), tailLamp); tl.position.set(-2.27, .72, b); g.add(tl); }
  g.rotation.y = dir > 0 ? 0 : Math.PI; g.position.set(x, 0, lane);
  scene.add(g); cars.push({ g, dir, speed });
}

function palm(x, z, h = 8 + rnd()*3){
  const lean = (rnd() - .5) * .5, segs = 6; let px = x, py = 0, pz = z;
  for (let i = 0; i < segs; i++){ const t = (i + .5)/segs, nx = x + lean*t*t*2, ny = h*t; put(M.trunk, new THREE.CylinderGeometry(.2 - .05*t, .24 - .05*t, h/segs + .05, 9), nx, ny, z, 0, 1, 1, 1, { rz: -lean*.25 }); px = nx; py = h; }
  for (let i = 0; i < 13; i++){
    const g = new THREE.PlaneGeometry(.8, 3.8, 1, 6), p = g.attributes.position;
    for (let k = 0; k < p.count; k++){ const yy = p.getY(k) + 1.9; p.setZ(k, -yy*yy*.1); p.setX(k, p.getX(k) * (1 - yy/4.2)); p.setY(k, yy); }
    g.computeVertexNormals(); g.rotateX(-Math.PI/2 + .45 + rnd()*.5);
    put(M.frond, g, px, py, pz, i/13 * Math.PI*2 + rnd()*.3);
  }
  shadowBlob(px, pz, 6, 6);
}
// broad shade tree: several lumpy, flattened canopy masses in mixed greens
function broadTree(x, z, s = 1){
  put(M.trunk, new THREE.CylinderGeometry(.2*s, .34*s, 3.4*s, 8), x, 1.7*s, z);
  const leaves = [M.leaf, M.leaf2, M.leaf3];
  for (let i = 0; i < 6; i++){
    const g = new THREE.IcosahedronGeometry((1.3 + rnd()*.7)*s, 1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++){ const v = 1 + Math.sin(p.getX(k)*3.1 + i) * Math.cos(p.getZ(k)*2.7) * .14; p.setXYZ(k, p.getX(k)*v, p.getY(k)*v*.7, p.getZ(k)*v); }
    g.computeVertexNormals();
    const a = i/6 * Math.PI*2, r = i ? 1.5*s : 0;
    put(leaves[(i + Math.abs(x|0)) % 3], g, x + Math.cos(a)*r, (4 + rnd()*1.1 + (i ? 0 : .8))*s, z + Math.sin(a)*r);
  }
  shadowBlob(x, z, 8*s, 8*s);
}

await new Promise(r => setTimeout(r, 0)); // yield: keep the page responsive during the build
/* ---------------- layout: estate road, ten compounds, apartments, city beyond ---------------- */
put(M.grass, plane(900, 900, 1/5), 0, -.01, 0); // shortcut: one tiled lawn; fog hides the repeat in the distance
put(M.asphalt, plane(260, 7.4, .22), 0, .06, 0);
for (const s of [-1, 1]){
  put(M.drain, box(260, .3, .6), 0, .05, s*4.1);
  put(M.kerb, wbox(260, .22, .35), 0, .11, s*4.55);
  put(M.pave, plane(260, 1.6, .5), 0, .1, s*5.55);
}
for (let x = -126; x < 126; x += 6) put(M.stripe, box(2.6, .02, .14), x, .08, 0);

const SOLAR_X = 0, ZC = 16.2;
let solarTop = new THREE.Vector3(), wi = 0;
const NORTH = [[duplex, 'Duplex'], [bungalow, 'Bungalow'], [solarHome, 'Solar home'], [terrace, 'Terrace'], [duplex, 'Duplex']];
const SOUTH = [[villa, 'Villa'], [terrace, 'Terrace'], [duplex, 'Duplex'], [bungalow, 'Bungalow'], [villa, 'Villa']];
const PAINT = [0, 3, null, 1, 2, 3, null, 0, 1, null];
for (const [face, rows] of [[1, NORTH], [-1, SOUTH]]){
  rows.forEach(([type, kind], i) => {
    const x = -36 + i * 18, solar = face > 0 && x === SOLAR_X, k = wi;
    const win = glass(), ref = { mat: win, solar, order: wi++ };
    winMats.push(ref);
    const h = compound(x, ZC * face, face, type, {
      wall: WALLS[(i + (face > 0 ? 0 : 2)) % WALLS.length], wall2: ACCENT[(i + (face > 0 ? 1 : 0)) % ACCENT.length],
      roof: ROOFS[(i + (face > 0 ? 0 : 1)) % ROOFS.length], fence: WALLS[(i + 3) % WALLS.length],
      car: solar ? 1 : PAINT[k], win, winRef: ref, solar, kind, pool: solar,
    });
    if (solar){
      solarTop.set(h.x - 2, h.top + 1.8, h.z);
      // inverter + battery on the side wall, green status LED
      const sx = x + 7.55;
      put(M.box, box(.12, .72, .56), sx + .06, 1.9, ZC + 2.4); put(M.box, box(.3, .95, .7), sx + .15, .95, ZC + 3.4);
      put(M.led, box(.02, .06, .06), sx + .13, 2.1, ZC + 2.4);
    }
  });
}
// apartment blocks close both ends of the street
for (const [x, face, c] of [[-56, 1, 0], [56, 1, 1], [-56, -1, 2], [56, -1, 3]]){
  const win = glass(), ref = { mat: win, solar: false, order: 10 + c };
  winMats.push(ref);
  compound(x, ZC * face, face, apartments, { wall: ACCENT[c % ACCENT.length], wall2: WALLS[c], fence: WALLS[(c + 1) % WALLS.length], win, winRef: ref, kind: 'Apartments' });
}
// a second row of homes behind the back walls, so it reads as a neighbourhood
const backWin = glass(); winMats.push({ mat: backWin, solar: false, order: 15 });
[[-45, 44, villa], [-22, 45, duplex], [2, 44, bungalow], [24, 45, terrace], [46, 44, duplex], [-40, -44, duplex], [-14, -45, terrace], [12, -44, villa], [38, -45, bungalow]]
  .forEach(([x, z, type], k) => type(x, z, z > 0 ? 1 : -1, { wall: WALLS[k % 5], wall2: ACCENT[k % ACCENT.length], roof: ROOFS[k % ROOFS.length], win: backWin }));

// utility poles with cross arms, street lamps and sagging wires on the south kerb
const poleX = [-81, -63, -45, -27, -9, 9, 27, 45, 63, 81], PZ = -5.9, PH = 9;
for (const x of poleX){
  put(M.pole, new THREE.CylinderGeometry(.12, .17, PH, 10), x, PH/2, PZ);
  put(M.pole, box(.14, .14, 2.2), x, PH - .5, PZ);
  put(M.frame, box(.1, .1, 2.4), x, 6.4, PZ + 1.2);
  put(lampMat, box(.8, .12, .34), x, 6.3, PZ + 2.3);
  put(poolMat, plane(10, 10), x, .12, PZ + 4.4);
}
for (let i = 0; i < poleX.length - 1; i++) for (const dz of [-.9, 0, .9]){
  const a = new THREE.Vector3(poleX[i], PH - .45, PZ + dz), b = new THREE.Vector3(poleX[i+1], PH - .45, PZ + dz);
  const pts = []; for (let k = 0; k <= 10; k++){ const t = k/10; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t*Math.PI)*.7, 0))); }
  put(M.wire, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .022, 4));
}
// service drop from the nearest pole to the solar home (its grid connection)
{ const a = new THREE.Vector3(9, PH - .5, PZ), b = new THREE.Vector3(7.1, 3.3, 14.5); const pts = []; for (let k = 0; k <= 12; k++){ const t = k/12; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t*Math.PI)*.9, 0))); } put(M.wire, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .02, 4)); }
// trees
[[-45, 5.9], [-27, 5.9], [27, 5.9], [45, 5.9], [-72, 5.9], [72, 5.9], [-36, -5.6], [18, -5.6], [-63, -5.6], [70, -5.6], [-33, 24], [31, 24], [-4, -24.5], [21, -24]].forEach(([x, z]) => palm(x, z));
[[-54, 31], [-30, 32], [-9, 31], [12, 32], [35, 31], [57, 31], [-48, -31], [-24, -32], [0, -31], [26, -32], [50, -31], [-70, 18], [70, -18], [-72, -20], [72, 20], [-14, 56], [30, 57], [-34, -57], [24, -56]].forEach(([x, z]) => broadTree(x, z, .9 + rnd()*.6));

await new Promise(r => setTimeout(r, 0)); // yield: keep the page responsive during the build
// merge every bucket into one mesh per material
const NOSHADOW = new Set([M.ao, M.asphalt, M.grass, M.pave, M.water, M.city, poolMat, M.stripe, M.drain, M.led, M.railGlass]);
for (const [mat, geos] of buckets){
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
  mesh.castShadow = !NOSHADOW.has(mat); mesh.receiveShadow = !mat.transparent;
  if (mat.transparent) mesh.renderOrder = 2;
  mesh.matrixAutoUpdate = false; scene.add(mesh);
  geos.forEach(g => g.dispose());
}

await new Promise(r => setTimeout(r, 0)); // yield: keep the page responsive during the build
/* ---------------- surroundings: a forest belt and low hills, no buildings ---------------- */
{
  // three tree shapes, each a trunk plus a cluster of lumpy canopy masses, shaded darker underneath
  const C = new THREE.Color(), bark = new THREE.Color('#5a4030');
  function treeGeo(kind){
    const parts = [], trunk = new THREE.CylinderGeometry(.12, .22, kind === 1 ? 3.2 : 2.2, 6); trunk.translate(0, kind === 1 ? 1.6 : 1.1, 0);
    paint(trunk, () => bark); parts.push(trunk);
    const blobs = kind === 0 ? [[0, 3.2, 0, 1.6], [1.1, 2.8, .3, 1.15], [-1, 2.9, -.4, 1.2], [.2, 2.7, 1, 1.05], [-.3, 4, -.2, 1.05]]   // broad shade tree
      : kind === 1 ? [[0, 3.6, 0, 1], [0, 4.6, 0, .85], [0, 5.5, 0, .62], [.4, 3.3, .3, .8], [-.4, 3.5, -.3, .8]]                         // tall narrow tree
      : [[0, 2.5, 0, 1.3], [.9, 2.2, .5, .95], [-.8, 2.3, .4, .95], [.1, 2.3, -.9, .95]];                                                  // low bushy tree
    const base = new THREE.Color(['#3f6b2a', '#4a7a33', '#56782e'][kind]);
    for (const [x, y, z, r] of blobs){
      const g = new THREE.IcosahedronGeometry(r, 1), pa = g.attributes.position;
      for (let k = 0; k < pa.count; k++){ const X = pa.getX(k), Y = pa.getY(k), Z = pa.getZ(k), v = 1 + Math.sin(X*4.1 + Z*2.3) * Math.cos(Y*3.7 + X) * .16 + Math.sin(Z*6 + Y*5) * .06; pa.setXYZ(k, X*v, Y*v*.82, Z*v); }
      g.translate(x, y, z);
      paint(g, (yy) => C.copy(base).multiplyScalar(.55 + .6 * Math.min(1, Math.max(0, (yy - y + r) / (2 * r)))));
      parts.push(g);
    }
    const m = mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g), false); m.computeVertexNormals(); return m;
  }
  function paint(g, f){ const pa = g.attributes.position, col = new Float32Array(pa.count * 3); for (let k = 0; k < pa.count; k++){ const c = f(pa.getY(k)); col.set([c.r, c.g, c.b], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const treeMat = std({ vertexColors: true, roughness: .9 }), N = small() ? 200 : 320;
  const meshes = [0, 1, 2].map(k => new THREE.InstancedMesh(treeGeo(k), treeMat, N)), count = [0, 0, 0];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  for (let i = 0; i < (small() ? 800 : 1250); i++){
    const a = rnd() * Math.PI * 2, r = 80 + Math.pow(rnd(), .7) * 125, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (Math.abs(x) < 72 && Math.abs(z) < 64) continue;
    const k = rnd() < .5 ? 0 : rnd() < .6 ? 1 : 2; if (count[k] >= N) continue;
    const s = 1.6 + rnd() * 1.4;
    sc.set(s * (.85 + rnd() * .3), s * (.85 + rnd() * .35), s * (.85 + rnd() * .3)); ps.set(x, 0, z);
    meshes[k].setMatrixAt(count[k], m4.compose(ps, q.setFromAxisAngle(up, rnd() * 6), sc));
    meshes[k].setColorAt(count[k]++, tint.setHSL(.24 + rnd() * .08, .35 + rnd() * .2, .42 + rnd() * .2)); // per-tree hue so the belt isn't one flat green
  }
  meshes.forEach((m, k) => { m.count = count[k]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = false; scene.add(m); });
  // low hills on the horizon so the land never ends in a hard edge
  const hills = new THREE.CylinderGeometry(300, 300, 1, 160, 1, true), hp = hills.attributes.position;
  for (let i = 0; i < hp.count; i++){ if (hp.getY(i) > 0){ const a = Math.atan2(hp.getX(i), hp.getZ(i)); hp.setY(i, 14 + Math.sin(a * 3) * 7 + Math.sin(a * 7 + 1) * 4 + Math.sin(a * 13) * 2); } else hp.setY(i, -1); }
  hills.computeVertexNormals();
  scene.add(new THREE.Mesh(hills, std({ color: '#4d6a3a', side: THREE.BackSide, roughness: 1 })));
}

await new Promise(r => setTimeout(r, 0)); // yield: keep the page responsive during the build
/* ---------------- sky, stars, moon, lights ---------------- */
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: 0 } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform float glow; varying vec3 p; void main(){ float t = pow(clamp(p.y*1.6,0.,1.), .6); vec3 c = mix(hor, top, t); c += vec3(.55,.32,.14) * glow * pow(1. - clamp(p.y*5.,0.,1.), 2.5); gl_FragColor = vec4(c, 1.); }',
})));
const starGeo = new THREE.BufferGeometry(), sp = [];
for (let i = 0; i < 700; i++){ const a = rnd()*Math.PI*2, e = .12 + rnd()*1.3; sp.push(Math.cos(a)*Math.cos(e)*380, Math.sin(e)*380, Math.sin(a)*Math.cos(e)*380); }
starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#fff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
scene.add(stars);
const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.radial, color: '#dfe7ff', transparent: true, opacity: 0, fog: false, depthWrite: false }));
moon.scale.set(34, 34, 1); moon.position.set(-170, 95, 330); scene.add(moon);

const hemi = new THREE.HemisphereLight(); scene.add(hemi);
const sun = new THREE.DirectionalLight(); sun.castShadow = true;
const sm = small() ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 55, bottom: -55, near: 10, far: 260 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const porch = new THREE.PointLight('#ffb867', 0, 26, 1.6); porch.position.set(SOLAR_X - 4.7, 3, ZC - 5.5); scene.add(porch);
const solarPool = new THREE.Mesh(plane(22, 16), solarPoolMat); solarPool.position.set(SOLAR_X, .12, ZC - 3);
// traffic: two cars each way, spaced out
[[CARS[1], -1.8, 1, 9, -70], [CARS[2], 1.8, -1, 8, 40], [CARS[3], -1.8, 1, 10, 30], [CARS[0], 1.8, -1, 8.5, -60]].forEach(a => drivingCar(...a)); solarPool.renderOrder = 3; scene.add(solarPool);

const DAY = { top: '#5f97d6', hor: '#efe5d3', fog: '#e8e0d0', hemiS: '#cfe2f7', hemiG: '#b58d63', hemiI: 1.15, sun: '#fff0d6', sunI: 3.1, sunPos: [45, 70, 28], env: .55, exp: 1.0 };
const NIGHT = { top: '#030817', hor: '#1a2a52', fog: '#0f1a38', hemiS: '#4a64a8', hemiG: '#1a2038', hemiI: 1.0, sun: '#a9c0ff', sunI: .9, sunPos: [-40, 60, -24], env: .12, exp: 1.12 };
const cA = new THREE.Color(), cB = new THREE.Color(), V = new THREE.Vector3();
scene.fog = new THREE.Fog('#e8e0d0', 85, 230);

/* ---------------- state + transitions ---------------- */
const st = { night: 1, grid: 1 };
const cur = { night: 1, lamp: 1, city: 1 };
winMats.forEach(w => w.level = 1);
let cutAt = -1, dirty = true, shadowDirty = true;
function setState(s){
  const prevGrid = st.grid;
  Object.assign(st, s);
  if (prevGrid && !st.grid) cutAt = performance.now();
  if (!prevGrid && st.grid) cutAt = -1;
  dirty = true;
}
addEventListener('hero:state', e => setState(e.detail));
if (window.__heroState) setState(window.__heroState);

function apply(dt, now){
  const k = RM ? 1 : 1 - Math.exp(-dt * 3.2);
  const before = cur.night;
  cur.night += (st.night - cur.night) * k; if (Math.abs(st.night - cur.night) < .001) cur.night = st.night;
  const n = cur.night, moving = before !== n;
  // per-house lights: cut one after another for a believable outage
  let anim = moving;
  for (const w of winMats){
    const target = w.solar ? 1 : (cutAt > 0 ? ((now - cutAt) > w.order * 70 ? 0 : 1) : st.grid);
    const prev = w.level; w.level += (target - w.level) * (RM ? 1 : Math.min(1, dt * 9));
    if (Math.abs(target - w.level) < .002) w.level = target; if (w.level !== prev) anim = true;
    w.mat.emissiveIntensity = n * w.level * (w.solar ? 2.6 : 2.1);
  }
  // street lamps flicker, then die
  let lamp = st.grid;
  if (!st.grid && cutAt > 0 && now - cutAt < 420 && !RM) { lamp = Math.random() > .5 ? 1 : .15; anim = true; }
  cur.lamp += (lamp - cur.lamp) * (RM ? 1 : Math.min(1, dt * 14));
  lampMat.emissiveIntensity = n * cur.lamp * 4; poolMat.opacity = n * cur.lamp * .5;
  solarPoolMat.opacity = n * .55; porch.intensity = n * 28; solarLamp.emissiveIntensity = n * 4;
  M.water.emissiveIntensity = .15 + n * .9; headMat.opacity = n * .55;
  // the city glow on the horizon fades more slowly, and never fully
  const cityT = st.grid ? 1 : .12, pc = cur.city; cur.city += (cityT - cur.city) * (RM ? 1 : Math.min(1, dt * .8));
  if (Math.abs(cityT - cur.city) < .002) cur.city = cityT; if (cur.city !== pc) anim = true;
  skyU.glow.value = n * cur.city;
  if (moving || dirty){
    skyU.top.value.copy(cA.set(DAY.top)).lerp(cB.set(NIGHT.top), n);
    skyU.hor.value.copy(cA.set(DAY.hor)).lerp(cB.set(NIGHT.hor), n);
    scene.fog.color.copy(cA.set(DAY.fog)).lerp(cB.set(NIGHT.fog), n);
    hemi.color.copy(cA.set(DAY.hemiS)).lerp(cB.set(NIGHT.hemiS), n);
    hemi.groundColor.copy(cA.set(DAY.hemiG)).lerp(cB.set(NIGHT.hemiG), n);
    hemi.intensity = THREE.MathUtils.lerp(DAY.hemiI, NIGHT.hemiI, n);
    sun.color.copy(cA.set(DAY.sun)).lerp(cB.set(NIGHT.sun), n);
    sun.intensity = THREE.MathUtils.lerp(DAY.sunI, NIGHT.sunI, n);
    // swing the light from sun to moon, through the sky rather than the ground
    const a = new THREE.Vector3(...DAY.sunPos), b = new THREE.Vector3(...NIGHT.sunPos);
    V.lerpVectors(a, b, n); V.y += Math.sin(n * Math.PI) * 30; sun.position.copy(V);
    scene.environmentIntensity = THREE.MathUtils.lerp(DAY.env, NIGHT.env, n);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(DAY.exp, NIGHT.exp, n);
    stars.material.opacity = Math.max(0, n * 1.2 - .2); moon.material.opacity = n * .95;
    shadowDirty = true;
  }
  return anim;
}

/* ---------------- camera, drag to look around ---------------- */
const home = new THREE.Vector3(SOLAR_X, 3, ZC - 2), target = home.clone(), focus = home.clone();
let picked = null;
const cam = { az: -.5, pol: .9, r: 96, vaz: 0 };
const goal = { pol: 1.2, r: 74 }; // ~20° down: horizon and sky stay in frame
let dragging = false, lastX = 0, lastY = 0, downX = 0, downY = 0, lastInteract = -1e9, usedDrag = false;
canvas.addEventListener('pointerdown', e => { dragging = true; lastX = downX = e.clientX; lastY = downY = e.clientY; cam.vaz = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('grabbing'); });
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
  cam.vaz = -dx * .0055; cam.az += cam.vaz;
  if (e.pointerType !== 'touch') goal.pol = THREE.MathUtils.clamp(goal.pol - dy * .004, .8, 1.3);
  lastInteract = performance.now(); dirty = true;
  if (!usedDrag && Math.abs(dx) > 2){ usedDrag = true; hint?.classList.add('gone'); }
});
const end = () => { dragging = false; canvas.classList.remove('grabbing'); };
// tap a house: the camera glides to it and a label says how it is powered
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e){
  const r = canvas.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(plots.map(p => p.hit))[0];
  picked = hit ? plots.find(p => p.hit === hit.object) : null;
  if (picked?.solar) picked = null;
  focus.copy(picked ? new THREE.Vector3(picked.x, 3, picked.z) : home);
  lastInteract = performance.now(); dirty = true;
  houseTag.classList.toggle('show', !!picked);
}
canvas.addEventListener('pointerup', e => { const moved = Math.hypot(e.clientX - downX, e.clientY - downY); end(); if (moved < 6) pick(e); }); canvas.addEventListener('pointercancel', end);
canvas.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight'){ cam.vaz = (e.key === 'ArrowLeft' ? 1 : -1) * .06; lastInteract = performance.now(); dirty = true; e.preventDefault(); } });

let copyBottom = 0;
function frameCamera(){
  const w = hero.clientWidth, h = hero.clientHeight;
  const last = hero.querySelector('.hero-copy')?.lastElementChild;
  copyBottom = w < 900 && last ? last.getBoundingClientRect().bottom - hero.getBoundingClientRect().top : 0;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  goal.r = w < 600 ? 104 : w < 900 ? 90 : 74;
  scene.fog.near = goal.r + 40; scene.fog.far = goal.r + 330;
  // composition: push the street right on desktop (copy sits left), down on phones (copy sits on top)
  if (w >= 900) camera.setViewOffset(w, h, -w * .17, -h * .02, w, h);
  else camera.setViewOffset(w, h, 0, -h * .19, w, h);
  camera.updateProjectionMatrix(); dirty = true;
}
new ResizeObserver(frameCamera).observe(hero);
document.fonts?.ready.then(frameCamera); // web fonts change the text height

/* ---------------- loop: render only when something changes and the hero is visible ---------------- */
let visible = true, last = performance.now();
const fs = { n: 0, t: 0 }; // frame-time sampler for adaptive resolution
let scrollingUntil = 0;
addEventListener('scroll', () => { scrollingUntil = performance.now() + 150; }, { passive: true });
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible){ last = performance.now(); dirty = true; } }, { threshold: 0 }).observe(hero);
const tagPos = new THREE.Vector3();
function tick(now){
  requestAnimationFrame(tick);
  if (!visible || document.hidden) return;
  if (now < scrollingUntil && !dragging){ last = now; return; } // page scroll gets the whole frame
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  let anim = apply(dt, now);
  // idle drift, inertia after a drag, intro dolly
  if (!dragging){
    if (Math.abs(cam.vaz) > 1e-4){ cam.az += cam.vaz; cam.vaz *= .92; anim = true; }
    else if (!RM && !lite && now - lastInteract > 5000){ cam.az += dt * .035; anim = true; }
  }
  const kk = RM ? 1 : 1 - Math.exp(-dt * 2.4);
  if (Math.abs(goal.r - cam.r) > .01 || Math.abs(goal.pol - cam.pol) > .0005){ cam.r += (goal.r - cam.r) * kk; cam.pol += (goal.pol - cam.pol) * kk; anim = true; }
  if (target.distanceToSquared(focus) > 1e-4){ target.lerp(focus, RM ? 1 : kk); anim = true; }
  if (!RM && !lite) for (const c of cars){ c.g.position.x += c.dir * c.speed * dt; if (Math.abs(c.g.position.x) > 120) c.g.position.x = -c.dir * 120; anim = true; }
  if (!anim && !dirty) return;
  if (anim){ fs.t += dt; if (++fs.n === 60){ if (fs.t / 60 > 1/48){ if (PR > .8){ PR = Math.max(.8, PR - .2); renderer.setPixelRatio(PR); frameCamera(); } else lite = true; } fs.n = 0; fs.t = 0; } }
  camera.position.set(target.x + cam.r * Math.sin(cam.pol) * Math.sin(cam.az), target.y + cam.r * Math.cos(cam.pol), target.z - cam.r * Math.sin(cam.pol) * Math.cos(cam.az));
  camera.lookAt(target);
  if (shadowDirty){ renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  renderer.render(scene, camera);
  dirty = false;
  // pin the label above the solar roof
  tagPos.copy(solarTop).project(camera);
  const x = (tagPos.x * .5 + .5) * hero.clientWidth, y = Math.max((-tagPos.y * .5 + .5) * hero.clientHeight, copyBottom + tag.offsetHeight + 14); // never over the hero text/buttons
  tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
  tag.classList.toggle('hidden', tagPos.z > 1);
  // speech bubble from the first visible dark neighbour next to the solar home
  if (st.grid){ talkHouse = null; talkUntil = 0; }
  else if (!talkUntil){
    const vis = p => (tagPos.set(p.x, p.top + 1, p.z).project(camera), tagPos.z < 1 && tagPos.x > -1.25 && tagPos.x < (hero.clientWidth < 900 ? -.3 : .9) && tagPos.y > -.5 && tagPos.y < .75);
    // nearest dark house to the solar home, preferring one that is on screen; never none
    const dark = plots.filter(p => !p.solar && p.kind !== 'Apartments' && p.win.level < .3)
      .sort((a, b) => Math.hypot(a.x - SOLAR_X, a.z - ZC) - Math.hypot(b.x - SOLAR_X, b.z - ZC));
    // phones: the house left of the solar home on screen (+x, the camera faces the street from the road) (the bubble opens rightward from the screen edge)
    talkHouse = (hero.clientWidth < 900 && dark.find(p => p.z > 0 && p.x === SOLAR_X + 18)) || dark.find(vis) || dark[0] || null;
    if (talkHouse) talkUntil = now + 7000;
  }
  const talking = !!talkHouse && now < talkUntil;
  if (talking){
    tagPos.set(talkHouse.x, talkHouse.top + 1, talkHouse.z).project(camera);
    const W = hero.clientWidth, ph = W < 900;
    // phones: fixed spot over the dark houses on the left, clear of the solar home; desktop: follow the house
    const bx = ph ? 14 : Math.min(Math.max((tagPos.x * .5 + .5) * W, 12), W - talk.offsetWidth - 12);
    // keep it in the band between the copy and the dock (phones), or the visible scene (desktop)
    const H = hero.clientHeight, by = ph ? Math.min(Math.max(H * .6, y + talk.offsetHeight + 12), H - 200) : Math.min(Math.max((-tagPos.y * .5 + .5) * H, H * .22), H - 140); // phones: under the solar tag (y = its bottom)
    talk.style.transform = `translate(${bx}px, ${by}px) translate(0, -100%)`;
    anim = true;
  }
  if (talk.classList.contains('show') !== talking) talk.classList.toggle('show', talking);
  if (picked){
    tagPos.set(picked.x, picked.top + 2, picked.z).project(camera);
    houseTag.style.transform = `translate(${(tagPos.x * .5 + .5) * hero.clientWidth}px, ${(-tagPos.y * .5 + .5) * hero.clientHeight}px) translate(-50%, -100%)`;
    const on = !picked.win || picked.win.level > .5;
    const txt = `${picked.kind} · ${on ? 'NEPA light on' : 'no light'}`;
    if (houseTag.dataset.t !== txt){ houseTag.dataset.t = txt; houseTag.lastChild.textContent = txt; houseTag.classList.toggle('dark', !on); }
  }
}
frameCamera();
apply(1, performance.now());
renderer.compile(scene, camera);
// compile shaders off the main thread where the GPU driver allows it, so the first frame doesn't freeze the page
try { await renderer.compileAsync(scene, camera); } catch (e) {}
requestAnimationFrame(now => { last = now; tick(now); hero.classList.add('ready'); performance.mark('hero3d-ready'); });
