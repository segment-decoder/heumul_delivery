// 처진 친구를 데려오는 비눗방울. 어디서 언제 담기고 터지는지는 sim/together.js가 정한다.
import * as T from '../../vendor/three.module.js';
import { COMMON } from './glsl.js';
import { AMB, mk } from './materials.js';

const V = (...a) => new T.Vector3(...a), R = 1.04; // 흐물이가 쏙 들어가는 크기
let geo = null;
const mat = (u, far) => mk({ transparent: true, depthWrite: false, depthFunc: far ? T.GreaterDepth : T.LessEqualDepth, defines: far ? { FAR: 1 } : {}, uniforms: u, // far: 벽 뒤에 있을 때 테두리만 비친다
  vertexShader: `uniform float uK, uPh, uTime; uniform vec3 uV; varying vec3 vN, vP;
    void main(){ vec3 n = normalize(position); float w = 0.045 * sin(n.y * 5.0 + uTime * 5.2 + uPh) + 0.035 * sin(n.x * 6.0 - uTime * 4.1) + 0.03 * sin(n.z * 7.0 + uTime * 3.3);
      float sp = min(length(uV), 14.0), al = sp > 0.01 ? dot(n, uV / sp) : 0.0; vec3 q = n * (1.0 + w); q += (sp > 0.01 ? uV / sp : vec3(0.0)) * al * 0.02 * sp; q -= (n - al * (sp > 0.01 ? uV / sp : vec3(0.0))) * 0.006 * sp; // 빠를수록 길쭉
      vec4 p = modelMatrix * vec4(q, 1.0); vP = p.xyz; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: COMMON + AMB + `varying vec3 vN, vP; uniform float uK, uPh;
    void main(){ vec3 N = normalize(vN), E = normalize(cameraPosition - vP); float f = 1.0 - abs(dot(N, E)), rim = smoothstep(0.42, 0.98, f);
      vec3 ir = 0.62 + 0.38 * cos(vec3(0.0, 2.1, 4.2) + f * 7.0 + N.y * 3.2 + sin(N.x * 4.0 + uTime * 1.3) + uPh);
      vec3 lit = ambAt(vP, vec3(0.0, 1.0, 0.0)) * 0.9 + uSunCol * 0.22; vec3 h = normalize(E + vec3(-0.55, 0.75, 0.0)); float hi = smoothstep(0.955, 0.985, dot(N, h)) + 0.55 * smoothstep(0.975, 0.99, dot(N, normalize(E + vec3(0.6, -0.5, 0.2))));
      vec3 col = mix(ir, vec3(1.0), 0.3 + 0.7 * min(1.0, hi)) * lit * 1.6; gl_FragColor = vec4(col, uK * clamp(0.10 + 0.72 * rim + hi, 0.0, 0.95));
      #ifdef FAR
      gl_FragColor.a = uK * 0.55 * rim;
      #endif
    }` });

export class Bubbles {
  constructor(G) {
    geo ||= new T.IcosahedronGeometry(1, 12); this.casters = [];
    this.L = [0, 1].map((i) => { const u = { uK: { value: 0 }, uV: { value: V() }, uPh: { value: i * 2.3 } }, m = new T.Group(); for (const far of [0, 1]) { const q = new T.Mesh(geo, mat(u, far)); q.frustumCulled = false; q.renderOrder = 28; m.add(q); } m.visible = false; G.add(m); return { m, u, k: 0, v: 0, at: V(), was: V(), vel: V(), on: false, idx: i }; });
  }
  tick(g, dt, world) {
    // 담기기 전 예고: 거품이 발밑부터 머리까지 차오른다
    if (world && g.phase === 'carry') for (const p of g.players) {
      const k = g.together.soon(p); if (k < 0.12 || p.state === 'bubble' || p.state === 'gone' || Math.random() > 0.25 + k * 0.65) continue;
      const a = Math.random() * 6.28, r = 0.62 + Math.random() * 0.2, s = 0.06 + Math.random() * (0.05 + 0.1 * k);
      world.fx.add({ p: V(p.pos.x + Math.cos(a) * r, p.pos.y - 0.95 + Math.random() * 1.7 * k, p.pos.z + Math.sin(a) * r), v: V(p.vel.x * 0.9, 0.5 + 0.9 * k, p.vel.z * 0.9), drag: 0.2, life: 0.45 + Math.random() * 0.3, s0: s * 0.5, s1: s * 1.3, kind: 6, wob: 0.5 });
    }
    for (const b of this.L) {
      const p = g.players.find((q) => q.idx === b.idx), on = p?.state === 'bubble'; if (!on && b.on) { b.k = b.v = 0; } if (on && !b.on) { b.was.copy(p.pos); b.at.copy(p.pos); b.vel.set(0, 0, 0); } b.on = on; if (!on) continue;
      b.v += ((1 - b.k) * 210 - b.v * 11) * dt; b.k += b.v * dt; b.was.copy(b.at); b.at.copy(p.pos); b.at.y += 0.1; b.vel.lerp(p.vel, 0.12);
      if (world && Math.random() < 0.22) { const a = Math.random() * 6.28, s = 0.05 + Math.random() * 0.1; world.fx.add({ p: V(b.at.x + Math.cos(a) * 0.9, b.at.y - 0.6 + Math.random() * 0.8, b.at.z + Math.sin(a) * 0.9), v: V(0, 0.3 + Math.random() * 0.3, 0), drag: 0.6, life: 0.9 + Math.random() * 0.7, s0: s, s1: s, kind: 6, wob: 0.4 }); }
    }
  }
  render(al) { for (const b of this.L) { b.m.visible = b.on && b.k > 0.02; if (!b.m.visible) continue; b.m.position.lerpVectors(b.was, b.at, al); b.m.scale.setScalar(R * b.k); b.u.uK.value = Math.min(1, b.k * 1.4); b.u.uV.value.copy(b.vel); } }
  event(e, world, g) {
    if (e.t === 'bubble') world.fx.dust(e.pos, 5, 0.7, [0.95, 0.98, 1]);
    if (e.t === 'bubblePop') { // 톡: 얇은 막이 물방울로 흩어진다
      const c = e.pos; for (let i = 0; i < 26; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.28, r = Math.sqrt(1 - u * u), n = V(Math.cos(a) * r, u, Math.sin(a) * r), s = 0.02 + Math.random() * 0.03; world.fx.add({ p: V(c.x, c.y + 0.1, c.z).addScaledVector(n, R * 0.95), v: n.multiplyScalar(0.8 + Math.random() * 1.6), g: 5, drag: 2, life: 0.35 + Math.random() * 0.35, s0: s, s1: 0.01, kind: 1, c: [0.86, 0.95, 1] }); }
      for (let i = 0; i < 5; i++) { const a = Math.random() * 6.28, s = 0.07 + Math.random() * 0.08; world.fx.add({ p: V(c.x + Math.cos(a) * 0.8, c.y + 0.3, c.z + Math.sin(a) * 0.8), v: V(Math.cos(a) * 0.6, 0.7, Math.sin(a) * 0.6), drag: 0.8, life: 1 + Math.random() * 0.6, s0: s, s1: s, kind: 6, wob: 0.5 }); }
      world.char(e.p)?.squashHit(3); void g;
    }
  }
}
