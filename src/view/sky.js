import * as T from '../../vendor/three.module.js';
import { U, COMMON } from './glsl.js';

// 하늘 파노라마를 한 번만 굽는다: 대기 색 + 광선으로 훑은 뭉게구름
export const SKY_BAKE = /* glsl */`
varying vec2 vUv; uniform vec3 uSunDir, sZen, sMid, sHor, sWarm, sGlow, sCSun, sCLo, sCHi; uniform vec4 sCov, sCi; uniform float sNight; uniform sampler2D uNoise;
#define PI 3.14159265
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p, int o){ float a = 0.5, s = 0.0, n = 0.0; for (int i = 0; i < 7; i++) { if (i >= o) break; s += a * vn(p); n += a; p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s / n; }
const float B0 = 900.0, B1 = 1750.0;
float dens(vec3 p, int o){
  float h = (p.y - B0) / (B1 - B0); if (h < 0.0 || h > 1.0) return 0.0;
  float big = fbm(vec3(p.xz * 0.00034 + vec2(3.2, 8.1), 0.5), 3); float cov = smoothstep(sCov.x, sCov.y, big);
  float puff = fbm(p * 0.0021 + 4.0, o);
  float shape = cov * smoothstep(0.0, 0.10, h) * (1.0 - smoothstep(0.25 + cov * 0.35, 1.0, h));
  return clamp((shape - (1.0 - puff) * 0.72) * 2.6, 0.0, 1.0);
}
vec3 air(vec3 d){
  float h = max(d.y, 0.0), mu = dot(d, uSunDir);
  vec3 zen = sZen, mid = sMid, hor = sHor;
  vec3 c = mix(mid, zen, smoothstep(0.08, 0.75, h)); c = mix(hor, c, 1.0 - exp(-h * 5.6));
  float az = max(0.0, dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz)));
  c = mix(c, sWarm, exp(-h * 7.0) * pow(az, 3.0) * 0.40);
  c += sGlow * (pow(max(mu, 0.0), 10.0) * 0.20 + pow(max(mu, 0.0), 120.0) * 0.8);
  return c;
}
void main(){
  float el = (vUv.y - 0.06) / 0.94 * PI * 0.5, a = (vUv.x - 0.5) * 2.0 * PI; vec3 d = vec3(cos(a) * cos(el), sin(el), sin(a) * cos(el));
  vec3 dd = vec3(d.x, max(d.y, 0.0), d.z); vec3 col = air(normalize(dd + vec3(0.0, 1e-3, 0.0)));
  float mu = dot(d, uSunDir);
  if (d.y > 0.012) {
    float t0 = B0 / d.y, t1 = min(B1 / d.y, t0 + 5200.0); const int N = 56; float dt = (t1 - t0) / float(N); float t = t0 + dt * h31(vec3(gl_FragCoord.xy, 1.0));
    float Tr = 1.0; vec3 L = vec3(0.0); float dist = 0.0, wsum = 0.0;
    float ph = 0.55 + 0.9 * pow(max(mu, 0.0), 6.0) + 0.25 * pow(max(-mu, 0.0), 2.0);
    for (int i = 0; i < N; i++) {
      vec3 p = d * t; float de = dens(p, 6);
      if (de > 0.01) {
        float od = 0.0; for (int k = 1; k <= 5; k++) od += dens(p + uSunDir * float(k * k) * 26.0, 4) * float(k) * 0.55;
        float h = (p.y - B0) / (B1 - B0); float sun = exp(-od * 1.05) * (1.0 - exp(-de * 6.0) * 0.5);
        vec3 li = sCSun * sun * ph + mix(sCLo, sCHi, h) * 0.72;
        float ab = 1.0 - exp(-de * dt * 0.0105); L += Tr * ab * li; dist += Tr * ab * t; wsum += Tr * ab; Tr *= 1.0 - ab; if (Tr < 0.01) break;
      }
      t += dt;
    }
    float far = wsum > 0.0 ? dist / wsum : 0.0; float haze = 1.0 - exp(-far * 0.000085); vec3 cl = mix(L, air(normalize(vec3(d.x, 0.02, d.z))) * (1.0 - Tr), haze);
    col = col * Tr + cl;
    // 높은 새털구름
    vec2 q = d.xz / d.y; float ci = texture2D(uNoise, q * vec2(0.055, 0.16) + 0.3).r * 0.6 + texture2D(uNoise, q * vec2(0.12, 0.42) + 0.1).g * 0.4; col = mix(col, sCi.rgb, smoothstep(0.5, 0.78, ci) * sCi.a * smoothstep(0.06, 0.4, d.y) * Tr);
  }
  if (sNight > 0.5) { // 비구름 낀 밤하늘: 아래에서 도시 불빛이 비친다
    vec2 q = d.xz / (d.y + 0.22); float n = fbm(vec3(q * 1.3, 1.0), 6), m = fbm(vec3(q * 3.1 + 7.0, 2.0), 5), k = smoothstep(0.32, 0.72, n * 0.65 + m * 0.35); col = mix(sZen, sMid, k); col = mix(sHor * (0.75 + 0.5 * m), col, 1.0 - exp(-max(d.y, 0.0) * 4.2)); }
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeSkyDome(sea = true) {
  const m = new T.ShaderMaterial({
    uniforms: U, side: T.BackSide, depthWrite: false, defines: sea ? { SEA: 1 } : {},
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: COMMON + `varying vec3 vD; uniform vec3 uSunDisc;
      float h1(float x){ return fract(sin(x * 127.1 + 3.1) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(h1(i), h1(i + 1.0), f); }
      float isle(float az, float f){ float x = az * (2.6 + f * 1.3) + f * 13.7 + 40.0, e = smoothstep(0.50 + 0.05 * f, 0.92, n1(x) * 0.75 + n1(x * 2.1 + 5.0) * 0.38); float r = 0.62 * n1(x * 3.7 + 2.0) + 0.28 * n1(x * 8.3 + 7.0) + 0.07 * n1(x * 21.0) + 0.03 * n1(x * 47.0); return e * (0.35 + 0.95 * r) * (f < 0.5 ? 0.048 : f < 1.5 ? 0.036 : 0.019); }
      void main(){ vec3 d = normalize(vD); vec3 e = vec3(d.x, max(d.y, 0.0), d.z);
      vec2 uv = skyUV(normalize(e)); vec3 c = textureLod(uSky, uv, 0.0).rgb; float mu = dot(d, uSunDir); c += uSunDisc * smoothstep(0.99955, 0.9998, mu) + uSunDisc * vec3(0.111, 0.108, 0.106) * pow(sat(mu), 700.0) * 1.2;
#ifdef SEA
      vec3 hz = horizonCol(d); c = mix(hz, c, smoothstep(0.0, 0.07, d.y));
      // 수평선에 걸친 섬 세 겹: 오래 깎여 둥근 능선, 아래는 물안개에 잠기고 볕 드는 쪽 등성이가 살짝 밝다
      { float az = atan(d.z, d.x), w = fwidth(d.y) * 0.9 + 1e-5; vec2 sd = normalize(uSunDir.xz);
        for (int i = 0; i < 3; i++) { float f = float(i), h = isle(az, f), k = smoothstep(h + w, h - w, d.y) * smoothstep(0.0004, 0.0016, h); if (k <= 0.0) continue;
          float y = d.y / max(h, 1e-4), e = 0.004, sl = (isle(az + e, f) - isle(az - e, f)) / (2.0 * e), fold = n1(az * (26.0 + 9.0 * f) + y * 1.7 + f * 9.1) - 0.5 + (n1(az * (61.0 + 20.0 * f) - y * 2.3 + 4.0) - 0.5) * 0.5;
          vec3 b = hz * (f < 0.5 ? vec3(0.80, 0.88, 0.95) : f < 1.5 ? vec3(0.62, 0.74, 0.84) : vec3(0.42, 0.55, 0.60)); float lit = clamp(-sl * 1.6 * sign(d.x * sd.y - d.z * sd.x) + fold * 0.9, -1.0, 1.0); b *= 1.0 + lit * (0.04 + 0.05 * f); b = mix(b, uFogCol * 0.98, 0.10 + (0.62 - 0.16 * f) * exp(-d.y / (0.0065 - 0.0012 * f))); c = mix(c, b, k); } }
      c = mix(c, seaFar(d), smoothstep(0.0, -fwidth(d.y) * 1.5, d.y));
#else
      c = mix(uFogCol, c, smoothstep(-0.02, 0.10, d.y));
#endif
      gl_FragColor = vec4(c, 1.0); }`,
  });
  const s = new T.Mesh(new T.SphereGeometry(1, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; s.name = 'sky'; return s;
}
