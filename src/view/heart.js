// 마음에 걸린 버릇 둘의 소품. 규칙은 src/sim/heart.js에 있다.
//   서럽게: 눈물이 그렁그렁한 물방울 얼굴. 혼자 두면 눈물이 양옆으로 뿜어 나와 웅덩이가 된다 / 뒤늦게: 한 박자 늦게 "앗!" 하는 달팽이
import * as T from '../../vendor/three.module.js';
import { ECHO } from '../sim/heart.js';
import { Geo } from './geo.js';
import { propMaterial } from './materials.js';
import { Post } from './poise.js';
import { hold, words } from './spirit.js';
import { many, mesh } from './traits.js';

const V = (...a) => new T.Vector3(...a), UP = V(0, 1, 0), WHITE = [1, 1, 1], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const _v = V(), _x = V(), _s = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _m = new T.Matrix4();
const show = (m) => { m.matrixWorldNeedsUpdate = true; }, FRONT = [Math.PI / 2, 0, 0];
const ball = (r, n = 14, sq = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.max(0.001, Math.sin(i / n * Math.PI) * r), -Math.cos(i / n * Math.PI) * r * sq]);
const prop = (g, o = {}) => mesh(g.build(), propMaterial(o)), NEAR = { def: { NEARF: '3.4' } }; // NEAR: 카메라 코앞에서는 비쳐 보인다
// 카메라를 보고 서는 자세. nod: 고개를 뒤로 젖히는 각도, tilt: 갸웃하는 각도
function face(o, out, nod = 0, tilt = 0) {
  _v.copy(o.cam).sub(o.tip).normalize(); const pit = -Math.asin(clamp(_v.y, -0.9, 0.9)) * 0.6 - nod;
  return out.setFromAxisAngle(UP, Math.atan2(_v.x, _v.z)).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), pit)).multiply(_q.setFromAxisAngle(_x.set(0, 0, 1), tilt));
}

