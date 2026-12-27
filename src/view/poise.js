// 움직이는 방식에 걸린 버릇 셋의 소품. 규칙은 src/sim/poise.js에 있다.
//   정중하게: 지팡이에 모자·콧수염·나비넥타이를 얹은 투명 신사 / 우아하게: 발레 치마 / 은근슬쩍: 복면 쓴 두 눈
import * as T from '../../vendor/three.module.js';
import { Geo } from './geo.js';
import { propMaterial } from './materials.js';
import { flank, poleAt } from './spots.js';
import { Trait, many, mesh } from './traits.js';

const V = (...a) => new T.Vector3(...a), UP = V(0, 1, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), WHITE = [1, 1, 1];
const _v = V(), _w = V(), _x = V(), _y = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), _y4 = new T.Quaternion(), _m = new T.Matrix4(), _s = V();
const ball = (r, n = 16, sq = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.max(0.001, Math.sin(i / n * Math.PI) * r), -Math.cos(i / n * Math.PI) * r * sq]);
const show = (m) => { m.matrixWorldNeedsUpdate = true; };

// 물건에 꽂은 막대. 꼭대기에 얹은 것은 늘 카메라 쪽을 보고, 물건이 누워도 막대는 위로 선다 (누운 채 끌고 가면 소품이 화면 밖으로 나가 버렸다)
export class Post extends Trait {
  post(g, extra) { this.pole = this.put(mesh(g.build(), propMaterial({}))); this.base = poleAt(this.at, 0.06); this.mid = new T.Matrix4().makeTranslation(0, this.at.y, 0); this.extra = extra; this.cam = V(); this.root = V(); this.dir = V(0, 1, 0); this.tip = V(); this.len = this.at.h; }
  // 뿌리(root)·방향(dir)·길이(len). 누울수록 뿌리는 몸통 가운데로 옮긴다. lean: 앞(to)으로 숙이는 각도, sway: 화면 오른쪽으로 갸웃하는 각도
  stand(M, lean = 0, to = null, sway = 0) {
    this.stick(this.base, _m, M); this.root.setFromMatrixPosition(_m); this.dir.setFromMatrixColumn(_m, 1).normalize(); const t = clamp((0.9 - this.dir.y) / 0.45, 0, 1), k = t * t * (3 - 2 * t); this.stick(this.mid, _m, M); this.root.lerp(_v.setFromMatrixPosition(_m), k); this.len = this.at.h + (1.45 - this.at.h) * k;
    this.dir.y = Math.max(this.dir.y, 0); this.dir.lerp(UP, 0.45 + 0.55 * k).normalize(); if (lean && to) this.dir.applyAxisAngle(_v.set(to.z, 0, -to.x).normalize(), lean); if (sway && this.right) this.dir.applyAxisAngle(_v.set(-this.right.z, 0, this.right.x), sway);
  }
  watch(dt, world) {
    this.time += dt; this.stand(this.now()); this.pk = this.k; const h = this.len + this.extra, r = this.root, d = this.dir, up = clamp(world.room({ x: r.x, y: r.y, z: r.z }, { x: d.x, y: d.y, z: d.z }, h) / h, 0.12, 1); this.k = up < this.k ? up : this.k + (up - this.k) * (1 - Math.exp(-dt * 12)); // 문틀에 닿으면 눌린다
    this.cam.copy(world.stage.cam.position); this.right = _x.setFromMatrixColumn(world.stage.cam.matrixWorld, 0).setY(0).normalize().clone();
  }
  // 막대를 그리고 꼭대기 자리(_w, this.tip)와 기울기(_q)를 구한다
  top(al, lean, to, sway) {
    this.stand(undefined, lean, to, sway); const k = this.pk + (this.k - this.pk) * al, z = Math.cbrt(Math.max(0.02, this.view.u.uDef.value.determinant())), L = this.len * k; _q.setFromUnitVectors(UP, this.dir); this.pole.matrix.compose(this.root, _q, _s.set(z, L / this.at.h, z)); show(this.pole);
    _w.copy(this.root).addScaledVector(this.dir, L); this.tip.copy(_w); return z;
  }
  // 체력 막대가 얼굴을 가리면 얼굴 위로 얼마나 올려야 하나
  clear(p) { const near = Math.hypot(this.tip.x - p.x, this.tip.z - p.z) < 0.9 && p.y > this.tip.y - 0.35 && p.y < this.tip.y + this.extra + 0.15; return near ? this.tip.y + this.extra + 0.3 - p.y : 0; }
  loose() { return [{ m: [this.pole], mid: this.at.h * 0.4, rest: 0.05, lay: V(0, 0, 1) }]; }
}

