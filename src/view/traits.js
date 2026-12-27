// 형용사를 눈에 보이게 하는 소품. 이름을 안 읽어도 어떤 물건인지, 얼마나 심한지(부사) 한눈에 보여야 한다.
//   깨지기 쉬운: 취급주의 스티커와 반창고 / 미끄러운: 비누와 거품 / 팔딱거리는: 태엽 열쇠
//   둥둥 뜨는: 풍선 / 무거운: 무게 적힌 추 / 출렁이는: 겉면이 푸딩처럼 물결친다
// 모두 겉모습일 뿐이고 물리에는 영향이 없다.
import * as T from '../../vendor/three.module.js';
import { Geo } from './geo.js';
import { propMaterial } from './materials.js';
import { canvasTex, withUv } from './props.js';
import { ADVERBS } from '../sim/words.js';

const V = (...a) => new T.Vector3(...a), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const _v = V(), _w = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _m = new T.Matrix4(), _m2 = new T.Matrix4(), _s = V();
const D = '"Black Han Sans", sans-serif';

// 부사(살짝, 꽤, 힘차게, 엄청, 미친 듯이)마다 얼마나
const LEVEL = {
  fragile: { n: [4, 7, 10, 13, 16], size: [0.5, 0.51, 0.52, 0.54, 0.56] },
  slippery: { n: [4, 7, 10, 14, 20], bar: [1, 1.05, 1.1, 1.2, 1.4], bubbles: [0.12, 0.25, 0.4, 0.55, 0.9] },
  flopping: { size: [0.78, 0.9, 1.05, 1.2, 1.45] },
  floaty: { n: [1, 2, 4, 5, 8] },
  heavy: { size: [0.56, 0.68, 0.8, 0.92, 1.08], label: ['10kg', '50kg', '100kg', '1t', '10t'] },
  bouncy: { wave: [0.014, 0.022, 0.03, 0.036, 0.05] },
};
// 소품이 붙는 자리 (쉬는 자세 좌표, 모두 몸통 뼈). top: 위에 얹는 곳, key: 태엽 자리와 방향, belt: 추를 묶는 띠가 감는 몸 둘레 [x, y, 반지름], bar: 비누 자리와 방향, foam/stick: 거품과 스티커 크기 배수
const MOUNT = {
  giraffe: { top: [0, 1.86, -0.14], key: [[0, 1.82, -0.3], [0, 1, -0.45]], belt: [[0, 1.42, 0.46]], stick: 1 },
  cake: { top: [0, 1.78, 0], key: [[0, 1.68, -0.3], [0, 1, -0.55]], bar: [-0.3, 0.8, -0.9, 0.32], foam: 1.55, stick: 1.35, first: 2 },
  sloth: { top: [0, 2.12, 0.1], key: [[0, 2.08, 0.02], [0, 1, -0.3]], stick: 1 },
  fridge: { top: [0, 2.28, -0.12], key: [[0, 2.26, -0.12], [0, 1, 0]], belt: [[0.74, 2.24, 0.03], [-0.74, 2.24, 0.03], [0.74, 0.05, 0.03], [-0.74, 0.05, 0.03]], stick: 1.15 },
  fish: { top: [0, 0.98, -0.02], key: [[0, 0.9, -0.38], [0, 1, -0.5]], belt: [[0, 0.52, 0.5]], stick: 0.95 },
  glass: { top: [0, 2.2, 0], in: [0, 1.2, 0], bar: [0, 1.22, 0, 0.5], foam: 0.7, key: [[0, 1.6, -0.63], [0, 0.35, -1]], stick: 0.9 },
};

export function makeTrait(view, combo) {
  const lv = ADVERBS.findIndex((a) => a.id === combo.adv.id), Kind = { fragile: Stickers, slippery: Soap, flopping: Key, floaty: Balloons, heavy: Weight, bouncy: Jelly }[combo.adj.id];
  return new Kind(view, LEVEL[combo.adj.id], lv, MOUNT[combo.noun.id]);
}

const mesh = (geo, mat) => { const m = new T.Mesh(withUv(geo), mat); m.frustumCulled = false; m.matrixAutoUpdate = false; return m; };
// 같은 모양 여러 개를 한 번에 그린다
function many(geo, n, colors, o = {}) {
  const g = withUv(geo); g.setAttribute('icol', new T.InstancedBufferAttribute(new Float32Array(colors.flat()), 3));
  const m = new T.InstancedMesh(g, propMaterial({ inst: true, ...o }), n); m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
const free = (m) => { m.geometry.dispose(); m.material.uniforms?.uMap?.value?.dispose(); m.material.dispose(); m.dispose?.(); };
const rgb = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };

