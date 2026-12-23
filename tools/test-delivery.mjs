// 180가지 조합이 전부 배달 가능한지 봇으로 확인한다. 봇은 사람처럼 여러 번 다시 도전할 수 있다.
// node tools/test-delivery.mjs [players=1,2] [tries=6] [필터: 'fragile' 'glass' ...]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { cpus } from 'node:os'; import { allCombos } from '../src/sim/words.js';
if (isMainThread) {
  const P = (process.argv[2] || '1,2').split(',').map(Number), tries = +(process.argv[3] || 6), f = process.argv.slice(4);
  const jobs = []; for (const n of P) for (const c of allCombos()) { const k = [c.adv.id, c.adj.id, c.noun.id]; if (f.every((x) => x.split('|').some((y) => k.includes(y)))) jobs.push({ k, n, tries }); }
  const W = Math.min(cpus().length, jobs.length), res = []; let i = 0; const t0 = Date.now(); const total = jobs.length;
  await Promise.all(Array.from({ length: W }, () => new Promise((ok) => { const w = new Worker(new URL(import.meta.url), { workerData: 1 }); const next = () => { if (i < jobs.length) w.postMessage(jobs[i++]); else { w.terminate(); ok(); } }; w.on('message', (r) => { if (r !== 'ready') res.push(r); next(); }); w.on('error', (e) => { console.error(e); ok(); }); })));
  for (const n of P) { const r = res.filter((x) => x.n === n), bad = r.filter((x) => !x.ok), t1 = r.filter((x) => x.ok && x.try === 1); const avg = r.filter((x) => x.ok); console.log(`${n}인: ${avg.length}/${r.length} 배달 가능, 첫 시도 성공 ${t1.length}, 평균 ${(avg.reduce((a, x) => a + x.time, 0) / (avg.length || 1)).toFixed(0)}초`); if (bad.length) console.log('  실패:', bad.map((x) => `${x.k.join('/')}[${x.log.join(' ')}]`).join('\n        '));
    if (process.env.V) for (const x of r.sort((a, b) => a.k.slice().reverse().join().localeCompare(b.k.slice().reverse().join()))) console.log(`  ${x.k.join('/').padEnd(28)} ${x.log.join('  ')}`); }
  console.log(`걸린 시간 ${((Date.now() - t0) / 1000).toFixed(0)}초`); process.exit(res.every((r) => r.ok) && res.length === total ? 0 : 1);
} else { void workerData; const { run } = await import('./simrun.mjs'); const { makeCombo } = await import('../src/sim/words.js');
  parentPort.on('message', async ({ k, n, tries }) => { const log = []; let ok = false, time = 0, t = 0; for (t = 1; t <= tries && !ok; t++) { const r = await run(makeCombo(...k), n, { limit: 240, front: (t + 1) % 2, speed: [1, 0.8, 0.65, 0.9, 0.55, 0.72][(t - 1) % 6], seed: t }); ok = r.ok; time = r.t; log.push(r.ok ? `OK${Math.round(r.hp)}(${Math.round(r.t)}s)` : `${r.kind || r.why}@${Math.round(r.s)}`); } parentPort.postMessage({ k, n, ok, time, try: t - 1, log }); }); parentPort.postMessage('ready'); }