// ── 정중하게: 절할 때 모자를 벗어 옆으로 치켜든다 ──────────
export class Gentleman extends Post {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h, ink = '#24222e', red = '#d8263a'; g.cyl(0, -0.25, 0, 0.038, h + 0.25, ink, 0.25, 14); g.cyl(0, h - 0.62, 0, 0.044, 0.07, '#f3c64a', 0.2, 14); g.cyl(0, -0.02, 0, 0.085, 0.07, '#f3c64a', 0.2, 16); this.post(g, 0.6);
    const H = new Geo(); H.lathe(0, 0, 0, [[0.001, 0.0], [0.3, 0.0], [0.4, 0.015], [0.455, 0.06], [0.47, 0.075], [0.455, 0.09], [0.4, 0.045], [0.27, 0.035], [0.262, 0.09], [0.262, 0.2], [0.285, 0.5], [0.275, 0.53], [0.001, 0.535]], ink, 0.22, 40); H.lathe(0, 0, 0, [[0.268, 0.045], [0.274, 0.05], [0.276, 0.17], [0.268, 0.175]], red, 0.4, 40); this.hat = this.put(mesh(H.build(), propMaterial({})));
    const F = new Geo(); // 콧수염: 가운데가 굵고 끝이 말려 올라간다. 아래로 나비넥타이
    for (const s of [-1, 1]) { for (let i = 0; i < 15; i++) { const t = i / 14, x = s * (0.03 + 0.29 * t), y = -0.22 - 0.05 * Math.sin(t * 3.0) + 0.17 * t ** 3.2, r = 0.07 * (1 - t) ** 0.6 + 0.018; F.lathe(x, y, 0.05, ball(r, 8, 0.95), '#fff7e6', 0.45, 12); } F.tf([s * 0.125, -0.52, 0.05], [0, 0, s * Math.PI / 2], () => F.lathe(0, 0, 0, [[0.03, -0.12], [0.06, -0.06], [0.125, 0.1], [0.115, 0.12], [0.001, 0.09]], red, 0.45, 20)); }
    F.box(0, -0.52, 0.06, 0.09, 0.1, 0.12, '#a5152a', 0.45, { r: 0.03 }); // 외알 안경
    F.tube(Array.from({ length: 29 }, (_, i) => { const q = i / 28 * Math.PI * 2; return [0.13 + Math.cos(q) * 0.085, -0.07 + Math.sin(q) * 0.085, 0.05]; }), 0.014, '#f3c64a', 0.2, 8); this.face = this.put(mesh(F.build(), propMaterial({}))); this.o = this.po = 0; this.ov = 0; this.want = 0; this.to = V(0, 0, 1);
  }
  event(e) { if (e.dir) this.to.set(e.dir.x, 0, e.dir.z); if (e.t === 'bowWarn') this.want = 0.28; if (e.t === 'bow') { this.want = 1; this.ov = 6; } if (e.t === 'bowOff') this.want = 0; }
  tick(dt, world) { this.watch(dt, world); this.po = this.o; const w = this.want ? 20 : 11; this.ov += ((this.want - this.o) * w * w - 2 * 0.55 * w * this.ov) * dt; this.o = clamp(this.o + this.ov * dt, -0.05, 1.25); }
  render(al) {
    const o = Math.max(0, this.po + (this.o - this.po) * al), k = this.top(al, this.want === 1 || o > 0.35 ? clamp(o - 0.3, 0, 1) * 1.25 : -o * 0.5, this.to) * 1.12, yaw = Math.atan2(this.cam.x - _w.x, this.cam.z - _w.z); _q2.setFromAxisAngle(UP, yaw).premultiply(_q); this.face.matrix.compose(_w, _q2, _s.set(k, k, k)); show(this.face);
    // 모자: 살짝 들었다가 (예고) 옆으로 크게 벗어 든다. 앞으로 숙이면 모자 밑이 보여 검은 접시 같았다
    const out = clamp((o - 0.3) * 1.5, 0, 1.2), r = this.right || _x.set(1, 0, 0); _v.copy(_w).addScaledVector(_y.copy(UP).applyQuaternion(_q), 0.02 + 0.6 * Math.min(o, 0.4) + 0.012 * Math.sin(this.time * 2.1)).addScaledVector(r, out * 0.62); _v.y += out * 0.3; _q2.copy(_q).slerp(_y4, clamp(out, 0, 1)).premultiply(_q3.setFromAxisAngle(_x.set(-r.z, 0, r.x), 0.62 * out)); this.hat.matrix.compose(_v, _q2, _s.set(k, k, k)); show(this.hat);
  }
  loose() { return [...super.loose(), { m: [this.hat], mid: 0.25, rest: 0.26, lay: V(0, 0, 1) }, { m: [this.face], mid: -0.3, rest: 0.06, lay: V(0, 0, 1) }]; }
}