class Trait {
  constructor(view, L, lv, at) { this.view = view; this.L = L; this.lv = lv; this.at = at; this.casters = []; this.parts = []; this.time = 0; this.k = this.pk = 1; }
  put(m, shadow = true) { this.view.group.add(m); this.parts.push(m); if (shadow) this.casters.push(m); return m; }
  tick() {}
  render() {}
  // 박살 났을 때 떨어져 나갈 것들: { m: 물체들, mid: 무게중심 높이, rest: 누웠을 때 바닥에서 중심까지, lay: 바닥에 멈추면 위를 보는 축, heavy } 또는 { m, fly }
  loose() { return []; }
  dispose() { this.parts.forEach(free); }
  // 쉬는 자세의 한 점이 지금 화면에서 어디인지. 몸이 찌부러지거나 손님이 가져갈 때도 같이 따라간다
  world(p, bone = 0, out = V(), M = this.view.M[bone]) {
    const v = this.view, u = v.u; out.copy(p).applyMatrix4(_m2.copy(v.shape.bones[bone]).invert()).applyMatrix4(M);
    return out.sub(u.uDefO.value).applyMatrix3(u.uDef.value).add(u.uDefO.value).add(u.uOff.value);
  }
  // 그리는 때가 아니라 규칙이 도는 때의 몸통 (그리기를 건너뛴 프레임에도 맞다)
  now() { const c = this.view.cur[0]; return (this.N ||= new T.Matrix4()).compose(c.p, c.q, ONE); }
  // 위에 얹은 물체가 문틀이나 천장에 닿으면 용수철처럼 눌린다. base: 쉬는 자세 행렬, h: 높이
  duck(dt, world, base, h) {
    this.pk = this.k; this.stick(base, _m, this.now()); const p = _v.setFromMatrixPosition(_m), d = _w.setFromMatrixColumn(_m, 1).normalize(), room = world.room({ x: p.x, y: p.y, z: p.z }, { x: d.x, y: d.y, z: d.z }, h); const to = Math.min(1, Math.max(0.12, room / h));
    this.k = to < this.k ? to : this.k + (to - this.k) * (1 - Math.exp(-dt * 12));
  }
  // 몸통에 단단히 붙은 물체의 행렬 (local: 쉬는 자세 기준)
  stick(local, out, M = this.view.M[0]) {
    const v = this.view, u = v.u, O = u.uDefO.value, e = u.uDef.value.elements, off = u.uOff.value;
    out.copy(local).premultiply(_m2.copy(v.shape.bones[0]).invert()).premultiply(M).premultiply(_m2.makeTranslation(-O.x, -O.y, -O.z));
    out.premultiply(_m2.set(e[0], e[3], e[6], 0, e[1], e[4], e[7], 0, e[2], e[5], e[8], 0, 0, 0, 0, 1));
    return out.premultiply(_m2.makeTranslation(O.x + off.x, O.y + off.y, O.z + off.z));
  }
}

