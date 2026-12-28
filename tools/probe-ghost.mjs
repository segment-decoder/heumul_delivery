// "안 보이는 벽"을 찾는 자. 길 가운데에서 옆으로 광선을 쏴서, 충돌체까지의 거리와 그림까지의 거리를 견준다.
// 충돌체가 그림보다 훨씬 앞에 있으면 플레이어에게는 "안 닿았는데 깨졌다"가 된다.
//
//   node tools/probe-ghost.mjs                       네 동네 모두
//   node tools/probe-ghost.mjs map=canyon gap=0.3    한 동네만, 0.3m 넘게 벌어진 곳
//
// 난간처럼 성긴 그림과, 그 순간 내려와 있는 장애물(쿵돌이)도 함께 잡힌다. 나온 자리는 눈으로 확인한다.
import { open } from './shot.mjs';

const o = Object.fromEntries(process.argv.slice(2).filter((a) => a.includes('=')).map((a) => a.split('=')));
const HEIGHTS = [0.7, 1.1, 1.5], FAR = 3.4; // 든 물건이 지나는 높이, 옆으로 살피는 거리 (m)

async function scan({ gap, heights, far }) {
  const T = await import('/vendor/three.module.js'), { GR } = await import('/src/sim/groups.js'), { game: g, world: w } = app, lv = g.lv, V = T.Vector3;
  // 길 둘레의 면을 1m 칸에 나눠 담는다
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], tris = [], cells = {}, key = (x, y, z) => `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
  for (let s = 0; s < lv.len; s++) { const a = lv.at(s, {}); [a.x, a.y, a.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v - 6); hi[i] = Math.max(hi[i], v + 6); }); }
  const add = (geo, mat) => {
    const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const q = [0, 1, 2].map((j) => new V().fromBufferAttribute(p, ix ? ix.getX(t + j) : t + j).applyMatrix4(mat));
      const a = ['x', 'y', 'z'].map((k, i) => Math.floor(Math.max(lo[i], Math.min(q[0][k], q[1][k], q[2][k])))), b = ['x', 'y', 'z'].map((k, i) => Math.floor(Math.min(hi[i], Math.max(q[0][k], q[1][k], q[2][k]))));
      if (a.some((v, i) => v > b[i])) continue; const id = tris.push(q) - 1;
      for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) (cells[`${x},${y},${z}`] ||= []).push(id);
    }
  };
  const one = new T.Matrix4(), all = new T.Matrix4();
  for (const root of [w.mapG, w.gameG]) {
    root.updateMatrixWorld(true);
    root.traverse((m) => {
      if (!m.isMesh || !m.geometry.attributes.position) return;
      if (!m.isInstancedMesh) { if (!m.material.transparent) add(m.geometry, m.matrixWorld); return; }
      if (m.geometry.attributes.position.count > 2500) return; // 풀과 나뭇잎은 뺀다
      for (let i = 0; i < Math.min(m.count, 4000); i++) { m.getMatrixAt(i, one); add(m.geometry, all.multiplyMatrices(m.matrixWorld, one)); }
    });
  }
  const ray = new T.Ray(), hit = new V();
  const drawn = (from, dir, max) => { // 그림까지의 거리
    ray.origin.copy(from); ray.direction.copy(dir); const near = new Set(); let best = max;
    for (let t = 0; t <= max + 0.3; t += 0.25) for (const id of cells[key(from.x + dir.x * t, from.y + dir.y * t, from.z + dir.z * t)] || []) near.add(id);
    for (const id of near) if (ray.intersectTriangle(...tris[id], false, hit)) best = Math.min(best, hit.distanceTo(from));
    return best;
  };
  const bad = []; let n = 0;
  for (let s = 12; s < lv.len - 3; s += 0.5) for (const side of [-1, 1]) for (const h of heights) {
    const a = lv.at(s, {}), from = new V(a.x, a.y + h, a.z), dir = new V(-a.tz * side, 0, a.tx * side), c = g.world.castRay(new g.R.Ray(from, dir), far, true, undefined, GR.viewRay)?.timeOfImpact; n++;
    if (c !== undefined) { const v = drawn(from, dir, far + 1); if (v - c > gap) bad.push({ s, side, h, c, v }); }
  }
  return { n, bad };
}

for (const map of (o.map || 'hill,snow,neon,canyon').split(',')) {
  const G = await open({ map, seed: 7, diff: +(o.diff || 1), combo: 'quite,bouncy,cake', size: '320x180', bots: 1 }), gap = +(o.gap || 0.5);
  await G.begin(2); await G.until("g.phase==='carry'", 60); await G.adv(1 / 60, true); const { n, bad } = await G.page.evaluate(scan, { gap, heights: HEIGHTS, far: FAR });
  console.log(`${map}: 광선 ${n}개 중 ${bad.length}개에서 충돌체가 그림보다 ${gap}m 넘게 앞에 있다`);
  for (const side of [-1, 1]) for (const h of HEIGHTS) { // 이어진 자리는 한 토막으로 적는다
    const runs = []; for (const b of bad.filter((q) => q.side === side && q.h === h)) { if (runs.length && b.s - runs.at(-1).at(-1).s < 0.6) runs.at(-1).push(b); else runs.push([b]); }
    if (runs.length) console.log(`  ${side > 0 ? '오른쪽' : '왼쪽'} 높이 ${h}m:`, runs.map((r) => `${r[0].s}~${r.at(-1).s}m (충돌 ${Math.min(...r.map((b) => b.c)).toFixed(1)}, 그림 ${Math.max(...r.map((b) => b.v)).toFixed(1)})`).join('  '));
  }
  await G.close();
}
