// Power section: a solar home in its compound, built from code (no model files). Loaded only when the section is near.
// Adapted from the scene made for the Atlantic Experiences mock-up.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // same scene every visit
const lerp = (a, b, t) => a + (b - a) * t;
const C = c => new THREE.Color(c);

function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function noise(g, w, h, base, spread, n = 4000) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = (rnd() - .5) * spread; g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
}
// a wall with a grid of windows, plus a matching glow map for night
function facade(cols, rows, wall, { litShare = .8, frame = '#2d2824' } = {}) {
  const W = 128 * cols, H = 160 * rows, lit = [];
  for (let i = 0; i < cols * rows; i++) lit.push(rnd() < litShare ? .6 + rnd() * .4 : 0);
  const each = fn => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fn(c * 128, r * 160, lit[r * cols + c]); };
  const map = tex(W, H, g => {
    noise(g, W, H, wall, .05, W * H / 60);
    g.fillStyle = 'rgba(0,0,0,.07)'; for (let r = 1; r < rows; r++) g.fillRect(0, r * 160 - 4, W, 8);
    each((x, y) => {
      g.fillStyle = frame; g.fillRect(x + 22, y + 30, 84, 104);
      const gl = g.createLinearGradient(x, y + 34, x + 80, y + 130); gl.addColorStop(0, '#5b6f80'); gl.addColorStop(1, '#1f2a33');
      g.fillStyle = gl; g.fillRect(x + 26, y + 34, 76, 96);
      g.fillStyle = frame; g.fillRect(x + 62, y + 34, 4, 96);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 18, y + 134, 92, 6); // sill shadow
    });
  });
  const glow = tex(W, H, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    each((x, y, l) => {
      if (!l) return;
      const gl = g.createLinearGradient(0, y + 34, 0, y + 130); gl.addColorStop(0, `rgba(255,196,120,${l})`); gl.addColorStop(1, `rgba(255,222,165,${l * .85})`);
      g.fillStyle = gl; g.fillRect(x + 26, y + 34, 76, 96); g.fillStyle = '#000'; g.fillRect(x + 62, y + 34, 4, 96);
    });
  });
  return { map, glow };
}

