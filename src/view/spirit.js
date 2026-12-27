// 기분에 걸린 버릇 둘의 소품. 규칙은 src/sim/spirit.js에 있다.
//   신나게: 박자마다 쿵쿵대며 "하나, 둘, 셋, 점프!"를 띄우는 카세트 / 용감하게: 들이받을 곳을 노려보는 기사 투구와 창
import * as T from '../../vendor/three.module.js';
import { Geo } from './geo.js';
import { propMaterial } from './materials.js';
import { Post } from './poise.js';
import { canvasTex } from './props.js';
import { many, mesh, rgb } from './traits.js';

const V = (...a) => new T.Vector3(...a), UP = V(0, 1, 0), WHITE = [1, 1, 1], clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const _v = V(), _w = V(), _x = V(), _s = V(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _q3 = new T.Quaternion(), _m = new T.Matrix4();
const show = (m) => { m.matrixWorldNeedsUpdate = true; }, FONT = '"Black Han Sans", sans-serif';
const ball = (r, n = 14, sq = 1) => Array.from({ length: n + 1 }, (_, i) => [Math.max(0.001, Math.sin(i / n * Math.PI) * r), -Math.cos(i / n * Math.PI) * r * sq]);
// 무늬를 붙이는 납작한 판
const card = (w, h, o) => { const g = new T.PlaneGeometry(w, h); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12).fill(1), 3)); g.setAttribute('mid', new T.Float32BufferAttribute([0.6, 0.6, 0.6, 0.6], 1)); return mesh(g, propMaterial(o)); };

// 글자판: [글자, 바탕, 글씨색]을 세로로 늘어놓은 한 장. uUV로 칸을 옮긴다. '♪'은 음표 네 개, '·'은 굵은 점
export function words(L) {
  const n = L.length, tex = canvasTex(512, 256 * n, (c, w) => L.forEach(([t, bg, fg], i) => {
    const y = i * 256, box = (m, r, color) => { c.fillStyle = color; c.beginPath(); c.roundRect(m, y + m + 2, w - 2 * m, 252 - 2 * m, r); c.fill(); };
    box(4, 56, '#fffaf0'); box(18, 44, bg); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (t === '♪') { c.font = '150px sans-serif'; for (let k = 0; k < 4; k++) c.fillText(k % 2 ? '♫' : '♪', 92 + k * 110, y + 134); }
    else if (/^·+$/.test(t)) for (let k = 0; k < t.length; k++) { c.beginPath(); c.arc(w / 2 + (k - (t.length - 1) / 2) * 128, y + 128, 44, 0, 7); c.fill(); }
    else { c.font = `${t.length > 3 ? 138 : t.length > 2 ? 172 : 190}px ${FONT}`; c.fillText(t, w / 2, y + 140); }
  }));
  const m = card(1, 0.5, { map: tex, transparent: true, lit: 1.05, def: { PLAIN: 1 } }); m.renderOrder = 30; m.material.uniforms.uUV.value.set(1, 1 / n, 0, 1 - 1 / n); return m;
}
// 글자판을 카메라 쪽으로 세운다. side: 소품을 안 가리게 화면 오른쪽(-면 왼쪽) 옆에 둔다. 그때는 문틀이나 물건에도 안 가리게 맨 앞에,
// 이름표보다 아래이고 화면 안에 그린다. 예고를 못 보고 당하면 억울하다
export function hold(o, sign, y, z, tilt, side = 0) {
  _v.copy(o.cam).sub(o.tip).normalize(); const yaw = Math.atan2(_v.x, _v.z), pit = -Math.asin(clamp(_v.y, -0.9, 0.9)) * 0.7;
  _q3.setFromAxisAngle(UP, yaw).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), pit)).multiply(_q.setFromAxisAngle(_x.set(0, 0, 1), tilt));
  _v.copy(o.tip).addScaledVector(UP, y); sign.material.depthTest = !side;
  if (side && o.lens) {
    const c = o.lens; _v.addScaledVector(_x.setFromMatrixColumn(c.matrixWorld, 0), side + Math.sign(side) * z * 0.5);
    const h = _v.distanceTo(c.position) * Math.tan(c.fov * Math.PI / 360); z = Math.min(z, h * 0.62); // 코앞이어도 화면을 덮지 않는다
    const n = _s.copy(_v).project(c), up = n.y + 0.27 * z / h - 0.74, wd = 0.52 * z / (h * c.aspect), out = Math.max(0, n.x + wd - 0.96) + Math.min(0, n.x - wd + 0.96);
    if (up > 0) _v.addScaledVector(_s.setFromMatrixColumn(c.matrixWorld, 1), -up * h);
    if (out) _v.addScaledVector(_x, -out * h * c.aspect);
  }
  sign.matrix.compose(_v, _q3, _s.set(z, z, z)); show(sign);
}

