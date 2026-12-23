// 붉은 사암: 층층이 쌓인 결, 크림색 띠, 검은 물자국. 절벽·땅(EXTRA)과 돌판·쿵돌이(OROCK)가 같은 식을 쓴다.
export const ROCK_GLSL = /* glsl */`
vec3 strata(float y, float n){ float a = texture2D(uNoise, vec2(0.137, y * 0.019)).r, b = texture2D(uNoise, vec2(0.61, y * 0.083)).g, c = texture2D(uNoise, vec2(0.37, y * 0.31)).g, d = texture2D(uNoise, vec2(0.83, y * 0.012)).r;
  vec3 k = mix(vec3(0.36, 0.105, 0.052), vec3(0.62, 0.225, 0.095), smoothstep(0.30, 0.70, a * 0.6 + b * 0.4)); k = mix(k, vec3(0.70, 0.40, 0.215), smoothstep(0.52, 0.70, b * 0.65 + d * 0.35 + (n - 0.5) * 0.12) * 0.75); k = mix(k, vec3(0.80, 0.62, 0.43), smoothstep(0.66, 0.74, c * 0.45 + d * 0.55) * 0.7); k = mix(vec3(dot(k, vec3(0.35, 0.5, 0.15))), k, 0.86); return k * (0.68 + 0.50 * c); }
`;
export const ROCK_OBJ = ROCK_GLSL + /* glsl */`
#ifndef HEAD
uniform float uCr, uTop, uSd;
#endif
void rockObj(vec3 p, inout vec3 N, inout vec3 alb, inout float rough){
  float n = texture2D(uNoise, p.xz * 0.31 + p.y * 0.2).r, m = texture2D(uNoise, p.xy * 0.9 + p.z * 0.7).g, f = texture2D(uNoise, p.xz * 1.9 + p.yy).g; float by = texture2D(uNoise, vec2(0.2 + p.x * 0.02, p.y * 0.55 + n * 0.1)).g;
  alb *= 0.62 + 0.42 * mix(n, m, 0.5) + 0.34 * f; alb *= mix(1.0, 0.72 + 0.56 * by, step(abs(N.y), 0.6)); float pit = smoothstep(0.64, 0.74, f) * smoothstep(0.45, 0.6, n); alb *= 1.0 - 0.35 * pit; rough = 0.92;
#ifdef HEAD
  vec3 TQ = vec3(0.045, 0.34, 0.33), BK = vec3(0.030, 0.020, 0.016); float ax = abs(p.x); float wear = smoothstep(0.30, 0.52, n * 0.6 + f * 0.4);
  float band = step(2.70, p.y) * step(p.y, 3.02); alb = mix(alb, TQ * (0.7 + 0.6 * m), band * wear * 0.92 * step(abs(N.y), 0.7)); float z7 = abs(abs(p.z) - 0.70);
  float eye = length(vec2(z7, (p.y - 1.66) * 1.1)); float fr = step(0.85, ax) * step(abs(N.y), 0.8); alb = mix(alb, vec3(0.86, 0.80, 0.66), smoothstep(0.215, 0.20, eye) * fr); alb = mix(alb, BK, smoothstep(0.105, 0.095, length(vec2(z7, p.y - 1.63))) * fr); alb = mix(alb, TQ * 0.9, smoothstep(0.30, 0.285, eye) * smoothstep(0.205, 0.22, eye) * fr * wear * 0.8);
  float mo = step(0.50, p.y) * step(p.y, 0.90) * step(abs(p.z), 1.16) * fr; float tooth = smoothstep(0.235, 0.215, abs(abs(abs(p.z) - 0.48) - 0.24)) * step(1.03, ax); alb = mix(alb, mix(BK * 1.6, vec3(0.80, 0.70, 0.52), step(1.06, ax) * step(abs(fract(p.z / 0.48) - 0.5), 0.42)), mo * 0.9); (void)0;
#else
  // 금: 밟고 있을수록 벌어진다. 안전한 돌판엔 둥근 무늬가 새겨져 있다
  vec2 q = p.xz * 0.40 + uSd; q += (texture2D(uNoise, q * 0.7).rg - 0.5) * 0.10; float w = texture2D(uNoise, q * 0.42).b, w2 = texture2D(uNoise, q * 0.95 + 0.4).b, top = step(0.6, N.y); float open = mix(0.012, 0.075, uCr) * (1.0 - uTop); float cr = smoothstep(open + 0.010, open * 0.4, w) * (1.0 - uTop); cr = max(cr, smoothstep(0.02 + 0.045 * uCr, 0.0, w2) * uCr * (1.0 - uTop)); alb *= 1.0 - 0.86 * cr; alb = mix(alb, alb * vec3(1.35, 1.05, 0.85), smoothstep(open + 0.05, open + 0.012, w) * (1.0 - cr) * uCr * 0.7);
  if (uTop > 0.5 && top > 0.5) { float r = length(p.xz), a = atan(p.z, p.x), ring = smoothstep(0.045, 0.030, abs(r - 0.52)) + smoothstep(0.045, 0.030, abs(r - 0.24)); ring = max(ring, smoothstep(0.028, 0.016, abs(fract(a / 6.2832 * 8.0) - 0.5) * r * 0.78) * step(0.29, r) * step(r, 0.47)); ring = sat(ring); float wear = smoothstep(0.22, 0.45, n * 0.5 + f * 0.5); alb = mix(alb, vec3(0.05, 0.36, 0.34) * (0.7 + 0.6 * m), ring * wear * 0.95); }
#endif
}
`.replace(' (void)0;', '');
export const ROCK_EXTRA = ROCK_GLSL + /* glsl */`
// 절벽 한 점의 색: 층, 물자국, 세로 금, 잔 층결
vec3 cliff(vec3 p, vec3 Ng, vec4 lo, vec4 hi, float u, float dist, inout vec3 N){
  float y = p.y + (lo.r - 0.5) * mix(1.0, 0.45, smoothstep(12.0, 45.0, dist)) + p.x * 0.012, st = 1.0 - abs(Ng.y); vec3 a = strata(y, lo.r); float nr = smoothstep(70.0, 25.0, dist), cl = smoothstep(26.0, 8.0, dist);
  float fb = texture2D(uNoise, vec2(u * 0.055, p.y * 0.26)).g, f2 = texture2D(uNoise, vec2(u * 0.33 + 0.3, p.y * 0.75)).g; a *= mix(1.0, 0.76 + 0.48 * fb, 0.85 * nr); a *= mix(1.0, 0.88 + 0.24 * f2, cl);
  float va = texture2D(uNoise, vec2(u * 0.075, p.y * 0.0075 + 0.4)).g, vb = texture2D(uNoise, vec2(u * 0.31 + 0.2, p.y * 0.016)).g, vn = smoothstep(0.52, 0.76, va * 0.62 + vb * 0.38) * st; a = mix(a, a * vec3(0.36, 0.33, 0.37) + vec3(0.006, 0.005, 0.008), vn * 0.72); float wa = smoothstep(0.62, 0.80, vb * 0.7 + (1.0 - va) * 0.3) * st; a = mix(a, a * 1.25 + vec3(0.05, 0.036, 0.022), wa * 0.35);
  vec2 cq = vec2(u * 0.105, p.y * 0.042) + (lo.rg - 0.5) * 0.05; float ck = texture2D(uNoise, cq).b, c2 = texture2D(uNoise, vec2(u * 0.30, p.y * 0.17) + 0.37 + (hi.rg - 0.5) * 0.02).b; a *= 1.0 - 0.62 * smoothstep(0.030, 0.004, ck) * nr * st; a *= 1.0 - 0.45 * smoothstep(0.040, 0.004, c2) * cl * st; a *= 0.84 + 0.32 * hi.g;
  vec2 g1 = gtex(vec2(u * 0.12, p.y * 0.36)).zw * vec2(0.12, 0.36), g2 = gtex(vec2(u * 0.8, p.y * 1.0) + 0.2).zw; vec3 t = normalize(vec3(-Ng.z, 0.0, Ng.x) + 1e-4); N = bump(N, t * (g1.x * 0.045 + g2.x * 0.008 * cl) + vec3(0.0, 1.0, 0.0) * (g1.y * 0.034 * nr + g2.y * 0.009 * cl), 1.0); return a; }
vec3 pathCol(vec2 q, vec4 lo, vec4 hi){ return mix(vec3(0.50, 0.225, 0.110), vec3(0.67, 0.350, 0.180), smoothstep(0.30, 0.68, lo.r)) * (0.78 + 0.42 * hi.g) * (0.93 + 0.14 * texture2D(uNoise, q * 0.8).g); }
float flatU(vec3 p, vec3 Ng, vec4 lo){ return abs(Ng.x) > abs(Ng.z) + (lo.g - 0.5) * 0.5 ? p.z : p.x + 31.7; }
void extraMat(float mid, vec3 p, vec3 Ng, vec3 V, float dist, float fade, vec4 lo, vec4 hi, float wallU, inout vec3 N, inout vec3 alb, inout float rough, inout float f0, inout vec3 emit, inout float spec, inout float wrp){
  if (mid < 19.5) return; vec2 q = p.xz;
  if (mid < 20.5) { // 절벽·바위. 색 r은 틈 그늘
    float cav = alb.r, cu = vM > 20.2 ? alb.g : flatU(p, Ng, lo); vec3 a = cliff(p, Ng, lo, hi, cu, dist, N); float du = smoothstep(0.55, 0.85, Ng.y + (hi.r - 0.5) * 0.3); a = mix(a, vec3(0.60, 0.315, 0.165) * (0.75 + 0.5 * hi.g), du * (vM > 20.2 ? 0.75 : 0.22)); alb = a * mix(0.22, 1.06, sat(cav)); rough = 0.94; f0 = 0.03;
  } else if (mid < 21.5) { // 바람 물결이 진 모래
    float w = texture2D(uNoise, q * 0.045).r, w2 = texture2D(uNoise, q * 0.013 + 0.4).r; float ph = q.x * 3.1 + q.y * 7.6 + w * 26.0 + w2 * 18.0 + sin(q.x * 0.7 + w * 6.0) * 1.3, s = sin(ph), rf = smoothstep(34.0, 9.0, dist) * smoothstep(0.80, 0.95, Ng.y) * smoothstep(0.32, 0.5, w + 0.12) * alb.g; float rp = s * 0.5 + 0.5; rp = rp * rp * (3.0 - 2.0 * rp);
    vec3 a = mix(vec3(0.60, 0.315, 0.150), vec3(0.76, 0.455, 0.235), 0.25 + 0.5 * lo.r); a *= 0.86 + 0.26 * hi.g; a *= 1.0 - 0.20 * (1.0 - rp) * rf; vec2 gd = normalize(vec2(3.1, 7.6)); N = normalize(N - vec3(gd.x, 0.0, gd.y) * cos(ph) * 0.30 * rf); float gr = texture2D(uNoise, q * 6.5).g; a *= mix(1.0, 0.82 + 0.36 * gr, smoothstep(9.0, 3.0, dist)); a = mix(a, vec3(0.42, 0.20, 0.10), smoothstep(0.70, 0.76, texture2D(uNoise, q * 1.3 + 0.3).g) * 0.35 * alb.b); if (alb.g < 0.99) a = mix(pathCol(q, lo, hi), a, smoothstep(0.10, 0.75, alb.g + (hi.r - 0.5) * 0.9 + (lo.g - 0.5) * 0.4)); alb = a * alb.r; emit += alb * vec3(0.13, 0.085, 0.055); rough = 0.92; wrp = 0.25;
  } else if (mid < 22.5) { // 땅: 가파르면 절벽, 눕으면 흙과 자갈
    float pk = sat((vM - 22.0) * 2.5); vec3 Nr = N; vec3 rk = cliff(p, Ng, lo, hi, flatU(p, Ng, lo), dist, Nr); float sl = Ng.y + (hi.r - 0.5) * 0.16 + (lo.g - 0.5) * 0.22, so = smoothstep(0.60, 0.78, sl); float pb = texture2D(uNoise, q * 0.55).b, p2 = texture2D(uNoise, q * 1.5 + 0.4).b, near = smoothstep(30.0, 8.0, dist);
    vec3 dirt = mix(vec3(0.44, 0.185, 0.085), vec3(0.64, 0.345, 0.175), smoothstep(0.30, 0.68, lo.r * 0.7 + hi.r * 0.3)); dirt *= 0.80 + 0.36 * hi.g; float gb = texture2D(uNoise, q * 0.021 + 0.6).r; dirt = mix(dirt, vec3(0.30, 0.25, 0.115) * (0.7 + 0.6 * hi.g), smoothstep(0.50, 0.66, gb + (lo.g - 0.5) * 0.4) * 0.60 * (1.0 - pk) * smoothstep(0.78, 0.92, Ng.y)); float bch = smoothstep(2.6, 0.7, p.y); dirt = mix(dirt, vec3(0.60, 0.40, 0.25) * (0.75 + 0.4 * hi.g), bch * 0.8); dirt = mix(dirt, vec3(0.20, 0.115, 0.07), smoothstep(0.28, 0.05, p.y) * 0.8);
    float stn = smoothstep(0.16, 0.24, pb) * smoothstep(0.55, 0.75, hi.r + (1.0 - pk) * 0.12); dirt = mix(dirt, mix(vec3(0.46, 0.215, 0.115), vec3(0.68, 0.43, 0.27), hi.g), stn * near * (0.55 - 0.35 * pk)); dirt *= 1.0 - 0.32 * smoothstep(0.10, 0.02, p2) * near * (1.0 - pk); vec3 pth = pathCol(q, lo, hi); dirt = mix(dirt, pth, pk); vec2 g3 = gtex(q * 1.6).zw; N = normalize(mix(Nr, normalize(Ng - vec3(g3.x, 0.0, g3.y) * 0.030 * near), so)); alb = mix(rk, dirt, so); rough = 0.95; f0 = 0.025;
  } else if (mid < 23.5) { // 신전 돌벽돌: 오래 닳은 마름돌
    vec2 u = abs(Ng.y) > 0.6 ? q : vec2(wallU, p.y); vec2 b = u / vec2(abs(Ng.y) > 0.6 ? 1.18 : 0.92, abs(Ng.y) > 0.6 ? 1.18 : 0.46); b.x += 0.5 * mod(floor(b.y), 2.0) + 0.23 * hash12(vec2(floor(b.y), 3.0)); vec2 id = floor(b), f = fract(b), e = min(f, 1.0 - f) * vec2(abs(Ng.y) > 0.6 ? 1.18 : 0.92, abs(Ng.y) > 0.6 ? 1.18 : 0.46); float h = hash12(id), jd = min(e.x, e.y) - 0.012 * hi.r, w = fwidth(jd) + 0.004, j = 1.0 - smoothstep(0.004, 0.012 + w, jd), ed = 1.0 - smoothstep(0.0, 0.06 + w, jd), vis = smoothstep(34.0, 12.0, dist);
    vec3 a = alb * mix(vec3(0.80, 0.68, 0.58), vec3(1.10, 1.06, 1.0), h) * (0.70 + 0.34 * lo.r + 0.30 * hi.g); a = mix(a, a * vec3(0.90, 0.60, 0.46), smoothstep(0.55, 0.8, lo.g)); float st = texture2D(uNoise, vec2(wallU * 0.35, p.y * 0.05)).g; a = mix(a, a * 0.55, smoothstep(0.55, 0.8, st) * (1.0 - abs(Ng.y)) * 0.7); a *= 1.0 - 0.72 * j * mix(0.45, 1.0, vis); a *= 1.0 + 0.10 * ed * (1.0 - j) * vis; if (Ng.y > 0.6) a = mix(a, vec3(0.70, 0.40, 0.21) * (0.8 + 0.4 * hi.g), smoothstep(0.52, 0.68, lo.r * 0.6 + hi.r * 0.4 + 0.10 * j) * 0.85); vec3 gn = vec3(gtex(u * 1.2).zw, 0.0); N = bump(N, abs(Ng.y) > 0.6 ? gn.xzy : normalize(vec3(-Ng.z, 0.0, Ng.x) + 1e-4) * gn.x + vec3(0.0, gn.y, 0.0), 0.014 * vis); alb = a; rough = 0.9;
  } else if (mid < 24.5) { // 선인장: 골은 어둡고 능선엔 가시자리가 점점이
    float rib = alb.r, k = alb.b; vec3 a = mix(vec3(0.045, 0.105, 0.040), vec3(0.185, 0.290, 0.105), rib); a = mix(a, vec3(0.34, 0.31, 0.15), k * 0.6); float sp = smoothstep(0.86, 0.98, rib) * step(0.35, fract(p.y * 9.0 + floor(alb.g * 40.0) * 0.37)); a = mix(a, vec3(0.78, 0.68, 0.48), sp * 0.72 * smoothstep(26.0, 9.0, dist)); alb = a * (0.8 + 0.4 * hi.g); rough = 0.6; wrp = 0.35;
  }
}
`;
