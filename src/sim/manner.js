// 부사의 버릇. 살짝·꽤·엄청·미친 듯이는 성질의 세기만 정하고, 나머지 부사는 "언제 날뛰는지"를 하나씩 맡는다.
// 새 부사를 넣을 때는 맡는 순간이 서로 겹치지 않아야 한다.
//   빠르게: 걸을 때 / 힘차게: 놓을 때 / 거세게: 부딪힐 때 / 느긋하게: 오래 들고 있을 때
//   정중하게: 멈출 때 / 우아하게: 확 틀 때 / 은근슬쩍: 똑바로만 갈 때 (poise.js)
//   신나게: 박자가 찰 때 / 용감하게: 앞에 벽이 보일 때 (spirit.js)
//   서럽게: 아무도 안 잡고 있을 때 / 뒤늦게: 든 사람이 뛰었을 때 (heart.js)
import { Echo, Weep } from './heart.js';
import { Manner } from './mannerBase.js';
import { V, clamp } from './mathx.js';
import { Bow, Sneak, Twirl } from './poise.js';
import { Charge, Dance } from './spirit.js';

const _c = V();
// 빠르게: 들면 발이 저절로 빨라지고, 멈추려 해도 주르륵 밀린다
export class Fast extends Manner {
  walk() { return FAST.k; }
  tick() {
    for (const p of this.g.players) {
      p.skid = p.grips ? FAST.brake : 0; const slide = p.grips && p.grounded && p.wish < 0.2 && Math.hypot(p.vel.x - p.groundVel.x, p.vel.z - p.groundVel.z) > 1.8;
      if (slide && !p.sliding && this.g.time - (p.skidAt ?? -9) > 0.7) { p.skidAt = this.g.time; this.g.emit({ t: 'skid', p: p.idx }); } p.sliding = slide;
    }
  }
}
export const FAST = { k: 1.45, brake: 6.5 };

// 힘차게: 마지막 손이 떨어지는 순간 그 사람이 보던 쪽으로 날아간다. 둘이면 한 명은 꼭 잡고 있어야 한다
export class Throw extends Manner {
  tick(dt) { this.on = Math.max(0, this.on - dt); }
  released(p, why) {
    const g = this.g, cg = this.cg; if (!this.live() || g.holders || this.on > 0.4 || why === 'end' || why === 'leave') return;
    const k = why === 'release' ? 1 : 0.7, f = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) }; this.on = 1.1; cg.flyT = 1.6; // 놓친 것은 조금 덜 날아간다
    for (const q of cg.parts) { const v = q.body.linvel(); q.body.setLinvel({ x: v.x * 0.3 + f.x * THROW.v * k, y: Math.max(v.y, 0) * 0.3 + THROW.up * k, z: v.z * 0.3 + f.z * THROW.v * k }, true); }
    cg.root.body.setAngvel({ x: f.z * 1.6 * k, y: 0, z: -f.x * 1.6 * k }, true); g.emit({ t: 'launch', p: p.idx, k, dir: f, pos: cg.center(V()) });
  }
}
export const THROW = { v: 5.4, up: 4.2, soft: 1.9 };

