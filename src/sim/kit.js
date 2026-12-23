// 맵을 쌓는 공통 도구: 상자, 비탈, 어느 맵에나 있는 창고
export const WH = { x0: -6.5, x1: 6.5, z0: 0, z1: 15, y: 12, h: 7.6, wall: 0.5 }, DOOR = { x0: -1.55, x1: 1.55, h: 2.62 };
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// {c:[중심], h:[반크기], q?:[축, 각], tag, f?:마찰(미끄러운 바닥)}
export function kit(out) {
  const box = (x0, x1, y0, y1, z0, z1, tag, o) => out.push({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], tag, ...o });
  // ax 'z': 높이가 z를 따라 ya(z0) -> yb(z1), 'x': x를 따라
  const slopeBox = (ax, x0, x1, ya, yb, z0, z1, tag, o = {}) => {
    const len = ax === 'z' ? z1 - z0 : x1 - x0, ang = Math.atan2(yb - ya, len), hl = Math.hypot(len, yb - ya) / 2, th = o.th ?? 1;
    const n = ax === 'z' ? [0, Math.cos(ang), -Math.sin(ang)] : [-Math.sin(ang), Math.cos(ang), 0];
    out.push({ c: [(x0 + x1) / 2 - n[0] * th, (ya + yb) / 2 - n[1] * th, (z0 + z1) / 2 - n[2] * th], h: ax === 'z' ? [(x1 - x0) / 2, th, hl + 0.02] : [hl + 0.02, th, (z1 - z0) / 2], q: ax === 'z' ? [[1, 0, 0], -ang] : [[0, 0, 1], ang], tag, f: o.f });
  };
  return { box, slopeBox };
}
export function warehouse(box) {
  const w = WH, d = DOOR, T = 3;
  box(w.x0 - 0.5, w.x1 + 0.5, w.y - T, w.y, -0.26, w.z1 + 0.5, 'floor');
  box(w.x0 - 0.5, w.x0, w.y, w.y + w.h, -0.25, w.z1 + 0.5, 'wall'); box(w.x1, w.x1 + 0.5, w.y, w.y + w.h, -0.25, w.z1 + 0.5, 'wall'); box(w.x0 - 0.5, w.x1 + 0.5, w.y, w.y + w.h, w.z1, w.z1 + 0.5, 'wall');
  box(w.x0, d.x0, w.y, w.y + w.h, -0.25, 0.25, 'wall'); box(d.x1, w.x1, w.y, w.y + w.h, -0.25, 0.25, 'wall'); box(d.x0, d.x1, w.y + d.h, w.y + w.h, -0.25, 0.25, 'lintel');
}
// 길 구조물 밑으로 땅을 눌러 준다
export const presser = (h, x, z) => { const o = { h, press: (x0, x1, z0, z1, y, m = 1.4) => { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1), d = Math.hypot(dx, dz); if (d < m) { const t = d / m; o.h = Math.min(o.h, (y - 0.5) * (1 - t) + o.h * t); } } }; return o; };
