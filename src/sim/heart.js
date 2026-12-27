// 마음에 걸린 버릇 둘. 하나는 혼자 있는 걸 못 견디고, 하나는 늘 한 박자 늦게 알아챈다.
//   서럽게: 아무도 안 잡고 있을 때 / 뒤늦게: 든 사람이 뛰었을 때
import { GR } from './groups.js';
import { Manner } from './mannerBase.js';
import { V } from './mathx.js';
import { GRAV } from './cargoBody.js';

const _c = V(), DOWN = { x: 0, y: -1, z: 0 };

// 서럽게: 놓아두면 훌쩍이다가 엉엉 운다. 눈물 웅덩이가 점점 커지고, 밟으면 미끄러진다. 다시 잡아 주면 그치고 웅덩이도 마른다
export class Weep extends Manner {
  constructor(g) { super(g); this.st = CALM; this.t = 0; this.r = 0; this.hug = 0; this.at = V(); this.wet = new Map(); }
  tick(dt) {
    const g = this.g; if (!this.live()) { this.hush(); this.dry(dt); return; }
    if (g.holders) this.comfort(dt); else if (!(g.padT > 0)) this.leave(dt); // 도착 발판 위에서는 손님이 보고 있어서 참는다
    if (this.st === WAIL) this.r = Math.min(WEEP.r1, Math.max(WEEP.r0, this.r) + (WEEP.r1 - WEEP.r0) / WEEP.grow * dt); else this.dry(dt);
    for (const p of g.players) this.tread(p);
  }
  leave(dt) { // 혼자 남았다
    this.hug = 0; this.t += dt;
    if (this.st === CALM && this.t > WEEP.pout) this.turn(POUT, 'sniff');
    if (this.st === POUT && this.t > WEEP.wail) { this.turn(WAIL, 'wail'); this.sob = WEEP.sob; }
    if (this.st === WAIL || !this.r) this.follow(dt);
    if (this.st === WAIL && (this.sob -= dt) <= 0) { this.sob = WEEP.sob; this.g.emit({ t: 'sob', pos: this.cg.center(V()) }); }
  }
  comfort(dt) { this.t = 0; if (!this.st) return; this.hug += dt; if (this.st === POUT || this.hug > WEEP.hush) this.hush(); }
  hush() { const told = this.st === WAIL; if (this.st) this.turn(CALM, 'hushed', { told }); this.t = this.hug = 0; }
  turn(st, t, more) { this.st = st; if (this.cg) this.g.emit({ t, pos: this.cg.center(V()), ...more }); }
  dry(dt) { this.r = Math.max(0, this.r - WEEP.r1 / WEEP.dry * dt); }
  // 웅덩이는 우는 물건 바로 밑에 있다. 물건이 실려 가면 같이 간다
  follow(dt) {
    const c = this.cg.center(_c), h = this.g.world.castRay(new this.g.R.Ray({ x: c.x, y: c.y + 0.3, z: c.z }, DOWN), 4, true, undefined, GR.worldRay); if (!h) return;
    const k = this.r ? 1 - Math.exp(-dt * 5) : 1, y = c.y + 0.3 - h.timeOfImpact; this.at.set(this.at.x + (c.x - this.at.x) * k, y, this.at.z + (c.z - this.at.z) * k);
  }
  slick(p) { return this.r > 0.2 && Math.hypot(p.pos.x - this.at.x, p.pos.z - this.at.z) < this.r && Math.abs(p.pos.y - 0.9 - this.at.y) < WEEP.tall ? WEEP.acc : 0; }
  // 눈물을 밟고 주르륵 밀리는 순간
  tread(p) {
    const x = p.vel.x - p.groundVel.x, z = p.vel.z - p.groundVel.z, v = Math.hypot(x, z); if (!p.tears || v < 1.5) return;
    const will = ((p.wishX || 0) * x + (p.wishZ || 0) * z) / v; // 가려던 쪽으로 가고 있으면 1, 뜻과 다르게 밀리면 0 아래
    if (will < 0.5 && !(this.wet.get(p.idx) > this.g.time)) { this.wet.set(p.idx, this.g.time + 1.2); this.g.emit({ t: 'tearSlip', p: p.idx, v, pos: p.pos.clone() }); }
  }
}
const CALM = 0, POUT = 1, WAIL = 2;
// pout·wail: 혼자 둔 지 몇 초 만에 훌쩍이고 엉엉 우나, hush: 몇 초 안아 줘야 그치나, r0·r1: 웅덩이 반지름, grow·dry: 다 커지고 다 마르는 데 걸리는 시간, acc: 눈물 위에서 발이 버티는 힘, sob: 목 놓아 우는 간격
export const WEEP = { pout: 0.8, wail: 1.9, hush: 0.9, r0: 0.7, r1: 2.6, grow: 3, dry: 2.4, acc: 5, tall: 0.8, sob: 1.9 };