// ── 서럽게 ──────────
const CALM = 0, POUT = 1, WAIL = 2, SKIN = '#3f8ff2', INK = '#1b2040', JET = 34;
export class Crier extends Post {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h;
    g.cyl(0, -0.25, 0, 0.04, h + 0.27, '#f4f1ff', 0.4, 14); g.cyl(0, -0.02, 0, 0.09, 0.07, SKIN, 0.35, 16); this.post(g, 1.1);
    this.head = this.put(prop(drop(new Geo()), NEAR)); this.open = this.put(prop(eyes(new Geo()), NEAR), false); this.shut = this.put(prop(squeeze(new Geo()), NEAR), false);
    this.lips = [smile, pout, wail].map((f) => this.put(prop(f(new Geo()), NEAR), false));
    const D = new Geo(); D.lathe(0, 0, 0, ball(1, 10), '#8ed3ff', 0.08, 14); this.jet = this.put(many(D.build(), JET * 2 + 1, Array.from({ length: JET * 2 + 1 }, () => WHITE), { lit: 0.35 }), false);
    this.pool = new Pool(this); this.st = CALM; this.o = this.po = 0; this.spray = this.ps = 0; this.nod = 0; this.splat = 0; this.floor = 0; this.run = [1, 1]; // run: 왼쪽·오른쪽 줄기가 떨어지는 거리
  }
  event(e) { if (e.t === 'sniff') { this.st = POUT; this.nod = 1; } if (e.t === 'wail') this.st = WAIL; if (e.t === 'hushed') { this.st = CALM; this.nod = 1; } }
  tick(dt, world) {
    this.watch(dt, world); const m = world.game?.manner; this.po = this.o; this.ps = this.spray; this.nod = Math.max(0, this.nod - dt * 2);
    this.o += ((this.st === WAIL ? 1 : 0) - this.o) * (1 - Math.exp(-dt * 12)); this.spray = clamp(this.spray + (this.st === WAIL ? dt * 2.2 : -dt * 4), 0, 1);
    this.pool.tick(dt, world, m); if (!(m?.r > 0)) return; this.floor = m.at.y; this.aim(dt, m.r);
    if (this.spray > 0.8 && (this.splat -= dt) <= 0) { this.splat = 0.09; const k = Math.random() < 0.5 ? 0 : 1; _v.copy(this.tip).addScaledVector(this.right, (k ? 1 : -1) * this.run[k]); _v.y = this.floor + 0.05; world.fx.drops(_v, 3, 0.55, [0.72, 0.9, 1]); }
    for (const p of world.game.players) if (p.tears && p.grounded) this.wade(p, dt, world); // 밀려 가는 발밑에서 물이 튄다
  }
  // 줄기는 웅덩이 안에 떨어진다. 길 가장자리에서 웅덩이가 끊기면 줄기도 그만큼 안쪽으로 온다
  aim(dt, r) {
    if (!this.right) return; const near = 1 - Math.exp(-dt * 8);
    for (const k of [0, 1]) { const s = k ? 1 : -1, end = this.pool.end(s * this.right.x, s * this.right.z); this.run[k] += (Math.max(0.45, Math.min(Math.max(0.9, r * 0.62), end * 0.85)) - this.run[k]) * near; }
  }
  wade(p, dt, world) {
    const v = Math.hypot(p.vel.x - p.groundVel.x, p.vel.z - p.groundVel.z); if (v < 0.7 || (this.foam = (this.foam || 0) + dt * v * 9) < 1) return; this.foam = 0;
    const c = p.vel.x / v, s = p.vel.z / v, w = Math.random() < 0.5 ? 0.2 : -0.2; _v.set(p.pos.x + c * 0.2 - s * w, p.pos.y - 0.84, p.pos.z + s * 0.2 + c * w); world.fx.drops(_v, 3, 0.35 + 0.25 * v, [0.78, 0.92, 1]);
  }
  render(al) {
    const o = this.po + (this.o - this.po) * al, t = this.time, sob = this.st === WAIL ? Math.abs(Math.sin(t * 8.5)) : 0, shy = this.st === POUT ? Math.sin(t * 34) * 0.018 : 0;
    const k = this.top(al, 0, null, this.st === CALM ? 0.05 * Math.sin(t * 1.6) : 0) * 1.12; face(this, _q2, 0.3 * o + 0.1 * sob - 0.35 * Math.sin(Math.PI * this.nod), shy * 2 + 0.05 * Math.sin(t * 4.2) * o);
    _v.copy(this.tip); _v.x += shy * 0.5; this.head.matrix.compose(_v, _q2, _s.set(k * (1 + 0.07 * sob), k * (1 - 0.09 * sob), k)); show(this.head);
    this.open.visible = this.st !== WAIL; this.shut.visible = !this.open.visible; this.lips.forEach((m, i) => { m.visible = i === this.st; }); // 놀란 표정이 섞이지 않게 하나만 보인다
    for (const m of [this.open, this.shut, ...this.lips]) { m.matrix.copy(this.head.matrix); show(m); }
    if (this.st === WAIL) this.lips[WAIL].matrix.multiply(_m.makeTranslation(0, 0.23, 0)).multiply(_m.makeScale(1 - 0.12 * sob, 0.8 + 0.35 * sob, 1)).multiply(_m.makeTranslation(0, -0.23, 0)); // 입이 엉엉 벌어진다
    this.tears(al, k, t);
  }
  // 두 눈에서 양옆으로 솟았다 떨어지는 눈물 줄기. 훌쩍일 때는 눈꼬리에 한 방울만 매달려 있다
  tears(al, k, t) {
    const f = this.ps + (this.spray - this.ps) * al, G = 9, vy = 2.5, top = this.tip.y + 0.55 * k, T1 = (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.2, top - this.floor))) / G, r = this.right || _x.set(1, 0, 0);
    for (let i = 0; i < JET * 2; i++) {
      const s = i % 2 ? 1 : -1, u = ((i >> 1) / JET + t * 1.15) % 1, w = u * T1, on = f > 0 && u < f; if (!on) { this.jet.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      const run = this.run[i % 2] - 0.24 * k, x = s * (0.24 * k + run * u), z = (0.075 + 0.045 * u) * (1 + 0.08 * Math.sin(u * 9 + i)), fall = vy - G * w;
      _v.set(this.tip.x + r.x * x, top + vy * w - G / 2 * w * w, this.tip.z + r.z * x).addScaledVector(_s.copy(this.cam).sub(this.tip).setY(0).normalize(), 0.3 * k);
      const side = s * run / T1, l = Math.hypot(side, fall); _q.setFromUnitVectors(UP, _x.set(r.x * side / l, fall / l, r.z * side / l)); this.jet.setMatrixAt(i, _m.compose(_v, _q, _s.set(z, Math.max(z, l * T1 / JET * 0.95), z))); // 날아가는 쪽으로 늘여 한 줄기로 잇는다
    }
    this.hang = (this.hang || 0) + ((this.st === POUT ? 0.075 : 0) - (this.hang || 0)) * 0.12; const hang = k * this.hang * (1 + 0.24 * Math.sin(t * 3)); _m.makeTranslation(0.27, 0.36 - 0.02 * Math.sin(t * 3), 0.315).premultiply(this.head.matrix); _v.setFromMatrixPosition(_m); this.jet.setMatrixAt(JET * 2, _m.compose(_v, _q.identity(), _s.set(hang, hang * 1.35, hang))); this.jet.instanceMatrix.needsUpdate = true;
  }
  loose() { return [...super.loose(), { m: [this.head, this.open, this.shut, ...this.lips], mid: 0.42, rest: 0.4, lay: V(0, 0, 1) }]; }
}
// 물방울 모양 머리. 원점이 턱 밑이고 앞이 +z
const drop = (g) => { const R = 0.42, L = [], A = 0.75; for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + i / 14 * (Math.PI / 2 + A); L.push([Math.max(0.001, Math.cos(t) * R), Math.sin(t) * R + R]); } const [r, y] = L.at(-1); for (let i = 1; i <= 8; i++) { const t = i / 8; L.push([Math.max(0.001, r * (1 - t) ** 1.25), y + 0.5 * t]); } return g.lathe(0, 0, 0, L, SKIN, 0.16, 40); };
const eyes = (g) => { for (const s of [-1, 1]) { g.lathe(s * 0.165, 0.5, 0.325, ball(0.125, 14, 1.2), '#ffffff', 0.12, 22); g.lathe(s * 0.155, 0.475, 0.385, ball(0.088, 12, 1.2), INK, 0.12, 18); g.lathe(s * 0.155 + 0.03, 0.53, 0.46, ball(0.03, 8), '#ffffff', 0.1, 10); g.lathe(s * 0.155 - 0.03, 0.42, 0.46, ball(0.018, 6), '#ffffff', 0.1, 8); g.tf([s * 0.19, 0.735, 0.29], [-0.35, 0, -s * 0.5], () => g.box(0, 0, 0, 0.2, 0.05, 0.05, INK, 0.5, { r: 0.022 })); } return g; };
const squeeze = (g) => { for (const s of [-1, 1]) { g.tube([[s * 0.27, 0.62, 0.33], [s * 0.11, 0.53, 0.42], [s * 0.27, 0.44, 0.355]], 0.03, INK, 0.5, 8); g.tf([s * 0.17, 0.75, 0.29], [-0.35, 0, -s * 0.62], () => g.box(0, 0, 0, 0.22, 0.05, 0.05, INK, 0.5, { r: 0.022 })); } return g; };
const lip = (g, L) => g.tube(L.map(([x, y]) => [x, y, Math.sqrt(Math.max(0.02, 0.43 ** 2 - x * x - (y - 0.42) ** 2))]), 0.022, INK, 0.5, 8);
const smile = (g) => lip(g, Array.from({ length: 9 }, (_, i) => { const x = -0.09 + 0.18 * i / 8; return [x, 0.255 + 5 * x * x]; }));
const pout = (g) => lip(g, Array.from({ length: 21 }, (_, i) => { const x = -0.13 + 0.26 * i / 20; return [x, 0.27 - 5 * x * x + 0.012 * Math.sin(i * 1.55)]; }));
const wail = (g) => { g.tf([0, 0.235, 0.315], FRONT, () => { g.lathe(0, 0, 0, ball(0.17, 14, 0.5), '#6b1230', 0.6, 26); g.lathe(0, 0.045, 0.07, ball(0.1, 12, 0.5), '#ff7f9a', 0.45, 20); }, [1, 1, 0.95]); return g; };

