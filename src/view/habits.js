// 부사의 버릇을 눈에 보이게 하는 소품. 뒤에서도 옆에서도 보이고, 해 보기 전에 무슨 일이 날지 짐작이 가야 한다.
//   빠르게: 체크무늬 깃발 / 힘차게: 양옆의 로켓 / 거세게: 용수철 권투 장갑 / 느긋하게: 파라솔
// 규칙은 src/sim/manner.js에 있고, 여기는 그 사건(launch, punch, yawn, restOn, restOff)을 받아 그리기만 한다.
import * as T from '../../vendor/three.module.js';
import { Geo } from './geo.js';
import { propMaterial } from './materials.js';
import { canvasTex, withUv } from './props.js';
import { Trait, many, mesh } from './traits.js';

const V = (...a) => new T.Vector3(...a), UP = V(0, 1, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const _v = V(), _w = V(), _x = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _m = new T.Matrix4(), _s = V(), WHITE = [1, 1, 1];
// y: 옆구리 높이, pole: 깃대·파라솔 자리 [x, y, z], h: 깃대가 솟는 높이
const SPOT = {
  giraffe: { y: 1.42, pole: [0, 1.74, -0.66], h: 1.35 }, cake: { y: 0.72, pole: [-0.76, 0.62, -0.38], h: 2.2 }, sloth: { y: 1.2, pole: [0.44, 1.7, -0.12], h: 1.45 },
  fridge: { y: 1.3, pole: [-0.62, 2.1, -0.28], h: 1.2 }, fish: { y: 0.55, pole: [0, 0.86, -0.66], h: 1.45 }, glass: { y: 1.62, pole: [0.08, 1.12, 0], h: 2.35, lean: 0.3 }, // 칵테일 장식처럼 잔 바닥에서 비스듬히 꽂힌다
};
export function makeHabit(view, combo) {
  const Kind = { fast: Flag, throw: Rockets, punch: Gloves, rest: Parasol }[combo.adv.how]; return Kind ? new Kind(view, null, combo.adv.lv, SPOT[combo.noun.id]) : null;
}
// 몸통 겉면이 그 방향(도)으로 얼마나 나와 있나
function flank(shape, a, y) {
  const P = shape.geo.attributes.position, SI = shape.geo.attributes.skinIndex, SW = shape.geo.attributes.skinWeight, c = Math.cos(a), s = Math.sin(a); let r = 0;
  for (let i = 0; i < P.count; i++) { if (Math.abs(P.getY(i) - y) > 0.12) continue; if (SI && !(SI.getX(i) === 0 && SW.getX(i) > 0.5)) continue; const x = P.getX(i), z = P.getZ(i); if (Math.abs(-x * s + z * c) > 0.16) continue; r = Math.max(r, x * c + z * s); } return r || 0.4;
}

// 깃대를 꽂는 자리. 바깥쪽으로 lean만큼 기운다
const poleAt = (at, lean) => new T.Matrix4().compose(V(...at.pole), _q.setFromAxisAngle(V(0, 0, 1), -Math.sign(at.pole[0]) * (at.lean ?? lean)), V(1, 1, 1));

// ── 빠르게: 깃대에 매단 체크무늬 깃발. 달리면 쫙 펴진다 ────────
// 카메라가 늘 뒤에서 따라오므로 바람 방향 그대로 두면 천이 날로만 보인다. 그래서 화면 옆쪽으로 많이 기울여 펄럭인다
const NX = 14, NY = 5, FW = 1.2, FH = 0.78;
class Flag extends Trait {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h; g.cyl(0, -0.25, 0, 0.035, h + 0.25, '#f4f1e8', 0.35, 12); g.lathe(0, h, 0, Array.from({ length: 9 }, (_, i) => [Math.max(0.001, Math.sin(i / 8 * Math.PI) * 0.07), 0.05 - Math.cos(i / 8 * Math.PI) * 0.07]), '#f5b21a', 0.2, 14); g.cyl(0, -0.02, 0, 0.09, 0.07, '#e0251b', 0.4, 16);
    this.pole = this.put(mesh(g.build(), propMaterial({}))); this.base = poleAt(this.at, 0); this.local = new T.Matrix4();
    const c = new T.PlaneGeometry(1, 1, NX, NY), n = c.attributes.position.count; c.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); c.setAttribute('mid', new T.Float32BufferAttribute(new Float32Array(n).fill(0.6), 1));
    this.cloth = this.put(mesh(c, propMaterial({ double: true, map: canvasTex(768, 512, (q, w, H) => { q.fillStyle = '#ffffff'; q.fillRect(0, 0, w, H); q.fillStyle = '#17171c'; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) q.fillRect(i * 128, j * 128, 128, 128); }) }))); this.cloth.matrix.identity();
    const b = new Geo(); b.box(0, 0, 0, 0.05, 0.05, 1, '#ffffff', 0.6, { r: 0.022 }); this.streak = this.put(many(b.build(), 10, Array(10).fill(WHITE)), false); this.S = Array.from({ length: 10 }, (_, i) => { const a = i * 2.4; return { x: Math.cos(a) * (1.35 + 0.5 * ((i * 0.618) % 1)), y: 0.95 + Math.sin(a) * 0.95, f: (i * 0.37) % 1 }; });
    this.vel = V(); this.dir = V(1, 0, 0); this.pd = V(1, 0, 0); this.sp = this.ps = 0; this.puff = 0;
  }
  tick(dt, world) {
    this.duck(dt, world, this.base, this.at.h + 0.15); this.time += dt; const a = this.view.prev[0].p, b = this.view.cur[0].p; this.vel.lerp(_v.subVectors(b, a).divideScalar(dt), 1 - Math.exp(-dt * 9)); this.pd.copy(this.dir); this.ps = this.sp;
    const s = Math.hypot(this.vel.x, this.vel.z); this.sp += (clamp(s / 3, 0, 1.2) - this.sp) * Math.min(1, dt * 6); _x.setFromMatrixColumn(world.stage.cam.matrixWorld, 0).setY(0).normalize(); if (this.sd === undefined) { this.stick(this.base, _m, this.now()); this.sd = Math.sign(_v.setFromMatrixPosition(_m).sub(b).dot(_x)) || 1; } // 물건 바깥쪽으로
    _v.copy(_x).multiplyScalar(this.sd); if (s > 0.4) _v.addScaledVector(this.vel, -0.6 / Math.max(s, 1)); this.dir.lerp(_v.normalize(), 1 - Math.exp(-dt * 7)).normalize();
    this.rush = clamp((s - 2.5) / 1.2, 0, 1); this.runT = (this.runT || 0) + dt * s; this.at0 = b;
    // 발이 빨라진 사람: 뒤로 흙먼지, 멈추며 밀리면 앞으로 먼지
    for (const p of world.game.players) { if (!p.skid || !p.grounded) continue; const v = Math.hypot(p.vel.x, p.vel.z), slide = p.wish < 0.2 && v > 0.9; if ((this.puff += dt * (slide ? 45 : v * 7)) > 1) { this.puff = 0; const k = slide ? 0.5 : -0.4; world.fx.add({ p: V(p.pos.x + p.vel.x / (v || 1) * k, p.pos.y - 0.86, p.pos.z + p.vel.z / (v || 1) * k), v: V(p.vel.x * (slide ? 0.7 : 0.15) + (Math.random() - 0.5), 0.7 + Math.random() * 0.6, p.vel.z * (slide ? 0.7 : 0.15) + (Math.random() - 0.5)), drag: 2.6, life: 0.45 + Math.random() * 0.3, s0: 0.09, s1: slide ? 0.55 : 0.5, c: [0.95, 0.91, 0.84], a: 0.6 }); } }
  }
  render(al) {
    const k = this.pk + (this.k - this.pk) * al; this.local.copy(this.base).scale(_s.set(1, k, 1)); this.stick(this.local, this.pole.matrix); this.pole.matrixWorldNeedsUpdate = true;
    // 달리면 물건 둘레로 흰 줄이 뒤로 흐른다
    const R = this.rr = (this.rr || 0) + ((this.rush || 0) - (this.rr || 0)) * 0.2, sv = Math.hypot(this.vel.x, this.vel.z) || 1; _x.set(this.vel.x / sv, 0, this.vel.z / sv); _q.setFromUnitVectors(_w.set(0, 0, 1), _x); this.S.forEach((o, i) => { const f = (o.f + (this.runT || 0) * 0.42) % 1, L = R < 0.05 ? 0 : R * Math.sin(f * Math.PI), z = 0.9 - f * 4.4, p = this.at0 || _v.set(0, -99, 0); this.streak.setMatrixAt(i, _m.compose(_v.set(p.x + _x.z * o.x + _x.x * z, p.y + o.y, p.z - _x.x * o.x + _x.z * z), _q, _s.set(L ? 0.35 + 0.65 * L : 0, L ? 0.35 + 0.65 * L : 0, L * 1.7))); }); this.streak.instanceMatrix.needsUpdate = true;
    // 천: 깃대에서 바람 반대쪽으로 흐르고, 느리면 축 처진다
    const top = _w.set(0, this.at.h - 0.03, 0).applyMatrix4(this.pole.matrix), low = _x.set(0, this.at.h - 0.03 - FH, 0).applyMatrix4(this.pole.matrix), sp = this.ps + (this.sp - this.ps) * al, d = _v.copy(this.pd).lerp(this.dir, al).normalize(), t = this.time, P = this.cloth.geometry.attributes.position, sag = (1 - Math.min(1, sp)) * 0.85, nx = -d.z, nz = d.x;
    const shrink = Math.cbrt(Math.max(0.02, this.view.u.uDef.value.determinant())), W = FW * shrink; for (let i = 0; i < P.count; i++) { const ix = i % (NX + 1), iy = Math.floor(i / (NX + 1)), u = ix / NX, q = iy / NY, wv = Math.sin(u * 7 - t * (7 + sp * 13) + q * 0.6) * u * (0.07 + 0.07 * sp), run = u * W * Math.cos(sag * u * 0.9), drop = u * W * Math.sin(sag * (0.35 + u * 0.65)); P.setXYZ(i, top.x + (low.x - top.x) * q + d.x * run + nx * wv, top.y + (low.y - top.y) * q - drop + wv * 0.25, top.z + (low.z - top.z) * q + d.z * run + nz * wv); }
    P.needsUpdate = true; this.cloth.geometry.computeVertexNormals(); this.cloth.matrixWorldNeedsUpdate = true;
  }
  loose() { return [{ m: [this.pole], mid: this.at.h * 0.4, rest: 0.05, lay: V(0, 0, 1) }]; }
}

