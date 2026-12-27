// 꾸벅꾸벅 조는 물건: 스르르 숙였다 번쩍 들기를 세 번, 그러다 푹 잠들고, 조금 뒤 화들짝 깬다. 잠든 아이처럼 축 늘어져 무겁고, 든 사람 어깨에 기대 온다.
//   요령: 콩 뛰거나 영차 하고 흔들면 깬다. 그냥 두면 제풀에 화들짝 깨면서 손에서 튄다
//   발판에 내려놓으면 그대로 쿨쿨 자고, 디딜 바닥이 없는 쪽으로는 끌고 가지 않는다 (어려워도 못 나르지는 않게)
import { V, clamp } from './mathx.js';

const at = ([a, b], s) => Math.max(0.2, a + b * s);
export const DOZE = {
  awake: [2.3, -0.5],    // 말똥말똥한 시간 (초): 살짝 2.1, 꽤 1.8, 미친 듯이 1.1. 흔들어 깨우면 thanks만큼 더 오래
  nod: [2.7, -0.3],      // 꾸벅거리다 푹 잠들기까지: 살짝 2.6, 꽤 2.4, 미친 듯이 2.0
  pace: { sloth: 1.3, fridge: 1.15, giraffe: 1.05, cake: 0.95, fish: 0.88, glass: 0.78 }, // 물건마다 꾸벅이는 빠르기 (시간 배): 나무늘보는 느릿느릿, 유리잔은 꼴딱꼴딱
  sleep: [0.7, 0.45],    // 잠들어 있는 시간: 살짝 0.9, 꽤 1.2, 미친 듯이 1.8
  jolt: 0.45, thanks: 1.2,
  weight: [0.15, 0.40],  // 푹 잠들면 이만큼 더 무겁다: 살짝 1.35배, 꽤 1.55배, 미친 듯이 2.15배
  pull: [0.28, 0.26],    // 기운 쪽으로 든 사람을 끄는 빠르기 (m/s): 살짝 0.4, 꽤 0.55, 미친 듯이 0.9
  duo: 0.6, drop: 0.16,  // 둘이 들면 이만큼만 끌린다, 푹 잠들면 손이 이만큼(m) 처진다
  kick: [0.7, 0.5], loose: 0.2, // 제풀에 깰 때 튀어 오르는 빠르기 (m/s), 걷고 있었으면 손이 헐거워지는 정도 (세기 배)
  limp: 0.05, bow: 0.40, // 푹 잠들면 목과 팔다리가 이만큼 힘을 빼고, 긴 목은 마디마다 이만큼(rad) 숙인다
};
const NODS = [[0, 0.24, 0.55], [0.31, 0.53, 0.72], [0.60, 0.80, 0.88], [0.87, 1, 1]]; // 꾸벅, 꾸벅, 꾸벅, 푹 (숙이기 시작, 다 숙인 때, 깊이). 다 숙이면 번쩍 고개를 든다

export class Doze {
  constructor(g) { this.g = g; this.dir = V(1, 0, 0); this.reset(); }
  // mode: awake 말똥 / nod 꾸벅꾸벅 / sleep 쿨쿨 / jolt 화들짝. k: 얼마나 깊이 잠들었나 (0~1)
  reset() { this.mode = 'awake'; this.t = 0; this.k = 0; this.n = 0; this.wait = 0.5; this.w = 1; this.air = false; }
  get on() { return this.g.cargo?.adj === 'dozing'; }
  set(mode, by) { this.mode = mode; this.t = 0; if (mode === 'jolt') this.g.emit({ t: 'wake', by }); }

