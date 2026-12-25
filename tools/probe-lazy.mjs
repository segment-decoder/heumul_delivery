// "앞으로만 누르기"로 얼마나 가는지 재는 자. 생각 없이 잡고 W만 누른 사람이 이기면 그 물건과 그 길은 심심한 것이다.
// node tools/probe-lazy.mjs [1|2명] [map=hill,snow,neon,canyon] [diff=1] [each=5] [adv=quickly,fiercely] [one=1: 둘인데 한 명만 나른다]   V=1 이면 조합마다
// 카메라처럼 길 방향을 한 박자 늦게 따라가며 앞으로만 민다. 놓치면 다시 다가가 잡는다. 피하기·기다리기·속도 조절은 하지 않는다.
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { cpus } from 'node:os'; import { allCombos } from '../src/sim/words.js';
if (isMainThread) {
  const a = process.argv.slice(2), o = Object.fromEntries(a.filter((x) => x.includes('=')).map((x) => x.split('='))), P = (a.find((x) => /^[12](,[12])?$/.test(x)) || '1').split(',').map(Number), each = +(o.each || 5), jobs = [];
  for (const map of (o.map || 'hill,snow,neon,canyon').split(',')) for (const diff of (o.diff || '1').split(',').map(Number)) for (const n of P) allCombos().forEach((c, i) => { if ((!o.adv || o.adv.split(',').includes(c.adv.id)) && (i * 7 + n) % each === 0) jobs.push({ one: !!o.one, map, diff, n, k: [c.adv.id, c.adj.id, c.noun.id] }); });
  const res = []; let i = 0; await Promise.all(Array.from({ length: Math.min(cpus().length, jobs.length) }, () => new Promise((ok) => { const w = new Worker(new URL(import.meta.url)); w.on('message', (r) => { if (r !== 'ready') res.push(r); if (i < jobs.length) w.postMessage(jobs[i++]); else { w.terminate(); ok(); } }); w.on('error', (e) => { console.error(e); ok(); }); })));
  const G = {}; for (const r of res) (G[`${r.map}/${r.diff}/${r.n}인${o.one ? ' 중 한 명만' : ''}`] ||= []).push(r);
  for (const [k, L] of Object.entries(G)) { const okL = L.filter((r) => r.ok), W = {}, A = {}; for (const r of L) { const x = (A[r.k[0]] ||= [0, 0]); x[1]++; if (r.ok) x[0]++; } for (const r of L) if (!r.ok) W[`${r.kind}:${r.where}`] = (W[`${r.kind}:${r.where}`] || 0) + 1; const J = {}; for (const r of L) { const j = (J[r.k[1]] ||= [0, 0]); j[1]++; if (r.ok) j[0]++; }
    console.log(`${k}: 앞으로만 눌러 배달 ${okL.length}/${L.length} (${Math.round(okL.length / L.length * 100)}%), 체력 ${Math.round(okL.reduce((s, r) => s + r.hp, 0) / (okL.length || 1))}, ${Math.round(okL.reduce((s, r) => s + r.t, 0) / (okL.length || 1))}초 | 놓침 ${(L.reduce((s, r) => s + r.slips, 0) / L.length).toFixed(1)}번 | ${Object.entries(W).sort((x, y) => y[1] - x[1]).map(([w, c]) => `${w}×${c}`).join(' ')} | ${[J, A].map((X) => Object.entries(X).map(([j, [p, q]]) => `${j} ${p}/${q}`).join(' ')).join(' | ')}`);
    if (process.env.V) for (const r of L) console.log('   ', r.k.join('/').padEnd(28), r.ok ? `배달 ${r.hp | 0}` : `${r.kind}@${r.where}`, `${r.t | 0}초 놓침${r.slips}`); }
} else {
  const RAPIER = (await import('../vendor/rapier.js')).default, { Game } = await import('../src/sim/game.js'), { makeCombo } = await import('../src/sim/words.js'); await RAPIER.init();
  parentPort.on('message', ({ map, diff, n, k, one }) => {
    const g = new Game(RAPIER, { players: n, seed: 7, map, diff }); g.forced = makeCombo(...k); g.startRound(); const L = g.lv, dir = { x: 0, z: -1 }, st = g.players.map(() => ({ hold: 0 })); let slips = 0, tail = 0;
    g.players.forEach((p, i) => p.teleport({ x: 0, y: 12, z: 6.2 + (i ? -2.3 : 2.3), yaw: i ? 0 : Math.PI })); g.pullLever(g.forced);
    for (let f = 0; f < 60 * 150; f++) {
      const c = g.cargo?.root.body.worldCom(), inp = g.players.map((p, i) => {
        const o = { x: 0, z: 0, jump: false, grab: false, giveup: false }; if (g.phase !== 'carry' || p.state !== 'walk' || !c || (one && i)) return o;
        if (!p.grips) { const dx = c.x - p.pos.x, dz = c.z - p.pos.z, d = Math.hypot(dx, dz) || 1; o.x = dx / d; o.z = dz / d; o.grab = true; st[i].hold = 0; return o; } // 물건으로 곧장 다가가 잡는다
        st[i].hold++; o.grab = true; if (st[i].hold > 30 && (n === 1 || one || g.players.every((q) => q.grips || q.state !== 'walk'))) { o.x = dir.x; o.z = dir.z; } return o; });
      g.step(inp); for (const e of g.drain()) if (e.t === 'release' && e.why === 'slip') slips++;
      if (c && g.phase === 'carry') { const s = L.project(c.x, c.z).s, a = L.at(s - 1.2, {}), b = L.at(s + 3.6, {}), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, q = 1 - Math.exp(-2.1 / 60); dir.x += ((b.x - a.x) / l - dir.x) * q; dir.z += ((b.z - a.z) / l - dir.z) * q; const m = Math.hypot(dir.x, dir.z) || 1; dir.x /= m; dir.z /= m; }
      if (g.phase === 'ending' && ++tail > 5) break; }
    const r = g.result; parentPort.postMessage({ map, diff, n, k, ok: !!r?.ok, hp: g.hp, t: r?.time ?? g.runTime, kind: r ? r.kind : '막힘', where: L.sections[g.stat.section], slips }); g.world.free();
  }); parentPort.postMessage('ready');
}
