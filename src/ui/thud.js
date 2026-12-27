// "담에 쿵!": 든 물건이 어디에 부딪혀 금이 갔는지, 그 자리에서 잠깐 알려 준다.
// 벽의 이름표(sim/kit.js가 붙인 tag)와 장애물 이름을 사람 말로 바꾸는 표도 여기 있다. 영수증(reasons.js)도 같은 말을 쓴다.
import { withJosa } from './josa.js';

const NAME = {
  wall: '벽', lintel: '문틀', curb: '담', house: '집 벽', stair: '계단', cliff: '절벽', rock: '바위', bank: '눈 담', cushion: '눈 더미', rail: '난간', stall: '좌판', off: '비탈',
  gate: '대문', bridge: '다리', gondola: '곤돌라', lift: '승강기', crumble: '돌다리', belt: '벨트', bike: '오토바이', swing: '간판', ball: '눈덩이', stomp: '돌머리', twister: '회오리',
};
// 무엇에 부딪혔나. 바닥으로 깔린 것의 옆면에 걸렸으면 턱이다
export const wallName = (what, how) => (how === 'floor' ? (what === 'stair' ? '계단' : '바닥') : NAME[what] || '턱');

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SHOW = 1.05, POP = 0.1, SETTLE = 0.24, FADE = 0.3, // 떠 있는 시간, 톡 튀어나오는 데, 제 크기로 돌아오는 데, 사라지는 데 (초)
  LEAST = 3, CAP = 30, // 이보다 적게 깎이면 안 띄운다, 이만큼 깎이면 글자가 제일 크다
  AWAY = 0.7, GAP = 6, STEP = 6, // 글자를 벽 쪽으로 미는 만큼 (m), 물건과 띄우는 틈 (px), 비킬 자리를 찾는 걸음 (px)
  TIP = 3.2, AGAIN = 2.5; // 요령을 보여 주는 시간 (초), 이 안에 같은 데 또 박으면 "또"가 붙는다 (초)

export class Thud {
  constructor(app) { this.app = app; this.t = 0; this.told = 0; this.tipT = -9; this.last = { t: -9 }; }
  // e: sim의 crack
  hit(e) {
    if (e.dmg < LEAST || !e.how || e.hp <= 0) return; // 박살 난 순간은 다른 연출이 맡는다
    const el = this.app.ui.thud, t = this.app.game.time, name = wallName(e.what, e.how), again = this.last.name === name && t >= this.last.t && t - this.last.t < AGAIN;
    this.last = { name, t }; this.t = SHOW; this.side = -(this.side || 1); this.out = null;
    this.pos = e.pos.clone(); if (e.dir) this.pos.addScaledVector(e.dir, -AWAY);
    if (e.how === 'swing' && this.told < 2) { this.told++; this.tipT = t; this.tipOf = name; }
    el.textContent = `${name}에 ${again ? '또 ' : ''}쿵!`; el.style.setProperty('--big', Math.min(1, e.dmg / CAP).toFixed(2));
  }
  // 돌아서다가 박았을 때만, 처음 두 번 알려 주는 요령
  get tip() { const t = this.app.game.time - this.tipT; return t >= 0 && t < TIP ? `${withJosa(this.tipOf, '과')} 거리를 두고 돌아요` : ''; }
  off() { if (this.t) { this.t = 0; this.app.ui.thud.style.opacity = 0; } }
  // 글자가 가리면 안 되는 화면 자리들: 물건 겉면, 든 사람, 체력 막대
  busy() {
    const { game: g, world: w, hpAt } = this.app, at = (p) => { const a = w.project(p, {}); return [a.x, a.y]; }, u = w.stage.h / 100, L = w.cargo.scars.spots(w.cargo.M, at);
    for (const p of g.players) if (p.state !== 'gone') {
      const [x0, y0] = at({ x: p.pos.x, y: p.pos.y - 0.8, z: p.pos.z }), [x1, y1] = at({ x: p.pos.x, y: p.pos.y + 0.6, z: p.pos.z }), r = Math.abs(y0 - y1) * 0.24; // 발끝, 정수리, 몸통 반지름. 둘이면 머리 위 이름표까지
      for (const k of g.players.length > 1 ? [0.1, 0.5, 0.9, 1.25] : [0.1, 0.5, 0.9]) for (const d of [-r, r]) L.push([x0 + (x1 - x0) * k + d, y0 + (y1 - y0) * k]);
    }
    if (hpAt) for (const k of [-4, 0, 4]) L.push([hpAt[0] + k * u, hpAt[1] - u]);
    return L;
  }
  // 벽 쪽(dir)으로 얼마나 물러나야 글자(반너비 hw, 반높이 hh)가 아무것도 안 가리나
  clear(x, y, dir, hw, hh, L) { let d = 0; for (; d < 400; d += STEP) if (!L.some(([a, b]) => Math.abs(a - x - dir[0] * d) < hw + GAP && Math.abs(b - y - dir[1] * d) < hh + GAP)) break; return d; }
  tick(dt) {
    if (!this.t) return; const { game: g, world: w, ui } = this.app; if ((this.t -= dt) <= 0 || g.phase !== 'carry' || !w.cargo?.M) return this.off();
    const a = w.project(this.pos, this._a ||= {}); if (!a.on) return this.off();
    const el = ui.thud, hw = el.offsetWidth / 2, hh = el.offsetHeight / 2, L = this.busy();
    if (this.out === null) { const c = w.project(w.cargo.cur[0].p, {}), dx = a.x - c.x, dy = a.y - c.y, l = Math.hypot(dx, dy) || 1; this.dir = [dx / l, dy / l]; }
    const want = this.clear(a.x, a.y, this.dir, hw, hh, L); this.out = this.out === null ? want : this.out + (want - this.out) * Math.min(1, dt * 14);
    const k = SHOW - this.t, size = k < POP ? 0.3 + k / POP : k < SETTLE ? 1.3 - 0.3 * (k - POP) / (SETTLE - POP) : 1, gone = clamp(1 - this.t / FADE, 0, 1); // 톡 튀어나왔다가 자리 잡고, 조금 떠오르며 사라진다
    const edge = hw * Math.max(1, size) + 10, x = clamp(a.x + this.dir[0] * this.out, edge, w.stage.w - edge), y = clamp(a.y + this.dir[1] * this.out, w.stage.h * 0.2, w.stage.h * 0.84);
    el.style.opacity = 1 - gone; el.style.transform = `translate(${x.toFixed(1)}px,${(y - gone * 14).toFixed(1)}px) translate(-50%,-50%) rotate(${this.side * 5}deg) scale(${size.toFixed(3)})`;
  }
}
