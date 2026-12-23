// 언덕 마을 배달길의 뼈대 치수. 물리와 화면이 같은 숫자를 쓴다.
// 좌표: +y 위, 창고는 z>0, 길은 -z로 내려가다가 골목에서 +x로 꺾인다. 바다는 y=0.

export const L = {
  wh: { x0: -6.5, x1: 6.5, z0: 0, z1: 15, y: 12, h: 7.6, wall: 0.5 },
  door: { x0: -1.55, x1: 1.55, h: 2.62 },
  top: { x0: -5, x1: 4.6, z0: -5.5, z1: 0, y: 12 },
  stairs: { x0: -4.2, x1: 1.7, z0: -14.5, z1: -5.5, n: 12, rise: 0.3, run: 0.75 },
  ramp: { x0: 1.7, x1: 4.4, z0: -14.5, z1: -5.5 },
  mid: { x0: -4.2, x1: 4.6, z0: -19, z1: -14.5, y: 8.4 },
  alley1: { x0: -1.65, x1: 1.65, z0: -30, z1: -19, y0: 7.2, y1: 8.4 },
  corner: { x0: -1.65, x1: 1.65, z0: -33.3, z1: -30, y: 7.2 },
  alley2: { x0: 1.65, x1: 16, z0: -33.3, z1: -30, y: 7.2 },
  gate: { x: 9, open: 3.5, warn: 1.0, close: 0.42, shut: 1.7, reopen: 0.55, h: 2.5 },
  plaza: { x0: 16, x1: 21, z0: -34.6, z1: -28.7, y: 7.2 },
  bridge: { x0: 21, x1: 35, z: -31.65, hw: 1.02, open: 1.46, n: 14, missing: 7, y: 7.2 },
  far: { x0: 35, x1: 39, z0: -34.4, z1: -28.9, y: 7.2 },
  slope: { x0: 39, x1: 47, z0: -33.9, z1: -29.4, y0: 7.2, y1: 9.4 },
  porch: { x0: 47, x1: 51.6, z0: -34.4, z1: -28.9, y: 9.4 },
  pad: { x: 49.3, z: -31.65, r: 1.55, y: 9.4 },
  sea: 0,
};

export const SECTIONS = ['창고 문', '내리막 계단', '꺾인 골목', '흔들다리', '현관 비탈'];

// 길 가운데 선. s = 누적 거리
const RAW = [
  [0, 12, 11], [0, 12, 0], [-0.6, 12, -5.5], [-0.6, 8.4, -14.5], [0, 8.4, -19],
  [0, 7.2, -30], [0, 7.2, -31.65], [1.65, 7.2, -31.65], [16, 7.2, -31.65], [21, 7.2, -31.65], [35, 7.2, -31.65],
  [39, 7.2, -31.65], [47, 9.4, -31.65], [49.3, 9.4, -31.65],
];
export const PATH = [];
{
  let s = 0;
  RAW.forEach((p, i) => {
    if (i) s += Math.hypot(p[0] - RAW[i - 1][0], p[2] - RAW[i - 1][2]);
    PATH.push({ x: p[0], y: p[1], z: p[2], s });
  });
}
export const PATH_LEN = PATH[PATH.length - 1].s;

export function pathAt(s, out = {}) {
  s = Math.min(PATH_LEN, Math.max(0, s));
  let i = 1;
  while (i < PATH.length - 1 && PATH[i].s < s) i++;
  const a = PATH[i - 1], b = PATH[i], t = (s - a.s) / (b.s - a.s || 1);
  out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t;
  const L2 = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  out.tx = (b.x - a.x) / L2; out.tz = (b.z - a.z) / L2;
  return out;
}

export function projectPath(x, z) {
  let best = 1e9, bs = 0, by = 0, lat = 0;
  for (let i = 1; i < PATH.length; i++) {
    const a = PATH[i - 1], b = PATH[i];
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
    if (d < best - 1e-6) {
      best = d; bs = a.s + (b.s - a.s) * t; by = a.y + (b.y - a.y) * t;
      lat = (x - px) * -dz + (z - pz) * dx;
    }
  }
  return { s: bs, d: best, y: by, lat };
}

const sOf = (x, z) => projectPath(x, z).s;
// 구간 경계 (s 기준)와 되돌아오는 자리
export const SECTION_S = [0, sOf(0, -2.6), sOf(0, -18.2), sOf(18.6, -31.65), sOf(36.4, -31.65)];
export const RESPAWN = [
  { x: 0, y: 12, z: 6, yaw: Math.PI },
  { x: -0.4, y: 12, z: -2.8, yaw: Math.PI },
  { x: 0, y: 8.4, z: -17.6, yaw: Math.PI },
  { x: 18.2, y: 7.2, z: -31.65, yaw: Math.PI / 2 },
  { x: 36.8, y: 7.2, z: -31.65, yaw: Math.PI / 2 },
];
export function sectionAt(s) {
  let i = 0;
  while (i < 4 && s >= SECTION_S[i + 1]) i++;
  return i;
}

