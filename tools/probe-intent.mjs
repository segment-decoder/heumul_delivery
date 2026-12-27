// 카메라 의도(src/view/intent.js)를 재는 자. 같은 판을 의도를 켠 카메라와 끈 카메라로 동시에 보고 견준다. 그리지 않는다.
// node tools/probe-intent.mjs [1|2|1,2] [map=hill,snow] [combo=quite,heavy,cake] [diff=1] [S=1: 1m마다 표]
//   앞섬: 화면이 사람보다 몇 초 먼저 45도를 도나 (모퉁이). 앞길: 5~13m 앞 길이 화면에 들어오고 벽에 안 가린 비율. 차이: 의도가 화면을 더 돌린 각도의 최댓값. 빠르기: 화면이 1초에 도는 각도(가장 빠른 5%)
import RAPIER from '../vendor/rapier.js'; import { Game } from '../src/sim/game.js'; import { Bot } from '../src/sim/bot.js'; import { makeCombo } from '../src/sim/words.js'; import { CameraRig } from '../src/view/camera.js'; import { gone } from '../src/view/shop.js'; import { GR } from '../src/sim/groups.js'; import * as T from '../vendor/three.module.js';
await RAPIER.init(); const a = process.argv.slice(2), o = Object.fromEntries(a.filter((x) => x.includes('=')).map((x) => x.split('='))), V = (...q) => new T.Vector3(...q), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), D = 180 / Math.PI;
export function watch(map, n, combo, diff = 1, seed = 7, each) {
  const g = new Game(RAPIER, { players: n, seed, map, diff }), lv = g.lv, mk = (on) => { const cam = new T.PerspectiveCamera(46, 1.78, 0.1, 200), rig = new CameraRig(cam); rig.intent.on = on; return { cam, rig, yaw: null, rate: [], see: 0, near: 0, t45: null, by: {} }; }, C = { on: mk(true), off: mk(false) };
  g.forced = makeCombo(...combo); g.startRound(); const bots = g.players.map((p, i) => new Bot(g, i)); let last = V(0, 13, 6), N = 0, Nn = 0, gap = 0, turned = null; const f = V(), q = V();
  const cast = (x, y, z, A, B, c, m, gr) => g.world.castRay(new RAPIER.Ray({ x, y, z }, { x: A, y: B, z: c }), m, true, undefined, gr), ray = (x, y, z, A, B, c) => cast(x, y, z, A, B, c, 1, GR.worldRay)?.timeOfImpact ?? 1, see = (x, y, z, A, B, c) => !cast(x, y, z, A - x, B - y, c - z, 0.985, GR.cargoRay);
  const P = lv.path, corner = (() => { let best = 0, s = 0; for (let i = 1; i < P.length - 1; i++) { const x = Math.atan2(P[i].x - P[i - 1].x, -(P[i].z - P[i - 1].z)), y = Math.atan2(P[i + 1].x - P[i].x, -(P[i + 1].z - P[i].z)), k = Math.abs(wrap(y - x)); if (k > best) { best = k; s = P[i].s; } } return s; })(), shown = (cam, rig, p) => { q.copy(p).project(cam); if (q.z >= 1 || Math.abs(q.x) > 0.95 || Math.abs(q.y) > 0.95) return false; const e = cam.position, t = ray(e.x, e.y, e.z, (p.x - e.x) * 0.96, (p.y - e.y) * 0.96, (p.z - e.z) * 0.96); return t >= 1 || gone(e.x + (p.x - e.x) * t, e.y + (p.y - e.y) * t, e.z + (p.z - e.z) * t, rig.shopCut, rig.shopDoor); };
  for (let k = 0; k < 60 * 160 && g.phase !== 'ending' && g.phase !== 'receipt'; k++) {
    g.step(bots.map((b) => b.think())); g.drain(); const t = g.cargo?.root.body.translation(); if (t) last = V(t.x, t.y + 0.7, t.z); const L = g.players.find((p) => p.idx === g.together.lead) || g.players[0], s = lv.project(last.x, last.z).s, carry = g.phase === 'carry' && g.phaseT > 1 && t;
    for (const c of Object.values(C)) {
      c.rig.update(1 / 60, { lv, phase: g.phase, cargo: t ? last.clone() : null, lastCargo: last, players: g.players.map((p) => ({ idx: p.idx, state: p.float ? 'float' : p.state, vel: p.vel, s: p.s ?? 0, pos: p.pos.clone(), grips: !!p.grips })), aspect: 1.78, mode: null, tall: combo[2] === 'giraffe' ? 3 : 0, cine: null, tut: false, rush: 0, scene: g.scene, phaseT: g.phaseT, lead: g.together.lead, ray, see });
      if (!carry) continue; c.cam.getWorldDirection(f); const y = Math.atan2(f.x, -f.z); if (c.yaw !== null) c.rate.push(Math.abs(wrap(y - c.yaw)) * D * 60); c.yaw = y; if (c.t45 === null && y > Math.PI / 4 && s > corner - 12) c.t45 = k / 60;
      let v = 0; for (const u of [5, 7, 9, 11, 13]) { const w = lv.at(Math.min(lv.len, s + u), {}); if (shown(c.cam, c.rig, V(w.x, w.y + 0.3, w.z))) v += 0.2; } c.see += v; c.v = v; if (s > corner - 11 && s < corner + 1) c.near += v;
      const b = c.by[Math.floor(s)] ||= { n: 0, v: 0, y: 0, m: 0 }; b.n++; b.v += v; b.y += y * D; b.m = c.rig.intent.k;
    }
    if (carry) { N++; if (s > corner - 11 && s < corner + 1) Nn++; gap = Math.max(gap, Math.abs(wrap(C.on.yaw - C.off.yaw)) * D); if (turned === null && s > corner - 4 && Math.hypot(L.vel.x, L.vel.z) > 0.6 && Math.atan2(L.vel.x, -L.vel.z) > Math.PI / 4) turned = k / 60; }
    if (each && each(g, C, { s, L, carry }) === false) break;
  }
  const out = { map, n, ok: !!g.result?.ok, corner, gap, turned, C, N, Nn }; g.world.free(); return out;
}
if (process.argv[1]?.endsWith('probe-intent.mjs')) for (const map of (o.map || 'hill,snow,neon,canyon').split(',')) for (const n of (a.find((x) => /^[12](,[12])?$/.test(x)) || '1,2').split(',').map(Number)) {
  const r = watch(map, n, (o.combo || 'quite,heavy,cake').split(','), +(o.diff ?? 1)), p95 = (L) => L.sort((x, y) => x - y)[Math.floor(L.length * 0.95)] || 0, line = (c) => `앞섬 ${(r.turned - c.t45).toFixed(1)}초  앞길 ${(c.see / r.N * 100).toFixed(0)}% 모퉁이 앞 ${(c.near / r.Nn * 100).toFixed(0)}%  빠르기 ${p95(c.rate).toFixed(0)}°/초`;
  console.log(`${map} ${n}인 (모퉁이 ${r.corner.toFixed(1)}m, ${r.ok ? '배달' : '못 감'})\n  끔: ${line(r.C.off)}\n  켬: ${line(r.C.on)}  차이 최대 ${r.gap.toFixed(1)}°`);
  if (o.S) console.log(Object.keys(r.C.on.by).map((s) => { const x = r.C.on.by[s], y = r.C.off.by[s]; return `${String(s).padStart(4)}m  끔 ${(y.y / y.n).toFixed(0).padStart(3)}° ${(y.v / y.n * 100).toFixed(0).padStart(3)}%  켬 ${(x.y / x.n).toFixed(0).padStart(3)}° ${(x.v / x.n * 100).toFixed(0).padStart(3)}% (${x.m.toFixed(1)})`; }).join('\n'));
}
