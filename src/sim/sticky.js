// 끈적이는 물건: 낮게 지나가면 바닥에, 스치면 벽에 들러붙는다. 당기면 엿가락처럼 늘어나며 버티다가 쩍 떨어지고, 그 반동으로 휘청 앞으로 튄다.
//   요령: 떨어지기 직전에 살살 걷거나, 폴짝 뛰어서 뗀다. 낭떠러지 앞에서 세게 당기면 튕겨 나간다
//   손에도 붙는다: 웬만해서는 안 미끄러지지만, 놓고 싶어도 바로 안 떨어진다
import { V, Quaternion } from './mathx.js';
import { GR } from './groups.js';

export const STICKY = {
  low: [0.34, 0.05],    // 물건 바닥이 땅에서 이만큼(m) 안이면 붙는다: 기본, 세기마다 더
  wall: 0.13,           // 벽은 이만큼 가까이 스쳐야 붙는다
  hold: [330, 260],     // 가장 세게 버티는 힘(N): 기본, 세기마다 더. 한 명이 미는 힘(1,500N)보다 늘 약하다
  give: 0.2,            // 이만큼(m) 늘어나면 거의 다 버틴다
  long: [0.5, 0.24],    // 이만큼 늘어나면 쩍 떨어진다
  tire: 0.7,            // 팽팽한 채로 1초가 지날 때마다 이만큼씩 약해진다. 그래서 언젠가는 꼭 떨어진다
  hop: 0.35,            // 든 사람이 뛰는 동안에는 버티는 힘이 이만큼으로 준다
  snap: [0.7, 0.42],    // 떨어질 때 앞으로 튀는 빠르기 (m/s)
  duo: 1.4,             // 둘이 들면 미는 힘도 커서 이만큼 더 버틴다
  gap: [2.0, -0.28], rest: 0.45, // 이만큼 가야 다시 붙고(세기마다 짧아진다), 떨어지고 나서 적어도 이만큼(초)은 안 붙는다
  loose: 0.35,          // 꺼지는 돌이나 흔들리는 발판은 흔들려서 이만큼만 버틴다
  hand: [0.2, 0.2],     // 손을 떼도 이만큼(초) 더 붙어 있다
  arm: 0.18, grip: 1.7,  // 손은 이만큼 더 늘어나고, 이만큼 더 오래 버틴다
};
const _a = V(), _b = V(), _d = V(), _q = new Quaternion(), at = ([a, b], s) => a + b * s;
const O = { x: 0, y: 0, z: 0 }, I = { x: 0, y: 0, z: 0, w: 1 }; // 몸 없이 땅에 박힌 것

