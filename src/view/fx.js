// 튀는 것들: 먼지, 물방울, 반짝이, 색종이, 그리고 도자기 조각.
import * as T from '../../vendor/three.module.js';
import { U, COMMON } from './glsl.js';
import { cargoMaterial, AMB, mk } from './materials.js';

const V = (...a) => new T.Vector3(...a), _v = V(), _q = new T.Quaternion(), ONE = V(1, 1, 1), rnd = () => Math.random();
export class Particles {
  constructor(scene, n = 900) {
    this.n = n; this.i = 0; const g = this.geo = new T.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 3); this.w = new Float32Array(n * 3); // 크기·회전·종류, 속도
    this.L = Array.from({ length: n }, () => ({ t: 1, life: 0 })); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('pc', new T.BufferAttribute(this.c, 4)); g.setAttribute('ps', new T.BufferAttribute(this.s, 3)); g.setAttribute('pw', new T.BufferAttribute(this.w, 3)); g.boundingSphere = new T.Sphere(V(), 1e5);
    this.m = new T.Points(g, mk({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 pc; attribute vec3 ps, pw; varying vec4 vC; varying vec3 vS, vP; varying float vK; uniform vec2 uRes; void main(){ vC = pc; vS = ps; vP = position; vec4 v = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = ps.x * uRes.y * projectionMatrix[1][1] / max(0.2, -v.z) * 0.5 * 2.0; vK = 1.0; if (ps.z > 3.5) { vec4 b = viewMatrix * vec4(pw, 0.0); float l = length(b.xy) * 0.045; vK = 1.0 + min(l / max(ps.x, 0.01), 5.0); gl_PointSize *= vK; vS.y = atan(b.x, b.y); } if (ps.x <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
      fragmentShader: COMMON + AMB + `varying vec4 vC; varying vec3 vS, vP; varying float vK; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float s = sin(vS.y), c = cos(vS.y); q = mat2(c, -s, s, c) * q; float r = length(q), a = vC.a; vec3 col = vC.rgb;
        vec3 N = normalize(vec3(q.x, -q.y, sqrt(max(0.05, 1.0 - r * r)))); vec3 lit = ambAt(vP, vec3(0.0, 1.0, 0.0)) * 0.8 + uSunCol * 0.2 * shadowS(vP, vec3(0.0, 1.0, 0.0), 0.7, gl_FragCoord.xy);
        if (vS.z < 0.5) { float n = texture2D(uNoise, q * 0.12 + vS.y).r; a *= smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9); col *= lit; } // 먼지
        else if (vS.z < 1.5) { if (r > 1.0) discard; col = mix(col, vec3(1.0), 0.25 + 0.6 * smoothstep(0.35, 0.0, length(q - vec2(-0.3, -0.35)))) * lit; a *= smoothstep(1.0, 0.8, r) * 0.85; } // 물방울
        else if (vS.z < 2.5) { float k = max(0.0, 1.0 - abs(q.x) * abs(q.y) * 22.0) * max(0.0, 1.0 - r) + 0.7 * smoothstep(0.3, 0.0, r); a *= k; col *= 2.4; } // 반짝
        else if (vS.z > 3.5) { q.x *= vK; float wd = mix(1.0, 0.45, smoothstep(-1.0, 1.0, -q.y)); q.x /= wd; r = length(q); if (r > 1.0) discard; col = mix(col * vec3(0.72, 0.93, 0.95), vec3(1.0), 0.35 + 0.65 * smoothstep(0.75, 0.0, r)) * lit; a *= smoothstep(1.0, 0.55, r) * 0.92; } // 튀는 물줄기
        else { if (abs(q.x) > 0.62 || abs(q.y) > 0.62 * abs(cos(vS.y * 2.7))) discard; col *= lit * (0.75 + 0.35 * cos(vS.y * 2.7)); } // 색종이
        gl_FragColor = vec4(col, a); }` })); this.m.frustumCulled = false; this.m.renderOrder = 30; scene.add(this.m); }
  add(o) { const L = this.L[this.i]; Object.assign(L, { t: 0, life: 1, p: V(), v: V(), g: 0, drag: 1, s0: 0.1, s1: 0.1, r: rnd() * 6, w: 0, kind: 0, c: [1, 1, 1], a: 1, wob: 0, floor: -1e9 }, o); this.i = (this.i + 1) % this.n; return L; }
  step(dt) { if (this.Q?.length) this.Q = this.Q.filter((e) => (e[0] -= dt) > 0 || (this.add(e[1]), false)); this.L.forEach((l, i) => { if (l.t >= l.life) { this.s[i * 3] = 0; return; } l.t += dt; const k = l.t / l.life; l.v.y -= l.g * dt; l.v.multiplyScalar(Math.exp(-l.drag * dt)); l.p.addScaledVector(l.v, dt); if (l.wob) l.p.x += Math.sin(l.t * 7 + l.r) * l.wob * dt; if (l.p.y < l.floor) { l.p.y = l.floor; l.v.set(0, 0, 0); l.w = 0; } l.r += l.w * dt; this.w[i * 3] = l.v.x; this.w[i * 3 + 1] = l.v.y; this.w[i * 3 + 2] = l.v.z; this.p[i * 3] = l.p.x; this.p[i * 3 + 1] = l.p.y; this.p[i * 3 + 2] = l.p.z; this.s[i * 3] = l.s0 + (l.s1 - l.s0) * k; this.s[i * 3 + 1] = l.r; this.s[i * 3 + 2] = l.kind; this.c[i * 4] = l.c[0]; this.c[i * 4 + 1] = l.c[1]; this.c[i * 4 + 2] = l.c[2]; this.c[i * 4 + 3] = l.a * (l.kind === 3 ? 1 : (1 - k) * Math.min(1, l.t * 14)); }); for (const a of ['position', 'pc', 'ps', 'pw']) this.geo.attributes[a].needsUpdate = true; }
  dust(p, n = 6, k = 1, c = [0.86, 0.8, 0.7]) { for (let i = 0; i < n; i++) { const a = rnd() * 6.28; this.add({ p: V(p.x + Math.cos(a) * 0.12, p.y + 0.05, p.z + Math.sin(a) * 0.12), v: V(Math.cos(a) * (0.6 + rnd()) * k, 0.3 + rnd() * 0.5 * k, Math.sin(a) * (0.6 + rnd()) * k), drag: 3, life: 0.45 + rnd() * 0.35, s0: 0.08 * k, s1: 0.34 * k, c, a: 0.42 }); } }
  drops(p, n = 8, k = 1, c = [0.75, 0.9, 1], up = 1) { for (let i = 0; i < n; i++) { const a = rnd() * 6.28, s = 0.5 + rnd(); this.add({ p: V(p.x, p.y, p.z), v: V(Math.cos(a) * s * k, (1.2 + rnd() * 1.8) * k * up, Math.sin(a) * s * k), g: 12, drag: 0.4, life: 0.4 + rnd() * 0.3 * k, s0: 0.022 + rnd() * 0.02 * k, s1: 0.012, kind: 1, c }); } }
  splash(p, k = 1) { // 물기둥 + 왕관 끝에서 뜯겨 나온 물방울 + 옅은 물안개
    const w = Math.sqrt(k), W = [0.90, 0.97, 1.0];
    for (let i = 0; i < 110 * k; i++) { const a = rnd() * 6.28, s = (1.6 + rnd() * 2.6) * w; this.add({ p: V(p.x + Math.cos(a) * 0.9 * w, 0.15, p.z + Math.sin(a) * 0.9 * w), v: V(Math.cos(a) * s, (3.2 + rnd() * 4.6) * w, Math.sin(a) * s), g: 11, drag: 0.25, life: 0.9 + rnd() * 0.5, s0: 0.035 + rnd() * rnd() * 0.09, s1: 0.02, kind: 4, c: W, a: 0.95 }); }
    for (let i = 0; i < 60 * k; i++) { const a = rnd() * 6.28, r = rnd() * 0.35, u = rnd(); this.later(0.2 + rnd() * 0.12, { p: V(p.x + Math.cos(a) * r, 0.2, p.z + Math.sin(a) * r), v: V(Math.cos(a) * (0.25 + (1 - u) * 1.1) * w, (4 + u * 6.5) * w, Math.sin(a) * (0.25 + (1 - u) * 1.1) * w), g: 11, drag: 0.15, life: 1.2 + rnd() * 0.5, s0: 0.05 + rnd() * 0.1, s1: 0.025, kind: 4, c: W, a: 0.95 }); }
    for (let i = 0; i < 16 * k; i++) { const a = rnd() * 6.28; this.add({ p: V(p.x + Math.cos(a) * 0.7, 0.3, p.z + Math.sin(a) * 0.7), v: V(Math.cos(a) * (0.8 + rnd() * 1.6), 1 + rnd() * 2.4, Math.sin(a) * (0.8 + rnd() * 1.6)), drag: 1.6, life: 1.0 + rnd() * 0.6, s0: 0.4, s1: 1.5, c: W, a: 0.2 }); }
  }
  later(t, o) { (this.Q ||= []).push([t, o]); }
  spark(p, n = 20, c = [1, 0.78, 0.25], k = 1) { for (let i = 0; i < n; i++) { _v.set(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).normalize(); this.add({ p: V(p.x + _v.x * 0.5, p.y + _v.y * 0.5, p.z + _v.z * 0.5), v: _v.clone().multiplyScalar((1 + rnd() * 2.4) * k), g: 2, drag: 1.6, life: 0.6 + rnd() * 0.8, s0: 0.16, s1: 0.03, kind: 2, c, w: 2 }); } }
  confetti(p, floor) { const C = [[1, 0.3, 0.3], [1, 0.75, 0.15], [0.25, 0.75, 0.45], [0.2, 0.55, 1], [0.95, 0.5, 0.85]]; for (let i = 0; i < 130; i++) { const a = rnd() * 6.28, s = 0.6 + rnd() * 2.6; this.add({ p: V(p.x, p.y, p.z), v: V(Math.cos(a) * s - 1.5, 5 + rnd() * 4, Math.sin(a) * s), g: 4.6, drag: 1.1, life: 3 + rnd() * 1.4, s0: 0.075, s1: 0.075, kind: 3, c: C[i % 5], w: 5 + rnd() * 8, wob: 0.8, floor: floor + 0.02 }); } }
}

// 물 왕관: 물건이 빠진 자리에서 솟았다가 찢어지며 내려앉는 물막
export class Crown {
  constructor(scene, slot = 0) {
    this.slot = slot; const g = new T.CylinderGeometry(1, 1, 1, 96, 14, true); g.translate(0, 0.5, 0);
    this.u = { t: { value: 9 }, k: { value: 1 }, seed: { value: 0 } };
    this.m = new T.Mesh(g, mk({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: this.u,
      vertexShader: 'uniform float t, k, seed; uniform sampler2D uNoise; varying vec3 vP, vN; varying vec2 vU; void main(){ float h = position.y; vec2 d = normalize(position.xz + 1e-6); float n = texture2D(uNoise, d * 0.13 + seed).r, n2 = texture2D(uNoise, d * 0.41 + seed * 1.7).g; float life = t / 0.95; float up = max(0.0, 4.0 * life * (1.0 - life)); up = pow(up, 0.8) * (0.55 + 0.9 * n + 0.35 * n2) * 2.7 * k; float R = (0.55 + 2.1 * pow(clamp(life, 0.0, 1.0), 0.6)) * sqrt(k); float r = R * (1.0 + h * h * (0.42 + 0.3 * n2)); vec4 w = modelMatrix * vec4(d.x * r, h * up + 0.02, d.y * r, 1.0); vP = w.xyz; vN = normalize(vec3(d.x, -0.45, d.y)); vU = vec2(atan(d.y, d.x) / 6.2831, h); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: COMMON + AMB + `varying vec3 vP, vN; varying vec2 vU; uniform float t, k, seed; void main(){ float life = t / 0.95; vec2 q = vec2(vU.x * 3.0, vU.y * 0.34 - t * 0.5) + seed; float n = texture2D(uNoise, q).r * 0.6 + texture2D(uNoise, q * vec2(3.0, 1.6)).g * 0.4, c = texture2D(uNoise, q * vec2(1.0, 0.8) + 0.3).b; float th = mix(0.10, 0.62, vU.y) + life * 0.42 - 0.12; float a = smoothstep(th, th + 0.10, n + 0.12) * smoothstep(1.0, 0.75, life) * smoothstep(0.0, 0.20, vU.y + (c - 0.5) * 0.16 - life * 0.05); if (a < 0.02) discard; vec3 N = normalize(vN + (vec3(n, c, 1.0 - n) - 0.5) * 0.9), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.0) N = -N; float fr = pow(1.0 - abs(dot(N, V)), 3.0); vec3 lit = ambAt(vP, vec3(0.0, 1.0, 0.0)) * 0.8 + uSunCol * 0.2 * shadowS(vP, vec3(0.0, 1.0, 0.0), 0.7, gl_FragCoord.xy); float white = smoothstep(0.25, 0.9, vU.y + (n - 0.5) * 0.9) * 0.75 + (1.0 - smoothstep(0.02, 0.10, a * abs(n + 0.12 - th))) * 0.5; vec3 col = mix(vec3(0.16, 0.62, 0.62), vec3(0.95, 0.985, 1.0), clamp(white + fr * 0.4, 0.0, 1.0)) * lit; vec3 H = normalize(V + uSunDir); col += uSunCol * pow(max(dot(N, H), 0.0), 60.0) * 0.5; gl_FragColor = vec4(col, a * mix(0.62, 0.95, clamp(white, 0.0, 1.0))); }` }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 29; scene.add(this.m);
  }
  start(p, k = 1) { this.u.t.value = 0; this.u.k.value = k; this.u.seed.value = Math.random(); this.m.position.set(p.x, 0, p.z); this.m.visible = true; U.uSplash.value[this.slot].set(p.x, p.z, 0, k); }
  step(dt) { this.u.t.value += dt; this.m.visible = this.u.t.value < 0.95; U.uSplash.value[this.slot].z += dt; }
}

export class Debris {
  constructor(scene, castDown) { this.scene = scene; this.cast = castDown; this.L = []; this.g = new T.Group(); scene.add(this.g); this.casters = []; }
  clear() { for (const s of this.L) { this.g.remove(s.m); s.m.geometry.dispose(); } this.L = []; this.casters.length = 0; this.mat?.dispose(); this.mat = null; }
  // 조각을 흩뿌린다. 세 조각은 일부러 카메라 쪽으로.
  burst(view, pos, vel, cam, onHit, power = 1) {
    this.clear(); view.render(1); const sh = view.shape; const mat = this.mat = cargoMaterial({ inner: sh.inner, kind: sh.kind === 'GLASS' ? null : sh.kind, shard: true }); const s = view.u; for (const k of ['uWet', 'uIron', 'uFrag', 'uJel', 'uPuff']) mat.userData.u[k].value = s[k].value; if (view.isGlass) { mat.transparent = true; mat.userData.u.uTint.value.set('#dff3f2'); } this.onHit = onHit; this.t = 0;
    const F = view.fracture(), toCam = V().subVectors(cam, pos).normalize(); const order = F.map((f, i) => i).filter((i) => !F[i].face).sort((a, b) => F[a].rad - F[b].rad), lens = new Set(order.slice(2, 6));
    F.forEach((f, i) => { const m = new T.Mesh(f.geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; this.g.add(m); for (const e of f.eyes) { const em = new T.Mesh(e.geo, view.eyeMat.clone()); em.material.uniforms = { ...view.eyeMat.uniforms, uDef: { value: new T.Matrix3() }, uDefO: { value: V() }, uOff: { value: V() } }; em.matrixAutoUpdate = false; em.matrix.copy(new T.Matrix4().makeTranslation(-f.c.x, -f.c.y, -f.c.z).multiply(e.mat)); em.frustumCulled = false; m.add(em); }
      const d = V().subVectors(f.c, pos); const l = d.length() || 1; d.divideScalar(l); const sp = (2.2 + rnd() * 3.2) * power; const v = d.multiplyScalar(sp).add(V(vel.x * 0.35, 1.6 + rnd() * 2.8, vel.z * 0.35)); let lensed = false;
      if (lens.has(i)) { const T1 = 0.62 + rnd() * 0.25, tgt = cam.clone().addScaledVector(toCam, 0.4).add(V((rnd() - 0.5) * 2.2, (rnd() - 0.5) * 1.3, (rnd() - 0.5) * 2.2)); v.subVectors(tgt, f.c).divideScalar(T1); v.y += 0.5 * 13 * T1; lensed = true; }
      if (f.face) v.set(vel.x * 0.2 + toCam.x * 0.9, 3.6, vel.z * 0.2 + toCam.z * 0.9);
      this.L.push({ m, p: f.c.clone(), q: new T.Quaternion(), v, w: V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(f.face ? 4 : 15), r: Math.max(0.03, f.rad * 0.42), pp: f.c.clone(), pq: new T.Quaternion(), rest: 0, face: f.face, fl: null, lensed, hits: 0 }); this.casters.push(m); }); }
  step(dt) { if (!this.L.length) return; this.t += dt;
    for (const s of this.L) { s.pp.copy(s.p); s.pq.copy(s.q); if (s.rest > 0.4) continue; s.v.y -= 13 * dt; s.p.addScaledVector(s.v, dt); const a = s.w.length(); if (a > 0.01) s.q.premultiply(_q.setFromAxisAngle(_v.copy(s.w).divideScalar(a), a * dt)).normalize();
      const f = this.cast(s.p.x, Math.max(s.p.y, s.pp.y) + 0.7, s.p.z); if (f !== null && s.p.y - s.r < f) { const vy = -s.v.y; s.p.y = f + s.r; if (vy > 0.9) { if (s.hits++ < 3) this.onHit?.(Math.min(1, vy / 7), s.p); s.v.y = vy * 0.28; s.v.x *= 0.62; s.v.z *= 0.62; s.w.multiplyScalar(0.5).add(V(s.v.z * 2, 0, -s.v.x * 2)); } else { s.v.set(s.v.x * 0.8, 0, s.v.z * 0.8); s.w.multiplyScalar(0.75); s.rest += dt; }
        if (s.face) { const up = V(0, 1, 0), z = V(0, 0, 1).applyQuaternion(s.q); void up; void z; } } if (s.p.y < -1) s.rest = 9; } }
  render(al) { for (const s of this.L) { s.m.matrix.compose(_v.copy(s.pp).lerp(s.p, al), _q.copy(s.pq).slerp(s.q, al), ONE); s.m.matrixWorldNeedsUpdate = true; } }
}
void U;