// ── 신나게: 막대 위의 카세트 ──────────
const WORDS = [['♪', '#2d2350', '#ffe27a'], ['하나', '#ffc928', '#2a1712'], ['둘', '#f07a1a', '#ffffff'], ['셋', '#ff5fa8', '#ffffff'], ['점프!', '#25c46a', '#ffffff'], ['땡!', '#6b5f8a', '#ffffff']];
export class Boombox extends Post {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h; g.cyl(0, -0.25, 0, 0.04, h + 0.27, '#3a3350', 0.4, 14); g.cyl(0, -0.02, 0, 0.09, 0.07, '#ffc21a', 0.35, 16); this.post(g, 1.15);
    const B = new Geo(), body = '#ffc21a', ink = '#2a2438', chrome = '#dfe4ea'; // 몸통, 손잡이, 스피커 테, 테이프 창, 단추, 안테나
    B.box(0, 0.3, 0, 1.12, 0.56, 0.26, body, 0.32, { r: 0.07 }); B.box(0, 0.3, 0.135, 1.02, 0.46, 0.02, '#ffd95e', 0.4, { r: 0.009 });
    B.tube([[-0.42, 0.56, 0], [-0.42, 0.68, 0], [-0.36, 0.72, 0], [0.36, 0.72, 0], [0.42, 0.68, 0], [0.42, 0.56, 0]], 0.03, ink, 0.4, 10);
    for (const s of [-1, 1]) B.tf([s * 0.33, 0.29, 0.145], [Math.PI / 2, 0, 0], () => { B.lathe(0, 0, 0, [[0.235, 0], [0.235, 0.02], [0.215, 0.035], [0.195, 0.02], [0.195, 0]], chrome, 0.18, 32); B.lathe(0, 0, 0, [[0.196, 0.004], [0.001, 0.0041]], ink, 0.7, 28); });
    B.box(0, 0.36, 0.145, 0.2, 0.15, 0.02, ink, 0.25, { r: 0.008 }); for (const s of [-1, 1]) B.tf([s * 0.045, 0.36, 0.158], [Math.PI / 2, 0, 0], () => B.lathe(0, 0, 0, [[0.028, 0], [0.028, 0.006], [0.001, 0.0065]], '#fff7e6', 0.4, 12));
    ['#ff5fa8', '#25c46a', '#7a5fe0'].forEach((c, i) => B.box((i - 1) * 0.07, 0.2, 0.15, 0.052, 0.05, 0.04, c, 0.35)); this.box = this.put(mesh(B.build(), propMaterial({})));
    const C = new Geo(); C.tf([0, 0, 0], [Math.PI / 2, 0, 0], () => { C.lathe(0, 0, 0, [[0.19, 0.012], [0.165, 0.03], [0.08, -0.012], [0.075, 0.02], [0.04, 0.045], [0.001, 0.052]], '#ff5fa8', 0.45, 28); }); this.cone = this.put(many(C.build(), 2, [WHITE, WHITE], { double: true }), false);
    // 글자판: 지금 몇까지 셌는지. 소리를 꺼도 박자를 알 수 있어야 한다
    this.sign = this.put(words(WORDS), false); this.uv = this.sign.material.uniforms.uUV.value;
    // 스피커에서 튀어나오는 음표
    const N = new Geo(); N.tf([0, 0, 0], [Math.PI / 2, 0, 0.3], () => N.lathe(0, 0, 0, ball(0.075, 10, 0.55), '#ffffff', 0.4, 14), [1.25, 1, 1]); N.box(0.082, 0.17, 0, 0.026, 0.34, 0.03, '#ffffff', 0.4); N.tf([0.14, 0.29, 0], [0, 0, -0.7], () => N.box(0, 0, 0, 0.15, 0.055, 0.03, '#ffffff', 0.4)); const hue = ['#ff5fa8', '#ffd23c', '#25c46a', '#9a7bff', '#ff9a1f'].map(rgb);
    this.note = this.put(many(N.build(), 10, Array.from({ length: 10 }, (_, i) => hue[i % 5]), { lit: 0.45 }), false); this.notes = Array.from({ length: 10 }, () => ({ t: 9, p: V(), v: V() })); this.ni = 0;
    this.b = this.pb = 0; this.n = 0; this.side = 1; this.pop = this.pp = 0; this.hot = 0; this.sad = 0;
  }
  event(e) {
    if (e.t === 'beat') { this.b = 1; this.side = -this.side; this.n = e.n; if (e.n) this.pop = 1; this.fire = e.n ? 2 : 1; }
    if (e.t === 'drop') { this.b = 1.6; this.n = 4; this.pop = 1.4; this.hot = 0.75; this.fire = 6; }
    if (e.t === 'beatOff') { this.n = 0; } if (e.t === 'danced' && e.miss.length) { this.sad = 0.8; this.n = 5; this.hot = 0.9; this.pop = 1; } // 누가 놓치면 땡!
  }
  tick(dt, world) {
    this.watch(dt, world); this.lens = world.stage.cam; this.pb = this.b; this.pp = this.pop; this.b *= Math.exp(-dt * 7.5); this.pop *= Math.exp(-dt * 6); this.sad = Math.max(0, this.sad - dt); if (this.hot > 0 && (this.hot -= dt) <= 0) this.n = 0;
    for (const f of this.notes) { f.t += dt; f.v.multiplyScalar(Math.exp(-dt * 1.6)); f.p.addScaledVector(f.v, dt); }
    for (; this.fire > 0; this.fire--) { const f = this.notes[this.ni++ % 10], s = this.fire % 2 ? 1 : -1, r = this.right; f.t = 0; f.p.copy(this.tip).addScaledVector(r, s * 0.42); f.p.y += 0.3; f.v.copy(r).multiplyScalar(s * (0.9 + Math.random() * 0.6)); f.v.y = 1.1 + Math.random() * 0.8; f.s = this.hot > 0 ? 1.7 : 1.15; }
  }
  render(al) {
    const b = Math.max(0, this.pb + (this.b - this.pb) * al), pop = this.pp + (this.pop - this.pp) * al, k = this.top(al, 0, null, this.side * 0.1 * Math.min(1, b)) * 1.08; _w.copy(this.tip); _v.copy(this.cam).sub(_w).normalize(); const yaw = Math.atan2(_v.x, _v.z), pit = -Math.asin(clamp(_v.y, -0.9, 0.9)) * 0.45;
    _q2.setFromAxisAngle(UP, yaw).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), pit)).multiply(_q.setFromAxisAngle(_x.set(0, 0, 1), this.side * 0.13 * Math.min(1, b) + (this.sad > 0 ? 0.12 * Math.sin(this.time * 40) : 0)));
    this.box.matrix.compose(_w, _q2, _s.set(k * (1 + 0.13 * b), k * (1 - 0.15 * Math.min(1.3, b)), k)); show(this.box); // 박자마다 납작해졌다 펴진다
    for (let i = 0; i < 2; i++) this.cone.setMatrixAt(i, _m.makeTranslation((i ? 1 : -1) * 0.33, 0.29, 0.15 + 0.09 * b).premultiply(this.box.matrix)); this.cone.instanceMatrix.needsUpdate = true;
    const n = this.n, z = k * (n ? 1.3 + 0.4 * pop + (n === 4 ? 0.35 : 0.08 * n) : 0.82), y = k * (n ? 0.42 : 0.96); this.uv.w = 1 - (n + 1) / WORDS.length; hold(this, this.sign, y, z, n ? (n % 2 ? 0.07 : -0.07) : 0, n ? 0.62 * k : 0);
    this.notes.forEach((f, i) => { const o = f.t > 1.1 ? 0 : Math.min(1, f.t * 14) * clamp((1.1 - f.t) / 0.35, 0, 1) * (f.s || 1); this.note.setMatrixAt(i, o ? _m.compose(_v.copy(f.p), _q.setFromAxisAngle(UP, yaw).multiply(_q3.setFromAxisAngle(_x.set(0, 0, 1), 0.35 * Math.sin(f.t * 9 + i))), _s.set(o, o, o)) : _m.makeScale(0, 0, 0)); }); this.note.instanceMatrix.needsUpdate = true;
  }
  loose() { return [...super.loose(), { m: [this.box], mid: 0.3, rest: 0.14, lay: V(0, 0, 1) }]; }
}

