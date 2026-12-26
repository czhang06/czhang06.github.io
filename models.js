// The four models in the star system, one per project. Each is built from small parts, then welded
// into one mesh per material (plus one group per moving part), so a model takes a handful of draws.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new T.Vector3(x, y, z), P = Math.PI;
const std = o => new T.MeshStandardMaterial(Object.assign({ roughness: 0.42, metalness: 0.12 }, o));
const M = {
  shell: std({ color: 0xaeb8d2 }), steel: std({ color: 0x8b96b5, metalness: 0.26, roughness: 0.32 }), dark: std({ color: 0x262e4a, metalness: 0.21, roughness: 0.45 }),
  ink: std({ color: 0x12172b, metalness: 0.1, roughness: 0.6 }),
  gold: std({ color: 0xe9b44c, metalness: 0.21, roughness: 0.3 })
};
const paint = (c, o = {}) => std(Object.assign({ color: c, metalness: 0.05, roughness: 0.4 }, o));
const glow = (c, i = 1.6) => new T.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: i });
const glass = (c, op = 0.22) => std({ color: c, transparent: true, opacity: op, roughness: 0.08, metalness: 0.03, depthWrite: false, side: T.DoubleSide });
const C = { teal: 0x2fb8a9, violet: 0x7a5cf0, amber: 0xeaa61e, coral: 0xf2502c };
const add = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
const box = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (a, b, h, n = 40) => new T.CylinderGeometry(a, b, h, n);
// A disc or drum with rounded edges
const drum = (r, h, e = 0.05, n = 64) => new T.LatheGeometry([[0, -h / 2], [r - e, -h / 2], [r - e * 0.3, -h / 2 + e * 0.3], [r, -h / 2 + e], [r, h / 2 - e], [r - e * 0.3, h / 2 - e * 0.3], [r - e, h / 2], [0, h / 2]].map(p => new T.Vector2(...p)), n);
const between = (g, a, b, r, mat, n = 10) => { const m = add(g, cyl(r, r, a.distanceTo(b), n), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); return m; };
const tube = (g, pts, r, mat) => add(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, r, 14), mat);
const rand = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const part = () => { const g = new T.Group(); g.userData.part = true; return g; };   // moves on its own, so it is welded separately

function weld(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), byMat = new Map(), parts = [];
  (function walk(o) {
    if (o !== root && o.userData.part) { parts.push(o); return; }
    if (o.isMesh) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!o.material.bumpMap) g.deleteAttribute('uv');
      g.applyMatrix4(o.matrixWorld).applyMatrix4(inv); o.geometry.dispose();
      if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(g);
    }
    o.children.forEach(walk);
  })(root);
  const kept = parts.map(p => { const m = inv.clone().multiply(p.matrixWorld); m.decompose(p.position, p.quaternion, p.scale); return p; });
  root.clear();
  byMat.forEach((list, mat) => { root.add(new T.Mesh(mergeGeometries(list), mat)); list.forEach(g => g.dispose()); });
  kept.forEach(p => { root.add(p); weld(p); });
}

