// 빙글빙글 도는 물건: 스스로 쉬지 않고 돈다. 들고 있어도 손안에서 미끄러지며 돌고, 놓으면 제자리에서 팽이처럼 돈다.
//   긴 물건은 긴 쪽이 돌아올 때마다 사람을 밀어내고 둘레를 쓸고 다닌다. 든 사람은 도는 쪽으로 슬쩍 끌려간다
//   요령: 문이나 좁은 데 앞에서는 긴 쪽이 어디 있는지 보고 들어간다. 옆으로 쏠리는 만큼 반대로 민다
//   도는 힘은 손힘보다 약해서 벽에 걸리면 돌다 멈추고, 딛을 바닥이 없는 쪽으로는 끌고 가지 않는다 (좁은 다리에서도 버틸 수 있게)
import { P } from './player.js';
import { GR } from './groups.js';
import { V, Quaternion, clamp, wrapPi } from './mathx.js';

export const SPIN = {
  held: [1.5, 0.95],   // 들고 있을 때 도는 빠르기 (rad/s) = 1.5 + 0.95 × 세기. 한 바퀴에 살짝 3초, 꽤 2.6초, 미친 듯이 1.6초
  top: [1.8, 1.0],     // 놓았을 때. 한 바퀴에 살짝 2.7초, 꽤 2.2초, 미친 듯이 1.5초
  pull: [0.06, 0.09],  // 든 사람을 옆으로 끄는 빠르기 = 걷는 빠르기 × (0.06 + 0.09 × 세기)
  duo: 0.55,           // 둘이 들면 서로 버텨 줘서 이만큼만 끌린다
  sulk: 1.0,           // 걸려서 못 돌면 이만큼(초) 쉰다
  brink: 1,          // 낭떠러지 옆에서는 미는 힘이 이만큼 빠진다 (도는 빠르기는 그대로)
  lie: 0.45,           // 쓰러져 누웠으면 이만큼만 (긴 목이 사람을 치지 않게)
  toe: [0.55, 1.1],    // 끌려가는 쪽으로 이만큼(m) 앞에 딛을 바닥이 없으면: 안쪽으로 버틴다, 제자리에 버틴다
  gyro: [18, 28, 40, 8], // 도는 힘과 그 상한, 팽이처럼 스스로 서려는 힘과 그 흔들림을 재우는 힘 (모두 관성 배)
  ease: 5, skin: 12, regrip: 2, // 끄는 힘이 붙는 빠르기, 손이 겉면을 따라가는 빠르기, 손을 몸 앞으로 고쳐 짚는 빠르기
};
const _q = new Quaternion(), _qi = new Quaternion(), _y = new Quaternion(), _a = V(), _b = V(), UP = V(0, 1, 0);
const yawOf = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));