// 겉면에서 서로 멀리 떨어진 자리를 고른다. up보다 아래를 보는 면과 얼굴은 뺀다.
// flat(반지름)을 주면 그만큼 평평한 자리만 쓰고, 처음 셋은 든 사람에게 잘 보이는 뒤와 양옆에 둔다
function spots(shape, n, up, { clear = 1, flat = 0, gap = 0 } = {}) {
  const P = shape.geo.attributes.position, N = shape.geo.attributes.normal, SI = shape.geo.attributes.skinIndex, SW = shape.geo.attributes.skinWeight, out = [], best = new Float32Array(P.count).fill(1e9); let ok = [];
  for (let i = 0; i < P.count; i += 3) { _v.fromBufferAttribute(P, i); if (N.getY(i) > up && _v.y > 0.22 && _v.distanceTo(shape.face) > shape.faceR * clear) ok.push(i); }
  const score = new Float32Array(P.count);
  if (flat) {
    ok = ok.filter((_, i) => i % Math.ceil(ok.length / 500) === 0); const near = [], step = Math.max(1, Math.floor(P.count / 3000)); for (let i = 0; i < P.count; i += step) near.push(i);
    for (const i of ok) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i); let hit = 0, bad = 0; for (const j of near) { const dx = P.getX(j) - x, dy = P.getY(j) - y, dz = P.getZ(j) - z; if (dx * dx + dy * dy + dz * dz > flat * flat) continue; const h = dx * a + dy * b + dz * c, m = N.getX(j) * a + N.getY(j) * b + N.getZ(j) * c; if (m < -0.2) continue; hit++; if (Math.abs(h) > flat * 0.3 || m < 0.55) bad++; } score[i] = 1 - bad / Math.max(3, hit); }
    const cut = [...ok].sort((p, q) => score[q] - score[p])[Math.min(ok.length - 1, Math.max(n * 3, Math.floor(ok.length * 0.4)))]; ok = ok.filter((i) => score[i] >= Math.min(score[cut], 0.92));
  }
  shape.geo.computeBoundingBox(); const mid = shape.geo.boundingBox.getCenter(V()), aim = [[0.8, 0.35, -0.85], [-0.9, 0.35, -0.6], [0.2, 0.5, 1]];
  const pick = (d) => { let k = ok[0], m = -1e9; for (const i of ok) { const far = best[i] > 1e8 ? 1 : Math.min(1, Math.sqrt(best[i]) / 0.6), v = (P.getX(i) - mid.x) * d[0] + (P.getY(i) - mid.y) * d[1] * 0.5 + (P.getZ(i) - mid.z) * d[2] * 0.5 + (N.getX(i) * d[0] + N.getY(i) * d[1] + N.getZ(i) * d[2]) * 0.9 + score[i] + far; if (v > m) { m = v; k = i; } } return k; };
  let next = 0;
  for (let k = 0; k < n && ok.length; k++) {
    if (k < 3) next = pick(aim[k]); const p = V().fromBufferAttribute(P, next), b = SI ? [0, 1, 2, 3].reduce((a, q) => (SW.getComponent(next, q) > SW.getComponent(next, a) ? q : a), 0) : 0;
    out.push({ p, n: V().fromBufferAttribute(N, next).normalize(), bone: SI ? SI.getComponent(next, b) : 0 });
    let far = -1; for (const i of ok) { const d = (P.getX(i) - p.x) ** 2 + (P.getY(i) - p.y) ** 2 + (P.getZ(i) - p.z) ** 2; if (d < best[i]) best[i] = d; if (best[i] > far) { far = best[i]; next = i; } }
    if (far < gap * gap && k > 1) break; // 더 붙이면 겹친다
  }
  return out;
}

