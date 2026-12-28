// 팔딱거리는 물건: 손에서 쉴 새 없이 꿈틀대다가, 몸을 크게 말고는 손에서 빠져나가 앞으로 톡 튀어나간다.
//   요령: 크게 마는 것을 보고 멈춰 서면 꽉 붙들 수 있다. 걷던 채로 있으면 놓친다
//   억울하지 않게: 바닥이 이어지고 벽이 없는 쪽으로만 살짝 튀고, 떨어져도 다치지 않고, 한동안 얌전해서 단추를 누른 채 한 발 다가가면 다시 잡힌다
//   탈것·벨트·장애물이 지나는 자리·폭이 좁은 길·얼음 위·도착 발판에서는 튀어나가지 않는다
import { V, clamp } from './mathx.js';
import { nudge } from './carry.js';

const at = ([a, b], s) => a + b * s;
export const FLOP = {
  every: (s) => 3.0 * Math.pow(1 / 6, Math.pow((s - 0.5) / 2, 0.72)), hop: [1.0, 0.38], wind: 0.4, // 잔 팔딱임: 몇 초마다 (살짝 3초, 미친 듯이 0.5초), 튀는 빠르기 (m/s), 움츠리는 시간 (길어도)
  gap: [7.6, -1.6], again: 0.6,  // 들고 걸은 지 이만큼(초) 되면 크게 만다: 살짝 6.8, 꽤 6.0, 미친 듯이 3.6. 버텨 내면 다음은 이만큼 더 빨리 온다 (배)
  tell: 0.7, look: 0.28, still: 0.75, // 크게 마는 시간, 그 끝의 이만큼(초) 동안 이보다(m/s) 느리면 버틴 것
  out: [1.25, 0.48], up: [2.3, 0.36], // 튀어나가는 빠르기 (m/s): 옆으로 살짝 1.5, 미친 듯이 2.5 / 위로 살짝 2.5, 미친 듯이 3.2
  room: 1.6, // 이보다(m) 가까이에 낭떠러지가 있으면 튀어나가지 않는다
  spent: 2.2, hush: 1.6, // 튀어나간 뒤 얌전한 시간, 그중 어디에 떨어져도 다치지 않는 시간
  tire: 0.08,            // 버틸 때 빠지는 손힘 (세기 배)
};
const TURN = [0, 0.5, -0.5, 1.0, -1.0, 1.7, -1.7, 2.4, -2.4, Math.PI];

export class Flop {
  constructor(g) { this.g = g; this.dir = V(0, 0, 1); this.reset(); }
  // k: 지금 몸을 만 정도 (0~1). big: 크게 말고 있나. spent: 튀어나간 뒤 얌전히 있을 시간
  reset() { this.t = 0; this.k = 0; this.n = 0; this.big = false; this.fuel = 0; this.bigT = 0; this.still = 0; this.spent = 0; this.hush = 0; }
  get on() { return this.g.cargo?.adj === 'flopping'; }

