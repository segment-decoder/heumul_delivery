import { Vector3, Quaternion, Matrix3 } from '../../vendor/three.core.js';
export { Vector3, Quaternion, Matrix3 };
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = (a) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

// 상대 회전을 회전축*각도로
export function quatToRotVec(q, out) {
  let { x, y, z, w } = q;
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.hypot(x, y, z);
  if (s < 1e-7) return out.set(2 * x, 2 * y, 2 * z);
  const a = 2 * Math.atan2(s, w) / s;
  return out.set(x * a, y * a, z * a);
}
