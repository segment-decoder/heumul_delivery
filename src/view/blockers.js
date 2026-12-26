// 화면을 막는 큰 것들(집, 간판, 천막, 나무)이 있는 칸. 이런 그림에는 충돌체가 없어서 물리 광선으로는 못 찾는다.
// 동네를 만들 때 배달 길 둘레의 큰 면을 격자에 한 번 새겨 두고, 카메라가 설 자리를 고를 때 꺼내 본다.
import * as T from '../../vendor/three.module.js';

const CELL = 0.4, AROUND = 20, UP = 16, DOWN = 3; // 칸 크기, 길에서 옆·위·아래로 살피는 거리 (m)
const THIN = 0.35;                                // 이보다 가는 면(난간, 전깃줄, 창살)은 가려도 괜찮다 (m)
export class Blockers {
  constructor(group, lv) {
    const t0 = performance.now();
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (let s = 0; s <= lv.len; s += 2) { const a = lv.at(s, {}); x0 = Math.min(x0, a.x); x1 = Math.max(x1, a.x); y0 = Math.min(y0, a.y); y1 = Math.max(y1, a.y); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z); }
    this.x = x0 - AROUND; this.y = y0 - DOWN; this.z = z0 - AROUND; this.nx = Math.ceil((x1 + AROUND - this.x) / CELL); this.ny = Math.ceil((y1 + UP - this.y) / CELL); this.nz = Math.ceil((z1 + AROUND - this.z) / CELL);
    this.at = new Uint8Array(this.nx * this.ny * this.nz); group.updateMatrixWorld(true); const m = new T.Matrix4(), k = new T.Matrix4(), size = new T.Vector3();
    group.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return; if (o.material.name === 'static' && !o.isInstancedMesh) return this._mark(o.geometry, o.matrixWorld);
      if (!o.isInstancedMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(size); if (size.y < 3) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, k); this._mark(o.geometry, m.multiplyMatrices(o.matrixWorld, k)); } // 나무
    });
    this.ms = performance.now() - t0;
  }
  _mark(geo, mat) {
    const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, e = mat.elements, I = 1 / CELL, X = (this.nx) * CELL, Y = this.ny * CELL, Z = this.nz * CELL, q = [0, 0, 0, 0, 0, 0, 0, 0, 0], step = CELL * 0.9;
    for (let t = 0; t + 2 < n; t += 3) {
      for (let j = 0; j < 3; j++) { const i = ix ? ix.getX(t + j) : t + j, x = p.getX(i), y = p.getY(i), z = p.getZ(i); q[j * 3] = e[0] * x + e[4] * y + e[8] * z + e[12] - this.x; q[j * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13] - this.y; q[j * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14] - this.z; }
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = q; if (Math.max(ax, bx, cx) < 0 || Math.min(ax, bx, cx) > X || Math.max(ay, by, cy) < 0 || Math.min(ay, by, cy) > Y || Math.max(az, bz, cz) < 0 || Math.min(az, bz, cz) > Z) continue;
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, long = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)); if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < long * THIN) continue; // 넓이 x 2 / 긴 변 = 폭
      const c = Math.ceil(long / step); for (let i = 0; i <= c; i++) for (let j = 0; j <= c - i; j++) { const a = i / c, b = j / c, x = Math.floor((ax + ux * a + vx * b) * I), y = Math.floor((ay + uy * a + vy * b) * I), z = Math.floor((az + uz * a + vz * b) * I); if (x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz) this.at[(y * this.nz + z) * this.nx + x] = 1; }
    }
  }
  // (x,y,z)에서 (a,b,c)만큼 떨어진 눈까지 막는 것이 있나. 바로 옆 벽에 붙어 있어도 되게 앞 0.9m는 건너뛴다
  hit(x, y, z, a, b, c) {
    const L = Math.hypot(a, b, c), n = Math.ceil(L / (CELL * 0.6)); for (let i = Math.ceil(Math.min(0.9, L * 0.5) / L * n); i <= n; i++) { const t = i / n, u = Math.floor((x + a * t - this.x) / CELL), v = Math.floor((y + b * t - this.y) / CELL), w = Math.floor((z + c * t - this.z) / CELL); if (u >= 0 && v >= 0 && w >= 0 && u < this.nx && v < this.ny && w < this.nz && this.at[(v * this.nz + w) * this.nx + u]) return true; }
    return false;
  }
}
