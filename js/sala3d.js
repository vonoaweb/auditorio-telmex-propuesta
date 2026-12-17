// Modelo 3D ilustrativo de la sala del Auditorio TELMEX para la propuesta de Vonoa Web.
// Las secciones salen del plano publicado en auditorio-telmex.com (telmex.svg) y las cifras de su sitio.
import * as THREE from './three.module.min.js';
import { SALA } from './sala-data.js';

const root = document.getElementById('s3');
const canvas = document.getElementById('s3c');
if (root && canvas) {
  try { init(); } catch (err) { console.error(err); root.classList.add('s3-nogl'); }
}

function init() {
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST) { root.classList.add('s3-nogl'); return; }
  gsap.registerPlugin(ST);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = n => Math.round(n).toLocaleString('es-MX');
  const MIN = 2658, MAX = 9163, PLATEA_N = 468, STAGE_H = 1.2;
  const COL = {
    bg: 0x0c0d10, ground: 0x111317, top: 0x272a32, side: 0x181a1f, band: 0x1d2026,
    off: 0x41444d, on: 0xf3efe6, red: 0xe3261c, redDim: 0x74180f,
    stage: 0xe3261c, stageSide: 0x8a160f, portal: 0x2c2f37
  };
  const c3 = h => new THREE.Color(h);
  const ZONES = [
    { k: 'roja', name: 'Zona Roja', from: 1, to: 7 },
    { k: 'azul', name: 'Zona Azul', from: 8, to: 13 },
    { k: 'verde', name: 'Zona Verde', from: 14, to: 16 },
    { k: 'plateada', name: 'Zona Plateada', from: 17, to: 23 },
    { k: 'morada', name: 'Zona Morada', from: 24, to: 43 },
    { k: 'naranja', name: 'Zona Naranja', from: 44, to: 61 },
    { k: 'amarilla', name: 'Zona Amarilla', from: 62, to: 71 }
  ];
  const ZBY = Object.fromEntries(ZONES.map(z => [z.k, z]));

  /* ---------------- render ---------------- */
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) { root.classList.add('s3-nogl'); return; }
  const small = matchMedia('(max-width: 760px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.6 : 2));
  renderer.setClearColor(COL.bg, 1);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(COL.bg, 150, 340);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.2, 900);
  scene.add(new THREE.HemisphereLight(0xf7f2ea, 0x101114, 1.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(-50, 110, 80); scene.add(key);
  const rim = new THREE.DirectionalLight(0xe3261c, 0.7); rim.position.set(40, 30, -60); scene.add(rim);

  /* ---------------- datos ---------------- */
  const hAt = (g, r) => g === 'platea' ? 0
    : g === 'luneta' ? 0.6 + Math.max(0, r - 22) * 0.32
    : g === 'balcon1' ? 9.6 + Math.max(0, r - 47) * 0.46
    : 16.8 + Math.max(0, r - 60) * 0.5;
  const RANK = { platea: 0, luneta: 1, balcon1: 2, balcon2: 3 };

  const secs = SALA.secs.map(s => ({ id: s.id, num: +s.id, z: s.z, g: s.g, n: s.n, P: s.p }));
  allocate(secs.filter(s => s.g === 'platea'), PLATEA_N);
  allocate(secs.filter(s => s.g !== 'platea'), MAX - PLATEA_N);

  const seats = [];
  for (const s of secs) {
    s.tris = THREE.ShapeUtils.triangulateShape(s.P.map(([x, z]) => new THREE.Vector2(x, z)), []);
    s.H = s.P.map(([x, z]) => hAt(s.g, Math.hypot(x, z)));
    const list = seatsFor(s.P, s.target);
    s.seat0 = seats.length; s.seatN = list.length;
    for (const p of list) {
      const fy = floorY(p.x, p.z, s);
      seats.push({ x: p.x, y: fy == null ? hAt(s.g, p.r) : fy, z: p.z, r: p.r, a: p.a, sec: s, g: s.g, zone: s.z });
    }
  }
  const N = seats.length;
  if (N !== MAX) console.warn('Lugares generados:', N);

  const order = seats.map((_, i) => i).sort((i, j) => {
    const A = seats[i], B = seats[j];
    return (RANK[A.g] - RANK[B.g]) || (A.r - B.r) || (Math.abs(A.a) - Math.abs(B.a));
  });
  const rankOf = new Int32Array(N); order.forEach((idx, k) => { rankOf[idx] = k; });
  const LUNETA_MAX = seats.filter(s => s.g === 'platea' || s.g === 'luneta').length;
  const plateaIdx = seats.map((s, i) => s.g === 'platea' ? i : -1).filter(i => i >= 0);

  let rmin = Infinity, rmax = 0;
  for (const s of seats) { rmin = Math.min(rmin, s.r); rmax = Math.max(rmax, s.r); }
  const delay = new Float32Array(N);
  seats.forEach((s, i) => { delay[i] = (s.r - rmin) / (rmax - rmin) * 0.78 + Math.random() * 0.03; });

  // frente del escenario (centro del borde del plano)
  const stX = (Math.min(...SALA.stage.map(p => p[0])) + Math.max(...SALA.stage.map(p => p[0]))) / 2;
  const stZ = Math.max(...SALA.stage.map(p => p[1]));
  let farIdx = 0, farD = 0;
  seats.forEach((s, i) => { const d = Math.hypot(s.x - stX, s.z - stZ); if (d > farD) { farD = d; farIdx = i; } });
  // su sitio dice que el lugar más lejano está a 64 m: calibramos las distancias del modelo a ese dato
  const DSCALE = 64 / farD;

  /* ---------------- geometría ---------------- */
  class Builder {
    constructor() { this.p = []; this.c = []; }
    tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b); }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    mesh() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.computeVertexNormals();
      return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    }
  }
  function addBlock(B, P, tris, H, bottom, top, side) {
    const T = P.map(([x, z], i) => [x, H[i], z]);
    for (const [a, b, c] of tris) B.tri(T[a], T[b], T[c], top);
    for (let i = 0; i < P.length; i++) {
      const j = (i + 1) % P.length, a = T[i], b = T[j];
      B.quad(a, b, [b[0], bottom, b[2]], [a[0], bottom, a[2]], side);
    }
  }
  const flat = (P, y) => ({ P, tris: THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, z)), []), H: P.map(() => y) });

  const cTop = c3(COL.top), cSide = c3(COL.side), cBand = c3(COL.band);
  const BB = new Builder(), BP = new Builder(), BR = new Builder();
  for (const s of secs) {
    if (s.g === 'platea') {
      addBlock(BP, s.P, s.tris, s.H, -2.6, cTop, cSide);
      addBlock(BR, s.P, s.tris, s.H, -2.6, c3(COL.stage), c3(COL.stageSide));
    } else addBlock(BB, s.P, s.tris, s.H, 0, cTop, cSide);
  }
  const band = flat(SALA.band, 8.4); addBlock(BB, band.P, band.tris, band.H, 0, cBand, cSide);
  const blocks = BB.mesh(); scene.add(blocks);
  const plateaMesh = BP.mesh(); scene.add(plateaMesh);
  const plateaRed = BR.mesh(); plateaRed.visible = false; scene.add(plateaRed);

  // escenario: borde del plano + caja de 33 x 24 m
  const BS = new Builder();
  const lip = flat(SALA.stage, STAGE_H); addBlock(BS, lip.P, lip.tris, lip.H, 0, c3(COL.stage), c3(COL.stageSide));
  const rect = flat([[stX - 16.5, -20], [stX + 16.5, -20], [stX + 16.5, 3], [stX - 16.5, 3]], STAGE_H);
  addBlock(BS, rect.P, rect.tris, rect.H, 0, c3(0xc8211a), c3(COL.stageSide));
  scene.add(BS.mesh());
  const portalMat = new THREE.MeshLambertMaterial({ color: COL.portal });
  const box = (w, h, d, x, y, z, mat = portalMat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); scene.add(m); return m; };
  box(1.6, 16, 2, stX - 14.2, 8, 2.6); box(1.6, 16, 2, stX + 14.2, 8, 2.6); box(30, 2, 2, stX, 16, 2.6);
  box(36, 20, 0.6, stX, 10, -20.4, new THREE.MeshLambertMaterial({ color: 0x15171c }));

  // piso con hueco para el foso
  const hullPts = hull(secs.filter(s => s.g === 'platea').flatMap(s => s.P));
  const hc = hullPts.reduce((a, p) => [a[0] + p[0] / hullPts.length, a[1] + p[1] / hullPts.length], [0, 0]);
  const hullX = hullPts.map(([x, z]) => [hc[0] + (x - hc[0]) * 1.03, hc[1] + (z - hc[1]) * 1.03]);
  const gshape = new THREE.Shape(); gshape.absarc(0, -30, 150, 0, Math.PI * 2, false);
  const hole = new THREE.Path(); hullX.forEach(([x, z], i) => i ? hole.lineTo(x, -z) : hole.moveTo(x, -z)); hole.closePath();
  gshape.holes.push(hole);
  const groundGeo = new THREE.ShapeGeometry(gshape, 64); groundGeo.rotateX(-Math.PI / 2);
  scene.add(new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ color: COL.ground })));
  const BF = new Builder(); const pit = flat(hullX, -5.5);
  for (const [a, b, c] of pit.tris) BF.tri([hullX[a][0], -5.5, hullX[a][1]], [hullX[b][0], -5.5, hullX[b][1]], [hullX[c][0], -5.5, hullX[c][1]], c3(0x0f1013));
  for (let i = 0; i < hullX.length; i++) { const a = hullX[i], b = hullX[(i + 1) % hullX.length]; BF.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], -5.5, b[1]], [a[0], -5.5, a[1]], cSide); }
  scene.add(BF.mesh());

  // piso continuo bajo las secciones (rejilla polar): los pasillos se ven como pasillos y el fondo como un muro
  {
    const outl = [SALA.lower, SALA.upper, SALA.band];
    let r0 = Infinity, r1 = 0, A0 = Infinity, A1 = -Infinity;
    for (const P of outl) for (const [x, z] of P) { const r = Math.hypot(x, z), a = Math.atan2(x, z); r0 = Math.min(r0, r); r1 = Math.max(r1, r); A0 = Math.min(A0, a); A1 = Math.max(A1, a); }
    const DR = 0.9, DA = 0.012, nr = Math.ceil((r1 - r0) / DR), na = Math.ceil((A1 - A0) / DA);
    const pol = (i, j) => { const r = r0 + i * DR, a = A0 + j * DA; return [Math.sin(a) * r, Math.cos(a) * r, r]; };
    const tiers = secs.filter(s => s.g !== 'platea');
    const bb = tiers.map(s => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const [x, z] of s.P) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } return [a, b, c, d]; });
    const near = (x, z, pad) => tiers.filter((s, k) => x > bb[k][0] - pad && x < bb[k][1] + pad && z > bb[k][2] - pad && z < bb[k][3] + pad);
    const heightAt = (x, z, r) => {
      for (const s of near(x, z, 0)) if (inPoly(x, z, s.P)) { const y = floorY(x, z, s); return (y == null ? hAt(s.g, r) : y) - 0.3; }
      if (inPoly(x, z, SALA.band)) return 8.1;
      let best = null, bd = Infinity;
      for (const s of near(x, z, 5)) { const d = edgeDist(x, z, s.P); if (d < bd) { bd = d; best = s; } }
      return best ? Math.max(0.2, hAt(best.g, r) - 0.3) : 0.2;
    };
    const W = na + 1, Hs = new Float32Array((nr + 1) * W);
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const [x, z, r] = pol(i, j); Hs[i * W + j] = heightAt(x, z, r); }
    const inc = new Uint8Array(nr * na);
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
      const r = r0 + (i + 0.5) * DR, a = A0 + (j + 0.5) * DA, x = Math.sin(a) * r, z = Math.cos(a) * r;
      inc[i * na + j] = outl.some(P => inPoly(x, z, P)) && !inPoly(x, z, hullX) && !inPoly(x, z, SALA.stage) ? 1 : 0;
    }
    const BT = new Builder(), cT = c3(0x1b1d23);
    const V = (i, j) => { const p = pol(i, j); return [p[0], Hs[i * W + j], p[1]]; };
    const Vb = (i, j) => { const p = pol(i, j); return [p[0], 0, p[1]]; };
    const on = (i, j) => i >= 0 && j >= 0 && i < nr && j < na && inc[i * na + j] === 1;
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) {
      if (!on(i, j)) continue;
      const a = V(i, j), b = V(i + 1, j), c = V(i + 1, j + 1), d = V(i, j + 1);
      BT.quad(a, b, c, d, cT);
      if (!on(i - 1, j)) BT.quad(a, d, Vb(i, j + 1), Vb(i, j), cSide);
      if (!on(i + 1, j)) BT.quad(b, c, Vb(i + 1, j + 1), Vb(i + 1, j), cSide);
      if (!on(i, j - 1)) BT.quad(a, b, Vb(i + 1, j), Vb(i, j), cSide);
      if (!on(i, j + 1)) BT.quad(d, c, Vb(i + 1, j + 1), Vb(i, j + 1), cSide);
    }
    scene.add(BT.mesh());
  }

  // luces de escenario
  const beams = [[-8, COL.on, 0.07], [0, COL.red, 0.13], [8, COL.on, 0.07]].map(([dx, col, op], k) => {
    const g = new THREE.ConeGeometry(5.5, 24, 40, 1, true); g.translate(0, -12, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(stX + dx, 25, -5); m.userData.base = op; m.userData.k = k; scene.add(m); return m;
  });

  // lugares
  const seatGeo = new THREE.BoxGeometry(0.46, 0.5, 0.46); seatGeo.translate(0, 0.25, 0);
  const seatMesh = new THREE.InstancedMesh(seatGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
  seatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); seatMesh.frustumCulled = false; scene.add(seatMesh);

  // público de pie (acceso general), solo ilustrativo
  const crowdPts = [];
  const pSecs = secs.filter(s => s.g === 'platea');
  for (const s of pSecs) {
    const xs = s.P.map(p => p[0]), zs = s.P.map(p => p[1]);
    const want = Math.round(s.target * 1.5); let tries = 0, got = 0;
    while (got < want && tries++ < want * 40) {
      const x = Math.min(...xs) + Math.random() * (Math.max(...xs) - Math.min(...xs));
      const z = Math.min(...zs) + Math.random() * (Math.max(...zs) - Math.min(...zs));
      if (inPoly(x, z, s.P) && edgeDist(x, z, s.P) > 0.3) { crowdPts.push([x, z]); got++; }
    }
  }
  const crowdGeo = new THREE.CylinderGeometry(0.2, 0.2, 1.6, 6); crowdGeo.translate(0, 0.8, 0);
  const crowd = new THREE.InstancedMesh(crowdGeo, new THREE.MeshLambertMaterial({ color: COL.on }), crowdPts.length);
  { const m = new THREE.Matrix4(); crowdPts.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); crowd.setMatrixAt(i, m); }); }
  crowd.frustumCulled = false; crowd.visible = false; scene.add(crowd);

  // mampara móvil (ilustrativa) entre luneta y balcones
  const bandA = SALA.band.map(([x, z]) => Math.atan2(x, z));
  const bandR = Math.max(...SALA.band.map(([x, z]) => Math.hypot(x, z)));
  const a0 = Math.min(...bandA) - 0.04, a1 = Math.max(...bandA) + 0.04, CR = bandR + 0.9, CH = 21;
  const cg = new THREE.CylinderGeometry(CR, CR, 1, 120, 1, true, a0, a1 - a0); cg.translate(0, 0.5, 0);
  const curtain = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: COL.red, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
  const ctg = new THREE.CylinderGeometry(CR + 0.05, CR + 0.05, 0.35, 120, 1, true, a0, a1 - a0);
  const curtainTop = new THREE.Mesh(ctg, new THREE.MeshBasicMaterial({ color: COL.on, side: THREE.DoubleSide }));
  curtain.visible = curtainTop.visible = false; scene.add(curtain, curtainTop);

  // línea de 64 m
  const far = seats[farIdx];
  const dA = new THREE.Vector3(stX, STAGE_H + 0.4, stZ), dB = new THREE.Vector3(far.x, far.y + 0.9, far.z), dLen = dA.distanceTo(dB);
  const redMat = new THREE.MeshBasicMaterial({ color: COL.red });
  const barG = new THREE.CylinderGeometry(0.3, 0.3, 1, 10); barG.translate(0, 0.5, 0);
  const dimBar = new THREE.Mesh(barG, redMat); dimBar.position.copy(dA);
  dimBar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dB.clone().sub(dA).normalize());
  const dotG = new THREE.SphereGeometry(1, 16, 12);
  const dimA = new THREE.Mesh(dotG, redMat), dimB = new THREE.Mesh(dotG, redMat); dimA.position.copy(dA); dimB.position.copy(dB);
  const dim = new THREE.Group(); dim.add(dimBar, dimA, dimB); dim.visible = false; scene.add(dim);
  function showDim(on) {
    gsap.killTweensOf(dimBar.scale); gsap.killTweensOf(dimB.scale);
    dim.visible = on; if (!on) return;
    if (reduced) { dimBar.scale.set(1, dLen, 1); dimB.scale.setScalar(1); return; }
    dimBar.scale.set(1, 0.001, 1); dimB.scale.setScalar(0.001);
    gsap.to(dimBar.scale, { y: dLen, duration: 1.3, delay: 0.7, ease: 'power2.inOut' });
    gsap.to(dimB.scale, { x: 1, y: 1, z: 1, duration: 0.45, delay: 1.95, ease: 'back.out(3)' });
  }

  /* ---------------- etiquetas ---------------- */
  const labelWrap = document.getElementById('s3labels');
  const labels = {};
  const centroid = f => { let x = 0, y = 0, z = 0, n = 0; seats.forEach(s => { if (f(s)) { x += s.x; y += s.y; z += s.z; n++; } }); return new THREE.Vector3(x / n, y / n + 3, z / n); };
  function mkLabel(k, text, pos, cls = '') {
    const el = document.createElement('div'); el.className = 's3-label ' + cls; el.textContent = text;
    labelWrap.appendChild(el); labels[k] = { el, pos, on: false };
  }
  mkLabel('stage', 'Escenario · 33 × 24 m', new THREE.Vector3(stX, 7, -3));
  mkLabel('platea', 'Platea · 468 butacas', centroid(s => s.g === 'platea'));
  mkLabel('luneta', 'Luneta', centroid(s => s.g === 'luneta'));
  mkLabel('balcones', 'Balcones', centroid(s => s.g === 'balcon1' || s.g === 'balcon2'));
  mkLabel('mampara', 'Mampara móvil (ilustrativa)', new THREE.Vector3(0, CH + 2, CR), 'red');
  mkLabel('dim', '64 m', new THREE.Vector3((stX + far.x) / 2, (far.y + STAGE_H) / 2 + 3, (stZ + far.z) / 2), 'red big');
  const showLabels = keys => { for (const k in labels) labels[k].on = keys.includes(k); };
  const lv = new THREE.Vector3();
  function updateLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const k in labels) {
      const L = labels[k];
      if (!L.on) { L.el.classList.remove('on'); continue; }
      lv.copy(L.pos); if (k === 'platea') lv.y += anim.platY; if (k === 'mampara') lv.y = CH * anim.curtain + 2;
      lv.project(camera);
      const vis = lv.z < 1 && Math.abs(lv.x) < 1.05 && Math.abs(lv.y) < 1.05 && !(k === 'mampara' && anim.curtain < 0.3);
      L.el.classList.toggle('on', vis);
      if (vis) L.el.style.transform = `translate(${((lv.x * 0.5 + 0.5) * w).toFixed(1)}px,${((-lv.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }

  /* ---------------- estado y animación ---------------- */
  const anim = { rise: 0, platY: 0, platS: 1, crowd: 0, curtain: 0, lit: 0 };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  function seatMatrix(i) {
    const s = seats[i];
    let k = Math.min(1, Math.max(0, (anim.rise * 1.05 - delay[i]) / 0.2)); k = k * k * (3 - 2 * k);
    let y = s.y - (1 - k) * 2.2;
    if (s.g === 'platea') { y += anim.platY; k *= anim.platS; }
    const sc = Math.max(k, 0.0001);
    q.setFromAxisAngle(UP, s.a); pv.set(s.x, y, s.z); sv.set(sc, sc, sc);
    m4.compose(pv, q, sv); seatMesh.setMatrixAt(i, m4);
  }
  function updateAll() { for (let i = 0; i < N; i++) seatMatrix(i); seatMesh.instanceMatrix.needsUpdate = true; }
  function updatePlatea() { for (const i of plateaIdx) seatMatrix(i); seatMesh.instanceMatrix.needsUpdate = true; }

  const cOn = c3(COL.on), cOff = c3(COL.off), cRed = c3(COL.red), cRedDim = c3(COL.redDim);
  let lit = 0, hiZone = null;
  const colorFor = i => { const on = rankOf[i] < lit; if (hiZone && seats[i].zone === hiZone) return on ? cRed : cRedDim; return on ? cOn : cOff; };
  function paintAll() { for (let i = 0; i < N; i++) seatMesh.setColorAt(i, colorFor(i)); seatMesh.instanceColor.needsUpdate = true; }
  function setLit(n) {
    n = Math.max(0, Math.min(N, Math.round(n))); if (n === lit) return;
    const lo = Math.min(n, lit), hi = Math.max(n, lit); lit = n;
    for (let k = lo; k < hi; k++) seatMesh.setColorAt(order[k], colorFor(order[k]));
    seatMesh.instanceColor.needsUpdate = true;
  }

  const elCount = document.getElementById('s3count'), elUnit = document.getElementById('s3unit');
  let hudMode = 'txt', hudTxt = ['71', 'secciones en 7 zonas'];
  function hud() {
    if (hudMode === 'count') { elCount.textContent = fmt(anim.lit); elUnit.textContent = 'personas en sala'; }
    else if (hudMode === 'plat') { const P = PLAT[plat]; elCount.textContent = P.big; elUnit.textContent = P.unit; }
    else { elCount.textContent = hudTxt[0]; elUnit.textContent = hudTxt[1]; }
  }
  const hudSet = (a, b) => { hudMode = 'txt'; hudTxt = [a, b]; };
  let litTween = null;
  function litTo(n, dur = 1.6) {
    litTween && litTween.kill();
    if (reduced || !dur) { anim.lit = n; setLit(n); hud(); return; }
    litTween = gsap.to(anim, { lit: n, duration: dur, ease: 'power2.inOut', onUpdate: () => { setLit(anim.lit); hud(); } });
  }
  function applyCurtain() {
    const v = anim.curtain; curtain.visible = curtainTop.visible = v > 0.003 && !inPov;
    curtain.scale.y = Math.max(v, 0.001) * CH; curtainTop.position.y = v * CH;
  }
  function curtainTo(v, dur = 1.2) { gsap.to(anim, { curtain: v, duration: reduced ? 0 : dur, ease: 'power2.inOut', overwrite: 'auto', onUpdate: applyCurtain }); }

  const PLAT = {
    butacas: { y: 0, seats: 1, crowd: 0, big: '468', unit: 'butacas en platea', label: 'Platea · 468 butacas' },
    pie: { y: 0, seats: 0, crowd: 1, big: 'De pie', unit: 'acceso general en platea', label: 'Acceso general de pie' },
    foso: { y: -3.4, seats: 0, crowd: 0, big: 'Foso', unit: 'de orquesta', label: 'Foso de orquesta' },
    escenario: { y: STAGE_H, seats: 0, crowd: 0, big: '380 m²', unit: 'de escenario adelantado', label: 'Escenario adelantado · 380 m²' }
  };
  let plat = 'butacas', platTl = null;
  function platUpdate() {
    plateaMesh.position.y = plateaRed.position.y = anim.platY;
    const red = plat === 'escenario' && anim.platY > STAGE_H * 0.55;
    plateaRed.visible = red; plateaMesh.visible = !red;
    crowd.visible = anim.crowd > 0.01; crowd.scale.y = Math.max(anim.crowd, 0.001); crowd.position.y = anim.platY;
    updatePlatea();
  }
  function setPlatform(name) {
    plat = name; const P = PLAT[name];
    root.querySelectorAll('[data-plat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plat === name)));
    labels.platea.el.textContent = P.label;
    platTl && platTl.kill();
    if (reduced) { Object.assign(anim, { platS: P.seats, crowd: P.crowd, platY: P.y }); platUpdate(); hud(); return; }
    platTl = gsap.timeline({ defaults: { ease: 'power2.inOut', onUpdate: platUpdate } })
      .to(anim, { platS: 0, crowd: 0, duration: 0.35 })
      .to(anim, { platY: P.y, duration: 1 })
      .to(anim, { platS: P.seats, crowd: P.crowd, duration: 0.55 });
    hud();
  }

  /* ---------------- cámara ---------------- */
  const cam = { px: 64, py: 80, pz: 132, tx: 0, ty: 4, tz: 36, fov: 36, fit: 1 };
  const K = {
    intro: [-60, 88, -60, 4, 4, 34],
    stage: [stX, 12.5, 50, stX, 4.5, 0, 40, 0],
    platea: [24, 46, 48, 1, -1, 13, 34],
    small: [0, 95, -50, 0, 6, 34],
    full: [95, 70, -20, 0, 7, 38],
    side: [72, 88, 28, -17, 6, 37],
    play: [-52, 100, -72, 2, 6, 36]
  };
  const tP = new THREE.Vector3(), tT = new THREE.Vector3();
  // en pantallas verticales la cámara se aleja un poco y abre el lente para que quepa la sala
  const D2R = Math.PI / 180;
  function applyCam() {
    const need = Math.max(1, 1.15 / (camera.aspect || 1));
    const f = 1 + (Math.min(need, 1.6) - 1) * cam.fit;
    const wide = cam.fit > 0.5 ? need : Math.min(need, 1.5);
    const t0 = Math.tan(cam.fov * D2R / 2), fov = 2 * Math.atan(Math.max(t0, t0 * wide / f)) / D2R;
    tT.set(cam.tx, cam.ty, cam.tz);
    tP.set(cam.px - cam.tx, cam.py - cam.ty, cam.pz - cam.tz).multiplyScalar(f).add(tT);
    camera.position.copy(tP); camera.lookAt(tT);
    const dist = tP.distanceTo(tT); scene.fog.near = dist * 1.05 + 20; scene.fog.far = dist * 2.4 + 120;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  let camTween = null;
  function flyTo(k, dur = 1.8, done) {
    camTween && camTween.kill();
    const to = { px: k[0], py: k[1], pz: k[2], tx: k[3], ty: k[4], tz: k[5], fov: k[6] ?? 36, fit: k[7] ?? 1 };
    if (reduced || !dur) { Object.assign(cam, to); applyCam(); done && done(); return; }
    camTween = gsap.to(cam, { ...to, duration: dur, ease: 'power3.inOut', onUpdate: applyCam, onComplete: done });
  }
  function rotate(dt, dp) {
    const ox = cam.px - cam.tx, oy = cam.py - cam.ty, oz = cam.pz - cam.tz;
    const r = Math.hypot(ox, oy, oz); const th = Math.atan2(ox, oz) + dt;
    const ph = Math.min(1.36, Math.max(0.24, Math.acos(oy / r) + dp));
    cam.px = cam.tx + r * Math.sin(ph) * Math.sin(th); cam.py = cam.ty + r * Math.cos(ph); cam.pz = cam.tz + r * Math.sin(ph) * Math.cos(th);
    applyCam();
  }

  /* ---------------- vista desde una butaca ---------------- */
  const povBox = document.getElementById('s3pov'), povT = document.getElementById('s3povT'), povS = document.getElementById('s3povS'), povBack = document.getElementById('s3back');
  let inPov = false;
  function povTo(i, dur = 1.9, auto = false) {
    const s = seats[i]; const d = Math.hypot(s.x - stX, s.z - stZ);
    const y = s.y + (s.g === 'platea' ? anim.platY : 0) + 1.5;
    flyTo([s.x, y, s.z, stX, 4.2, 0, 46, 0], dur);
    povT.textContent = `Sección ${s.sec.num} · ${ZBY[s.zone].name}`;
    povS.textContent = `A ${Math.round(d * DSCALE)} m del escenario`;
    povBox.hidden = false; povBack.hidden = auto; inPov = true; root.classList.add('s3-inpov'); applyCurtain();
  }
  function exitPov(fly = true) {
    if (!inPov) return; inPov = false; povBox.hidden = true; root.classList.remove('s3-inpov'); applyCurtain();
    if (fly) flyTo(K.play, 1.6);
  }
  povBack.addEventListener('click', () => exitPov(true));

  /* ---------------- interacción ---------------- */
  let orbitOn = false, drag = null, idle = true; const vel = { t: 0, p: 0 };
  canvas.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, moved: 0 };
    if (orbitOn && !inPov) { camTween && camTween.kill(); idle = false; }
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (!orbitOn || inPov) return;
    vel.t = -dx * 0.0055; vel.p = e.pointerType === 'touch' ? 0 : -dy * 0.0045; rotate(vel.t, vel.p);
  });
  canvas.addEventListener('pointerup', e => { const click = drag && drag.moved < 6; drag = null; if (click && orbitOn && !inPov) pick(e); });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('pointerleave', () => { drag = null; });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const rc = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects([blocks, plateaMesh], false)[0]; if (!hit) return;
    const { x, z } = hit.point;
    const s = secs.find(S => inPoly(x, z, S.P)); if (!s || !s.seatN) return;
    if (s.g === 'platea' && plat !== 'butacas') return;
    let best = s.seat0, bd = Infinity;
    for (let i = s.seat0; i < s.seat0 + s.seatN; i++) { const d = (seats[i].x - x) ** 2 + (seats[i].z - z) ** 2; if (d < bd) { bd = d; best = i; } }
    povTo(best);
  }

  // controles del paso final
  const range = document.getElementById('s3range'), rangeOut = document.getElementById('s3rangeOut');
  const quote = document.getElementById('s3quote'), zoneInfo = document.getElementById('s3zoneInfo'), zoneView = document.getElementById('s3zoneView');
  let sliderVal = MAX;
  function setAforo(v, dur = 0.5) {
    sliderVal = v; range.value = v; rangeOut.textContent = fmt(v);
    quote.textContent = `Cotizar con ${fmt(v)} personas →`;
    if (plat !== 'butacas') setPlatform('butacas');
    hudMode = 'count'; litTo(v, dur); curtainTo(v <= LUNETA_MAX ? 1 : 0, 0.9);
    root.querySelectorAll('[data-cap]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.cap === v)));
  }
  range.addEventListener('input', () => setAforo(+range.value, 0.35));
  root.querySelectorAll('[data-cap]').forEach(b => b.addEventListener('click', () => setAforo(+b.dataset.cap, 1.2)));
  root.querySelectorAll('[data-plat]').forEach(b => b.addEventListener('click', () => {
    autoPlat = false; clearTimers();
    setPlatform(b.dataset.plat); hudMode = b.dataset.plat === 'butacas' && cur === STEPS - 1 ? 'count' : 'plat'; hud();
  }));
  root.querySelectorAll('[data-zone]').forEach(b => b.addEventListener('click', () => {
    const z = b.dataset.zone; hiZone = hiZone === z ? null : z;
    root.querySelectorAll('[data-zone]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.zone === hiZone)));
    paintAll(); zoneView.disabled = !hiZone;
    zoneInfo.textContent = hiZone ? `${ZBY[z].name}: secciones ${ZBY[z].from} a ${ZBY[z].to}.` : 'Toquen una zona para resaltarla en la sala.';
  }));
  zoneView.addEventListener('click', () => {
    if (!hiZone) return;
    const list = seats.map((s, i) => s.zone === hiZone ? i : -1).filter(i => i >= 0 && !(seats[i].g === 'platea' && plat !== 'butacas'));
    if (!list.length) return;
    let cx = 0, cz = 0; list.forEach(i => { cx += seats[i].x; cz += seats[i].z; }); cx /= list.length; cz /= list.length;
    let best = list[0], bd = Infinity; list.forEach(i => { const d = (seats[i].x - cx) ** 2 + (seats[i].z - cz) ** 2; if (d < bd) { bd = d; best = i; } });
    povTo(best);
  });
  quote.addEventListener('click', () => {
    const inp = document.getElementById('aforo');
    if (inp) { inp.value = sliderVal; inp.classList.add('flash'); setTimeout(() => inp.classList.remove('flash'), 2400); }
    const t = document.getElementById('renta');
    if (window.__lenis) window.__lenis.scrollTo(t, { offset: -60 }); else t.scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------------- pasos con scroll ---------------- */
  const stepEls = [...root.querySelectorAll('.s3-step')];
  const STEPS = stepEls.length;
  let cur = -1, timers = [], autoPlat = false, introDone = false;
  const clearTimers = () => { timers.forEach(t => t.kill()); timers = []; };
  function startIntro() {
    if (introDone) return; introDone = true;
    if (reduced) { anim.rise = 1; updateAll(); return; }
    gsap.to(anim, { rise: 1, duration: 2.8, ease: 'power1.inOut', onUpdate: updateAll });
  }
  function startPlatCycle() {
    autoPlat = true; setPlatform('butacas');
    const seq = ['pie', 'foso', 'escenario', 'butacas']; let k = 0;
    const next = () => { if (!autoPlat) return; setPlatform(seq[k % seq.length]); k++; timers.push(gsap.delayedCall(3.4, next)); };
    timers.push(gsap.delayedCall(2.2, next));
  }
  function go(i) {
    if (i === cur) return; cur = i; clearTimers(); autoPlat = false;
    if (inPov) exitPov(false);
    startIntro();
    const play = i === STEPS - 1;
    root.classList.toggle('s3-playing', play); orbitOn = play; idle = true; vel.t = vel.p = 0;
    showDim(false);
    if (i !== 2 && plat !== 'butacas') setPlatform('butacas');
    if (!play && hiZone) { hiZone = null; paintAll(); root.querySelectorAll('[data-zone]').forEach(x => x.setAttribute('aria-pressed', 'false')); }
    hudMode = 'count';
    if (i === 0) { flyTo(K.intro, 2.2); litTo(0, 0.6); curtainTo(0); showLabels(['stage', 'luneta', 'balcones']); hudSet('71', 'secciones en 7 zonas'); }
    else if (i === 1) { flyTo(K.stage, 2.1); litTo(0, 0.6); curtainTo(0); showLabels(['stage']); hudSet('33 × 24 m', 'de escenario, frente por fondo'); }
    else if (i === 2) { flyTo(K.platea, 2.1); litTo(PLATEA_N, 1.2); curtainTo(0); showLabels(['platea']); hudMode = 'plat'; startPlatCycle(); }
    else if (i === 3) { flyTo(K.small, 2.3); litTo(MIN, 2.3); curtainTo(1, 1.7); showLabels(['mampara', 'luneta']); }
    else if (i === 4) { flyTo(K.full, 2.3); curtainTo(0, 1.2); litTo(MAX, 2.8); showLabels(['balcones', 'luneta']); }
    else if (i === 5) {
      litTo(MAX, 0.8); curtainTo(0); showLabels(['dim']); showDim(true); flyTo(K.side, 1.9); hudSet('64 m', 'al lugar más lejano');
      timers.push(gsap.delayedCall(reduced ? 0.1 : 3.4, () => { showDim(false); showLabels([]); povTo(farIdx, 2.4, true); }));
    }
    else if (play) { flyTo(K.play, 2); showLabels([]); setAforo(sliderVal, 1.2); }
    hud();
  }

  /* ---------------- ciclo de dibujo ---------------- */
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const offX = w > 900 ? -w * 0.14 : 0, offY = w <= 760 ? h * 0.16 : 0;
    camera.setViewOffset(w, h, offX, offY, w, h);
    camera.updateProjectionMatrix(); applyCam();
  }
  new ResizeObserver(resize).observe(canvas);
  // imagen fija (para documentos): la sala centrada, sin el corrimiento que dejan las tarjetas
  function still(w, h, q = 0.9) {
    const pr = renderer.getPixelRatio();
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.clearViewOffset(); camera.updateProjectionMatrix(); applyCam();
    tick();
    const url = canvas.toDataURL('image/jpeg', q);
    renderer.setPixelRatio(pr); resize();
    return url;
  }
  const clock = new THREE.Clock();
  function tick() {
    const t = clock.getElapsedTime();
    beams.forEach(b => { b.rotation.z = Math.sin(t * 0.55 + b.userData.k * 1.7) * 0.16; });
    if (orbitOn && !inPov && !drag) {
      if (Math.abs(vel.t) > 1e-5 || Math.abs(vel.p) > 1e-5) { rotate(vel.t, vel.p); vel.t *= 0.92; vel.p *= 0.92; }
      else if (idle && !(camTween && camTween.isActive()) && !reduced) rotate(0.0011, 0);
    }
    updateLabels();
    renderer.render(scene, camera);
  }
  let visible = false, raf = 0;
  const loop = () => { if (!visible) { raf = 0; return; } raf = requestAnimationFrame(loop); tick(); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) loop(); }, { rootMargin: '150px' }).observe(root);

  paintAll(); updateAll(); applyCam(); resize(); hud();
  root.classList.add('s3-ready');
  stepEls.forEach((el, i) => ST.create({ trigger: el, start: 'top 62%', end: 'bottom 62%', onToggle: self => { if (self.isActive) go(i); } }));
  ST.refresh();
  window.__sala = { N, LUNETA_MAX, farD: Math.round(farD * 10) / 10, farSec: far.sec.num, farPos: [far.x, far.y, far.z].map(v => Math.round(v * 10) / 10), stage: [stX, stZ], fly: (k, d = 0) => flyTo(k, d), go, K, anim, render: () => tick(), still };

  /* ---------------- utilidades ---------------- */
  function allocate(list, total) {
    const sum = list.reduce((a, s) => a + s.n, 0);
    const raw = list.map(s => s.n * total / sum), base = raw.map(Math.floor);
    const rest = total - base.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - base[i], i]).sort((a, b) => b[0] - a[0]).slice(0, rest).forEach(([, i]) => { base[i]++; });
    list.forEach((s, i) => { s.target = base[i]; });
  }
  function inPoly(x, z, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const xi = P[i][0], zi = P[i][1], xj = P[j][0], zj = P[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
    }
    return c;
  }
  function edgeDist(x, z, P) {
    let m = Infinity;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const ax = P[j][0], az = P[j][1], dx = P[i][0] - ax, dz = P[i][1] - az, L = dx * dx + dz * dz;
      let t = L ? ((x - ax) * dx + (z - az) * dz) / L : 0; t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - x, ez = az + t * dz - z; m = Math.min(m, ex * ex + ez * ez);
    }
    return Math.sqrt(m);
  }
  function cands(P, pr, ps, margin) {
    let r0 = Infinity, r1 = 0, A0 = Infinity, A1 = -Infinity;
    for (const [x, z] of P) { const r = Math.hypot(x, z), a = Math.atan2(x, z); r0 = Math.min(r0, r); r1 = Math.max(r1, r); A0 = Math.min(A0, a); A1 = Math.max(A1, a); }
    const out = []; let row = 0;
    for (let r = r0 + pr * 0.5; r < r1; r += pr, row++) {
      const da = ps / r;
      for (let a = A0 + da * 0.5; a < A1; a += da) {
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (inPoly(x, z, P) && edgeDist(x, z, P) > margin) out.push({ x, z, r, a, row });
      }
    }
    return out;
  }
  function seatsFor(P, n) {
    if (n <= 0) return [];
    let pr = 0.9, ps = 0.52, c = cands(P, pr, ps, 0.3);
    for (let i = 0; i < 18; i++) {
      if (c.length >= n && c.length <= n * 1.05 + 2) break;
      let k = c.length ? Math.sqrt(c.length / n) : 0.6;
      if (c.length < n) k *= 0.985;
      k = Math.min(1.5, Math.max(0.6, k)); pr *= k; ps *= k;
      c = cands(P, pr, ps, Math.min(0.3, ps * 0.5));
    }
    let guard = 0;
    while (c.length < n && guard++ < 40) { pr *= 0.97; ps *= 0.97; c = cands(P, pr, ps, Math.min(0.3, ps * 0.5)); }
    if (c.length > n) {
      const am = c.reduce((s, p) => s + p.a, 0) / c.length;
      c.sort((p, o) => (o.row - p.row) || (Math.abs(o.a - am) - Math.abs(p.a - am)));
      c = c.slice(c.length - n);
    }
    return c;
  }
  function floorY(x, z, s) {
    const P = s.P;
    for (const [a, b, c] of s.tris) {
      const ax = P[a][0], az = P[a][1], bx = P[b][0], bz = P[b][1], cx = P[c][0], cz = P[c][1];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2;
      if (l1 >= -1e-4 && l2 >= -1e-4 && l3 >= -1e-4) return l1 * s.H[a] + l2 * s.H[b] + l3 * s.H[c];
    }
    return null;
  }
  function hull(pts) {
    const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
}
