// 달아나는 물건: 사람이 다가오면 총총 내뺀다. 들고 있어도 가만있지 않고, 움찔했다가 후다닥 뛰쳐나가며 든 사람을 끌고 간다.
//   요령: 걷는 것보다 늘 느리고 금방 지치니 벽 쪽으로 몰거나 쉴 때 잡는다. 들었을 때는 움찔하면 반대로 버틴다
//   낭떠러지와 벽 쪽으로는 안 뛰고, 도착 발판과 곤돌라·승강기 위에서는 얌전해진다 (어려워도 못 나르지는 않게)
import { GR } from './groups.js';
import { V, Quaternion, clamp, wrapPi } from './mathx.js';

const at = ([a, b], s) => a + b * s;
export const FLEE = {
  near: [1.8, 0.5], start: 0.24, // 사람이 이만큼(m) 가까이 오면(1.8 + 0.5 × 세기) 이만큼(초) 화들짝 놀랐다가 달아난다
  run: [1.5, 0.55],      // 달아나는 빠르기 (m/s): 살짝 1.8, 꽤 2.1, 미친 듯이 2.9. 걷는 빠르기 3.35보다 늘 느리다
  wind: [1.7, 0.25], puff: [1.5, -0.2], // 이만큼(초) 뛰면 지쳐서, 이만큼 헐떡이며 쉰다
  gap: [2.6, -0.5],      // 들려 있을 때 뛰쳐나가고 다음까지 (초): 살짝 2.4, 꽤 2.1, 미친 듯이 1.4
  tell: 0.38, dash: 0.75, // 뛰쳐나가기 전에 움찔하는 시간, 한 번 뛰쳐나가는 시간
  tug: [0.6, 0.6],       // 그때 든 사람을 끌고 가는 빠르기 (m/s): 살짝 0.9, 꽤 1.2, 미친 듯이 2.1
  duo: 0.6, reach: 0.34, // 둘이 들면 이만큼만 끌린다, 손에서 이만큼(m) 앞서 나간다
  toe: [0.6, 1.25], room: 0.5, // 끌려가는 쪽 이만큼 앞에 바닥이 없으면: 안쪽으로 버틴다, 안 끌린다. 벽 앞에서 남기는 틈
  up: [46, 9], face: 5,  // 넘어지면 벌떡 일어나는 힘과 흔들림을 재우는 힘, 뛰는 쪽을 보는 빠르기
};
const TURN = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6, 2.3, -2.3], SWAY = [1.15, -1.4, 0.75, -1.0, 1.6, -0.6]; // 막혔으면 돌아 볼 각도, 들려 있을 때 번갈아 뛰쳐나가는 쪽
const _a = V(), _b = V(), _q = new Quaternion(), UP = V(0, 1, 0);

export class Flee {
  constructor(g) { this.g = g; this.reset(); }
  // mode: calm 가만히 / start 화들짝 / run 달아남 / puff 헐떡임 / held 들려서 틈을 봄 / tell 움찔 / dash 뛰쳐나감. k: 얼마나 세게 뛰고 있나 (0~1)
  reset() { this.stuck = false; this.shut = 0; this.mode = 'calm'; this.t = 0; this.k = 0; this.n = 0; this.look = 0; this.tired = 0; this.dir = V(0, 0, -1); }
  get on() { return this.g.cargo?.adj === 'fleeing'; }
  set(mode) { if (mode === this.mode) return; this.mode = mode; this.t = 0; if (mode === 'start' || mode === 'dash') this.g.emit({ t: 'flee', mode }); }

  // (x, z)에서 dir 쪽으로 d만큼 앞에 디딜 바닥이 있나. low: 지금 바닥의 높이. 턱은 못 오르고 높은 데서 안 뛰어내린다
  floor(x, y, z, dx, dz, d, down = 1.6) { return this.g.world.castRay(new this.g.R.Ray({ x: x + dx * d, y, z: z + dz * d }, { x: 0, y: -1, z: 0 }), down, true, undefined, GR.pathRay); }
  wall(x, y, z, dx, dz, d) { return this.g.world.castRay(new this.g.R.Ray({ x, y, z }, { x: dx, y: 0, z: dz }), d, true, undefined, GR.groundRayHold); }