// 눈물 웅덩이: 규칙의 반지름 그대로, 바닥 높낮이를 따라 눕힌 얇은 물. 길 밖으로는 안 삐져나온다
const SPOKES = 40, RINGS = [0.35, 0.68, 0.9, 1];
class Pool {
  constructor(o) {
    const n = 1 + SPOKES * RINGS.length, g = this.g = new T.BufferGeometry(), I = [], C = new Float32Array(n * 3), at = (r, i) => 1 + r * SPOKES + (i % SPOKES);
    for (let i = 0; i < SPOKES; i++) { I.push(0, at(0, i + 1), at(0, i)); for (let r = 0; r + 1 < RINGS.length; r++) { const a = at(r, i), b = at(r, i + 1), c = at(r + 1, i), d = at(r + 1, i + 1); I.push(a, b, d, a, d, c); } }
    const blue = new T.Color('#5fb4f5'), rim = new T.Color('#e9f8ff'); for (let i = 0; i < n; i++) (i > SPOKES * 3 ? rim : blue).toArray(C, i * 3);
    this.P = new T.BufferAttribute(new Float32Array(n * 3), 3); this.N = new T.BufferAttribute(new Float32Array(n * 3), 3); g.setIndex(I); g.setAttribute('position', this.P); g.setAttribute('normal', this.N); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('mid', new T.BufferAttribute(new Float32Array(n).fill(0.05), 1));
    this.m = o.put(mesh(g, propMaterial({ transparent: true, decal: true, lit: 0.22, double: true })), false); this.m.renderOrder = 4; this.m.visible = false; this.m.material.uniforms.uFade.value = 0.74; this.at = V(); this.r = 0; this.t = 0; this.turn = 0; this.ends = new Float32Array(SPOKES);
  }
  tick(dt, world, m) {
    const r = m?.r || 0; this.t += dt; this.m.visible = r > 0.05; if (!this.m.visible) { this.r = 0; return; }
    if (Math.abs(r - this.r) > 0.04 || this.at.distanceToSquared(m.at) > 4e-4) { this.r = r; this.at.copy(m.at); this.lay(world, 0, SPOKES); }
    else { this.lay(world, this.turn, this.turn + SPOKES / 4); this.turn = (this.turn + SPOKES / 4) % SPOKES; } // 출렁이는 판자에도 붙어 있게 네 번에 나눠 다시 눕힌다
    for (let i = 0; i < this.N.count; i++) { const x = this.P.getX(i), z = this.P.getZ(i), a = this.t * 3; this.N.setXYZ(i, 0.09 * Math.sin(x * 7 + a) + 0.05 * Math.sin(z * 11 - a * 1.4), 1, 0.09 * Math.sin(z * 8 + a * 1.2)); } this.N.needsUpdate = true; // 잔물결
  }
  end(x, z) { return this.ends[(Math.round(Math.atan2(z, x) / (Math.PI * 2) * SPOKES) + SPOKES) % SPOKES]; } // 그쪽으로 웅덩이가 어디까지 뻗었나
  lay(world, from, to) {
    const { x, y, z } = this.at, mid = world.castDown(x, y + 0.4, z, 0.9) ?? y, floor = (px, pz, near) => { const h = world.castDown(px, near + 0.4, pz, 0.9); return h !== null && Math.abs(h - near) < 0.4 ? h : null; }; this.P.setXYZ(0, x, mid + 0.03, z);
    for (let i = from; i < to; i++) {
      const a = i / SPOKES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), R = this.r * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7)); let h = mid, end = R, u = 0;
      for (let d = 0.2; d < R + 0.2; d += 0.2) { const q = Math.min(d, R), f = floor(x + c * q, z + s * q, h); if (f === null) { end = u; break; } h = f; u = q; } h = mid; this.ends[i] = end;
      RINGS.forEach((k, r) => { const q = end * k, f = floor(x + c * q, z + s * q, h); if (f !== null) h = f; this.P.setXYZ(1 + r * SPOKES + i, x + c * q, h + 0.03, z + s * q); });
    } this.P.needsUpdate = true;
  }
}

