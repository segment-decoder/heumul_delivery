// 기분에 걸린 버릇 둘. 물건이 먼저 신나고, 먼저 용감해서 탈이 난다.
//   신나게: 박자가 찰 때 / 용감하게: 앞에 벽이나 움직이는 장애물이 보일 때
import { GR } from './groups.js';
import { Manner } from './mannerBase.js';
import { V, clamp } from './mathx.js';

const _c = V(), _at = {};

// 신나게: 여덟 박을 들썩이다가 "하나, 둘, 셋" 세고 넷째 박에 펄쩍 뛴다. 그때 같이 뛰면 다 같이 붕 날고, 가만히 있으면 손이 빠진다
export class Dance extends Manner {
  constructor(g) { super(g); this.t = 0; this.n = 0; this.judge = 0; this.air = 0; this.sore = 0; this.purse = 0; this.good = false; this.hop = new Map(); }
  get how() { return this.air > 0 ? 'dance' : null; }
  get slack() { return this.air > 0 ? 0.7 : 0; }
  get left() { return (DANCE.calm + 4) * DANCE.beat - this.t; } // 뛰기까지 남은 시간 (초)
  get count() { return Math.max(0, this.n - DANCE.calm); }        // 지금 몇까지 셌나 (0이면 아직 들썩이는 중)
  tough(dir) { return this.air > 0 && dir && dir.y > 0.5 && this.good ? 6 : 0; } // 다 같이 뛰었으면 내려앉는 것은 받쳐 준다
  most() { return this.sore > 0 && !this.good ? Math.max(0, this.purse) : 99; } // 박자 한 번 놓쳤다고 박살나지는 않는다. 계단에서 굴러도 마찬가지다
  impact(dv, pos, dir, dmg) { if (this.sore > 0 && !this.good) this.purse -= dmg; }
  jumped(p) { this.hop.set(p.idx, this.g.time); }
  tick(dt) {
    const g = this.g; if (!this.live()) { this.reset(); return; }
    this.air = Math.max(0, this.air - dt); this.sore = Math.max(0, this.sore - dt);
    if (this.judge > 0) { this.judge -= dt; if (this.judge <= 0) this.verdict(); return; }
    if (!g.holders) { this.reset(); return; }
    const H = g.players.filter((p) => p.grips), next = (this.n + 1) * DANCE.beat;
    // 세기 시작하면 멈추지 않는다. 시작하기 전에 발판에 걸렸거나 바람을 맞는 중이면 한 마디 더 들썩인다
    if (this.n === DANCE.calm - 1 && this.t + dt >= next && H.some((p) => p.wedge || p.inHole || p.blown > 0)) { this.n -= 4; this.t -= 4 * DANCE.beat; }
    this.t += dt; if (this.t < (this.n + 1) * DANCE.beat) return;
    this.n++; if (this.n < DANCE.calm + 4) { g.emit({ t: 'beat', n: this.count, k: this.n, pos: this.cg.center(V()) }); return; }
    this.drop(H);
  }
  drop(H) { // 넷째 박: 물건이 먼저 뛴다
    const g = this.g, b = this.cg.root.body, v = b.linvel(), up = DANCE.up; this.t = 0; this.n = 0; this.judge = DANCE.late; this.air = 0.8; this.good = true; this.sore = 1.8; this.purse = DANCE.miss;
    this.off = new Set(H.filter((p) => !p.grounded).map((p) => p.idx)); // 이미 떠 있던 사람은 봐준다
    for (const q of this.cg.parts) { const u = q.body.linvel(); q.body.setLinvel({ x: u.x, y: Math.max(u.y, up), z: u.z }, true); } b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    g.emit({ t: 'drop', v, pos: this.cg.center(V()) });
  }
  verdict() {
    const g = this.g, hit = [], miss = []; for (const p of g.players) if (p.grips) (this.off.has(p.idx) || g.time - (this.hop.get(p.idx) ?? -9) < DANCE.early + DANCE.late + 0.02 ? hit : miss).push(p);
    this.good = !miss.length && hit.length > 0; for (const p of miss) g.release(p, 'slip', 'dance');
    g.emit({ t: 'danced', hit: hit.map((p) => p.idx), miss: miss.map((p) => p.idx), pos: this.cg.center(V()) });
  }
  reset() { if (this.n || this.judge > 0) this.g.emit({ t: 'beatOff' }); this.t = 0; this.n = 0; this.judge = 0; }
}
// calm: 들썩이는 박 수, beat: 한 박(초, 120BPM), early·late: 이만큼 이르거나 늦어도 맞은 것으로 친다, up: 뛰는 빠르기, miss: 한 번 못 맞췄을 때 깎이는 체력은 많아야 이만큼
export const DANCE = { calm: 8, beat: 0.5, early: 0.34, late: 0.3, up: 4.4, miss: 26 };