// ── 우아하게: 몸에 꼭 맞춘 발레 치마. 돌면 쫙 펴진다 ──────────
export class Tutu extends Trait {
  constructor(...a) {
    super(...a); const y = this.at.waist ?? this.at.y, S = this.at.silk || ['#f0368c', '#ff5fa8', '#ff9fcb', '#fff0f7'], N = 120, K = 4, R = Array.from({ length: 24 }, (_, i) => flank(this.view.shape, i / 24 * Math.PI * 2, y)), rad = (t) => { const x = ((t / (Math.PI * 2)) % 1 + 1) % 1 * 24, i = Math.floor(x), f = x - i, a = R[i % 24], b = R[(i + 1) % 24], s = f * f * (3 - 2 * f); return a + (b - a) * s; };
    const g = new Geo(), W = 0.46, COL = [[S[0], S[1]], [S[1], S[2]], [S[2], S[3]]]; // 세 겹: 아래로 갈수록 짧고 진하다
    COL.forEach(([c0, c1], L) => { const pt = (i, j) => { const t = i / N * Math.PI * 2, v = j / K, r = rad(t) - 0.03 + v * W * (0.76 + 0.12 * L), pl = Math.sin(t * 30 + L * 2.1) * 0.045 * v; return [Math.cos(t) * r, 0.03 + L * 0.055 - 0.2 * v ** 1.6 + pl, Math.sin(t) * r]; }; for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) g.quad(pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), pt(i, j), j >= K - 1 ? c1 : c0, 0.75); });
    for (let i = 0; i < N; i++) { const p = (q, h, o) => { const t = q / N * Math.PI * 2, r = rad(t) + o; return [Math.cos(t) * r, h, Math.sin(t) * r]; }; g.quad(p(i + 1, 0.1, 0.035), p(i, 0.1, 0.035), p(i, 0.2, 0.03), p(i + 1, 0.2, 0.03), S[0], 0.35); } // 허리띠
    this.m = this.put(mesh(g.build(), propMaterial({ double: true }))); this.y = y; this.o = this.po = 0; this.ov = 0; this.want = 0; this.acc = 0; this.r = Math.max(...R) + W;
    const b = new Geo(), z = -rad(-Math.PI / 2) - 0.07; for (const s of [-1, 1]) { b.tf([s * 0.16, 0.17, z], [0, 0, s * Math.PI / 2 - s * 0.25], () => b.lathe(0, 0, 0, [[0.03, -0.16], [0.08, -0.06], [0.13, 0.09], [0.11, 0.13], [0.001, 0.1]], S[0], 0.35, 18)); b.tf([s * 0.1, -0.05, z - 0.02], [0, 0, s * 0.32], () => b.box(0, 0, 0, 0.09, 0.36, 0.025, S[0], 0.35, { r: 0.01 })); } b.box(0, 0.17, z - 0.02, 0.1, 0.12, 0.1, S[1], 0.35, { r: 0.03 }); this.bow = this.put(mesh(b.build(), propMaterial({}))); // 뒤에 큰 리본
  }
  event(e) { if (e.t === 'twirlWarn') { this.want = 0.75; this.ov = 14; } /* 트는 순간 바로 확 펴진다 */ if (e.t === 'twirl') { this.want = 1; this.ov = 8; } if (e.t === 'twirlOff') this.want = 0; }
  tick(dt, world) {
    this.time += dt; this.po = this.o; const v = this.view, dy = (v.cur[0].p.y - v.prev[0].p.y) / dt, w = 15; this.ov += ((this.want + clamp(-dy * 0.16, -0.4, 0.5) - this.o) * w * w - 2 * 0.3 * w * this.ov) * dt; this.o = clamp(this.o + this.ov * dt, -0.8, 1.35);
    if (this.want < 0.7) return; this.acc += dt * (this.want < 1 ? 0.6 : 1); if (this.acc < 0.028) return; this.acc = 0; const t = this.time * 9; // 도는 동안 치맛자락에서 반짝이가 흩어진다
    for (const a of [t, t + Math.PI]) { _v.set(Math.cos(a) * this.r, this.y, Math.sin(a) * this.r).applyMatrix4(_m.copy(v.shape.bones[0]).invert()).applyMatrix4(this.now()); world.fx.add({ p: _v.clone(), v: V(Math.cos(a) * 0.5, 0.5 + Math.random() * 0.7, Math.sin(a) * 0.5), drag: 1.2, life: 0.7 + Math.random() * 0.4, s0: 0.13, s1: 0.03, kind: 2, c: Math.random() < 0.5 ? [1, 0.6, 0.82] : [1, 0.92, 0.6] }); }
  }
  render(al) { const o = this.po + (this.o - this.po) * al, sy = 1 - o * 0.95, sx = 1 + Math.max(0, o) * 0.17; _m.makeTranslation(0, this.y + Math.max(0, o) * 0.06, 0).scale(_s.set(sx, sy, sx)); this.stick(_m.clone(), this.m.matrix); show(this.m); this.stick(_m.makeTranslation(0, this.y, 0).clone(), this.bow.matrix); show(this.bow); }
  loose() { return [{ m: [this.m], mid: 0, rest: 0.12, lay: UP }, { m: [this.bow], mid: 0.1, rest: 0.08, lay: V(0, 0, 1) }]; }
}

