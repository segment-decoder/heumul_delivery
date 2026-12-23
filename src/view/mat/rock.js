// 붉은 사암: 층층이 쌓인 결, 크림색 띠, 검은 물자국. 절벽(EXTRA)과 돌판·쿵돌이(OROCK)가 같은 식을 쓴다.
export const ROCK_GLSL = /* glsl */`
vec3 strata(float y, float n){ float a = texture2D(uNoise, vec2(0.137, y * 0.043)).r, b = texture2D(uNoise, vec2(0.61, y * 0.21)).g, c = texture2D(uNoise, vec2(0.37, y * 0.71)).g; vec3 k = mix(vec3(0.50, 0.17, 0.075), vec3(0.72, 0.31, 0.135), smoothstep(0.30, 0.70, a * 0.6 + b * 0.4)); k = mix(k, vec3(0.84, 0.55, 0.33), smoothstep(0.60, 0.78, b * 0.7 + a * 0.3 + (n - 0.5) * 0.2) * 0.8); return k * (0.82 + 0.36 * c); }
`;
export const ROCK_OBJ = ROCK_GLSL + /* glsl */`
#ifndef HEAD
uniform float uCr, uTop, uSd;
#endif
void rockObj(vec3 p, inout vec3 N, inout vec3 alb, inout float rough){ float n = texture2D(uNoise, p.xz * 0.5 + p.y * 0.3).r, m = texture2D(uNoise, p.xy * 1.7 + p.z * 1.3).g; alb *= 0.70 + 0.55 * mix(n, m, 0.5); rough = 0.9; }
`;
export const ROCK_EXTRA = ROCK_GLSL + /* glsl */`
void extraMat(float mid, vec3 p, vec3 Ng, vec3 V, float dist, float fade, vec4 lo, vec4 hi, float wallU, inout vec3 N, inout vec3 alb, inout float rough, inout float f0, inout vec3 emit, inout float spec, inout float wrp){
  if (mid > 19.5 && mid < 20.5) { alb = strata(p.y + (lo.r - 0.5) * 1.2, lo.r) * (0.75 + 0.5 * hi.g); rough = 0.95; } // 절벽
  else if (mid > 20.5 && mid < 21.5) { alb = vec3(0.80, 0.50, 0.28) * (0.85 + 0.3 * lo.r); rough = 0.95; } // 모래
}
`;