// 언덕 지형 높이 (길 바깥). 떨어진 것들이 닿는 바닥이자 화면 속 산비탈.
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function terrain(x, z) {
  // 큰 비탈: 바다(-z)로 내려가고 산(+z)으로 올라간다
  let h = 13.2 + z * 0.42;
  if (z > 18) h += (z - 18) * 0.22;
  h += 2.2 * Math.sin(x * 0.055 + 0.6) + 1.2 * Math.sin(x * 0.13 + z * 0.05 + 2.0);
  // 서쪽 끝, 동쪽 끝은 조금 더 솟은 능선
  h += 9 * sm(55, 120, x) + 7 * sm(-45, -110, x);
  // 현관 쪽 언덕
  h += 5.6 * Math.exp(-((x - 52) ** 2) / 300 - ((z + 27) ** 2) / 260);
  // 해안선 완만하게
  if (h < 1.5) h = 1.5 + (h - 1.5) * 0.55;
  // 흔들다리 아래 골짜기: 바닷물이 들어온다
  const cx = 28 + 2.2 * Math.sin((z + 31) * 0.09), w = 5.4 + Math.max(0, -(z + 34)) * 0.28 - Math.max(0, z + 24) * 0.075;
  if (w > 0.5) {
    const d = Math.abs(x - cx);
    const floor = -2.2 + Math.max(0, z + 16) * 0.42;
    const t = 1 - sm(w * 0.55, w + 2.6, d);
    h = h * (1 - t) + Math.min(h, floor) * t;
  }
  return h;
}

// 길 구조물이 차지하는 땅은 지형을 그 아래로 눌러 준다
export function terrainCut(x, z) {
  let h = terrain(x, z);
  const press = (x0, x1, z0, z1, y, m = 1.4) => {
    const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1), d = Math.hypot(dx, dz);
    if (d < m) { const t = d / m; h = Math.min(h, (y - 0.5) * (1 - t) + h * t); }
  };
  press(-7, 7, 0, 15.6, 12); press(-5, 4.8, -5.5, 0, 12);
  for (let i = 0; i < 6; i++) press(-4.4, 4.6, -14.5 + i * 1.5, -13 + i * 1.5, 8.2 + i * 0.6);
  press(-4.4, 4.8, -19, -14.5, 8.4); press(-2, 2, -33.6, -19, 7.2); press(1.6, 21, -34.6, -28.7, 7.2);
  press(35, 39, -34.6, -28.7, 7.2);
  for (let i = 0; i < 4; i++) press(39 + i * 2, 41 + i * 2, -34.2, -29.1, 7.2 + i * 0.55);
  press(47, 57, -36, -27, 9.4);
  // 서쪽 낭떠러지: 계단과 길목 왼쪽은 확 꺼져 있다
  const d = Math.max(-4.3 - x, 0);
  if (x < -4.3 && z > -22 && z < 1.5) {
    const e = Math.min(1, Math.min(z + 22, 1.5 - z) / 3), t = sm(0, 0.6, d) * (1 - sm(9, 20, d)) * e;
    const y = z > -5.5 ? 12 : z > -14.5 ? 12 + (z + 5.5) * 0.4 : 8.4;
    h = h * (1 - t) + Math.min(h, y - 5.2) * t;
  }
  return h;
}