// ── 힘차게: 양옆에 묶은 로켓. 심지가 타들어가며 기다리다가 손을 놓는 순간 불을 뿜는다 ──
class Rockets extends Trait {
  constructor(...a) {
    super(...a); const g = new Geo(), red = '#e2322a', w = '#f7f3ea'; g.seg = 0.5;
    g.lathe(0, 0, 0, [[0.001, -0.36], [0.12, -0.36], [0.155, -0.3], [0.155, 0.28]], w, 0.35, 24); g.lathe(0, 0, 0, [[0.158, 0.28], [0.15, 0.38], [0.1, 0.52], [0.045, 0.6], [0.001, 0.62]], red, 0.28, 24); g.lathe(0, 0, 0, [[0.162, -0.12], [0.166, -0.1], [0.166, 0.02], [0.162, 0.04]], red, 0.3, 24); g.lathe(0, 0, 0, [[0.09, -0.36], [0.13, -0.47], [0.11, -0.47], [0.07, -0.37]], '#4a4f59', 0.4, 20);
    for (let i = 0; i < 3; i++) g.tf([0, 0, 0], [0, i * 2.094 + 0.5, 0], () => { g.box(0.22, -0.32, 0, 0.17, 0.24, 0.035, red, 0.3, { r: 0.012 }); });
    for (const y of [-0.2, 0.18]) g.lathe(0, 0, 0, [[0.16, y - 0.03], [0.178, y - 0.025], [0.178, y + 0.025], [0.16, y + 0.03]], '#8a5a2b', 0.6, 24);
    const y = this.at.y, sh = this.view.shape, side = [0, Math.PI].map((t) => { const r = flank(sh, t, y) + 0.1; return { p: V(Math.cos(t) * r, y, 0), q: new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.95).premultiply(_q.setFromAxisAngle(V(0, 0, 1), t ? 0.12 : -0.12)) }; }); // 앞쪽 위를 보고 묶여 있다
    this.L2 = side.map((o) => new T.Matrix4().compose(o.p, o.q, V(1.12, 1.12, 1.12))); this.m = this.put(many(g.build(), 2, [WHITE, WHITE])); this.fire = 0; this.M = [new T.Matrix4(), new T.Matrix4()]; this.acc = 0;
  }
  event(e) { if (e.t === 'launch') this.fire = 0.95; }
  tail(i, out) { return out.set(0, -0.5, 0).applyMatrix4(this.stick(this.L2[i], _m, this.now())); }
  tick(dt, world) {
    this.fire = Math.max(0, this.fire - dt); const fx = world.fx; this.acc += dt; const burn = this.fire > 0; if (this.acc < (burn ? 0.016 : 0.09)) return; this.acc = 0;
    for (let i = 0; i < 2; i++) { const p = this.tail(i, V()), d = _w.setFromMatrixColumn(_m, 1).normalize(); // _m: 방금 구한 로켓 자세
      if (burn) { fx.add({ p, v: V(-d.x * 4 + (Math.random() - 0.5) * 1.4, -d.y * 4 + (Math.random() - 0.5) * 1.4, -d.z * 4 + (Math.random() - 0.5) * 1.4), drag: 4, life: 0.22 + Math.random() * 0.16, s0: 0.3, s1: 0.06, kind: 2, c: Math.random() < 0.5 ? [1, 0.62, 0.12] : [1, 0.85, 0.35] }); fx.add({ p: p.clone(), v: V(-d.x * 2 + (Math.random() - 0.5), -d.y * 2 + (Math.random() - 0.5), -d.z * 2 + (Math.random() - 0.5)), drag: 2, life: 0.7 + Math.random() * 0.5, s0: 0.16, s1: 0.62, c: [0.92, 0.9, 0.88], a: 0.6 }); }
      else if (Math.random() < 0.6) { fx.add({ p, v: V((Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8), g: 3, drag: 1, life: 0.25 + Math.random() * 0.2, s0: 0.11, s1: 0.03, kind: 2, c: [1, 0.75, 0.25] }); if (Math.random() < 0.3) fx.add({ p: p.clone(), v: V(0, 0.4, 0), drag: 1, life: 0.7, s0: 0.05, s1: 0.2, c: [0.9, 0.9, 0.9], a: 0.35 }); } }
  }
  render() { const jit = this.fire > 0 ? 0.012 : 0; for (let i = 0; i < 2; i++) { this.stick(this.L2[i], this.M[i]); if (jit) this.M[i].premultiply(_m.makeTranslation((Math.random() - 0.5) * jit, (Math.random() - 0.5) * jit, (Math.random() - 0.5) * jit)); this.m.setMatrixAt(i, this.M[i]); } this.m.instanceMatrix.needsUpdate = true; }
  loose() { this.fly = this.M.map((m, i) => { const o = { p: V(), q: new T.Quaternion(), s: V(), v: V(), t: 0, i }; m.decompose(o.p, o.q, o.s); o.pp = o.p.clone(); return o; }); return [{ m: [this.m], fly: this }]; }
  // 박살 나면 로켓만 삐뚤빼뚤 날아간다
  flyStep(dt) { for (const o of this.fly) { o.t += dt; o.pp.copy(o.p); const up = _v.copy(UP).applyQuaternion(o.q); o.v.addScaledVector(up, 16 * dt).multiplyScalar(Math.exp(-dt * 0.9)); o.p.addScaledVector(o.v, dt); _q.setFromAxisAngle(_w.set(Math.sin(o.t * 5 + o.i * 2), 0, Math.cos(o.t * 4 + o.i)).normalize(), 3.2 * dt * Math.sin(o.t * 6 + o.i * 3)); o.q.premultiply(_q); _q2.setFromUnitVectors(up, _w.set(up.x, Math.max(up.y, 0.75), up.z).normalize()); o.q.premultiply(_q.identity().slerp(_q2, dt * 3)); } }
  flyRender(al) { this.fly.forEach((o, i) => this.m.setMatrixAt(i, _m.compose(_v.copy(o.pp).lerp(o.p, al), o.q, o.s))); this.m.instanceMatrix.needsUpdate = true; }
}

