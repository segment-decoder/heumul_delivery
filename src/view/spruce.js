// 눈 쌓인 가문비나무. 가지 하나를 실제로 그린 다음(윗면은 눈, 아랫면은 솔잎) 처진 지붕 모양 판에 입혀 돌려 붙인다.
import * as T from '../../vendor/three.module.js';
import { COMMON, CUTAWAY } from './glsl.js';
import { mk } from './materials.js';
import { Buf, LEAF_V, alphaMips } from './plants.js';
import { mulberry32 } from '../sim/rng.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), C = 512;
function paint() { // [솔잎 가지][눈 덮인 가지] / [늘어진 잔가지][마른 풀]
  const c = document.createElement('canvas'); c.width = c.height = C * 2; const g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; const hsl = (h, s, l) => `hsl(${h} ${s}% ${l}%)`, cell = (i, j, f) => { g.save(); g.beginPath(); g.rect(i * C, j * C, C, C); g.clip(); g.translate(i * C + C / 2, j * C + C / 2); f(); g.restore(); };
  const bough = (R) => { const rr = (a, b) => a + (b - a) * R(), S = [{ p: [[0, 250], [rr(-6, 6), 0], [rr(-10, 10), -236]], n: 60, k: 1 }], at = (q, t) => { const [a, b, d] = q, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]; };
    for (let i = 0; i < 34; i++) { const t = 0.06 + 0.9 * i / 34, s = i % 2 ? 1 : -1, o = at(S[0].p, t), L = 235 * Math.pow(1 - t, 0.72) * (0.55 + 0.45 * Math.min(1, t * 6)) * rr(0.82, 1.1) + 14, a = -Math.PI / 2 + s * rr(0.88, 1.05), e = [clamp(o[0] + Math.cos(a) * L, -240, 240), Math.max(-244, o[1] + Math.sin(a) * L)], m = [o[0] + (e[0] - o[0]) * 0.55, o[1] + (e[1] - o[1]) * 0.42 + 6]; const sh = { p: [o, m, e], n: Math.round(L / 3), k: 0.9, L }; S.push(sh);
      if (L > 60) for (let q = 0; q < Math.floor(L / 34); q++) { const tt = 0.25 + 0.6 * q / (L / 34), oo = at(sh.p, tt), l2 = L * 0.36 * (1 - tt) + 16, a2 = a + (q % 2 ? 1 : -1) * rr(0.55, 0.85); S.push({ p: [oo, [oo[0] + Math.cos(a2) * l2 * 0.5, oo[1] + Math.sin(a2) * l2 * 0.5], [clamp(oo[0] + Math.cos(a2) * l2, -244, 244), clamp(oo[1] + Math.sin(a2) * l2, -246, 250)]], n: Math.round(l2 / 3), k: 0.8, L: l2 }); } }
    return { S, at, rr }; };
  const needles = ({ S, at, rr }, R, lit) => { for (const s of S) { g.strokeStyle = '#4a3524'; g.lineWidth = s === S[0] ? 6 : 2.6; g.beginPath(); g.moveTo(...s.p[0]); g.quadraticCurveTo(...s.p[1], ...s.p[2]); g.stroke(); } const N = []; for (const s of S) for (let i = 0; i < s.n * 2; i++) { const t = (i + R()) / (s.n * 2), o = at(s.p, t), q = at(s.p, Math.min(1, t + 0.04)), z = at(s.p, Math.max(0, t - 0.04)), a = Math.atan2(q[1] - z[1], q[0] - z[0]) + (i % 2 ? 1 : -1) * rr(0.35, 0.95), l = rr(13, 21) * s.k; N.push([o[0], o[1], o[0] + Math.cos(a) * l, o[1] + Math.sin(a) * l, R()]); } N.sort((a, b) => a[4] - b[4]); N.forEach(([x, y, u, v], i) => { const k = i / N.length; g.strokeStyle = hsl(rr(128, 158), rr(22, 34), (7 + 17 * k + rr(-2, 4)) * lit); g.lineWidth = rr(1.9, 2.8); g.beginPath(); g.moveTo(x, y); g.lineTo(clamp(u, -252, 252), clamp(v, -252, 254)); g.stroke(); }); };
  const R0 = mulberry32(31), B = bough(R0); cell(0, 0, () => needles(B, mulberry32(5), 0.85));
  cell(1, 0, () => { const R = mulberry32(5), rr = (a, b) => a + (b - a) * R(); needles(B, R, 1.1); const D = []; for (const s of B.S) { const L = s.L || 480; let gap = R() < 0.12 ? 3 : 0; for (let d = 6; d < L - 4; d += 7) { if (gap > 0) { gap--; continue; } if (R() < 0.055) gap = 2 + Math.floor(R() * 3); const t = d / L, o = B.at(s.p, t), e = Math.min(1, Math.min(t * 5 + 0.4, (1 - t) * 3.4 + 0.25)); D.push([o[0] + rr(-3, 3), o[1] + rr(-3, 3), rr(9, 14.5) * e * (s === B.S[0] ? 1.25 : 1) * (L < 60 ? 0.72 : 1)]); } }
    for (const [ox, oy, k, col] of [[3.5, 5, 1.06, '#7f93b8'], [1.5, 2, 1, '#b9c8e2'], [-0.5, -1, 0.9, '#e4ebf6'], [-2, -3, 0.62, '#fbfcff']]) { g.fillStyle = col; for (const [x, y, r] of D) { g.beginPath(); g.ellipse(clamp(x + ox, -238, 238), clamp(y + oy, -240, 248), r * k, r * k * 0.88, x * 0.1, 0, 7); g.fill(); } } });
  cell(0, 1, () => { const R = mulberry32(9), rr = (a, b) => a + (b - a) * R(); const N = []; for (let i = 0; i < 46; i++) { const x = -246 + i * 10.9 + rr(-3, 3), l = rr(170, 440), P = []; let px = x, py = -250, a = Math.PI / 2 + rr(-0.2, 0.2); for (let k = 0; k < 24; k++) { P.push([px, py, a]); px += Math.cos(a) * l / 24; py += Math.sin(a) * l / 24; a += rr(-0.05, 0.05); } for (const q of P) for (let m = 0; m < 6; m++) { const b = q[2] + (m % 2 ? 1 : -1) * rr(0.3, 0.9), ll = rr(12, 20); N.push([q[0], q[1] + rr(-4, 4), q[0] + Math.cos(b) * ll, q[1] + Math.sin(b) * ll, R()]); } } N.sort((a, b) => a[4] - b[4]); N.forEach(([x, y, u, v], i) => { const k = i / N.length; g.strokeStyle = hsl(rr(125, 155), rr(20, 32), 5 + 13 * k + rr(-2, 3)); g.lineWidth = rr(2, 3); g.beginPath(); g.moveTo(x, y); g.lineTo(clamp(u, -254, 254), clamp(v, -256, 246)); g.stroke(); }); });
  cell(1, 1, () => { const R = mulberry32(12), rr = (a, b) => a + (b - a) * R(); for (let i = 0; i < 54; i++) { const x0 = rr(-70, 70), a = -Math.PI / 2 + x0 / 120 + rr(-0.35, 0.35), l = rr(200, 470), ex = clamp(x0 + Math.cos(a) * l, -240, 240), ey = Math.max(-240, 254 + Math.sin(a) * l), h = rr(28, 42), li = rr(30, 58); g.strokeStyle = hsl(h, rr(30, 46), li); g.lineWidth = rr(2.4, 4.4); g.beginPath(); g.moveTo(x0, 256); g.quadraticCurveTo(x0 + (ex - x0) * 0.2, 256 - l * 0.6, ex, ey); g.stroke(); if (R() < 0.6) { const n = 9; for (let k = 0; k < n; k++) { const t = k / n, y = ey + 60 * t, xx = ex + (x0 - ex) * 0.16 * t; g.strokeStyle = hsl(h + 4, 40, li + rr(0, 16)); g.lineWidth = 4; g.beginPath(); g.moveTo(xx, y); g.lineTo(clamp(xx + (k % 2 ? 9 : -9), -250, 250), y - 13); g.stroke(); } } } });
  return alphaMips(g, C * 2);
}
// 먼 숲: 나무 한 그루를 통째로 그린 그림 넷
let IMP = null; const IW = 256, IH = 512;
function paintFar() {
  const c = document.createElement('canvas'); c.width = c.height = IW * 4; const g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round'; g.lineJoin = 'round'; const R = mulberry32(3), rr = (a, b) => a + (b - a) * R();
  for (let v = 0; v < 8; v++) { g.save(); g.translate((v % 4) * IW + IW / 2, (v >> 2) * IH + IH - 8); const H = IH - 22, W = rr(92, 118); g.strokeStyle = '#2a211c'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -H * 0.5); g.stroke();
    const L = []; for (let i = 0; i < 210; i++) { const t = 0.05 + 0.95 * Math.pow(i / 210, 0.8), a = rr(0, 6.283); L.push([t, a]); } L.sort((p, q) => (p[0] * 14 | 0) - (q[0] * 14 | 0) || Math.sin(p[1]) - Math.sin(q[1]));
    for (const [t, a] of L) { const y = -H * t, r = W * Math.pow(1 - t, 0.82) * rr(0.8, 1.12) + 4, x = Math.cos(a) * r, f = Math.sin(a), d = r * (0.42 - 0.35 * t) + f * r * 0.16, sh = 0.62 + 0.38 * (f * 0.5 + 0.5) + 0.12 * (r / W), n = 9; const P = (s) => [x * s, y + d * s * s - 4 * Math.sin(s * 3.14)];
      for (let m = 0; m < n * 3; m++) { const s = 0.15 + 0.85 * m / (n * 3), [px, py] = P(s), l = rr(8, 17) * (0.5 + 0.6 * (1 - t)); g.strokeStyle = `hsl(${rr(140, 165)} ${rr(18, 30)}% ${rr(6, 15) * sh}%)`; g.lineWidth = rr(2, 4); g.beginPath(); g.moveTo(px, py); g.lineTo(px + rr(-5, 5) + Math.sign(x) * 3, py + l); g.stroke(); }
      g.strokeStyle = `hsl(150 20% ${11 * sh}%)`; g.lineWidth = 6; g.beginPath(); for (let k = 0; k <= 4; k++) g.lineTo(...P(k / 4)); g.stroke(); if (R() < 0.86) for (let m = 0; m < 7; m++) { const s = 0.28 + 0.72 * (m + R()) / 7, [px, py] = P(s), k = rr(2.6, 5.4) * (0.55 + 0.6 * (1 - t)); g.fillStyle = `hsl(215 ${rr(18, 34)}% ${rr(70, 95) * (0.78 + 0.22 * sh)}%)`; g.beginPath(); g.ellipse(px, py - k * 0.5, k * 1.35, k * 0.72, 0.35 * Math.sign(x), 0, 7); g.fill(); } }
    g.restore(); }
  return alphaMips(g, IW * 4);
}
const farGeo = (v) => { const B = new Buf(), u0 = (v % 4) / 4, v0 = 1 - ((v >> 2) + 1) / 2; for (const a of [0.4, 1.97]) { const s = V(Math.cos(a), 0, Math.sin(a)), id = []; for (const [x, y] of [[-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) id.push(B.v(V(s.x * x * 0.255, y * 1.02 - 0.015, s.z * x * 0.255), V(s.x * x * 0.9, 0.42, s.z * x * 0.9).normalize(), u0 + (0.5 + x * 0.496) / 4, 1 - (v0 + (0.004 + y * 0.992) / 2), [1, 1, 1, 0.62 + 0.38 * y], [0, 0.5])); for (const k of [0, 1]) B.i.push(id[k], id[k + 1], id[k + 3], id[k + 1], id[k + 4], id[k + 3]); } return B.geo(); };
let ATL = null;
const F = /* glsl */`
varying vec3 vP, vN; varying vec4 vT; varying vec2 vU; varying float vK; uniform sampler2D uAtlas;
void main(){
  cutaway(vP, gl_FragCoord.xy); vec3 V = normalize(uEye - vP), N = normalize(vN), alb = vT.rgb; float a = 1.0, sn = 0.0, ao = vT.a; bool leaf = vK >= 0.0;
#ifdef IMPOSTOR
  { vec4 t = texture2D(uAtlas, vU); a = t.a; vec3 q = t.rgb * t.rgb; sn = smoothstep(0.20, 0.45, q.g); alb *= q * mix(1.0, 0.95, sn); if (dot(N, V) < 0.0) N.xz *= -0.4; N = normalize(N); vec3 gn = normalize(cross(dFdx(vP), dFdy(vP)) + 1e-9); a *= mix(1.0, smoothstep(0.10, 0.42, abs(dot(gn, V))), 0.9); }
#else
  if (leaf) { vec2 u = vU; bool bo = u.y < 0.5, top = bo && gl_FrontFacing; if (top) u.x += 0.5; vec4 t = texture2D(uAtlas, u); a = t.a; vec3 q = t.rgb * t.rgb; sn = top ? smoothstep(0.22, 0.5, q.g) : 0.0; alb = mix(alb * q * 1.05, q * vec3(0.93, 0.95, 0.98), sn); if (bo && !top) ao *= 0.55; vec3 gn = normalize(cross(dFdx(vP), dFdy(vP)) + 1e-9); a *= mix(1.0, smoothstep(0.02, 0.16, abs(dot(gn, V))), 0.8); float fr = smoothstep(38.0, 150.0, length(uEye - vP)); alb = mix(alb, mix(vec3(0.040, 0.062, 0.058), alb, 0.34 + 0.2 * vT.a), fr); ao *= 1.0 - 0.35 * fr; } // 멀면 가지 사이 그늘이 섞여 어두워진다
  else { float b = texture2D(uNoise, vec2(vU.x * 0.9, vU.y * 0.25)).b; alb *= 0.5 + 0.6 * smoothstep(0.02, 0.3, b); }
#endif
#ifdef A2C
  if (leaf) { a = clamp((a - 0.5) / max(fwidth(a), 0.02) + 0.5, 0.0, 1.0); if (a < 0.02) discard; }
#else
  if (a < 0.5) discard; a = 1.0;
#endif
  float nl = dot(N, uSunDir), sh = shadowS(vP + uSunDir * (leaf ? 0.14 : 0.03), N, 0.6, gl_FragCoord.xy) * shadowD(vP, N, 0.6, gl_FragCoord.xy, 0.03); float w = sat((nl + 0.35) / 1.35); w = mix(w * w, w * sqrt(w), sn);
  vec3 c = alb * (hemi(N) * mix(ao, 1.0, sn * 0.35) * mix(1.0, ssao(), 0.6) + uSunCol * w * sh * mix(ao, 1.0, 0.35) * 0.62);
  if (leaf) { float bk = pow(sat(dot(-V, uSunDir) * 0.5 + 0.5), 4.0); c += alb * uSunCol * bk * sh * 0.40 * mix(1.0, 0.6, sn); }
  gl_FragColor = vec4(fogged(c, vP), a);
}`;
const mat = (msaa, far) => { if (far) IMP ||= paintFar(); else ATL ||= paint(); const m = mk({ uniforms: { uAtlas: { value: far ? IMP : ATL } }, defines: { ...(msaa ? { A2C: 1 } : {}), ...(far ? { IMPOSTOR: 1 } : {}) }, vertexShader: LEAF_V, fragmentShader: COMMON + CUTAWAY + F, side: T.DoubleSide }); m.alphaToCoverage = !!msaa; return m; };
const depth = () => mk({ uniforms: { uAtlas: { value: ATL } }, vertexShader: LEAF_V, fragmentShader: 'varying vec3 vP, vN; varying vec4 vT; varying vec2 vU; varying float vK; uniform sampler2D uAtlas; void main(){ if (vK >= 0.0 && texture2D(uAtlas, vU).a < 0.42) discard; gl_FragColor = vec4(1.0); }', side: T.DoubleSide, colorWrite: false });

// 키 1짜리 나무 (심을 때 키만큼 키운다)
function tree(seed, lod) {
  const R = mulberry32(seed), rr = (a, b) => a + (b - a) * R(), B = new Buf(), N = [172, 84, 36][lod], SG = [4, 3, 2][lod], fat = [1, 1.28, 1.75][lod], R0 = rr(0.215, 0.25), PHI = 2.39996, T0 = 0.07; const lean = [rr(-0.02, 0.02), rr(-0.02, 0.02)], ax = (y) => V(lean[0] * y * y, y, lean[1] * y * y);
  const S = lod ? 5 : 9, rings = lod ? 3 : 7; let prev = null; for (let j = 0; j <= rings; j++) { const y = j / rings * 0.93 - 0.03, r = 0.016 * (1 - Math.max(0, y)) + 0.003 + (y < 0.02 ? 0.006 : 0), o = ax(y), ring = []; for (let i = 0; i <= S; i++) { const a = i / S * 6.2832, n = V(Math.cos(a), 0.05, Math.sin(a)); ring.push(B.v(o.clone().addScaledVector(n, r), n, i / S * 1.2, y * 14, [0.20, 0.15, 0.12, 0.55], [y * 0.5, -1])); } if (prev) for (let i = 0; i < S; i++) B.i.push(prev[i], ring[i], prev[i + 1], prev[i + 1], ring[i], ring[i + 1]); prev = ring; }
  for (let k = 0; k < N; k++) {
    const f = (k + rr(0, 0.9)) / N, t = 1 - Math.pow(1 - f, 1.32), y = T0 + (0.985 - T0) * t, whorl = Math.round(y * 26) / 26, yy = y + (whorl - y) * 0.55, a = k * PHI + rr(-0.25, 0.25), L = (R0 * Math.pow(1 - t, 0.86) * rr(0.8, 1.14) * (t < 0.06 ? 0.86 : 1) + 0.022) * (1 + (fat - 1) * 0.35), W = L * 0.52 * fat, s0 = -0.12 + 0.95 * Math.pow(t, 1.7) + rr(-0.10, 0.10), cv = -0.52 + 0.30 * t + rr(-0.1, 0.06), dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x), o = ax(yy), tw = rr(-0.16, 0.16), br = rr(0.85, 1.15), ph = R(), id = []; const at = (s) => o.clone().addScaledVector(dir, L * s * (1 - 0.10 * s)).add(V(0, L * (s0 * s + cv * s * s + 0.16 * s * s * s), 0)).addScaledVector(side, L * 0.10 * tw * Math.sin(s * 3));
    for (let i = 0; i <= SG; i++) { const s = i / SG, p = at(s), tn = at(Math.min(1, s + 0.05)).sub(at(Math.max(0, s - 0.05))).normalize(), up = side.clone().cross(tn).normalize(); if (up.y < 0) up.negate(); const ao = clamp(0.30 + 0.78 * s, 0, 1) * (0.72 + 0.28 * t); for (const u of [-1, 0, 1]) { const q = p.clone().addScaledVector(side, u * W).addScaledVector(up, -Math.abs(u) * W * (0.42 + 0.18 * (1 - t)) + u * tw * W); const n = up.clone().multiplyScalar(0.72).addScaledVector(side, u * 0.62).addScaledVector(dir, 0.18 + 0.25 * s).normalize(); id.push(B.v(q, n, (0.5 + u * 0.488) / 2, (0.5 + (0.5 - s) * 0.976) / 2, [br, br * 1.02, br, ao], [(0.25 + s) * 0.35 * (0.3 + t), ph])); } }
    for (let i = 0; i < SG; i++) for (let j = 0; j < 2; j++) { const q = i * 3 + j; B.i.push(id[q], id[q + 1], id[q + 3], id[q + 1], id[q + 4], id[q + 3]); }
    if (lod < 2 && (!lod || k % 2)) { const n3 = lod ? 2 : 3, h = L * rr(0.17, 0.26) * fat + 0.008, jd = []; for (let i = 0; i <= n3; i++) { const s = 0.12 + 0.84 * i / n3, p = at(s), ao = clamp(0.24 + 0.5 * s, 0, 1); for (const v of [0, 1]) jd.push(B.v(p.clone().add(V(0, -v * h * (1 - 0.5 * s), 0)), side.clone().multiplyScalar(0.3).add(V(0, 0.2, 0)).add(dir).normalize(), s * 0.488 + 0.006, (1.012 + v * 0.976) / 2, [br * 0.85, br * 0.88, br * 0.85, ao], [(0.25 + s) * 0.35 * (0.3 + t), ph])); } for (let i = 0; i < n3; i++) { const q = i * 2; B.i.push(jd[q], jd[q + 1], jd[q + 2], jd[q + 2], jd[q + 1], jd[q + 3]); } }
  }
  return B.geo();
}
function tuft(seed) { const R = mulberry32(seed), rr = (a, b) => a + (b - a) * R(), B = new Buf(); for (let c = 0; c < 4; c++) { const a = c / 4 * 3.14 + rr(-0.2, 0.2), s = V(Math.cos(a), 0, Math.sin(a)), h = rr(0.85, 1.1), ph = R(), id = []; for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) id.push(B.v(V(s.x * x * 0.42, y * h - 0.06, s.z * x * 0.42).add(V(rr(-0.03, 0.03), 0, 0)), V(0, 1, 0.1).normalize(), (1.5 + x * 0.488) / 2, (1.988 - y * 0.976) / 2, [1.05, 1, 0.95, 0.9], [y * 1.6, ph])); B.i.push(id[0], id[1], id[2], id[0], id[2], id[3]); } return B.geo(); }