// 뒤늦게: 든 사람이 뛰면 한 박자 뒤에 물건이 똑같이 따라 뛴다. 그때 멈춰 서 있으면 제자리에서 폴짝, 걷고 있으면 사람까지 휙 끌고 간다
export class Echo extends Manner {
  constructor(g) { super(g); this.q = []; this.air = 0; this.sore = 0; this.purse = 0; this.good = false; this.tow = null; }
  get how() { return this.air > 0 && !this.good ? 'echo' : null; }
  get slack() { return this.air > 0 ? 0.7 : 0; }
  get left() { return this.q.length ? this.q[0].t : null; } // 따라 뛰기까지 남은 시간 (초)
  tough(dir) { return this.air > 0 && dir && dir.y > 0.5 && this.good ? 6 : 0; } // 멈춰 기다렸으면 내려앉는 것은 받쳐 준다
  most() { return this.sore > 0 && !this.good ? Math.max(0, this.purse) : 99; }
  impact(dv, pos, dir, dmg) { if (this.sore > 0 && !this.good) this.purse -= dmg; }
  jumped(p) {
    if (!this.live() || this.q.at(-1)?.t > ECHO.wait - ECHO.same) return; // 둘이 같이 뛰었으면 한 번만 따라 뛴다
    const v = p.body.linvel(), x = v.x - p.groundVel.x, z = v.z - p.groundVel.z, l = Math.hypot(x, z), k = l > 0.6 ? ECHO.go / l : 0;
    this.q.push({ t: ECHO.wait, x: x * k, z: z * k, p: p.idx }); this.g.emit({ t: 'echoSet', p: p.idx, pos: this.cg.center(V()) });
  }
  tick(dt) {
    if (!this.live()) { this.q.length = 0; this.air = 0; this.drag(); return; }
    this.air = Math.max(0, this.air - dt); this.sore = Math.max(0, this.sore - dt); for (const e of this.q) e.t -= dt; this.drag();
    if (this.q[0]?.t <= 0) this.leap(this.q.shift());
  }
  // 끌려가는 사람은 발이 땅에 닿을 때까지 걷는 키가 안 듣는다
  drag() {
    if (!this.tow) return; const { x, z, who } = this.tow, t = ECHO.air - this.air;
    for (const p of [...who]) {
      if (t < 0.6 && p.grips && (!p.grounded || t < 0.1)) p.nudge = { x: x - p.wishX * 2.75, z: z - p.wishZ * 2.75 };
      else { p.nudge = null; who.delete(p); }
    }
    if (!who.size) this.tow = null;
  }
  // 손이 붙들고 있어도 처음 솟구치는 만큼은 제 힘으로 뛴다
  sub() {
    const t = ECHO.air - this.air; if (!(this.air > 0) || t > ECHO.up / GRAV) return;
    const b = this.cg.root.body, v = b.linvel(), y = ECHO.up - GRAV * t; if (v.y < y) b.setLinvel({ x: v.x, y, z: v.z }, true);
  }
  leap(e) {
    const g = this.g, H = g.players.filter((p) => p.grips), go = H.filter((p) => !(p.grounded && p.wish < ECHO.still)), k = H.length ? go.length / H.length : 1; // go: 안 기다리고 걷던 사람
    this.good = H.length > 0 && !go.length; this.air = ECHO.air; this.sore = 1.4; this.purse = ECHO.hurt;
    for (const q of this.cg.parts) { const u = q.body.linvel(); q.body.setLinvel({ x: u.x * 0.3 + e.x * k, y: Math.max(u.y, ECHO.up), z: u.z * 0.3 + e.z * k }, true); }
    this.cg.root.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.tow = go.length ? { x: e.x, z: e.z, who: new Set(go) } : null;
    for (const p of go) { // 팔이 먼저 쭉 늘어나고, 발이 붕 떠서 끌려간다
      p.grounded = false; p.jumpCd = 0.18; p.air = 0.2; p.body.setLinvel({ x: p.groundVel.x + e.x * 0.4, y: Math.max(p.vel.y, 0) * 0.3 + ECHO.pull, z: p.groundVel.z + e.z * 0.4 }, true);
    }
    g.emit({ t: 'echo', by: e.p, go: go.map((p) => p.idx), pos: this.cg.center(V()), dir: { x: e.x, z: e.z } });
  }
}
// wait: 몇 초 늦나, same: 이 안에 잇달아 뛴 것은 한 번으로 친다, still: 이보다 덜 걷고 있으면 기다린 것으로 친다, air: 뛰고 나서 버릇 탓으로 치는 동안, up: 뛰는 빠르기, go·pull: 끌고 가는 빠르기(앞·위), hurt: 한 번에 다치는 만큼
export const ECHO = { wait: 0.7, same: 0.25, still: 0.2, air: 0.8, up: 4.8, go: 4.4, pull: 3.2, hurt: 16 };