  // 그쪽으로 뛰어도 되나: 물건 앞에 바닥이 이어지고 벽이 없나. 들고 있으면 든 사람 발밑도 본다
  clear(dx, dz, H) {
    const cg = this.g.cargo, c = cg.root.body.worldCom(), half = Math.min(...cg.def.half), far = half + 0.95; if (this.wall(c.x, c.y, c.z, dx, dz, half + FLEE.room)) return false; // 멀리 보면 오르막 바닥도 벽으로 보인다
    if (H.length) return H.every((p) => this.floor(p.pos.x, p.pos.y, p.pos.z, dx, dz, FLEE.toe[1]) && !this.wall(p.pos.x, p.pos.y, p.pos.z, dx, dz, 0.9));
    for (const d of [half + 0.2, far]) for (const w of [-0.35, 0.35]) if (!this.floor(c.x + dz * w, c.y, c.z - dx * w, dx, dz, d, c.y - cg.bottom + 0.9)) return false; return true;
  }
  // 가고 싶은 쪽에서 조금씩 돌려 보며 트인 쪽을 고른다. 다 막혔으면 null
  pick(x, z, H) { const a = Math.atan2(x, z); for (const t of TURN) { const dx = Math.sin(a + t), dz = Math.cos(a + t); if (this.clear(dx, dz, H)) return [dx, dz]; } return null; }

  // 한 틱에 한 번: 무엇을 할지 정하고, 든 사람이 끌려갈 빠르기를 적는다
  step(dt) {
    const g = this.g, cg = g.cargo; if (!this.on || g.phase !== 'carry') { this.k = 0; this.mode = 'calm'; return; }
    const c = cg.root.body.worldCom(), s = cg.s, H = g.players.filter((p) => p.grips); this.t += dt; this.look -= dt;
    { const dn = { x: c.x, y: c.y - 6, z: c.z }; let y = c.y; for (const [h] of cg.colOwner) { const pr = g.world.getCollider(h)?.projectPoint(dn, true); if (pr) y = Math.min(y, pr.point.y); } cg.bottom = y; }
    const pad = Math.hypot(c.x - g.pad.x, c.z - g.pad.z) < 1.9 || g.padT > 0 || !!g.ride?.on(c.x, cg.bottom, c.z, 0.7); // 흔들리는 탈것 위에서는 무서워서 얼어붙는다
    if (H.length) this._held(H, c, s, pad, dt); else this._free(c, s, pad, dt);
    const to = this.mode === 'run' || this.mode === 'dash' ? 1 : 0; this.k += (to - this.k) * (1 - Math.exp(-dt * (to ? 9 : this.stuck || pad ? 16 : 5)));
    for (const p of g.players) { // 끌고 간다
      const { x, z } = this.dir, v = this.brace(p, x, z, p.grips && p.grounded && !p.wedge && !p.inHole && p.lower === null ? at(FLEE.tug, s) * this.k * (H.length > 1 ? FLEE.duo : 1) : 0); if (v > 0.05) g.cause.hit(p.idx, 'flee', x, z);
      p.swingX = x * v; p.swingZ = z * v;
    }
  }
  // 사람이 (x, z) 쪽으로 v만큼 끌릴 때: 한 걸음 앞에 바닥이 없으면 안 끌려가고, 발끝이 허공이면 안쪽으로 버틴다
  brace(p, x, z, v) { if (v < 0.05) return v; const f = (d) => this.floor(p.pos.x, p.pos.y, p.pos.z, x, z, d); return !f(FLEE.toe[0]) ? -v : f(FLEE.toe[1]) ? v : 0; }
  _held(H, c, s, pad, dt) {
    if (this.mode === 'calm' || this.mode === 'start' || this.mode === 'run' || this.mode === 'puff') { this.set('held'); this.wait = 0.8; }
    if (pad || H.some((p) => p.lower !== null)) { this.set('held'); this.wait = 0.8; return; }
    if (this.mode === 'held' && this.t > this.wait) {
      let x = 0, z = 0; for (const p of H) { x += c.x - p.pos.x; z += c.z - p.pos.z; } // 든 사람한테서 옆으로 홱 뿌리친다. 둘이 마주 들었으면 옆으로 빠져나간다
      const sway = SWAY[this.n++ % SWAY.length]; let a = Math.atan2(x, z) + sway; if (H.length > 1) { const [p, q] = H; a = Math.atan2(q.pos.x - p.pos.x, q.pos.z - p.pos.z) + (sway > 0 ? 1 : -1) * (1.1 + Math.abs(sway) * 0.35); }
      const d = this.pick(Math.sin(a), Math.cos(a), H); if (d) { this.dir.set(d[0], 0, d[1]); this.set('tell'); } else this.t = this.wait - 0.4;
    }
    else if (this.mode === 'tell' && this.t > FLEE.tell) this.set('dash');
    else if (this.mode === 'dash' && this.t > FLEE.dash) { this.set('held'); this.wait = Math.max(0.5, at(FLEE.gap, s) - FLEE.tell - FLEE.dash); }
  }
  _free(c, s, pad, dt) {
    if (this.mode === 'held' || this.mode === 'tell' || this.mode === 'dash') { this.set('puff'); this.tired = 0; } // 막 놓쳤을 때는 한숨 돌린다
    if (this.mode === 'puff') { if (this.t > at(FLEE.puff, s)) { this.set('calm'); this.tired = 0; } return; }
    let x = 0, z = 0, near = 9; if (!pad) for (const p of this.g.players) { const dx = c.x - p.pos.x, dz = c.z - p.pos.z, l = Math.hypot(dx, dz) || 1; if (p.state !== 'walk' || l > 5 || Math.abs(c.y - p.pos.y) > 2.5) continue; const d = this.g.nearCargo(p)?.d ?? 9; near = Math.min(near, d); const w = 1 / (0.3 + d * d); x += dx / l * w; z += dz / l * w; }
    if (near > at(FLEE.near, s) + (this.mode === 'run' ? 0.9 : 0)) { this.set('calm'); this.tired = Math.max(0, this.tired - dt); return; }
    if (this.look <= 0) { this.look = 0.12; const d = this.pick(x, z, []); this.shut = d ? 0 : this.shut + 1; this.stuck = this.shut > 1; if (d) { const a = Math.atan2(this.dir.x, this.dir.z), b = a + (this.mode === 'run' ? clamp(wrapPi(Math.atan2(d[0], d[1]) - a), -0.7, 0.7) : wrapPi(Math.atan2(d[0], d[1]) - a)); this.dir.set(Math.sin(b), 0, Math.cos(b)); } }
    if (this.stuck) { this.set('calm'); return; } // 구석에 몰렸다
    if (this.mode === 'calm') this.set('start'); if (this.mode === 'start') { if (this.t > FLEE.start) this.set('run'); return; }
    this.tired += dt; if (this.tired > at(FLEE.wind, s)) this.set('puff');
  }
  // 손이 닿을 자리: 뛰쳐나가는 동안 물건이 손에서 앞서 나가 팔이 끌려 늘어난다
  reach(t) { if (this.on && this.k > 0.02) t.addScaledVector(this.dir, FLEE.reach * this.k); }

