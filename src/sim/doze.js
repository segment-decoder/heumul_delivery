// 졸고 있는 물건: 꾸벅꾸벅 조는 동안에는 마음대로 옮길 수 있다. 푹 잠들면 그 자리에 내려앉아 꿈쩍도 안 하고, 조금 뒤 화들짝 깬다.
//   요령: 잠들어도 되는 자리까지 서두르거나, 그 틈에 손힘을 되찾는다. 조는 동안 콩 뛰면 깨서 한참 말똥말똥하다. 한번 잠들면 무엇을 해도 안 깬다
//   장애물이 지나는 자리, 무너지거나 움직이는 바닥 위에서는 잠들지 않고 꾸벅이기만 한다 (어려워도 못 나르지는 않게)
import { V, clamp } from './mathx.js';
import { P } from './player.js';

const at = ([a, b], s) => Math.max(0.2, a + b * s);
export const DOZE = {
  awake: [5.2, -1.0],    // 말똥말똥한 시간 (초): 살짝 4.7, 꽤 4.2, 미친 듯이 2.7. 흔들어 깨우면 thanks만큼 더 오래
  nod: [2.8, -0.35],     // 꾸벅거리다 푹 잠들기까지: 살짝 2.6, 꽤 2.4, 미친 듯이 1.9
  pace: { sloth: 1.3, fridge: 1.15, giraffe: 1.05, cake: 0.95, fish: 0.88, glass: 0.8 }, // 물건마다 꾸벅이는 빠르기 (시간 배): 나무늘보는 느릿느릿, 유리잔은 꼴딱꼴딱
  sleep: [0.9, 0.75],    // 박혀 있는 시간: 살짝 1.3, 꽤 1.7, 미친 듯이 2.8
  jolt: 0.45, thanks: 2, hop: [0.9, 0.35], // 깰 때 톡 튀어 오르는 빠르기 (m/s)
  sink: 1.7, rest: 0.55, // 잠들며 내려앉는 빠르기 (m/s), 자는 물건을 붙든 채로도 손힘이 이만큼은 돌아온다 (배)
  leash: 1.12,           // 박힌 물건을 쥔 채로는 이만큼(m) 넘게 못 간다
  limp: 0.05, bow: 0.40, // 푹 잠들면 목과 팔다리가 이만큼 힘을 빼고, 긴 목은 마디마다 이만큼(rad) 숙인다
};
const NODS = [[0, 0.24, 0.55], [0.31, 0.53, 0.72], [0.60, 0.80, 0.88], [0.87, 1, 1]]; // 꾸벅, 꾸벅, 꾸벅, 푹 (숙이기 시작, 다 숙인 때, 깊이). 다 숙이면 번쩍 고개를 든다

export class Doze {
  constructor(g) { this.g = g; this.dir = V(1, 0, 0); this.stuck = null; this.reset(); }
  // mode: awake 말똥 / nod 꾸벅꾸벅 / sleep 쿨쿨 / jolt 화들짝. k: 얼마나 깊이 잠들었나 (0~1). stuck: 땅에 박아 둔 몸
  reset() { this.free(); this.mode = 'awake'; this.t = 0; this.k = 0; this.n = 0; this.wait = 2.2; this.air = this.bed = false; }
  get on() { return this.g.cargo?.adj === 'dozing'; }
  get restK() { return DOZE.rest; }
  get fast() { return this.on && this.mode === 'sleep'; } // 잠들어서 안 움직인다
  set(mode, by) { this.mode = mode; this.t = 0; if (mode === 'jolt') this.g.emit({ t: 'wake', by }); if (mode === 'sleep') this.g.emit({ t: 'sleep' }); }

  // 박는다 / 푼다
  pin() { const b = this.g.cargo.root.body; b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b.lockTranslations(true, true); b.lockRotations(true, true); this.stuck = b; this.g.emit({ t: 'pin', pos: this.g.cargo.center(V()) }); }
  free() { const b = this.stuck; this.stuck = null; if (b && this.g.cargo?.root?.body === b) { b.lockTranslations(false, true); b.lockRotations(false, true); } }

