// 높이 함수에서 땅 메쉬를 뽑는다. 길 가까이는 촘촘하게, 멀리는 성기게.
import * as T from '../../vendor/three.module.js';
export const steps = (a, b, f) => { const o = []; for (let x = a; x <= b;) { o.push(x); x += f(x); } return o; };
// pick(x, z, y, n) → { c: 색, m: 재질 }
export function terrainMesh(g, xs, zs, hh, pick, e = 0.35) {
  g.begin(); const n = new T.Vector3(), c = new T.Color(), X = xs.length, base = g.p.length / 3; for (const z of zs) for (const x of xs) { n.set(hh(x - e, z) - hh(x + e, z), 2 * e, hh(x, z - e) - hh(x, z + e)).normalize(); const y = hh(x, z), o = pick(x, z, y, n); g.vert(x, y, z, n.x, n.y, n.z, c.set(o.c), o.m); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < X - 1; i++) { const a = base + j * X + i, b = a + 1, d = a + X, f = d + 1; g.i.push(a, d, b, b, d, f); } return g;
}
