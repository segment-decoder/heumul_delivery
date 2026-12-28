// 망한 뒤 결과창 뒤 장면이 제대로 보이는지 재는 자. 길 곳곳에서 일부러 망하게 한 다음, 영수증이 올라왔을 때 범인 얼굴이 보이는지, 몸이 어디에 끼었는지, 카메라가 무엇에 박혔는지 센다.
//   node tools/probe-fails.mjs [map=hill,snow,neon,canyon] [step=5: 몇 m마다] [from=, to=: 길의 어디부터 어디까지] [n=1,2] [kind=break,fall,off,drop,ascend] [root=이전 버전 폴더] [shot=폴더: 나쁜 장면을 찍어 모은다] [every=10: 멀쩡한 장면도 열에 하나씩 찍는다] [max=24] [aspect=1.78]
//   kind: break 길에서 박살, fall 다 같이 길 밖으로, off 한 사람만 물건과 함께 길 밖으로, drop 물건만 길 밖으로, ascend 길에서 하늘로
import path from 'node:path'; import { open, sheet } from './shot.mjs';
const A = Object.fromEntries(process.argv.slice(2).filter((s) => s.includes('=')).map((s) => s.split('='))), L = (k, d) => (A[k] || d).split(',');
const all = []; await Promise.all(L('map', 'hill,snow,neon,canyon').map(async (map) => {
  const aspect = +(A.aspect || 1.78), G = await open({ map, seed: 7, diff: 1, root: A.root, size: `${Math.round(360 * aspect)}x360` });
  for (const n of L('n', '1,2').map(Number)) {
    await G.begin(n); const len = await G.page.evaluate(() => app.game.lv.len);
    for (const kind of L('kind', 'break,fall,off,drop')) { if (n === 1 && kind === 'off') continue; for (let s = +(A.from || 9); s < Math.min(len - 3, +(A.to || 999)); s += +(A.step || 5)) for (const side of kind === 'break' || kind === 'ascend' ? [0] : [1, -1]) {
      const r = await G.page.evaluate(async ([kind, s, side]) => {
        const { makeCombo } = await import('/src/sim/words.js'), w = app.world, st = w.stage, g = app.game, lv = g.lv, a = lv.at(s, {}), R = g.R, GR = (await import('/src/sim/groups.js')).GR, ray = (o, d, far) => g.world.castRay(new R.Ray(o, d), far, true, undefined, GR.worldRay)?.timeOfImpact ?? far;
        app.ui.hideReceipt?.(); const px = -a.tz * side, pz = a.tx * side;
        if (side) { // 이쪽이 정말 떨어지는 데인가: 옆이 안 막혔고 바닥이 없다
          if (ray({ x: a.x, y: a.y + 0.8, z: a.z }, { x: px, y: 0, z: pz }, 3.4) < 3.4) return null; if ([2.6, 3.2].some((d) => ray({ x: a.x + px * d, y: a.y + 0.6, z: a.z + pz * d }, { x: 0, y: -1, z: 0 }, 3.2) < 3.2)) return null; }
        const r0 = st.render; st.render = () => {}; const go = (sec) => { for (let i = 0; i < sec * 60; i++) app.frame(1 / 60); };
        try {
          g.stage(makeCombo('quite', kind === 'ascend' ? 'floaty' : 'fragile', 'sloth')); app.first = false; w.rig.snap = true; go(0.1); g.rescues = 0; const B = g.cargo.root.body.translation(), out = side ? 3.0 : 0, cx = a.x + px * out, cz = a.z + pz * out;
          for (const q of g.cargo.parts) { const t = q.body.translation(); q.body.setTranslation({ x: t.x - B.x + cx, y: t.y - B.y + a.y + (g.cargo.standY || 1) + (kind === 'ascend' ? 6.5 : 0.15), z: t.z - B.z + cz }, true); q.body.setLinvel({ x: px * 1.5, y: 0, z: pz * 1.5 }, true); } g.cargo.touched = true;
          g.players.forEach((p, i) => { const f = kind === 'fall' || (kind === 'off' && i === 0) ? 2.9 : 0, k = (i ? -1 : 1) * (f ? 1.0 : 1.5); p.teleport({ x: a.x + px * f + a.tx * k, y: a.y + 0.1, z: a.z + pz * f + a.tz * k, yaw: 0 }); });
          if (kind === 'break') { go(0.25); g.slips = [{ t: g.time, p: 0, how: 'release' }]; g._damage(500, g.cargo.center(st.cam.position.clone())); } else g.slips = [{ t: g.time, p: 0, how: 'fell' }]; if (kind === 'ascend') { g.cargo.lift = 1.2; go(0.05); }
          for (let i = 0; i < 60 * 9 && g.phase !== 'receipt'; i++) app.frame(1 / 60); if (g.phase !== 'receipt') return { bad: ['영수증이 안 나옴'], k: g.phase }; go(1.0);
        } finally { st.render = r0; }
        const cam = st.cam, e = cam.position, S = w.solid, cell = (x, y, z) => { const u = Math.floor((x - S.x) / 0.4), v = Math.floor((y - S.y) / 0.4), q = Math.floor((z - S.z) / 0.4); return u >= 0 && v >= 0 && q >= 0 && u < S.nx && v < S.ny && q < S.nz ? S.at[(v * S.nz + q) * S.nx + u] : 0; };
        const E = document.querySelector('#paper'), slip = E && { x: E.offsetLeft, y: E.offsetTop, w: E.offsetWidth, h: E.offsetHeight }; // 얼굴이 영수증 뒤에 숨었는지도 본다
        const sc = g.scene, star = (sc?.star || g.players).filter((p) => p.state !== 'gone' || p.float), bad = [], P = [];
        if (!star.length) bad.push('아무도 없음');
        for (const p of g.players) { if (p.state === 'gone' && !p.float) { bad.push(`사라짐${p.idx}`); continue; } const x = p.pos.x, y = p.pos.y, z = p.pos.z, v = p.pos.clone(); v.y += 0.42; const f = v.clone().sub(e), l = f.length(), hit = ray({ x: e.x, y: e.y, z: e.z }, { x: f.x / l, y: f.y / l, z: f.z / l }, l - 0.35) < l - 0.36, art = S.hit(v.x, v.y, v.z, e.x - v.x, e.y - v.y, e.z - v.z); v.project(cam);
          let stuck = 0; for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, d = { x: Math.sin(q), y: 0, z: Math.cos(q) }; if (ray({ x, y: y + 0.3, z }, d, 0.31) < 0.3) stuck++; } if (ray({ x, y: y + 0.2, z }, { x: 0, y: 1, z: 0 }, 0.6) < 0.55) stuck += 2; const under = !p.float && ray({ x, y: y + 0.3, z }, { x: 0, y: -1, z: 0 }, 3) > 1.5 && y - lv.terrainCut(x, z) > 1.3, roof = ray({ x, y: y + 0.7, z }, { x: 0, y: 1, z: 0 }, 5) < 5 || [1, 2, 3, 4, 5, 6, 7, 8].some((h) => cell(x, y + 0.8 + h * 0.4, z) & 1);
          const main = star.includes(p); if (stuck >= 2 || (p.float && cell(x, y + 0.4, z) & 1)) bad.push(`낌${p.idx}`); if (under) bad.push(`허공${p.idx}`); if (p.float && roof) bad.push(`지붕 밑${p.idx}`); if (main && (hit || art)) bad.push(`가림${p.idx}`); if (main && (v.z > 1 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.92)) bad.push(`화면 밖${p.idx}`); if (slip && Math.abs(v.z) < 1) { const q = [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; if (q[0] > slip.x && q[0] < slip.x + slip.w && q[1] > slip.y && q[1] < slip.y + slip.h) bad.push(`영수증 뒤${p.idx}`); } P.push([p.idx, x, y, z].map((q) => +q.toFixed(1))); }
        if (cell(e.x, e.y, e.z) & 1) bad.push('카메라가 집 속'); { let k = 0; for (let i = 0; i < 6; i++) { const d = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]][i]; if (ray({ x: e.x, y: e.y, z: e.z }, { x: d[0], y: d[1], z: d[2] }, 0.25) < 0.24) k++; } if (k) bad.push('카메라가 벽 속'); } if (e.y < lv.terrainCut(e.x, e.z)) bad.push('카메라가 땅 속');
        return { bad, P, cam: [e.x, e.y, e.z].map((q) => +q.toFixed(1)), k: g.result?.kind };
      }, [kind, s, side]);
      if (!r) continue; const rec = { map, n, kind, s, side, ...r }; all.push(rec); if ((r.bad.length || (A.every && all.length % +A.every === 0)) && A.shot) { await G.page.evaluate(() => app.world.stage.render && window.adv(1 / 60)); rec.file = await G.shot(path.join(A.shot, `${map}_${n}_${kind}_${s}_${side}.png`)); }
    } }
  }
  if (G.errors.length) console.log(map, G.errors); all.G ||= G; if (all.G !== G) await G.close();
}));
const by = {}; for (const r of all) { const k = `${r.map} ${r.n}인 ${r.kind}`; (by[k] ||= [0, 0, {}])[0]++; if (r.bad.length) by[k][1]++; for (const b of new Set(r.bad.map((x) => x.replace(/\d$/, '')))) by[k][2][b] = (by[k][2][b] || 0) + 1; }
for (const k of Object.keys(by).sort()) console.log(k.padEnd(20), `나쁨 ${by[k][1]}/${by[k][0]}`, JSON.stringify(by[k][2])); const bad = all.filter((r) => r.bad.length); console.log(`모두 나쁨 ${bad.length}/${all.length}`); if (A.V) for (const r of bad) console.log(' ', r.map, r.n, r.kind, r.s, r.side, r.bad.join(' '), JSON.stringify(r.P), JSON.stringify(r.cam));
if (A.shot && all.some((r) => r.file)) { const F = all.filter((r) => r.file).filter((_, i, X) => i % Math.ceil(X.length / +(A.max || 24)) === 0); console.log(await sheet(all.G, F.map((r) => r.file), path.join(A.shot, 'sheet.png'), 4, 420, F.map((r) => `${r.map} ${r.n} ${r.kind} ${r.s} ${r.bad.join(' ')}`))); } await all.G.close();