// ── 거세게: 용수철에 달린 권투 장갑 넷. 쿵 하면 튀어나온다 ──────────
// 빨강으로 하면 빨강 흐물이의 머리로 보여서 보라로 했다
class Gloves extends Trait {
  constructor(...a) {
    super(...a); const g = new Geo(), hide = '#7a35e8'; const ball = (r, y0, n = 16, sq = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.max(0.001, Math.sin(i / n * Math.PI) * r), y0 - Math.cos(i / n * Math.PI) * r * sq]);
    g.lathe(0, 0, 0, ball(0.22, 0.27, 18, 1.08), hide, 0.16, 28); g.tf([0.2, 0.15, 0.06], [0, 0, -0.42], () => g.lathe(0, 0, 0, ball(0.105, 0.08, 12, 1.5), hide, 0.16, 18)); g.tf([0.1, 0.2, 0.155], [0, 0, -0.3], () => g.lathe(0, 0, 0, ball(0.03, 0.07, 8, 3.2), '#4c1a9c', 0.4, 8)); g.lathe(0, 0, 0, [[0.001, -0.09], [0.125, -0.09], [0.145, -0.06], [0.145, 0.04], [0.13, 0.07]], '#fbf6ec', 0.4, 24); g.lathe(0, 0, 0, [[0.149, -0.035], [0.152, -0.03], [0.152, 0.0], [0.149, 0.005]], '#2b2f3a', 0.4, 24);
    const sp = new Geo(), N = 96; sp.tube(Array.from({ length: N + 1 }, (_, i) => { const t = i / N, q = t * Math.PI * 2 * 6; return [Math.cos(q) * 0.095, t, Math.sin(q) * 0.095]; }), 0.02, '#c9d2dc', 0.18, 7);
    const y = this.at.y, sh = this.view.shape; this.G = [0.62, 2.52, 3.76, 5.66].map((t) => { const r = flank(sh, t, y) - 0.03; return { a: t, p: V(Math.cos(t) * r, y, Math.sin(t) * r), d: V(Math.cos(t), 0.05, Math.sin(t)).normalize(), aim: null, x: 0, px: 0, v: 0 }; });
    this.spring = this.put(many(sp.build(), 4, [WHITE, WHITE, WHITE, WHITE])); this.gl = this.G.map(() => this.put(mesh(g.build(), propMaterial({})))); this.M = new T.Matrix4();
  }
  event(e, g) {
    if (e.t !== 'punch') return; const used = new Set(), W = this.now(); for (const o of this.G) { o.aim = null; o.v = 17 + 6 * e.k; }
    for (const h of e.hits) { let b = null, bd = 9; for (const o of this.G) { if (used.has(o)) continue; _v.copy(o.d).transformDirection(W); const d = Math.abs(Math.atan2(Math.sin(Math.atan2(_v.x, _v.z) - h.a), Math.cos(Math.atan2(_v.x, _v.z) - h.a))); if (d < bd) { bd = d; b = o; } } if (b) { used.add(b); b.aim = g.players.find((q) => q.idx === h.p)?.pos; if (b.aim) { const d = _v.copy(b.p).applyMatrix4(W).distanceTo(_w.set(b.aim.x, b.aim.y + 0.3, b.aim.z)); b.v = clamp((d - 0.45) * 21, 14, 34); } } } // 맞은 사람 쪽으로 제일 가까운 주먹이 나간다
  }
  tick(dt) { this.time += dt; for (const o of this.G) { o.px = o.x; o.v += (-190 * o.x - 11 * o.v) * dt; o.x = clamp(o.x + o.v * dt, -0.06, 1.6); if (o.aim && Math.abs(o.x) < 0.03 && Math.abs(o.v) < 1) o.aim = null; } }
  render(al) {
    this.G.forEach((o, i) => {
      const idle = 0.05 + 0.018 * Math.sin(this.time * 9 + i * 1.7), L = Math.max(0.02, 0.16 + idle + o.px + (o.x - o.px) * al), M = this.stick(_m.makeTranslation(o.p.x, o.p.y, o.p.z), this.M), k = _s.setFromMatrixScale(M).x, at = _w.setFromMatrixPosition(M), d = _v.copy(o.d).transformDirection(M); if (o.aim) d.lerp(_x.set(o.aim.x, o.aim.y + 0.3, o.aim.z).sub(at).normalize(), clamp(L * 3 - 0.6, 0, 1)).normalize(); // 맞은 사람 얼굴 옆으로
      _q.setFromUnitVectors(UP, d); this.spring.setMatrixAt(i, _m.compose(at, _q, _s.set(k, L * k, k))); const m = this.gl[i], f = k * 1.12; m.matrix.compose(_x.copy(at).addScaledVector(d, (L + 0.07) * k), _q, _s.set(f, f, f)); m.matrixWorldNeedsUpdate = true;
    }); this.spring.instanceMatrix.needsUpdate = true;
  }
  loose() { return this.gl.map((m) => ({ m: [m], mid: 0.2, rest: 0.2, lay: V(0, 0, 1) })); }
}

