// 눈과 얼음. 세상에 붙은 눈(EXTRA)과 굴러다니는 눈덩이(OSNOW)가 같은 식을 쓴다.
export const SNOW_GLSL = /* glsl */`
// 눈 결정 반짝임: 거리에 맞춰 칸 크기를 두 배씩 바꾸어 늘 점 하나 크기로 보인다
float glint(vec3 p, vec3 V, float dist, float dens){ float s = max(dist, 1.2) * 0.0052, l = log2(s), a = fract(l); float o = 0.0; vec3 H = normalize(V + uSunDir); for (int k = 0; k < 2; k++) { float c = exp2(floor(l) + float(k)); vec3 q = p / c, id = floor(q), f = fract(q) - 0.5; vec3 h = hash33(id + 17.0), n = normalize(h * 2.0 - 1.0 + vec3(0.0, 0.35, 0.0)); float r = length(f - (h.zxy - 0.5) * 0.5); o += smoothstep(0.34, 0.08, r) * step(1.0 - dens, h.x) * pow(sat(dot(n, H)), 90.0) * (k == 0 ? 1.0 - a : a); } return o; }
`;
export const SNOW_OBJ = SNOW_GLSL + /* glsl */`
void snowObj(vec3 p, inout vec3 N, vec3 V, inout vec3 alb, inout float rough){ float n = texture2D(uNoise, p.xy * 0.45 + p.z * 0.31).r, m = texture2D(uNoise, p.zy * 1.7 + p.x * 0.7).g; alb = mix(vec3(0.70, 0.77, 0.90), vec3(0.90, 0.93, 0.97), smoothstep(0.25, 0.75, n * 0.6 + m * 0.4)); N = normalize(N + (vec3(texture2D(uNoise, p.yz * 1.3).g, texture2D(uNoise, p.zx * 1.3).g, texture2D(uNoise, p.xy * 1.3).g) - 0.5) * 0.35); rough = 0.75; }
`;
export const SNOW_EXTRA = SNOW_GLSL + /* glsl */`
void extraMat(float mid, vec3 p, vec3 Ng, vec3 V, float dist, float fade, vec4 lo, vec4 hi, float wallU, inout vec3 N, inout vec3 alb, inout float rough, inout float f0, inout vec3 emit, inout float spec, inout float wrp){
  if (mid > 19.5 && mid < 20.5) { // 눈
    alb = vec3(0.86, 0.90, 0.96); rough = 0.85; wrp = 0.25; emit += uSunCol * vec3(1.0, 0.95, 0.9) * glint(p, V, dist, 0.35) * 1.5 * fade;
  } else if (mid > 20.5 && mid < 21.5) { // 얼음
    alb = vec3(0.45, 0.68, 0.80); rough = 0.12; f0 = 0.05;
  }
}
`;
