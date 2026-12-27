// 범인 판정이 억울하지 않은지 재는 자. 비틀대며 나르는 서툰 사람을 흉내 내서 일부러 망하게 하고,
// 망하기 직전에 실제로 무엇에 떠밀렸는지(사건 기록)와 영수증에 적힌 말을 나란히 견준다.
// node tools/probe-culprit.mjs [1|2명] [map=snow,neon] [diff=1,2] [n=40: 칸마다 판 수] [sway=0.9] [root=다른 저장소 폴더]   V=1 이면 판마다
import { Worker, isMainThread, parentPort } from 'node:worker_threads'; import { cpus } from 'node:os'; import { pathToFileURL } from 'node:url'; import path from 'node:path';
const NAME = { wind: /바람/, ball: /눈덩이/, bike: /오토바이/, swing: /간판/, stomp: /돌머리/, twister: /회오리/, sand: /모래/, belt: /벨트/, crumble: /돌이/, gate: /대문/, ride: /곤돌라|승강기/, door: /문짝|냉장고 문/ };
if (isMainThread) {
  const a = process.argv.slice(2), o = Object.fromEntries(a.filter((x) => x.includes('=')).map((x) => x.split('='))), P = (a.find((x) => /^[12](,[12])?$/.test(x)) || '1,2').split(',').map(Number), N = +(o.n || 40), jobs = [];
  for (const map of (o.map || 'hill,snow,neon,canyon').split(',')) for (const diff of (o.diff || '1,2').split(',').map(Number)) for (const n of P) for (let k = 0; k < N; k++) jobs.push({ map, diff, n, k, sway: +(o.sway ?? 0.9), root: path.resolve(o.root || '.') });
  const res = []; let i = 0; await Promise.all(Array.from({ length: Math.min(cpus().length, jobs.length) }, () => new Promise((ok) => { const w = new Worker(new URL(import.meta.url)); w.on('message', (r) => { if (r !== 'ready') res.push(r); if (i < jobs.length) w.postMessage(jobs[i++]); else { w.terminate(); ok(); } }); w.on('error', (e) => { console.error(e); ok(); }); })));
  const G = {}; for (const r of res) (G[`${r.map}/${r.n}인`] ||= []).push(r); let miss = 0, hit = 0;
  for (const [k, L] of Object.entries(G)) {
    const bad = L.filter((r) => !r.ok && r.text), W = {}, T = {}; let m = 0, h = 0; for (const r of bad) { const said = r.tags.some((t) => NAME[t]?.test(r.text)); if (r.tags.length) { h++; if (!said) { m++; for (const t of r.tags) T[t] = (T[t] || 0) + 1; } } const s = r.text.replace(/^[^/]*\//, ''); W[s] = (W[s] || 0) + 1; }
    miss += m; hit += h; console.log(`${k}: 망한 판 ${bad.length}/${L.length}, 떠밀려서 망한 ${h}판 중 까닭을 안 적은 것 ${m} ${JSON.stringify(T)}\n   ${Object.entries(W).sort((x, y) => y[1] - x[1]).map(([w, c]) => `${w}×${c}`).join(' · ')}`);
    if (process.env.V) for (const r of bad.sort((x, y) => x.k - y.k)) console.log(`   #${r.k} ${r.diff} ${r.combo.join('/')} ${r.kind}@${r.where} → ${r.text}${r.loyal ? ` [의리 ${r.loyal}]` : ''} | ${process.env.V > 1 ? r.raw : r.log}`); }
  console.log(`모두: 떠밀려서 망한 ${hit}판 중 까닭을 안 적은 것 ${miss} (${Math.round(miss / (hit || 1) * 100)}%)`);
} else {
  let M = null; const load = async (root) => { const u = (p) => pathToFileURL(path.join(root, p)).href, R = (await import(u('vendor/rapier.js'))).default; await R.init(); return { R, Game: (await import(u('src/sim/game.js'))).Game, W: await import(u('src/sim/words.js')), text: (await import(u('src/ui/lines.js'))).culpritText }; };
  parentPort.on('message', async ({ map, diff, n, k, sway, root }) => {
    M ||= await load(root); const { R, Game, W, text } = M, all = W.allCombos(), c0 = all[(k * 137 + n * 11 + diff * 53) % all.length]; let sd = (k + 1) * 7919 + diff * 31 + n; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const g = new Game(R, { players: n, seed: 7, map, diff }); g.forced = c0; g.startRound(); const L = g.lv, dir = { x: 0, z: -1 }, st = g.players.map(() => ({ hold: 0, a: 0, k: 1, t: 0 })), ev = []; let tail = 0; const was = g.players.map(() => ({ air: true, held: false }));
    g.players.forEach((p, i) => p.teleport({ x: 0, y: 12, z: 6.2 + (i ? -2.3 : 2.3), yaw: i ? 0 : Math.PI })); g.pullLever(g.forced);
    for (let f = 0; f < 60 * 120; f++) {
      const c = g.cargo?.root.body.worldCom(), inp = g.players.map((p, i) => {
        const o = { x: 0, z: 0, jump: false, grab: false, giveup: false }, s = st[i]; if (g.phase !== 'carry' || p.state !== 'walk' || !c) return o;
        if ((s.t -= 1 / 60) <= 0) { s.t = 0.35 + rnd() * 0.9; s.a = (rnd() * 2 - 1) * sway; s.k = rnd() < 0.12 ? 0 : 1; }
        if (!p.grips) { const dx = c.x - p.pos.x, dz = c.z - p.pos.z, d = Math.hypot(dx, dz) || 1; o.x = dx / d; o.z = dz / d; o.grab = true; s.hold = 0; return o; }
        s.hold++; o.grab = true; if (s.hold > 30 && (n === 1 || g.players.every((q) => q.grips || q.state !== 'walk'))) { const ca = Math.cos(s.a), sa = Math.sin(s.a); o.x = (dir.x * ca - dir.z * sa) * s.k; o.z = (dir.x * sa + dir.z * ca) * s.k; } return o; });
      g.step(inp); const T = g.time;
      for (const e of g.drain()) { const id = e.t === 'crossHit' ? e.kind === 'ball' ? 'ball' : 'bike' : { swingHit: 'swing', flat: 'stomp', spun: 'twister', gateHit: 'gate', doorHit: 'door' }[e.t]; if (id) ev.push([T, id]); if (e.t === 'release') ev.push([T, `${'ab'[e.p]}:${e.why}`]); if (e.t === 'crumble') ev.push([T, 'dol', e.pos]); }
      g.players.forEach((p, i) => { const w = was[i], air = !p.grounded; if (p.grips && !w.held) ev.push([T, `${'ab'[i]}:잡음`]); w.held = !!p.grips; if (air && !w.air && p.grips) w.at = T; if (air && p.grips && w.at && p.pos.y - 0.9 < L.project(p.pos.x, p.pos.z).y - 0.5) { ev.push([w.at, `${'ab'[i]}:발빠짐${p.blown > 0 ? '(바람)' : ''}`]); if (p.blown > 0) ev.push([w.at, 'wind']); if (g.ride?.st === 'go' && Math.abs(p.s - (g.ride.s0 + g.ride.s1) / 2) < (g.ride.s1 - g.ride.s0) / 2 + 2.5) ev.push([w.at, 'ride']); if (g.crumble && ev.some((e) => e[1] === 'dol' && Math.abs(e[0] - w.at) < 0.25 && Math.abs(e[2].x - p.pos.x) < 1.2 && Math.abs(e[2].z - p.pos.z) < g.crumble.c.hw + 0.4)) ev.push([w.at, 'crumble']); w.at = 0; } w.air = air; });
      if (c && g.phase === 'carry') { const s = L.project(c.x, c.z).s, a = L.at(s - 1.2, {}), b = L.at(s + 3.6, {}), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, q = 1 - Math.exp(-2.1 / 60); dir.x += ((b.x - a.x) / l - dir.x) * q; dir.z += ((b.z - a.z) / l - dir.z) * q; const m = Math.hypot(dir.x, dir.z) || 1; dir.x /= m; dir.z /= m; }
      if (g.phase === 'ending' && ++tail > 2) break; }
    const r = g.result, tf = g.time, near = ev.filter((e) => tf - e[0] < 3).sort((a, b) => a[0] - b[0]), chain = near.filter((e) => tf - e[0] < 1.9 && NAME[e[1]]); const names = ['가', '나'];
    parentPort.postMessage({ map, diff, n, k, combo: [c0.adv.id, c0.adj.id, c0.noun.id], ok: !!r?.ok, kind: r?.kind, where: L.sections[g.stat.section], text: r && !r.ok ? text(r, names).join('/') : null, loyal: r?.loyal?.length ? r.loyal.map((l) => names[l.p ?? l] + ' ' + l.how).join() : '', raw: g.cause ? [...g.cause.offs.filter((o) => tf - o.t < 3.2).map((o) => `${(o.t - tf).toFixed(2)} ${names[o.p]} 발:${o.by}${o.held ? '' : '(빈손)'}`), ...g.slips.filter((o) => tf - o.t < 3.2).map((o) => `${(o.t - tf).toFixed(2)} ${names[o.p]} 손:${o.how}${o.by ? '/' + o.by : ''}`)].join(' · ') : '', tags: [...new Set(chain.map((e) => e[1]))], log: near.map((e) => `${(e[0] - tf).toFixed(2)} ${e[1]}`).join(' ') }); g.world.free();
  }); parentPort.postMessage('ready');
}
