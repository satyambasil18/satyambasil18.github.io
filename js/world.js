// The city: every landmark is one piece of Satyam's work.
import * as T from '../vendor/three.min.js';

export const COLORS = {
  cobalt: 0x1747b8, marigold: 0xffb400, coral: 0xe9566b, teal: 0x16908c,
  white: 0xf6f8fb, ink: 0x14213d, grass: 0x8cc084, sand: 0xe8dcc0, road: 0x46506a, pave: 0xd5dde6
};
const C = COLORS;

// Camera stops, one per page section, in page order. day: 0 morning to 1 night.
export const STOPS = {
  start:    { at: [0, 0, 0],      cam: [70, 72, 112],   side: 'left',  day: 0.0 },
  studio:   { at: [-14, 13.5, -14], cam: [16, 30, 45],    side: 'left',  day: 0.12 },
  factory:  { at: [15, 4, -14],   cam: [-6, 22, 27],   side: 'right', day: 0.28 },
  bridge:   { at: [60, 5, 0],     cam: [38, 24, 54],   side: 'left',  day: 0.4 },
  library:  { at: [-15, 6.5, 15],   cam: [2, 19, 57],   side: 'right', day: 0.52 },
  mast:     { at: [15, 13, 15],    cam: [42, 27, 66],   side: 'left',  day: 0.64 },
  workshop: { at: [-38, 2, 0],    cam: [2, 34, 40],   side: 'right', day: 0.76 },
  testsite: { at: [0, 2, -40],    cam: [25, 23, 0],   side: 'left',  day: 0.84 },
  station:  { at: [0, 2, 40],     cam: [-20, 15, 73],  side: 'right', day: 0.92 },
  lighthouse: { at: [60, 8.5, 30],  cam: [84, 17, 73],   side: 'left',  day: 1.0 }
};
// Where the van can stop to open each landmark.
export const DOORS = {
  studio: [-15, -1], factory: [15, -1], bridge: [72, 0], library: [-15, 29], mast: [15, 29],
  workshop: [-31, 0], testsite: [0, -32], station: [0, 32], lighthouse: [53, 30]
};
const NAMES = {
  studio: 'Design studio', factory: 'Document factory', bridge: 'Migration bridge', library: 'Answer library',
  mast: 'Listening mast', workshop: 'Workshop yard', testsite: 'Test site', station: 'Career line', lighthouse: 'Lighthouse'
};

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = a => a[Math.floor(rnd() * a.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const SKY = [
  { d: 0,    top: 0x7fc0e6, low: 0xfbe7cc, sun: 0xffe0b0, si: 2.7, hi: 1.5, water: 0x5fb4c9, lit: 0 },
  { d: 0.4,  top: 0x5fb0e4, low: 0xd9eff6, sun: 0xfff6e6, si: 3.1, hi: 1.7, water: 0x4aa6c4, lit: 0 },
  { d: 0.68, top: 0x6a86cf, low: 0xffc89a, sun: 0xffb36b, si: 2.6, hi: 1.3, water: 0x5a8fbf, lit: 0.35 },
  { d: 0.86, top: 0x3c3f8f, low: 0xe58aa0, sun: 0xff8f7a, si: 1.3, hi: 1.0, water: 0x3f4f97, lit: 0.9 },
  { d: 1,    top: 0x0f1742, low: 0x3b4a94, sun: 0x9fb4ff, si: 0.9, hi: 0.8, water: 0x1d2a66, lit: 1.25 }
];

export function createWorld(canvas, { reduced = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NoToneMapping;

  const scene = new T.Scene();
  scene.fog = new T.Fog(0xffffff, 110, 330);
  const camera = new T.PerspectiveCamera(32, 1, 1, 700);
  const hemi = new T.HemisphereLight(0xffffff, 0x9fb59a, 1.5);
  const sun = new T.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -80, right: 100, top: 80, bottom: -80, near: 1, far: 320 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12;
  scene.add(hemi, sun, sun.target);

  /* ---------- geometry collectors: everything static becomes two draw calls ---------- */
  const plain = [], facade = [], solids = [], clear = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();
  function paint(geo, color) {
    const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, c = new T.Color(color);
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  }
  function put(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, list = plain) {
    const g = paint(geo, color);
    m4.compose(v1.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), v2.set(1, 1, 1));
    g.applyMatrix4(m4); list.push(g); return g;
  }
  const box = (w, h, d, color, x, y, z, rx, ry, rz) => put(new T.BoxGeometry(w, h, d), color, x, y + h / 2, z, rx, ry, rz);
  const cyl = (r1, r2, h, color, x, y, z, seg = 12) => put(new T.CylinderGeometry(r1, r2, h, seg), color, x, y + h / 2, z);
  const solid = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]);
  function block(w, h, d, color, x, z, y = 0.3) {          // building with windows
    const g = new T.BoxGeometry(w, h, d).toNonIndexed(), uv = g.attributes.uv, nm = g.attributes.normal;
    const ox = Math.floor(rnd() * 8) / 8, oy = Math.floor(rnd() * 8) / 8;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(nm.getY(i)) > 0.5) uv.setXY(i, 0.004, 0.004);
      else {
        const span = Math.abs(nm.getX(i)) > 0.5 ? d : w;
        uv.setXY(i, ox + uv.getX(i) * Math.max(1, Math.round(span / 1.3)) / 8, oy + uv.getY(i) * Math.max(1, Math.round(h / 1.5)) / 8);
      }
    }
    put(g, color, x, y + h / 2, z, 0, 0, 0, facade);
  }

  /* ---------- window texture ---------- */
  function windows(lit) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'); g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, 512, 512);
    let s = 99; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const on = r() > 0.42;
      g.fillStyle = lit ? (on ? (r() > 0.3 ? '#ffd479' : '#fff1c9') : '#05070f') : '#5d7794';
      g.fillRect(i * 64 + 17, j * 64 + 15, 30, 36);
    }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  /* ---------- land, sea, roads ---------- */
  const water = new T.Mesh(new T.CircleGeometry(600, 48), new T.MeshLambertMaterial({ color: 0x4aa6c4 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -2.2; water.receiveShadow = true; scene.add(water);
  function island(w, d, x, z, r = 9) {
    const s = new T.Shape(), a = w / 2, b = d / 2;
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
    s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
    const layer = (scale, h, y, col) => {
      const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 });
      g.rotateX(-Math.PI / 2); g.scale(1 + scale / w, 1, 1 + scale / d); put(g, col, x, y, z);
    };
    layer(5, 1.6, -2.6, C.sand); layer(0, 1.2, -1.2, C.grass);
  }
  island(98, 98, 0, 0); island(30, 38, 80, 0); island(17, 17, 61, 30, 7);
  const road = (x0, x1, z0, z1, y = 0) => box(x1 - x0, 0.12, z1 - z0, C.road, (x0 + x1) / 2, y, (z0 + z1) / 2);
  for (const k of [-30, 0, 30]) { road(-32, 32, k - 2, k + 2); road(k - 2, k + 2, -32, 32, 0.006); }
  road(32, 47, -2, 2); road(66, 88, -2, 2); road(32, 55, 28, 32, 0.003);
  box(10, 1, 5.4, C.pave, 50.5, -1.0, 30);
  for (const k of [-30, 0, 30]) for (let i = -28; i <= 28; i += 4) if (Math.abs(i % 30) > 2) {
    box(1.6, 0.04, 0.18, C.white, i, 0.115, k); box(0.18, 0.04, 1.6, C.white, k, 0.12, i);
  }
  for (const x of [-15, 15]) for (const z of [-15, 15]) box(25.4, 0.3, 25.4, C.pave, x, 0, z);

  /* ---------- filler city ---------- */
  const tones = [0xf4efe6, 0xe6edf5, 0xf6d9c4, 0xd9e8e2, 0xf3dfa8, 0xd8dcf0];
  for (const bx of [-15, 15]) for (const bz of [-15, 15]) {
    for (let i = 0; i < 4; i++) {
      const o = -9.6 + i * 6.4;
      const h1 = 2.6 + rnd() * 5.5, h2 = 2 + rnd() * 3;
      if (!(bx < 0 && bz < 0 && i > 2)) { block(4.4, h1, 3.8, pick(tones), bx + o, bz - 10.3); solid(bx + o, bz - 10.3, 4.4, 3.8); }
      const sx = bx < 0 ? -10.6 : 10.6;
      if (i > 0) { block(3.6, h2, 4.2, pick(tones), bx + sx, bz + o); solid(bx + sx, bz + o, 3.6, 4.2); }
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = -34 + i * 7.6;
    if (Math.abs(z) > 4 && Math.abs(z - 30) > 4) { const h = 2 + rnd() * 5; block(5, h, 5, pick(tones), 39, z, 0); solid(39, z, 5, 5); }
    const x = -36 + i * 9;
    if (Math.abs(x) > 14) { const h = 2.4 + rnd() * 4; block(5.4, h, 5, pick(tones), x, -40, 0); solid(x, -40, 5.4, 5); }
  }

  /* ---------- landmarks ---------- */
  const spin = [], live = [];           // animated bits
  const mat = (color, o = {}) => new T.MeshLambertMaterial({ color, flatShading: true, ...o });
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = scene) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

  { // Design studio: finished floors below, blueprint floors above, crane still working
    const x = -15, z = -14;
    box(13, 0.6, 12, C.white, x, 0.3, z);
    block(8, 10.5, 8, 0x6f9bf0, x, z, 0.9); solid(x, z, 13, 12);
    for (let i = 0; i < 4; i++) {
      const y = 11.6 + i * 2.2; box(8.2, 0.25, 8.2, C.white, x, y, z);
      if (i < 3) for (const a of [-3.7, 3.7]) for (const b of [-3.7, 3.7]) box(0.35, 2.1, 0.35, C.cobalt, x + a, y + 0.2, z + b);
    }
    const line = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(8.2, 6.6, 8.2, 1, 1, 1)), new T.LineBasicMaterial({ color: C.cobalt }));
    line.position.set(x, 21.6, z); scene.add(line);
    const cross = new T.LineSegments(new T.WireframeGeometry(new T.BoxGeometry(8.2, 6.6, 8.2, 3, 3, 3)), new T.LineBasicMaterial({ color: C.cobalt, transparent: true, opacity: 0.35 }));
    cross.position.copy(line.position); scene.add(cross);
    box(0.9, 25, 0.9, C.marigold, x + 7.6, 0.3, z - 3); solid(x + 7.6, z - 3, 1.4, 1.4);
    for (let i = 0; i < 12; i++) box(1.25, 0.16, 1.25, 0xd99400, x + 7.6, 1.5 + i * 2, z - 3);
    const jib = new T.Group(); jib.position.set(x + 7.6, 25.6, z - 3); scene.add(jib);
    const ym = mat(C.marigold);
    mesh(new T.BoxGeometry(17, 0.7, 0.7), ym, -5, 0, 0, jib); mesh(new T.BoxGeometry(1.6, 1.8, 1.6), mat(C.white), 0, -0.4, 1.1, jib);
    mesh(new T.BoxGeometry(2, 1.6, 1.4), mat(C.ink), 3.2, -0.8, 0, jib); mesh(new T.BoxGeometry(0.5, 2.6, 0.5), ym, 0, 1.4, 0, jib);
    const hook = new T.Group(); hook.position.x = -10; jib.add(hook);
    mesh(new T.BoxGeometry(0.08, 5, 0.08), mat(C.ink), 0, -2.6, 0, hook); mesh(new T.BoxGeometry(2, 1.4, 2), mat(C.coral), 0, -5.7, 0, hook);
    live.push(t => { jib.rotation.y = 0.5 + Math.sin(t * 0.22) * 0.8; hook.position.x = -10 + Math.sin(t * 0.35) * 2.4; });
  }
  { // Document factory: paper in, clean records out
    const x = 15, z = -15;
    block(14, 4.4, 8, C.coral, x, z); solid(x, z, 15, 9);
    for (let i = 0; i < 4; i++) {
      const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(3.5, 0); s.lineTo(0, 2.1);
      put(new T.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false }), i % 2 ? 0xf7a3ae : C.white, x - 7 + i * 3.5, 4.7, z - 4);
    }
    cyl(0.6, 0.85, 9.5, C.white, x + 5.4, 0.3, z - 5.6); cyl(0.66, 0.7, 1, C.coral, x + 5.4, 8, z - 5.6);
    cyl(0.6, 0.85, 8, C.white, x + 3, 0.3, z - 5.6);
    box(24, 0.7, 1.8, C.ink, x, 0.4, z + 6.4); solid(x, z + 6.4, 24, 2.2);
    box(3.6, 3.6, 3.4, C.cobalt, x, 0.4, z + 6.4); box(3.9, 0.5, 3.7, C.marigold, x, 4, z + 6.4);
    const docs = new T.InstancedMesh(new T.BoxGeometry(1.1, 0.1, 1.35), mat(0xffffff), 9);
    const recs = new T.InstancedMesh(new T.BoxGeometry(0.85, 0.85, 0.85), mat(C.marigold), 9);
    docs.castShadow = recs.castShadow = true; docs.frustumCulled = recs.frustumCulled = false; scene.add(docs, recs);
    const o = new T.Object3D();
    live.push(t => {
      for (let i = 0; i < 9; i++) {
        const p = ((t * 0.9 + i * 1.25) % 11.2);
        o.position.set(x - 11.6 + p, 1.2, z + 6.4); o.rotation.set(0, i * 0.4, 0); o.scale.setScalar(p > 10.2 ? 0.001 : 1); o.updateMatrix(); docs.setMatrixAt(i, o.matrix);
        o.position.set(x + 0.6 + p, 1.55, z + 6.4); o.rotation.set(0, 0, 0); o.scale.setScalar(p < 1 ? 0.001 : 1); o.updateMatrix(); recs.setMatrixAt(i, o.matrix);
      }
      docs.instanceMatrix.needsUpdate = recs.instanceMatrix.needsUpdate = true;
    });
    for (let i = 0; i < 6; i++) {
      const puff = new T.Mesh(new T.IcosahedronGeometry(0.9, 1), mat(0xffffff, { transparent: true })); scene.add(puff);
      live.push(t => { const p = (t * 0.12 + i / 6) % 1; puff.position.set(x + 5.4 + p * 3.4, 10 + p * 7, z - 5.6 + Math.sin(i + p * 4)); puff.scale.setScalar(0.4 + p * 1.5); puff.material.opacity = 0.85 * (1 - p); });
    }
  }
  { // Migration bridge
    for (let i = 0; i < 2; i++) { const px = 51.5 + i * 11; for (const s of [-2.9, 2.9]) { box(0.8, 16, 0.8, C.white, px, -2.4, s); }
      box(0.7, 0.7, 6.4, C.white, px, 9.5, 0); box(0.7, 0.7, 6.4, C.white, px, 12.6, 0); }
    box(20, 0.7, 5.2, C.white, 57, -0.72, 0); road(46.9, 67, -2, 2, -0.02);
    for (const s of [-2.75, 2.75]) {
      box(20, 0.35, 0.2, C.cobalt, 57, 0.7, s);
      for (let i = 0; i < 2; i++) for (const d of [-1, 1]) for (let k = 1; k <= 3; k++) {
        const px = 51.5 + i * 11, ex = px + d * k * 1.75, h = 13 - k * 0.4, L = Math.hypot(ex - px, h - 0.4);
        put(new T.CylinderGeometry(0.055, 0.055, L, 5), C.cobalt, (px + ex) / 2, (h + 0.4) / 2 + 0.2, s, 0, 0, Math.atan2(ex - px, h - 0.4));
      }
    }
    // the east bank is a bar chart
    [4, 7, 5.5, 9.5, 12].forEach((h, i) => { block(2.7, h, 3.6, i === 4 ? C.marigold : 0xf8d27a, 72.5 + i * 3.7, -8, 0); solid(72.5 + i * 3.7, -8, 2.7, 3.6); });
    cyl(4.2, 4.2, 1.2, C.cobalt, 76, 0, 9, 32); put(new T.CylinderGeometry(4.3, 4.3, 1.8, 24, 1, false, 0.2, 1.7), C.marigold, 76.3, 0.9, 9.2); solid(76, 9, 8.6, 8.6);
    [2.5, 4, 3.2].forEach((h, i) => { block(3, h, 3, 0x9db9f2, 84.5, 5.4 + i * 4, 0); solid(84.5, 5.4 + i * 4, 3, 3); });
  }
  { // Answer library
    const x = -15, z = 13;
    box(15, 0.5, 13, C.white, x, 0.3, z + 0.6); box(13.6, 0.5, 11.6, C.white, x, 0.8, z);
    block(10.4, 5, 7.4, 0x7fd0cb, x, z - 1.2, 1.3); solid(x, z + 0.4, 15, 13);
    for (let i = 0; i < 6; i++) cyl(0.42, 0.5, 5, C.white, x - 5.4 + i * 2.16, 1.3, z + 4.3, 10);
    box(13, 0.7, 11, C.white, x, 6.3, z);
    const s = new T.Shape(); s.moveTo(-6.5, 0); s.lineTo(6.5, 0); s.lineTo(0, 2.6);
    put(new T.ExtrudeGeometry(s, { depth: 11, bevelEnabled: false }), C.teal, x, 7, z - 5.5);
    const book = new T.Group(); book.position.set(x, 12.4, z); scene.add(book);
    for (const d of [-1, 1]) { const p = mesh(new T.BoxGeometry(3.2, 0.22, 4.2), mat(C.white), d * 1.5, 0.34, 0, book); p.rotation.z = d * 0.3; const k = mesh(new T.BoxGeometry(3.5, 0.18, 4.5), mat(C.coral), d * 1.6, 0.1, 0, book); k.rotation.z = d * 0.3; }
    book.rotation.x = 0.5;
    live.push(t => { book.position.y = 12.4 + Math.sin(t * 1.1) * 0.35; book.rotation.y = Math.sin(t * 0.4) * 0.4; });
  }
  { // Listening mast
    const x = 15, z = 14, H = 21;
    box(8, 0.7, 8, C.white, x, 0.3, z); solid(x, z, 8, 8);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const r = 2.7, L = Math.hypot(H, r * 1.25);
      put(new T.BoxGeometry(0.38, L, 0.38), C.coral, x + a * r * 0.56, 1 + H / 2, z + b * r * 0.56, -b * 0.108, 0, a * 0.108);
    }
    for (let i = 0; i < 7; i++) { const w = 5.2 - i * 0.66; box(w, 0.28, w, i % 2 ? C.white : C.coral, x, 3 + i * 2.7, z); }
    cyl(0.12, 0.2, 5, C.white, x, 22, z);
    put(new T.SphereGeometry(1.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), C.white, x + 1.6, 14.2, z + 1.4, -2.0, 0, -0.5);
    for (let i = 0; i < 4; i++) {
      const ring = new T.Mesh(new T.TorusGeometry(1, 0.05, 6, 48), new T.MeshBasicMaterial({ color: C.marigold, transparent: true, fog: false }));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, 26, z); scene.add(ring);
      live.push(t => { const p = (t * 0.25 + i / 4) % 1; ring.scale.setScalar(1 + p * 11); ring.position.y = 26 - p * 3; ring.material.opacity = 0.9 * (1 - p); });
    }
  }
  { // Workshop yard: one stand per open project
    const x = -39;
    for (const z of [-22, -9.5, 9.5, 22]) { box(9, 0.4, 9, C.pave, x, 0, z); solid(x, z, 7, 7); }
    box(3.4, 6.6, 0.7, C.ink, x, 0.4, -22, -0.12, 0.5); box(2.9, 5.5, 0.72, 0x59d3c8, x + 0.03, 0.95, -21.94, -0.12, 0.5); // phone
    cyl(1.5, 2, 1.6, C.ink, x, 0.4, -9.5, 8); box(4.6, 1.3, 2, 0x5d6a86, x, 2, -9.5);                                 // anvil
    const gear = new T.Group(); gear.position.set(x, 6, -9.5); scene.add(gear);
    mesh(new T.CylinderGeometry(1.5, 1.5, 0.6, 16), mat(C.marigold), 0, 0, 0, gear);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const k = mesh(new T.BoxGeometry(0.7, 0.6, 0.7), gear.children[0].material, Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7, gear); k.rotation.y = -a; }
    gear.rotation.x = Math.PI / 2.4; live.push(t => { gear.rotation.y = t * 0.5; });
    [C.cobalt, C.coral, C.teal, C.marigold].forEach((c, i) => box(5.4 - i * 0.4, 1, 3.8, c, x + (i % 2) * 0.4, 0.4 + i, 9.5, 0, 0.3 + i * 0.12));  // books
    box(5.6, 2.6, 3, C.coral, x, 0.4, 22, 0, 0.4); box(5.8, 0.5, 3.2, C.white, x, 3, 22, 0, 0.4); box(2.4, 0.4, 0.5, C.ink, x, 4.2, 22, 0, 0.4); // toolbox
    for (const d of [-1, 1]) box(0.4, 0.8, 0.4, C.ink, x + d * 0.95, 3.4, 22 - d * 0.4, 0, 0.4);
  }
  { // Test site: blocks waiting to be put together
    box(20, 0.4, 10, C.pave, 0, 0, -40); solid(0, -40.6, 18, 7);
    const B = [[-6, 0, 3, C.cobalt], [-6, 1, 2.2, C.marigold], [0, 0, 3, C.teal], [0, 1, 3, C.white], [0, 2, 2.2, C.coral], [6, 0, 3, C.coral]];
    B.forEach(([x, l, w, c]) => box(w, 2, w, c, x, 0.4 + l * 2, -40.6, 0, l * 0.3));
    const f = mesh(new T.BoxGeometry(2.4, 2, 2.4), mat(C.marigold), 6, 6, -40.6); live.push(t => { f.position.y = 5.4 + Math.sin(t * 1.3) * 0.9; f.rotation.y = t * 0.5; });
  }
  { // Career line station
    box(26, 0.7, 4, C.white, 0, 0, 38.4); solid(0, 38.4, 26, 4); solid(0, 43, 90, 3.4);
    for (let i = 0; i < 5; i++) box(0.3, 4, 0.3, C.cobalt, -10 + i * 5, 0.7, 38.4);
    box(24, 0.35, 4.4, C.cobalt, 0, 4.7, 38.4, 0.08);
    box(84, 0.16, 3, 0xb9ad95, 0, 0, 43); for (const d of [-0.8, 0.8]) box(84, 0.16, 0.16, C.ink, 0, 0.16, 43 + d);
    for (let i = -41; i < 42; i += 1.6) box(0.4, 0.1, 2.4, 0x7d6a52, i, 0.12, 43);
    const train = new T.Group(); scene.add(train);
    for (let i = 0; i < 3; i++) {
      mesh(new T.BoxGeometry(6.4, 2.6, 2.3), mat(i ? C.white : C.coral), i * 6.9, 1.9, 0, train); mesh(new T.BoxGeometry(6.44, 0.5, 2.34), mat(C.cobalt), i * 6.9, 1.1, 0, train);
      mesh(new T.BoxGeometry(5.4, 0.9, 2.36), new T.MeshBasicMaterial({ color: 0xffe3a1 }), i * 6.9, 2.3, 0, train);
    }
    live.push(t => { train.position.set(-7 + Math.sin(t * 0.13) * 27, 0.2, 43); });
  }
  const beam = new T.Group();
  { // Lighthouse
    const x = 61, z = 31;
    cyl(3.4, 4, 1, C.white, x, 0, z, 16); solid(x, z, 6.5, 6.5);
    for (let i = 0; i < 5; i++) cyl(2.05 - i * 0.2, 2.25 - i * 0.2, 2.5, i % 2 ? C.white : C.coral, x, 1 + i * 2.5, z, 16);
    cyl(1.9, 1.9, 0.3, C.ink, x, 13.5, z, 16); cyl(1.75, 0.1, 0.1, C.ink, x, 15.5, z, 16);
    put(new T.ConeGeometry(1.8, 1.5, 16), C.coral, x, 16.3, z);
    mesh(new T.CylinderGeometry(0.95, 0.95, 1.8, 12), new T.MeshBasicMaterial({ color: 0xffe08a }), x, 14.6, z);
    beam.position.set(x, 14.6, z); scene.add(beam);
    const fc = document.createElement('canvas'); fc.width = 2; fc.height = 64; const fg = fc.getContext('2d'), gr = fg.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); fg.fillStyle = gr; fg.fillRect(0, 0, 2, 64); const fade = new T.CanvasTexture(fc);
    for (const d of [0, Math.PI]) {
      const g = new T.ConeGeometry(5, 42, 20, 1, true); g.translate(0, -21, 0); g.rotateZ(Math.PI / 2);
      const b = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffe9a8, alphaMap: fade, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, fog: false }));
      b.rotation.y = d; beam.add(b);
    }
    live.push(t => { beam.rotation.y = t * 0.45; });
    block(3.4, 2.2, 2.8, C.white, 63.4, 25.2, 0); solid(63.4, 25.2, 3.4, 2.8);
  }

  /* ---------- road signs in the city ---------- */
  function sign(text, x, z, ry = 0.35) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
    const draw = () => {
      g.fillStyle = '#1747b8'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.roundRect(11, 11, 490, 106, 16); g.stroke();
      g.fillStyle = '#fff'; g.font = '800 52px Overpass, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 69, 460); tx.needsUpdate = true;
    };
    clear.push([x - 4, x + 5, z - 1, z + 7]);
    draw(); document.fonts?.load('800 52px Overpass').then(draw).catch(() => {});
    const grp = new T.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; scene.add(grp);
    const post = mat(0xaab4c4);
    mesh(new T.BoxGeometry(6.4, 1.6, 0.16), [post, post, post, post, new T.MeshBasicMaterial({ map: tx }), post], 0, 3.4, 0, grp);
    for (const d of [-2.2, 2.2]) mesh(new T.BoxGeometry(0.16, 3, 0.16), post, d, 1.4, -0.05, grp);
  }
  sign(NAMES.studio, -21, -3.4, 0.5); sign(NAMES.factory, 9.5, -3.4, -0.3); sign(NAMES.bridge, 47.5, 5, -0.2); sign(NAMES.library, -9, 25.6, 0.2);
  sign(NAMES.mast, 20.5, 25.6, 0.3); sign(NAMES.workshop, -35, 3.4, 0.6); sign(NAMES.testsite, 7.4, -34.4, 0.4); sign(NAMES.station, -9, 34.4, -0.2); sign(NAMES.lighthouse, 56.6, 36, 0.4);

  /* ---------- trees ---------- */
  const spots = [];
  const blocked = (x, z, pad) => solids.some(s => x > s[0] - pad && x < s[1] + pad && z > s[2] - pad && z < s[3] + pad);
  const onRoad = (x, z) => (Math.abs(x) < 33 && Math.abs(z) < 33 && [-30, 0, 30].some(k => Math.abs(x - k) < 3.1 || Math.abs(z - k) < 3.1)) || (Math.abs(z) < 3.6 && x > 0) || (Math.abs(z - 30) < 3.4 && x > 0);
  for (let i = 0; i < 1500 && spots.length < 190; i++) {
    const r = rnd(); let x, z;
    if (r < 0.8) { x = (rnd() - 0.5) * 91; z = (rnd() - 0.5) * 91; if (Math.hypot(Math.max(0, Math.abs(x) - 38), Math.max(0, Math.abs(z) - 38)) > 7) continue; }
    else if (r < 0.95) { x = 67 + rnd() * 26; z = (rnd() - 0.5) * 33; } else { x = 55 + rnd() * 12; z = 24 + rnd() * 12; }
    if (!onRoad(x, z) && !blocked(x, z, 1.5) && !clear.some(s => x > s[0] && x < s[1] && z > s[2] && z < s[3])) spots.push([x, z, 0.7 + rnd() * 0.7]);
  }
  const crown = new T.InstancedMesh(new T.IcosahedronGeometry(1.15, 0), mat(0xffffff), spots.length);
  const trunk = new T.InstancedMesh(new T.CylinderGeometry(0.16, 0.22, 1.2, 5), mat(0x8a6a4f), spots.length);
  { const o = new T.Object3D(), c = new T.Color();
    spots.forEach(([x, z, s], i) => {
      o.position.set(x, 0.75 * s, z); o.scale.setScalar(s); o.rotation.set(0, i, 0); o.updateMatrix(); trunk.setMatrixAt(i, o.matrix);
      o.position.y = 2.1 * s; o.scale.set(s, s * 1.25, s); o.updateMatrix(); crown.setMatrixAt(i, o.matrix); crown.setColorAt(i, c.set(pick([0x3f9b6b, 0x57ab62, 0x2f8a78, 0x7db653])));
    }); crown.castShadow = trunk.castShadow = true; scene.add(crown, trunk); }

  /* ---------- bake static geometry ---------- */
  const plainMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const facadeMat = new T.MeshLambertMaterial({ vertexColors: true, map: windows(false), emissive: 0xffffff, emissiveMap: windows(true), emissiveIntensity: 0 });
  const bake = (list, m) => { list.forEach(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); }); const o = new T.Mesh(T.mergeGeometries(list), m); o.castShadow = o.receiveShadow = true; scene.add(o); };
  bake(plain, plainMat); bake(facade, facadeMat);

  /* ---------- traffic ---------- */
  const carN = 22, cars = new T.InstancedMesh(new T.BoxGeometry(2.1, 0.95, 1.1), mat(0xffffff), carN), cabs = new T.InstancedMesh(new T.BoxGeometry(1.1, 0.6, 0.95), mat(0x33415f), carN);
  cars.castShadow = true; cars.frustumCulled = cabs.frustumCulled = false; scene.add(cars, cabs);
  for (let i = 0; i < carN; i++) cars.setColorAt(i, new T.Color([C.coral, C.white, C.teal, C.marigold, 0x7ea2f3][i % 5]));
  const loop = (cx, cz, h, s) => { const L = h * 2; s = ((s % (L * 4)) + L * 4) % (L * 4); const k = Math.floor(s / L), p = s - k * L; return k === 0 ? [cx - h + p, cz + h, 0] : k === 1 ? [cx + h, cz + h - p, Math.PI / 2] : k === 2 ? [cx + h - p, cz - h, Math.PI] : [cx - h, cz - h + p, -Math.PI / 2]; };
  const co = new T.Object3D();
  live.push(t => {
    for (let i = 0; i < carN; i++) {
      let p;
      if (i < 6) p = loop(0, 0, 31, t * 5 + i * 41);
      else if (i < 16) { const b = i % 4; p = loop(b & 1 ? 15 : -15, b & 2 ? 15 : -15, 14, t * (3.4 + b * 0.4) + i * 23); }
      else { const s = (t * 5 + (i - 16) * 18) % 108; p = s < 54 ? [33 + s, 1, 0] : [33 + 108 - s, -1, Math.PI]; }
      co.position.set(p[0], 0.75, p[1]); co.rotation.set(0, p[2], 0); co.updateMatrix(); cars.setMatrixAt(i, co.matrix);
      co.position.y = 1.45; co.updateMatrix(); cabs.setMatrixAt(i, co.matrix);
    }
    cars.instanceMatrix.needsUpdate = cabs.instanceMatrix.needsUpdate = true;
  });

  /* ---------- clouds carry the platforms he designs on ---------- */
  const cloudMat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.25 });
  ['AWS', 'Azure', 'Google Cloud', 'Databricks', 'Snowflake'].forEach((name, i) => {
    const g = new T.Group(); scene.add(g);
    [[0, 0, 2.6], [2.6, -0.3, 2], [-2.7, -0.3, 2.1], [4.6, -0.8, 1.3], [-4.7, -0.8, 1.4]].forEach(([x, y, r]) => { const b = new T.Mesh(new T.SphereGeometry(r, 14, 10), cloudMat); b.position.set(x, y, 0); b.scale.y = 0.75; g.add(b); });
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const k = c.getContext('2d'), tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    const draw = () => { k.clearRect(0, 0, 512, 96); k.font = '800 66px Overpass, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = '#1747b8'; k.fillText(name, 256, 54); tx.needsUpdate = true; };
    draw(); document.fonts?.load('800 66px Overpass').then(draw).catch(() => {});
    const label = new T.Mesh(new T.PlaneGeometry(9, 1.7), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); label.position.set(0, -0.2, 2.75); g.add(label);
    const base = [[-44, 31, -34], [-6, 36, -52], [36, 33, -40], [66, 30, -22], [-58, 28, 2]][i];
    live.push(t => { g.position.set(base[0] + Math.sin(t * 0.06 + i) * 5, base[1] + Math.sin(t * 0.4 + i * 2) * 0.5, base[2]); g.lookAt(camera.position.x, g.position.y, camera.position.z); });
  });

  /* ---------- pin and van ---------- */
  const pin = new T.Group(); scene.add(pin);
  { const p = new T.Mesh(new T.OctahedronGeometry(1.1), new T.MeshLambertMaterial({ color: C.marigold, emissive: C.marigold, emissiveIntensity: 0.35, flatShading: true })); p.scale.y = 1.4; p.castShadow = true; pin.add(p); }
  const PIN_Y = { start: 34, studio: 31, factory: 15.5, bridge: 17, library: 17.5, mast: 31, workshop: 9, testsite: 12, station: 9, lighthouse: 20.5 };

  const van = new T.Group(); scene.add(van); van.visible = false;
  mesh(new T.BoxGeometry(2.7, 1.35, 1.5), mat(C.marigold), -0.2, 1.15, 0, van); mesh(new T.BoxGeometry(0.9, 0.95, 1.45), mat(C.marigold), 1.5, 0.95, 0, van);
  mesh(new T.BoxGeometry(0.5, 0.5, 1.3), mat(0x33415f), 1.6, 1.4, 0, van); mesh(new T.BoxGeometry(1.4, 0.9, 1.54), mat(C.white), -0.4, 1.2, 0, van);
  const wheels = []; for (const x of [-1, 1.2]) for (const z of [-0.75, 0.75]) { const w = mesh(new T.CylinderGeometry(0.42, 0.42, 0.3, 10), mat(0x222b40), x, 0.45, z, van); w.rotation.x = Math.PI / 2; wheels.push(w); }
  const heads = new T.PointLight(0xffdf9a, 0, 26, 1.4); heads.position.set(4, 2, 0); van.add(heads);

  /* ---------- light of day ---------- */
  const ca = new T.Color(), cb = new T.Color(), mixc = (a, b, t) => ca.set(a).lerp(cb.set(b), t);
  let shownDay = -1;
  function setDay(d) {
    if (Math.abs(d - shownDay) < 0.002) return; shownDay = d;
    let i = 0; while (i < SKY.length - 2 && d > SKY[i + 1].d) i++;
    const a = SKY[i], b = SKY[i + 1], t = clamp((d - a.d) / (b.d - a.d));
    const top = '#' + mixc(a.top, b.top, t).getHexString(), low = mixc(a.low, b.low, t); scene.fog.color.copy(low);
    canvas.style.background = `linear-gradient(${top} 0%, #${low.getHexString()} var(--hz, 20%))`;
    sun.color.copy(mixc(a.sun, b.sun, t)); sun.intensity = lerp(a.si, b.si, t); hemi.intensity = lerp(a.hi, b.hi, t);
    water.material.color.copy(mixc(a.water, b.water, t));
    const lit = lerp(a.lit, b.lit, t); facadeMat.emissiveIntensity = lit; cloudMat.emissiveIntensity = 0.25 - 0.12 * clamp(lit); heads.intensity = lit * 60;
    beam.children.forEach(m => { m.material.opacity = 0.42 * clamp(lit); }); beam.visible = lit > 0.05;
    const ang = lerp(0.6, 2.6, d); sun.position.set(Math.cos(ang) * 110 + 12, 78 - 26 * Math.abs(d - 0.4), 74); sun.target.position.set(12, 0, 0);
    document.documentElement.classList.toggle('night', d > 0.8);
  }

  /* ---------- tour camera ---------- */
  let W = 1, H = 1, narrow = false;
  function resize() { W = innerWidth; H = innerHeight; narrow = W < 860; renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = narrow ? 46 : 32; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();

  const ids = Object.keys(STOPS), pos = new T.Vector3(), look = new T.Vector3(), cPos = new T.Vector3(...STOPS.start.cam), cLook = new T.Vector3();
  let progress = 0, offX = 0, offY = 0.2, mode = 'tour', day = 0;
  const ptr = { x: 0, y: 0 }; addEventListener('pointermove', ev => { ptr.x = ev.clientX / innerWidth - 0.5; ptr.y = ev.clientY / innerHeight - 0.5; }, { passive: true });
  function tour(dt, t, snap) {
    const p = clamp(progress, 0, ids.length - 1), i = Math.min(ids.length - 2, Math.floor(p)), a = STOPS[ids[i]], b = STOPS[ids[i + 1]];
    let f = clamp((p - i - 0.22) / 0.56); f = reduced ? Math.round(f) : f * f * (3 - 2 * f);
    pos.set(...a.cam).lerp(v1.set(...b.cam), f); look.set(...a.at).lerp(v1.set(...b.at), f);
    pos.y += Math.sin(f * Math.PI) * Math.min(22, v1.set(...a.cam).distanceTo(v2.set(...b.cam)) * 0.22);
    if (narrow) pos.sub(look).multiplyScalar(p < 1 ? lerp(1.4, 1.12, f) : 1.12).add(look);
    if (!reduced) { pos.x += ptr.x * 3; pos.y -= ptr.y * 2; }
    const k = snap || reduced ? 1 : 1 - Math.exp(-dt * 5); cPos.lerp(pos, k); cLook.lerp(look, k);
    const side = s => (s === 'left' ? -1 : 1); offX = narrow ? 0 : lerp(side(a.side), side(b.side), f) * (p < 1 ? lerp(0.23, 0.19, f) : 0.19);
    offY = p < 1 ? lerp(-0.24, 0.2, f) : 0.2;
    camera.position.copy(cPos); camera.lookAt(cLook); camera.setViewOffset(W, H, offX * W, narrow ? H * offY : 0, W, H);
    day = lerp(a.day, b.day, f); setDay(day);
    pin.visible = true; pin.position.set(look.x, lerp(PIN_Y[ids[i]], PIN_Y[ids[i + 1]], f) + Math.sin(t * 2) * 0.4, look.z); pin.rotation.y = t;
  }

  /* ---------- driving ---------- */
  const car = { x: 0, z: 14, a: Math.PI / 2, v: 0 }, keys = { up: 0, down: 0, left: 0, right: 0 };
  const land = (x, z) => (Math.abs(x) < 47 && Math.abs(z) < 47) || (x > 66 && x < 93 && Math.abs(z) < 17.5) || (x > 45 && x < 68 && Math.abs(z) < 2) || (x > 45 && x < 56 && Math.abs(z - 30) < 2) || Math.hypot(x - 61, z - 30) < 7.6;
  const free = (x, z) => land(x, z) && !blocked(x, z, 1);
  function drive(dt, t) {
    const gas = keys.up - keys.down, turn = keys.left - keys.right;
    car.v += gas * 26 * dt; car.v *= Math.exp(-dt * (gas ? 1.1 : 2.6)); car.v = clamp(car.v, -8, 19);
    car.a += turn * dt * 2.3 * clamp(Math.abs(car.v) / 5) * (car.v < -0.2 ? -1 : 1);
    const nx = car.x + Math.cos(car.a) * car.v * dt, nz = car.z - Math.sin(car.a) * car.v * dt;
    if (free(nx, nz)) { car.x = nx; car.z = nz; } else if (free(nx, car.z)) { car.x = nx; car.v *= 0.94; } else if (free(car.x, nz)) { car.z = nz; car.v *= 0.94; } else car.v *= -0.3;
    van.position.set(car.x, 0.05, car.z); van.rotation.set(0, car.a, -turn * 0.0 + car.v * 0.002); wheels.forEach(w => { w.rotation.y -= car.v * dt * 2; });
    const cx = Math.cos(car.a), cz = -Math.sin(car.a);
    pos.set(car.x - cx * 17, 14.5, car.z - cz * 17); look.set(car.x + cx * 6, 1.5, car.z + cz * 6);
    const k = reduced ? 1 : 1 - Math.exp(-dt * 3.4); cPos.lerp(pos, k); cLook.lerp(look, reduced ? 1 : 1 - Math.exp(-dt * 6));
    camera.position.copy(cPos); camera.lookAt(cLook); camera.setViewOffset(W, H, 0, 0, W, H);
    day += (0.7 - day) * Math.min(1, dt); setDay(day);
    let near = null; for (const id in DOORS) if (Math.hypot(DOORS[id][0] - car.x, DOORS[id][1] - car.z) < 6.5) near = id;
    api.onNear?.(near);
    const n = api.nextStop && DOORS[api.nextStop]; pin.visible = !!n; if (n) { pin.position.set(n[0], 6 + Math.sin(t * 2.4) * 0.5, n[1]); pin.rotation.y = t * 1.5; }
  }

  // keep the sky gradient meeting the sea exactly at the horizon
  let hz = -1; const dir = new T.Vector3();
  function horizon() {
    camera.getWorldDirection(dir); const pitch = Math.asin(dir.y), n = Math.tan(-pitch - 0.02) / Math.tan(camera.fov * Math.PI / 360);
    const y = Math.round((0.5 - n * 0.5 - (narrow && mode === 'tour' ? offY : 0)) * 100); if (y !== hz) { hz = y; canvas.style.setProperty('--hz', Math.max(3, y) + '%'); }
  }

  /* ---------- loop ---------- */
  let last = performance.now(), time = 12, first = true, paused = false, slow = 0, frames = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || paused) { last = now; return; }
    const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
    if (!reduced || mode === 'drive') time += dt;
    if (!reduced || first) live.forEach(f => f(time));
    mode === 'drive' ? drive(dt, time) : tour(dt, reduced ? 0 : time, first);
    horizon(); first = false; renderer.render(scene, camera);
    // drop detail once on slow devices instead of stuttering
    if (++frames > 20 && frames < 120) { if (raw > 0.04) slow++; if (slow > 45) { renderer.setPixelRatio(1); renderer.shadowMap.autoUpdate = false; resize(); slow = -1e9; } }
  }
  requestAnimationFrame(frame);

  const api = {
    ids, keys, car, onNear: null, nextStop: null, names: NAMES,
    setProgress(p) { progress = p; },
    setPaused(p) { paused = p; },
    enterDrive() { mode = 'drive'; van.visible = true; Object.assign(car, { x: 1, z: 18, a: Math.PI / 2, v: 0 }); },
    leaveDrive() { mode = 'tour'; van.visible = false; for (const k in keys) keys[k] = 0; }
  };
  return api;
}
