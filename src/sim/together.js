// 함께 있기: 화면은 하나뿐이라, 누구를 따라갈지와 멀리 처진 친구를 어떻게 데려올지를 여기서 정한다.
// 처진 친구는 비눗방울에 담겨 둥실 날아온다. 디딜 자리가 없으면 위에서 기다리고, 스스로 뛰면 그 자리에서 터진다.
import { GR } from './groups.js';
import { V, clamp, wrapPi } from './mathx.js';

export const TOGETHER = {
  leash: 10,    // 앞장선 사람과 이만큼(m) 넘게 벌어진 채로
  wait: 1.4,    // 이만큼(초) 지나면 방울에 담긴다
  fast: 14,     // 날아오는 빠르기 (m/s)
  high: 2.3,    // 친구 머리 위로 뜨는 높이
  look: 0.2,    // 내려앉을 자리를 다시 찾는 간격 (초)
};
const _t = V(), _u = V();

export class Together {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.lead = 0; this.rides = this.g.players.map(() => 0); this.away = this.g.players.map(() => 0); for (const p of this.g.players) p.bub = null; }
  here(p) { return p.state !== 'gone' && p.state !== 'bubble'; }
  // 벌어진 거리. 길 따라 잰 거리가 곧장 잰 거리보다 길면 모퉁이를 돈 것이라 서로 안 보인다. 그 차이만큼 더 멀게 친다
  gap(p, q) { const d = p.pos.distanceTo(q.pos), l = Math.abs((p.s ?? 0) - (q.s ?? 0)); return Math.max(d, l + Math.max(0, l - d)); }
  soon(p) { return clamp((this.away[p.idx] || 0) / TOGETHER.wait, 0, 1); } // 곧 담긴다는 예고 (0~1). 거품이 발밑부터 부글부글 올라온다
  leader() { return this.g.players.find((p) => p.idx === this.lead); }

  // 앞장선 사람 = 물건을 든 사람, 없으면 물건에 가까운 사람. 둘이 비슷하면 바꾸지 않는다
  _pick(c) {
    const P = this.g.players.filter((p) => this.here(p)); if (!P.length) return;
    const far = (p) => (p.grips ? 0 : p.pos.distanceTo(c)), now = P.find((p) => p.idx === this.lead), best = P.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (!now || far(best) + 2.5 < far(now)) this.lead = best.idx;
  }

  step(dt) {
    const g = this.g, cg = g.cargo;
    if (g.phase !== 'carry' || !cg) { for (const p of g.players) if (p.bub) this.pop(p); return; }
    this._pick(cg.center(_t)); const L = this.leader(); if (g.players.length < 2 || !L) return;
    g.players.forEach((p, i) => {
      if (p.bub) return this._ride(p, L, dt);
      const far = p !== L && this.here(p) && !p.grips && this.here(L) && this.gap(p, L) > TOGETHER.leash;
      this.away[i] = far ? this.away[i] + dt : Math.max(0, this.away[i] - dt * 2);
      if (this.away[i] > TOGETHER.wait) this.wrap(p);
    });
  }

  // 방울에 담는다
  wrap(p) {
    const g = this.g; if (p.bub) return; g.release(p, 'fall', 'fell'); this.away[p.idx] = 0; this.rides[p.idx]++;
    p.state = 'bubble'; p.stateT = 0; p.wedge = null; p.grounded = false; p.stretch = p.stretchT = p.jumpBuf = 0; p.act = null; p.bub = { t: 0, look: 0, spot: null, hold: p.input.jump };
    p.body.lockRotations(true, true); p.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true); p.body.setGravityScale(0, true); p.col.setCollisionGroups(GR.none); g.emit({ t: 'bubble', p: p.idx, pos: p.pos.clone() });
  }
  // 톡
  pop(p) {
    if (!p.bub) return; p.bub = null; p.state = 'walk'; p.stateT = 0; p.lastJumpPress = true; p.lastKnock = this.g.time - 0.6; /* 내리자마자 얻어맞지는 않게 0.8초 봐준다 */ p.body.setGravityScale(1, true); p.col.setCollisionGroups(GR.player);
    const v = p.body.linvel(); p.body.setLinvel({ x: clamp(v.x, -2, 2), y: clamp(v.y, -1.5, 0.8), z: clamp(v.z, -2, 2) }, true); this.g.emit({ t: 'bubblePop', p: p.idx, pos: p.pos.clone() });
  }

  _ride(p, L, dt) {
    const g = this.g, b = p.bub, T = TOGETHER; b.t += dt; b.look -= dt;
    if (!p.input.jump) b.hold = false; else if (!b.hold) b.quit = true; // 담기자마자 누른 것도 기억한다
    if (b.quit && b.t > 0.4) return this.pop(p); // 직접 터뜨리면 그 자리에서 떨어진다
    // 먼저 친구 머리 위로, 가까워지면 내려앉을 자리로
    if (this.here(L)) _t.set(L.pos.x, L.pos.y + T.high, L.pos.z); else g.cargo.center(_t).add(_u.set(0, T.high, 0));
    const near = Math.hypot(_t.x - p.pos.x, _t.z - p.pos.z) < 5; if (near && b.look <= 0) { b.look = T.look; b.spot = this._spot(p, L); }
    if (near && b.spot) { const s = b.spot, h = Math.hypot(s.x - p.pos.x, s.z - p.pos.z); _t.set(s.x, s.y + (h < 0.7 ? 0.9 : Math.min(T.high, 1.2 + h)), s.z); if (h < 0.5 && b.t > 0.7 && p.pos.y - s.y < 1.45) return this.pop(p); }
    else if (!near) _t.y = Math.max(_t.y, Math.min(p.pos.y + 3, _t.y + 4)); // 멀리서는 지붕 위로 넘어온다
    _u.copy(_t).sub(p.pos); const d = _u.length(), sp = Math.min(T.fast, d * 3.2 + 0.4) * clamp(b.t / 0.5, 0, 1), v = p.body.linvel(), k = 1 - Math.exp(-dt * 6); if (d > 1e-3) _u.multiplyScalar(sp / d);
    _u.y += Math.sin(g.time * 3 + p.idx) * 0.25; p.body.setLinvel({ x: v.x + (_u.x - v.x) * k, y: v.y + (_u.y - v.y) * k, z: v.z + (_u.z - v.z) * k }, true);
    // 안에서 데굴데굴 구른다. 내릴 때가 되면 바로 선다
    const w = near && b.spot ? 0 : 1; b.roll = (b.roll || 0) + ((w ? 2.4 : 0) - (w ? 0 : wrapPi(b.roll || 0) * 7)) * dt; p.yaw = wrapPi(p.yaw + (w ? 0.9 * dt : clamp(wrapPi(Math.atan2(L.pos.x - p.pos.x, L.pos.z - p.pos.z) - p.yaw), -5 * dt, 5 * dt)));
    p.tilt.setFromAxisAngle(_u.set(Math.cos(p.yaw), 0, -Math.sin(p.yaw)), b.roll);
  }

  // 친구 둘레의 길 위에서, 비어 있고 디딜 수 있는 곳. 뒤쪽부터 찾는다
  _spot(p, L) {
    const g = this.g, lv = g.lv, c = g.cargo.center(V()), m = this.here(L) ? L.pos : c, s0 = lv.project(m.x, m.z).s, busy = g.players.filter((q) => q !== p && this.here(q));
    for (const d of [-1.6, -2.4, 1.6, 2.4, -3.2, 3.2, -4]) for (const l of [0, 0.8, -0.8]) {
      const a = lv.at(s0 + d, {}), x = a.x - a.tz * l, z = a.z + a.tx * l; if (s0 + d < 0 || s0 + d > lv.len) continue;
      if (Math.hypot(c.x - x, c.z - z) < 1.7 || busy.some((q) => Math.hypot(q.pos.x - x, q.pos.z - z) < 0.95)) continue;
      const y = this._floor(x, a.y, z); if (y !== null) return { x, y, z };
    }
    return null;
  }
  // 발밑 다섯 군데 가운데 네 군데가 단단하면 디딜 만하다 (널빤지 틈은 봐준다)
  _floor(x, y, z) {
    const g = this.g; let n = 0, top = null;
    for (const [i, j] of [[0, 0], [0.28, 0], [-0.28, 0], [0, 0.28], [0, -0.28]]) {
      const h = g.world.castRay(new g.R.Ray({ x: x + i, y: y + 1.6, z: z + j }, { x: 0, y: -1, z: 0 }), 2.6, true, undefined, GR.viewRay);
      if (h && Math.abs(1.6 - h.timeOfImpact) < 0.95) { n++; top = Math.max(top ?? -1e9, y + 1.6 - h.timeOfImpact); }
    }
    return n >= 4 ? top : null;
  }
}