export function init(stage, state) {
  const canvas = stage.querySelector('canvas');
  const small = innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.25 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 90, 190);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 400);

  /* materials */
  const M = o => new THREE.MeshStandardMaterial({ roughness: .9, ...o });
  const mat = {
    render: M({ color: '#ece3d4' }), coping: M({ color: '#cfc3b0' }), concrete: M({ color: '#b9b4ab' }),
    dark: M({ color: '#26231f', roughness: .6 }), metal: M({ color: '#9aa1a8', metalness: .6, roughness: .4 }),
    black: M({ color: '#151515', roughness: .5, metalness: .3 }), glass: M({ color: '#9fc3d6', roughness: .1, metalness: .2, transparent: true, opacity: .32 }),
    tyre: M({ color: '#141414', roughness: .8 }), trunk: M({ color: '#6b5640' }), palm: M({ color: '#4b6b34', side: THREE.DoubleSide, flatShading: true }),
    leaf: [M({ color: '#4d6a39' }), M({ color: '#5e7a42' }), M({ color: '#3f5a30' })],
    wire: new THREE.LineBasicMaterial({ color: 0x1b1b1b }),
    wood: M({ map: tex(256, 256, (g, w, h) => { g.fillStyle = '#7a5537'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = `rgba(0,0,0,${.15 + rnd() * .2})`; g.fillRect(x, 0, 4, h); g.fillStyle = `rgba(255,220,180,${rnd() * .08})`; g.fillRect(x + 5, 0, 9, h); } }, [3, 3]) }),
    lampOn: new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffd59a', emissiveIntensity: 0 }),
    led: new THREE.MeshStandardMaterial({ color: '#103b1a', emissive: '#47ff7a', emissiveIntensity: 1.6 })
  };
  const nightMats = [], gridMats = []; // window glow that follows night (battery-backed) / night and the grid
  const box = (w, h, d, m, x, y, z, parent = scene, cast = true) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z);
    o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
  };
  const cyl = (r1, r2, h, m, x, y, z, parent = scene, seg = 14) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m); o.position.set(x, y + h / 2, z);
    o.castShadow = o.receiveShadow = true; parent.add(o); return o;
  };
  const line = (pts, m = mat.wire) => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), m); scene.add(l); return l; };
  const sag = (a, b, s, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const p = a.clone().lerp(b, t); p.y -= s * 4 * t * (1 - t); return p; });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ground: verge, compound paving, road, kerbs */
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M({ map: tex(256, 256, (g, w, h) => noise(g, w, h, '#7f8a58', .12, 9000), [60, 60]) }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const plane = (w, d, m, x, z, y = .02) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); p.receiveShadow = true; scene.add(p); return p; };
  plane(30, 24, M({ map: tex(256, 256, (g, w, h) => { noise(g, w, h, '#c9bfae', .06, 3000); g.strokeStyle = 'rgba(80,70,60,.25)'; g.lineWidth = 2; for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 16 : 0; x < w; x += 32) g.strokeRect(x, y, 32, 16); }, [10, 8]) }), 0, 0);
  const road = tex(512, 128, (g, w, h) => { noise(g, w, h, '#3b3b3d', .1, 6000); g.fillStyle = '#e8e4da'; for (let x = 0; x < w; x += 128) g.fillRect(x, 61, 70, 6); g.fillRect(0, 6, w, 4); g.fillRect(0, h - 10, w, 4); }, [24, 1]);
  plane(400, 7.5, M({ map: road, roughness: .95 }), 0, 17.6, .03);
  box(400, .18, 1.8, mat.concrete, 0, 0, 13, scene, false); box(400, .18, 1.8, mat.concrete, 0, 0, 22.2, scene, false);

  /* compound wall with pillars, coping, electric fence; sliding gate and gatehouse */
  const wallSeg = (x1, z1, x2, z2) => {
    const len = Math.hypot(x2 - x1, z2 - z1), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, along = x1 === x2;
    box(along ? .3 : len, 2.4, along ? len : .3, mat.render, cx, 0, cz); box(along ? .42 : len, .12, along ? len : .42, mat.coping, cx, 2.4, cz);
    const n = Math.max(1, Math.round(len / 4));
    for (let i = 0; i <= n; i++) {
      const x = lerp(x1, x2, i / n), z = lerp(z1, z2, i / n);
      box(.55, 2.7, .55, mat.coping, x, 0, z); cyl(.03, .03, .7, mat.black, x, 2.7, z, scene, 5);
    }
    for (const hgt of [2.95, 3.15, 3.35]) line([V(x1, hgt, z1), V(x2, hgt, z2)], new THREE.LineBasicMaterial({ color: 0x8a8a8a }));
  };
  wallSeg(-15, -12, 15, -12); wallSeg(-15, -12, -15, 12); wallSeg(15, -12, 15, 12); wallSeg(-15, 12, 4.6, 12); wallSeg(10.4, 12, 15, 12);
  const gate = new THREE.Group(); scene.add(gate);
  box(5.8, .12, .1, mat.black, 7.5, .2, 12, gate); box(5.8, .12, .1, mat.black, 7.5, 2.3, 12, gate);
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(.06, 2.1, .06), mat.black, 30); bars.castShadow = true;
  for (let i = 0; i < 30; i++) bars.setMatrixAt(i, new THREE.Matrix4().makeTranslation(4.7 + i * .193, 1.3, 12)); gate.add(bars);
  const gh = facade(2, 1, '#e7dccb', { litShare: 1 });
  const ghMat = M({ map: gh.map, emissiveMap: gh.glow, emissive: '#ffffff', emissiveIntensity: 0 }); nightMats.push(ghMat);
  box(2.6, 2.7, 2.6, [ghMat, ghMat, mat.render, mat.render, ghMat, ghMat], 12.6, 0, 9.6); box(3.2, .18, 3.2, mat.coping, 12.6, 2.7, 9.6);

  /* the solar home: two floors, balcony, wood-clad side wing, parapet, tank, solar array */
  const B = { x: -2.5, z: -3.5, w: 12, d: 10, fh: 3.4, floors: 2 }; const BH = B.fh * B.floors, front = B.z + B.d / 2;
  const fF = facade(5, 2, '#f2ece2', { litShare: 1, frame: '#3a2f28' }), fS = facade(4, 2, '#e9e1d4', { litShare: 1, frame: '#3a2f28' });
  const mF = M({ map: fF.map, emissiveMap: fF.glow, emissive: '#ffffff', emissiveIntensity: 0 }), mS = M({ map: fS.map, emissiveMap: fS.glow, emissive: '#ffffff', emissiveIntensity: 0 });
  nightMats.push(mF, mS);
  box(B.w, BH, B.d, [mS, mS, mat.coping, mat.coping, mF, mF], B.x, 0, B.z);
  box(B.w + .3, .5, B.d + .3, mat.dark, B.x, 0, B.z); // plinth
  for (const side of [-1, 1]) box(.3, .9, B.d, mat.render, B.x + side * (B.w / 2 - .15), BH, B.z);
  for (const side of [-1, 1]) box(B.w, .9, .3, mat.render, B.x, BH, B.z + side * (B.d / 2 - .15));
  for (let f = 1; f < B.floors; f++) { // balconies with glass rails
    const y = f * B.fh; box(B.w + .4, .22, 1.7, mat.coping, B.x, y - .22, front + .85);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(B.w + .4, 1.05), mat.glass); g.position.set(B.x, y + .5, front + 1.68); scene.add(g);
    box(B.w + .4, .06, .08, mat.metal, B.x, y + 1.02, front + 1.68, scene, false);
    for (let i = 0; i < 2; i++) box(.7, .55, .35, mat.metal, B.x - 3.5 + i * 7, y, front + 1.2); // AC condensers
  }
  box(4.5, .25, 2.6, mat.coping, B.x + 2.5, 2.9, front + 1.3); // entrance canopy
  box(3.2, BH * .5, 6, mat.wood, B.x + B.w / 2 + 1.6, 0, B.z - 1.5); // timber-clad side wing
  box(3.6, .25, 6.4, mat.coping, B.x + B.w / 2 + 1.6, BH * .5, B.z - 1.5);
  box(B.w + .6, .18, .5, M({ color: '#DB560D' }), B.x, B.fh - .3, front + .25, scene, false); // brand band
  const tankStand = box(2.2, .9, 2.2, mat.dark, B.x - 5.5, BH, B.z - 3); cyl(.95, .95, 2, mat.black, B.x - 5.5, BH + .9, B.z - 3, scene, 24);
  const pTex = tex(192, 384, (g, w, h) => { // monocrystalline module: blue cells, bright busbars, silver frame, sky sheen
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3d6db0'); gr.addColorStop(1, '#1a3360'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(225,235,250,.75)'; g.lineWidth = 3; for (let x = 0; x <= w; x += w / 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const sh = g.createLinearGradient(0, h * .2, w, h * .55); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(.5, 'rgba(210,228,255,.28)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e4e8ee'; g.lineWidth = 12; g.strokeRect(0, 0, w, h);
  });
  // low metalness: the scene has no environment map, so a metallic panel would render near-black
  const panelMat = new THREE.MeshStandardMaterial({ map: pTex, roughness: .3, metalness: .05, emissiveMap: pTex, emissive: '#7f9fd0', emissiveIntensity: .08 });
  const PW = 1.13, PD = 2.28, TILT = .22; // real 1.1 × 2.3 m modules, tilted toward the viewer
  const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(PW, .06, PD), [mat.metal, mat.metal, panelMat, mat.metal, mat.metal, mat.metal], 24);
  panels.castShadow = true; panels.receiveShadow = true;
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, 1, .07), mat.metal, 48);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(8 * 1.2, .08, .08), mat.metal, 6);
  const tiltQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, 0, 0)), one = V(1, 1, 1), lift = 1.25, rise = Math.sin(TILT) * PD / 2;
  let pi = 0;
  for (let r = 0; r < 3; r++) {
    const z = B.z - 3.3 + r * 2.9, x0 = B.x - 4.2;
    for (let c = 0; c < 8; c++) {
      const x = x0 + c * 1.2;
      panels.setMatrixAt(pi, new THREE.Matrix4().compose(V(x, BH + lift, z), tiltQ, one));
      const fh = lift - rise, bh = lift + rise; // front legs short, back legs tall
      legs.setMatrixAt(pi * 2, new THREE.Matrix4().compose(V(x, BH + fh / 2, z + 1), new THREE.Quaternion(), V(1, fh, 1)));
      legs.setMatrixAt(pi * 2 + 1, new THREE.Matrix4().compose(V(x, BH + bh / 2, z - 1), new THREE.Quaternion(), V(1, bh, 1)));
      pi++;
    }
    const xm = x0 + 3.5 * 1.2;
    rails.setMatrixAt(r * 2, new THREE.Matrix4().makeTranslation(xm, BH + lift - rise - .06, z + 1));
    rails.setMatrixAt(r * 2 + 1, new THREE.Matrix4().makeTranslation(xm, BH + lift + rise - .06, z - 1));
  }
  scene.add(panels, legs, rails);
  // inverter + battery cabinet at the foot of the stair core
  const cabX = B.x + B.w / 2 + 1.1, cabZ = B.z + .7;
  box(.9, 1.7, .45, M({ color: '#d9dcdf', roughness: .5 }), cabX, 0, cabZ); box(.25, .06, .02, mat.led, cabX, 1.35, cabZ + .23, scene, false);
  box(.8, 1.2, .5, M({ color: '#f1f1ef', roughness: .45 }), cabX + 1.05, 0, cabZ); for (let i = 0; i < 4; i++) box(.06, .06, .02, mat.led, cabX + .85 + i * .13, .95, cabZ + .26, scene, false);

  /* cars: extruded side profiles, tinted glass, wheels */
  const prof = (pts, depth, m, bevel = .07) => {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); g.translate(0, 0, -depth / 2);
    const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o;
  };
  const aoMat = new THREE.MeshBasicMaterial({ map: tex(128, 64, g => { const r = g.createRadialGradient(64, 32, 4, 64, 32, 64); r.addColorStop(0, "rgba(0,0,0,.55)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.setTransform(1, 0, 0, .5, 0, 16); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false });
  const tint = M({ color: '#1a2026', roughness: .15, metalness: .5 });
  const car = (color, x, z, ry, suv) => {
    const g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color, roughness: .32, metalness: .55 });
    const h = suv ? .15 : 0;
    g.add(prof([[-2.3, .32], [2.3, .32], [2.38, .72 + h], [2.15, .98 + h], [.85, 1.08 + h], [-2.15, 1.1 + h], [-2.32, .95 + h]], 1.7, paint));
    g.add(prof([[.85, 1.06 + h], [.1, 1.62 + h * 2], [-1.75, 1.64 + h * 2], [-2.12, 1.08 + h]], 1.56, tint, .05));
    for (const wx of [-1.45, 1.45]) for (const wz of [-.86, .86]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.37, .37, .26, 18), mat.tyre); w.rotation.x = Math.PI / 2; w.position.set(wx, .37, wz); w.castShadow = true; g.add(w); }
    for (const wz of [-.6, .6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.06, .12, .32), M({ color: '#f4f1e8', emissive: '#fff', emissiveIntensity: .1 })); l.position.set(2.4, .8 + h, wz); g.add(l); const t = new THREE.Mesh(new THREE.BoxGeometry(.06, .12, .36), M({ color: '#7a1010', emissive: '#ff2a1a', emissiveIntensity: .25 })); t.position.set(-2.38, .85 + h, wz); g.add(t); }
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), aoMat); ao.rotation.x = -Math.PI / 2; ao.position.y = .05; g.add(ao);
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  };
  car('#f2f1ee', -9.5, 6.8, Math.PI / 2, true); car('#18191c', -5.6, 6.8, Math.PI / 2, false);
  car('#6d1c1c', 7.4, 6, Math.PI / 2 + .35, false); car('#d9d6cf', -22, 15.7, 0, false); car('#2a3442', 26, 19.4, Math.PI, true);

  /* trees and palms */
  const tree = (x, z, s = 1) => {
    cyl(.16 * s, .22 * s, 2.2 * s, mat.trunk, x, 0, z, scene, 7);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry((1.2 + rnd() * .5) * s, 3), mat.leaf[i % 3]);
      f.position.set(x + (rnd() - .5) * 1.4 * s, (2.6 + rnd() * 1.2) * s, z + (rnd() - .5) * 1.4 * s); f.castShadow = f.receiveShadow = true; scene.add(f);
    }
  };
  const frond = new THREE.PlaneGeometry(3.2, .7); frond.translate(1.6, 0, 0);
  const palm = (x, z, h = 7) => {
    const pts = [V(x, 0, z), V(x + .3, h * .5, z + .2), V(x + .5, h, z + .3)];
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .2, 7), mat.trunk); t.castShadow = true; scene.add(t);
    for (let i = 0; i < 9; i++) {
      const f = new THREE.Mesh(frond, mat.palm); f.position.copy(pts[2]);
      f.rotation.set(rnd() * .4, i / 9 * Math.PI * 2, -.35 - rnd() * .35, 'YXZ'); f.castShadow = true; scene.add(f);
    }
  };
  palm(-13, 10); palm(-13, -10, 8); palm(13, -10, 7.5); palm(-12, 1, 6.5);
  tree(11.5, -4, 1.1); tree(11, 3, .9); for (const x of [-34, -24, -12, 0, 12, 24, 34]) tree(x + 2, 28.6, 1.3); tree(-24, 8, 1.3); tree(24, 4, 1.2);

  /* neighbours: duplexes with hipped roofs, across the road and to the west */
  const roofM = [M({ color: '#5b3a2c' }), M({ color: '#2f3a42' }), M({ color: '#6b4a32' })];
  const house = (x, z, w, d, floors, i, ry = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const f1 = facade(4, floors, ['#e8e0d2', '#ddd5c6', '#efe8dc'][i % 3], { litShare: .7 }), f2 = facade(3, floors, '#ddd3c2', { litShare: .6 });
    const a = M({ map: f1.map, emissiveMap: f1.glow, emissive: '#fff', emissiveIntensity: 0 }), b = M({ map: f2.map, emissiveMap: f2.glow, emissive: '#fff', emissiveIntensity: 0 });
    gridMats.push(a, b);
    box(w, floors * 3.2, d, [b, b, mat.coping, mat.coping, a, a], 0, 0, 0, g);
    const r = new THREE.Mesh(new THREE.ConeGeometry(1, 2.6, 4, 1), roofM[i % 3]); r.rotation.y = Math.PI / 4;
    r.scale.set((w + 1) / Math.SQRT2, 1, (d + 1) / Math.SQRT2); r.position.y = floors * 3.2 + 1.3; r.castShadow = true; g.add(r);
    box(w + 6, 1.8, .25, mat.render, 0, 0, d / 2 + 3, g); // front fence wall
    return g;
  };
  house(-28, -2, 9, 10, 2, 1, Math.PI / 2); house(29, -3, 9, 10, 2, 0, -Math.PI / 2); house(-10, -27, 11, 9, 2, 2, 0); house(10, -27, 10, 9, 2, 0, 0);
  box(120, 2.2, .3, mat.render, 0, 0, 26.5); box(120, .12, .42, mat.coping, 0, 2.2, 26.5);

  /* utility line: concrete poles, crossarms, pole-mounted transformer, sagging conductors, service drops */
  const poleXs = [-48, -36, -24, 0, 12, 24, 36, 48], PZ = 13.6, ARM = 9.4, offs = [-1, 0, 1];
  const pole = x => { cyl(.14, .2, 10, mat.concrete, x, 0, PZ, scene, 8); box(2.6, .14, .14, mat.dark, x, ARM, PZ); for (const o of offs) cyl(.06, .06, .25, M({ color: '#e9e2d6', roughness: .4 }), x + o, ARM + .14, PZ, scene, 6); };
  poleXs.forEach(pole);
  const TX = -12; // H-frame transformer structure
  for (const dx of [-1, 1]) cyl(.15, .2, 10.4, mat.concrete, TX + dx, 0, PZ, scene, 8);
  box(2.6, .14, .14, mat.dark, TX, ARM, PZ); for (const o of offs) cyl(.06, .06, .25, M({ color: '#e9e2d6' }), TX + o, ARM + .14, PZ, scene, 6);
  box(2.8, .16, 1.2, mat.dark, TX, 5, PZ); const txMat = M({ color: '#7d8a80', roughness: .55, metalness: .3 });
  box(1.4, 1.7, 1, txMat, TX, 5.16, PZ); for (let i = 0; i < 6; i++) box(.05, 1.3, 1.25, txMat, TX - .55 + i * .22, 5.3, PZ);
  for (const o of [-.4, 0, .4]) cyl(.06, .08, .5, M({ color: '#d8d0c3' }), TX + o, 6.86, PZ, scene, 8);
  box(.5, .35, .02, M({ color: '#d9b100' }), TX, 5.9, PZ + .52, scene, false); // warning plate
  const allX = [...poleXs.slice(0, 3), TX, ...poleXs.slice(3)].sort((a, b) => a - b);
  for (let i = 0; i < allX.length - 1; i++) for (const o of offs) line(sag(V(allX[i] + o, ARM + .26, PZ), V(allX[i + 1] + o, ARM + .26, PZ), .55));
  for (const o of [-.4, 0, .4]) line([V(TX + o, 7.36, PZ), V(TX + o * 2.5, ARM + .26, PZ)]);
  const dropTo = (x, y, z, fromX) => line(sag(V(fromX, ARM - .4, PZ), V(x, y, z), .8, 14));
  // service mast + prepaid meter on the wall by the gate: the mains cable ends here, not on the building
  cyl(.05, .05, 2.9, mat.metal, 4, 1.8, 12.36, scene, 8); box(.5, .65, .2, M({ color: '#cfd3d6', roughness: .5 }), 4, 1, 12.32);
  box(.22, .12, .02, M({ color: '#1d2a24', emissive: '#7dffa8', emissiveIntensity: .6 }), 4, 1.42, 12.43, scene, false);
  dropTo(4, 4.7, 12.36, 0); dropTo(-23.4, 5.6, -2, -24); dropTo(24.4, 5.6, -3, 24);

  /* street lamps (grid powered) and compound lights (battery powered) */
  const lamps = [], lampLights = [];
  const glowTex = (rgb, a) => tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const poolMat = new THREE.MeshBasicMaterial({ map: glowTex("255,200,130", .55), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const x of [-30, -18, -6, 6, 18, 30]) {
    cyl(.08, .12, 7, M({ color: '#4a4d50', metalness: .5, roughness: .4 }), x, 0, 22.8, scene, 8);
    box(.1, .1, 1.8, M({ color: '#4a4d50' }), x, 6.9, 21.95, scene, false);
    const head = box(.36, .12, .7, mat.lampOn, x, 6.85, 21.1, scene, false); lamps.push(head);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(x, .06, 20.2); scene.add(pool);
    if (Math.abs(x) <= 18) { const l = new THREE.PointLight('#ffcf8a', 0, 18, 1.6); l.position.set(x, 6.4, 20.8); scene.add(l); lampLights.push(l); }
  }
  const homeLights = [[B.x + 2.5, 2.6, front + 1.6], [7.5, 3, 11.2], [-8, 3, 4.5]].map(([x, y, z]) => { const l = new THREE.PointLight('#ffc77a', 0, 13, 1.5); l.position.set(x, y, z); scene.add(l); return l; });
  const wallLampMat = new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffcf8a', emissiveIntensity: 0 });
  for (const [x, z] of [[4.6, 12.25], [10.4, 12.25], [-15, 6], [15, 6]]) box(.25, .25, .1, wallLampMat, x, 2.2, z, scene, false);

  /* energy flow: glowing dots that travel the cables */
  const dot = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(.35, 'rgba(255,190,90,.9)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const flow = (pts, n, speed) => {
    const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.PointsMaterial({ size: .8, map: dot, color: '#ffc066', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(geo, m); p.frustumCulled = false; scene.add(p); return { curve, geo, m, n, speed };
  };
  const flows = {
    grid: flow([...sag(V(TX, ARM + .26, PZ), V(0, ARM + .26, PZ), .55, 8), ...sag(V(0, ARM - .4, PZ), V(4, 4.7, 12.36), .8, 8).slice(1), V(4, 1.5, 12.45)], 46, .07),
    solar: flow([V(B.x + 1, BH + 1.1, B.z - .2), V(B.x + B.w / 2 - .4, BH + 1.1, B.z + .3), V(cabX - .2, BH, cabZ + .1), V(cabX, 1.8, cabZ + .25)], 12, .16),
    battery: flow([V(cabX + .6, 1, cabZ + .3), V(cabX - .4, .8, front + .3), V(B.x + 2.5, .8, front + .4)], 9, .22)
  };

  /* sun / moon and sky */
  const hemi = new THREE.HemisphereLight(); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 1536, small ? 1024 : 1536);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  scene.add(sun, sun.target); sun.target.position.set(0, 0, 4);
  const sky = { day: C('#cfdbe4'), dusk: C('#e2a172'), night: C('#0a1220') };
  const sunC = { day: C('#fff2df'), dusk: C('#ff9550'), night: C('#a7b8ff') };
  const tmp = new THREE.Color();
  const three = (k, s, out) => k < .5 ? out.copy(s.day).lerp(s.dusk, k * 2) : out.copy(s.dusk).lerp(s.night, (k - .5) * 2);

  /* camera orbit (drag or arrow keys), fit to the stage */
  let theta = .62, dragging = false, x0 = 0, y0 = 0, t0 = 0, aspect = 1;
  const placeCam = () => {
    const r = 70 * Math.max(1, 1.15 / aspect), el = .6;
    camera.position.set(Math.sin(theta) * Math.cos(el) * r, Math.sin(el) * r, Math.cos(theta) * Math.cos(el) * r + 4);
    camera.lookAt(0, 1.5, 4); kick();
  };
  const setTheta = v => { theta = Math.max(-.35, Math.min(1.45, v)); placeCam(); };
  stage.addEventListener('pointerdown', e => { dragging = e.pointerType === 'touch' ? 'touch' : true; x0 = e.clientX; y0 = e.clientY; t0 = theta; if (dragging === true) stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    if (dragging === 'touch' && Math.abs(e.clientY - y0) > Math.abs(e.clientX - x0)) return; // let vertical swipes scroll the page
    setTheta(t0 - (e.clientX - x0) * .006);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => stage.addEventListener(t, () => { dragging = false; }));
  stage.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); setTheta(theta + .12); } if (e.key === 'ArrowRight') { e.preventDefault(); setTheta(theta - .12); } });
  new ResizeObserver(() => { const { width, height } = stage.getBoundingClientRect(); if (!width) return; aspect = width / height; renderer.setSize(width, height, false); camera.aspect = aspect; camera.updateProjectionMatrix(); placeCam(); }).observe(stage);

  /* labels pinned to the scene: solar tag over the roof, the speech bubble over the east neighbour */
  const tag = stage.querySelector('.pw-tag'), talk = stage.querySelector('.talk'), pv = new THREE.Vector3();
  const pin = (el, x, y, z) => {
    if (!el) return; pv.set(x, y, z).project(camera);
    el.style.left = Math.min(70, Math.max(2, (pv.x * .5 + .5) * 100)) + '%'; el.style.top = Math.max(16, (-pv.y * .5 + .5) * 100) + '%'; // stay inside the frame
  };
  const pinAll = () => { pin(tag, B.x, BH + 3.4, B.z); pin(talk, 29, 7.6, -3); };

  /* state: eased toward the switches */
  const target = { day: +state.day, grid: +state.grid }, cur = { ...target };
  let visible = false, raf = 0, last = 0, time = 0, lightDirty = true;
  function apply() {
    const night = 1 - cur.day, g = cur.grid;
    // sun path: high, then low on the horizon at dusk (long shadows), then the moon on the other side
    const k = night, u = 1 - k;
    sun.position.set(u * u * 40 + 2 * k * u * 70 + k * k * -45, u * u * 60 + 2 * k * u * 6 + k * k * 40, u * u * 32 + 2 * k * u * 10 + k * k * -18);
    three(night, sunC, sun.color); sun.intensity = night < .5 ? lerp(3.4, 1.3, night * 2) : lerp(1.3, .45, (night - .5) * 2);
    three(night, sky, tmp); scene.background = tmp.clone(); scene.fog.color.copy(tmp);
    hemi.color.copy(C('#dde7ef')).lerp(C('#24345a'), night); hemi.groundColor.copy(C('#9a8a70')).lerp(C('#0b0b10'), night); hemi.intensity = lerp(.75, .34, night);
    renderer.toneMappingExposure = lerp(1, 1.25, night);
    const flick = g > .02 && g < .98 ? (rnd() < .5 ? 1 : .15) : 1; // the street stutters as the grid drops or returns
    const nightOn = Math.max(0, night * 1.25 - .25), street = nightOn * g * flick;
    nightMats.forEach(m => { m.emissiveIntensity = nightOn * 1.35; }); wallLampMat.emissiveIntensity = nightOn * 3;
    gridMats.forEach((m, i) => { m.emissiveIntensity = nightOn * 1.25 * (i % 4 === 3 ? 1 : g * flick); }); // the odd neighbour has a generator
    mat.lampOn.emissiveIntensity = street * 6; poolMat.opacity = street; lampLights.forEach(l => { l.intensity = street * 60; });
    homeLights.forEach(l => { l.intensity = nightOn * 40; });
    flows.grid.m.opacity = g; flows.solar.m.opacity = cur.day; flows.battery.m.opacity = Math.max(1 - g, 0) * .95;
    panelMat.emissiveIntensity = lerp(.08, .3, night); // moonlit glass still reads at night
  }
  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; time += dt;
    let moving = false;
    for (const k of ['day', 'grid']) {
      const d = target[k] - cur[k];
      if (Math.abs(d) > .002) { cur[k] += d * (reduce ? 1 : 1 - Math.exp(-dt * (k === 'day' ? 1.7 : 3))); moving = true; if (k === 'day') lightDirty = true; }
      else cur[k] = target[k];
    }
    apply();
    for (const f of Object.values(flows)) {
      if (f.m.opacity < .01) continue;
      const arr = f.geo.attributes.position.array;
      for (let i = 0; i < f.n; i++) { const p = f.curve.getPointAt(((reduce ? 0 : time * f.speed) + i / f.n) % 1); arr.set([p.x, p.y, p.z], i * 3); }
      f.geo.attributes.position.needsUpdate = true;
    }
    if (lightDirty) { renderer.shadowMap.needsUpdate = true; lightDirty = moving; }
    renderer.render(scene, camera); pinAll();
    const flowing = !reduce && Object.values(flows).some(f => f.m.opacity > .01);
    if (visible && (moving || flowing)) raf = requestAnimationFrame(tick); else last = 0;
  }
  function kick() { if (!raf && visible) raf = requestAnimationFrame(tick); }
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { lightDirty = true; kick(); } }, { rootMargin: '100px' }).observe(stage);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stage.classList.add('no3d'); });

  apply(); renderer.shadowMap.needsUpdate = true;
  // compile shaders off the main thread first, so the scene never freezes the page mid-scroll
  renderer.compileAsync(scene, camera).catch(() => {}).then(() => { kick(); requestAnimationFrame(() => stage.classList.add('ready')); });
  return { set(s) { target.day = +s.day; target.grid = +s.grid; kick(); } };
}
