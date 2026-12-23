// 배달 물건 여섯 개의 겉모습. 좌표는 물리와 같은 "쉬는 자세" 기준 (바닥 중심이 원점, +z가 앞).
import * as T from '../../vendor/three.module.js';
import { Geo } from './geo.js';
import { meshSDF, skinGeo, paintGeo, smin, smax, ell, cone, ball, rbox } from './sdf.js';
import { CARGO, GLASS_PROFILE } from '../sim/cargo.js';

const V = (...a) => new T.Vector3(...a), C = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => { t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const eulerQ = (r) => { const q = new T.Quaternion(), a = new T.Quaternion(); q.setFromAxisAngle(V(0, 0, 1), r[2]); a.setFromAxisAngle(V(0, 1, 0), r[1]); q.multiply(a); a.setFromAxisAngle(V(1, 0, 0), r[0]); return q.multiply(a); };

// 가지마다 쉬는 자세 행렬 (뿌리 기준)
export function restMats(id) { const M = [new T.Matrix4()]; CARGO[id].limbs.forEach((l) => { const p = M[l.parent + 1]; M.push(p.clone().multiply(new T.Matrix4().compose(V(...l.at), eulerQ(l.rest), V(1, 1, 1)))); }); return M; }
// 점을 가지 좌표로 옮기는 빠른 함수
const local = (M) => { const e = M.clone().invert().elements; return (x, y, z, o) => { o[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; o[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; o[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; return o; }; };

// 털이 난 삼각형만 골라 겹겹이 그릴 판을 만든다. fn(x, y, z) → [빗질 x, y, z, 길이]
function furGeo(g, fn) {
  const P = g.attributes.position, n = P.count, F = new Float32Array(n * 4); for (let i = 0; i < n; i++) F.set(fn(P.getX(i), P.getY(i), P.getZ(i)), i * 4); const I = g.index.array, out = []; for (let t = 0; t < I.length; t += 3) if (F[I[t] * 4 + 3] > 0.006 || F[I[t + 1] * 4 + 3] > 0.006 || F[I[t + 2] * 4 + 3] > 0.006) out.push(I[t], I[t + 1], I[t + 2]);
  const map = new Map(), idx = out.map((v) => { let k = map.get(v); if (k === undefined) map.set(v, k = map.size); return k; }), f = new T.InstancedBufferGeometry(); for (const [name, a] of [...Object.entries(g.attributes), ['fur', new T.BufferAttribute(F, 4)]]) { const s = a.itemSize, b = new a.array.constructor(map.size * s); for (const [v, k] of map) for (let c = 0; c < s; c++) b[k * s + c] = a.array[v * s + c]; f.setAttribute(name, new T.BufferAttribute(b, s, a.normalized)); } f.setIndex(idx); return f;
}
const cache = {};
export function cargoShape(id) { return cache[id] ||= MAKE[id](); }

const bead = (r, c = '#0b0908', rough = 0.12) => { const g = new Geo(); g.lathe(0, 0, 0, Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI; return [Math.max(0.0005, Math.sin(a) * r), -Math.cos(a) * r]; }), c, rough, 18); return g; };

const MAKE = {
  giraffe() {
    const M = restMats('giraffe'), L = M.map(local), t = [[], [], [], []];
    const head = (x, y, z) => { // 목 끝 가지 좌표
      const ax = Math.abs(x); let d = ell(x, y, z, 0, 1.02, 0.05, 0.2, 0.19, 0.235); d = smin(d, ell(x, y, z, 0, 0.93, 0.36, 0.135, 0.115, 0.2), 0.14); d = smin(d, ell(ax, y, z, 0.075, 0.965, 0.5, 0.05, 0.045, 0.05), 0.05);
      d = smin(d, cone(ax, y, z, 0.085, 1.15, 0.0, 0.105, 1.36, -0.05, 0.036, 0.03), 0.04); d = smin(d, ball(ax, y, z, 0.108, 1.385, -0.055, 0.052), 0.02);
      const ex = ax - 0.27, ey = y - 1.12 - (ax - 0.17) * 0.35, ez = z + 0.045; d = smin(d, ell(ex, ey, ez, 0, 0, 0, 0.125, 0.052, 0.03), 0.045);
      d = smax(d, -ell(ax, y, z, 0.05, 1.0, 0.565, 0.018, 0.014, 0.03), 0.02); return d; };
    const parts = (x, y, z) => { const ax = Math.abs(x), az = Math.abs(z + 0.01);
      let r = ell(x, y, z, 0, 1.44, -0.06, 0.40, 0.42, 0.74); r = smin(r, ell(x, y, z, 0, 1.55, 0.36, 0.34, 0.42, 0.38), 0.2); r = smin(r, ell(x, y, z, 0, 1.46, -0.5, 0.36, 0.38, 0.34), 0.15);
      const lg = Math.min(cone(ax, y, az, 0.25, 1.15, 0.47, 0.295, 0.62, 0.5, 0.165, 0.098), 9); let leg = smin(lg, cone(ax, y, az, 0.295, 0.62, 0.5, 0.31, 0.15, 0.515, 0.105, 0.082), 0.04); leg = smin(leg, cone(ax, y, az, 0.31, 0.15, 0.52, 0.31, 0.055, 0.53, 0.088, 0.122), 0.05); leg = Math.max(leg, -y);
      r = smin(r, leg, 0.15); r = smin(r, cone(x, y, z, 0, 1.66, -0.76, 0, 1.12, -0.93, 0.045, 0.026), 0.05); r = smin(r, ell(x, y, z, 0, 0.99, -0.95, 0.06, 0.15, 0.06), 0.03);
      L[1](x, y, z, t[1]); L[2](x, y, z, t[2]); L[3](x, y, z, t[3]);
      const n0 = cone(...t[1], 0, -0.12, 0.0, 0, 0.95, 0, 0.30, 0.205), n1 = cone(...t[2], 0, 0, 0, 0, 0.95, 0, 0.205, 0.165), n2 = smin(cone(...t[3], 0, 0, 0, 0, 0.92, 0, 0.165, 0.14), head(...t[3]), 0.09);
      return [r, n0, n1, n2]; };
    const mane = (x, y, z) => { let m = 9; for (const [i, h, r0, r1] of [[1, 0.95, 0.30, 0.205], [2, 0.95, 0.205, 0.165], [3, 1.12, 0.165, 0.17]]) { const q = L[i](x, y, z, t[i]); const u = Math.max(0, Math.min(1, q[1] / h)), rr = r0 + (r1 - r0) * u; const lo = i === 1 ? 0.34 : 0, yy = q[1] < lo ? q[1] - lo : q[1] > h ? q[1] - h : 0; m = smin(m, Math.hypot(Math.max(0, Math.abs(q[0]) - 0.012), Math.max(0, Math.abs(q[2] + rr + 0.02) - 0.05), yy) - 0.026, 0.02); } return m; };
    const f = (x, y, z) => { const p = parts(x, y, z); return smin(smin(smin(smin(p[0], p[1], 0.22), p[2], 0.05), p[3], 0.05), mane(x, y, z), 0.02); };
    const g = meshSDF(f, [-0.6, -0.04, -1.12, 0.6, 5.05, 1.75], 0.042); skinGeo(g, parts, [-1, 0, 1, 2], 0.09);
    { // 목은 마디 셋이 넓게 섞여 호스처럼 휜다
      const P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), p = parts(x, y, z), s = L[1](x, y, z, [0, 0, 0])[1]; const nk = sst(0.16, -0.05, Math.min(p[1], p[2], p[3]) - p[0]), a = sst(-0.30, 0.42, s) * nk, b = sst(0.45, 1.45, s), c = sst(1.42, 2.30, s); SI.setXYZW(i, 0, 1, 2, 3); SW.setXYZW(i, 1 - a, a * (1 - b), a * b * (1 - c), a * b * c); } }
    const cream = C('#f7dfa6'), white = C('#fbf0d6'), dark = C('#3b2417'), pink = C('#e9a694'), maneC = C('#7d4420');
    paintGeo(g, (x, y, z) => { // 거칠기 + 2×무늬 세기
      const h = L[3](x, y, z, [0, 0, 0]); const isM = mane(x, y, z) < 0.012; if (isM && parts(x, y, z).every((d) => d > 0.006)) return [...maneC, 0.85];
      if (y < 0.115) return [...dark, 0.35]; if (z < -0.86 && y < 1.13) return [...dark, 0.8];
      if (h[1] > 0.75 && y > 3.2) { const muz = sst(0.18, 0.34, h[2]); if (h[1] > 1.33) return [...dark, 0.6]; if (Math.abs(h[0]) > 0.2 && h[2] > -0.05 && h[1] > 1.05) return [...pink, 0.7]; const c = mix(cream, white, muz); const nos = Math.hypot(Math.abs(h[0]) - 0.05, h[1] - 1.0, (h[2] - 0.55) * 0.7); return [...mix(c, dark, 1 - sst(0.014, 0.03, nos)), 0.6 + 2 * (1 - sst(0.02, 0.16, h[2])) * (1 - sst(1.1, 1.16, h[1]))]; }
      const leg = sst(0.75, 1.1, y), belly = y < 1.25 && Math.abs(x) < 0.25 && Math.abs(z) < 0.35 ? sst(1.0, 1.25, y) : 1; return [...mix(white, cream, sst(0.5, 1.4, y)), 0.6 + 2 * Math.min(1, Math.max(y > 1.5 ? 1 : 0, leg * belly))]; });
    const eyes = []; for (const s of [1, -1]) { eyes.push({ geo: bead(0.05).build(), bone: 3, at: [s * 0.17, 1.055, 0.175] }); eyes.push({ geo: bead(0.0125, '#ffffff', 0.4).build(), bone: 3, at: [s * 0.187, 1.078, 0.212], dot: 1 }); }
    const furG = furGeo(g, (x, y, z) => { if (z < -0.86 && y < 1.13 && y > 0.5) return [0, -1, 0, 0.10]; const d = mane(x, y, z); if (d < 0.012 && y > 1.4 && parts(x, y, z).every((k) => k > 0.004)) { let b = 1; for (const i of [2, 3]) if (L[i](x, y, z, t[i])[1] > 0) b = i; const c = V(0, 0.45, -1).transformDirection(M[b]); return [c.x, c.y, c.z, 0.10]; } return [0, 0, 0, 0]; });
    const hm = M[3]; return { fur: furG, furF: 50, geo: g, bones: M, kind: 'GIRAFFE', eyes, face: V(0, 1.0, 0.25).applyMatrix4(hm), faceR: 0.44, inner: '#f6efe2' };
  },
  sloth() {
    const M = restMats('sloth'), L = M.map(local), t = M.map(() => []);
    const claw = (q, i) => { let d = 9; for (const s of [-1, 0, 1]) d = Math.min(d, smin(cone(q[0], q[1], q[2], s * 0.066, -0.50, 0.05, s * 0.080, -0.72, 0.10, 0.046, 0.038), cone(q[0], q[1], q[2], s * 0.080, -0.72, 0.10, s * 0.074, -0.83, 0.25, 0.038, 0.011), 0.01)); void i; return d; };
    const parts = (x, y, z) => { let r = ell(x, y, z, 0, 0.74, 0.0, 0.5, 0.62, 0.46); r = smin(r, ell(x, y, z, 0, 1.18, 0.02, 0.38, 0.36, 0.34), 0.2); r = smin(r, ell(x, y, z, 0, 1.70, 0.15, 0.43, 0.385, 0.385), 0.13); r = smin(r, ell(x, y, z, 0, 1.63, 0.47, 0.16, 0.115, 0.1), 0.1); r = smin(r, cone(x, y, z, 0, 2.02, 0.08, 0.05, 2.17, 0.16, 0.09, 0.02), 0.09); r = Math.max(r, -y);
      const o = [r]; for (let i = 1; i < M.length; i++) { const q = L[i](x, y, z, t[i]), leg = i > 4, a = (i - 1) % 2; const r0 = leg ? 0.175 : 0.155; o.push(a === 0 ? cone(...q, 0, 0.0, 0, 0, -0.54, 0, r0 + 0.02, r0 - 0.012) : smin(cone(...q, 0, 0, 0, 0, leg ? -0.36 : -0.44, 0, r0 - 0.012, r0 - 0.03), ell(...q, 0, leg ? -0.41 : -0.5, 0.03, 0.115, 0.12, 0.12), 0.05)); } return o; };
    const claws = (x, y, z) => { let d = 9; for (const i of [2, 4, 6, 8]) { const q = L[i](x, y, z, t[i]); if (i > 4) q[1] -= 0.09; d = Math.min(d, claw(q, i)); } return d; };
    const f = (x, y, z) => { const p = parts(x, y, z); let d = p[0]; for (let i = 1; i < p.length; i += 2) d = smin(d, smin(p[i], p[i + 1], 0.03), i > 4 ? 0.1 : 0.09); return smin(d, claws(x, y, z), 0.012); };
    const g = meshSDF(f, [-1.5, -0.12, -0.62, 1.5, 2.3, 1.75], 0.042); skinGeo(g, parts, [-1, 0, 1, 0, 3, 0, 5, 0, 7], 0.06);
    const fur = C('#8d6b48'), pale = C('#c9a97c'), clawC = C('#e9dcc0');
    paintGeo(g, (x, y, z) => { if (claws(x, y, z) < 0.012) return [...clawC, 0.35]; const b = sst(0.15, 0.42, z) * (1 - sst(0.2, 0.36, Math.abs(x))) * (1 - sst(1.15, 1.35, y)) * sst(0.25, 0.5, y); return [...mix(fur, pale, b * 0.75), 0.92 + 2 * (y > 1.32 && z > 0.1 ? 1 : 0)]; });
    const eyes = []; for (const s of [1, -1]) { eyes.push({ geo: bead(0.05).build(), bone: 0, at: [s * 0.165, 1.725, 0.475] }); eyes.push({ geo: bead(0.0125, '#ffffff', 0.4).build(), bone: 0, at: [s * 0.158, 1.748, 0.522], dot: 1 }); } eyes.push({ geo: bead(0.062, '#241914', 0.25).build(), bone: 0, at: [0, 1.675, 0.565], s: [1.15, 0.72, 0.7] });
    const fur3 = furGeo(g, (x, y, z) => { const cl = sst(0.03, 0.20, claws(x, y, z)); if (cl <= 0) return [0, -1, 0, 0]; const e = Math.hypot(x / 0.36, (y - 1.70) / 0.29), face = z > 0.12 ? sst(1.22, 0.92, e) : 0, p = parts(x, y, z); let b = 0; for (let i = 1; i < p.length; i++) if (p[i] < p[b]) b = i; let c = V(0, -1, 0); if (b > 0) c = V(0, -1, 0).transformDirection(M[b]); else if (y > 1.5) c = V(x * 0.9, -0.7 - (y - 1.7), -0.5 + z * 0.4).normalize(); return [c.x, c.y, c.z, (b > 0 ? 0.105 : y > 1.42 ? 0.075 : 0.12) * (1 - face) * (0.12 + 0.88 * cl)]; });
    return { fur: fur3, furF: 44, geo: g, bones: M, kind: 'SLOTH', eyes, face: V(0, 1.7, 0.4), faceR: 0.42, inner: '#f6efe2' };
  },
  fish() {
    const M = restMats('fish'), L = M.map(local), t = [[], []];
    const parts = (x, y, z) => { const ax = Math.abs(x); let r = ell(x, y, z, 0, 0.53, 0.28, 0.47, 0.50, 0.88); r = smin(r, ell(x, y, z, 0, 0.52, -0.46, 0.27, 0.30, 0.46), 0.22);
      r = smin(r, ell(ax, y, z, 0.0, 0.42, 1.13, 0.15, 0.10, 0.075), 0.07); r = smax(r, -ell(ax, y, z, 0, 0.42, 1.22, 0.085, 0.03, 0.1), 0.04); // 입술
      const fu = ax - 0.36, fz = 0.46 - z, fr = Math.hypot(fu, fz), fa = Math.atan2(fz, fu), fin = smax(smax(Math.abs(y - 0.40 + fu * 0.42 - 0.02 * Math.sin(fa * 5)) - 0.030, fr - 0.43 - 0.022 * Math.cos(fa * 13), 0.012), Math.max(-0.12 - fa, fa - 1.5) * Math.max(fr, 0.05), 0.03); r = smin(r, fin, 0.05); const dy = y - 1.0, dz = z - 0.0; const dorsal = smax(rbox(x, y, z, 0, 1.02, 0.0, 0.026, 0.24, 0.42, 0.024), dy - 0.27 + Math.pow(Math.abs(dz + 0.06) / 0.42, 2) * 0.16 + (dz > 0.0 ? dz * 0.30 : 0) - 0.020 * Math.cos((dz + dy * 0.5) * 38), 0.02); r = smin(r, dorsal, 0.06);
      const q = L[1](x, y, z, t[1]); let tl = cone(...q, 0, 0, 0.12, 0, 0.0, -0.3, 0.24, 0.13); const u = Math.max(0, -q[2] - 0.2), fan = smax(rbox(q[0], q[1], q[2], 0, 0.02, -0.55, 0.028, 0.46, 0.32, 0.026), Math.abs(q[1] - 0.02) - 0.14 - u * 0.75, 0.03); const notch = Math.max(-(Math.hypot(q[1] * 0.9, q[2] + 1.02) - 0.26), -q[2] - 0.845 - 0.022 * Math.cos(Math.atan2(q[1], -q[2] - 0.05) * 22)); tl = smin(tl, smax(fan, notch, 0.03), 0.07); return [r, tl]; };
    const f = (x, y, z) => { const p = parts(x, y, z); return smin(p[0], p[1], 0.12); };
    const g = meshSDF(f, [-0.92, 0.0, -1.85, 0.92, 1.40, 1.3], 0.034); skinGeo(g, parts, [-1, 0], 0.1);
    const red = C('#f2562c'), belly = C('#ffe6cf'), finC = C('#ff9a3a'), lip = C('#ffb08c');
    paintGeo(g, (x, y, z) => { const q = L[1](x, y, z, [0, 0, 0]); const b = 1 - sst(0.14, 0.5, y + 0.04 * Math.sin(z * 9)); let c = mix(red, belly, b * 0.95); const fi = Math.max(sst(1.0, 1.1, y), sst(0.47, 0.53, Math.abs(x)), sst(0.32, 0.5, -q[2] - 0.0)); c = mix(c, finC, fi); c = mix(c, lip, 0.8 * sst(1.0, 1.17, z)); return [...c, 0.34 + 2 * (1 - fi) * (1 - sst(0.62, 0.72, z))]; });
    const eyes = []; for (const s of [1, -1]) { eyes.push({ geo: bead(0.135, '#fdf6e6', 0.2).build(), bone: 0, at: [s * 0.335, 0.70, 0.80] }); eyes.push({ geo: bead(0.08).build(), bone: 0, at: [s * 0.405, 0.705, 0.835] }); eyes.push({ geo: bead(0.02, '#ffffff', 0.4).build(), bone: 0, at: [s * 0.462, 0.742, 0.872], dot: 1 }); }
    return { geo: g, bones: M, kind: 'FISH', eyes, face: V(0, 0.6, 0.95), faceR: 0.5, inner: '#fff1e6' };
  },
  cake() {
    const g = new Geo(), cream = '#fff4e4', pink = '#ff8fab', choco = '#5b2c1c', red = '#e5202e';
    // 접시
    g.lathe(0, 0, 0, [[0.001, 0.0], [0.75, 0.0], [0.8, 0.02], [1.12, 0.045], [1.2, 0.075], [1.2, 0.09], [1.1, 0.085], [0.8, 0.075], [0.001, 0.075]], '#e8f1f5', 0.12, 56);
    const tier = (y, r, h, col, drip) => { const pr = [[r * 0.96, y], [r, y + 0.03]]; for (let i = 1; i < 6; i++) pr.push([r, y + 0.03 + (h - 0.11) * i / 6]); pr.push([r, y + h - 0.075], [r * 0.985, y + h - 0.03], [r * 0.95, y + h - 0.005], [r * 0.9, y + h], [r * 0.6, y + h + 0.004], [r * 0.3, y + h + 0.004], [0.001, y + h + 0.004]); g.lathe(0, 0, 0, pr, col, 0.55, 64);
      if (drip) { // 흘러내린 시럽
        const S = 96, base = g.p.length / 3; g.begin(); const c = new T.Color(drip), len = (a) => 0.09 + 0.075 * (0.5 + 0.5 * Math.sin(a * 7 + r * 9)) + 0.09 * Math.pow(0.5 + 0.5 * Math.sin(a * 11 + 1.3 + r * 3), 3); const rows = [[0.55, 0.012, 0, 1, 0], [0.90, 0.016, 0, 1, 0], [0.985, 0.0, 0.7, 0.7, 0], [1.02, -0.05, 1, 0.05, 0.25], [1.022, -0.05, 1, 0, 0.8], [1.016, -0.05, 1, -0.3, 0.97], [0.995, -0.05, 0.4, -0.9, 1]];
        for (const [rr, dy, nr, ny, k] of rows) for (let i = 0; i <= S; i++) { const a = i / S * Math.PI * 2; g.vert(Math.cos(a) * r * rr, y + h + dy - k * len(a), Math.sin(a) * r * rr, Math.cos(a) * nr, ny, Math.sin(a) * nr, c, 0.16); }
        for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < S; i++) { const a = base + j * (S + 1) + i, b = a + 1, d = a + S + 1, e = d + 1; g.i.push(a, e, d, a, b, e); } }
      const n = Math.round(r * 2 * Math.PI / 0.235); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; swirl(Math.cos(a) * (r + 0.02), y + 0.0, Math.sin(a) * (r + 0.02), 0.095, cream); } };
    const swirl = (x, y, z, s, c) => { // 별 깍지로 비틀어 짠 생크림
      const base = g.p.length / 3, S = 20, PR = [[0.02, 0], [0.92, 0.0], [1.04, 0.22], [0.98, 0.46], [0.80, 0.66], [0.84, 0.82], [0.66, 1.04], [0.48, 1.22], [0.50, 1.34], [0.30, 1.56], [0.13, 1.82], [0.01, 2.02]], col = new T.Color(c), ph = x * 9 + z * 7; const at = (j, i) => { const [r, h] = PR[j], a = i / S * Math.PI * 2, k = 1 + 0.17 * Math.cos(a * 5 + h * 2.6 + ph) * Math.min(1, h * 5 + 0.2); return V(Math.cos(a) * r * k * s, h * s, Math.sin(a) * r * k * s); };
      g.begin?.(); for (let j = 0; j < PR.length; j++) for (let i = 0; i <= S; i++) { const p = at(j, i), a = at(Math.min(PR.length - 1, j + 1), i).sub(at(Math.max(0, j - 1), i)), b = at(j, i + 0.5).sub(at(j, i - 0.5)), n = a.cross(b).normalize(); if (n.x * p.x + n.z * p.z + n.y * 0.2 * s < 0) n.negate(); if (j === PR.length - 1) n.set(0, 1, 0); g.vert(x + p.x, y + p.y, z + p.z, n.x, n.y, n.z, col, 0.46); }
      for (let j = 0; j < PR.length - 1; j++) for (let i = 0; i < S; i++) { const a = base + j * (S + 1) + i, b = a + 1, d = a + S + 1, e = d + 1; g.i.push(a, d, e, a, e, b); } };
    const berry = (x, y, z, s, ry = 0) => { g.tf([x, y, z], [0.12, ry, 0.08], () => { g.lathe(0, 0, 0, [[0.001, s * 1.9], [s * 0.35, s * 1.72], [s * 0.72, s * 1.2], [s, s * 0.55], [s * 0.86, s * 0.16], [s * 0.4, 0], [0.001, 0]].reverse(), red, 0.22, 14); for (let i = 0; i < 22; i++) { const a = i * 2.4, u = 0.2 + (i % 7) / 8 * 1.3, rr = s * (u < 0.55 ? 0.93 : u < 1.2 ? 1.0 - (u - 0.55) * 0.42 : 0.73 - (u - 1.2) * 0.65); g.box(Math.cos(a) * rr, s * u, Math.sin(a) * rr, s * 0.07, s * 0.11, s * 0.07, '#ffd98a', 0.4, { r: 0 }); } }); };
    const leaf = (x, y, z, s) => { for (let i = 0; i < 6; i++) g.tf([x, y, z], [0, i / 6 * 6.283, 0], () => { g.quad([-s * 0.18, 0, 0], [s * 0.18, 0, 0], [0.01, s * 0.16, s * 0.85], [-0.01, s * 0.16, s * 0.85], '#4fa63a', 0.5, 1, 2); }); };
    tier(0.09, 1.0, 0.62, pink, '#ffe1ea'); tier(0.71, 0.74, 0.54, cream, choco); tier(1.25, 0.48, 0.46, pink, '#ffe1ea');
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.2; berry(Math.cos(a) * 0.87, 0.71, Math.sin(a) * 0.87, 0.1, a); } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; berry(Math.cos(a) * 0.61, 1.255, Math.sin(a) * 0.61, 0.085, a); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; swirl(Math.cos(a) * 0.35, 1.71, Math.sin(a) * 0.35, 0.095, cream); } berry(0, 1.72, 0, 0.19, 0.4); leaf(0, 2.05, 0, 0.16);
    return { geo: g.build(), bones: [new T.Matrix4()], kind: 'CAKE', eyes: [], face: V(0, 1.8, 0), faceR: 0.2, inner: '#ffe9c2' };
  },
  fridge() {
    const g = new Geo(), mint = '#7fd0c0', in_ = '#f4f8f8', x = 0.755, y0 = 0.09, y1 = 2.27, zb = -0.47, zf = 0.33; g.seg = 0.28;
    const b = (ax, bx, ay, by, az, bz, c, r = 0.03, m = 0.28) => g.box((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, bx - ax, by - ay, bz - az, c, m, { r });
    b(-x, x, y0, y1, zb, zb + 0.07, mint); b(-x, -x + 0.065, y0, y1, zb, zf, mint, 0.03); b(x - 0.065, x, y0, y1, zb, zf, mint, 0.03); b(-x, x, y1 - 0.08, y1, zb, zf, mint, 0.03); b(-x, x, y0, y0 + 0.08, zb, zf, mint, 0.03); b(-0.03, 0.03, y0 + 0.07, y1 - 0.07, zb + 0.06, zf - 0.01, in_, 0.01, 0.4);
    b(-x + 0.06, x - 0.06, y0 + 0.07, y1 - 0.07, zb + 0.065, zb + 0.08, in_, 0, 0.4); b(-x + 0.06, -x + 0.075, y0 + 0.07, y1 - 0.07, zb + 0.07, zf - 0.01, in_, 0, 0.4); b(x - 0.075, x - 0.06, y0 + 0.07, y1 - 0.07, zb + 0.07, zf - 0.01, in_, 0, 0.4);
    for (const s of [-1, 1]) for (const y of [0.62, 1.12, 1.62]) b(s > 0 ? 0.03 : -x + 0.07, s > 0 ? x - 0.07 : -0.03, y, y + 0.025, zb + 0.07, zf - 0.06, '#cfe6ea', 0.0, 0.12);
    const can = (cx, y, cz, r, h, c) => g.cyl(cx, y, cz, r, h, c, 0.3, 12, { seg: 0.3 });
    b(0.14, 0.52, 0.645, 0.87, -0.3, 0.12, '#c8262a', 0.03); b(0.13, 0.53, 0.86, 0.91, -0.31, 0.13, '#f4f1ea', 0.015); b(0.12, 0.55, 0.17, 0.4, -0.3, 0.12, '#4c8a57', 0.03); can(0.2, 1.145, 0.05, 0.055, 0.34, '#3f7d3a'); can(0.34, 1.145, 0.05, 0.055, 0.34, '#3f7d3a'); can(0.5, 1.145, 0.0, 0.07, 0.24, '#f2b63c'); b(0.2, 0.44, 1.645, 1.83, -0.2, 0.05, '#ffffff', 0.02); b(0.45, 0.6, 1.645, 1.93, -0.2, -0.05, '#5aa7d8', 0.01);
    for (let i = 0; i < 6; i++) g.lathe(-0.55 + i * 0.08, 1.645, 0.08, [[0.001, 0], [0.03, 0.015], [0.033, 0.04], [0.02, 0.075], [0.001, 0.085]], '#eac79c', 0.5, 9); g.lathe(-0.36, 1.145, -0.06, Array.from({ length: 9 }, (_, i) => [Math.max(0.001, Math.sin(i / 8 * Math.PI) * 0.17), 0.17 - Math.cos(i / 8 * Math.PI) * 0.17]), '#2f7d3b', 0.3, 18); b(-0.6, -0.2, 0.645, 0.78, -0.3, 0.1, '#f0dfae', 0.02); b(-0.56, -0.3, 0.79, 0.93, -0.25, 0.05, '#e8894a', 0.03); b(-0.62, -0.14, 0.17, 0.42, -0.32, 0.12, '#e0ecef', 0.03);
    for (const s of [-1, 1]) for (const z of [-0.38, 0.24]) can(s * 0.62, 0.0, z, 0.055, 0.1, '#3a3f42'); g.box(0, 0.13, zf + 0.005, 1.4, 0.05, 0.03, '#5c9a90', 0.4, { r: 0.01 });
    // 뒷면: 구불구불한 방열관, 기계실, 전선, 옆면 스티커
    { const zz = zb - 0.035, W = 0.56, pts = []; for (let i = 0; i < 9; i++) { const yy = 2.02 - i * 0.155, s = i % 2 ? 1 : -1; for (let k = 0; k <= 6; k++) pts.push([s * (W - 2 * W * k / 6), yy, zz]); for (let k = 1; k < 5; k++) { const a = k / 5 * Math.PI; if (i < 8) pts.push([-s * (W + Math.sin(a) * 0.075), yy - 0.0775 + Math.cos(a) * 0.0775, zz]); } } g.tube(pts, 0.015, '#23282b', 0.45, 7); for (let i = 0; i < 17; i++) g.box(-0.52 + i * 0.065, 1.40, zz - 0.012, 0.008, 1.36, 0.008, '#30373a', 0.5, { r: 0 });
      for (const s of [-1, 1]) for (const yy of [2.12, 0.68]) g.box(s * 0.5, yy, zb - 0.02, 0.05, 0.05, 0.05, '#4a5356', 0.4, { r: 0.008 });
      b(-0.60, 0.60, 0.16, 0.56, zb - 0.012, zb + 0.01, '#1d2224', 0.0, 0.7); g.tf([0.2, 0.33, zb - 0.05], [0, 0, Math.PI / 2], () => { g.lathe(0, 0, 0, [[0.001, -0.19], [0.07, -0.18], [0.115, -0.11], [0.12, 0], [0.115, 0.11], [0.07, 0.18], [0.001, 0.19]], '#0f1213', 0.32, 18); }); for (let i = 0; i < 6; i++) b(-0.54, -0.14, 0.22 + i * 0.05, 0.24 + i * 0.05, zb - 0.02, zb - 0.01, '#596366', 0, 0.5);
      g.tube([[-0.55, 0.5, zb - 0.02], [-0.6, 0.62, zb - 0.07], [-0.63, 0.95, zb - 0.06], [-0.62, 1.35, zb - 0.05], [-0.60, 1.62, zb - 0.06], [-0.63, 1.72, zb - 0.09], [-0.66, 1.60, zb - 0.10], [-0.665, 1.45, zb - 0.09]], 0.014, '#f1f1ec', 0.45, 7); g.box(-0.665, 1.41, zb - 0.09, 0.07, 0.09, 0.05, '#f1f1ec', 0.4, { r: 0.012 }); for (const s of [-1, 1]) g.cyl(-0.665 + s * 0.018, 1.335, zb - 0.09, 0.006, 0.05, '#c9b06a', 0.2, 6);
      for (const s of [-1, 1]) { const X = s * (x + 0.002), S = (y, z, h, w, c, t = 0) => g.box(X + s * t, y, z, 0.004, h, w, c, 0.6, { r: 0 }); S(1.62, -0.07, 0.36, 0.44, '#fff7e6'); S(1.62, -0.07, 0.32, 0.40, '#e23d2c', 0.001); for (const zc of [-0.16, 0.02]) { S(1.565, zc, 0.17, 0.045, '#fff7e6', 0.002); for (let i = 0; i < 6; i++) S(1.655 + i * 0.013, zc, 0.014, 0.125 - i * 0.021, '#fff7e6', 0.002); } } } // 위로 화살표 둘: 이쪽이 위
    // 문짝: 닫힌 자리에 만들어 두고 경첩으로 돌린다
    const door = (s) => { const d = new Geo(); d.seg = 0.28; const c = s * 0.38; d.box(c, 1.19, 0.41, 0.735, 2.12, 0.1, mint, 0.26, { r: 0.045 }); d.box(c, 1.19, 0.352, 0.68, 2.04, 0.02, '#e9f1f1', 0.4, { r: 0.0 }); for (const y of [0.45, 0.95, 1.5]) d.box(c, y, 0.31, 0.56, 0.12, 0.07, '#ffffff', 0.35, { r: 0.015 }); d.box(c - s * 0.12, 1.12, 0.31, 0.08, 0.24, 0.07, '#f6f3ea', 0.3, { r: 0.02 }); d.box(c + s * 0.05, 1.68, 0.31, 0.12, 0.2, 0.07, '#d84436', 0.3, { r: 0.02 }); d.box(c + s * 0.12, 1.12, 0.31, 0.09, 0.2, 0.07, '#e8b53c', 0.3, { r: 0.02 });
      const hx = s * 0.085; d.cyl(hx, 1.0, 0.52, 0.026, 0.72, '#f2f4f4', 0.12, 12, { seg: 0.3 }); for (const y of [1.04, 1.68]) d.box(hx, y, 0.485, 0.045, 0.045, 0.07, '#f2f4f4', 0.12, { r: 0.01 });
      if (s > 0) { d.box(c + 0.08, 1.78, 0.466, 0.17, 0.2, 0.008, '#fff6b8', 0.8, { r: 0 }); d.box(c + 0.08, 1.87, 0.474, 0.045, 0.045, 0.02, '#e5483c', 0.3, { r: 0.008 }); for (let i = 0; i < 3; i++) d.box(c + 0.07, 1.82 - i * 0.035, 0.4715, 0.1 - i * 0.02, 0.008, 0.002, '#5b5b5b', 0.8, { r: 0 }); } else { d.box(c - 0.05, 1.86, 0.462, 0.24, 0.055, 0.012, '#f2f4f4', 0.12, { r: 0.005 }); d.lathe(c - 0.1, 0, 0, [], '#fff', 0.3, 3); }
      return d.build(); };
    return { geo: g.build(), bones: [new T.Matrix4()], kind: 'FRIDGE', doors: [door(1), door(-1)], eyes: [], face: V(0.45, 1.85, 0.45), faceR: 0.2, inner: '#eef3f3' };
  },
  glass() {
    const out = []; const P = GLASS_PROFILE; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; const n = i < 1 ? 2 : 4; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
    out.forEach((o) => { o[0] = Math.max(0.001, o[0]); o[1] = Math.max(0, o[1]); }); const top = P[P.length - 1]; out.push([top[0], top[1]]);
    const outer = out.map((o) => [...o]); const rim = [[top[0] - 0.008, top[1] + 0.012], [top[0] - 0.02, top[1] + 0.008]]; const inner = out.filter((o) => o[1] > 1.1).map(([r, y]) => [Math.max(0.001, r - 0.03), y + 0.012]).reverse(); inner.push([0.2, 1.09], [0.08, 1.055], [0.001, 1.05]);
    const g = new Geo(); g.lathe(0, 0, 0, [...outer, ...rim, ...inner], '#ffffff', 0.05, 72); return { geo: g.build(), bones: [new T.Matrix4()], kind: 'GLASS', glass: true, eyes: [], face: V(0, 0.05, 0), faceR: 0.001, inner: '#e8f6f6' };
  },
};