export class Sticky {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.glue = null; this.wait = 0; this.last = null; this.turn = 0; for (const p of this.g.players) p.unstick = 0; }
  get on() { return this.g.cargo?.adj === 'sticky'; }

  // 한 틱에 한 번: 붙을 데를 찾는다. 바닥은 늘, 벽은 여섯 방향을 돌아가며 살핀다
  look(dt) {
    const g = this.g, cg = g.cargo; this.wait = Math.max(0, this.wait - dt); if (!this.on || this.glue || this.wait > 0 || !cg.touched || g.phase !== 'carry') return;
    const c = cg.center(_a), a = (this.turn = (this.turn + 1) % 6) * Math.PI / 3;
    this._try({ x: 0, y: -1, z: 0 }, at(STICKY.low, cg.s), c) || this._try({ x: Math.cos(a), y: 0, z: Math.sin(a) }, STICKY.wall, c);
  }
  _try(dir, reach, c) {
    const g = this.g, cg = g.cargo, far = { x: c.x + dir.x * 5, y: c.y + dir.y * 5, z: c.z + dir.z * 5 }; let best = null, bd = 1e9;
    for (const [h, o] of cg.colOwner) { const pr = g.world.getCollider(h)?.projectPoint(far, true); if (!pr) continue; const d = Math.hypot(pr.point.x - far.x, pr.point.y - far.y, pr.point.z - far.z); if (d < bd) { bd = d; best = { o, p: pr.point }; } }
    if (!best) return false; const P = best.p, back = 0.06;
    const hit = g.world.castRay(new g.R.Ray({ x: P.x - dir.x * back, y: P.y - dir.y * back, z: P.z - dir.z * back }, dir), reach + back, true, undefined, GR.worldRay); if (!hit) return false;
    const t = hit.timeOfImpact, E = { x: P.x + dir.x * (t - back), y: P.y + dir.y * (t - back), z: P.z + dir.z * (t - back) };
    if (this.last && Math.hypot(E.x - this.last.x, E.y - this.last.y, E.z - this.last.z) < at(STICKY.gap, cg.s)) return false;
    const body = hit.collider.parent(), bt = body?.translation() || O, br = body?.rotation() || I;
    this.glue = { owner: best.o, local: cg.toLocal(best.o, P, V()), body, col: hit.collider, weak: (body && !body.isFixed()) || (g.crumble && g.hazOf.get(hit.collider.handle) === g.crumble) ? STICKY.loose : g.lv.tacky ?? 1, at: V(E.x - bt.x, E.y - bt.y, E.z - bt.z).applyQuaternion(_q.set(br.x, br.y, br.z, br.w).invert()), rest: Math.max(0.02, t - back), wall: dir.y === 0, t: 0, tired: 0, pull: 0, A: V(P.x, P.y, P.z), B: V(E.x, E.y, E.z) };
    g.emit({ t: 'stick', pos: this.glue.B.clone(), wall: this.glue.wall }); return true;
  }

  // 서브스텝마다: 늘어난 만큼 당긴다
  step(dt) {
    const G = this.glue, g = this.g, cg = g.cargo; if (!G) return; if (!this.on || g.phase !== 'carry') { this.glue = null; return; }
    if (!G.col.isValid()) { this.glue = null; return; } // 붙은 돌이나 발판이 꺼졌다
    const bt = G.body?.translation() || O, br = G.body?.rotation() || I; G.B.copy(G.at).applyQuaternion(_q.set(br.x, br.y, br.z, br.w)).add(bt); cg.toWorld(G.owner, G.local, G.A);
    const d = _d.copy(G.B).sub(G.A), len = d.length(), s = cg.s, over = len - G.rest; G.t += dt; if (over <= 0 || len < 1e-4) { G.pull = 0; return; } d.divideScalar(len);
    const k = 1 - Math.exp(-over / STICKY.give); if (k > 0.5) G.tired += dt; const hop = g.players.some((p) => p.grips && p.leapt && !p.grounded);
    const F = at(STICKY.hold, s) * G.weak * k * Math.max(0.2, 1 - G.tired * STICKY.tire) * (hop ? STICKY.hop : 1) * (g.holders > 1 ? STICKY.duo : 1); G.pull = Math.min(1, over / at(STICKY.long, s));
    G.owner.part.body.applyImpulseAtPoint({ x: d.x * F * dt, y: d.y * F * dt, z: d.z * F * dt }, G.A, true);
    if (over > at(STICKY.long, s) * (hop ? 0.7 : 1)) this.snap(hop);
  }
  snap(hop) {
    const G = this.glue, g = this.g, cg = g.cargo, v = at(STICKY.snap, cg.s) * (hop ? 0.35 : 1) * (g.holders ? 1 : 0.4); _b.copy(G.A).sub(G.B); _b.y = 0; const l = _b.length(); if (l > 0.05) _b.divideScalar(l); else _b.set(0, 0, 0);
    for (const p of cg.parts) p.body.applyImpulse({ x: _b.x * v * p.m, y: 0.25 * v * p.m, z: _b.z * v * p.m }, true);
    for (const p of g.players) if (p.grips) { p.body.applyImpulse({ x: _b.x * v * 50 * 0.8, y: 0, z: _b.z * v * 50 * 0.8 }, true); if (!hop) g.cause.hit(p.idx, 'snap', _b.x, _b.z); } if (!hop) g.cause.hit('cargo', 'snap', _b.x, _b.z);
    this.last = G.B.clone(); this.wait = STICKY.rest; this.glue = null; g.emit({ t: 'unstick', a: G.A.clone(), b: G.B.clone(), v });
  }

  // 놓으려는 손: 조금 더 붙어 있다가 떨어진다. 아직 붙어 있으면 true
  hand(p, dt) { if (!this.on || this.g.phase !== 'carry') return false; p.unstick = (p.unstick || 0) + dt; return p.unstick < at(STICKY.hand, this.g.cargo.s); }
}