  // 어느 쪽으로 숙일까: 놓여 있으면 제 앞으로, 들고 있으면 든 사람 어깨 쪽으로, 둘이 마주 들었으면 둘 사이 옆으로. 옆은 번갈아 바뀐다
  aim(H) {
    const s = this.n++ % 2 ? -1 : 1, [p, q] = H; let fx, fz, front = 0.94, side = 0.35;
    if (!p) { const r = this.g.cargo.root.body.rotation(); fx = 2 * (r.x * r.z + r.w * r.y); fz = 1 - 2 * (r.x * r.x + r.y * r.y); const l = Math.hypot(fx, fz); if (l < 0.3) { fx = 0; fz = 1; } else { fx /= l; fz /= l; } }
    else if (q) { fx = q.pos.x - p.pos.x; fz = q.pos.z - p.pos.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; front = 0; side = 1; }
    else { fx = -Math.sin(p.yaw); fz = -Math.cos(p.yaw); front = 0.5; side = 0.87; }
    this.dir.set(fx * front + fz * s * side, 0, fz * front - fx * s * side);
  }
  // 콩 뛰기나 영차로 흔들렸나
  shaken(H) { const up = H.some((p) => (!p.grounded && p.vel.y > 1.2) || p.heave > 0.3), hit = up && !this.air; this.air = up; return hit; }
  // 여기서 잠들어도 되나: 가만히 있는 바닥 위이고, 장애물이 지나는 자리가 아니다
  ok(c) {
    const g = this.g, h = g.flee.floor(c.x, c.y, c.z, 0, 0, 0, 2.6); if (!h || !h.collider.parent()?.isFixed() || g.hazOf.has(h.collider.handle) || g.iceCols.has(h.collider.handle)) return false;
    return !g.busy(g.cargoS ?? 0, 0.6) && !g.players.some((p) => p.grips && (!p.grounded || p.wedge || p.inHole));
  }

  step(dt) {
    const g = this.g, cg = g.cargo, s = cg.s, H = g.players.filter((p) => p.grips), c = cg.root.body.worldCom(); this.t += dt;
    if (g.phase !== 'carry') { this.free(); this.mode = 'awake'; this.t = 0; this.k *= Math.exp(-dt * 6); this.droop(cg); return; }
    const bed = !H.length && cg.touched && (Math.hypot(c.x - g.pad.x, c.z - g.pad.z) < 1.9 || g.padT > 0), hit = this.shaken(H); this.bed = bed;
    let to = 0, r = 9;
    if (this.mode === 'awake') { if (this.t > (bed ? 0.4 : this.wait)) { this.aim(H); this.set('nod'); } }
    else if (this.mode === 'nod') {
      const T = at(DOZE.nod, s) * (DOZE.pace[g.combo?.noun.id] || 1), x = this.t / T; for (const [a, b, d] of NODS) if (x >= a) to = x < b ? d * ((x - a) / (b - a)) ** 1.4 : 0.05; // 스르르 내려가다 번쩍 든다
      r = to > 0.05 ? 18 : 30; if (hit && this.k > 0.12) { this.wait = at(DOZE.awake, s) + DOZE.thanks; this.set('jolt', 'shake'); } else if (x >= 1) { if (this.ok(c)) { to = 1; this.set('sleep'); } else { this.aim(H); this.t = T * 0.31; } }
    } else if (this.mode === 'sleep') { to = 1; if (!bed && this.t > at(DOZE.sleep, s)) { this.wait = at(DOZE.awake, s); this.free(); const v = at(DOZE.hop, s); for (const q of cg.parts) q.body.applyImpulse({ x: 0, y: v * q.m, z: 0 }, true); this.set('jolt', 'self'); } }
    else if (this.t > DOZE.jolt) this.set('awake');
    if (this.mode === 'jolt') r = 22; this.k += (to - this.k) * (1 - Math.exp(-dt * r)); this.droop(cg);
  }
  droop(cg) { cg.limp = DOZE.limp * this.k; cg.bow = DOZE.bow * this.k; }
  // 서브스텝마다: 잠들면 그 자리에 조용히 내려앉고, 닿으면 박힌다
  sub(dt) {
    if (!this.fast || this.stuck || this.g.phase !== 'carry') return; const g = this.g, cg = g.cargo, k = Math.exp(-dt * 14);
    for (const q of cg.parts) { const v = q.body.linvel(); q.body.setLinvel({ x: v.x * k, y: clamp(v.y, -DOZE.sink, 0), z: v.z * k }, true); }
    g.softT = g.time; if ((cg.floorT === g.time && this.t > 0.12) || this.t > 0.7) this.pin();
  }
  // 박힌 물건을 쥐고 있으면 팔 길이까지만 갈 수 있다. (x, z): 가려는 빠르기
  leash(p, x, z) {
    if (!this.fast || !p.grips) return [x, z]; const dx = p.pos.x - p.gripCenter.x, dz = p.pos.z - p.gripCenter.z, d = Math.hypot(dx, dz) || 1, o = (x * dx + z * dz) / d; if (o <= 0) return [x, z];
    const cut = o * clamp((d - (DOZE.leash - 0.35)) / 0.35, 0, 1) + clamp((d - DOZE.leash) * 6, 0, P.walk); return [x - dx / d * cut, z - dz / d * cut];
  }
}