// ── 깨지기 쉬운: 취급주의 스티커 ─────────────────
const CELL = 512;
let stickerTex = null;
const round = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function glassIcon(g, x, y, s, col) { // 금 간 잔
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.moveTo(-42, -80); g.lineTo(42, -80); g.quadraticCurveTo(50, 4, 9, 16); g.lineTo(9, 62); g.lineTo(38, 74); g.lineTo(38, 84); g.lineTo(-38, 84); g.lineTo(-38, 74); g.lineTo(-9, 62); g.lineTo(-9, 16); g.quadraticCurveTo(-50, 4, -42, -80); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.lineWidth = 9; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(8, -84); g.lineTo(-8, -52); g.lineTo(12, -34); g.lineTo(-4, -4); g.stroke(); g.restore();
}
function drawStickers(g) {
  const cell = (i, f) => { g.save(); g.translate((i % 2) * CELL + CELL / 2, Math.floor(i / 2) * CELL + CELL / 2); f(); g.restore(); }, text = (t, x, y, px, col) => { g.font = `${px}px ${D}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const card = (w, h, edge, fill) => { g.fillStyle = edge; round(g, -w / 2, -h / 2, w, h, 34); g.fill(); g.fillStyle = fill; round(g, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 22); g.fill(); };
  const icon = document.createElement('canvas'); icon.width = icon.height = 256; const ig = icon.getContext('2d');
  const glass = (x, y, s, col) => { ig.clearRect(0, 0, 256, 256); glassIcon(ig, 128, 128, 1.3, col); g.drawImage(icon, x - 128 * s, y - 128 * s, 256 * s, 256 * s); };
  cell(0, () => { card(484, 300, '#ffffff', '#e0251b'); glass(-150, 0, 0.92, '#ffffff'); text('취급', 82, -58, 128, '#ffffff'); text('주의', 82, 66, 128, '#ffffff'); });
  cell(1, () => { card(360, 460, '#e0251b', '#ffffff'); glass(0, -62, 1.12, '#e0251b'); text('깨져요', 0, 140, 104, '#e0251b'); });
  cell(2, () => { card(470, 290, '#2a1d12', '#ffc91f'); text('제발', 0, -56, 120, '#2a1d12'); text('살살!', 0, 62, 128, '#e0251b'); });
  cell(3, () => { for (const a of [0.7, -0.7]) { g.save(); g.rotate(a); g.fillStyle = '#f3c08f'; round(g, -225, -62, 450, 124, 62); g.fill(); g.fillStyle = '#fbe0c4'; g.fillRect(-72, -62, 144, 124); g.fillStyle = '#d59a66'; for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(sx * (112 + (i % 3) * 32), i < 3 ? -20 : 20, 8, 0, 7); g.fill(); } g.restore(); } });
}
class Stickers extends Trait { // 그림은 물건 재질이 직접 그린다 (materials.js의 sticker). 조각이 나도 조각마다 붙어 있다
  constructor(...a) {
    super(...a); const u = this.view.u, n = this.L.n[this.lv], size = this.L.size[this.lv] * this.at.stick, S = spots(this.view.shape, n, this.view.isGlass ? -0.2 : -0.45, { flat: size * 0.45, gap: size * 0.62 });
    stickerTex ||= canvasTex(CELL * 2, CELL * 2, drawStickers); u.uStTex.value = stickerTex; u.uStN.value = S.length;
    S.forEach((s, i) => {
      const kind = [0, 1, 3, 2, 0, 3, 1, 2][(i + (this.at.first ? 3 : 0)) % 8], tilt = ((i * 7) % 5 - 2) * 0.17, up = _v.copy(Math.abs(s.n.y) > 0.92 ? V(0, 0, 1) : UP).addScaledVector(s.n, -(Math.abs(s.n.y) > 0.92 ? s.n.z : s.n.y)).normalize().applyAxisAngle(s.n, tilt);
      u.uStP.value[i].set(s.p.x, s.p.y, s.p.z, size * (kind === 3 ? 0.85 : 1)); u.uStD.value[i].set(s.n.x, s.n.y, s.n.z, kind); u.uStU.value[i].copy(up);
    });
  }
}

// ── 미끄러운: 비누 한 장, 거품, 비눗방울 ─────────────
class Soap extends Trait {
  constructor(...a) {
    super(...a); const S = spots(this.view.shape, this.L.n[this.lv], 0.12, { clear: 0.9 }), B = this.blobs = [], big = this.at.foam || 1; let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const s of S) { // 무더기마다 거품 여섯 알, 가운데가 제일 크고 아래로 흘러내린다
      const t = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(s.n).normalize(), b = V().crossVectors(s.n, t);
      for (let i = 0; i < 6; i++) { const a = i * 1.257 + R(), d = i ? 0.1 + R() * 0.07 : 0, size = (i ? 0.055 + R() * 0.045 : 0.12) * big * (1 + this.lv * 0.09); B.push({ bone: s.bone, p: s.p.clone().addScaledVector(t, Math.cos(a) * d * big).addScaledVector(b, Math.sin(a) * d * big).addScaledVector(s.n, size * 0.25).add(V(0, i ? -0.03 : 0, 0)), size, ph: R() * 6.28 }); }
    }
    const ball = new Geo(); ball.lathe(0, 0, 0, Array.from({ length: 11 }, (_, i) => [Math.max(0.001, Math.sin(i / 10 * Math.PI)), -Math.cos(i / 10 * Math.PI)]), '#ffffff', 0.22, 16);
    this.foam = this.put(many(ball.build(), B.length, B.map((_, i) => [[0.66, 0.88, 1], [0.50, 0.80, 1], [0.86, 0.90, 1]][i % 3]), { lit: 0.1 }));
    const bar = new Geo(), k = this.L.bar[this.lv]; bar.box(0, 0.09, 0, 0.52, 0.18, 0.32, '#59d6c0', 0.2, { r: 0.075 }); bar.box(0, 0.178, 0, 0.3, 0.02, 0.14, '#8ff0dc', 0.25, { r: 0.008 });
    this.bar = this.put(mesh(bar.build(), propMaterial({}))); const [x, y, z, ry = 0.5] = this.at.bar || this.at.top; this.barL = new T.Matrix4().compose(V(x, y + 0.02, z), new T.Quaternion().setFromEuler(new T.Euler(0.1, ry, 0.12, 'YXZ')), V(k, k, k));
  }
  tick(dt, world) {
    this.time += dt; const c = this.view.cur[0].p; if (Math.random() < this.L.bubbles[this.lv] * 0.32) { const s = 0.05 + Math.random() * 0.09; world.fx.add({ p: V(c.x + (Math.random() - 0.5) * 1.3, c.y + 0.4 + Math.random() * 1.1, c.z + (Math.random() - 0.5) * 1.3), v: V((Math.random() - 0.5) * 0.5, 0.45 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5), drag: 0.3, life: 1.6 + Math.random(), s0: s, s1: s * 1.15, kind: 6, wob: 0.35 }); }
  }
  render() {
    this.blobs.forEach((b, i) => { const k = b.size * (1 + 0.1 * Math.sin(this.time * 3 + b.ph)); this.foam.setMatrixAt(i, _m.makeScale(k, k, k).setPosition(this.world(b.p, b.bone, _v))); }); this.foam.instanceMatrix.needsUpdate = true;
    this.stick(this.barL, this.bar.matrix); this.bar.matrixWorldNeedsUpdate = true;
  }
  loose() { return [{ m: [this.bar], mid: 0.09, rest: 0.09, lay: UP }]; }
}

// ── 팔딱거리는: 태엽 열쇠. 튀기 직전에 드르륵 감긴다 ────────
class Key extends Trait {
  constructor(...a) {
    super(...a); const g = new Geo(), gold = '#f5b21a', dark = '#c97d0c', k = this.L.size[this.lv];
    g.cyl(0, -0.12, 0, 0.075, 0.66, dark, 0.3, 16); g.cyl(0, -0.03, 0, 0.2, 0.07, '#8f98a3', 0.25, 24); g.cyl(0, 0.04, 0, 0.13, 0.05, '#b8c0ca', 0.2, 20); g.cyl(0, 0.42, 0, 0.1, 0.22, gold, 0.25, 16);
    for (const s of [-1, 1]) g.tube(Array.from({ length: 33 }, (_, i) => { const t = i / 32 * Math.PI * 2; return [s * (0.26 + Math.cos(t) * 0.19), 0.54 + Math.sin(t) * 0.22, 0]; }), 0.068, gold, 0.22, 10);
    this.key = this.put(mesh(g.build(), propMaterial({}))); const [p, d] = this.at.key; this.base = new T.Matrix4().compose(V(...p), new T.Quaternion().setFromUnitVectors(UP, V(...d).normalize()), V(k, k, k)); this.a = this.pa = 0.6; this.w = 0; this.local = new T.Matrix4();
  }
  tick(dt, world, body) {
    this.duck(dt, world, this.base, 0.83 * this.L.size[this.lv]); this.pa = this.a; const wind = body.squash > 0.02 && body._winding;
    // 평소엔 넓은 면을 보는 사람 쪽으로 두고 까딱거린다. 움츠리는 동안 드르륵 감고(예고), 튀고 나면 풀리며 헛돈다
    if (wind) this.w += (-17 - this.w) * 0.35; else if (this.was) this.w = 22;
    if (!wind) { this.w *= Math.exp(-dt * 5); this.stick(this.base, _m, this.now()); const c = world.stage.cam.position; _v.set(c.x, c.y, c.z).sub(_w.setFromMatrixPosition(_m)); const to = Math.atan2(_v.dot(_w.setFromMatrixColumn(_m, 0)), _v.dot(_w.setFromMatrixColumn(_m, 2))) + Math.sin(this.time * 2.4) * 0.3, d = to - this.a, near = d - Math.round(d / Math.PI) * Math.PI; this.time += dt; if (Math.abs(this.w) < 4) this.a += near * Math.min(1, dt * 7); }
    this.was = wind; this.a += this.w * dt;
  }
  render(al) { this.local.copy(this.base).multiply(_m.makeRotationY(this.pa + (this.a - this.pa) * al)).scale(_s.set(1, this.pk + (this.k - this.pk) * al, 1)); this.stick(this.local, this.key.matrix); this.key.matrixWorldNeedsUpdate = true; }
  loose() { return [{ m: [this.key], mid: 0.4, rest: 0.2, lay: V(0, 0, 1) }]; }
}

// ── 둥둥 뜨는: 끈에 매단 풍선 ───────────────────────
const BALLOON = ['#b06bff', '#5ecb5a', '#ff7ac0', '#ffc21a', '#23c9c0', '#ff4d6d', '#2fa8ff', '#ff8a3c'];
class Balloons extends Trait {
  constructor(...a) {
    super(...a); const n = this.L.n[this.lv], g = new Geo(); this.size = n > 5 ? 0.3 : 0.34;
    g.lathe(0, 0, 0, Array.from({ length: 16 }, (_, i) => { const u = i / 15, t = u * Math.PI; return [Math.max(0.001, Math.sin(t) * (1 - 0.18 * (1 - u))), -Math.cos(t) * 1.16 * (1 + 0.12 * (1 - u))]; }), '#ffffff', 0.14, 24); g.lathe(0, -1.36, 0, [[0.001, 0.1], [0.05, 0.06], [0.13, 0], [0.001, -0.02]], '#ffffff', 0.3, 10);
    this.bag = this.put(many(g.build(), n, Array.from({ length: n }, (_, i) => rgb(BALLOON[(i * 3) % 8])))); const s = new Geo(); s.cyl(0, 0, 0, 1, 1, '#ffffff', 0.7, 6); this.line = this.put(many(s.build(), n, Array.from({ length: n }, () => [0.95, 0.93, 0.88])), false);
    this.tie = V(...(this.view.isGlass ? [0, 0.9, 0] : this.at.top)); this.B = Array.from({ length: n }, (_, i) => ({ len: 0.85 + (i % 3) * 0.28 + (n > 5 ? 0.1 : 0), a: i * 2.4, p: null, v: V(), q: V(), k: 1, pk: 1 }));
  }
  tick(dt, world) {
    this.time += dt; const k = this.world(this.tie, 0, V(), this.now());
    for (const b of this.B) {
      if (!b.p) { b.p = k.clone().add(V(Math.cos(b.a) * 0.3, b.len, Math.sin(b.a) * 0.3)); b.q.copy(b.p); } b.q.copy(b.p);
      b.v.y += 13 * dt; b.v.x += Math.sin(this.time * 1.3 + b.a) * 0.7 * dt; b.v.z += Math.cos(this.time * 1.1 + b.a * 2) * 0.7 * dt; b.v.multiplyScalar(Math.exp(-2.2 * dt));
      for (const o of this.B) if (o !== b && o.p) { _v.subVectors(b.p, o.p); const d = _v.length() || 1e-3, m = this.size * 1.75; if (d < m) b.v.addScaledVector(_v, (m - d) / d * 34 * dt); }
      b.p.addScaledVector(b.v, dt); _v.subVectors(b.p, k); const d = _v.length(); if (d > b.len) { _v.divideScalar(d); b.p.copy(k).addScaledVector(_v, b.len); const out = b.v.dot(_v); if (out > 0) b.v.addScaledVector(_v, -out); } if (d > 6) { b.p.copy(k).add(V(0, b.len, 0)); b.q.copy(b.p); b.v.set(0, 0, 0); }
      // 끈이 문틀이나 벽을 뚫지 않게: 막히면 풍선이 그 앞까지 끌려 내려온다
      _v.subVectors(b.p, k); const l = _v.length() || 1e-3; _v.divideScalar(l); const z = this.size * 1.15, h = world.room({ x: k.x, y: k.y, z: k.z }, { x: _v.x, y: _v.y, z: _v.z }, l + z); b.pk = b.k; b.k += (Math.min(1, Math.max(0.35, h / (z * 1.6))) - b.k) * Math.min(1, dt * 18);
      if (h < l + z) { b.p.copy(k).addScaledVector(_v, Math.max(0.12, h - z * b.k)); const o = b.v.dot(_v); if (o > 0) b.v.addScaledVector(_v, -o); }
    }
  }
  render(al) {
    const k = this.world(this.tie, 0, V()), shrink = Math.cbrt(Math.max(0.02, this.view.u.uDef.value.determinant()));
    this.B.forEach((b, i) => {
      const p = _w.copy(b.p ? b.q : k); if (b.p) p.lerp(b.p, al); else p.y += b.len; if (shrink < 0.95) p.sub(k).multiplyScalar(shrink).add(k); // 손님이 물건을 쏙 가져갈 때 같이 줄어든다
      const d = _v.subVectors(p, k), len = d.length() || 1, z = this.size * shrink * (b.pk + (b.k - b.pk) * al); _q.setFromUnitVectors(UP, d.divideScalar(len));
      this.bag.setMatrixAt(i, _m.compose(p, _q, _s.set(z, z, z))); this.line.setMatrixAt(i, _m.compose(k, _q, _s.set(0.011, Math.max(0.01, len - z * 1.3), 0.011)));
    }); this.bag.instanceMatrix.needsUpdate = this.line.instanceMatrix.needsUpdate = true;
  }
  loose() { return [{ m: [this.bag, this.line], fly: this }]; }
  // 묶인 데가 없어지면 끈을 늘어뜨린 채 제각각 하늘로 날아간다
  flyStep(dt) { this.time += dt; this.B.forEach((b, i) => { if (!b.p) return; b.q.copy(b.p); b.v.y += (2.2 + (i % 4) * 0.5 - b.v.y * 0.7) * dt; b.v.x += (Math.sin(this.time * 1.7 + b.a) * 0.9 + 0.35 - b.v.x * 0.8) * dt; b.v.z += (Math.cos(this.time * 1.3 + b.a * 2) * 0.9 - b.v.z * 0.8) * dt; b.p.addScaledVector(b.v, dt); }); }
  flyRender(al) {
    this.B.forEach((b, i) => { if (!b.p) return; const p = _w.copy(b.q).lerp(b.p, al), z = this.size; _q.setFromUnitVectors(UP, _v.set(b.v.x * 0.25, 1, b.v.z * 0.25).normalize()); this.bag.setMatrixAt(i, _m.compose(p, _q, _s.set(z, z, z))); _v.multiplyScalar(-(b.len)).add(p); this.line.setMatrixAt(i, _m.compose(_v, _q, _s.set(0.011, Math.max(0.01, b.len - z * 1.3), 0.011))); });
    this.bag.instanceMatrix.needsUpdate = this.line.instanceMatrix.needsUpdate = true;
  }
}

// ── 무거운: 무게가 적힌 추를 띠로 동여맸다 ────────────────
class Weight extends Trait {
  constructor(...a) {
    super(...a); const k = this.L.size[this.lv], low = this.view.isGlass && k < 0.8, t = V(...(low ? this.at.in : this.at.top)), g = new Geo(), iron = '#3a3e48';
    const r0 = 0.5, r1 = 0.36, H = 0.6; g.lathe(0, 0, 0, [[0.001, 0], [r0 - 0.05, 0], [r0, 0.05], [r0, 0.09], [r1 + 0.02, H - 0.05], [r1 - 0.02, H], [0.001, H]], iron, 0.42, 36);
    g.cyl(0, H - 0.02, 0, 0.13, 0.08, '#23262d', 0.4, 18); g.tube(Array.from({ length: 29 }, (_, i) => { const q = i / 28 * Math.PI * 2; return [Math.cos(q) * 0.17, H + 0.2 + Math.sin(q) * 0.17, 0]; }), 0.05, iron, 0.36, 10);
    this.ta = 0; this.body = this.put(mesh(g.build(), propMaterial({}))); this.base = new T.Matrix4().compose(t, new T.Quaternion(), V(k, k, k));
    this.tag = this.put(mesh(coneLabel(r0, r1, 0.09, H - 0.05), propMaterial({ map: canvasTex(1536, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${this.L.label[this.lv].length > 4 ? 170 : 205}px ${D}`; for (const x of [0.25, 0.75]) c.fillText(this.L.label[this.lv], x * w, h / 2 + 8); }), transparent: true, decal: true })), false); this.tag.renderOrder = 1;
    if (this.at.belt) this.belt = this.put(mesh(beltGeo([...this.at.belt, [r0 * k * 0.94, t.y + 0.05 * k, 0.03], [-r0 * k * 0.94, t.y + 0.05 * k, 0.03], [r1 * k, t.y + H * k, 0.03], [-r1 * k, t.y + H * k, 0.03]], t.z, 0.06 + 0.05 * k), propMaterial({ double: true })));
  }
  tick(dt, world) { this.duck(dt, world, this.base, 0.95 * this.L.size[this.lv]); const c = world.stage.cam.position; _v.set(c.x, c.y, c.z).sub(_w.setFromMatrixPosition(_m)); this.ta = Math.atan2(_v.dot(_w.setFromMatrixColumn(_m, 0)), _v.dot(_w.setFromMatrixColumn(_m, 2))); }
  render(al) { this.stick(_m.copy(this.base).scale(_s.set(1, this.pk + (this.k - this.pk) * al, 1)), this.body.matrix); this.tag.matrix.copy(this.body.matrix); if (!this.belt) this.tag.matrix.multiply(_m.makeRotationY(this.ta)); /* 띠가 없으면 글자가 늘 보는 쪽에 */ if (this.belt) this.stick(_m.identity(), this.belt.matrix); for (const m of this.parts) m.matrixWorldNeedsUpdate = true; }
  loose() { return [{ m: [this.body, this.tag], mid: 0.3, rest: 0.3, lay: UP, heavy: true }]; }
}
// 추 옆면을 따라 휜 글자판 (글자는 앞뒤로 두 번. 옆은 띠가 지나간다)
function coneLabel(r0, r1, y0, y1) {
  const P = [], N = [], C = [], M = [], U = [], I = [], nu = 48, slope = (r0 - r1) / (y1 - y0);
  for (let j = 0; j <= 1; j++) for (let i = 0; i <= nu; i++) { const a = -i / nu * Math.PI * 2, r = (j ? r1 + 0.02 : r0) + 0.006, x = Math.cos(a), z = Math.sin(a); P.push(x * r, j ? y1 : y0, z * r); _v.set(x, slope, z).normalize(); N.push(_v.x, _v.y, _v.z); C.push(1, 1, 1); M.push(0.6); U.push(i / nu, j); }
  for (let i = 0; i < nu; i++) { const a = i, b = i + nu + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('mid', new T.Float32BufferAttribute(M, 1)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
// 원 여러 개를 팽팽하게 감싸는 띠 (xy 평면, z에서 폭 w)
function beltGeo(circles, z, w) {
  const pts = []; for (const [x, y, r] of circles) for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; pts.push([x + Math.cos(a) * (r + 0.012), y + Math.sin(a) * (r + 0.012)]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (L) => { const h = []; for (const p of L) { while (h.length > 1) { const [a, b] = [h[h.length - 2], h[h.length - 1]]; if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) h.pop(); else break; } h.push(p); } h.pop(); return h; };
  const H = [...half(pts), ...half([...pts].reverse())], g = new Geo(); for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; g.quad([a[0], a[1], z + w], [b[0], b[1], z + w], [b[0], b[1], z - w], [a[0], a[1], z - w], '#ff8a1f', 0.55); } return g.build();
}

// ── 출렁이는: 겉면이 늘 물결친다 (움직이면 더 크게) ──────────
class Jelly extends Trait {
  constructor(...a) { super(...a); this.view.wave = this.L.wave[this.lv]; }
}

// ── 박살 난 뒤 남은 소품: 추와 열쇠와 비누는 떨어져 구르고, 풍선은 하늘로 날아간다 ──
export class Strays {
  constructor(scene, castDown) { this.scene = scene; this.cast = castDown; this.L = []; this.casters = []; }
  clear() { for (const s of this.L) for (const m of s.m) { this.scene.remove(m); free(m); } this.L = []; this.casters.length = 0; }
  take(trait, vel, onThud) {
    this.onThud = onThud; for (const o of trait.loose()) {
      trait.parts = trait.parts.filter((m) => !o.m.includes(m)); for (const m of o.m) this.scene.add(m); this.casters.push(o.m[0]); const s = { ...o, t: 0 };
      if (!o.fly) {
        s.p = V(); s.q = new T.Quaternion(); s.s = V(); o.m[0].matrix.decompose(s.p, s.q, s.s); s.p.add(_v.set(0, o.mid, 0).multiply(s.s).applyQuaternion(s.q)); s.pp = s.p.clone(); s.pq = s.q.clone();
        const k = o.heavy ? 0.4 : 1, a = Math.random() * 6.28; s.v = V(vel.x * 0.5 + Math.cos(a) * 1.5 * k, 1.2 + 2.4 * k, vel.z * 0.5 + Math.sin(a) * 1.5 * k); s.w = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(10 * k);
      }
      this.L.push(s);
    }
  }
  step(dt) {
    for (const s of this.L) {
      s.t += dt; if (s.fly) { if (s.t < 20) s.fly.flyStep(dt); continue; }
      s.pp.copy(s.p); s.pq.copy(s.q); if (s.p.y < -3) continue; s.v.y -= 13 * dt; s.p.addScaledVector(s.v, dt); const w = s.w.length(); if (w > 0.01) s.q.premultiply(_q.setFromAxisAngle(_v.copy(s.w).divideScalar(w), w * dt)).normalize();
      const f = this.cast(s.p.x, Math.max(s.p.y, s.pp.y) + 0.5, s.p.z), h = s.rest * s.s.y; if (f === null || s.p.y - h > f) continue;
      const hit = -s.v.y; s.p.y = f + h; s.v.y = hit > 1.2 ? hit * (s.heavy ? 0.14 : 0.36) : 0; s.v.x *= 0.72; s.v.z *= 0.72; s.w.multiplyScalar(0.55); if (hit > 1.5) this.onThud?.(s.p, hit, !!s.heavy);
      _v.copy(s.lay).applyQuaternion(s.q); _w.set(0, _v.y < 0 && s.lay !== UP ? -1 : 1, 0); s.q.premultiply(_q2.identity().slerp(_q.setFromUnitVectors(_v, _w), 1 - Math.exp(-dt * 14))); // 바닥에 닿으면 넓은 면으로 눕는다
    }
  }
  render(al) { for (const s of this.L) { if (s.fly) { s.fly.flyRender(al); continue; } _q.copy(s.pq).slerp(s.q, al); s.m[0].matrix.compose(_v.copy(s.pp).lerp(s.p, al).sub(_w.set(0, s.mid, 0).multiply(s.s).applyQuaternion(_q)), _q, s.s); for (const m of s.m) { m.matrix.copy(s.m[0].matrix); m.matrixWorldNeedsUpdate = true; } } }
}
