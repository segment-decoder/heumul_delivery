// 점토 빚기: 부드럽게 이어 붙인 거리 함수에서 매끈한 메쉬를 뽑는다 (surface nets).
import * as T from '../../vendor/three.module.js';

export const smin = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ball = (x, y, z, cx, cy, cz, r) => Math.hypot(x - cx, y - cy, z - cz) - r;
export const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
// 양 끝 반지름이 다른 캡슐
export const cone = (x, y, z, ax, ay, az, bx, by, bz, r1, r2) => { const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az, l2 = dx * dx + dy * dy + dz * dz; let t = (px * dx + py * dy + pz * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (r1 + (r2 - r1) * t); };
export const rbox = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { const a = Math.abs(x - cx) - hx + r, b = Math.abs(y - cy) - hy + r, c = Math.abs(z - cz) - hz + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r; };

// f(x,y,z) → 거리. box: [x0,y0,z0,x1,y1,z1], h: 격자 크기
export function meshSDF(f, box, h) {
  const nx = Math.ceil((box[3] - box[0]) / h) + 1, ny = Math.ceil((box[4] - box[1]) / h) + 1, nz = Math.ceil((box[5] - box[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz).fill(1e3), id = (i, j, k) => (k * ny + j) * nx + i;
  // 성긴 격자로 먼저 훑고 표면 근처만 자세히
  const B = 4; for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(box[0] + (i + B / 2) * h, box[1] + (j + B / 2) * h, box[2] + (k + B / 2) * h);
    if (Math.abs(c) > h * B * 1.15) { if (c < 0) for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) V[id(a, b, c2)] = -1; continue; }
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) V[id(a, b, c2)] = f(box[0] + a * h, box[1] + b * h, box[2] + c2 * h);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = []; for (let q = 0; q < 8; q++) { const d = V[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2 & 1))]; v.push(d); if (d < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue; let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2 & 1) + ((b >> 2 & 1) - (a >> 2 & 1)) * t; n++; }
    cell[id(i, j, k)] = P.length / 3; P.push(box[0] + (i + sx / n) * h, box[1] + (j + sy / n) * h, box[2] + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = V[id(i, j, k)] < 0;
    if (a !== V[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !a);
    if (a !== V[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !a);
    if (a !== V[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !a);
  }
  // 표면에 딱 붙이고 법선은 거리 함수의 기울기로
  const N = new Float32Array(P.length), e = h * 0.35;
  for (let n = 0; n < P.length; n += 3) {
    let [x, y, z] = [P[n], P[n + 1], P[n + 2]], gx, gy, gz, l;
    for (let r = 0; r < 2; r++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; const d = Math.max(-h, Math.min(h, f(x, y, z))); x -= gx * d * 0.9; y -= gy * d * 0.9; z -= gz * d * 0.9; }
    P[n] = x; P[n + 1] = y; P[n + 2] = z; N[n] = gx; N[n + 1] = gy; N[n + 2] = gz;
  }
  // 감는 방향 확인
  let s = 0; for (let t = 0; t < Math.min(I.length, 3000); t += 3) { const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; s += (uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2]; }
  if (s < 0) for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]];
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const EDGES = []; for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if ([1, 2, 4].includes(a ^ b)) EDGES.push([a, b]);

// 색칠: paint(x,y,z,nx,ny,nz) → [r,g,b,rough]
export function paintGeo(g, paint) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), m = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const o = paint(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); c[i * 3] = o[0]; c[i * 3 + 1] = o[1]; c[i * 3 + 2] = o[2]; m[i] = o[3] ?? 0.6; }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('mid', new T.BufferAttribute(m, 1)); return g;
}
// 뼈 무게: dist(x,y,z) → 뼈마다의 거리 배열, parent: 부모 번호. 가장 가까운 뼈와 이웃 뼈끼리만 섞는다.
export function skinGeo(g, dist, parent, k = 0.08) {
  const p = g.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const d = dist(p.getX(i), p.getY(i), p.getZ(i)); let b = 0; for (let q = 1; q < d.length; q++) if (d[q] < d[b]) b = q;
    const c = []; for (let q = 0; q < d.length; q++) if (q === b || parent[q] === b || parent[b] === q) c.push([Math.exp(-Math.max(0, d[q] - d[b]) / k), q]);
    c.sort((u, v) => v[0] - u[0]); const s = c.slice(0, 4), t = s.reduce((u, v) => u + v[0], 0); s.forEach(([w, q], n) => { si[i * 4 + n] = q; sw[i * 4 + n] = w / t; });
  }
  g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); return g;
}
