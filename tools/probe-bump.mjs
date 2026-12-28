// "스치면 얼마나 깨지나"를 재는 자. 길 곳곳에서 물건을 들고 아무 쪽으로나 1.2초 걸어 보고, 부딪힌 순간마다 무엇이 얼마나 빨랐는지 적는다.
//
//   node tools/probe-bump.mjs [1|2명] [map=hill,snow,neon,canyon] [diff=2] [noun=cake,fridge] [adj=heavy] [adv=quite] [gap=3] [sec=1.2] [root=다른 폴더] [V=1]
//
// 스침: 물건 가운데는 벽 쪽으로 거의 안 갔는데(1.2m/s 아래) 끝이 휘둘려 닿은 것. 박음: 물건째 벽으로 간 것. 찧음: 바닥에 닿은 것
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { resolve } from 'node:path';

const o = isMainThread ? Object.fromEntries(process.argv.slice(2).filter((a) => a.includes('=')).map((a) => a.split('='))) : workerData, list = (s) => s.split(',');
const GRAZE = 1.2; // 물건 가운데가 부딪힌 쪽으로 이보다(m/s) 느렸으면 스친 것
// 길 방향에서 몇 도 틀어 걷나
const WAYS = { 앞: 0, 앞왼: 45, 앞오: -45, 왼: 90, 오: -90, 뒤왼: 135, 뒤오: -135 };

if (isMainThread) {
  const P = +(process.argv.slice(2).find((a) => /^[12]$/.test(a)) || 1), jobs = [], out = [];
  for (const map of list(o.map || 'hill,snow,neon,canyon')) for (const diff of list(o.diff || '2')) for (const noun of list(o.noun || 'giraffe,cake,sloth,fridge,fish,glass')) for (const adj of list(o.adj || 'heavy')) for (const adv of list(o.adv || 'quite')) jobs.push({ map, diff: +diff, noun, adj, adv, P });
  await Promise.all(Array.from({ length: Math.min(cpus().length, jobs.length) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: o }), next = () => { if (jobs.length) w.postMessage(jobs.shift()); else { w.terminate(); ok(); } };
    w.on('message', (r) => { if (r.runs) out.push(r); next(); }); w.on('error', no);
  })));
  report(out);
} else {
  const root = resolve(o.root || new URL('..', import.meta.url).pathname), from = (f) => import(`file://${root}/${f}`);
  const RAPIER = (await from('vendor/rapier.js')).default, { Game } = await from('src/sim/game.js'), { makeCombo } = await from('src/sim/words.js'), { Vector3 } = await from('src/sim/mathx.js');
  await RAPIER.init(); parentPort.on('message', (j) => parentPort.postMessage(measure(j, { RAPIER, Game, makeCombo, Vector3 }))); parentPort.postMessage({});
}

