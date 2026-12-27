// 부사 버릇의 뼈대. 버릇마다 필요한 순간만 골라 채운다 (manner.js, poise.js)
import { P } from './player.js';
export class Manner {
  constructor(g) { this.g = g; this.on = 0; }
  get cg() { return this.g.cargo; }
  live() { return this.g.phase === 'carry' && !!this.cg?.touched; }
  get how() { return null; } // 지금 손을 놓치거나 떨어지면 영수증에 적을 까닭
  get blame() { return this.how || (this.g.time - (this.howT ?? -9) < 1.4 ? this.howWas : null); } // 버릇이 막 끝난 뒤에 떨어져도 그 버릇 탓이다
  mark() { const h = this.how; if (h) { this.howWas = h; this.howT = this.g.time; } }
  walk() { return 1; }       // 든 사람 걸음 배수
  get slack() { return 0; }  // 버릇 때문에 팔이 끌려가는 동안에는 이만큼 더 늘어나도 안 놓친다
  tough() { return 0; }      // 버릇 때문에 바닥에 닿는 것까지는 받쳐 준다 (dir: 부딪힌 방향)
  least() { return 0; }      // 버릇으로 부딪혔으면 적어도 이만큼은 센 것으로 친다
  most() { return 99; }      // 버릇 때문에 다치는 것은 한 번에 이만큼까지만
  tick() {}                  // 1/60초마다
  sub() {}                   // 물리 서브스텝마다 (손힘을 준 다음)
  released() {}              // 누가 손을 놓았다
  impact() {}                // 물건이 어디 부딪혔다
  flop() {}                  // 팔딱 튀었다
  jumped() {}                // 든 사람이 뛰었다
  landed() {}                // 든 채로 뛰었다가 내려앉았다
  slick() { return 0; }      // 버릇 때문에 이 사람 발밑이 미끄러우면 발이 버티는 힘

  // 든 사람들이 함께 어떻게 움직이고 있나. k: 제 걸음에 견준 빠르기, x·z: 가는 방향, w: 키를 미는 세기, wx·wz: 미는 방향
  moving() {
    const m = this._m ||= {}, H = this.g.players.filter((p) => p.grips), n = H.length || 1; let vx = 0, vz = 0, wx = 0, wz = 0, sp = 0, ground = true, blown = false;
    for (const p of H) { vx += (p.vel.x - p.groundVel.x) / n; vz += (p.vel.z - p.groundVel.z) / n; wx += p.wishX / n; wz += p.wishZ / n; sp += P.walk * p.speedK / n; if (!p.grounded || p.wedge || p.inHole) ground = false; if (p.blown > 0) blown = true; }
    const v = Math.hypot(vx, vz), w = Math.hypot(wx, wz); m.k = v / (sp || 1); m.x = v > 0.05 ? vx / v : 0; m.z = v > 0.05 ? vz / v : 0; m.w = w; m.wx = w > 0.05 ? wx / w : 0; m.wz = w > 0.05 ? wz / w : 0; m.ground = ground; m.blown = blown; return m;
  }
}
