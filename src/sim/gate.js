// 골목 대문: 박자 맞춰 열렸다 닫히는 두 짝 미닫이 철문. 끼면 "쿵" 하고 다시 열린다.
import { L } from './level.js';
import { GR } from './groups.js';

export class Gate {
  constructor(R, world) {
    const g = L.gate, a = L.alley2; this.w = (a.z1 - a.z0) / 2; this.mid = (a.z0 + a.z1) / 2;
    this.open = 1; this.phase = 'open'; this.t = 0; this.hit = 0;
    this.leaves = [-1, 1].map((side) => {
      const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(g.x, a.y + g.h / 2 + 0.03, this.mid + side * this.w * 1.5));
      const col = world.createCollider(R.ColliderDesc.roundCuboid(0.05, g.h / 2 - 0.05, this.w / 2 - 0.05, 0.05).setFriction(0.2).setCollisionGroups(GR.gate).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(5), body);
      return { side, body, col };
    });
    world.createCollider(R.ColliderDesc.cuboid(0.3, 0.3, this.w + 0.3).setTranslation(g.x, a.y + g.h + 1.0, this.mid).setCollisionGroups(GR.static));
  }
  isLeaf(h) { return this.leaves.some((l) => l.col.handle === h); }
  bump(game) { // 뭔가 끼었다
    if (this.phase === 'closing' && this.open > 0.06 && this.open < 0.9) { this.phase = 'reopen'; this.t = 0; game.emit({ t: 'gateHit' }); return true; }
    return false;
  }
  step(dt, game) {
    const g = L.gate, was = this.open; this.t += dt;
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
    for (const l of this.leaves) l.body.setNextKinematicTranslation({ x: g.x, y: L.alley2.y + g.h / 2 + 0.03, z: this.mid + l.side * this.w * (0.5 + this.open * 1.0) });
  }
}