export class Spin {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.w = this.orbit = this.jam = this.rest = this.edge = 0; for (const p of this.g.players) { p.swingX = p.swingZ = 0; } }
  get on() { return this.g.cargo?.adj === 'spinning'; }
  rate([a, b]) { return a + b * this.g.cargo.s; }

  // 그쪽 발끝에 딛을 바닥이 있나
  foot(p, x, z, d) { return !!this.g.world.castRay(new this.g.R.Ray({ x: p.pos.x + x * d, y: p.pos.y, z: p.pos.z + z * d }, { x: 0, y: -1, z: 0 }), 1.6, true, undefined, GR.groundRayHold, undefined, p.body); }

  // 한 틱에 한 번: 든 사람이 끌려갈 쪽과 빠르기
  step(dt) {
    const g = this.g, on = this.on && g.phase === 'carry', k = 1 - Math.exp(-dt * SPIN.ease); this.edge = 0;
    for (const p of g.players) {
      let x = 0, z = 0; if (!on) { p.swingX = p.swingZ = 0; continue; }
      if (p.grips && p.lower === null && p.grounded && !p.wedge && !p.inHole && !(g.padT > 0)) {
        const c = g.cargo.root.body.worldCom(), rx = p.pos.x - c.x, rz = p.pos.z - c.z, L = Math.hypot(rx, rz) || 1, ux = rz / L, uz = -rx / L, v = this.rate(SPIN.pull) * P.walk * p.speedK * (g.holders > 1 ? SPIN.duo : 1) * (1 - this.jam);
        const [near, far] = SPIN.toe, ok = this.foot(p, ux, uz, far), to = !this.foot(p, ux, uz, near) ? -v : ok ? v : 0; x = ux * to; z = uz * to; if (!ok || !this.foot(p, -ux, -uz, far) || !this.foot(p, rx / L, rz / L, far)) this.edge = 1; // 한 걸음 앞이 낭떠러지면 안 끌려가고, 발끝이 허공이면 안쪽으로 버틴다
      }
      p.swingX += (x - p.swingX) * k; p.swingZ += (z - p.swingZ) * k;
    }
  }

  // 막 잡았다: 팔이나 문짝을 잡았어도 몸통을 쥔다 (돌면서 손이 겉면을 타고 넘어가므로)
  take(p) {
    if (!this.on) return; const cg = this.g.cargo, own = [...cg.colOwner.values()].find((o) => o.part === cg.root && !o.door);
    const c = cg.root.body.worldCom(); for (const gr of p.grips) { gr.owner = own; cg.toLocal(own, gr.world, gr.local); gr.hy = gr.world.y - c.y; }
  }

  // 서브스텝마다, 손힘을 주기 전에: 물건을 돌리고, 도는 만큼 손을 겉면에서 미끄러뜨린다. 벽에 걸려 못 돌면 손도 가만히 있다
  hold(dt) {
    this.w = this.orbit = 0; const g = this.g, H = g.players.filter((p) => p.grips); if (!this.on || !H.length) return;
    if (H.length > 1) { const [p, q] = H, x = q.pos.x - p.pos.x, z = q.pos.z - p.pos.z; this.orbit = (z * (q.vel.x - p.vel.x) - x * (q.vel.z - p.vel.z)) / Math.max(0.5, x * x + z * z); } // 둘이 마주 잡고 물건 둘레를 함께 도는 빠르기. 이것이 물건을 더 돌리지는 않는다
    const cg = g.cargo, b = cg.root.body, r = b.rotation(), v = b.angvel(), I = cg.root.I, [turn, tmax, up, damp] = SPIN.gyro, put = H.some((p) => p.lower !== null);
    this.w = put ? 0 : this.rate(SPIN.held); _q.set(r.x, r.y, r.z, r.w); _a.copy(UP).applyQuaternion(_q); const top = _a.y > 0.5; _b.copy(_a).cross(UP); // top: 서 있나 (누웠으면 누운 채로 돈다)
    for (const p of H) { if (put) break; p.relQ.setFromAxisAngle(UP, -p.yaw).multiply(top ? _y.setFromAxisAngle(UP, yawOf(r)) : _q); this.slide(p, v.y - this.orbit, dt); }
    if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0 || v.y > this.w * 0.5) this.rest = this.jam = 0; } else { this.jam = clamp(this.jam + dt * (put || v.y > this.w * 0.25 ? -4 : 3), 0, 1); if (this.jam === 1) this.rest = SPIN.sulk; } const m = tmax * (1 - 0.8 * Math.max(this.jam, this.edge * SPIN.brink)); // 벽에 걸려 못 돌면 힘이 빠져 얌전해졌다가, 한숨 쉬고 다시 돌아 본다
    b.applyTorqueImpulse({ x: top ? (_b.x * up - v.x * damp) * I.x * dt : 0, y: clamp((this.w - v.y) * turn, -60, m) * I.y * dt, z: top ? (_b.z * up - v.z * damp) * I.z * dt : 0 }, true);
  }
  // 손은 도는 겉면 위에서 미끄러진다: 그 자리 겉면이 흐르는 만큼은 붙잡지 않는다 (안 그러면 둘이 마주 잡은 손이 브레이크가 된다)
  skim(at, v) { const b = this.g.cargo.root.body, c = b.worldCom(), w = b.angvel().y - this.orbit; v.x += w * (at.z - c.z); v.z -= w * (at.x - c.x); }
  slide(p, w, dt) {
    const cg = this.g.cargo, b = cg.root.body, r = b.rotation(), c = b.worldCom(), t = b.translation(), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), H = []; _q.set(r.x, r.y, r.z, r.w); _qi.copy(_q).invert(); let far = 0;
    for (const gr of p.grips) {
      _a.copy(gr.local).applyQuaternion(_q); _a.x += t.x - c.x; _a.z += t.z - c.z; if (gr.hy !== undefined) _a.y += (gr.hy + c.y - t.y - _a.y) * (1 - Math.exp(-dt * SPIN.regrip)); // 도는 축에서 손까지. 처음 잡은 높이를 지킨다 (기우뚱거릴 때마다 손이 기어오르지 않게)
      const hx = p.pos.x + fx * P.reach + fz * gr.side * 0.27 - c.x, hz = p.pos.z + fz * P.reach - fx * gr.side * 0.27 - c.z, off = wrapPi(Math.atan2(hx, hz) - Math.atan2(_a.x, _a.z)); // 손이 사람 앞에서 벗어난 각도
      _a.applyQuaternion(_y.setFromAxisAngle(UP, -w * dt + off * (1 - Math.exp(-dt * SPIN.regrip))));
      const R = Math.hypot(_a.x, _a.z) || 0.01, h = { gr, R, ux: _a.x / R, uz: _a.z / R, y: _a.y }; H.push(h);
    }
    // 두 손과 그 사이에서 제일 튀어나온 데까지 팔을 뻗는다 (따로 달린 꼬리도. 늘어지는 팔다리는 젖혀지니까 뺀다). 손마다 따로 짚으면 가느다란 꼬리가 배에 닿을 때 옆구리를 당겨서 낀다
    for (const k of [0, 0.25, 0.5, 0.75, 1]) { const A = H[0], B = H[1] || A; let ux = A.ux + (B.ux - A.ux) * k, uz = A.uz + (B.uz - A.uz) * k; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l;
      for (const e of [-0.1, 0, 0.1]) { const ray = new this.g.R.Ray({ x: c.x + ux * 2.4, y: t.y + A.y + e, z: c.z + uz * 2.4 }, { x: -ux, y: 0, z: -uz }); for (const part of cg.parts) if (!(part.def?.w < 6)) for (const { col, door } of part.cols) if (!door) { const d = col.castRay(ray, 2.4, true); if (d >= 0) far = Math.max(far, 2.4 - d); } } }
    for (const { gr, R, ux, uz, y } of H) { const n = R + ((far || R) - R) * (1 - Math.exp(-dt * SPIN.skin)); gr.local.set(c.x - t.x + ux * n, y, c.z - t.z + uz * n).applyQuaternion(_qi); }
  }

  // 서브스텝마다: 아무도 안 들고 있으면 팽이처럼 제 빠르기로 돈다
  sub(dt) {
    const g = this.g; if (!this.on || g.holders) return; const cg = g.cargo, b = cg.root.body, w = b.angvel(), r = b.rotation(), up = 1 - 2 * (r.x * r.x + r.z * r.z), top = this.rate(SPIN.top) * (Math.abs(up) < 0.75 ? SPIN.lie : 1);
    b.setAngvel({ x: w.x, y: w.y + (top - w.y) * (1 - Math.exp(-dt * 9)), z: w.z }, true);
    if (up > 0.5 && g.phase === 'carry') { const [, , k, d] = SPIN.gyro, I = cg.root.I; _b.set(0, 1, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w)).cross(UP); b.applyTorqueImpulse({ x: (_b.x * k - w.x * d) * I.x * dt, y: 0, z: (_b.z * k - w.z * d) * I.z * dt }, true); }
    if (g.phase === 'carry') for (const q of cg.parts) { const v = q.body.linvel(), e = Math.hypot(v.x, v.z) < 1.4 ? Math.exp(-dt * 5) : 1; q.body.setLinvel({ x: v.x * e, y: v.y, z: v.z * e }, true); } // 도는 동안 바닥에서 미끄러져 달아나지 않는다
  }
}
