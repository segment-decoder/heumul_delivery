// 내려놓기를 재는 자. 평평한 창고에서 들고 있다가 손을 놓으면 체력이 얼마나 깎이고, 물건이 똑바로 서는지 본다.
//   node tools/probe-drop.mjs [놓는 법,…] [adv=quite] [adj=…] [noun=…] [v=1]
// 놓는 법: 서서(혼자 멈춰 서서) 걷다(혼자 걸으며) 멈추며(걷는 키와 잡기 키를 같이 뗌) 뛰다(혼자 뛰어오른 순간) 같이(둘이 한꺼번에) 따로(둘이 0.6초 차이로)
import RAPIER from '../vendor/rapier.js';
import { Game } from '../src/sim/game.js';
import { Bot } from '../src/sim/bot.js';
import { makeCombo, ADJECTIVES, NOUNS } from '../src/sim/words.js';
import { Vector3 } from '../src/sim/mathx.js';
await RAPIER.init();
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('='))), list = (k, all) => (opt[k] ? opt[k].split(',') : all.map((o) => o.id));
const NONE = { x: 0, z: 0, jump: false, grab: false }, WAYS = args.find((a) => !a.includes('='))?.split(',') || ['서서', '멈추며', '걷다', '뛰다', '같이', '따로'];

export function drop(way, adv, adj, noun, seed = 3) {
  const duo = way === '같이' || way === '따로', g = new Game(RAPIER, { players: duo ? 2 : 1, seed, map: 'canyon', diff: 1 }), bots = g.players.map((p) => new Bot(g, p.idx)); g.forced = makeCombo(adv, adj, noun); g.startRound(true);
  let held = 0, t = -1, off = [], hits = 0; const ev = [], tick = (inp) => { g.step(inp); for (const e of g.drain()) { ev.push(e); if (e.t === 'crack' && t >= 0) hits += e.dmg; } };
  for (let i = 0; i < 60 * 20 && held < 1.2; i++) { const all = g.phase === 'carry' && g.players.every((p) => p.grips); held = all ? held + 1 / 60 : 0; tick(bots.map((b) => (all ? { ...NONE, grab: true } : b.think()))); }
  if (held < 1.2) { g.world.free(); return null; }
  const hp0 = g.hp; t = 0;
  for (let i = 0; i < 60 * 4 && g.phase === 'carry'; i++) { t = i / 60;
    tick(g.players.map((p, k) => { const o = { ...NONE, grab: true }; // 0.8초 뒤에 놓는다
      if (way === '걷다' || way === '멈추며') { o.z = -1; } if (way === '멈추며' && t >= 0.8) o.z = 0; if (way === '뛰다') o.jump = t > 0.7 && t < 0.78;
      if (t >= 0.8 + (way === '따로' && k ? 0.6 : 0)) { o.grab = false; if (t > 1) o.z = 0; } return o; }));
    if (!off.length && g.players.every((p) => !p.grips)) off = [t]; }
  const up = g.cargo ? g.cargo.up(new Vector3()).y : 0, r = { lost: hp0 - g.hp, up, off: off[0] ?? -1, slips: g.players.map((p) => p.slips).join('+'), hits, end: g.phase === 'carry' ? '' : g.result?.state }; g.world.free(); return r;
}
if (process.argv[1].endsWith('probe-drop.mjs')) {
  const adv = opt.adv || 'quite', N = list('noun', NOUNS), J = list('adj', ADJECTIVES);
  for (const way of WAYS) { console.log(`\n${way} (${adv}) 깎인 체력 / 기운 각도`); console.log('  '.padEnd(12) + N.map((n) => n.padStart(12)).join(''));
    let sum = 0, n = 0; for (const a of J) { let row = '  ' + a.padEnd(10); for (const o of N) { const r = drop(way, adv, a, o); if (!r) { row += '못 듦'.padStart(10); continue; } sum += r.lost; n++; row += `${r.end || Math.round(r.lost)}/${Math.round(Math.acos(Math.min(1, r.up)) * 57.3)}°`.padStart(12); if (opt.v) row += `(${r.off.toFixed(2)}s ${r.slips})`; } console.log(row); } console.log(`  평균 ${(sum / n).toFixed(1)}`); }
}