// 한 동네·물건: 길을 따라 gap마다 놓고 여러 쪽으로 걸어 본다
function measure({ map, diff, noun, adj, adv, P }, { RAPIER, Game, makeCombo, Vector3 }) {
  const runs = [], NONE = { x: 0, z: 0, jump: false, grab: true }, sec = +(o.sec || 1.2), probe = new Game(RAPIER, { players: 1, seed: 7, map, diff }), len = probe.lv.padS ?? probe.lv.len; probe.world.free();
  let k = 0;
  for (let s = 8; s < len - 4; s += +(o.gap || 3)) for (const [way, deg] of Object.entries(WAYS)) {
    if (k++ % 3) continue; // 자리마다 두세 쪽씩 번갈아
    const g = new Game(RAPIER, { players: P, seed: 7 + k, map, diff }); g.stage(makeCombo(adv, adj, noun));
    const a = g.lv.at(s, {}), cg = g.cargo, t0 = cg.root.body.translation();
    for (const q of cg.parts) { const t = q.body.translation(); q.body.setTranslation({ x: a.x + t.x - t0.x, y: a.y + t.y - g.lv.demo.y - (g.lv.demo.fall ?? 1.2) + 0.25, z: a.z + t.z - t0.z }, true); }
    g.players.forEach((p, i) => { const r = i ? -1.5 : 1.5; p.teleport({ x: a.x + a.tx * r, y: a.y + 0.1, z: a.z + a.tz * r, yaw: Math.atan2(-a.tx * r, -a.tz * r) }); });
    const row = { s, way, hits: [], held: false }, c = new Vector3(); let v = { x: 0, y: 0, z: 0 }, w = v, past = [];
    const tick = (inp, on) => { past.push({ v: cg.root.body.linvel(), w: cg.root.body.angvel(), c: cg.center(new Vector3()) }); if (past.length > 5) past.shift(); g.step(inp);
      const E = g.drain(); for (const e of E) if (on && e.t === 'hit' && e.dmg > 0.8) { const q = past[0], along = -(q.v.x * e.dir.x + q.v.y * e.dir.y + q.v.z * e.dir.z); const by = E.find((x) => x.t === 'crack' && x.pos === e.pos) || {}; row.hits.push({ how: by.how, what: by.what, dv: e.v, dmg: e.dmg, along, spin: Math.hypot(q.w.x, q.w.y, q.w.z), floor: Math.abs(e.dir.y) > 0.6, held: g.holders > 0 }); } };
    for (let i = 0; i < 150 && g.cargo && !(g.players.every((p) => p.grips) && i > 60); i++) tick(g.players.map(() => NONE));
    row.held = g.players.every((p) => p.grips);
    if (row.held && g.cargo) { const f = Math.atan2(a.tx, a.tz) + deg / 57.3; for (let i = 0; i < 60 * (sec + 0.5) && g.phase === 'carry'; i++) { const on = i < 60 * sec; tick(g.players.map(() => (on ? { x: Math.sin(f), z: Math.cos(f), jump: false, grab: true } : NONE)), true); } }
    row.hp = g.hp; row.end = g.phase === 'carry' ? '' : g.result?.kind; g.world.free(); runs.push(row);
  }
  return { map, diff, noun, adj, runs };
}
function report(out) {
  const kind = (h) => (h.floor ? '찧음' : h.along < GRAZE ? '스침' : '박음'), avg = (L, f) => L.reduce((s, x) => s + f(x), 0) / (L.length || 1), q = (L, p) => [...L].sort((a, b) => a - b)[Math.floor((L.length - 1) * p)] ?? 0;
  const line = (name, R) => {
    const runs = R.flatMap((r) => r.runs).filter((r) => r.held), hits = runs.flatMap((r) => r.hits).filter((h) => h.held);
    console.log(`${name.padEnd(16)} 걸어 본 것 ${String(runs.length).padStart(4)}  금 간 판 ${Math.round(runs.filter((r) => r.hits.length).length / runs.length * 100)}%  ` + ['스침', '박음', '찧음'].map((k) => { const H = hits.filter((h) => kind(h) === k), D = H.map((h) => h.dmg); return `${k} ${String(H.length).padStart(3)}번 (평균 -${avg(D, (x) => x).toFixed(0)}, 셋에 하나 -${q(D, 0.67).toFixed(0)}, 제일 -${q(D, 1).toFixed(0)}, 닿은 빠르기 ${avg(H, (h) => h.dv).toFixed(1)}, 물건 빠르기 ${avg(H, (h) => h.along).toFixed(1)})`; }).join('  '));
  };
  for (const k of ['map', 'noun', 'diff', 'adj']) { const V = [...new Set(out.map((r) => r[k]))]; if (V.length > 1) { for (const v of V) line(String(v), out.filter((r) => r[k] === v)); console.log(''); } }
  line('모두', out);
  if (o.V) for (const r of out) for (const u of r.runs) for (const h of u.hits) console.log('  ', r.map, r.noun, `${u.s}m`, u.way, h.held ? kind(h) : '놓친 뒤', `-${h.dmg.toFixed(0)}`, `닿은 ${h.dv.toFixed(1)} 물건 ${h.along.toFixed(1)} 돌기 ${h.spin.toFixed(1)}`, h.how || '', h.what || '');
}