  // 어느 쪽으로 숙일까: 놓여 있으면 제 앞으로, 들고 있으면 든 사람 어깨 쪽으로, 둘이 마주 들었으면 둘 사이 옆으로. 옆은 번갈아 바뀐다
  aim(H) {
    const s = this.n++ % 2 ? -1 : 1, [p, q] = H; let fx, fz, front = 0.94, side = 0.35;
    if (!p) { const r = this.g.cargo.root.body.rotation(); fx = 2 * (r.x * r.z + r.w * r.y); fz = 1 - 2 * (r.x * r.x + r.y * r.y); const l = Math.hypot(fx, fz); if (l < 0.3) { fx = 0; fz = 1; } else { fx /= l; fz /= l; } }
    else if (q) { fx = q.pos.x - p.pos.x; fz = q.pos.z - p.pos.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; front = 0; side = 1; }
    else { fx = -Math.sin(p.yaw); fz = -Math.cos(p.yaw); front = 0.5; side = 0.87; }
    this.dir.set(fx * front + fz * s * side, 0, fz * front - fx * s * side);
  }
  // 콩 뛰기나 영차로 흔들렸나
  shaken(H) { const up = H.some((p) => !p.grounded && p.vel.y > 1.2 || p.heave > 0.3), hit = up && !this.air; this.air = up; return hit; }

  step(dt) {
    const g = this.g, cg = g.cargo, s = cg.s, H = g.players.filter((p) => p.grips), c = cg.root.body.worldCom(); this.t += dt;
    if (g.phase !== 'carry') { this.k *= Math.exp(-dt * 6); this.weigh(cg); return; }
    const bed = !H.length && (Math.hypot(c.x - g.pad.x, c.z - g.pad.z) < 1.9 || g.padT > 0), put = H.some((p) => p.lower !== null), hit = this.shaken(H); this.bed = bed;
    let to = 0, r = 9;
    if (bed) { this.mode = 'sleep'; this.t = 0; to = 1; r = 3; } // 다 왔으니 편히 잔다
    else if (put) { this.mode = 'awake'; this.t = 0; this.wait = 0.6; }
    else if (this.mode === 'awake') { if (this.t > this.wait) { this.aim(H); this.set('nod'); } }
    else if (hit && this.k > 0.12) { this.wait = at(DOZE.awake, s) + DOZE.thanks; this.set('jolt', 'shake'); }
    else if (this.mode === 'nod') {
      const x = this.t / (at(DOZE.nod, s) * (DOZE.pace[g.combo?.noun.id] || 1)); for (const [a, b, d] of NODS) if (x >= a) to = x < b ? d * ((x - a) / (b - a)) ** 1.4 : 0.05; // 스르르 내려가다 번쩍 든다
      r = to > 0.05 ? 18 : 30; if (x >= 1) { to = 1; this.set('sleep'); }
    } else if (this.mode === 'sleep') { to = 1; if (this.t > at(DOZE.sleep, s) * (H.length ? 1 : 1.8)) { this.wait = at(DOZE.awake, s); this.start(H); this.set('jolt', 'self'); } }
    else if (this.t > DOZE.jolt) this.set('awake');
    if (this.mode === 'jolt') r = 22; this.k += (to - this.k) * (1 - Math.exp(-dt * r)); this.weigh(cg);
    if (H.length) for (const p of H) { // 기운 쪽으로 쏠린다
      const v = g.flee.brace(p, this.dir.x, this.dir.z, p.grounded && !p.wedge && !p.inHole && p.lower === null ? at(DOZE.pull, s) * this.k * (H.length > 1 ? DOZE.duo : 1) : 0);
      if (v > 0.1) g.cause.hit(p.idx, 'doze', this.dir.x, this.dir.z); p.swingX = this.dir.x * v; p.swingZ = this.dir.z * v;
    }
  }
  weigh(cg) { const w = 1 + at(DOZE.weight, cg.s) * this.k; cg.limp = DOZE.limp * this.k; cg.bow = DOZE.bow * this.k; if (Math.abs(w - this.w) < 0.01 && w > 1.01) return; if (w === this.w) return; this.w = cg.gScale = w; for (const p of cg.parts) p.body.setGravityScale(w, true); }
  // 제풀에 화들짝: 물건이 톡 튀어 오르고, 걷고 있던 손이 헐거워진다
  start(H) {
    const cg = this.g.cargo, v = at(DOZE.kick, cg.s) * (H.length ? 1 : 0.8); for (const q of cg.parts) q.body.applyImpulse({ x: 0, y: v * q.m, z: 0 }, true);
    for (const p of H) p.shake('wake', DOZE.loose * cg.s * Math.min(1, Math.hypot(p.vel.x - p.groundVel.x, p.vel.z - p.groundVel.z) / 2));
  }
  reach(t) { if (this.on) t.y -= DOZE.drop * clamp(this.k, 0, 1); }
}