// ── 느긋하게: 반쯤 접힌 파라솔. 하품하면 부르르 떨고, 쉴 때 활짝 펴진다 ─────────
const IDLE = 0.26; // 다 접으면 로켓처럼 보인다. 졸음이 쌓일수록 조금씩 더 벌어져서 곧 잘 것 같은지 알 수 있다
class Parasol extends Trait {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h; g.cyl(0, -0.3, 0, 0.04, h + 0.42, '#f1e6cf', 0.4, 14); g.lathe(0, h + 0.1, 0, [[0.001, 0.1], [0.05, 0.05], [0.05, 0.0], [0.001, -0.02]], '#ff7a3c', 0.25, 14); g.cyl(0, -0.03, 0, 0.1, 0.08, '#d98a2b', 0.45, 16);
    this.pole = this.put(mesh(g.build(), propMaterial({}))); const c = new Geo(), R = 8, col = ['#ffbf1f', '#fff8ea'], seg = 6, rad = 5; // 여덟 폭 천: 살 사이가 살짝 처진다
    for (let i = 0; i < R; i++) for (let j = 0; j < seg; j++) for (let k = 0; k < rad; k++) { const P = (u, v) => { const an = (i + u) / R * Math.PI * 2, r = v * (1 - 0.055 * v * Math.sin(u * Math.PI)), y = 0.42 * (1 - v * v * 0.85) - 0.36 - 0.02 * Math.sin(u * Math.PI) * v; return [Math.cos(an) * r, y, Math.sin(an) * r]; }; const u0 = j / seg, u1 = (j + 1) / seg, v0 = Math.max(0.03, k / rad), v1 = (k + 1) / rad; c.quad(P(u1, v0), P(u0, v0), P(u0, v1), P(u1, v1), col[i % 2], 0.6); if (k === rad - 1) { const dn = (p) => [p[0] * 1.0, p[1] - 0.09, p[2] * 1.0]; c.quad(P(u1, 1), P(u0, 1), dn(P(u0, 1)), dn(P(u1, 1)), col[(i + 1) % 2], 0.6); } }
    const cg = c.build(); this.top = this.put(mesh(cg, propMaterial({ double: true }))); this.base = poleAt(this.at, 0.1); this.local = new T.Matrix4(); this.o = this.po = IDLE; this.ov = 0; this.want = 0; this.shake = 0;
    // 잠꼬대 Z 셋
    const zt = canvasTex(256, 256, (q, w) => { q.clearRect(0, 0, w, w); q.font = '900 230px "Black Han Sans", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineJoin = 'round'; q.lineWidth = 30; q.strokeStyle = '#2b3a63'; q.strokeText('Z', w / 2, w / 2 + 8); q.fillStyle = '#ffffff'; q.fillText('Z', w / 2, w / 2 + 8); });
    this.z = [0, 1, 2].map(() => { const m = this.put(mesh(new T.PlaneGeometry(1, 1).setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3)).setAttribute('mid', new T.Float32BufferAttribute([0.6, 0.6, 0.6, 0.6], 1)), propMaterial({ map: zt, transparent: true, lit: 0.75 })), false); m.renderOrder = 31; return m; }); this.zz = 0; this.pz = 0; this.cam = V();
  }
  event(e) { if (e.t === 'yawn') this.shake = 1; if (e.t === 'restOn') { this.want = 1; this.shake = 0; } if (e.t === 'restOff') { this.want = 0; this.shake = 0; } }
  tick(dt, world) {
    this.time += dt; this.duck(dt, world, this.base, this.at.h + 0.2); this.po = this.o; const w = this.want ? 26 : 20, to = this.want ? 1 : IDLE + 0.16 * (world.game?.manner?.sleepy || 0) + (this.shake ? 0.14 + 0.08 * Math.sin(this.time * 47) : 0.03 * Math.sin(this.time * 1.9)); this.ov += ((to - this.o) * w * w - 2 * 0.42 * w * this.ov) * dt; this.o = clamp(this.o + this.ov * dt, 0, 1.18); this.view.nap += (this.want - this.view.nap) * Math.min(1, dt * 7); this.pz = this.zz; this.zz = this.want ? this.zz + dt : 0; this.cam.copy(world.stage.cam.position); this.camQ = world.stage.cam.quaternion;
  }
  render(al) {
    const k = this.pk + (this.k - this.pk) * al, sh = this.shake ? Math.sin(this.time * 47) * 0.07 : 0, o = this.po + (this.o - this.po) * al; this.local.copy(this.base).multiply(_m.makeRotationZ(sh)).multiply(_m.makeRotationX(sh * 0.6)).scale(_s.set(1, k, 1)); this.stick(this.local, this.pole.matrix); this.pole.matrixWorldNeedsUpdate = true;
    const r = 0.2 + (1.2 - 0.2) * o; _m.makeTranslation(0, this.at.h + 0.06, 0).scale(_s.set(r, 2.1 - 0.95 * Math.min(1, o), r)); this.top.matrix.multiplyMatrices(this.pole.matrix, _m); this.top.matrixWorldNeedsUpdate = true;
    const at = _w.set(0, this.at.h + 0.25, 0).applyMatrix4(this.pole.matrix), t = this.pz + (this.zz - this.pz) * al; for (let i = 0; i < 3; i++) { const q = t * 0.75 - i * 0.33, f = q < 0 ? 0 : q % 1, s = q < 0 || !this.want ? 0 : (0.26 + 0.4 * f) * Math.min(1, (1 - f) * 5), m = this.z[i]; m.visible = s > 0; m.matrix.compose(_v.set(at.x + 0.25 + 0.55 * f + Math.sin(f * 7) * 0.09, at.y + f * 0.95, at.z), this.camQ || _q.identity(), _s.set(s, s, s)); m.matrixWorldNeedsUpdate = true; }
  }
  loose() { return [{ m: [this.pole], mid: this.at.h * 0.4, rest: 0.05, lay: V(0, 0, 1) }, { m: [this.top], mid: 0, rest: 0.32, lay: UP }]; }
}
