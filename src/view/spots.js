// 부사 소품이 붙는 자리 (쉬는 자세 좌표, 몸통 뼈)
import * as T from '../../vendor/three.module.js';

const V = (...a) => new T.Vector3(...a), _q = new T.Quaternion();
// y: 옆구리 높이, pole: 깃대·파라솔 자리 [x, y, z], h: 깃대가 솟는 높이, waist·silk: 발레 치마를 두르는 높이와 색 (분홍 케이크에는 분홍 치마가 크림처럼 보인다)
export const SPOT = {
  giraffe: { y: 1.42, pole: [0, 1.74, -0.66], h: 1.35 }, cake: { y: 0.72, waist: 1.02, silk: ['#7a3df0', '#a983ff', '#d9c8ff', '#f6f0ff'], pole: [-0.76, 0.62, -0.38], h: 2.2 }, sloth: { y: 1.2, waist: 0.95, pole: [0.44, 1.7, -0.12], h: 1.45 },
  fridge: { y: 1.3, pole: [-0.62, 2.1, -0.28], h: 1.2 }, fish: { y: 0.55, pole: [0, 0.86, -0.66], h: 1.45 }, glass: { y: 1.62, pole: [0.08, 1.12, 0], h: 2.35, lean: 0.3 }, // 칵테일 장식처럼 잔 바닥에서 비스듬히 꽂힌다
};

// 몸통 겉면이 그 방향(도)으로 얼마나 나와 있나
export function flank(shape, a, y) {
  const P = shape.geo.attributes.position, SI = shape.geo.attributes.skinIndex, SW = shape.geo.attributes.skinWeight, c = Math.cos(a), s = Math.sin(a); let r = 0;
  for (let i = 0; i < P.count; i++) { if (Math.abs(P.getY(i) - y) > 0.12) continue; if (SI && !(SI.getX(i) === 0 && SW.getX(i) > 0.5)) continue; const x = P.getX(i), z = P.getZ(i); if (Math.abs(-x * s + z * c) > 0.16) continue; r = Math.max(r, x * c + z * s); } return r || 0.4;
}

// 깃대를 꽂는 자리. 바깥쪽으로 lean만큼 기운다
export const poleAt = (at, lean) => new T.Matrix4().compose(V(...at.pole), _q.setFromAxisAngle(V(0, 0, 1), -Math.sign(at.pole[0]) * (at.lean ?? lean)), V(1, 1, 1));
