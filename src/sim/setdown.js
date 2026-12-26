// 내려놓기: 멈춰 서서 손을 떼면 물건을 바닥까지 살살 내린 다음 놓는다. 걷거나 뛰다가 떼면 예전처럼 그 자리에서 툭 떨어진다.
//   둘이 들었으면 거의 같이 떼야 한다. 한 명만 떼면 그 사람 손만 빠지고 한쪽이 기운다
//   둥둥 뜨는 것은 내려놓을 수 없고, "힘차게"는 언제 놓아도 날아간다
import { Quaternion, V } from './mathx.js';
import { GRAV } from './cargoBody.js';

export const DOWN = {
  still: 0.35, v: 1.3,  // 이보다 세게 걷는 키를 밀거나 빨리 움직이고 있으면 살살 못 놓는다
  grace: 0.12, slide: 0.8, // 놓고 나서 이만큼(초) 안에 키를 떼거나, 이만큼 안에 미끄러짐이 멎으면 멈춰 선 것으로 친다
  wait: 0.2,            // 짝이 이만큼(초) 안에 같이 떼면 둘이 함께 내린다
  drop: [1.2, 12, 2.6], // 내리는 빠르기 (m/s): 처음, 1초마다 빨라지는 만큼, 가장 빠를 때
  ease: [7, 0.95],      // 바닥이 가까우면 남은 높이에 맞춰 느려진다. 아무리 느려도 이만큼은
  rest: 0.7, hold: 0.04, // 바닥이 무게의 이만큼을 이 시간(초) 동안 받쳐 주면 다 내려온 것
  past: 0.16,           // 바닥에 닿을 높이보다 이만큼 더 내려야 무게가 바닥으로 옮겨 간다
  max: 1.4,             // 그래도 안 닿으면 놓는다 (초)
  soft: 1.7, calm: 0.7, // 놓고 나서 자리 잡는 동안의 작은 덜컹거림은 봐준다
};
const _q = new Quaternion(), _u = V(), UP = V(0, 1, 0);

export class SetDown {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.calm = 0; this.on = 0; for (const p of this.g.players) { p.lower = null; p.low = 0; p.leftAt = -9; } }
  // 살살 내려놓을 수 없는 때: 떠 있거나, 구멍에 걸렸거나, 둥둥 뜨거나, 놓으면 날아가는 물건
  never(p) { const g = this.g; return g.phase !== 'carry' || !p.grounded || p.wedge || p.inHole || g.cargo.lift > 0 || g.combo.adv.how === 'throw'; }
  // 걷는 키와 잡기 키를 거의 같이 떼는 손버릇까지는 봐준다: 잠깐 기다려 보고 그래도 걷고 있으면 툭
  steady(p) { return (p.wish || 0) < DOWN.still && Math.hypot(p.vel.x - p.groundVel.x, p.vel.z - p.groundVel.z) < DOWN.v; }
  // 물건을 쥔 사람마다, 물리 서브스텝마다
  sub(p, dt) {
    const g = this.g;
    if (p.input.grab) { p.lower = null; p.low = Math.max(0, p.low - dt * 1.6); return; } // 다시 쥐면 도로 들어 올린다
    if (this.never(p)) return g.release(p, 'release'); // 내리다 말고 뛰어도 툭
    p.lower = (p.lower ?? 0) + dt; if (this.on) return;
    if (!this.steady(p)) { if (p.lower > ((p.wish || 0) < DOWN.still ? DOWN.slide : DOWN.grace)) g.release(p, 'release'); return; }
    const mate = g.players.find((q) => q !== p && q.grips); if (mate && mate.lower === null) { if (p.lower > DOWN.wait) g.release(p, 'release'); return; } // 짝이 아직 들고 있으면 내 손만 뺀다
    if (mate && !this.steady(mate)) return;
    this.on = 1; this.restT = 0; this.t = 0; g.emit({ t: 'lower', p: p.idx });
  }
  // 물건 쪽: 다 같이 내리는 중이면 바닥이 받쳐 주는지 본다
  step(dt) {
    const g = this.g, cg = g.cargo; this.calm = Math.max(0, this.calm - dt); if (!this.on) return;
    const H = g.players.filter((p) => p.grips); if (!cg || !H.length || H.some((p) => p.lower === null)) { this.on = 0; return; }
    this.t += dt; const [v0, a, top] = DOWN.drop, [k, slow] = DOWN.ease;
    for (const p of H) { const all = p.liftH - p.baseH; p.low = Math.min(all + DOWN.past, p.low + dt * Math.min(top, v0 + a * this.t, Math.max(slow, k * (all - p.low)))); }
    this.restT = this.held > DOWN.rest ? this.restT + dt : Math.max(0, this.restT - dt);
    if (this.restT < DOWN.hold && this.t < DOWN.max) return;
    this.on = 0; this.calm = DOWN.calm; const v = V(); cg.center(v); for (const p of H) g.release(p, 'put');
    for (const q of cg.parts) { const a = q.body.linvel(), w = q.body.angvel(); q.body.setLinvel({ x: a.x * 0.3, y: Math.min(0, a.y) * 0.4, z: a.z * 0.3 }, true); q.body.setAngvel({ x: w.x * 0.3, y: w.y * 0.3, z: w.z * 0.3 }, true); }
    g.emit({ t: 'put', who: H.map((p) => p.idx), pos: v, dur: this.t });
  }
  // 바닥이 물건 무게의 얼마를 받치고 있나 (위로 미는 충격량 / 무게)
  feel(jy, dt) { const cg = this.g.cargo, k = jy / (cg.mass * cg.gScale * GRAV * dt); this.held = (this.held || 0) + (Math.min(2, Math.max(0, k)) - (this.held || 0)) * Math.min(1, dt * 30); }
  // 내리는 동안 손목으로 물건을 바로 세운다. 많이 누운 물건은 누운 채로 둔다
  level(p, dt) { if (p.lower === null || !this.on || p.grips[0].owner.part !== this.g.cargo.root) return; _u.copy(UP).applyQuaternion(p.relQ); if (_u.y < 0.75) return; _q.setFromUnitVectors(_u, UP).multiply(p.relQ); p.relQ.slerp(_q, 1 - Math.exp(-dt * 7)); }
}
