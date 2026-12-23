// 흔들다리: 발판마다 위아래·좌우 스프링을 직접 풀고, 그 결과를 움직이는 바닥으로 물리에 넣는다.
import { L } from './level.js';
import { GR } from './groups.js';
import { clamp } from './mathx.js';

export class Bridge {
  constructor(R, world, plankOf) {
    const b = L.bridge; this.n = b.n; this.pitch = (b.x1 - b.x0) / b.n;
    this.planks = [];
    for (let i = 0; i < b.n; i++) {
      const u = (i + 0.5) / b.n, rest = b.y - 0.9 * 4 * u * (1 - u);
      const pl = { i, x: b.x0 + (i + 0.5) * this.pitch, rest, y: rest, vy: 0, z: 0, vz: 0, roll: 0, vr: 0, load: 0, rl: 0, gone: i === b.missing };
      if (!pl.gone) {
        pl.body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(pl.x, rest - 0.06, b.z));
        pl.col = world.createCollider(R.ColliderDesc.roundCuboid(this.pitch / 2 - 0.06, 0.015, b.hw - 0.045, 0.045).setFriction(0.7).setCollisionGroups(GR.bridge), pl.body);
        plankOf.set(pl.col.handle, i);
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
  load(i, z, k) { const p = this.planks[i]; p.load += k; p.rl += k * (z - L.bridge.z - p.z); }
  loadCargo(cg, held) {
    const c = cg.root.body.worldCom(), b = L.bridge; if (c.x < b.x0 - 0.5 || c.x > b.x1 + 0.5 || Math.abs(c.z - b.z) > 1.6 || c.y > b.y + 4) return;
    const w = clamp(cg.mass * cg.gScale / 50, 0, 1.7) * (held ? 0.6 : 1);
    for (const p of this.planks) { const d = Math.abs(p.x - c.x); if (d < 1) { p.load += w * (1 - d) * 0.8; p.rl += w * (1 - d) * 0.8 * (c.z - b.z - p.z); } }
  }
  step(dt, t) {
    const P = this.planks, n = this.n, b = L.bridge;
    for (let i = 0; i < n; i++) {
      const p = P[i], a = P[i - 1], c = P[i + 1];
      const dl = a ? a.y - a.rest : 0, dr = c ? c.y - c.rest : 0, d = p.y - p.rest;
      const zl = a ? a.z : 0, zr = c ? c.z : 0;
      const ay = 170 * (dl + dr - 2 * d) - 9 * d - 3.4 * p.vy - 12.5 * p.load;
      const wind = 0.22 * Math.sin(t * 0.9 + i * 0.5) * Math.sin(Math.PI * (i + 0.5) / n);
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
}
