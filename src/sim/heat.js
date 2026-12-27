// 뜨거운 물건: 들고 있으면 손이 달아오르고, 다 달아오르면 앗 뜨거 하고 놓친다. 달아오를수록 발걸음이 종종거린다.
//   요령: 놓치기 전에 멈춰 서서 내려놓고 손을 식힌다. 둘이면 번갈아 손을 뗀다
//   땅에 놓아두면 물건도 식어서 한동안 덜 뜨겁다. 눈밭에서 제일 잘 식고 사막에서는 거의 안 식는다 (동네마다 chill)
import { V, clamp } from './mathx.js';

export const HEAT = {
  span: [4.4, 4.8, 0.6], // 쉬지 않고 드는 시간(초) = 4.4 + 4.8 / 세기^0.6. 살짝 11.7초, 꽤 9.2초, 미친 듯이 7.2초
  rest: 1.3,    // 다 달아오른 손이 식는 시간 (초)
  hurry: 0.22,  // 다 달아올랐을 때 걸음이 이만큼 빨라진다
  from: 0.45,   // 여기부터 종종거리고 손을 옴짝거린다
  burn: 0.9,    // 놓치고 나서 이만큼(초) 못 잡는다
  wind: 0.45,   // 바람을 맞거나 탈것을 타고 가는 동안에는 이만큼만 달아오른다
  cool: 0.62,   // 다 식은 물건은 이만큼 덜 뜨겁다
  warm: 12,     // 식은 물건이 도로 달아오르는 시간 (초)
};

export class Heat {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.cool = 0; this.down = false; for (const p of this.g.players) p.heat = 0; }
  get on() { return this.g.cargo?.adj === 'hot'; }
  // 지금 이 물건을 찬 손으로 쉬지 않고 몇 초 들 수 있나
  get span() { const [a, b, k] = HEAT.span; return (a + b / Math.pow(this.g.cargo.s, k)) / (1 - HEAT.cool * this.cool); }
  antsy(p) { return clamp((p.heat - HEAT.from) / (1 - HEAT.from), 0, 1); } // 얼마나 안절부절못하나 (0~1)

  breeze(p) { const g = this.g, r = g.ride; return !!g.wind?.blows(p.pos) || (r?.st === 'go' && r.on(p.pos.x, p.pos.y - 0.9, p.pos.z, 0.3)); }

  step(dt) {
    const g = this.g, on = this.on && g.phase === 'carry', rest = on && !g.holders && g.cargo.touched && (g.setdown.held || 0) > 0.5;
    this.quiet = Math.max(0, (this.quiet || 0) - dt); if (rest && !this.down && !this.quiet) { this.quiet = 1; g.emit({ t: 'sizzle', pos: g.cargo.center(V()), k: g.lv.chill ?? 0.4 }); } this.down = rest;
    this.cool = clamp(this.cool + (rest ? dt * (g.lv.chill ?? 0.4) : -dt / HEAT.warm), 0, 1);
    for (const p of g.players) {
      if (!on || !p.grips) { p.heat = Math.max(0, p.heat - dt / HEAT.rest); continue; }
      if (g.padT > 0) continue; // 도착 발판 위에서는 봐준다
      p.heat = Math.min(1, p.heat + dt / this.span * (this.breeze(p) ? HEAT.wind : 1));
      if (p.heat >= 1) { const pos = p.gripCenter.clone(); g.release(p, 'slip', 'hot'); p.grabCd = HEAT.burn; g.emit({ t: 'burn', p: p.idx, pos }); }
    }
  }
}