const BUILD = {
  // A space station: a hub, three docked modules, solar wings
  airflow(g) {
    const s = new T.Group(); s.rotation.z = 0.12; g.add(s);
    add(s, drum(0.42, 2.0, 0.1), M.shell, 0, 0, 0, 0, 0, P / 2); [-0.62, 0, 0.62].forEach(x => add(s, new T.TorusGeometry(0.425, 0.028, 10, 56), M.steel, x, 0, 0, 0, P / 2));
    add(s, drum(0.3, 0.5, 0.08), M.dark, -1.22, 0, 0, 0, 0, P / 2); add(s, cyl(0.2, 0.3, 0.18, 40), M.steel, -1.56, 0, 0, 0, 0, P / 2);
    for (let i = 0; i < 10; i++) if (i % 5 !== 2) { const a = i / 10 * 2 * P; add(s, box(0.16, 0.07, 0.07, 0.03), glow(C.teal, 1.1), 0.31, Math.cos(a) * 0.41, Math.sin(a) * 0.41, a); }
    between(s, V(0, 0.4, 0), V(0, 1.75, 0), 0.05, M.steel); between(s, V(0, -0.4, 0), V(0, -1.75, 0), 0.05, M.steel);
    const cell = std({ color: 0x1b2a6b, metalness: 0.24, roughness: 0.25 });
    [1, -1].forEach(u => [1, -1].forEach(v => { const p = new T.Group(); p.position.set(v * 0.78, u * 1.25, 0); p.rotation.x = 0.5; s.add(p); add(p, box(1.3, 0.82, 0.04, 0.02), M.steel); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) add(p, box(0.225, 0.235, 0.05, 0.01), cell, -0.49 + i * 0.245, -0.255 + j * 0.255, 0.004); }));
    [[1.0, 0, 0, C.teal, 'x'], [0.45, 0, 0.42, C.teal, 'z'], [-0.45, 0, 0.42, C.teal, 'z']].forEach(([x, y, z, c, ax]) => {
      const m = new T.Group(); m.position.set(x, y, z); if (ax === 'x') m.rotation.z = -P / 2; else m.rotation.x = P / 2; s.add(m);
      add(m, cyl(0.17, 0.17, 0.16, 32), M.dark, 0, 0.08, 0); add(m, drum(0.27, 0.62, 0.09), M.shell, 0, 0.46, 0); add(m, new T.TorusGeometry(0.275, 0.03, 10, 48), glow(c, 1.5), 0, 0.5, 0, P / 2); add(m, drum(0.16, 0.12, 0.04), M.steel, 0, 0.82, 0);
    });
    const d = new T.Group(); d.position.set(-0.75, 0.42, -0.1); s.add(d); between(d, V(0, 0, 0), V(-0.12, 0.35, 0), 0.025, M.steel); const dish = add(d, new T.SphereGeometry(0.26, 32, 12, 0, 2 * P, 0, P * 0.38), M.shell, -0.2, 0.36, 0, 0, 0, P + 0.9); dish.material = M.shell.clone(); dish.material.side = T.DoubleSide;
  },
  // A magnifying glass sweeping over code files, lighting up the line it cites
  reposcout(g) {
    const r = rand(77), tints = [paint(0x7f8bb8), paint(C.violet), paint(C.teal), paint(0x5a648c)];
    for (let k = 2; k >= 0; k--) {
      const f = new T.Group(); f.position.set(-k * 0.34 + 0.2, k * 0.26 - 0.15, -k * 0.55); g.add(f);
      add(f, box(2.3, 2.9, 0.12, 0.1), std({ color: k ? 0x27325f : 0x2c3970, metalness: 0.03, roughness: 0.55 }));
      add(f, box(2.3, 0.26, 0.15, 0.07), M.steel, 0, 1.36, 0);
      [0xff7a5c, 0xf2c14e, 0x63d2c6].forEach((c, i) => add(f, new T.SphereGeometry(0.045, 16, 10), glow(c, 0.8), -1.0 + i * 0.14, 1.36, 0.085));
      for (let i = 0; i < 13; i++) {
        if (i === 6 && !k) { add(f, box(1.55, 0.115, 0.09, 0.04), glow(C.amber, 1.3), -0.13, 1.02 - i * 0.19, 0.09); continue; }
        let x = -0.95 + [0, 0.18, 0.36, 0.18][i % 4]; const n = 1 + Math.floor(r() * 3);
        for (let j = 0; j < n; j++) { const w = 0.2 + r() * 0.42; if (x + w > 0.98) break; add(f, box(w, 0.085, 0.06, 0.03), tints[Math.floor(r() * 4)], x + w / 2, 1.02 - i * 0.19, 0.08); x += w + 0.08; }
      }
    }
    const lens = part(); lens.position.set(0.3, -0.27, 0.62); g.add(lens);
    add(lens, new T.TorusGeometry(0.66, 0.075, 14, 56), M.steel); add(lens, new T.TorusGeometry(0.585, 0.022, 10, 72), glow(C.violet, 1.5));
    add(lens, new T.CircleGeometry(0.6, 48), glass(0xb9a8ff, 0.16));
    const h = V(0.5, -0.5, 0), e = V(1.18, -1.18, 0); between(lens, h, e, 0.085, M.steel, 24); between(lens, V(0.72, -0.72, 0), V(1.24, -1.24, 0), 0.125, M.ink, 24);
    g.userData.tick = t => { lens.position.y = -0.27 + Math.sin(t * 0.9) * 0.1; lens.position.x = 0.3 + Math.sin(t * 0.6) * 0.18; };
  },
  // A question database drawn as a drive stack, one track lit as it is read
  learnio(g) {
    const s = new T.Group(); s.rotation.x = 0.12; g.add(s); add(s, drum(1.5, 0.22, 0.07), M.dark, 0, -1.25, 0); add(s, cyl(0.24, 0.24, 2.5, 40), M.steel, 0, -0.05, 0); add(s, drum(0.36, 0.2, 0.05), M.gold, 0, 1.24, 0);
    for (let i = 0; i < 5; i++) { const y = -0.88 + i * 0.47; add(s, drum(1.32, 0.13, 0.05, 72), i % 2 ? M.steel : M.shell, 0, y, 0); [0.55, 0.78, 1.01, 1.2].forEach((r, j) => add(s, new T.TorusGeometry(r, 0.009, 4, 64), i === 4 && j === 2 ? glow(C.amber, 1.8) : M.dark, 0, y + 0.067, 0, P / 2)); add(s, new T.TorusGeometry(1.325, 0.016, 5, 72), i === 4 ? glow(C.amber, 1.5) : M.dark, 0, y, 0, P / 2); }
    const arm = part(); arm.position.set(1.62, 0, 0.35); s.add(arm); add(arm, cyl(0.12, 0.12, 2.5, 32), M.dark, 0, -0.02, 0); add(arm, drum(0.17, 0.12, 0.04), M.gold, 0, 1.27, 0);
    for (let i = 0; i < 5; i++) { const y = -0.76 + i * 0.47; between(arm, V(0, y, 0), V(-0.75, y, -0.17), 0.032, M.steel); add(arm, box(0.18, 0.06, 0.12, 0.025), i === 4 ? glow(C.amber, 1.6) : M.gold, -0.79, y - 0.01, -0.18, 0, -0.2, 0); }
    g.userData.tick = t => { arm.rotation.y = Math.sin(t * 1.1) * 0.13; };
  },
  // A basketball circled by its predicted stat distribution; coral bars are over the betting line
  propscout(g) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 128; i++) for (let j = 0; j < 64; j++) { const px = i * 8 + (j % 2) * 4 + 2, py = j * 8 + 4; x.fillStyle = '#fff'; x.beginPath(); x.ellipse(px, py, 2.6 / Math.max(0.25, Math.sin((j + 0.5) / 64 * P)), 2.6, 0, 0, 7); x.fill(); }
    const b = new T.CanvasTexture(c); b.anisotropy = 8; b.wrapS = T.RepeatWrapping;
    const ball = part(); ball.rotation.set(0.35, 0.4, 0.25); g.add(ball);
    add(ball, new T.SphereGeometry(1, 56, 36), new T.MeshStandardMaterial({ color: 0xd9652b, roughness: 0.62, metalness: 0, bumpMap: b, bumpScale: 1.4 }));
    const seam = std({ color: 0x1b1210, roughness: 0.7, metalness: 0 });
    add(ball, new T.TorusGeometry(1.0, 0.02, 6, 72), seam); add(ball, new T.TorusGeometry(1.0, 0.02, 6, 72), seam, 0, 0, 0, P / 2);
    [-1, 1].forEach(s => { const pts = []; for (let i = 0; i < 90; i++) { const a = i / 90 * 2 * P, q = 0.60 - 0.17 * Math.cos(2 * a), r = Math.sqrt(1 - q * q); pts.push(V(s * q, Math.cos(a) * r, Math.sin(a) * r).normalize()); } add(ball, new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 96, 0.02, 6, true), seam); });
    const ring = new T.Group(); ring.position.y = -0.12; ring.rotation.set(0.30, 0, -0.16); g.add(ring); const N = 44, lineAt = 25, over = paint(C.coral, { emissive: C.coral, emissiveIntensity: 0.45 });
    add(ring, new T.TorusGeometry(1.72, 0.035, 8, 88), M.steel, 0, -0.02, 0, P / 2);
    for (let i = 0; i < N; i++) { const a = i / N * 2 * P, z = (i - 21) / 6.2, h = 0.06 + 0.46 * Math.exp(-z * z / 2) * (1 + 0.12 * Math.sin(i * 2.4)); const m = add(ring, box(0.15, h, 0.13, 0.03), i > lineAt && i < 40 ? over : M.shell, Math.sin(a) * 1.72, h / 2, -Math.cos(a) * 1.72); m.rotation.y = -a; }
    const la = (lineAt + 0.5) / N * 2 * P; add(ring, box(0.035, 0.78, 0.3, 0.015), glow(0xffd36e, 1.3), Math.sin(la) * 1.72, 0.37, -Math.cos(la) * 1.72, 0, -la, 0);
    g.userData.tick = (t, dt) => { ball.rotation.y += dt * 0.35; };
  }
};

// Returns { model, tick }: the model is centred and scaled to `radius`
export function buildModel(id, radius) {
  const g = new T.Group(); BUILD[id](g); weld(g);
  const s = new T.Box3().setFromObject(g).getBoundingSphere(new T.Sphere()), k = radius / s.radius, model = new T.Group();
  model.scale.setScalar(k); g.position.sub(s.center); model.add(g);
  return { model, tick: g.userData.tick || (() => {}) };
}