// ── 은근슬쩍: 복면 쓴 두 눈. 샐 쪽으로 눈을 굴리고, 들키면 눈이 동그래진다 ──────────
export class Peepers extends Post {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h; g.cyl(0, -0.25, 0, 0.036, h + 0.2, '#3a3350', 0.45, 14); g.cyl(0, -0.02, 0, 0.085, 0.07, '#5a4b8a', 0.45, 16); this.post(g, 0.35);
    const M = new Geo(), E = 0.235; this.E = E; const mk = '#2b2640'; // 복면: 눈 둘레를 감싼 띠와 옆으로 묶은 매듭
    for (const s of [-1, 1]) { M.tf([s * E, 0, -0.02], [Math.PI / 2, 0, 0], () => M.lathe(0, 0, 0, [[0.001, -0.1], [0.25, -0.1], [0.305, -0.05], [0.31, 0.02], [0.27, 0.07], [0.2, 0.07]], mk, 0.6, 32)); M.lathe(s * E, 0, 0.0, ball(0.215, 18), '#fffdf5', 0.12, 30); }
    M.box(0, 0.02, -0.02, 0.3, 0.32, 0.16, mk, 0.6, { r: 0.06 }); M.tf([0.6, 0.02, -0.06], [0, 0, 0.35], () => M.box(0.08, 0.05, 0, 0.26, 0.1, 0.04, mk, 0.6, { r: 0.015 })); M.tf([0.6, -0.02, -0.06], [0, 0, -0.5], () => M.box(0.08, -0.03, 0, 0.24, 0.1, 0.04, mk, 0.6, { r: 0.015 })); M.lathe(0.55, 0, -0.05, ball(0.075, 10), mk, 0.6, 14); this.mask = this.put(mesh(M.build(), propMaterial({})));
    const I = new Geo(); I.tf([0, 0, 0], [Math.PI / 2, 0, 0], () => { const r = 0.222, cap = (a0, a1, rr) => Array.from({ length: 7 }, (_, i) => { const t = a0 + (a1 - a0) * i / 6; return [Math.max(0.001, Math.sin(t) * rr), Math.cos(t) * rr]; }); I.lathe(0, 0, 0, cap(0.42, 0, r), '#17141f', 0.1, 22); I.lathe(0, 0, 0, cap(0.68, 0.38, r - 0.003), '#58c23c', 0.2, 22); I.lathe(0.055, r - 0.012, -0.06, ball(0.026, 6), '#ffffff', 0.1, 8); }); this.iris = this.put(many(I.build(), 2, [WHITE, WHITE]), false);
    const L = new Geo(); L.lathe(0, 0, 0, Array.from({ length: 11 }, (_, i) => { const t = Math.PI / 2 * (1 - i / 10); return [Math.max(0.001, Math.sin(t) * 0.236), Math.cos(t) * 0.236]; }), '#8d7bd1', 0.5, 30); this.lid = this.put(many(L.build(), 2, [WHITE, WHITE], { double: true }), false);
    const F = new Geo(); F.lathe(0, 0, -0.075, [[0.075, 0], [0.07, 0.014], [0.001, 0.016]], '#7a5fe0', 0.6, 18); F.lathe(0, 0, 0.075, [[0.052, 0], [0.048, 0.014], [0.001, 0.016]], '#7a5fe0', 0.6, 16); this.foot = this.put(many(F.build(), 12, Array.from({ length: 12 }, () => WHITE), { lit: 0.25 }), false); this.prints = Array.from({ length: 12 }, () => ({ t: 9, p: V(), a: 0 })); this.np = 0; this.hop = this.ph = this.pop = 0; // 새면서 남기는 발자국
    this.look = this.pl = 0; this.shut = this.ps = 0.35; this.wide = 0; this.d = V(); this.side = 0;
  }
  event(e, g) { if (e.t === 'peek') this.side = 1; if (e.t === 'caught') { this.wide = 0.9; this.side = 0; } if (e.t === 'sneakOff') this.side = 0; if (e.t === 'peek') this.pop = 1;
    if (e.t === 'tiptoe') { this.hop = 1; this.step = { L: { ...g.manner.lat }, n: e.n, p: V(e.pos.x, e.pos.y, e.pos.z) }; }
  }
  tick(dt, world) {
    this.watch(dt, world); const m = world.game?.manner; this.pop = Math.max(0, this.pop - dt * 1.6); this.ph = this.hop; this.hop = Math.max(0, this.hop - dt * 3.4); for (const f of this.prints) f.t += dt;
    if (this.step) { const { L, n, p } = this.step, s = n % 2 ? 0.2 : -0.2, x = p.x - L.x * 0.15 - L.z * s, z = p.z - L.z * 0.15 + L.x * s, y = world.castDown(x, p.y, z, 3); this.step = null; if (y !== null) { const f = this.prints[this.np++ % 12]; f.t = 0; f.p.set(x, y + 0.012, z); f.a = Math.atan2(-L.x, -L.z); } } this.wide = Math.max(0, this.wide - dt); this.pl = this.look; this.ps = this.shut; let to = 0, lid = 0.35;
    if (this.side && m?.lat) { const L = m.lat; to = clamp((L.x * this.right.x + L.z * this.right.z) * 1.6, -1, 1); lid = this.pop > 0 ? 0.02 : 0.2; } else if (this.wide > 0) { to = Math.sin(this.time * 26) * 0.12; lid = -0.1; } else { lid = 0.3 + 0.2 * clamp(m?.t || 0, 0, 1); to = Math.sin(this.time * 0.9) * 0.22; }
    if (this.time % 3.4 < 0.13 && !this.side && !(this.wide > 0)) lid = 1; this.look += (to - this.look) * (1 - Math.exp(-dt * 13)); this.shut += (lid - this.shut) * (1 - Math.exp(-dt * 20));
  }
  render(al) {
    const look = this.pl + (this.look - this.pl) * al, k = this.top(al, 0, null, (this.side ? 0.5 : 0.08) * look) * (1.16 + 0.16 * Math.min(1, this.wide * 3) + 0.2 * Math.sin(Math.PI * this.pop)), shut = this.ps + (this.shut - this.ps) * al; _w.y += 0.16 * Math.sin(Math.PI * clamp(this.ph + (this.hop - this.ph) * al, 0, 1)); _v.copy(this.cam).sub(_w).normalize(); const yaw = Math.atan2(_v.x, _v.z), pit = -Math.asin(clamp(_v.y, -0.9, 0.9)) * 0.8;
    _q2.setFromAxisAngle(UP, yaw).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), pit)).multiply(_q.setFromAxisAngle(_x.set(0, 0, 1), -look * (this.side ? 0.3 : 0.1))); this.mask.matrix.compose(_w, _q2, _s.set(k, k, k)); show(this.mask); // 샐 쪽으로 고개도 갸웃한다
    for (let i = 0; i < 2; i++) { const x = (i ? 1 : -1) * this.E; this.iris.setMatrixAt(i, _m.makeTranslation(x, 0, 0).premultiply(this.mask.matrix).multiply(new T.Matrix4().makeRotationY(look * 0.8))); this.lid.setMatrixAt(i, _m.makeTranslation(x, 0, 0).premultiply(this.mask.matrix).multiply(new T.Matrix4().makeRotationX(-0.55 + shut * 1.75))); }
    this.prints.forEach((f, i) => { const o = f.t > 3 ? 0 : Math.min(1, f.t * 12) * clamp((3 - f.t) / 0.5, 0, 1); this.foot.setMatrixAt(i, o ? _m.compose(f.p, _q.setFromAxisAngle(UP, f.a), _s.set(1.8 * o, 1, 1.8 * o)) : _m.makeScale(0, 0, 0)); }); this.foot.instanceMatrix.needsUpdate = true;
    this.iris.instanceMatrix.needsUpdate = this.lid.instanceMatrix.needsUpdate = true;
  }
  loose() { return [...super.loose(), { m: [this.mask], mid: 0, rest: 0.2, lay: V(0, 0, 1) }]; }
}
