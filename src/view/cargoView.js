// 배달 물건을 화면에 올린다: 물리 몸을 따라가는 뼈대, 성질별 겉모습, 금, 박살 조각.
import * as T from '../../vendor/three.module.js';
import { cargoShape } from './cargoShapes.js';
import { cargoMaterial, glassMaterial, NSEED } from './materials.js';
import { makeTrait } from './traits.js';
import { Scars } from './scars.js';

const V = (...a) => new T.Vector3(...a), _v = V(), _q = new T.Quaternion(), _m = new T.Matrix4(), _m2 = new T.Matrix4(), ONE = V(1, 1, 1), _s = V(), _v2 = V();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// 체력마다 온몸에 번진 금. 기획서 8번: 70~100은 깨끗하거나 잔금 한두 줄, 35~69는 큰 금, 그 아래는 온몸에 금
export const crackOf = (hp) => (hp > 97 ? 0 : hp >= 70 ? 0.04 + (100 - hp) / 30 * 0.09 : hp >= 35 ? 0.16 + (70 - hp) / 35 * 0.32 : 0.55 + (35 - hp) / 35 * 0.42);

// 금 갈 자리: 겉면에서 서로 멀리 떨어진 점 30개. 얼굴 가운데에 하나를 꼭 둔다.
function seeds(shape) {
  if (shape.seeds) return shape.seeds;
  const { position: p, skinIndex: SI, skinWeight: SW } = shape.geo.attributes, out = [shape.face.clone()], d = new Float32Array(p.count).fill(1e9); let r = 13;
  // 꼭짓점이 제일 크게 따르는 뼈
  const boneOf = (v) => { let b = 0, w = -1; if (SI) for (let q = 0; q < 4; q++) if (SW.getComponent(v, q) > w) { w = SW.getComponent(v, q); b = SI.getComponent(v, q); } return b; };
  for (let k = 0; k < NSEED - 1; k++) {
    const s = out[out.length - 1]; let b = 0, bd = -1, near = 0, nd = 1e9;
    for (let i = 0; i < p.count; i += 3) {
      const q = (p.getX(i) - s.x) ** 2 + (p.getY(i) - s.y) ** 2 + (p.getZ(i) - s.z) ** 2; if (q < d[i]) d[i] = q; if (q < nd) { nd = q; near = i; }
      r = (r * 16807) % 2147483647; const w = d[i] * (0.55 + 0.45 * r / 2147483647) - (out.length < 12 && _v.fromBufferAttribute(p, i).distanceTo(shape.face) < shape.faceR ? 9 : 0); if (w > bd) { bd = w; b = i; }
    }
    if (!k) s.bone = boneOf(near); const v = V().fromBufferAttribute(p, b); v.bone = boneOf(b); out.push(v);
  }
  return (shape.seeds = out);
}

