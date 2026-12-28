// 맞은 자리에 먼저 가는 잔금. 전체 금(uCrack)은 체력을 따라 온몸에 번지고, 이 잔금은 방금 부딪힌 곳을 보여 준다.
// 셰이더 쪽은 아래 SCAR 조각을 cargoMaterial과 glassMaterial이 같이 쓴다.
import * as T from '../../vendor/three.module.js';

export const NSCAR = 5; // 이만큼까지 기억한다. 더 맞을 때쯤이면 온몸에 금이 가 있다
export const scarUniforms = () => ({ uScar: { value: Array.from({ length: NSCAR }, () => new T.Vector4(0, -99, 0, 0)) } });
export const SCAR = /* glsl */`
    uniform vec4 uScar[${NSCAR}];
    float scar(vec3 p) { float k = 0.0; if (uScar[0].w > 0.0) for (int i = 0; i < ${NSCAR}; i++) { float w = uScar[i].w; k = max(k, w * (1.0 - smoothstep(0.45, 1.0, distance(p, uScar[i].xyz) / (1.35 * w * w + 1e-3)))); } return k; }`;

const LEAST = 3, HARD = 30, LIGHT = 0.62, HEAVY = 0.95; // 이보다 적게 깎이면 자국이 없다, 이만큼이면 제일 큰 자국, 자국의 세기 (넓이는 세기의 제곱)
const _p = new T.Vector3(), _m = new T.Matrix4();

export class Scars {
  // shape.seeds: 겉면에 흩어진 점들. 점마다 bone(따라 움직이는 뼈)이 적혀 있다
  constructor(shape, u) { this.seeds = shape.seeds; this.rest = shape.bones; this.back = shape.bones.map((m) => m.clone().invert()); this.u = u; this.n = 0; }
  // pos: 부딪힌 자리 (월드), M: 지금 뼈들의 자리
  hit(pos, dmg, M) {
    if (dmg < LEAST || !M) return; let best = 1e9; const at = this.u.uScar.value[this.n++ % NSCAR];
    M.forEach((m, b) => { // 어느 뼈에 붙은 곳에 맞았나: 뼈마다 만들어질 때 자세로 되돌려 보고, 겉면에 제일 가까운 것
      _p.copy(pos).applyMatrix4(_m.copy(m).invert()).applyMatrix4(this.rest[b]);
      for (const s of this.seeds) { const d = s.bone === b ? s.distanceTo(_p) : 1e9; if (d < best) { best = d; at.set(_p.x, _p.y, _p.z, 0); } }
    });
    at.w = LIGHT + (HEAVY - LIGHT) * Math.min(1, dmg / HARD);
  }
  // 겉면의 점들이 지금 화면 어디에 있나 (글자가 물건을 가리지 않게 비킬 때 쓴다)
  spots(M, project) { return this.seeds.map((s) => project(_p.copy(s).applyMatrix4(this.back[s.bone]).applyMatrix4(M[s.bone]))); }
}