  // 물건 둘레 room m 안에 끊긴 데가 있나
  edge(c, room) { const F = this.g.flee, y = c.y - this.g.cargo.bottom + 0.75; for (let i = 0; i < 8; i++) if (!F.floor(c.x, c.y, c.z, Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4), room, y)) return true; return false; }
  // 여기서 튀어나가도 되나: 발판·탈것·장애물 길목·좁은 길이 아니고, 다들 두 발로 서 있고, 물건 밑에 바닥이 있다
  ok(H, c, late) { // late: 다 말고 튀어나가기 직전. 곁이 끊겼으면 제자리에서 솟는다 (leap)
    const g = this.g; if (Math.hypot(c.x - g.pad.x, c.z - g.pad.z) < 2.6 || g.padT > 0 || g.lean.righting || g.lean.m > (late ? 1 : 0.6) || g.busy(g.cargoS ?? 0, 0.8) || (late ? g.wind?.k > 0.05 && !!g.wind.push(c) : this.edge(c, FLOP.room))) return false;
    return H.every((p) => p.grounded && !p.ice && !p.wedge && !p.inHole && Math.hypot(p.groundVel.x, p.groundVel.z) < 0.25) && !g.ride?.on(c.x, g.cargo.bottom, c.z, 0.7);
  }
  // 마는 동안 걸어갈 자리도 괜찮나: 말기만 하고 못 튀어나가는 헛손질이 없게
  ahead(H, c) { const g = this.g, T = FLOP.tell; let x = 0, z = 0; for (const p of H) { x += p.vel.x * T / H.length; z += p.vel.z * T / H.length; } return Math.hypot(c.x + x - g.pad.x, c.z + z - g.pad.z) > 2.8 && !g.busy((g.cargoS ?? 0) + Math.hypot(x, z), 0.8) && !this.edge({ x: c.x + x, y: c.y, z: c.z + z }, FLOP.room); }
  // 그쪽으로 d만큼 튀어도 바닥이 이어지고 벽이 없나
  clear(c, dx, dz, d) {
    const F = this.g.flee, cg = this.g.cargo, half = Math.min(...cg.def.half), far = d + half + 0.45; if (F.wall(c.x, c.y, c.z, dx, dz, far)) return false;
    for (let q = 0; q <= far; q += 0.4) for (const w of [-0.4, 0.4]) if (!F.floor(c.x + dz * w, c.y, c.z - dx * w, dx, dz, q, c.y - cg.bottom + 0.75)) return false; return true;
  }

  step(dt) {
    const g = this.g, cg = g.cargo; if (!this.on) return; const s = cg.s, H = g.players.filter((p) => p.grips), c = cg.root.body.worldCom();
    this.hush = Math.max(0, this.hush - dt); if (g.phase !== 'carry') { this.k = Math.max(0, this.k - dt * 6); this.big = false; return; }
    cg.bottom = cg.bottomY();
    const w = H.length ? Math.max(...H.map((p) => Math.hypot(p.vel.x - p.groundVel.x, p.vel.z - p.groundVel.z))) : 0; if (H.length && w > FLOP.still) this.fuel += dt;
    if (this.spent > 0) { this.spent -= dt; this.k = Math.max(0, this.k - dt * 6); this.t = 0; return; }
    if (this.big) { // 크게 말았다가
      this.bigT += dt; this.k = clamp(this.bigT / FLOP.tell * 1.25, 0, 1); if (!H.length) { this.big = false; this.t = 0; return; }
      if (this.bigT > FLOP.tell - FLOP.look) this.still = Math.max(this.still, w); if (this.bigT < FLOP.tell) return; this.big = false; this.t = 0; this.n++;
      if (this.still < FLOP.still || !this.ok(H, c, true)) { this.fuel = at(FLOP.gap, s) * (1 - FLOP.again); this.jerk(H, 1.7); for (const p of H) p.power = Math.max(0.05, p.power - FLOP.tire * s); g.emit({ t: 'flop', v: at(FLOP.hop, s), big: true }); } else this.leap(H, c);
      return;
    }
    if (H.length && this.fuel > at(FLOP.gap, s) && this.ok(H, c) && this.ahead(H, c)) { this.big = true; this.bigT = 0; this.still = 0; g.emit({ t: 'flopTell' }); return; }
    // 잔 팔딱임. 튀어나가면 안 되는 자리(벨트 위, 장애물 길목)에서는 숨을 죽인다: 손힘을 빼앗지 않는다
    const T = FLOP.every(s), wind = Math.min(FLOP.wind, T * 0.42); this.t += dt; this.k = this.t > T - wind ? (this.t - T + wind) / wind * 0.55 : Math.max(0, this.k - dt * 9);
    if (this.t >= T) { this.t -= T; this.n++; const v = at(FLOP.hop, s) * (H.length ? 0.7 : 1); for (const q of cg.parts) q.body.applyImpulse({ x: 0, y: v * q.m, z: 0 }, true); if (!H.length) { const I = cg.root.I; cg.root.body.applyTorqueImpulse({ x: 0, y: (this.n % 2 ? 1 : -1) * I.y * v * 0.5, z: 0 }, true); } else { const ok = this.ok(H, c); this.jerk(H, ok ? 1 : 0.4, ok ? 1 : 0); } this.hush = Math.max(this.hush, Math.min(0.7, T)); g.emit({ t: 'flop', v }); }
  }
  // 손에 든 채로 꿈틀: 걷는 중이면 크게, 서 있으면 작게 휘청한다
  jerk(H, k, cost = 1) {
    const g = this.g, cg = g.cargo, a = this.n * 2.399963, go = Math.min(1, g.lean.walk); nudge(g, Math.cos(a), Math.sin(a), k * (0.2 + 0.24 * cg.s) * (0.5 + 0.5 * go));
    for (const p of H) p.power = Math.max(0, p.power - cost * 0.018 * cg.s * Math.pow(clamp(FLOP.every(cg.s), 0.4, 2), 0.7) * (0.35 + 0.65 * go));
  }
  // 손에서 빠져나간다: 가던 쪽으로. 막혔으면 트인 쪽으로, 다 막혔으면 제자리에서 위로
  leap(H, c) {
    const g = this.g, cg = g.cargo, s = cg.s, up = at(FLOP.up, s); let out = at(FLOP.out, s), x = 0, z = 0; for (const p of H) { x += p.vel.x; z += p.vel.z; } const a = Math.atan2(x, z) + (this.n % 2 ? 0.35 : -0.35), d = out * 0.5; let to = null;
    for (const t of TURN) { const dx = Math.sin(a + t), dz = Math.cos(a + t); if (this.clear(c, dx, dz, d)) { to = [dx, dz]; break; } } if (to) this.dir.set(to[0], 0, to[1]); else out = 0;
    this.fuel = 0; this.spent = FLOP.spent; this.hush = FLOP.hush; const pos = V(c.x, c.y, c.z); for (const p of H) { g.release(p, 'flop'); p.grabCd = 0.45; }
    for (const q of cg.parts) q.body.setLinvel({ x: this.dir.x * out, y: up, z: this.dir.z * out }, true); const w = cg.root.body.angvel(); cg.root.body.setAngvel({ x: w.x * 0.3 + this.dir.z * 1.2, y: (this.n % 2 ? 1 : -1) * 1.6, z: w.z * 0.3 - this.dir.x * 1.2 }, true);
    g.emit({ t: 'flopOut', pos, dir: { x: this.dir.x, z: this.dir.z } });
  }
}