// trees: [{x,y,z,h}], tufts: [{x,y,z,s}], near: 가까이 볼 점들
export function plantSpruces(G, trees, tufts, near, msaa) {
  const m0 = mat(msaa), mf = mat(msaa, true), dm = depth(), casters = [], m4 = new T.Matrix4(), q = new T.Quaternion(), UP = V(0, 1, 0), R = mulberry32(77), col = new T.Color();
  const add = (geo, L, cast, mt = m0) => { if (!L.length) return; const m = new T.InstancedMesh(geo, mt, L.length); L.forEach((o, i) => { const w = o.h * (0.88 + R() * 0.3); m.setMatrixAt(i, m4.compose(V(o.x, o.y, o.z), q.setFromAxisAngle(UP, R() * 6.28), V(w, o.h, w))); const k = 0.82 + R() * 0.34; m.setColorAt(i, col.setRGB(k * (0.92 + R() * 0.2), k, k * (0.92 + R() * 0.14))); }); m.frustumCulled = false; m.userData.depthMat = dm; G.add(m); if (cast) casters.push(m); };
  const d = (o) => Math.min(...near.map(([x, z]) => Math.hypot(o.x - x, o.z - z))), S = [[], [], [], []]; for (const t of trees) { const r = d(t); S[r < 24 ? 0 : r < 62 ? 1 : r < 118 ? 2 : 3].push(t); }
  [3, 2, 2].forEach((n, l) => { for (let v = 0; v < n; v++) add(tree(900 + l * 50 + v * 7, l), S[l].filter((_, i) => i % n === v), true); }); for (let v = 0; v < 8; v++) add(farGeo(v), S[3].filter((_, i) => i % 8 === v), false, mf); add(tuft(3), tufts.filter((_, i) => i % 2), false); add(tuft(8), tufts.filter((_, i) => !(i % 2)), false);
  return casters;
}