  // 서브스텝마다: 아무도 안 들고 있으면 제 발로 뛴다. 넘어졌으면 벌떡 일어난다
  sub(dt) {
    const g = this.g, cg = g.cargo; if (!this.on || g.holders || g.phase !== 'carry' || !cg.active) return;
    const b = cg.root.body, r = b.rotation(), w = b.angvel(), I = cg.root.I, [up, damp] = FLEE.up; _q.set(r.x, r.y, r.z, r.w); _a.copy(UP).applyQuaternion(_q); const low = _a.y < 0.98; _b.copy(_a).cross(UP); if (_a.y < -0.9) _b.set(1, 0, 0);
    let ty = -w.y * 3; if (this.mode === 'run' || this.mode === 'start') { const f = _a.set(0, 0, 1).applyQuaternion(_q), off = wrapPi(Math.atan2(this.dir.x, this.dir.z) - Math.atan2(f.x, f.z)); ty = (clamp(off * FLEE.face, -5, 5) - w.y) * 12; }
    if (cg.touched || this.mode !== 'calm') b.applyTorqueImpulse({ x: (low ? _b.x * up : 0) * I.x * dt - w.x * damp * I.x * dt, y: ty * I.y * dt, z: (low ? _b.z * up : 0) * I.z * dt - w.z * damp * I.z * dt }, true);
    if (this.k < 0.03) return; const v = at(FLEE.run, cg.s) * this.k, e = 1 - Math.exp(-dt * 20);
    for (const q of cg.parts) { const u = q.body.linvel(); q.body.setLinvel({ x: u.x + (this.dir.x * v - u.x) * e, y: u.y, z: u.z + (this.dir.z * v - u.z) * e }, true); }
  }
}
