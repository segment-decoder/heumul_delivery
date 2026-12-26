// 기획서 규칙이 코드에서도 지켜지는지 확인한다.  node tools/test-rules.mjs
import RAPIER from '../vendor/rapier.js';
import { Game } from '../src/sim/game.js';
import { Bot } from '../src/sim/bot.js';
import { allCombos, drawCombo, makeCombo, ADVERBS, ADJECTIVES, NOUNS } from '../src/sim/words.js';
import { findCulprit, GRADE } from '../src/sim/culprit.js';
import { culpritText } from '../src/ui/lines.js';
import { Vector3 } from '../src/sim/mathx.js';
await RAPIER.init(); let bad = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) { bad++; console.log('  ✗', m, x); } else if (process.env.V) console.log('  ✓', m); };
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NONE = { x: 0, z: 0, jump: false, grab: false };

// 단어
ok(allCombos().length === 288, '조합은 288가지', allCombos().length); ok(allCombos().filter((c) => c.rare).length === 29, '희귀 조합은 29가지', allCombos().filter((c) => c.rare).length);
{ const H = ADVERBS.filter((a) => a.how); ok(ADVERBS.length === 8 && H.length === 4 && new Set(H.map((a) => a.how)).size === H.length, '버릇 부사는 저마다 다른 순간을 맡는다'); ok(H.every((a) => a.tip && a.tip.length <= 26 && ADJECTIVES.some((j) => j.id === a.odd)), '버릇 부사에는 한 줄 규칙과 어긋난 짝이 있다'); ok(ADVERBS.every((a) => a.lv >= 0 && a.lv <= 4), '소품 크기는 0~4'); }
{ const r = rng(5), cnt = {}, N = 36000; let prev = null, rep = 0; for (let i = 0; i < N; i++) { const c = drawCombo(r, prev); if (prev && (c.adv.id === prev.adv.id || c.adj.id === prev.adj.id || c.noun.id === prev.noun.id)) rep++; for (const w of [c.adv.id, c.adj.id, c.noun.id]) cnt[w] = (cnt[w] || 0) + 1; prev = c; }
  ok(rep === 0, '직전 판의 단어는 셋 다 바로 안 나온다', rep); for (const [L, k] of [[ADVERBS, 8], [ADJECTIVES, 6], [NOUNS, 6]]) for (const w of L) ok(Math.abs(cnt[w.id] / N - 1 / k) < 0.012, '확률이 고르다 ' + w.ko, cnt[w.id] / N); }
// 등급과 범인
ok(GRADE(70).label === '멀쩡함' && GRADE(69.9).label === '금 감' && GRADE(35).stars === 2 && GRADE(34.9).label === '박살 직전' && GRADE(1).stars === 1 && GRADE(0).label === '박살', '체력 등급 경계');
const C = (o) => findCulprit({ kind: 'break', failT: 10, slips: [], holding: [], ...o });
ok(C({ slips: [{ t: 8, p: 1 }], holding: [0] }).who.join() === '1', '2.5초 안에 마지막으로 놓친 사람'); ok(C({ slips: [{ t: 7, p: 1 }], holding: [0] }).who.join() === '0', '오래전에 놓쳤으면 들고 있던 사람');
ok(C({ slips: [{ t: 9.4, p: 1 }, { t: 9.6, p: 0 }] }).who.join() === '0,1', '거의 동시에 놓치면 공동 범인'); ok(C({}).why === 'gravity', '아무도 없으면 중력'); ok(C({ kind: 'giveup', holding: [0, 1] }).why === 'giveup', '포기는 공동 포기'); ok(C({ kind: 'ascend', slips: [{ t: 1, p: 0 }] }).who.join() === '0', '승천은 마지막으로 놓은 사람');