export class CargoView {
  constructor(scene, stage, combo, body) {
    const sh = this.shape = cargoShape(combo.noun.id); this.scene = scene; this.combo = combo; this.id = combo.noun.id; this.group = new T.Group(); this.isGlass = !!sh.glass;
    const mat = this.mat = sh.glass ? glassMaterial(stage.refr.texture) : cargoMaterial({ inner: sh.inner, kind: sh.kind }); this.u = mat.userData.u; seeds(sh).forEach((s, i) => this.u.uSeed.value[i].copy(s));
    this.bones = sh.bones.map(() => { const b = new T.Bone(); b.matrixAutoUpdate = false; this.group.add(b); return b; });
    if (sh.bones.length > 1) { this.mesh = new T.SkinnedMesh(sh.geo, mat); this.mesh.bindMode = 'detached'; this.mesh.bind(new T.Skeleton(this.bones, sh.bones.map((m) => m.clone().invert())), new T.Matrix4()); this.mesh.matrixAutoUpdate = false; } else { this.mesh = new T.Mesh(sh.geo, mat); this.mesh.matrixAutoUpdate = false; }
    if (sh.fur) { const N = stage.furN ?? 16; sh.fur.instanceCount = N; this.furMat = cargoMaterial({ inner: sh.inner, kind: sh.kind, fur: N, furF: sh.furF, u: this.u, msaa: stage.o?.msaa > 0 }); this.fur = new T.SkinnedMesh(sh.fur, this.furMat); this.fur.bindMode = 'detached'; this.fur.bind(this.mesh.skeleton, new T.Matrix4()); this.fur.matrixAutoUpdate = false; this.fur.frustumCulled = false; this.group.add(this.fur); }
    this.mesh.frustumCulled = false; this.mesh.userData.depthMat = mat.userData.depth; this.group.add(this.mesh); this.casters = [this.mesh]; if (sh.glass) this.mesh.renderOrder = 20;
    this.doors = (sh.doors || []).map((g) => { const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.depthMat = mat.userData.depth; this.group.add(m); this.casters.push(m); return m; });
    this.eyeMat = cargoMaterial({ eye: true }); this.eyeMat.userData.u.uDef = this.u.uDef; this.eyeMat.uniforms.uDef = this.u.uDef; this.eyeMat.uniforms.uDefO = this.u.uDefO; this.eyeMat.uniforms.uOff = this.u.uOff;
    this.eyes = sh.eyes.map((e) => { const m = new T.Mesh(e.geo, this.eyeMat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.e = e; this.group.add(m); return m; });
    const k = clamp((combo.s - 0.5) / 2, 0, 1), a = combo.adj.id, u = this.u; this.k = k;
    sh.geo.boundingBox || sh.geo.computeBoundingBox(); u.uBox.value.set(sh.geo.boundingBox.min.y, sh.geo.boundingBox.max.y);
    if (a === 'slippery') u.uWet.value = 0.62 + 0.38 * k; if (a === 'floaty') u.uPuff.value = 0.5 + 0.7 * k; if (a === 'heavy') u.uIron.value = 0.90 + 0.10 * k; if (a === 'fragile') u.uFrag.value = 0.6 + 0.4 * k; if (a === 'bouncy') u.uJel.value = 0.62 + 0.38 * k; if (a === 'sticky') u.uGoo.value = 0.3 + 0.7 * k; if (a === 'spinning' && (sh.glass || combo.noun.id === 'cake')) u.uSpin.value = 1; if (a === 'hot') u.uEmber.value = this.ember = 0.46 + 0.54 * k + (sh.glass ? 0.22 : 0); /* 유리잔은 몸이 위에 몰려 있어서 더 위까지 달군다 */
    this.n = body.parts.length; this.prev = []; this.cur = []; for (let i = 0; i < this.n; i++) { this.prev.push({ p: V(), q: new T.Quaternion() }); this.cur.push({ p: V(), q: new T.Quaternion() }); }
    this.pa = [0, 0]; this.ca = [0, 0]; this.jig = 0; this.jigV = 0; this.jd = V(0, 1, 0); this.sq = 0; this.psq = 0; this.pjig = 0; this.crack = 0; this.crackT = 0; this.flash = 0; this.body = body; this.fresh = true; this.rip = 0;
    this.scars = new Scars(sh, this.u); this.wave = 0; this.sag = 0; this.lean = this.leanY = 0; this.shiver = { p: V(), pp: V() }; u.uRipF.value.set(sh.face.x, sh.face.y, sh.face.z, sh.eyes.length ? sh.faceR : 0);
    this.trait = makeTrait(this, combo); this.casters.push(...this.trait.casters); scene.add(this.group);
  }
  kick(v, dir) { this.jigV -= v; if (dir) this.jd.set(dir.x, dir.y, dir.z).normalize(); this.rip = Math.min(0.05, this.rip + v * 0.004); }
  setHp(hp, pos, dmg = 0) { this.crackT = crackOf(hp); if (pos) { this.u.uFlashP.value.copy(pos); this.flash = 1; this.scars.hit(pos, dmg, this.M); } }
  tick(body, dt) {
    body.parts.forEach((p, i) => { const a = this.prev[i], b = this.cur[i], t = p.body.translation(), r = p.body.rotation(); if (this.fresh) { a.p.set(t.x, t.y, t.z); a.q.set(r.x, r.y, r.z, r.w); } else { a.p.copy(b.p); a.q.copy(b.q); } b.p.set(t.x, t.y, t.z); b.q.set(r.x, r.y, r.z, r.w); });
    this.pa = this.ca; this.ca = body.doors.map((d) => d.side * d.a); if (this.fresh) this.pa = this.ca; this.fresh = false; this.psq = this.sq; this.sq = body.squash; this.pjig = this.jig;
    const bouncy = this.combo.adj.id === 'bouncy', w = bouncy ? 15 - 3 * this.k : 27, z = bouncy ? 0.09 : 0.24; this.jigV += (-w * w * this.jig - 2 * z * w * this.jigV) * dt; this.jig = clamp(this.jig + this.jigV * dt, -0.3, 0.3); this.rip *= bouncy ? 0.975 : 0.9;
    this.crack += (this.crackT - this.crack) * 0.35; this.flash *= 0.9; this.t = (this.t || 0) + dt;
  }
  // 쉬는 자세의 한 점이 규칙이 도는 지금 어디에 있나
  at(p, bone, out) { const c = this.cur[bone] || this.cur[0]; return out.copy(p).applyMatrix4(_m.copy(this.shape.bones[bone] || this.shape.bones[0]).invert()).applyMatrix4(_m2.compose(c.p, c.q, ONE)); }
  render(al) {
    const bq = (this.bq ||= new T.Quaternion()).copy(this.prev[0].q).slerp(this.cur[0].q, al), sv = (this.sv ||= V()).copy(this.shiver.pp).lerp(this.shiver.p, al); this.trait.render(al, bq);
    const M = this.M ||= this.prev.map(() => new T.Matrix4()); for (let i = 0; i < this.n; i++) { const a = this.prev[i], b = this.cur[i]; _v.copy(a.p).lerp(b.p, al).add(sv); _q.copy(a.q).slerp(b.q, al); M[i].compose(_v, _q, ONE); if (this.bones[i]) { this.bones[i].matrix.copy(M[i]); this.bones[i].matrixWorldNeedsUpdate = true; } }
    if (this.lean) { // 팽이처럼 밑동을 딛고 기울어 선다. 기울어진 쪽도 같이 돌아서, 동그란 물건도 도는 것이 보인다
      const e = M[0].elements, h = Math.hypot(e[8], e[10]) || 1, R = _m.makeRotationAxis(_v.set(e[8] / h, 0, e[10] / h), this.lean); R.setPosition(_v.set(e[12], e[13], e[14]).sub(_s.copy(_v).applyMatrix4(R)).add(_s.set(0, this.leanY, 0)));
      M.forEach((m, i) => { m.premultiply(R); if (this.bones[i]) this.bones[i].matrix.copy(m); });
    }
    if (this.gait) { // 총총 뛰는 몸짓: 밑동을 딛고 앞뒤 좌우로 기울고, 한 걸음마다 살짝 뜬다
      const { p, c, h } = this.gait, x = p[0] + (c[0] - p[0]) * al, z = p[1] + (c[1] - p[1]) * al, a = Math.hypot(x, z), e = M[0].elements; if (a > 1e-4) { const R = _m.makeRotationAxis(_v.set(x / a, 0, z / a), a); R.setPosition(_v.set(e[12], e[13] - h, e[14]).sub(_s.copy(_v).applyMatrix4(R)).add(_s.set(0, p[2] + (c[2] - p[2]) * al, 0))); M.forEach((m, i) => { m.premultiply(R); if (this.bones[i]) this.bones[i].matrix.copy(m); }); }
    }
    if (this.shape.bones.length === 1) this.mesh.matrix.copy(M[0]); this.mesh.matrixWorldNeedsUpdate = true;
    this.doors.forEach((m, i) => { const h = [0.76, -0.76][i], a = this.pa[i] + (this.ca[i] - this.pa[i]) * al; m.matrix.copy(M[0]).multiply(_m.makeTranslation(h, 0, 0.35)).multiply(_m2.makeRotationY(a)).multiply(_m.makeTranslation(-h, 0, -0.35)); m.matrixWorldNeedsUpdate = true; });
    for (const m of this.eyes) { const e = m.userData.e; m.matrix.copy(M[e.bone]).multiply(_m.compose(_v.set(...e.at), _q.identity(), this.lid(e))); { const u = this.u, D = u.uBendD.value; if (D.w || u.uSwell.value) { const r = e.rest ||= V(...e.at).applyMatrix4(this.shape.bones[e.bone]), A = u.uBendA.value, a = r.x * A.x + r.y * A.y + r.z * A.z - A.w, k = a * a * D.w; m.matrix.premultiply(_m.makeTranslation(D.x * k, D.y * k, D.z * k)); if (u.uSwell.value) { _v.setFromMatrixPosition(m.matrix); const o = _s.copy(_v).sub(M[e.bone] ? _v2.setFromMatrixPosition(M[e.bone]) : _v).setY(0).normalize().multiplyScalar(u.uSwell.value); m.matrix.premultiply(_m.makeTranslation(o.x, o.y, o.z)); } } } m.matrixWorldNeedsUpdate = true; }
    // 찌부/출렁: 월드에서 바닥을 기준으로 누르고 부피만큼 옆으로 퍼진다
    const sq = this.psq + (this.sq - this.psq) * al, jg = this.pjig + (this.jig - this.pjig) * al, u = this.u; const up = _v.set(0, 1, 0).applyQuaternion(_q.copy(this.prev[0].q).slerp(this.cur[0].q, al)); const s1 = 1 - 0.2 * sq * (this.combo.adj.id === 'flopping' ? 0.35 : 1) - this.sag; const D = u.uDef.value.identity().elements; const ap = (n, s) => { const t = 1 / Math.sqrt(s), k = s - t, A = [t + k * n.x * n.x, k * n.x * n.y, k * n.x * n.z, k * n.y * n.x, t + k * n.y * n.y, k * n.y * n.z, k * n.z * n.x, k * n.z * n.y, t + k * n.z * n.z]; const B = D.slice(); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) D[c * 3 + r] = A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]; }; ap(up, s1); ap(this.jd, 1 + clamp(jg, -0.28, 0.28));
    u.uDefO.value.setFromMatrixPosition(M[0]); u.uCrack.value = this.crack; u.uFlash.value = this.flash; u.uRip.value = this.wave + this.rip * (this.combo.adj.id === 'bouncy' ? 1 : 0.15); u.uRipT.value = this.t || 0;
  }
  // 눈꺼풀 (0 뜸, 1 감음, 음수면 휘둥그레). 감으면 가로로 가느다란 줄이 된다
  lid(e) { _s.set(...(e.s || [1, 1, 1])); const k = this.lids || 0; if (!k) return _s; if (e.dot && k > 0.4) return _s.setScalar(0.001); return k < 0 ? _s.multiplyScalar(1 - k) : _s.set(_s.x, _s.y * (1 - 0.88 * k), _s.z); }
  topY() { return this.cur.length ? this.cur.reduce((m, c) => Math.max(m, c.p.y), -1e9) : 0; }
  dispose() { this.scene.remove(this.group); this.trait.dispose(); this.mesh.skeleton?.dispose(); this.mat.userData.depth?.dispose(); this.mat.dispose(); this.furMat?.dispose(); this.eyeMat.dispose(); }

  // 지금 자세 그대로 조각낸다. 조각은 안쪽이 하얀 도자기 껍데기.
  fracture() {
    const sh = this.shape, S = sh.seeds, geos = [[sh.geo, null], ...this.doors.map((m) => [m.geometry, m.matrix])], shards = S.map(() => ({ p: [], n: [], c: [], m: [], o: [], i: [], map: new Map() })); const tmp = V(), nn = V(), nm = new T.Matrix3();
    const bm = this.bones.map((b, i) => b.matrix.clone().multiply(sh.bones[i].clone().invert())), wob = (x, y, z) => 0.05 * Math.sin(x * 9 + z * 7) + 0.04 * Math.sin(y * 11 + x * 5);
    for (const [g, mt] of geos) {
      const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, R = g.attributes.mid, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, I = g.index.array; nm.getNormalMatrix(mt || this.M[0]); const inst = Math.random();
      for (let t = 0; t < I.length; t += 3) {
        let cx = 0, cy = 0, cz = 0; for (let k = 0; k < 3; k++) { const v = I[t + k]; cx += P.getX(v) / 3; cy += P.getY(v) / 3; cz += P.getZ(v) / 3; } const w = wob(cx, cy, cz); let b = 0, bd = 1e9; if (Math.hypot(cx - S[0].x, cy - S[0].y, cz - S[0].z) > sh.faceR) { for (let s = 1; s < S.length; s++) { const d = Math.hypot(cx - S[s].x, cy - S[s].y, cz - S[s].z) + w * ((s * 7) % 5 - 2) * 0.4; if (d < bd) { bd = d; b = s; } } }
        const o = shards[b]; for (let k = 0; k < 3; k++) { const v = I[t + k], key = v + inst; let id = o.map.get(key); if (id === undefined) { id = o.p.length / 3; o.map.set(key, id); tmp.fromBufferAttribute(P, v); nn.fromBufferAttribute(N, v);
          if (SI) { const a = V(), n2 = V(); for (let q = 0; q < 4; q++) { const sw = SW.getComponent(v, q); if (!sw) continue; const m = bm[SI.getComponent(v, q)]; a.addScaledVector(_v.copy(tmp).applyMatrix4(m), sw); n2.addScaledVector(_v.copy(nn).transformDirection(m), sw); } o.p.push(a.x, a.y, a.z); n2.normalize(); o.n.push(n2.x, n2.y, n2.z); } else { o.o.push(0); _v.copy(tmp).applyMatrix4(mt || this.M[0]); o.p.push(_v.x, _v.y, _v.z); _v.copy(nn).applyMatrix3(nm).normalize(); o.n.push(_v.x, _v.y, _v.z); }
          o.c.push(tmp.x, tmp.y, tmp.z, C.getX(v), C.getY(v), C.getZ(v)); o.m.push(R.getX(v)); } o.i.push(id); }
      }
    }
    const eyeOn = this.eyes.map((m) => ({ geo: m.geometry, mat: m.matrix.clone() })), th = this.isGlass ? 0.022 : 0.045, out = [];
    for (let s = 0; s < shards.length; s++) { const o = shards[s], n = o.p.length / 3; if (n < 4) continue; const c = V(); for (let i = 0; i < n; i++) c.add(_v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2])); c.divideScalar(n);
      // 두께: 안쪽 껍질 + 테두리 벽
      const pos = [], nor = [], col = [], rough = [], bind = [], idx = [...o.i], inn = new T.Color(sh.inner); let rad = 0; for (let i = 0; i < n; i++) { const x = o.p[i * 3] - c.x, y = o.p[i * 3 + 1] - c.y, z = o.p[i * 3 + 2] - c.z; pos.push(x, y, z); rad += Math.hypot(x, y, z) / n; nor.push(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); bind.push(o.c[i * 6], o.c[i * 6 + 1], o.c[i * 6 + 2]); col.push(o.c[i * 6 + 3], o.c[i * 6 + 4], o.c[i * 6 + 5]); rough.push(o.m[i]); }
      for (let i = 0; i < n; i++) { pos.push(pos[i * 3] - nor[i * 3] * th, pos[i * 3 + 1] - nor[i * 3 + 1] * th, pos[i * 3 + 2] - nor[i * 3 + 2] * th); nor.push(-nor[i * 3], -nor[i * 3 + 1], -nor[i * 3 + 2]); col.push(inn.r, inn.g, inn.b); rough.push(-0.7); bind.push(0, -99, 0); } for (let t = 0; t < o.i.length; t += 3) idx.push(o.i[t] + n, o.i[t + 2] + n, o.i[t + 1] + n);
      const E = new Map(); for (let t = 0; t < o.i.length; t += 3) for (let k = 0; k < 3; k++) { const a = o.i[t + k], b = o.i[t + (k + 1) % 3]; if (E.has(b * 1e6 + a)) E.delete(b * 1e6 + a); else E.set(a * 1e6 + b, [a, b]); }
      for (const [a, b] of E.values()) { const q = pos.length / 3; for (const v of [a, b, b + n, a + n]) { pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); col.push(inn.r, inn.g, inn.b); rough.push(-0.7); bind.push(0, -99, 0); } const e1 = V(pos[b * 3] - pos[a * 3], pos[b * 3 + 1] - pos[a * 3 + 1], pos[b * 3 + 2] - pos[a * 3 + 2]), nz = V(nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2]), fn = e1.cross(nz).normalize(); for (let k = 0; k < 4; k++) nor.push(fn.x, fn.y, fn.z); idx.push(q, q + 2, q + 1, q, q + 3, q + 2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('mid', new T.Float32BufferAttribute(rough, 1)); g.setAttribute('bind', new T.Float32BufferAttribute(bind, 3)); g.setIndex(idx);
      out.push({ geo: g, c, rad, face: s === 0, eyes: s === 0 ? eyeOn : [] }); }
    return out;
  }
}
