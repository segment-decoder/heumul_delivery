// 창고: 어느 맵에서나 똑같은 출발점. 안쪽과 벽은 같고 지붕만 맵마다 바꿔 얹는다.
import * as T from '../../vendor/three.module.js';
import { Geo, MAT } from './geo.js';
import { mesh } from './hazards.js';
import { propMaterial } from './materials.js';
import { windowUnit } from './houses.js';
import { WH as W, DOOR as D } from '../sim/kit.js';
import { SHOP } from './shop.js';

const HAZ = 16;
// 내려간 앞벽의 윗면. 벽을 잘라 낸 자리는 속이 비어 보여서, 잘린 높이를 따라다니는 얇은 갓돌을 덮는다
export class WallTop {
  constructor(scene) {
    const put = (g) => { const m = mesh(g.build(), propMaterial({})); m.visible = false; scene.add(m); return m; };
    const both = (part) => { const g = new Geo(); for (const s of [-1, 1]) part(g, s); return put(g); }, slab = (g, x0, x1, d, c) => g.box((x0 + x1) / 2, -0.05, 0, Math.abs(x1 - x0), 0.1, d, c, 0.6, { r: 0.02 });
    this.low = both((g, s) => slab(g, s * (D.x1 + 0.18), s * 6.6, 0.56, '#f4efe2')); this.posts = both((g, s) => slab(g, s * D.x1, s * (D.x1 + 0.2), 0.7, '#2b2620'));
    { const g = new Geo(); slab(g, D.x0 - 0.2, D.x1 + 0.2, 0.56, '#f4efe2'); this.lintel = put(g); }
  }
  // cut: 앞벽이 남은 높이, door: 문틀이 남은 높이 (view/shop.js)
  render(cut, door) {
    const on = cut < 90, over = cut > SHOP.door; this.low.visible = on; this.lintel.visible = on && over; this.posts.visible = on && !over && door < W.y + D.h;
    this.low.position.y = this.lintel.position.y = cut + 0.04; this.posts.position.y = Math.max(cut, door) + 0.04;
  }
}
export function warehouse(g, R, lamps, skin = {}) {
    const wallC = '#e9dcc2';
    g.box(0, W.y - 1.5, 7.62, 14, 3, 15.76, '#a9a69a', MAT.whfloor, { r: 0.0, seg: 1, skip: '-y' });
    const wall = (x0, x1, y0, y1, z0, z1, c, m, o) => g.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, m, { r: 0.03, seg: 1.1, ...o });
    // 벽: 아래는 민트 징두리, 위는 크림
    for (const s of [-1, 1]) { const x0 = s < 0 ? -7 : 6.5, x1 = s < 0 ? -6.5 : 7; wall(x0, x1, 12, 19.6, -0.25, 15.5, wallC, MAT.plaster); wall(s < 0 ? -6.52 : 6.44, s < 0 ? -6.44 : 6.52, 12, 13.25, 0.26, 15, '#8fbfae', MAT.paint, { r: 0.01 }); wall(s < 0 ? -6.54 : 6.42, s < 0 ? -6.42 : 6.54, 13.25, 13.36, 0.26, 15, '#f4efe2', MAT.paint, { r: 0.01 }); }
    wall(-7, 7, 12, 19.6, 15, 15.5, wallC, MAT.plaster);
    wall(-6.5, D.x0 - 0.1, 12, 19.6, -0.25, 0.25, wallC, MAT.plaster); wall(D.x1 + 0.1, 6.5, 12, 19.6, -0.25, 0.25, wallC, MAT.plaster); wall(D.x0 - 0.1, D.x1 + 0.1, 12.1 + D.h, 19.6, -0.25, 0.25, wallC, MAT.plaster);
    wall(-6.5, D.x0 - 0.2, 12, 13.25, 0.24, 0.3, '#8fbfae', MAT.paint, { r: 0.01 }); wall(D.x1 + 0.2, 6.5, 12, 13.25, 0.24, 0.3, '#8fbfae', MAT.paint, { r: 0.01 });
    // 문틀 (노란 검정 줄)
    wall(D.x0 - 0.2, D.x0, 12, 12 + D.h + 0.2, -0.33, 0.33, '#fff', HAZ, { r: 0.02 }); wall(D.x1, D.x1 + 0.2, 12, 12 + D.h + 0.2, -0.33, 0.33, '#fff', HAZ, { r: 0.02 }); wall(D.x0, D.x1, 12 + D.h, 12 + D.h + 0.2, -0.33, 0.33, '#fff', HAZ, { r: 0.02 });
    // 천장: 물건이 떨어지는 구멍만 뚫려 있다
    const cy = 19.6, hx = 1.9, hz0 = 6.2 - 1.9, hz1 = 6.2 + 1.9; const cc = '#b9b3a4';
    wall(-7, 7, cy, cy + 0.3, hz1, 15.5, cc, MAT.metal); wall(-7, 7, cy, cy + 0.3, -0.25, hz0, cc, MAT.metal); wall(-7, -hx, cy, cy + 0.3, hz0, hz1, cc, MAT.metal); wall(hx, 7, cy, cy + 0.3, hz0, hz1, cc, MAT.metal);
    for (const [a, b, c, d] of [[-hx - 0.2, -hx, hz0 - 0.2, hz1 + 0.2], [hx, hx + 0.2, hz0 - 0.2, hz1 + 0.2], [-hx, hx, hz0 - 0.2, hz0], [-hx, hx, hz1, hz1 + 0.2]]) wall(a, b, cy - 0.25, cy + 1.6, c, d, '#fff', HAZ, { r: 0.02 });
    // 철골 들보, 매달린 등
    for (const z of [2.2, 10.6, 13.4]) { g.box(0, cy - 0.28, z, 13, 0.4, 0.22, '#7d8b8a', MAT.paint, { r: 0.02 }); for (let i = -5; i < 5; i++) g.tube([[i * 1.3, cy - 0.5, z], [i * 1.3 + 0.65, cy - 0.95, z], [i * 1.3 + 1.3, cy - 0.5, z]], 0.035, '#7d8b8a', MAT.paint, 5); g.box(0, cy - 0.96, z, 13, 0.09, 0.12, '#7d8b8a', MAT.paint, { r: 0.01 }); }
    for (const [x, z] of [[-3.6, 3.4], [3.6, 3.4], [-3.6, 9.4], [3.6, 9.4]]) { g.cyl(x, 17.55, z, 0.02, 1.6, '#444', MAT.paint, 5, { seg: 4 }); g.lathe(x, 17.1, z, [[0.12, 0.42], [0.17, 0.36], [0.5, 0.06], [0.52, 0.0], [0.48, 0.02], [0.14, 0.32]], '#3c8c78', MAT.paint, 40); g.lathe(x, 17.05, z, [[0.001, 0], [0.12, 0.04], [0.16, 0.14], [0.1, 0.27]], '#ffe7b8', MAT.glow, 12); lamps.push([x, 17.0, z]); }
    if (skin.roof !== false) {
    // 지붕과 겉모습
    for (const s of [-1, 1]) g.tf([s * 3.7, 21.05, 7.6], [0, 0, -s * 0.34], () => { g.box(0, 0, 0, 8.1, 0.14, 17, '#c9614c', MAT.metal, { r: 0.02, seg: 2 }); });
    for (const z of [-0.2, 15.45]) { g.begin(); const s = z < 0 ? -1 : 1; g.quad([-7 * s, 19.8, z], [7 * s, 19.8, z], [0, 22.2, z], [0, 22.2, z], '#e9dcc2', MAT.plaster, 1, 1); }
    }
    // 옆 창
    for (const s of [-1, 1]) for (const z of [3.2, 7.6, 12]) { g.push(new T.Matrix4().makeRotationY(s < 0 ? Math.PI / 2 : -Math.PI / 2).setPosition(s * 6.49, 16.4, z)); windowUnit(g, 2.3, 1.5, () => 0.9, 1); g.pop(); }
    // 택배 선반과 상자
    const box = (x, y, z, w, h, d, ry = 0) => g.at(x, y, z, ry, () => { const c = ['#c89a62', '#b98850', '#d3a870'][Math.floor(R() * 3)]; g.box(0, h / 2, 0, w, h, d, c, MAT.paint, { r: 0.015 }); g.box(0, h / 2, 0, w * 0.16, h + 0.008, d + 0.008, '#e3c896', MAT.paint, { r: 0.005 }); if (R() < 0.6) g.box(w * 0.22, h * 0.62, d / 2 + 0.005, w * 0.32, h * 0.32, 0.012, '#f5f3ec', MAT.paint, { r: 0 }); });
    for (const [sx, z0, z1] of [[-5.85, 1.2, 9.4], [5.85, 6.2, 13.6]]) { for (const y of [12.55, 13.75, 14.95]) g.box(sx, y, (z0 + z1) / 2, 1.15, 0.07, z1 - z0, '#6d8f96', MAT.paint, { r: 0.015 }); for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 4) for (const s of [-0.52, 0.52]) g.box(sx + s, 13.55, z, 0.08, 3.1, 0.08, '#e0823d', MAT.paint, { r: 0.01, skip: '-y' });
      for (const y of [12.02, 12.59, 13.79, 14.99]) for (let z = z0 + 0.5; z < z1 - 0.4;) { const w = 0.5 + R() * 0.6; if (R() < 0.84) box(sx + (R() - 0.5) * 0.15, y, z + w / 2 - 0.2, 0.7 + R() * 0.25, y < 12.5 ? 0.42 : 0.4 + R() * 0.5, w, (R() - 0.5) * 0.12); z += w + 0.12; } }
    box(-5.2, 12, 11.6, 1.1, 0.8, 0.9, 0.2); box(-5.3, 12.8, 11.65, 0.8, 0.6, 0.7, -0.1); box(-4.2, 12, 12.6, 0.7, 0.6, 0.7, 0.5); box(4.9, 12, 1.0, 0.9, 0.7, 0.7, 0.1); box(5.6, 12, 1.2, 0.6, 0.5, 0.6, -0.3); box(5.0, 12.7, 1.0, 0.6, 0.45, 0.55, 0.35);
    // 바닥 물건 자리 표시
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; g.tf([Math.cos(a) * 1.75, 12.004, 6.2 + Math.sin(a) * 1.75], [0, -a, 0], () => { g.box(0, 0, 0, 0.12, 0.012, 0.36, '#f3c52f', MAT.paint, { r: 0, skip: '-y' }); }); }
}