// ── 용감하게: 기사 투구와 창 ──────────
const SAY = [['덤벼라!', '#ffc928', '#2a1712'], ['돌격!', '#f0561a', '#ffffff'], ['에이…', '#8fa3bf', '#ffffff']];
export class Knight extends Post {
  constructor(...a) {
    super(...a); const g = new Geo(), h = this.at.h; g.cyl(0, -0.25, 0, 0.042, h + 0.25, '#8a5a2b', 0.55, 14); g.cyl(0, -0.02, 0, 0.09, 0.07, '#e7b93a', 0.25, 16); this.post(g, 1.0);
    const H = new Geo(), st = '#a6b1c4', gold = '#e7b93a', dark = '#1c1a26', R = 0.36; // 투구: 앞(+z)이 트여 있고 그 안에 눈 두 개
    H.lathe(0, 0.3, 0, [[0.30, -0.36], [0.33, -0.33], [0.35, -0.16], [R, 0.0], [0.345, 0.13], [0.28, 0.26], [0.16, 0.34], [0.001, 0.37]], st, 0.2, 40); H.lathe(0, 0.3, 0, [[0.30, -0.37], [0.4, -0.4], [0.405, -0.36], [0.335, -0.31]], gold, 0.25, 40); H.tube(Array.from({ length: 17 }, (_, i) => { const t = -0.25 + i / 16 * (Math.PI + 0.5); return [0, 0.3 + Math.sin(t) * 0.385, Math.cos(t) * 0.385]; }), 0.026, gold, 0.25, 8);
    H.tf([0, 0.33, 0.13], [Math.PI / 2, 0, 0], () => H.lathe(0, 0, 0, [[0.001, 0.262], [0.2, 0.25], [0.262, 0.2], [0.268, 0.15]], dark, 0.85, 28), [1.02, 1, 0.62]); this.helm = this.put(mesh(H.build(), propMaterial({ double: true })));
    const E = new Geo(); for (const s of [-1, 1]) { E.tf([s * 0.105, 0.33, 0.395], [0, 0, s * 0.32], () => E.box(0, 0, 0, 0.115, 0.075, 0.03, '#fff3c0', 9.9, { r: 0.012 })); } this.eyes = this.put(mesh(E.build(), propMaterial({})), false);
    const Z = new Geo(); // 얼굴 가리개: 눈 틈 하나와 숨구멍. 관자놀이를 축으로 들렸다 내려온다
    const arc = (r, t, y) => [Math.sin(t) * r, y, Math.cos(t) * r * 1.12], M = 18, A = 1.25; for (const [y0, y1, r0, r1] of [[-0.2, -0.02, 0.34, 0.415], [0.05, 0.14, 0.415, 0.375]]) for (let i = 0; i < M; i++) { const t0 = -A + i / M * 2 * A, t1 = t0 + 2 * A / M; Z.quad(arc(r0, t0, y0), arc(r0, t1, y0), arc(r1, t1, y1), arc(r1, t0, y1), st, 0.18); }
    for (const s of [-1, 1]) { Z.quad(arc(0.415, s * A, -0.02), arc(0.415, s * (A - 0.5), -0.02), arc(0.415, s * (A - 0.5), 0.05), arc(0.415, s * A, 0.05), st, 0.18); Z.tf([s * 0.37, 0.0, 0.05], [0, 0, Math.PI / 2], () => Z.lathe(0, 0, 0, [[0.001, -0.03], [0.055, -0.025], [0.055, 0.025], [0.001, 0.03]], gold, 0.25, 14)); for (let k = 0; k < 3; k++) { const c = arc(0.392, s * (0.16 + k * 0.17), -0.1); Z.tf(c, [0, s * (0.16 + k * 0.17), 0], () => Z.box(0, 0, 0, 0.035, 0.085, 0.012, dark, 0.8)); } } this.visor = this.put(mesh(Z.build(), propMaterial({ double: true })));
    const F = new Geo(); // 깃털 장식: 정수리에서 뒤로 넘어가는 세 가닥
    for (const s of [-1, 0, 1]) for (let i = 0; i < 9; i++) { const t = i / 8, r = 0.125 * Math.sin(Math.PI * (0.16 + 0.8 * t)) ** 0.8 * (s ? 0.85 : 1); F.lathe(s * (0.03 + 0.11 * t), 0.1 + 0.36 * Math.sin(t * 2.2) - 0.05 * Math.abs(s), -0.62 * t ** 1.3, ball(r, 8, 0.85), t > 0.72 ? '#ffd23c' : s ? '#ff9a1f' : '#ffb52e', 0.75, 12); } this.plume = this.put(mesh(F.build(), propMaterial({})));
    const L = new Geo(), n = 9; // 창: 줄무늬 사탕 막대처럼. 원점이 손잡이이고 위(+y)로 뻗는다
    for (let i = 0; i < n; i++) { const r = (t) => 0.085 * (1 - t) + 0.022; L.lathe(0, i / n * 1.75, 0, [[r(i / n), 0], [r((i + 1) / n), 1.75 / n]], i % 2 ? '#fff7e6' : '#f07a1a', 0.35, 18); } L.lathe(0, 1.75, 0, [[0.045, 0], [0.05, 0.02], [0.001, 0.2]], gold, 0.2, 16); L.lathe(0, 0, 0, [[0.05, -0.34], [0.055, -0.3], [0.05, -0.06], [0.2, -0.05], [0.21, -0.02], [0.09, 0.09]], gold, 0.25, 26); this.lance = this.put(mesh(L.build(), propMaterial({})));
    // 과녁: 들이받을 벽에 뜬다
    this.mark = this.put(card(1.7, 1.7, { map: canvasTex(512, 256, (c, w, h) => { c.clearRect(0, 0, w, h); const o = h / 2, dot = (x, k, r) => { c.fillStyle = k; c.beginPath(); c.arc(x, o, r, 0, 7); c.fill(); }; [['#fffaf0', 126], ['#f0561a', 112], ['#fffaf0', 82], ['#f0561a', 54], ['#fffaf0', 26]].forEach(([k, r]) => dot(o, k, r));
      for (const [k, d, r] of [['#fffaf0', 36, 100], ['#f0561a', 18, 100]]) { c.strokeStyle = k; c.lineWidth = d; c.beginPath(); c.arc(h + o, o, r, 0, 7); c.stroke(); for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, x = Math.cos(a), y = Math.sin(a); c.beginPath(); c.moveTo(h + o + x * 108, o + y * 108); c.lineTo(h + o + x * 52, o + y * 52); c.stroke(); } } }), transparent: true, lit: 0.35, decal: true, double: true }), false); // 왼쪽은 벽에 붙는 과녁, 오른쪽은 움직이는 것을 쫓는 속 빈 조준선
    this.mark.renderOrder = 28; this.mark.visible = false;
    const S = new Geo(), P = (i, r) => [Math.sin(i * Math.PI / 5) * r, Math.cos(i * Math.PI / 5) * r, 0]; for (let i = 0; i < 10; i += 2) S.quad([0, 0, 0.03], P(i - 1, 0.052), P(i, 0.125), P(i + 1, 0.052), '#ffffff', 0.4); this.star = this.put(many(S.build(), 5, Array.from({ length: 5 }, (_, i) => rgb(i % 2 ? '#fff3c0' : '#ffd23c')), { double: true, lit: 0.6 }), false);
    this.say = this.put(words(SAY), false); this.st = 9; this.sn = 0; this.sd = 1; this.say.visible = false;
    this.mode = 0; this.o = this.po = 0; this.ov = 0; this.to = V(0, 0, -1); this.yaw = this.py = null; this.mt = 9; this.dz = 0; this.mp = V(); this.mq = new T.Quaternion(); this.puff = 0;
  }
  event(e) {
    if (e.dir) this.to.set(e.dir.x, 0, e.dir.z);
    if (e.t === 'dare') { this.mode = 1; this.ov = 7; this.mt = 0; const w = e.wall; this.foe = w.it || null; this.fup = w.up; this.mark.material.uniforms.uUV.value.set(0.5, 1, w.it ? 0.5 : 0, 0); if (w.nx !== undefined) { this.mp.set(w.x + w.nx * 0.05, w.y + 0.75, w.z + w.nz * 0.05); this.mq.setFromUnitVectors(_v.set(0, 0, 1), _w.set(w.nx, 0, w.nz).normalize()); } }
    if (e.t === 'dare' || e.t === 'charge') this.sd = !this.foe && _v.copy(this.mp).sub(this.tip).dot(this.right) > 0 ? -1 : 1; // 말풍선은 과녁을 안 가리는 쪽에
    if (e.t === 'dare' || e.t === 'charge' || (e.t === 'calmed' && e.told)) { this.sn = { dare: 0, charge: 1, calmed: 2 }[e.t]; this.st = 0; this.sl = { dare: 0.75, charge: 0.9, calmed: 0.8 }[e.t]; }
    if (e.t === 'charge') this.mode = 2; if (e.t === 'crash') { this.mode = 0; this.st = 9; this.dz = 1.9; this.mt = Math.max(this.mt, 8.7); } if (e.t === 'chargeOff' || e.t === 'calmed') { this.mode = 0; this.mt = Math.max(this.mt, 8.7); }
  }
  tick(dt, world) {
    this.watch(dt, world); this.lens = world.stage.cam; this.st += dt; this.po = this.o; this.ov += (((this.mode ? 1 : 0) - this.o) * 260 - 17 * this.ov) * dt; this.o = clamp(this.o + this.ov * dt, -0.1, 1.2); this.dz = Math.max(0, this.dz - dt); this.mt += dt;
    // 평소에는 카메라 쪽을 비스듬히 보고, 노릴 때는 벽 쪽으로 홱 돌아선다
    const want = this.mode ? Math.atan2(this.to.x, this.to.z) : Math.atan2(this.cam.x - this.root.x, this.cam.z - this.root.z) + 0.45 + 0.12 * Math.sin(this.time * 0.8); if (this.yaw === null) this.yaw = want; this.py = this.yaw; const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * (1 - Math.exp(-dt * (this.mode ? 15 : 6)));
    if (!this.mode || (this.puff += dt) < (this.mode === 2 ? 0.03 : 0.11)) return; this.puff = 0; const c = this.view.cur[0].p, y = world.castDown(c.x, c.y + 0.3, c.z, 4) ?? c.y - 0.8, s = Math.random() - 0.5; // 발 구르는 흙먼지
    world.fx.add({ p: V(c.x - this.to.x * 0.8 - this.to.z * s * 1.4, y + 0.1, c.z - this.to.z * 0.8 + this.to.x * s * 1.4), v: V(-this.to.x * 1.6 + s, 0.8 + Math.random() * 0.8, -this.to.z * 1.6 + s), drag: 2.4, life: 0.5 + Math.random() * 0.3, s0: 0.12, s1: 0.62, c: [0.95, 0.9, 0.82], a: 0.7 });
  }
  render(al) {
    const o = this.po + (this.o - this.po) * al, dz = this.dz > 0 ? Math.min(1, this.dz) : 0, k = this.top(al, 0.42 * Math.max(0, o), this.to, 0.16 * dz * Math.sin(this.time * 11)) * 1.2, d = Math.atan2(Math.sin(this.yaw - this.py), Math.cos(this.yaw - this.py)), yaw = this.py + d * al, jit = this.mode === 1 ? 0.03 * Math.sin(this.time * 70) : 0;
    _w.copy(this.tip); _q2.setFromAxisAngle(UP, yaw).multiply(_q.setFromAxisAngle(_x.set(1, 0, 0), 0.22 * Math.max(0, o) + jit + 0.1 * dz * Math.sin(this.time * 9))); this.helm.matrix.compose(_w, _q2, _s.set(k, k, k)); show(this.helm); this.eyes.matrix.copy(this.helm.matrix); show(this.eyes);
    const up = dz > 0 ? 0.5 + 0.35 * Math.sin(this.time * 13) : 0.92 * (1 - clamp(o, 0, 1)); this.visor.matrix.copy(this.helm.matrix).multiply(_m.makeTranslation(0, 0.31, 0)).multiply(_m.makeRotationX(-up)); show(this.visor); // 가리개가 철컥 내려온다
    const wind = this.mode === 2 ? 1 : 0; this.plume.matrix.copy(this.helm.matrix).multiply(_m.makeTranslation(0, 0.62, -0.06)).multiply(_m.makeRotationX(-0.25 * wind + 0.06 * Math.sin(this.time * (3 + 16 * wind)))).scale(_s.set(1, 1 - 0.3 * wind, 1 + 0.45 * wind)); show(this.plume);
    // 창: 세워 들고 있다가 벽을 겨눈다. 뒤에서도 보이게 투구 오른쪽 바깥에 둔다
    const t = 1.12 * clamp(o, -0.05, 1.12); /* 다 눕히면 뒤에서 볼 때 손잡이만 보인다 */ this.lance.matrix.copy(this.helm.matrix).multiply(_m.makeTranslation(-0.6, 0.12 - 0.05 * o, -0.1 + 0.25 * wind)).multiply(_m.makeRotationX(t + 0.12 * dz * Math.sin(this.time * 12))).multiply(_m.makeRotationZ(0.16 * (1 - clamp(o, 0, 1)))); show(this.lance);
    const q = this.st, on = q < (this.sl || 0); this.say.visible = on; if (on) { this.say.material.uniforms.uUV.value.w = (2 - this.sn) / 3; const pop = Math.max(0, 1 - q / 0.16), z = k * (this.sn === 2 ? 0.95 : 1.3 + 0.12 * this.sn + 0.5 * pop + (this.sn === 1 ? 0.05 * Math.sin(q * 60) : 0)) * Math.min(1, (this.sl - q) / 0.1); hold(this, this.say, k * 1.3, z, this.sn === 1 ? 0.08 : -0.05, 0.5 * k * this.sd); }
    const mt = this.mt, live = mt < 9 ? 1 : 0, sc = live * (mt < 0.25 ? 1.9 - 0.9 * Math.min(1, mt / 0.16) : mt > 8.7 ? Math.max(0, (9 - mt) / 0.3) : 1 + 0.07 * Math.sin(this.time * 22)); const F = this.foe; this.mark.visible = sc > 0.01 && !(F && F.y < -30); if (this.mark.visible) { this.mark.material.depthTest = !F; if (F) { this.mp.set(F.x, F.y + this.fup, F.z); this.mq.setFromAxisAngle(UP, Math.atan2(this.cam.x - F.x, this.cam.z - F.z)); } /* 움직이는 것을 노릴 때는 과녁이 그것을 따라다닌다. 가려져 있어도 보인다 */  this.mark.matrix.compose(this.mp, this.mq, _s.set(sc, sc, sc)); show(this.mark); }
    for (let i = 0; i < 5; i++) { const a = this.time * 5.5 + i * 1.257, z = dz * k * 1.15; this.star.setMatrixAt(i, z ? _m.compose(_v.copy(_w).addScaledVector(UP, k * (0.92 + 0.06 * Math.sin(a * 2))).add(_x.set(Math.cos(a) * 0.56 * k, 0, Math.sin(a) * 0.56 * k)), _q.setFromAxisAngle(UP, Math.atan2(this.cam.x - _w.x, this.cam.z - _w.z)).multiply(_q3.setFromAxisAngle(_x.set(0, 0, 1), a)), _s.set(z, z, z)) : _m.makeScale(0, 0, 0)); } this.star.instanceMatrix.needsUpdate = true; // 어질어질
  }
  loose() { return [...super.loose(), { m: [this.helm, this.eyes, this.visor, this.plume], mid: 0.3, rest: 0.34, lay: V(1, 0, 0) }, { m: [this.lance], mid: 0.8, rest: 0.08, lay: V(0, 0, 1) }]; }
}