const step = (g, inp, sec, until) => { const ev = []; for (let i = 0; i < sec * 60; i++) { g.step(g.players.map((p, k) => (typeof inp === 'function' ? inp(p, k) : inp) || NONE)); ev.push(...g.drain().map((e) => ({ ...e, at: g.time }))); if (until?.(g, ev)) break; } return ev; };
const bots = (g) => { const b = g.players.map((p, i) => new Bot(g, i, { front: 0 })); return (p, k) => b[k].think(); };
// 흐름과 시간
{ const g = new Game(RAPIER, { players: 2, seed: 3 }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(); const p0 = g.puller; const B = bots(g); let ev = step(g, B, 30, (q) => q.phase === 'spin'); const t0 = g.time; ev = step(g, B, 12, (q) => q.phase === 'reveal'); const reels = ev.filter((e) => e.t === 'reel'); ok(reels.map((e) => e.i).join() === '0,1,2', '릴은 부사→형용사→명사 차례로 멈춘다'); ok(Math.abs(g.time - t0 - 3) < 0.6, '뽑기는 3초쯤', (g.time - t0).toFixed(2));
  const t1 = g.time; step(g, B, 6, (q) => q.phase === 'carry'); ok(Math.abs(g.time - t1 - 2) < 0.5, '등장은 2초쯤', (g.time - t1).toFixed(2)); ok(g.hp === 100, '떨어지며 등장해도 금이 안 간다');
  ev = step(g, B, 200, (q) => q.phase === 'receipt'); ok(g.result.ok, '배달 성공'); ok(g.streak === 1 && g.best === 1, '연속 기록 1'); ok(ev.some((e) => e.t === 'padTick'), '발판 위 3초를 센다');
  // 다시: 새 물건을 손에 쥘 때까지 10초 안
  const t2 = g.time; g.forced = null; const old = g.combo; g.startRound(false); ok(g.puller !== p0, '뽑는 사람은 번갈아'); const B2 = bots(g); step(g, B2, 30, (q) => q.players.some((p) => p.grips)); ok(g.time - t2 < 10, '실패·성공 뒤 10초 안에 다음 물건을 잡는다', (g.time - t2).toFixed(1)); ok(g.combo.noun.id !== old.noun.id && g.combo.adj.id !== old.adj.id, '새로 뽑으면 다른 물건');
  // 포기
  const st = g.streak; ev = step(g, { ...NONE, giveup: true }, 4, (q) => q.phase === 'ending'); ok(g.phase === 'ending' && g.result.kind === 'giveup', '모두 2초 누르면 공동 포기'); ok(g.streak === 0 && st === 1, '실패하면 연속 기록이 끊긴다'); const t3 = g.time; step(g, NONE, 6, (q) => q.phase === 'receipt'); ok(g.time - t3 < 1.5, '포기 뒤 바로 영수증');
  const same = g.combo.name; g.startRound(true); step(g, NONE, 12, (q) => q.phase === 'carry'); ok(g.combo.name === same, '같은 물건 다시', g.combo.name); g.world.free(); }
{ const g = new Game(RAPIER, { players: 2, seed: 3 }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(true); step(g, bots(g), 30, (q) => q.phase === 'carry'); const only = step(g, (p, k) => ({ ...NONE, giveup: k === 0 }), 4, (q) => q.phase === 'ending'); ok(g.phase === 'carry', '한 명만 눌러서는 포기되지 않는다'); void only;
  // 절벽에서 떨어진 사람은 2초 뒤 되돌아온다
  const p = g.players[0]; p.release?.(g); p.body.setTranslation({ x: 28, y: 3, z: -31.65 }, true); const ev = step(g, NONE, 6, (q, e) => e.some((x) => x.t === 'respawn')); const a = ev.find((e) => e.t === 'playerFall'), b = ev.find((e) => e.t === 'respawn'); ok(a && b, '떨어지면 되살아난다'); if (a && b) ok(Math.abs(b.at - a.at - 2) < 0.4, '되살아나기 2초', (b.at - a.at).toFixed(2)); ok(g.phase === 'carry', '사람이 떨어져도 판은 계속된다'); g.world.free(); }
// 같은 행동 → 같은 결과
{ const one = () => { const g = new Game(RAPIER, { players: 2, seed: 11 }); g.forced = makeCombo('very', 'bouncy', 'sloth'); g.startRound(); step(g, bots(g), 45); const c = g.cargo?.root?.body.translation(); const r = [g.phase, g.hp.toFixed(6), c && [c.x, c.y, c.z].map((x) => x.toFixed(6)).join(), g.players.map((p) => p.pos.x.toFixed(6)).join()].join('|'); g.world.free(); return r; }; const a = one(), b = one(); ok(a === b, '같은 입력이면 끝까지 똑같이 움직인다', a + ' / ' + b); }
// 가만히 둔 물건은 저절로 떨거나 깨지지 않는다 (팔딱·둥둥 제외)
for (const j of ['fragile', 'slippery', 'heavy', 'bouncy']) for (const no of NOUNS) { const g = new Game(RAPIER, { players: 1, seed: 2 }); g.forced = makeCombo('crazy', j, no.id); g.startRound(); step(g, bots(g), 20, (q) => q.phase === 'spin'); step(g, NONE, 12, (q) => q.phase === 'carry'); step(g, NONE, 3); if (!g.cargo) { ok(false, `가만히 두면 얌전하다: ${j} ${no.id}`, '혼자 ' + g.result?.kind); g.world.free(); continue; } const q0 = g.cargo.root.body.translation(), x0 = q0.x, y0 = q0.y, z0 = q0.z; let mx = 0; step(g, NONE, 3, (q) => { mx = Math.max(mx, Math.hypot(...['x', 'y', 'z'].map((k) => q.cargo.root.body.linvel()[k]))); }); ok(g.hp === 100 && mx < 0.12, `가만히 두면 얌전하다: ${j} ${no.id}`, `hp ${g.hp} v ${mx.toFixed(3)} ${x0.toFixed(1)},${y0.toFixed(1)},${z0.toFixed(1)}`); g.world.free(); }
// 흔들다리의 빠진 발판: 뛰면 건너고, 안 뛰면 빠져서 매달리고, 매달린 채 뛰면 올라온다
{ const hole = levelHole(), cross = (plan, combo = ['quite', 'heavy', 'sloth']) => { // plan(p, 매달린 뒤 지난 틱) → 지금 점프를 누를까
    const g = new Game(RAPIER, { players: 1, seed: 7, map: 'hill', diff: 1 }); g.stage(makeCombo(...combo)); let hung = -1, over = false; const log = [];
    for (let i = 0; i < 60 * 8 && !over; i++) {
      const p = g.players[0]; if (hung >= 0) hung++;
      g.step([{ ...NONE, grab: true, x: p.grips ? 1 : 0, jump: plan(p, hung) }]);
      for (const e of g.drain()) { if (e.t === 'hole') { hung = 0; log.push('빠짐'); } if (e.t === 'release' && e.why === 'slip') log.push('놓침:' + g.slips.at(-1).how); if (e.t === 'playerFall') { log.push('떨어짐'); over = true; } }
      if (p.grounded && p.pos.x > hole.x1 + 0.1) { log.push(p.grips ? '건넘' : '빈손으로 건넘'); over = true; }
    } g.world.free(); return log.join(' '); };
  const edge = (p) => p.grounded && p.pos.x > hole.x0 - 0.35 && p.pos.x < hole.x0 + 0.1;
  ok(cross(() => false) === '빠짐 놓침:hole 떨어짐', '안 뛰면 구멍에 빠져 매달리다 떨어진다', cross(() => false));
  ok(cross(edge) === '건넘', '구멍 앞에서 뛰면 건넌다', cross(edge));
  for (const wait of [6, 45, 85]) { const r = cross((p, h) => h === wait); ok(r === '빠짐 건넘', `매달린 지 ${(wait / 60).toFixed(1)}초에 뛰면 올라온다`, r); } }
// 부사의 버릇: 언제 날뛰는지가 부사마다 다르고, 예고가 있고, 제대로 다루면 피할 수 있다
{ const run = (adv, act, sec, players = 1, adj = 'heavy', noun = 'fish') => { const g = new Game(RAPIER, { players, seed: 7, map: 'hill', diff: 1 }); g.stage(makeCombo(adv, adj, noun)); const ev = [], tr = []; let t0 = -1;
    for (let i = 0; i < sec * 60; i++) { if (t0 < 0 && g.players.every((p) => p.grips)) t0 = g.time; const t = t0 < 0 ? -1 : g.time - t0; g.step(g.players.map((p, k) => ({ ...NONE, grab: true, ...(t >= 0 ? act(t, k, g, p) : p.grips ? {} : { x: k }) }))); for (const e of g.drain()) ev.push({ ...e, at: g.time - t0 }); const v = g.cargo?.root.body.linvel(); if (t0 >= 0 && v) tr.push({ t, x: g.players[0].pos.x, v: Math.hypot(g.players[0].vel.x, g.players[0].vel.z), c: Math.hypot(v.x, v.y, v.z) }); }
    const slips = g.slips.map((q) => q.how); g.world.free(); return { ev, tr, slips, has: (t) => ev.filter((e) => e.t === t) }; };
  const HABIT = ['launch', 'punch', 'yawn', 'restOn', 'skid'], hold = () => ({});
  // 빠르게: 빨라지고, 멈출 때 더 밀린다
  const walk = (t) => ({ x: t < 0.7 ? -1 : 0 }), q = run('quickly', walk, 3), n0 = run('quite', walk, 3), top = (r) => Math.max(...r.tr.map((o) => o.v)), slide = (r) => r.tr.find((o) => o.t >= 0.7).x - r.tr.at(-1).x;
  ok(top(q) > top(n0) * 1.25, '빠르게: 든 사람의 발이 빨라진다', `${top(q).toFixed(2)} / ${top(n0).toFixed(2)}`); ok(slide(q) > slide(n0) + 0.35, '빠르게: 멈추려 해도 더 밀린다', `${slide(q).toFixed(2)} / ${slide(n0).toFixed(2)}`); ok(q.has('skid').length === 1 && !n0.has('skid').length, '빠르게: 밀릴 때 끼익 한 번');
  { const g = new Game(RAPIER, { players: 1, seed: 7, map: 'snow', diff: 1 }); g.stage(makeCombo('quickly', 'heavy', 'fish')); step(g, { ...NONE, grab: true }, 2, (q) => q.players[0].grips); const p = g.players[0], push = (wind) => { p.body.setLinvel({ x: 2.4, y: 0, z: 0 }, true); for (let i = 0; i < 6; i++) { if (wind) p.blown = 0.2; g.step([{ ...NONE, grab: true }]); } return p.vel.x; }; const w = push(true); step(g, { ...NONE, grab: true }, 1); const n = push(false); ok(p.blown === 0 && w < n - 0.4, '빠르게: 바람에 밀릴 때는 더 미끄러지지 않는다', `${w.toFixed(2)} / ${n.toFixed(2)}`); g.world.free(); }
  // 힘차게: 마지막 손이 떨어질 때만 날아간다
  const L2 = run('vigorously', (t, k) => ({ grab: t < (k ? 1 : 2) }), 4, 2), after = (r, t, d) => Math.max(...r.tr.filter((o) => o.t > t && o.t < t + d).map((o) => o.c)); ok(L2.has('launch').length === 1 && L2.has('launch')[0].at > 1.95, '힘차게: 한 명이 잡고 있으면 안 날아가고, 마지막 손이 떨어지면 날아간다', JSON.stringify(L2.has('launch').map((e) => e.at)));
  const L0 = run('quite', (t) => ({ grab: t < 1 }), 2); ok(after(L2, 2, 0.3) > 4 && after(L0, 1, 0.3) < 3.5, '힘차게: 놓으면 던진 것처럼 빠르다', `${after(L2, 2, 0.3).toFixed(1)} / ${after(L0, 1, 0.3).toFixed(1)}`);
  // 거세게: 든 채 뛰었다 내려앉으면 주먹. 살살 들고 있으면 조용하다
  const hop = (t) => ({ jump: (t > 1 && t < 1.1) }), P = run('fiercely', hop, 3), P0 = run('fiercely', hold, 3); ok(P.has('punch').length >= 1 && P.has('punch')[0].hits.length === 1, '거세게: 쿵 하면 주먹이 나와 둘레 사람을 친다', P.has('punch').length); ok(!P0.has('punch').length, '거세게: 살살 들고 있으면 주먹이 안 나온다'); ok(P.has('punch').every((e, i, l) => !i || e.at - l[i - 1].at > 0.85), '거세게: 잇달아 나와도 0.9초는 쉰다');
  const PF = run('fiercely', hold, 14, 1, 'flopping'), gap = PF.has('punch'); ok(gap.length >= 1 && gap.length <= PF.has('flop').length / 2 + 1, '거세게: 팔딱이면 두 번에 한 번', `${gap.length}/${PF.has('flop').length}`);
  // 느긋하게: 하품 → 1초 뒤 쉰다. 기다리면 괜찮고, 당기면 놓치고, 뛰면 깬다
  const R = run('leisurely', hold, 9.5), y = R.has('yawn')[0], on = R.has('restOn')[0], off = R.has('restOff')[0]; ok(y && on && on.at - y.at > 0.9, '느긋하게: 쉬기 1초 전에 하품으로 알린다', on && (on.at - y.at).toFixed(2)); ok(off && !off.woke && Math.abs(off.at - on.at - 2.4) < 0.1 && !R.slips.length, '느긋하게: 기다려 주면 2.4초 뒤 다시 간다', off && (off.at - on.at).toFixed(2));
  const D = run('leisurely', (t, k, g) => ({ x: g.manner.on > 0 ? -1 : 0 }), 9); ok(D.slips[0] === 'rest', '느긋하게: 쉬는데 당기면 손이 빠진다', D.slips.join());
  const W = run('leisurely', (t, k, g) => ({ jump: g.manner.on > 0 && g.manner.on < 2 }), 8), wo = W.has('restOff')[0]; ok(wo?.woke && !W.slips.length, '느긋하게: 뛰면 깬다');
  const Y = run('leisurely', (t, k, g) => ({ jump: g.manner.warn && !(g.manner.on > 0) && g.manner.sleepy > 0.9 }), 8); ok(Y.has('yawn').length && !Y.has('restOn').length && Y.has('restOff')[0]?.woke, '느긋하게: 하품할 때 뛰면 잠을 쫓는다');
  // 서로 겹치지 않는다: 같은 행동을 해도 제 버릇만 나온다
  const mix = (t) => ({ x: t > 0.5 && t < 1.1 ? -1 : 0, jump: t > 2.2 && t < 2.3, grab: t < 6.4 }), own = { quickly: ['skid'], vigorously: ['launch'], fiercely: ['punch'], leisurely: ['yawn', 'restOn'], quite: [], crazy: [] };
  for (const a in own) { const r = run(a, mix, 8), got = HABIT.filter((h) => r.has(h).length); ok(got.join() === HABIT.filter((h) => own[a].includes(h)).join(), `${ADVERBS.find((w) => w.id === a).ko}: 제 버릇만 나온다`, got.join()); } }
function levelHole() { const g = new Game(RAPIER, { players: 1, seed: 1, map: 'hill', diff: 1 }), b = g.bridge, q = b.planks.find((k) => k.gone); const r = { x0: q.x - b.pitch / 2, x1: q.x + b.pitch / 2 }; g.world.free(); return r; }
// 영수증: 어떻게 놓쳤는지 한마디로 적힌다
{ const names = ['가', '나'], T = (how, solo) => culpritText({ solo, kind: 'break', culprit: C({ slips: [{ t: 9, p: 1, how }] }) }, names).join('/');
  ok(T('hole', false) === '나/구멍에서 안 뛰었어', '구멍 때문이면 그렇게 적는다', T('hole', false)); ok(T('release', true) === '너/그냥 손을 놨어', '스스로 놓았으면 그렇게 적는다', T('release', true));
  const all = ['hole', 'arm', 'wet', 'flop', 'release', 'knock', 'fell', 'flat', 'punch', 'rest'].map((h) => T(h, true)); ok(new Set(all).size === 10, '까닭마다 말이 다르다', all.join(' ')); }

// 망한 뒤 연기: 범인은 움츠리고, 다른 사람은 범인을 콕 집는다. 떨어진 사람도 빠지지 않는다
{ const act = (setup, sec = 1.6, players = 2) => { const g = new Game(RAPIER, { players, seed: 5, map: 'hill', diff: 1 }); g.stage(makeCombo('quite', 'heavy', 'sloth')); step(g, { ...NONE, grab: true }, 0.8); setup(g); const ev = step(g, { ...NONE, x: 1, grab: true }, sec); return { g, ev, acts: g.players.map((p) => p.act).join() }; };
  const smash = (g, who) => { for (const i of who) g.release(g.players[i], 'slip', 'arm'); g._damage(500, g.cargo.center(V3()), null); }, V3 = () => new Vector3();
  { const { g, ev, acts } = act((g) => smash(g, [1])); ok(acts === 'point,sorry', '놓친 사람은 움츠리고 다른 사람이 가리킨다', acts); ok(g.players[0].to === 1, '가리키는 쪽은 범인이다'); ok(ev.filter((e) => e.t === 'poke' && e.p === 1).length >= 1, '범인의 볼을 콕 찌른다');
    const e2 = step(g, NONE, 3, (q) => q.phase === 'receipt'); ok(g.phase === 'receipt' && g.phaseT < 0.1, '연기가 끝나면 영수증이 나온다', g.phase); void e2; const at = g.players.map((p) => p.pos.clone()); step(g, { ...NONE, x: 1, z: 1 }, 1); ok(g.players.every((p, i) => p.pos.distanceTo(at[i]) < 0.6), '연기 중에는 조작이 먹지 않는다');
    g.startRound(false); ok(g.players.every((p) => !p.act && !p.float) && !g.scene, '새 판이 시작되면 연기가 끝난다'); g.world.free(); }
  { const { g, acts } = act((g) => smash(g, [0, 1])); ok(acts === 'point,point' && g.players[0].to === 1 && g.players[1].to === 0, '공동 범인은 서로를 가리킨다', acts); g.world.free(); }
  { const { g, acts } = act((g) => { smash(g, []); }); ok(acts === 'point,point', '둘 다 들고 있었으면 서로를 가리킨다', acts); g.world.free(); }
  { const { g, acts } = act((g) => { for (const p of g.players) g.release(p, 'release'); g.slips.length = 0; g._damage(500, g.cargo.center(V3()), null); }); ok(acts === 'shrug,shrug', '중력 탓이면 둘 다 어깨를 으쓱한다', acts); g.world.free(); }
  { const { g, acts } = act((g) => smash(g, [0]), 1.6, 1); ok(acts === 'sorry', '혼자면 스스로 움츠린다', acts); g.world.free(); }
  const off = (g, i) => { const b = g.players[i].body, t = b.translation(); b.setTranslation({ x: t.x, y: t.y - 3, z: t.z + 3 }, true); };
  { const { g, acts } = act((g) => { g.release(g.players[1], 'slip', 'arm'); off(g, 1); step(g, { ...NONE, grab: true }, 0.2); g._damage(500, g.cargo.center(V3()), null); }); const [a, b] = g.players; ok(acts === 'point,sorry' && a.pos.distanceTo(b.pos) < 3.2, '떨어진 범인도 옆자리로 끼어든다', acts + ' ' + a.pos.distanceTo(b.pos).toFixed(1)); g.world.free(); }
  { const { g, ev, acts } = act((g) => { g.release(g.players[0], 'slip', 'arm'); off(g, 0); off(g, 1); step(g, NONE, 0.2); g.slips.length = 1; for (const p of g.cargo.parts) { const t = p.body.translation(); p.body.setTranslation({ x: t.x, y: t.y - 2.5, z: t.z + 3 }, true); } }, 3.2); ok(acts === 'sorry,point' && g.players.every((p) => p.float) && ev.filter((e) => e.t === 'surface').length === 2, '다 같이 떨어지면 떨어진 자리에서 머리를 내민다', acts); g.world.free(); } }

// 떨어진 사람은 물건이 있는 구간에서 되살아난다 (앞질러 갔어도, 뒤처졌어도, 새 판이어도)
{ const back = (map, cargoAt, fallAt, before) => { const g = new Game(RAPIER, { players: 2, seed: 5, map, diff: 1 }); before?.(g); g.stage(makeCombo('slightly', 'heavy', 'sloth')); step(g, NONE, 0.3);
    const lv = g.lv, put = (s) => lv.at(s, {}), c = put(cargoAt), t0 = g.cargo.root.body.translation(); for (const p of g.cargo.parts) { const t = p.body.translation(); p.body.setTranslation({ x: t.x - t0.x + c.x, y: t.y - t0.y + c.y + 1.4, z: t.z - t0.z + c.z }, true); }
    const p = g.players[0], f = put(fallAt); p.teleport({ x: f.x, y: f.y + 0.1, z: f.z, yaw: 0 }); step(g, NONE, 0.5); p.body.setTranslation({ x: f.x - f.tz * 7, y: f.y - 6, z: f.z + f.tx * 7 }, true); const ev = step(g, NONE, 4, (q, e) => e.some((k) => k.t === 'respawn')); const r = { ok: ev.some((e) => e.t === 'respawn'), at: lv.section(lv.project(p.pos.x, p.pos.z).s), cargo: lv.section(g.cargoS), gap: +Math.hypot(p.pos.x - g.cargo.root.body.translation().x, p.pos.z - g.cargo.root.body.translation().z).toFixed(2), high: +(p.pos.y - 0.9 - lv.project(p.pos.x, p.pos.z).y).toFixed(2) }; g.world.free(); return r; };
  const L = new Game(RAPIER, { players: 1, seed: 1, map: 'hill', diff: 1 }).lv, mid = (i) => (L.secS[i] + (L.secS[i + 1] ?? L.len)) / 2;
  const a = back('hill', mid(1), mid(4)); ok(a.ok && a.at === 1 && a.cargo === 1, '앞질러 가다 떨어지면 물건이 있는 구간으로 돌아온다', JSON.stringify(a));
  const b = back('hill', mid(4), mid(2)); ok(b.ok && b.at === 4 && b.cargo === 4, '뒤처져 떨어지면 물건이 있는 구간에서 만난다', JSON.stringify(b));
  const c = back('hill', mid(1), mid(1), (g) => { for (const p of g.players) p.checkpoint = 4; }); ok(c.ok && c.at === 1, '지난 판에 멀리 갔어도 새 판에서는 물건 곁으로 돌아온다', JSON.stringify(c));
  for (const map of ['hill', 'snow', 'neon', 'canyon']) { const lv = new Game(RAPIER, { players: 1, seed: 1, map, diff: 1 }).lv, L2 = lv.respawn.map((r) => lv.project(r.x, r.z).s); const R = L2.slice(1).map((s) => back(map, s + 0.2, s + 0.2)); ok(R.every((r) => r.ok && r.gap > 0.9 && r.high < 1.2), `${map}: 되살아날 자리에 물건이 있으면 비켜서 나온다`, JSON.stringify(R)); } }

// 처진 친구는 비눗방울이 데려온다 (sim/together.js)
{ const mk = (map, s, side, players = 2) => { const g = new Game(RAPIER, { players, seed: 5, map, diff: 1 }); g.stage(makeCombo('slightly', 'heavy', 'sloth')); step(g, NONE, 0.1); const at = (q) => g.lv.at(q, {}), c = at(s), t0 = g.cargo.root.body.translation();
    for (const p of g.cargo.parts) { const t = p.body.translation(); p.body.setTranslation({ x: t.x - t0.x + c.x, y: t.y - t0.y + c.y + 1.2, z: t.z - t0.z + c.z }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); }
    [at(s - 1.6), at(s + side)].forEach((a, i) => g.players[i]?.teleport({ x: a.x, y: a.y + 0.1, z: a.z, yaw: 0 })); return g; };
  const has = (ev, t) => ev.filter((e) => e.t === t).length;
  { const g = mk('hill', 40, -18), [a, b] = g.players, ev = step(g, NONE, 8, (q, e) => has(e, 'bubblePop')); ok(g.together.lead === 0, '물건 곁에 있는 사람이 앞장선다', g.together.lead); ok(has(ev, 'bubble') === 1 && has(ev, 'bubblePop') === 1, '멀리 처지면 비눗방울이 데려온다', ev.map((e) => e.t).join());
    const t = ev.find((e) => e.t === 'bubble').at, t2 = ev.find((e) => e.t === 'bubblePop').at; ok(t2 - t < 4, '4초 안에 도착한다', (t2 - t).toFixed(1)); step(g, NONE, 0.8); ok(b.state === 'walk' && b.grounded && b.pos.distanceTo(a.pos) < 5, '친구 곁에 두 발로 내려선다', b.state + ' ' + b.pos.distanceTo(a.pos).toFixed(1)); ok(!has(ev, 'release') && b.slips === 0 && g.hp === 100, '방울을 타도 놓친 횟수나 물건에는 영향이 없다');
    const y = b.pos.y; let top = 0; step(g, (p) => ({ ...NONE, jump: p === b }), 0.9, () => { top = Math.max(top, b.pos.y - y); return false; }); ok(top > 0.6 && top < 1.6, '내리고 나면 평소처럼 뛴다', top.toFixed(2)); ok(g.together.rides.join() === '0,1', '몇 번 실려 왔는지 센다'); g.startRound(true); ok(g.together.rides.join() === '0,0', '새 판에서는 다시 센다'); g.world.free(); }
  { const g = mk('hill', 40, -7), ev = step(g, NONE, 5); ok(!has(ev, 'bubble'), '조금 떨어진 것으로는 데려오지 않는다'); g.world.free(); }
  { const g = mk('hill', 40, 0, 1); const a = g.lv.at(8, {}); g.players[0].teleport({ x: a.x, y: a.y + 0.1, z: a.z, yaw: 0 }); const ev = step(g, NONE, 5); ok(!has(ev, 'bubble'), '혼자일 때는 방울이 없다'); g.world.free(); }
  { const g = mk('hill', 40, -18), b = g.players[1]; step(g, NONE, 5, (q, e) => has(e, 'bubble')); step(g, NONE, 0.7); const ev = step(g, (p) => ({ ...NONE, jump: p === b }), 0.2); ok(has(ev, 'bubblePop') === 1 && b.state === 'walk', '방울 안에서 뛰면 그 자리에서 터진다'); g.world.free(); }
  { const g = mk('hill', 40, -18), b = g.players[1]; step(g, NONE, 5, (q, e) => has(e, 'bubble')); step(g, NONE, 0.05); step(g, (p) => ({ ...NONE, jump: p === b }), 0.15); const ev = step(g, NONE, 0.4); ok(has(ev, 'bubblePop') === 1, '담기자마자 누른 뜀도 버리지 않고 터뜨린다', b.state); g.world.free(); }
  { const g = mk('hill', 36, 0), [a, b] = g.players, put = (p, s) => { const q = g.lv.at(s, {}); p.pos.set(q.x, q.y + 0.9, q.z); p.s = s; }; let bend = null; for (let s = 10; s < g.lv.len - 10 && !bend; s += 1) { put(a, s); put(b, s + 8); if (8 - a.pos.distanceTo(b.pos) > 1.2) bend = s; }
    ok(bend !== null && g.together.gap(a, b) > 9, '모퉁이를 사이에 두면 더 멀리 떨어진 것으로 친다', `${bend} ${g.together.gap(a, b).toFixed(1)}`); g.world.free(); }
  { const g = mk('hill', 40, -18), [a, b] = g.players; g.together._spot = () => null; const ev = step(g, NONE, 9); ok(!has(ev, 'bubblePop') && b.state === 'bubble' && Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 1.5 && b.pos.y > a.pos.y + 1.2, '디딜 자리가 없으면 친구 머리 위에서 기다린다', b.pos.distanceTo(a.pos).toFixed(1));
    g._damage(500, g.cargo.center(new Vector3()), null); step(g, NONE, 0.5); ok(b.state !== 'bubble' && !b.bub, '판이 끝나면 방울도 터진다', b.state); g.world.free(); }
  { const L = new Game(RAPIER, { players: 1, seed: 1, map: 'hill', diff: 1 }).lv, S = [...L.secS, L.len], i = S.slice(1).reduce((m, q, k) => (q - S[k] > S[m + 1] - S[m] ? k : m), 0); // 제일 긴 구간의 끝에 친구가 있을 때
    const g = mk('hill', S[i + 1] - 1, -20), b = g.players[1], t = b.body.translation(); b.body.setTranslation({ x: t.x, y: t.y - 8, z: t.z }, true); const ev = step(g, NONE, 6, (q, e) => has(e, 'bubblePop')), r = ev.find((e) => e.t === 'respawn'), u = ev.find((e) => e.t === 'bubble'); ok(r && u && u.at - r.at < 0.05, '되살아난 자리에서 친구가 멀면 바로 방울을 탄다', ev.map((e) => e.t).join()); g.world.free(); }
  for (const map of ['hill', 'snow', 'neon', 'canyon']) { const L = new Game(RAPIER, { players: 1, seed: 1, map, diff: 1 }).lv, R = L.secS.slice(1, 4).map((q) => { const g = mk(map, q + 0.4, -16), ev = step(g, NONE, 8, (x, e) => has(e, 'bubblePop')); step(g, NONE, 0.5); const r = has(ev, 'bubblePop') === 1 && g.players[1].state !== 'gone' && g.players[1].pos.distanceTo(g.players[0].pos) < 6; g.world.free(); return r; }); ok(R.every(Boolean), `${map}: 구간마다 처진 친구가 돌아온다`, R.join()); } }

// 맵과 난이도
{ const { MAPS, levelOf, DIFFS } = await import('../src/sim/level.js'); const ids = MAPS.map((m) => m.id); ok(ids.length === 4 && DIFFS.length === 4, '맵 넷, 난이도 넷');
  for (const id of ids) { const L = levelOf(id); ok(L.sections.length >= 5 && new Set(L.sections).size === L.sections.length, id + ': 구간 이름이 서로 다르다');
    // 가만히 선 장애물 앞에서 같은 입력 → 같은 결과, 난이도마다 만들어진다
    for (let d = 0; d < 4; d++) { const one = () => { const g = new Game(RAPIER, { players: 1, seed: 9, map: id, diff: d }); g.forced = makeCombo('quite', 'fragile', 'cake'); g.startRound(true); step(g, bots(g), 32); const c = g.cargo?.root?.body.translation(); const r = JSON.stringify([g.phase, g.hp.toFixed(5), c && [c.x, c.y, c.z].map((v) => v.toFixed(5)), g.players[0].pos.x.toFixed(5)]); g.world.free(); return r; }; const a = one(); ok(a === one(), `${id} ${DIFFS[d].name}: 같은 행동이면 같은 결과`, a); } }
  // 지나가는 것(눈덩이·오토바이)은 매번 끝까지 가고, 올 때마다 다시 부딪힌다
  for (const id of ['snow', 'neon']) { const g = new Game(RAPIER, { players: 1, seed: 1, map: id, diff: 1 }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(true); step(g, bots(g), 20, (q) => q.phase === 'carry'); const near = new Set();
    for (let i = 0; i < 60 * 24; i++) { g.step([NONE]); for (const e of g.drain()) if (e.t === 'crossStart') near.add(e.kind + Math.round(g.time * 10)); }
    ok(near.size >= 8, id + ': 지나가는 것이 되풀이해서 온다', near.size); g.world.free(); }
  // 순한맛: 난간과 구조 풍선, 다른 맛에는 없다
  { const drop = (d) => { const g = new Game(RAPIER, { players: 1, seed: 1, map: 'canyon', diff: d }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(true); step(g, bots(g), 20, (q) => q.phase === 'carry'); step(g, bots(g), 6); g.players[0].release?.(g); g.cargo.root.body.setTranslation({ x: 60, y: -30, z: 60 }, true); const ev = step(g, NONE, 3); const r = [ev.some((e) => e.t === 'rescue'), ev.some((e) => e.t === 'fail')]; g.world.free(); return r; }; const a = drop(0), b = drop(1); ok(a[0] && !a[1], '순한맛은 떨어진 물건을 한 번 건져 준다', a); ok(!b[0] && b[1], '보통맛은 떨어지면 끝', b); }
  // 순한맛 차단봉: 곤돌라·승강기가 가 버린 정류장 끝으로 계속 밀어도 떨어지지 않는다
  for (const [id, z] of [['snow', 0], ['neon', 0]]) { void z; const push = (d) => { const g = new Game(RAPIER, { players: 1, seed: 1, map: id, diff: d }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(true); step(g, bots(g), 20, (q) => q.phase === 'carry'); const r = g.ride, p = g.players[0], [hu] = r.c.half; r.st = 'go'; r.t = 0; for (let i = 0; i < 30; i++) g.step([NONE]); p.release?.(g); p.body.setTranslation({ x: r.c.a[0] - hu - 1.2, y: r.c.a[1] + 1, z: r.c.a[2] }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); let fell = false; for (let i = 0; i < 90; i++) { r.st = 'B'; g.step([{ ...NONE, x: 1, z: 0 }]); for (const e of g.drain()) if (e.t === 'playerFall') fell = true; if (p.pos.y < r.c.a[1] - 1) fell = true; } const n = r.bars.length; g.world.free(); return [fell, n]; };
    const a = push(0), b = push(1); ok(!a[0] && a[1] === 4 && b[0] && b[1] === 0, id + ': 순한맛만 차단봉이 막아 준다', [a, b].join(' / ')); }
  // 난이도가 오를수록 물건이 더 다친다
  { let last = 0; for (let d = 0; d < 4; d++) { ok(DIFFS[d].dmg > last, DIFFS[d].name + ': 충격이 더 세다'); last = DIFFS[d].dmg; } }
  // 무너지는 돌판: 머리 위로 들고 지나가는 물건 때문에는 금이 가지 않는다
  { const g = new Game(RAPIER, { players: 1, seed: 1, map: 'canyon', diff: 1 }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(true); step(g, bots(g), 20, (q) => q.phase === 'carry'); const c = g.crumble, it = c.items.find((i) => !i.solid); g.holders = 1; g.dragging = false; const q = g.cargo.root.body; q.setTranslation({ x: it.x, y: c.c.y + 1.2, z: it.z }, true); c.step(1 / 60, g); ok(it.st === 'ok', '들고 지나가면 돌판이 멀쩡하다'); g.dragging = true; c.step(1 / 60, g); ok(it.st === 'crack', '끌고 지나가면 금이 간다'); g.world.free(); } }
console.log(bad ? `규칙 ${n}개 중 ${bad}개 어긋남` : `규칙 ${n}개 모두 통과`); process.exit(bad ? 1 : 0);
