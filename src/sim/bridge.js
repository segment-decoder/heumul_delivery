// 흔들다리: 발판마다 위아래·좌우 스프링을 직접 풀고, 그 결과를 움직이는 바닥으로 물리에 넣는다.
import { GR } from './groups.js';
import { clamp } from './mathx.js';

// 빠진 발판에 걸린 사람: 발이 발판보다 depth만큼 아래, time초 버틴다. slips 때마다 한 번씩 덜컹 더 빠지며 곧 떨어진다고 알려 준다
const WEDGE = { depth: 0.88, time: 1.8, slips: [0.75, 1.3], drop: 0.17 };

export class Bridge {
  constructor(game, b) {
    const R = game.R, world = game.world; this.c = b; this.id = 'bridge'; this.game = game; this.idxOf = new Map(); this.n = b.n; this.pitch = (b.x1 - b.x0) / b.n;
    this.planks = [];
    for (let i = 0; i < b.n; i++) {
      const u = (i + 0.5) / b.n, rest = b.y - 0.9 * 4 * u * (1 - u);
      const pl = { i, x: b.x0 + (i + 0.5) * this.pitch, rest, y: rest, vy: 0, z: 0, vz: 0, roll: 0, vr: 0, load: 0, rl: 0, gone: b.missing.includes(i) };
      if (!pl.gone) {
        pl.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(pl.x, rest - 0.06, b.z));
        pl.col = world.createCollider(R.ColliderDesc.roundCuboid(this.pitch / 2 - 0.06, 0.015, b.hw - 0.045, 0.045).setFriction(0.7).setCollisionGroups(GR.bridge), pl.body);
        game.own(pl.col, this); this.idxOf.set(pl.col.handle, i);
      } else { // 발판이 빠진 자리엔 밧줄 세 줄만 남았다. 넓적한 물건은 걸치고 지나가지만 발은 쑥 빠진다.
        pl.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(pl.x, rest - 0.06, b.z));
        for (const z of [-0.36, 0, 0.36]) world.createCollider(R.ColliderDesc.roundCuboid(this.pitch / 2 + 0.02, 0.01, 0.01, 0.04).setTranslation(0, -0.0, z).setFriction(0.3).setCollisionGroups(GR.rope), pl.body);
      }
      this.planks.push(pl);
    }
    // 땅과 만나는 턱은 비스듬히 깎는다
    for (const d of [-1, 1]) {
      const xe = d < 0 ? b.x0 : b.x1, x1 = xe + d * 0.02, x0 = xe - d * 2, y1 = b.y, y0 = b.y - 0.65, a = Math.atan2((y1 - y0) * d, 2.02), len = Math.hypot(2.02, y1 - y0);
      world.createCollider(R.ColliderDesc.cuboid(len / 2, 0.05, b.hw).setTranslation((x0 + x1) / 2 + Math.sin(a) * 0.05, (y0 + y1) / 2 - Math.cos(a) * 0.05, b.z).setRotation({ x: 0, y: 0, z: Math.sin(a / 2), w: Math.cos(a / 2) }).setFriction(0.5).setCollisionGroups(GR.bridge));
    }
  }
  reset() {}
  stepOn(p, handle, land) { const q = this.planks[this.idxOf.get(handle)], k = land ? 1 + Math.min(3, land * 0.35) : 1; q.load += k; q.rl += k * (p.pos.z - this.c.z - q.z); }
  loadCargo(cg, held) {
    const c = cg.root.body.worldCom(), b = this.c; if (c.x < b.x0 - 0.5 || c.x > b.x1 + 0.5 || Math.abs(c.z - b.z) > 1.6 || c.y > b.y + 4) return;
    const w = clamp(cg.mass * cg.gScale / 50, 0, 1.7) * (held ? 0.6 : 1);
    for (const p of this.planks) { const d = Math.abs(p.x - c.x); if (d < 1) { p.load += w * (1 - d) * 0.8; p.rl += w * (1 - d) * 0.8 * (c.z - b.z - p.z); } }
  }
  step(dt, game) {
    const t = game.time + game.subT; this._rails(dt, game); this._holes(dt, game); this._ledge(dt, game); if (game.cargo) this._net(dt, game.cargo);
    const P = this.planks, n = this.n, b = this.c;
    for (let i = 0; i < n; i++) {
      const p = P[i], a = P[i - 1], c = P[i + 1];
      const dl = a ? a.y - a.rest : 0, dr = c ? c.y - c.rest : 0, d = p.y - p.rest;
      const zl = a ? a.z : 0, zr = c ? c.z : 0;
      const ay = 170 * (dl + dr - 2 * d) - 9 * d - 3.4 * p.vy - 12.5 * p.load;
      const wind = b.wind * Math.sin(t * 0.9 + i * 0.5) * Math.sin(Math.PI * (i + 0.5) / n);
      const az = 120 * (zl + zr - 2 * p.z) - 5 * p.z - 1.3 * p.vz + wind + 2.2 * clamp(p.rl, -2, 2);
      const ar = 60 * ((a ? a.roll : 0) + (c ? c.roll : 0) - 2 * p.roll) - 40 * p.roll - 5 * p.vr + 16 * clamp(p.rl, -2.4, 2.4);
      p.ay = ay; p.az = az; p.ar = ar;
    }
    for (const p of P) {
      p.vy = clamp(p.vy + p.ay * dt, -4, 4); p.vz = clamp(p.vz + p.az * dt, -1.2, 1.2); p.vr += p.ar * dt;
      p.y += p.vy * dt; p.z += p.vz * dt; p.roll = clamp(p.roll + p.vr * dt, -0.22, 0.22);
      { const s = Math.sin(Math.PI * (p.i + 0.5) / n), lo = p.rest - 0.02 - 1.08 * s * s; if (p.y < lo) { p.y = lo; p.vy = Math.max(0, p.vy); } } // 끝은 기둥에 묶여 있어 덜 처진다
      p.load = 0; p.rl = 0;
    }
    for (let i = 0; i < n; i++) {
      const p = P[i];
      const yl = i ? P[i - 1].y : b.y, yr = i < n - 1 ? P[i + 1].y : b.y, sl = Math.atan2(yr - yl, this.pitch * (i === 0 || i === n - 1 ? 1.5 : 2));
      p.slope = sl;
      const cz = Math.cos(sl / 2), sz = Math.sin(sl / 2), cx = Math.cos(p.roll / 2), sx = Math.sin(p.roll / 2);
      p.q = { x: cz * sx, y: sz * sx, z: sz * cx, w: cz * cx };
      p.body.setNextKinematicTranslation({ x: p.x, y: p.y - 0.06, z: b.z + p.z }); p.body.setNextKinematicRotation(p.q);
    }
  }

  // 다리 난간 줄: 사람만 살짝 밀어 준다 (물건은 못 막는다)
  _rails(dt, game) {
    const b = this.c;
    for (const p of game.players) {
      if (p.state !== 'walk' || p.pos.x < b.x0 - 0.1 || p.pos.x > b.x1 + 0.1 || p.pos.y < b.y - 1.2) continue;
      const i = clamp(Math.floor((p.pos.x - b.x0) / this.pitch), 0, b.n - 1), off = p.pos.z - b.z - this.planks[i].z, lim = b.hw - 0.16;
      if (Math.abs(off) > lim) { const e = Math.abs(off) - lim; p.body.applyImpulse({ x: 0, y: 0, z: -Math.sign(off) * Math.min(e * 5200, 1500) * dt - p.vel.z * 90 * dt }, true); }
    }
  }
  // 빠진 발판: 뛰지 않고 걸어 들어온 사람은 쑥 빠진다. 물건을 쥐고 있었으면 겨드랑이까지 빠져 잠깐 매달린다 (그동안 뛰면 올라온다)
  _holes(dt, game) {
    const b = this.c;
    for (const p of game.players) {
      const hole = p.state === 'walk' && !p.grounded && Math.abs(p.pos.z - b.z) < b.hw + 0.2 && this._holeAt(p);
      p.inHole = !!hole;
      p.sink = p.state === 'walk' && !p.grounded && !p.leapt && Math.abs(p.pos.z - b.z) < b.hw + 0.2 && this.planks.some((q) => q.gone && Math.abs(p.pos.x - q.x) < this.pitch / 2 && Math.abs(p.pos.y - 0.9 - q.y) < 0.7);
      if (!hole || !p.grips) { p.wedge = null; continue; }
      if (!p.wedge) {
        if (p.jumpCd > 0 || p.vel.y > 0 || p.pos.y - 0.9 > hole.y - 0.62) continue;
        p.wedge = { q: hole, t: 0, n: 0 }; game.emit({ t: 'hole', p: p.idx, pos: { x: hole.x, y: hole.y, z: p.pos.z } });
      }
      const w = p.wedge; w.t += dt;
      if (w.t > WEDGE.time) { game.release(p, 'slip', 'hole'); p.wedge = null; continue; }
      if (w.t > WEDGE.slips[w.n]) { w.n++; game.emit({ t: 'holeSlip', p: p.idx, n: w.n, pos: { x: hole.x, y: hole.y, z: p.pos.z } }); }
      const v = p.body.linvel(), y = hole.y + 0.9 - WEDGE.depth - WEDGE.drop * w.n, k = 1 - Math.exp(-22 * dt);
      p.body.setLinvel({ x: v.x + (clamp((hole.x - p.pos.x) * 9, -3, 3) - v.x) * k, y: v.y + (clamp((y - p.pos.y) * 11, -4, 2.5) - v.y) * k, z: v.z * (1 - k) }, true);
    }
  }
  _holeAt(p) {
    for (const q of this.planks) if (q.gone && Math.abs(p.pos.x - q.x) < this.pitch / 2 + 0.12 && p.pos.y - 0.9 < q.y - 0.12 && p.pos.y - 0.9 > q.y - 2.4) return q;
    return null;
  }
  // 빠진 발판을 뛰어넘다 발끝이 턱에 닿으면 짚고 올라선다 (아슬아슬하게 못 미쳐 떨어지는 억울함을 없앤다)
  _ledge(dt, game) {
    const b = this.c; for (const p of game.players) {
      if (p.state !== 'walk' || p.grounded || !p.leapt || p.wish < 0.3 || Math.abs(p.pos.z - b.z) > b.hw + 0.2) continue; const d = Math.sign(p.wishX); if (Math.abs(p.wishX) < 0.3) continue;
      for (const q of this.planks) {
        if (!q.gone) continue; const xe = q.x + d * this.pitch / 2, gap = (xe - p.pos.x) * d; if (gap < -0.15 || gap > 0.5) continue; const n = this.planks[q.i + d], top = n && !n.gone ? n.y : b.y, f = p.pos.y - 0.9 - top;
        if (f > -0.62 && f < 0.06 && p.vel.y < 2.4) { const v = p.body.linvel(); p.body.setLinvel({ x: d * Math.max(1.6, v.x * d), y: Math.max(v.y, 1.2 - f * 4.2), z: v.z }, true); }
      }
    }
  }
  // 난간 그물: 천천히 미끄러지는 물건은 받아 주지만 휙 던져지면 못 막는다 (순한맛은 그물이 더 짱짱하다)
  _net(dt, cg) {
    const b = this.c, k = b.net ?? 1, c = cg.root.body.worldCom(); if (c.x < b.x0 - 0.2 || c.x > b.x1 + 0.2) return;
    const pl = this.planks[clamp(Math.floor((c.x - b.x0) / this.pitch), 0, b.n - 1)], off = c.z - b.z - pl.z, e = Math.abs(off) - 0.55; if (e < 0 || e > 1.1 || c.y > pl.y + 1.7 || c.y < pl.y - 0.4) return;
    const s = Math.sign(off), f = -s * Math.min(e * 34, 11) * k; for (const p of cg.parts) { const v = p.body.linvel(); p.body.applyImpulse({ x: 0, y: 0, z: (f - (v.z * s > 0 ? v.z * 3.2 * k : 0)) * p.m * dt }, true); }
  }
  // 봇: 빠진 발판 끝에서 뛴다
  jumps() { return this._j ||= this.planks.filter((p) => p.gone).map((p) => ({ x0: p.x - this.pitch / 2, x1: p.x + this.pitch / 2, z: this.c.z, y: this.c.y + 0.8 })); }
}
