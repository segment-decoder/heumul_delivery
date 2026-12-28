// 골목 대문: 박자 맞춰 열렸다 닫히는 두 짝 미닫이 철문. 끼면 "쿵" 하고 다시 열린다.
import { GR } from './groups.js';

export class Gate {
  constructor(game, c) {
    const R = game.R, world = game.world; this.c = c; this.id = 'gate'; this.w = (c.z1 - c.z0) / 2; this.mid = (c.z0 + c.z1) / 2; this.s = game.lv.project(c.x, this.mid).s;
    this.leaves = [-1, 1].map((side) => {
      const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(c.x, c.y + c.h / 2 + 0.03, this.mid + side * this.w * 1.5));
      const col = world.createCollider(R.ColliderDesc.roundCuboid(0.05, c.h / 2 - 0.05, this.w / 2 - 0.05, 0.05).setFriction(0.2).setCollisionGroups(GR.gate).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(5), body); game.own(col, this);
      return { side, body, col };
    });
    world.createCollider(R.ColliderDesc.cuboid(0.3, 0.3, this.w + 0.3).setTranslation(c.x, c.y + c.h + 1.0, this.mid).setCollisionGroups(GR.static));
    this.reset();
  }
  reset() { this.open = 1; this.phase = 'open'; this.t = 0; this.vel = 0; this.warn = false; }
  bump(game) { // 뭔가 끼었다
    if (this.phase === 'closing' && this.open > 0.06 && this.open < 0.9) { this.phase = 'reopen'; this.t = 0; game.emit({ t: 'gateHit' }); return true; }
    return false;
  }
  hitPlayer(game, p) { if (this.vel < -0.5 && this.bump(game)) game.cause.hit(p.idx, 'gate'), p.knock(-1.6, 2.2, 0, game); }
  hitCargo(game) { if (!(this.vel < -0.5 && this.bump(game))) return 0; game.cause.hit('cargo', 'gate'); return this.c.hit ?? 4.2; }
  step(dt, game) {
    const g = this.c, was = this.open; this.t += dt;
    if (this.phase === 'open') {
      this.open = 1;
      const w0 = g.open - g.warn; if (this.t >= w0 && this.t - dt < w0) game.emit({ t: 'gateWarn' });
      this.warn = this.t >= w0; if (this.t > g.open) { this.phase = 'closing'; this.t = 0; }
    } else if (this.phase === 'closing') {
      this.open = Math.max(0, this.open - dt / g.close);
      if (this.open <= 0) { this.phase = 'shut'; this.t = 0; this.warn = false; game.emit({ t: 'gateShut' }); }
    } else if (this.phase === 'shut') { if (this.t > g.shut) { this.phase = 'reopen'; this.t = 0; game.emit({ t: 'gateOpen' }); } }
    else { this.open = Math.min(1, this.open + dt / g.reopen); if (this.open >= 1) { this.phase = 'open'; this.t = 0; this.warn = false; } }
    this.vel = (this.open - was) / dt;
    for (const l of this.leaves) l.body.setNextKinematicTranslation({ x: g.x, y: g.y + g.h / 2 + 0.03, z: this.mid + l.side * this.w * (0.5 + this.open * 1.0) });
  }
  // 봇: 막 열렸을 때만 지나간다
  gates() { return [{ s: this.s, near: 0.35, ahead: 1.6, aheadCarry: 3.4, ok: (need = 2.3) => this.phase === 'open' && this.t + need < this.c.open + 0.12 }]; }
}
