// 물건을 두고 와서 화면에 안 보이면, 물건이 있는 쪽 가장자리에 화살표 하나를 띄운다. 보이면 아무것도 안 띄운다
const SHOW = 7, HIDE = 5; // 뜨는 거리, 사라지는 거리 (m)
const EDGE = 0.86; // 화면 가운데에서 가장자리까지 얼마나 나가서 붙나

export class Beckon {
  constructor(app) { this.app = app; this.on = false; }
  off() { if (this.on) this.app.ui.callBack(null); this.on = false; return false; }

  // 물건과 멀리 떨어져 있으면 true
  tick() {
    const { game: g, world: w, ui } = this.app, p = g.together.leader(), c = g.phase === 'carry' && p && p.state !== 'gone' && w.cargo ? w.cargo.cur[0].p : null;
    if (!c) return this.off();
    const ds = g.cargoS - g.lv.project(p.pos.x, p.pos.z).s, dist = Math.max(Math.abs(ds), p.pos.distanceTo(c));
    if (dist < (this.far ? HIDE : SHOW)) { this.far = false; return this.off(); }
    this.far = true; const o = w.whereabouts(c, this.o ||= {}); if (o.on) { this.off(); return true; }
    // 화면 가운데에서 물건 쪽으로 뻗은 선이 가장자리와 만나는 자리. y는 위가 +
    const x = o.x, y = o.behind ? -1 : o.y, k = EDGE / Math.max(Math.abs(x), Math.abs(y), 1e-3), { w: W, h: H } = w.stage;
    ui.callBack({ x: (1 + x * k) * W / 2, y: (1 - y * k) * H / 2, a: Math.atan2(x * W, -y * H) }); this.on = true; return true;
  }
}
