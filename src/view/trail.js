// 길 자국: 창고 문에서 배달할 문까지 길바닥에 이어진 길. 모퉁이 너머로 어디가 길인지 바닥만 보고 안다.
//   동네마다 그 동네에 있을 법한 것으로 그린다: 언덕=벽돌 길, 눈꽃=썰매 자국, 네온=바닥에 박힌 등(지나오면 꺼진다), 협곡=흰 돌을 늘어놓은 오솔길
//   길 가운데 선(Level.path)을 둥글려 위에서 내려다본 그림(uTrail: 옆으로 얼마, 높이, 몇 m째, 있나)에 구워 두고, 안 움직이는 바닥 재질이 읽는다
import * as T from '../../vendor/three.module.js';
import { U } from './glsl.js';

const LOOK = { hill: 1, snow: 2, neon: 3, canyon: 4 }, W = 1.5, CELL = 0.12, SOFT = 1.5; // 굽는 폭(가운데에서 m), 칸 크기, 모퉁이를 둥글리는 길이

export function setTrail(lv) {
  U.uTrail.value?.dispose(); const pts = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let s = 0; s <= lv.len; s += 0.06) { let x = 0, z = 0, n = 0; for (let d = -SOFT; d <= SOFT; d += 0.25) { const a = lv.at(s + d), w = SOFT + 0.25 - Math.abs(d); x += a.x * w; z += a.z * w; n += w; } x /= n; z /= n; pts.push({ x, z, y: lv.at(s).y, s }); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  x0 -= 2; z0 -= 2; const nx = Math.ceil((x1 + 2 - x0) / CELL), nz = Math.ceil((z1 + 2 - z0) / CELL), D = new Float32Array(nx * nz).fill(9), out = new Uint16Array(nx * nz * 4), H = T.DataUtils.toHalfFloat, r = Math.ceil(W / CELL);
  pts.forEach((p, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, ci = Math.round((p.x - x0) / CELL - 0.5), cj = Math.round((p.z - z0) / CELL - 0.5);
    for (let j = Math.max(0, cj - r); j <= Math.min(nz - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) { const dx = x0 + (i + 0.5) * CELL - p.x, dz = z0 + (j + 0.5) * CELL - p.z, d = Math.hypot(dx, dz), q = j * nx + i; if (d >= W || d >= D[q]) continue; D[q] = d; out[q * 4] = H((dx * -tz + dz * tx) >= 0 ? d : -d); out[q * 4 + 1] = H(p.y); out[q * 4 + 2] = H(p.s + dx * tx + dz * tz); out[q * 4 + 3] = H(1); } });
  const t = new T.DataTexture(out, nx, nz, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  U.uTrail.value = t; U.uTrailB.value.set(x0, z0, 1 / (nx * CELL), 1 / (nz * CELL)); U.uTrailS.value.set(11.8, lv.len, ...(lv.id === 'canyon' ? [lv.secS[3] - 4, lv.secS[4]] : [0, 0])); /* 협곡 신전은 제 바닥 돌이 길이다 */ U.uTrailK.value = LOOK[lv.id] || 0;
}

export const TRAIL_GLSL = /* glsl */`
uniform sampler2D uTrail; uniform vec4 uTrailB; uniform vec4 uTrailS; uniform float uTrailK, uTrailAt;
void trail(vec3 p, vec3 Ng, float dist, float fade, vec4 lo, vec4 hi, inout vec3 N, inout vec3 alb, inout float rough, inout vec3 emit){
  if (uTrailK < 0.5 || Ng.y < 0.6) return; vec2 uv = (p.xz - uTrailB.xy) * uTrailB.zw; if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) return;
  vec4 t = texture2D(uTrail, uv); if (t.w < 0.98 || abs(p.y - t.y) > 1.2) return; float s = t.z, a = abs(t.x), aa = 0.008 + dist * 0.0012, on = smoothstep(uTrailS.x - 0.6, uTrailS.x + 0.8, s) * smoothstep(uTrailS.y - 2.0, uTrailS.y - 3.2, s); if (on <= 0.0) return;
  if (uTrailK < 1.5) { // 벽돌 길
    float hw = 0.80, k = on * (1.0 - smoothstep(hw - aa, hw + aa, a)); if (k <= 0.0) return; vec2 b = a > hw - 0.11 ? vec2(s / 0.44, 0.5 + sign(t.x) * 9.0) : vec2(s / 0.21, t.x / 0.43); bool ed = a > hw - 0.11; if (!ed) b.y += 0.5 * mod(floor(b.x), 2.0); vec2 id = floor(b), f = fract(b), e = min(f, 1.0 - f) * (ed ? vec2(0.44, 9.0) : vec2(0.21, 0.43)); float g = min(e.x, e.y); if (!ed) g = min(g, hw - 0.11 - a); else g = min(g, min(a - (hw - 0.11), hw - a));
    float r = texture2D(uNoise, id * vec2(0.137, 0.331) + 0.2).r, m = 1.0 - smoothstep(0.004, 0.012 + dist * 0.0016, g); vec3 c = mix(vec3(0.42, 0.155, 0.085), vec3(0.62, 0.285, 0.155), smoothstep(0.35, 0.65, r)) * (0.78 + 0.3 * lo.r + 0.14 * hi.g); c = mix(c, vec3(0.46, 0.38, 0.31), m * mix(0.35, 0.8, fade)); alb = mix(alb, c, k * 0.94); rough = mix(rough, 0.84, k);
  } else if (uTrailK < 2.5) { // 썰매 자국
    float w = (lo.g - 0.5) * 0.10, k = on * (1.0 - smoothstep(0.74, 0.90, a + w)), g = 0.0; float d = abs(a - 0.40) - 0.075; g = 1.0 - smoothstep(0.0, 0.03 + aa, d); alb = mix(alb, alb * vec3(0.76, 0.86, 0.97), k * 0.75); alb = mix(alb, alb * vec3(0.40, 0.56, 0.78), k * g * 0.85);
  } else if (uTrailK < 3.5) { // 바닥 등
    float x = (fract(s / 1.1) - 0.5) * 1.1, d = max(abs(x) - 0.16, abs(a - 0.86) - 0.035), k = on * (1.0 - smoothstep(-0.004, 0.012 + aa, d)), hal = on * exp(-max(d, 0.0) * 9.0), run = pow(0.5 + 0.5 * cos((s / 13.2 - uTime * 0.42) * 6.2832), 6.0); vec3 c = vec3(0.16, 1.0, 0.66); float go = mix(0.05, 1.0, smoothstep(uTrailAt - 1.6, uTrailAt + 0.4, s)); /* 지나온 등은 꺼진다: 모퉁이를 돌고 나서 되돌아가지 않게 */ emit += c * go * (k * (1.1 + 2.6 * run) + hal * (0.05 + 0.15 * run)); alb = mix(alb, vec3(0.1), k);
  } else { // 흰 돌을 늘어놓은 오솔길
    float w = (lo.g - 0.5) * 0.22 + (hi.g - 0.5) * 0.10, k = on * (1.0 - smoothstep(0.62, 0.82, a + w)) * (1.0 - 0.75 * smoothstep(uTrailS.z - 0.5, uTrailS.z, s) * smoothstep(uTrailS.w + 0.5, uTrailS.w, s)); alb = mix(alb, vec3(0.80, 0.585, 0.375) * (0.80 + 0.26 * lo.r + 0.16 * hi.g), k * 0.72); float q = s / 0.60, id = floor(q), h1 = texture2D(uNoise, vec2(id * 0.173, sign(t.x) * 0.21 + 0.4)).r, h2 = texture2D(uNoise, vec2(id * 0.311, sign(t.x) * 0.37 + 0.1)).r; vec2 v = vec2((fract(q) - 0.5) * 0.60 + (h1 - 0.5) * 0.42, a - 0.94 + (h2 - 0.5) * 0.42); float r = 0.055 + 0.42 * abs(h2 - 0.42), l = length(v * vec2(1.0, 1.15)), sk = on * step(0.30, fract(h1 * 7.3 + h2 * 3.1)) * (1.0 - smoothstep(uTrailS.z - 0.5, uTrailS.z, s) * smoothstep(uTrailS.w + 0.5, uTrailS.w, s)), st = sk * (1.0 - smoothstep(r - aa, r + aa, l)); alb *= 1.0 - 0.45 * sk * (1.0 - smoothstep(r, r + 0.09, length(v - vec2(0.02, 0.02)))); alb = mix(alb, vec3(0.72, 0.65, 0.55) * (0.70 + 0.5 * hi.g) * (1.0 - 0.35 * smoothstep(0.2, 1.0, l / r)), st);
  }
}`;