// 단단한 길 구조물 (물리 상자들): {c:[중심], h:[반크기], q?:기울기(축, 각)}
export function pathSolids() {
  const out = [];
  const box = (x0, x1, y0, y1, z0, z1, tag) => out.push({ c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], tag });
  const T = 3;
  const w = L.wh, d = L.door;
  box(w.x0 - 0.5, w.x1 + 0.5, w.y - T, w.y, -0.26, w.z1 + 0.5, 'floor');
  // 창고 벽
  box(w.x0 - 0.5, w.x0, w.y, w.y + w.h, -0.25, w.z1 + 0.5, 'wall');
  box(w.x1, w.x1 + 0.5, w.y, w.y + w.h, -0.25, w.z1 + 0.5, 'wall');
  box(w.x0 - 0.5, w.x1 + 0.5, w.y, w.y + w.h, w.z1, w.z1 + 0.5, 'wall');
  box(w.x0, d.x0, w.y, w.y + w.h, -0.25, 0.25, 'wall');
  box(d.x1, w.x1, w.y, w.y + w.h, -0.25, 0.25, 'wall');
  box(d.x0, d.x1, w.y + d.h, w.y + w.h, -0.25, 0.25, 'lintel');
  // 위 마당
  const t = L.top;
  box(t.x0, t.x1, t.y - T, t.y, t.z0, -0.26, 'floor');
  box(t.x1, t.x1 + 0.4, t.y - T, t.y + 2.4, t.z0 - 9, 0, 'wall');
  box(t.x0 - 0.3, t.x0, t.y - T, t.y + 0.5, -3.6, 0, 'curb');
  // 계단
  const s = L.stairs;
  for (let i = 0; i < s.n; i++) {
    const y = 12 - s.rise * (i + 1), z1 = s.z1 - s.run * i;
    box(s.x0, s.x1, y - 2, y, z1 - s.run, z1, 'stair');
  }
  // 비탈길
  const slopeBox = (ax, x0, x1, ya, yb, z0, z1, tag) => {
    // ax 'z': 높이가 z를 따라 ya(z0) -> yb(z1), 'x': x를 따라
    const len = ax === 'z' ? z1 - z0 : x1 - x0, ang = Math.atan2(yb - ya, len), hl = Math.hypot(len, yb - ya) / 2, th = 1;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cy = (ya + yb) / 2;
    const n = ax === 'z' ? [0, Math.cos(ang), -Math.sin(ang)] : [-Math.sin(ang), Math.cos(ang), 0];
    out.push({
      c: [cx - n[0] * th, cy - n[1] * th, cz - n[2] * th],
      h: ax === 'z' ? [(x1 - x0) / 2, th, hl + 0.02] : [hl + 0.02, th, (z1 - z0) / 2],
      q: ax === 'z' ? [[1, 0, 0], -ang] : [[0, 0, 1], ang], tag,
    });
  };
  slopeBox('z', L.ramp.x0, L.ramp.x1 + 0.2, 8.4, 12, L.ramp.z0, L.ramp.z1, 'ramp');
  const m = L.mid;
  box(m.x0, m.x1, m.y - T, m.y, m.z0, m.z1, 'floor');
  box(m.x1, m.x1 + 0.4, m.y - T, m.y + 2.4, m.z0 - 0.4, m.z1, 'wall');
  // 길목에서 골목으로 좁아지는 담
  const a = L.alley1, W = 0.35;
  box(a.x1, m.x1 + 0.4, m.y - T, m.y + 2.1, m.z0 - W, m.z0, 'wall');
  box(m.x0, a.x0, m.y - T, m.y + 1.5, m.z0 - W, m.z0, 'wall');
  slopeBox('z', a.x0, a.x1, a.y0, a.y1, a.z0, a.z1, 'floor');
  box(a.x0 - W, a.x0, 5, 9.6, L.corner.z0 - W, a.z1, 'wall');
  box(a.x1, a.x1 + W, 5, 10.2, L.alley2.z1, a.z1, 'wall');
  const c = L.corner, b = L.alley2;
  box(c.x0, c.x1, c.y - T, c.y, c.z0, c.z1, 'floor');
  box(b.x0, b.x1, b.y - T, b.y, b.z0, b.z1, 'floor');
  box(c.x0 - W, b.x1, 5, 8.9, b.z0 - W, b.z0, 'wall');
  box(b.x0, b.x1, 5, 9.7, b.z1, b.z1 + W, 'wall');
  const p = L.plaza;
  box(p.x0, p.x1, p.y - T, p.y, p.z0, p.z1, 'floor');
  box(p.x0, p.x1 - 0.4, p.y, p.y + 0.85, p.z0 - W, p.z0, 'curb');
  box(p.x0, p.x1 - 0.4, p.y, p.y + 1.6, p.z1, p.z1 + W, 'curb');
  // 다리 입구 턱: 다리 폭만 뚫려 있다
  const br = L.bridge, posts = (x) => {
    box(x - 0.35, x + 0.0, 7.2, 8.25, br.z + br.open, p.z1, 'curb');
    box(x - 0.35, x + 0.0, 7.2, 8.25, p.z0, br.z - br.open, 'curb');
  };
  posts(p.x1); posts(L.far.x0 + 0.35);
  const f = L.far;
  box(f.x0, f.x1, f.y - T, f.y, f.z0, f.z1, 'floor');
  box(f.x0, f.x1, f.y, f.y + 0.85, f.z0 - W, f.z0, 'curb');
  box(f.x0, f.x1, f.y, f.y + 1.6, f.z1, f.z1 + W, 'curb');
  const sl = L.slope;
  slopeBox('x', sl.x0, sl.x1, sl.y0, sl.y1, sl.z0, sl.z1, 'slope');
  box(sl.x0, sl.x1 + 0.2, 6, 9.9, sl.z1, sl.z1 + W, 'curb');
  box(sl.x0, sl.x1 + 0.2, 6, 9.9, sl.z0 - W, sl.z0, 'curb');
  box(f.x1 - 0.2, f.x1 + W, 7.2, 8.8, sl.z1, f.z1, 'curb');
  box(f.x1 - 0.2, f.x1 + W, 7.2, 8.4, f.z0, sl.z0, 'curb');
  const o = L.porch;
  box(o.x0, o.x1 + 0.6, o.y - T, o.y, o.z0, o.z1, 'floor');
  box(o.x0, o.x1, o.y, o.y + 0.9, o.z0 - W, o.z0, 'curb');
  box(o.x0, o.x1, o.y, o.y + 1.4, o.z1, o.z1 + W, 'curb');
  box(o.x0 - 0.05, o.x0 + W, o.y, o.y + 0.9, o.z0, sl.z0, 'curb');
  box(o.x0 - 0.05, o.x0 + W, o.y, o.y + 0.9, sl.z1, o.z1, 'curb');
  box(o.x1, o.x1 + 0.6, o.y, o.y + 5, o.z0 - W, o.z1 + W, 'house');
  return out;
}