// ── 뒤늦게 ──────────
// 글자판: 점이 찍히는 동안 멈춰 있으면 초록, 걷고 있으면 주황에서 빨강. 뛸 때도 같은 색이라 뭘 잘하고 잘못했는지 보인다
const GO = '#2fa84f', LAG = [['응?', '#5f6b8c', '#ffffff'], ['·', '#ffc21a', '#2a1712'], ['··', '#ff8a1f', '#2a1712'], ['···', '#ee4f1c', '#2a1712'], ['으악!', '#e02c2c', '#ffffff'], ['·', GO, '#ffffff'], ['··', GO, '#ffffff'], ['···', GO, '#ffffff'], ['폴짝!', GO, '#ffffff']], HOP = 4, CALMLY = 4;
export class Snail extends Post {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h; g.cyl(0, -0.25, 0, 0.04, h + 0.27, '#8a5a2b', 0.55, 14); g.cyl(0, -0.02, 0, 0.09, 0.07, '#8fcf3f', 0.4, 16); this.post(g, 1.0);
    this.body = this.put(prop(slug(new Geo()), NEAR)); this.shell = this.put(prop(shell(new Geo()), NEAR)); const S = new Geo(); stalk(S); this.stalk = this.put(many(S.build(), 2, [WHITE, WHITE], NEAR)); const L = new Geo(); L.lathe(0, 0, 0, Array.from({ length: 9 }, (_, i) => { const t = Math.PI / 2 * (1 - i / 8); return [Math.max(0.001, Math.sin(t) * 0.112), Math.cos(t) * 0.112]; }), '#7dbb35', 0.45, 20); this.lid = this.put(many(L.build(), 2, [WHITE, WHITE], { double: true, ...NEAR }), false);
    this.sign = this.put(words(LAG), false); this.uv = this.sign.material.uniforms.uUV.value; this.n = 0; this.pop = this.pp = 0; this.up = this.pu = 0; this.vv = 0; this.hot = 0;
  }
  event(e) { if (e.t === 'echo') { this.hot = 0.85; this.pop = 1.5; this.vv = 9; this.wait = !e.go.length; } }
  tick(dt, world) {
    this.watch(dt, world); this.lens = world.stage.cam; this.pp = this.pop; this.pu = this.up; this.pop *= Math.exp(-dt * 6); this.hot = Math.max(0, this.hot - dt);
    const g = world.game, left = g?.manner?.left ?? null; if (left !== null) this.wait = g.players.every((p) => !p.grips || p.wish < ECHO.still);
    // 남은 시간만큼 점이 찍히다가, 다 차면 화들짝
    const n = this.hot > 0 ? HOP : left === null ? 0 : 1 + Math.min(2, Math.floor((1 - left / ECHO.wait) * 3)); if (n !== this.n) { if (n) this.pop = Math.max(this.pop, 1); this.n = n; }
    const to = this.hot > 0.25 ? 1 : left === null ? 0 : -1.1 * (1 - left / ECHO.wait); // 점이 찰수록 웅크렸다가 쑥 솟는다
    this.vv += ((to - this.up) * 300 - 14 * this.vv) * dt; this.up = clamp(this.up + this.vv * dt, -1.1, 1.5);
  }
  render(al) {
    const up = this.pu + (this.up - this.pu) * al, pop = this.pp + (this.pop - this.pp) * al, t = this.time, k = this.top(al, 0, null, 0.04 * Math.sin(t * 1.1)) * 1.15; face(this, _q2, 0.12 * up); _q2.multiply(_q.setFromAxisAngle(UP, 0.75)); // 옆모습을 비스듬히 보여야 달팽이로 읽힌다
    _v.copy(this.tip); _v.y += 0.22 * Math.max(0, up) * k; this.body.matrix.compose(_v, _q2, _s.set(k * (1 - 0.1 * up), k * (1 + 0.22 * up), k)); show(this.body); this.shell.matrix.copy(this.body.matrix).multiply(_m.makeRotationX(0.05 * Math.sin(t * 1.1))); show(this.shell);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, sway = 0.1 * Math.sin(t * 1.3 + i * 1.7); _m.makeRotationFromEuler(new T.Euler(0.42 - 0.3 * up + sway * 0.6, 0, -s * (0.3 - 0.08 * up) + sway)).setPosition(s * 0.075, 0.33, 0.4).scale(_s.set(1, 1 + 0.45 * Math.max(0, up), 1)); this.stalk.setMatrixAt(i, _m.premultiply(this.body.matrix)); this.lid.setMatrixAt(i, _m.multiply(new T.Matrix4().makeTranslation(0, 0.36, 0)).multiply(new T.Matrix4().makeRotationX(-0.35 - 1.1 * clamp(up, 0, 1) + (t % 4.1 < 0.25 && !this.n ? 0.9 : 0)))); }
    this.stalk.instanceMatrix.needsUpdate = this.lid.instanceMatrix.needsUpdate = true;
    const n = this.n, z = k * (n ? 1.12 + 0.35 * pop + (n === HOP ? 0.3 : 0) : 0.62); this.uv.w = 1 - (n + 1 + (n && this.wait ? CALMLY : 0)) / LAG.length; hold(this, this.sign, (n ? 0.5 : 0.98) * k, z, n === HOP ? 0.09 * Math.sin(t * 50) * this.hot : 0, n ? 0.62 * k : 0);
  }
  loose() { return [...super.loose(), { m: [this.body, this.shell], mid: 0.3, rest: 0.26, lay: V(1, 0, 0) }]; }
}
// 달팽이: 앞이 +z, 원점이 배 밑
const slug = (g) => { const c = '#a5db4a', N = 16, L = [], R = []; for (let i = 0; i <= N; i++) { const t = i / N; L.push([0, 0.09 + 0.25 * clamp((t - 0.62) / 0.38, 0, 1) ** 1.6, -0.62 + 1.04 * t]); R.push(0.035 + 0.1 * Math.sin(Math.PI * clamp(t * 0.86 + 0.1, 0, 1)) ** 0.7); } g.tube(L, R, c, 0.35, 16); g.lathe(0, 0.34, 0.42, ball(0.145, 14), c, 0.35, 22); g.tube([[-0.06, 0.29, 0.545], [0, 0.275, 0.56], [0.06, 0.29, 0.545]], 0.013, '#3b5a16', 0.5, 6); for (const s of [-1, 1]) g.lathe(s * 0.105, 0.32, 0.5, ball(0.028, 8, 0.7), '#ff9aa8', 0.5, 12); return g; };
const shell = (g) => { const L = [], R = [], N = 78, turns = 2.35; for (let i = 0; i <= N; i++) { const t = i / N, a = -0.6 + t * turns * Math.PI * 2, r = 0.29 * (1 - t) ** 0.85 + 0.01; L.push([0, 0.44 + Math.sin(a) * r, -0.12 - Math.cos(a) * r]); R.push(0.03 + 0.135 * (1 - t) ** 0.8); } g.tube(L, R, '#f08a24', 0.25, 16); for (const s of [-1, 1]) g.tube(L.slice(0, -4).map((p, i) => [s * (R[i] * 0.93 + 0.004), p[1], p[2]]), 0.02, '#fff0c9', 0.35, 6); return g; };
const stalk = (g) => { g.cyl(0, 0, 0, 0.026, 0.3, '#a5db4a', 0.35, 10); g.lathe(0, 0.36, 0, ball(0.1, 14), '#ffffff', 0.12, 20); g.lathe(0, 0.355, 0.048, ball(0.062, 10), INK, 0.12, 14); g.lathe(0.02, 0.385, 0.1, ball(0.018, 6), '#ffffff', 0.1, 8); };