// 용감하게: 가는 쪽 앞에 벽이나 장애물이 보이면 투구를 내리고 들이받는다. 예고 때 멈추거나 옆으로 틀면 참는다. 앞에서 끌던 사람은 벽 사이에 낀다
export class Charge extends Manner {
  constructor(g) { super(g); this.st = 0; this.t = 0; this.cd = 0.6; this.see = 0; this.no = 0; this.dir = { x: 0, z: 1 }; const b = this.cg.def.root.box; this.half = Math.max(b[0], b[2]) / 2; this.foes = g.hazards.filter((h) => h.foe).flatMap((h) => h.gates().map((w) => ({ h, w }))); }
  get how() { return this.st === 2 ? 'charge' : null; }
  get slack() { return this.st === 2 ? 0.7 : 0; }
  walk() { return this.st === 1 ? CHARGE.dig : 1; } // 예고 동안에는 발을 구르며 버틴다 (달려들 거리를 남긴다)
  // 앞에 선 벽. 비탈이나 계단은 아래위 두 줄의 거리가 달라서 벽으로 안 친다
  wall(x, z) {
    const g = this.g, c = this.cg.center(_c), foot = Math.min(...g.players.filter((p) => p.grips).map((p) => p.pos.y)) - 0.9, D = [];
    for (const h of [0.8, 1.6]) { const r = g.world.castRayAndGetNormal(new g.R.Ray({ x: c.x, y: foot + h, z: c.z }, { x, y: 0, z }), CHARGE.far + this.half, true, undefined, GR.solidRay); if (!r || Math.abs(r.normal.y) > 0.4) return null; D.push({ d: r.timeOfImpact, n: r.normal, y: foot + h }); }
    if (Math.abs(D[0].d - D[1].d) > 0.45 || -(D[0].n.x * x + D[0].n.z * z) < CHARGE.face) return null; const d = D[0].d; return { gap: d - this.half, x: c.x + x * d, y: foot + 1.2, z: c.z + z * d, nx: D[0].n.x, nz: D[0].n.z };
  }
  // 앞에서 굴러오고 흔들리는 것. 지금 위험할 때만 덤빈다. 비켜 갈 틈이 났으면 얌전히 지나간다
  foe(x, z) {
    const g = this.g, L = g.lv, c = this.cg.center(_c), s = L.project(c.x, c.z).s, a = L.at(s, _at); if (a.tx * x + a.tz * z < CHARGE.face) return null;
    for (const { h, w } of this.foes) { const gap = w.s0 - s - this.half; if (gap < 0.2 || gap > CHARGE.far || w.ok(0, 0.9)) continue; const q = L.at((w.s0 + w.s1) / 2, {}), far = (i) => Math.hypot(i.x - q.x, i.z - q.z) + (i.y < -30 ? 99 : 0); return { gap, x: q.x, y: q.y, z: q.z, it: h.items.filter((i) => { const u = h.sOf(i.l.u); return u >= w.s0 && u <= w.s1; }).sort((i, j) => far(i) - far(j))[0], up: { swing: 0, stomp: 1.4, twister: 1.4 }[h.id] ?? h.c.r }; } return null; // it: 노려보는 바로 그것
  }
  tick(dt) {
    const g = this.g, m = this.moving(), C = CHARGE; this.cd = Math.max(0, this.cd - dt); if (!this.live() || !g.holders) { this.calm(false); return; }
    if (this.st === 0) { // 창고 안에서는 얌전하다
      if (this.cd > 0 || m.w < 0.4 || m.k < 0.3 || !m.ground || m.blown || !g.stat.section) { this.see = 0; return; }
      const v = this.wall(m.wx, m.wz), w = v && v.gap > C.near && v.gap < C.far ? v : this.foe(m.wx, m.wz); if (!w) { this.see = 0; return; } if ((this.see += dt) < 0.1) return;
      this.st = 1; this.t = this.no = this.see = 0; this.vs = !!w.it; this.dir.x = m.wx; this.dir.z = m.wz; g.emit({ t: 'dare', dir: { ...this.dir }, wall: w, pos: this.cg.center(V()) }); return;
    }
    this.t += dt;
    if (this.st === 1) {
      this.no = m.w < 0.2 || m.wx * this.dir.x + m.wz * this.dir.z < C.turn ? this.no + dt : 0; if (this.no > C.catch) return this.calm(true);
      if (this.t > C.warn) { this.st = 2; this.t = 0; this.jam = new Map(); for (const p of g.players) p.lastKnock = g.time; /* 앞에 선 사람은 튕겨 나가지 않고 벽까지 밀려간다 */ g.emit({ t: 'charge', dir: { ...this.dir }, pos: this.cg.center(V()) }); } return;
    }
    // 벽과 물건 사이에 낀 사람: 등이 벽에 닿아 더 못 가면 납작해진다
    const c = this.cg.center(_c); for (const p of g.players) { if (p.state !== 'walk') continue; const x = p.pos.x - c.x, z = p.pos.z - c.z, a = x * this.dir.x + z * this.dir.z, l = Math.abs(x * this.dir.z - z * this.dir.x), v = p.vel.x * this.dir.x + p.vel.z * this.dir.z; if (a < 0.3 || a > this.half + 1 || l > 0.9 || this.t < 0.12 || v > C.v * 0.35) { this.jam.delete(p.idx); continue; } const k = (this.jam.get(p.idx) || 0) + dt; this.jam.set(p.idx, k); if (k > 0.05) { g.flatten(p, 1.1, 'pinch'); } }
    if (this.t > C.run) this.finish(false);
  }
  into(dir, dv) { return this.st === 2 && this.t > 0.05 && dv > 1.2 && !!dir && (this.vs ? Math.abs(dir.y) < 0.7 : dir.x * this.dir.x + dir.z * this.dir.z < -0.3); } // 달려가던 쪽에서 되받았다 (바닥 턱은 아니다). 움직이는 것과는 옆으로 받혀도 부딪힌 것이다
  least(dir, dv) { return this.into(dir, dv) ? CHARGE.least : 0; } // 비스듬히 스쳐도 들이받았으면 늘 금이 간다
  impact(dv, pos, dir) { if (this.into(dir, dv)) this.finish(true, dv); }
  finish(crash, dv = 0) {
    const g = this.g; this.mark(); this.st = 0; this.cd = crash ? C2.dizzy : C2.cd; this.see = 0; if (crash) for (const p of g.players) if (p.grips) { p.loose += 0.55; p.looseBy = 'charge'; }
    g.emit({ t: crash ? 'crash' : 'chargeOff', v: dv, dir: { ...this.dir }, pos: this.cg.center(V()) });
  }
  calm(told) { if (this.st) { this.st = 0; this.cd = CHARGE.cd; this.g.emit({ t: 'calmed', told, pos: this.cg.center(V()) }); } this.see = this.no = 0; }
  sub() { // 돌격하는 동안에는 물건이 사람을 끌고 간다
    if (this.st !== 2 || !this.g.holders) return; const g = this.g, k = CHARGE.v * Math.min(1, 0.35 + this.t / 0.18), d = this.dir; let gx = 0, gz = 0; for (const p of g.players) if (p.grips) { gx += p.groundVel.x / g.holders; gz += p.groundVel.z / g.holders; }
    for (const q of this.cg.parts) { const v = q.body.linvel(), a = v.x * d.x + v.z * d.z - gx * d.x - gz * d.z, u = clamp(k - a, 0, 1.2); q.body.setLinvel({ x: v.x + d.x * u, y: Math.min(v.y, 1), z: v.z + d.z * u }, true); }
    for (const p of g.players) { if (!p.grips) continue; const v = p.body.linvel(), a = v.x * d.x + v.z * d.z - gx * d.x - gz * d.z, u = clamp(k - a, 0, 1.2); p.body.setLinvel({ x: v.x + d.x * u, y: v.y, z: v.z + d.z * u }, true); }
  }
}
// near·far: 물건 앞과 벽 사이가 이만큼일 때 알아본다(m), face: 벽을 얼마나 똑바로 봐야 하나, turn: 예고 때 이보다 더 틀면 참는다, dig: 예고 동안의 걸음, v: 돌격 빠르기, least: 들이받으면 적어도 이만큼은 다친다
export const CHARGE = { near: 0.7, far: 2.7, face: 0.75, turn: 0.72, warn: 0.7, dig: 0.3, catch: 0.12, run: 1.0, v: 4.8, least: 0.9, cd: 1.3 };
const C2 = { dizzy: 2.2, cd: CHARGE.cd };