// 거세게: 쿵 할 때마다 (물건이 부딪히거나, 든 채로 뛰었다 내려앉거나, 두 번 팔딱이면) 주먹이 튀어나와 둘레 사람을 친다
export class Punch extends Manner {
  tick(dt) { this.cd = Math.max(0, (this.cd || 0) - dt); this.on = Math.max(0, this.on - dt); }
  impact(dv) { this.burst(dv); }
  flop() { if ((this.n = (this.n || 0) + 1) % 2 === 0) this.burst(2.7, 0.35); } // 스스로 쉬지 않고 쿵쿵대는 물건은 살살 친다
  landed(p, v) { if (v > 2.6) this.burst(2.6); }
  burst(dv, soft = 1) {
    const g = this.g, cg = this.cg; if (!this.live() || dv < PUNCH.min || this.cd > 0) return; this.cd = PUNCH.cd; this.on = 0.5;
    const k = clamp((dv - PUNCH.min) / 3, 0, 1), c = cg.center(_c), hits = [];
    for (const p of g.players) {
      const dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz) || 1; if (p.state !== 'walk' || d > PUNCH.r || Math.abs(p.pos.y - c.y) > 2) continue; hits.push({ p: p.idx, a: Math.atan2(dx, dz) });
      if (p.grips) { p.loose += (0.5 + 0.45 * k) * soft; p.looseBy = 'punch'; const m = 50 * (1.6 + 1.8 * k) * soft; p.body.applyImpulse({ x: dx / d * m, y: 0, z: dz / d * m }, true); } // 들고 있으면 버티지만 손이 헐거워진다. 잇달아 두 번이면 놓친다
      else g.bop(p, dx / d * (3.4 + 1.6 * k), 2.6, dz / d * (3.4 + 1.6 * k));
    }
    g.emit({ t: 'punch', k, hits, pos: c.clone() });
  }
}
export const PUNCH = { min: 1.8, r: 2.7, cd: 0.9 };

// 느긋하게: 한참 들고 있으면 하품을 하고 그 자리에서 쉰다. 그동안 당기면 손이 빠진다. 뛰면 깬다 (하품할 때 뛰면 아예 안 존다)
export class Rest extends Manner {
  get how() { return this.on > 0 ? 'rest' : null; }
  constructor(g) { super(g); this.t = 0; this.next = REST.first; this.warn = 0; }
  tick(dt) {
    const g = this.g, cg = this.cg; if (!cg) return; if (!this.live()) { cg.rest = false; this.on = 0; return; }
    if (this.on > 0) {
      this.on -= dt; for (const p of g.players) if (p.grips && p.wish > 0.35) { p.loose += REST.pull * dt; p.looseBy = 'rest'; }
      if (this.on <= 0) this.end(false); return;
    }
    if (!g.holders) return; const steady = g.players.every((p) => !p.grips || (p.grounded && !p.wedge && !p.inHole));
    this.t += dt; const left = this.next - this.t; if (left > REST.warn) return;
    if (!this.warn) { if (!steady) { this.t = this.next - REST.warn; return; } this.warn = 1; g.emit({ t: 'yawn', pos: cg.center(V()) }); }
    if (left <= 0) { if (!steady) { this.t = this.next; return; } this.on = REST.dur; cg.rest = true; g.emit({ t: 'restOn', pos: cg.center(V()) }); }
  }
  end(woke) { this.on = 0; this.t = 0; this.warn = 0; this.next = woke ? REST.woke : REST.every; if (this.cg) this.cg.rest = false; this.g.emit({ t: 'restOff', woke, pos: this.cg.center(V()) }); }
  get sleepy() { return this.on > 0 ? 1 : clamp(this.t / this.next, 0, 1); } // 졸음이 얼마나 찼는지 (파라솔이 이만큼 벌어진다)
  jumped() { if (this.warn && !(this.on > REST.dur - 0.12)) this.end(true); }
  sub() { // 든 사람이 딛고 선 바닥에 못 박힌다 (곤돌라 위면 곤돌라와 같이 간다)
    const g = this.g, cg = this.cg; if (!(this.on > 0) || !g.holders) return; let x = 0, z = 0; for (const p of g.players) if (p.grips) { x += p.groundVel.x / g.holders; z += p.groundVel.z / g.holders; }
    const b = cg.root.body, v = b.linvel(), w = b.angvel(); b.setLinvel({ x, y: Math.min(v.y, 1), z }, true); b.setAngvel({ x: w.x * 0.9, y: w.y * 0.8, z: w.z * 0.9 }, true);
  }
}
export const REST = { first: 5, every: 7, woke: 4.5, warn: 1.0, dur: 2.4, pull: 1.05 };

const HABIT = { fast: Fast, throw: Throw, punch: Punch, rest: Rest, bow: Bow, twirl: Twirl, sneak: Sneak, dance: Dance, charge: Charge, weep: Weep, echo: Echo };
export const makeManner = (g, combo) => new (HABIT[combo.adv.how] || Manner)(g);
