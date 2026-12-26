// 두고 온 물건이 부르는 말풍선. 물건과 멀어지면 뜨고, 돌아갈 길을 셋 중 하나로 알려 준다.
//   here  물건이 보인다         → 물건 옆에 붙고 꼬리가 물건을 가리킨다
//   way   앞쪽 벽에 가렸다      → 거기로 가는 길에서 보이는 가장 먼 자리에 뜬다
//   edge  뒤(카메라 쪽)에 있다  → 온 길 쪽 가장자리에 붙고 화살표가 그쪽을 가리킨다
import * as T from '../../vendor/three.module.js';
import { GR } from '../sim/groups.js';
import { homeLine, lostLine } from './lines.js';

const V = (...a) => new T.Vector3(...a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SHOW = 7, HIDE = 5, NEXT = 10; // 뜨는 거리, 사라지는 거리, 이만큼 더 멀어질 때마다 대사가 바뀐다 (m)

export class Beckon {
  constructor(app) { this.app = app; this.on = false; this.n = -1; this.aim = { kind: 'edge', q: V() }; }
  off() { this.on = false; this.app.ui.callBack(null); return false; }

  tick() {
    const { game: g, world: w, ui } = this.app, p = g.together.leader(), c = g.phase === 'carry' && p && p.state !== 'gone' && w.cargo ? w.cargo.cur[0].p : null;
    if (!c) return this.off();
    const s0 = g.lv.project(p.pos.x, p.pos.z).s, ds = g.cargoS - s0, dist = Math.max(Math.abs(ds), p.pos.distanceTo(c));
    if (dist < (this.on ? HIDE : SHOW)) return this.off();
    if (!this.on || --this.look <= 0) { this.look = 6; this.find(p, c, s0, ds); }
    this.talk(dist);
    const o = this.place(p), at = this.at; this.on = true;
    if (!at) this.at = o; else { at.x += (o.x - at.x) * 0.2; at.y += (o.y - at.y) * 0.2; at.a += turn(o.a - at.a) * 0.2; }
    ui.callBack({ ...this.at, here: this.aim.kind === 'here', say: this.say, dist }); return true;
  }

  // 멀어질수록 다른 말을 하고, 돌아오기 시작하면 반긴다
  talk(dist) {
    const g = this.app.game, noun = g.combo.noun.id;
    if (!this.on) { this.at = null; this.far = dist; this.said = dist; this.home = false; this.say = lostLine(noun, ++this.n); return; }
    if (this.home) { this.far = Math.min(this.far, dist); if (dist > this.far + 3) { this.home = false; this.far = this.said = dist; this.say = lostLine(noun, ++this.n); } return; }
    this.far = Math.max(this.far, dist);
    if (dist < this.far - 3) { this.home = true; this.far = dist; this.say = homeLine(noun); } else if (dist > this.said + NEXT) { this.said = dist; this.say = lostLine(noun, ++this.n); }
  }

  sees(q) {
    const g = this.app.game, E = this.app.world.stage.cam.position, d = V().copy(q).sub(E), l = d.length(); d.divideScalar(l);
    return !g.world.castRay(new g.R.Ray({ x: E.x, y: E.y, z: E.z }, { x: d.x, y: d.y, z: d.z }), Math.max(0.1, l - 0.8), true, undefined, GR.viewRay);
  }
  // 무엇을 가리킬지
  find(p, c, s0, ds) {
    const { game: g, world: w } = this.app, A = this.aim, top = V(c.x, c.y + 0.6, c.z), inside = (q) => { const o = w.whereabouts(q, {}); return o.on && Math.abs(o.x) < 0.94 && o.y > -0.86 && o.y < 0.8; };
    if (inside(c) && (this.sees(top) || this.sees(c))) { A.kind = 'here'; A.q.copy(top); return; }
    let last = null; for (let d = 1.5; d < ds; d += 1.5) { const a = g.lv.at(s0 + d, {}), q = V(a.x, a.y + 0.7, a.z); if (!inside(q) || !this.sees(q)) break; last = d >= 4 ? q : null; }
    if (last) { A.kind = 'way'; A.q.copy(last); return; }
    const a = Math.abs(ds) > 3 ? g.lv.at(s0 + clamp(ds, -5, 5), {}) : c; A.kind = 'edge'; A.q.set(a.x, a.y + 0.4, a.z);
  }
  // 화면 어디에 놓을지. 사람 얼굴은 가리지 않는다
  place(p) {
    const { game: g, world: w, ui } = this.app, W = w.stage.w, H = w.stage.h, U = Math.min(H, W * (W / H <= 0.75 ? 1.75 : 1.35)) / 100, A = this.aim, half = ui.lostHalf(this.say) + 2 * U;
    const px = (q) => { const o = w.whereabouts(q, {}); return { x: (o.x + 1) * W / 2, y: (1 - o.y) * H / 2 }; }, fit = (o) => ({ x: clamp(o.x, half, W - half), y: clamp(o.y, 13 * U, H - 7 * U) });
    const heads = g.players.filter((q) => q.state !== 'gone').map((q) => { const a = px(V(q.pos.x, q.pos.y + 1, q.pos.z)), b = px(V(q.pos.x, q.pos.y - 0.9, q.pos.z)); return { x: a.x, top: a.y - 5 * U, bot: b.y, r: Math.max(3 * U, Math.abs(b.y - a.y) * 0.32) }; });
    const hides = (o) => heads.some((h) => Math.abs(o.x - h.x) < half + h.r && o.y + 3.4 * U > h.top && o.y - 3.4 * U < h.bot), me = px(p.pos), t = px(A.q);
    if (A.kind === 'edge') {
      const dx = t.x - me.x, dy = t.y - me.y, k = Math.min(dx ? ((dx > 0 ? W - 4 * U : 4 * U) - me.x) / dx : 9, dy ? ((dy > 0 ? H - 7 * U : 13 * U) - me.y) / dy : 9);
      return { ...fit({ x: me.x + dx * Math.max(0, k), y: me.y + dy * Math.max(0, k) }), a: Math.atan2(dx, dy) };
    }
    const tall = t.y - px(V(A.q.x, A.q.y + 1.5, A.q.z)).y, up = Math.max(9 * U, tall + 5 * U), side = half + (A.kind === 'here' ? Math.max(3 * U, tall * 0.75) : 5 * U), spots = [[0, -up], [side, 0], [-side, 0], [0, up]].map(([x, y]) => fit({ x: t.x + x, y: t.y + y }));
    if (this.kind !== A.kind || !this.on) { this.kind = A.kind; this.pick = 0; }
    if (hides(spots[this.pick])) { const i = spots.findIndex((o) => !hides(o) && Math.hypot(o.x - t.x, o.y - t.y) > 5 * U); if (i >= 0) this.pick = i; }
    const o = spots[this.pick]; return { ...o, a: Math.atan2(t.x - o.x, t.y - o.y) };
  }
}
