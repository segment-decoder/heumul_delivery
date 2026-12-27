// 기획서 규칙이 코드에서도 지켜지는지 확인한다.  node tools/test-rules.mjs
import RAPIER from '../vendor/rapier.js';
import { Game } from '../src/sim/game.js';
import { Bot } from '../src/sim/bot.js';
import { allCombos, drawCombo, makeCombo, fits, ADVERBS, ADJECTIVES, NOUNS } from '../src/sim/words.js';
import { findCulprit, loyalOf, GRADE } from '../src/sim/culprit.js';
import { SPAN } from '../src/sim/cause.js';
import { culpritText } from '../src/ui/lines.js';
import { Vector3 } from '../src/sim/mathx.js';
await RAPIER.init(); let bad = 0, n = 0; const ok = (c, m, x = '') => { n++; if (!c) { bad++; console.log('  ✗', m, x); } else if (process.env.V) console.log('  ✓', m); };
const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NONE = { x: 0, z: 0, jump: false, grab: false };

// 단어
ok(allCombos().length === 396, '조합은 396가지', allCombos().length); ok(allCombos().filter((c) => c.rare).length === 24, '희귀 조합은 24가지', allCombos().filter((c) => c.rare).length);
ok(ADVERBS.every((a) => Object.keys(a).every((k) => ['id', 'ko', 's', 'only'].includes(k))), '부사는 형용사의 세기만 바꾼다. 따로 하는 짓이 없다');
ok(new Set(ADVERBS.map((a) => a.s)).size === ADVERBS.length && ADVERBS.every((a, i) => !i || a.s > ADVERBS[i - 1].s), '부사마다 세기가 모두 다르고, 약한 것부터 적혀 있다');
{ const has = (a, j) => allCombos().some((c) => c.adv.id === a && c.adj.id === j); ok(has('fiercely', 'bouncy') && has('vigorously', 'flopping') && !has('fiercely', 'heavy') && !has('vigorously', 'fragile') && !has('fiercely', 'sticky'), '움직임을 꾸미는 부사는 움직이는 형용사에만 붙는다'); }
{ const r = rng(5), cnt = {}, N = 36000; let prev = null, rep = 0, odd = 0; for (let i = 0; i < N; i++) { const c = drawCombo(r, prev); if (prev && (c.adj.id === prev.adj.id || c.noun.id === prev.noun.id)) rep++; if (!fits(c.adv, c.adj)) odd++; for (const w of [c.adv.id, c.adj.id, c.noun.id]) cnt[w] = (cnt[w] || 0) + 1; prev = c; }
  ok(rep === 0, '직전 판의 형용사·명사는 바로 안 나온다', rep); for (const [L, k] of [[ADJECTIVES, ADJECTIVES.length], [NOUNS, NOUNS.length]]) for (const w of L) ok(Math.abs(cnt[w.id] / N - 1 / k) < 0.012, '확률이 고르다 ' + w.ko, cnt[w.id] / N);
  ok(odd === 0, '말이 안 되는 이름은 안 나온다', odd); ok(ADVERBS.every((a) => { const want = ADJECTIVES.reduce((s, j) => s + (fits(a, j) ? 1 / ADVERBS.filter((b) => fits(b, j)).length : 0), 0) / ADJECTIVES.length; return Math.abs(cnt[a.id] / N - want) < 0.012; }), '부사는 그 형용사에 맞는 것 중에서 고르게 나온다'); }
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
// 가만히 둔 물건은 저절로 떨거나 깨지지 않는다 (팔딱거리는·떠오르는 제외)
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
// 내려놓기: 멈춰서 놓으면 살살, 움직이다 놓으면 툭. 일부러 내려놓은 것은 놓친 횟수에 안 센다
{ const W = Math.PI, hold = (adv, adj, noun, players, act, sec = 2.2) => { const g = new Game(RAPIER, { players, seed: 7, map: 'canyon', diff: 1 }); g.forced = makeCombo(adv, adj, noun); g.startRound(); g.players.forEach((p, i) => p.teleport({ x: 0, y: 12, z: 6.2 + (i ? -2.3 : 2.3), yaw: i ? 0 : W })); g.pullLever(g.forced); let t = -1; const ev = [], T0 = 1;
    for (let i = 0; i < 1500 && t < T0 + sec; i++) { const c = g.cargo?.root.body.worldCom(); if (t >= 0 || (g.phase === 'carry' && g.players.every((p) => p.grips))) t = t < 0 ? 0 : t + 1 / 60;
      g.step(g.players.map((p, k) => { if (g.phase !== 'carry') return NONE; if (t >= T0) return { ...NONE, ...act(t - T0, k, g, p) }; const dx = c.x - p.pos.x, dz = c.z - p.pos.z, d = Math.hypot(dx, dz) || 1; return { ...NONE, grab: true, ...(p.grips ? { ...act(t - T0, k, g, p), grab: true } : { x: dx / d, z: dz / d }) }; })); for (const e of g.drain()) if (t >= T0) ev.push({ ...e, at: t - T0 }); }
    const r = { hp: g.hp, n: g.players.map((p) => p.slips), how: g.slips.map((q) => q.how), up: g.cargo ? g.cargo.up(new Vector3()).y : 0, held: g.players.map((p) => !!p.grips), has: (k) => ev.filter((e) => e.t === k), end: g.phase }; g.world.free(); return r; };
  const off = () => ({}), S = hold('quite', 'fragile', 'cake', 1, off); ok(S.hp === 100 && S.up > 0.99 && S.has('put').length === 1, '혼자 멈춰서 놓으면 금이 안 가고 똑바로 선다', [S.hp, S.up]); ok(S.has('put')[0]?.at < 0.75, '살살 내려놓는 데 0.75초를 안 넘는다', S.has('put')[0]?.at); ok(S.n[0] === 0 && S.how.join() === 'put', '살살 내려놓은 것은 놓친 횟수가 아니다', S.n.join());
  const D = hold('crazy', 'fragile', 'glass', 2, off); ok(D.hp === 100 && D.has('put')[0]?.who.join() === '0,1', '둘이 같이 놓으면 같이 살살 내려놓는다', D.hp);
  const late = hold('crazy', 'fragile', 'glass', 2, (t, k) => ({ grab: k === 1 && t < 0.12 })); ok(late.hp === 100 && late.has('put')[0]?.who.length === 2, '0.12초쯤 어긋나도 같이 놓은 것으로 친다', late.hp);
  const one = hold('quite', 'fragile', 'cake', 2, (t, k) => ({ grab: k === 1 }), 0.8); ok(!one.held[0] && one.held[1] && one.n.join() === '0,0' && !one.has('put').length, '한 명만 떼면 그 사람 손만 빠지고 놓친 횟수는 그대로', one.n.join());
  const walk = hold('quite', 'fragile', 'cake', 1, () => ({ z: -1 })); ok(walk.hp < 95 && !walk.has('put').length && walk.n[0] === 1, '걸으면서 놓으면 툭 떨어져 금이 가고 놓친 횟수에 센다', walk.hp);
  const both = hold('quite', 'heavy', 'cake', 2, () => ({ z: -1 })); ok(both.n.join() === '1,1', '둘이 걷다가 같이 놓으면 둘 다 센다', both.n.join());
  const stop = hold('quite', 'fragile', 'cake', 1, (t) => (t < 0 ? { z: -1 } : {})); ok(stop.hp === 100 && stop.has('put').length === 1, '걷는 키와 잡기 키를 같이 떼면 살살', stop.hp);
  const early = hold('quite', 'fragile', 'cake', 1, (t) => (t < 0.09 ? { z: -1 } : {})); ok(early.hp === 100 && early.has('put').length === 1, '걷다가 잡기 키를 0.09초 먼저 떼도 멈추면 살살', early.hp);
  const jump = hold('quite', 'fragile', 'glass', 1, (t) => ({ jump: t > -0.1 && t < 0 })); ok(jump.hp < 90 && !jump.has('put').length, '뛰면서 놓으면 툭', jump.hp);
  const again = hold('quite', 'fragile', 'cake', 1, (t) => ({ grab: t > 0.15 }), 1.2); ok(again.held[0] && !again.has('put').length && !again.has('release').length, '내리다 말고 다시 쥐면 도로 든다');
  const up = hold('crazy', 'floaty', 'sloth', 1, off, 1); ok(!up.has('put').length && !up.held[0], '떠오르는 것은 내려놓을 수 없다');
  ok(culpritText({ solo: true, kind: 'break', culprit: C({ slips: [{ t: 9, p: 0, how: 'put' }] }) }, ['가']).join('/') === '너/하필 거기 내려놨어', '내려놓은 자리에서 망하면 그렇게 적는다'); }
function levelHole() { const g = new Game(RAPIER, { players: 1, seed: 1, map: 'hill', diff: 1 }), b = g.bridge, q = b.planks.find((k) => k.gone); const r = { x0: q.x - b.pitch / 2, x1: q.x + b.pitch / 2 }; g.world.free(); return r; }
// 영수증: 어떻게 놓쳤는지 한마디로 적힌다
{ const names = ['가', '나'], T = (how, solo) => culpritText({ solo, kind: 'break', culprit: C({ slips: [{ t: 9, p: 1, how }] }) }, names).join('/');
  ok(T('hole', false) === '나/구멍에서 안 뛰었어', '구멍 때문이면 그렇게 적는다', T('hole', false)); ok(T('release', true) === '너/그냥 손을 놨어', '스스로 놓았으면 그렇게 적는다', T('release', true));
  const all = ['hole', 'arm', 'wet', 'flop', 'release', 'knock', 'fell', 'flat'].map((h) => T(h, true)); ok(new Set(all).size === 8, '까닭마다 말이 다르다', all.join(' ')); }

// 억울하지 않은 범인: 무엇에 떠밀렸는지 적고, 물건을 길 밖으로 데리고 나간 사람을 고른다 (sim/cause.js)
{ const names = ['가', '나'], F = (o) => { const r = { kind: 'fall', failT: 10, slips: [], holding: [], offs: [], ...o }, c = findCulprit(r); return { c, text: culpritText({ kind: r.kind, solo: o.solo, culprit: c }, names).join('/'), loyal: loyalOf({ ...r, culprit: c, players: o.solo ? 1 : 2 }).map((l) => l.p + l.how).join() }; }, off = (p, t, by) => ({ p, t, by, held: true }), S = (p, t, how, by) => ({ p, t, how, by });
  const a = F({ offs: [off(0, 8.6, 'wind')], slips: [S(1, 9.4, 'arm')], holding: [0] }); ok(a.text === '가/칼바람에 날아갔어' && a.loyal === '1arm', '바람에 날려 간 사람이 범인이고, 끌려가다 팔이 끊어진 친구는 의리상', `${a.text} ${a.loyal}`);
  const b = F({ offs: [off(1, 9.1, 'self')], slips: [S(0, 8.9, 'fell', 'self')], holding: [1] }); ok(b.text === '나/길 밖으로 걸어 나갔어', '먼저 떨어진 친구보다 물건을 들고 걸어 나간 사람이 범인', b.text);
  const d = F({ offs: [off(0, 9.2, 'drag')], slips: [S(1, 8.8, 'wet')], holding: [0] }); ok(d.text === '나/손이 미끄러졌어' && d.loyal === '0held', '물건에 끌려 떨어진 사람은 범인이 아니다', `${d.text} ${d.loyal}`);
  const e = F({ offs: [off(0, 7.3, 'self')], slips: [S(0, 7.9, 'fell', 'self'), S(1, 9.7, 'arm')] }); ok(e.text === '나/팔이 끝까지 늘어났어', '한참 전에 떨어진 사람 탓으로 돌리지 않는다', e.text);
  const f = F({ offs: [off(0, 9.2, 'self'), off(1, 9.3, 'sand')], holding: [0, 1] }); ok(f.text === '가, 나/둘 다 모래에 쓸려 갔어' && !f.loyal, '거의 같이 빠졌으면 공동이고, 떠민 것이 있으면 그 이름을 적는다', f.text);
  const h = F({ kind: 'break', by: 'bike', slips: [S(0, 9, 'arm')], holding: [1] }); ok(h.text === '나/오토바이를 못 피했어', '들고 있는 물건을 오토바이가 깼으면 그때 들고 있던 사람', h.text);
  ok(F({ by: 'ball' }).text === '중력/두고 간 사이 눈덩이가 치고 갔어' && F({}).text === '중력/아무도 안 잡고 있었어', '아무도 안 잡았어도 무엇이 가져갔는지 적는다'); ok(F({ slips: [S(0, 9.8, 'fell', 'drag'), S(1, 9.7, 'arm')] }).text === '가, 나/물건에 같이 끌려갔어', '둘 다 끌려가다 놓쳤으면 손을 놓은 게 아니라고 적는다');
  const L = (o) => F({ offs: [off(0, 8.6, 'wind'), ...(o.o || [])], slips: o.s || [], holding: o.h || [0, 1] }).loyal; ok(L({ o: [off(1, 9.2, 'drag')] }) === '1held' && L({ o: [off(1, 9.2, 'self')] }) === '1follow', '끌려간 것과 따라 걸어 나간 것은 다르게 적는다');
  ok(!L({ o: [off(1, 9.2, 'wind')] }) && !L({ s: [S(1, 8.7, 'arm')], h: [0] }) && !L({ s: [S(1, 9.3, 'release')], h: [0] }), '자기도 떠밀렸거나, 동시에 놓쳤거나, 제 손으로 놓았으면 의리상은 없다');
  const g8 = F({ kind: 'break', slips: [S(0, 9.7, 'flop', 'gate'), S(1, 9.7, 'flop', 'gate')] }); ok(g8.text === '가, 나/둘 다 대문에 치여 놓쳤어', '물건이 얻어맞는 바람에 놓쳤으면 때린 것을 적는다', g8.text);
  { const w = (n) => culpritText({ kind: 'break', combo: makeCombo('very', 'bouncy', n), culprit: { who: [0], why: 'holding', hurt: 'wall', what: 'wall' } }, names)[1]; ok(/^유리잔을 .+에 박았어$/.test(w('glass')) && /^케이크를 .+에 박았어$/.test(w('cake')), '무엇을 박았는지 물건 이름을 부른다', `${w('glass')} ${w('cake')}`); }
  const j = F({ offs: [off(1, 9.2, 'self')], slips: [S(0, 9.3, 'flop'), S(1, 9.3, 'flop')], holding: [0] }); ok(j.c.who.join() === '0,1' && !j.loyal, '둘이 같은 순간에 같은 까닭으로 놓쳤으면 공동 범인', j.text);
  const k = F({ offs: [off(0, 7.8, 'self')], slips: [S(0, 9.8, 'fell', 'self'), S(1, 9.9, 'arm')] }); ok(k.text === '가/길 밖으로 걸어 나갔어' && k.loyal === '1arm', '나간 사람이 오래 매달려 있었어도 데리고 나간 사람이 범인', `${k.text} ${k.loyal}`);
  const by = Object.keys(SPAN), txt = by.map((k) => F({ solo: true, offs: [off(0, 9.2, k)], holding: [0] }).text); ok(new Set(txt).size === by.length && !txt.some((t) => /먼저 떨어|너밖에/.test(t)), '떠미는 것마다 말이 다르다', txt.join(' '));
  // 진짜 장애물로: 물건을 든 채 그 자리에 세워 두거나 걷게 한다
  const real = (map, at, act, { diff = 2, players = 1, adj = 'heavy', noun = 'cake', sec = 9, pre } = {}) => { const g = new Game(RAPIER, { players, seed: 7, map, diff }); g.stage(makeCombo('quite', adj, noun)); step(g, { ...NONE, grab: true }, 3, (q) => q.players.every((p) => p.grips)); if (!g.players.every((p) => p.grips)) { g.world.free(); return { text: '못 잡음' }; }
    const c = g.cargo.root.body.translation(), P = at(g), dx = P.x - c.x, dy = P.y - (g.players[0].pos.y - 0.9), dz = P.z - c.z; for (const q of [...g.cargo.parts.map((q) => q.body), ...g.players.map((p) => p.body)]) { const t = q.translation(); q.setTranslation({ x: t.x + dx, y: t.y + dy + 0.03, z: t.z + dz }, true); } pre?.(g);
    for (let i = 0; i < sec * 60 && g.phase === 'carry'; i++) g.step(g.players.map((p, k) => ({ ...NONE, grab: true, ...act(g, i / 60, k, p) }))); const t = g.result && culpritText(g.result, names).join('/'); const r = { text: t, kind: g.result?.kind, loyal: g.result?.loyal, tail: g.slips.map((q) => q.how + ':' + q.by).join() }; g.world.free(); return r; };
  const uv = (id, u, v) => (g) => { const h = g[id], [x, z] = h.F.at(u, v); return { x, z, y: h.c.y ?? 0 }; };
  const w = real('snow', uv('wind', 7, 0), () => ({}), { sec: 14 }); ok(w.text === '너/칼바람에 날아갔어', '능선에 가만히 서 있으면 칼바람 탓', `${w.text} ${w.tail}`);
  const out = real('snow', uv('wind', 7, 0), () => ({ z: 1 }), { pre: (g) => { g.wind.step = () => {}; } }); ok(/걸어 나갔어|밖으로 내밀었어/.test(out.text), '바람이 없는데 옆으로 걸어 나가면 제 탓', `${out.text} ${out.tail}`);
  const dol = real('canyon', (g) => { const it = g.crumble.items.find((q) => !q.solid && q.i > 3); return { x: it.x, y: g.crumble.c.y, z: it.z }; }, () => ({}), { noun: 'fridge', pre: (g) => { for (const q of g.crumble.items) { q.solid = false; g.crumble._press(q, g); } } }); ok(/돌이 꺼/.test(dol.text), '무너지는 돌 위에 서 있으면 돌이 꺼진 탓', `${dol.text} ${dol.tail}`);
  { const g = new Game(RAPIER, { players: 1, seed: 7, map: 'hill', diff: 1 }); g.stage(makeCombo('quite', 'heavy', 'cake')); step(g, { ...NONE, grab: true }, 3, (q) => q.players[0].grips); g.cause.hit(0, 'ball'); step(g, { ...NONE, grab: true }, 0.5); const still = g.cause.of(0); g.release(g.players[0], 'slip', 'arm'); step(g, { ...NONE, grab: true }, 2, (q) => q.players[0].grips); ok(still === 'ball' && !!g.players[0].grips && !g.cause.of(0), '다시 잡고 나면 아까 치인 것은 핑계가 못 된다', `${still} ${g.cause.of(0)}`); g.world.free(); }
  // 곤돌라: 관우가 먼저 떨어졌어도, 가는 중에 물건을 들고 걸어 나간 윤형이 범인이다. 움찔하는 바닥에서 발이 잠깐 뜬 것은 세지 않는다
  for (const [map, name] of [['snow', '곤돌라'], ['neon', '승강기']]) for (const side of [0, 1]) {
    const g = new Game(RAPIER, { players: 2, seed: 7, map, diff: 2 }); g.stage(makeCombo('quite', 'heavy', 'cake')); const [x, y, z] = g.ride.pos, c = g.cargo.root.body.translation(), go = () => g.ride.st === 'go';
    for (const q of g.cargo.parts) { const t = q.body.translation(); q.body.setTranslation({ x: t.x + x - c.x, y: t.y + y + 0.6 - c.y, z: t.z + z - c.z }, true); } g.players.forEach((p, i) => p.teleport({ x: x + (i ? -1.3 : 1.3), y: y + 0.05, z, yaw: i ? Math.PI / 2 : -Math.PI / 2 }));
    step(g, (p) => (p.idx ? { ...NONE, grab: !go(), z: go() ? 1 : 0 } : { ...NONE, grab: true, [side ? 'z' : 'x']: go() && g.ride.t > 1 ? -1 + 2 * !side : 0 }), 16, (q) => q.phase !== 'carry');
    const t = g.result ? culpritText(g.result, names).join('/') : g.phase; ok(t === `가/${name}가 가는데 내렸어`, `${name}가 가는 중에 ${side ? '옆' : '앞'}으로 걸어 나가면 그 사람이 범인이고 까닭도 적는다`, `${t} ${JSON.stringify(g.cause.offs)}`); g.world.free(); }
  const ball = real('snow', (g) => { const it = g.balls.items[0], [x, z] = g.balls.F.at(it.l.u, 0); return { x, z, y: g.lv.project(x, z).y }; }, () => ({}), { adj: 'fragile', diff: 3, sec: 12 }); ok(/눈덩이/.test(ball.text), '눈덩이 길 한가운데 서 있으면 눈덩이 탓', `${ball.text} ${ball.tail}`); }

// 혼자서는 힘이 빠진다: 둘이 하는 판에서 한 명만 들고 있으면 떨리다가 놓친다 (sim/strain.js)
{ const lift = (noun, adj, mate, sec = 12, players = 2, walk = 0) => { const g = new Game(RAPIER, { players, seed: 7, map: 'hill', diff: 1 }); g.stage(makeCombo('slightly', adj, noun)); const ev = []; let t0 = -1;
    for (let i = 0; i < sec * 60; i++) { const [a, b] = g.players; if (t0 < 0 && a.grips) t0 = g.time; const t = t0 < 0 ? -1 : g.time - t0; g.step(g.players.map((p, k) => (k ? { ...NONE, ...(mate?.(t, g, b) || {}) } : { ...NONE, grab: true, x: t < 0 ? 0 : walk }))); for (const e of g.drain()) ev.push({ ...e, at: g.time - t0 }); if (ev.some((e) => e.t === 'tired')) break; }
    const r = { ev, slips: g.slips.map((q) => q.how), blame: g.slips.map((q) => q.blame), tire: g.players[0].tire, n: g.players[0].slips, held: !!g.players[0].grips, has: (t) => ev.filter((e) => e.t === t) }; r.drop = r.has('tired')[0]?.at; g.world.free(); return r; };
  const idle = lift('cake', 'fragile'); ok(idle.drop > 5 && idle.drop < 12, '친구가 구경만 하면 끝내 놓친다', idle.drop?.toFixed(1)); ok(idle.slips.join() === 'watch' && idle.blame[0] === 1 && idle.n === 1, '구경만 한 친구 탓이고, 놓친 횟수는 든 사람에게 센다', idle.slips.join() + ' ' + idle.n);
  const w0 = idle.has('strain')[0]; ok(w0 && idle.drop - w0.at > 2, '놓치기 2초 전부터 떨며 낑낑댄다', w0 && (idle.drop - w0.at).toFixed(1));
  const heavy = lift('sloth', 'heavy'); ok(heavy.drop < idle.drop - 1, '무거울수록 빨리 빠진다', `${heavy.drop?.toFixed(1)} / ${idle.drop?.toFixed(1)}`);
  const both = lift('cake', 'fragile', () => ({ grab: true }), 14); ok(both.drop === undefined && both.tire === 0 && !both.has('strain').length, '둘이 들면 힘이 빠지지 않는다', both.tire);
  const late = lift('cake', 'fragile', (t) => ({ grab: t > 6.5 }), 14); ok(late.has('strain').length > 0 && late.has('relief').length === 1 && late.drop === undefined && late.tire === 0, '떨릴 때 친구가 잡아 주면 살아난다', late.ev.map((e) => e.t).filter((t) => /strain|relief|tired/.test(t)).join());
  const solo = lift('cake', 'fragile', null, 14, 1); ok(solo.drop === undefined && solo.held && solo.tire === 0, '혼자 하는 판에는 없다', solo.tire);
  const gone = lift('cake', 'fragile', (t, g, b) => { if (t > 0.2 && b.state !== 'gone') { b.state = 'gone'; b.stateT = 0; b.fellT = g.time; } if (b.state === 'gone') b.goneT = 0; return {}; }, 25); ok(gone.drop > idle.drop * 1.4 && gone.slips.join() === 'absent', '친구가 떨어져 있는 동안은 더 버티고, 놓치면 자리를 비운 친구 탓이다', `${gone.drop?.toFixed(1)} ${gone.slips.join()}`);
  const T = (how, blame) => culpritText({ kind: 'break', culprit: C({ slips: [{ t: 9, p: 0, how, blame }] }) }, ['가', '나']).join('/');
  ok(T('watch', 1) === '나/구경만 하고 안 들어 줬어' && T('absent', 1) === '나/떨어져서 자리를 비웠어' && T('tired') === '가/손힘이 다 풀렸어', '영수증에 누가 왜인지 적힌다', T('watch', 1)); }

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
  // 닿으면 추락인 산비탈이 창고 안이나 길 위로 솟아 있으면, 멀쩡한 바닥에서도 판이 끝난다 (눈꽃 창고 벽 속까지 솟아 있어서 벽에 스치기만 해도 추락이던 적이 있다. 그래서 벽 속 10cm까지 본다)
  for (const id of ids) { const g = new Game(RAPIER, { players: 1, seed: 1, map: id, diff: 1 }), L = g.lv, bad = []; g.world.step(); const top = (x, y, z, up, off) => { const h = g.world.castRay(new RAPIER.Ray({ x, y: y + up, z }, { x: 0, y: -1, z: 0 }), up + 2, true, undefined, undefined, undefined, undefined, (c) => g.offCols.has(c.handle) === off); return h ? y + up - h.timeOfImpact : null; };
    const see = (x, z, y) => { const o = top(x, y, z, 3.2, true); if (o !== null && o > y + 0.02) bad.push([x.toFixed(1), z.toFixed(1), (o - y).toFixed(2)].join('/')); }; for (let x = -6.6; x <= 6.61; x += 0.4) for (let z = 0.4; z <= 15.1; z += 0.4) see(x, z, 12);
    for (let s = 0; s < L.len; s += 0.5) { const a = L.at(s, {}); for (const u of [-1.2, -0.6, 0, 0.6, 1.2]) { const x = a.x + a.tz * u, z = a.z - a.tx * u, y = top(x, a.y, z, 1.2, false); if (y !== null) see(x, z, y); } } ok(!bad.length, id + ': 길 밖 산비탈이 창고 안이나 길 위로 솟지 않는다', bad.length + '곳 ' + bad.slice(0, 3)); g.world.free(); }
  // 난이도가 오를수록 물건이 더 다친다
  { let last = 0; for (let d = 0; d < 4; d++) { ok(DIFFS[d].dmg > last, DIFFS[d].name + ': 충격이 더 세다'); last = DIFFS[d].dmg; } }
  // 무너지는 돌판: 머리 위로 들고 지나가는 물건 때문에는 금이 가지 않는다
  { const g = new Game(RAPIER, { players: 1, seed: 1, map: 'canyon', diff: 1 }); g.forced = makeCombo('slightly', 'heavy', 'fish'); g.startRound(true); step(g, bots(g), 20, (q) => q.phase === 'carry'); const c = g.crumble, it = c.items.find((i) => !i.solid); g.holders = 1; g.dragging = false; const q = g.cargo.root.body; q.setTranslation({ x: it.x, y: c.c.y + 1.2, z: it.z }, true); c.step(1 / 60, g); ok(it.st === 'ok', '들고 지나가면 돌판이 멀쩡하다'); g.dragging = true; c.step(1 / 60, g); ok(it.st === 'crack', '끌고 지나가면 금이 간다'); g.world.free(); } }
// 카메라: 그리지 않고 카메라만 돌려서, 앞으로만 누르는 사람에게 무엇이 보이는지 잰다 (자세히 재려면 tools/probe-camera.mjs)
{ const { CameraRig } = await import('../src/view/camera.js'), { gone } = await import('../src/view/shop.js'), { GR } = await import('../src/sim/groups.js'), T = await import('../vendor/three.module.js'), V = (x, y, z) => new T.Vector3(x, y, z);
  const ride = (map, combo, players, stay, sec, each) => { // stay: 둘째는 창고에 남는다
    const g = new Game(RAPIER, { players, seed: 7, map, diff: 1 }), cam = new T.PerspectiveCamera(46, 1.78, 0.1, 200), rig = new CameraRig(cam), st = g.players.map(() => 0); let last = V(0, 13, 6), mode = null;
    g.forced = makeCombo(...combo); g.startRound(); g.players.forEach((p, i) => p.teleport({ x: 0, y: 12, z: 6.2 + (i ? -2.3 : 2.3), yaw: i ? 0 : Math.PI })); g.pullLever(g.forced);
    const cast = (x, y, z, a, b, c, m, gr) => g.world.castRay(new RAPIER.Ray({ x, y, z }, { x: a, y: b, z: c }), m, true, undefined, gr), ray = (x, y, z, a, b, c) => cast(x, y, z, a, b, c, 1, GR.worldRay)?.timeOfImpact ?? 1, see = (x, y, z, a, b, c) => !cast(x, y, z, a - x, b - y, c - z, 0.985, GR.cargoRay);
    for (let k = 0; k < sec * 60; k++) {
      const c = g.cargo?.root.body.worldCom(), dir = rig.dir; g.step(g.players.map((p, i) => { if (g.phase !== 'carry' || p.state !== 'walk' || !c || (stay && i)) return NONE; if (!p.grips) { const dx = c.x - p.pos.x, dz = c.z - p.pos.z, d = Math.hypot(dx, dz) || 1; st[i] = 0; return { x: dx / d, z: dz / d, jump: false, grab: true }; } const go = ++st[i] > 30; return { x: go ? dir.x : 0, z: go ? dir.z : 0, jump: false, grab: true }; })); for (const e of g.drain()) if (e.t === 'end' || e.t === 'fail') mode ||= e.kind || 'fall';
      const t = g.cargo?.root.body.translation(); if (t) last = V(t.x, t.y + 0.7, t.z); if (g.phase === 'ending') mode ||= 'fall';
      rig.update(1 / 60, { lv: g.lv, phase: g.phase, cargo: t ? last.clone() : null, lastCargo: last, players: g.players.map((p) => ({ idx: p.idx, state: p.float ? 'float' : p.state, vel: p.vel, s: p.s ?? 0, pos: p.pos.clone(), grips: !!p.grips })), aspect: 1.78, mode, tall: 0, cine: null, tut: false, rush: 0, scene: g.scene, phaseT: g.phaseT, lead: g.together.lead, ray, see });
      if (each(g, cam, { ray, see, rig, last }) === false) break;
    } g.world.free(); };
  // 화면에 보이는가. 벽에 막혀도 그 자리가 지워진 창고 앞벽이면(view/shop.js) 지나가서 더 본다
  const shown = (cam, p, ray, rig) => {
    const q = p.clone().project(cam); if (q.z >= 1 || Math.abs(q.x) >= 0.97 || Math.abs(q.y) >= 0.97) return false;
    const e = cam.position.clone(), way = p.clone().sub(e), near = way.length() * 0.07, one = way.clone().normalize();
    for (let i = 0; i < 40; i++) { const d = p.clone().sub(e); if (d.dot(one) < near) return true; const t = ray(e.x, e.y, e.z, d.x, d.y, d.z); e.addScaledVector(d, t); if (p.distanceTo(e) < near) return true; if (!rig || !gone(e.x, e.y, e.z, rig.shopCut, rig.shopDoor)) return false; e.addScaledVector(one, 0.2); }
    return false;
  };
  { let all = 0, hid = 0, turn = 0; const f = V(); ride('neon', ['slightly', 'heavy', 'fridge'], 1, false, 40, (g, cam, { see, rig, last }) => { if (g.phase !== 'carry' || last.z > -10) return; const e = cam.position, s = g.lv.project(last.x, last.z).s; for (const u of [3, 4.5]) { const a = g.lv.at(s + u, {}); all++; if (!see(e.x, e.y, e.z, a.x, a.y + 0.15, a.z)) hid++; } cam.getWorldDirection(f); turn += Math.abs(Math.atan2(f.x * rig.dir.z - f.z * rig.dir.x, f.x * rig.dir.x + f.z * rig.dir.z)); });
    ok(all > 1000 && hid / all < 0.65, '냉장고를 혼자 들고 가도 앞길 가림이 65%를 안 넘는다 (비켜 보기 전에는 80%)', (hid / all * 100).toFixed(0) + '% 가림, ' + all + '번'); ok(turn / all * 2 * 57.3 < 6, '몸이 보이면 화면은 길 방향 그대로다', (turn / all * 2 * 57.3).toFixed(1) + '도'); }
  { let all = 0, out = 0, end = 0, lost = 0; ride('canyon', ['slightly', 'heavy', 'cake'], 2, true, 24, (g, cam, { ray, rig, last }) => { const p = g.players[0]; if (g.phase === 'carry' && p.state === 'walk' && p.pos.z < -4) { all++; if (!shown(cam, V(p.pos.x, p.pos.y + 0.3, p.pos.z), ray, rig)) out++; } if (g.scene && !g.scene.beat && g.scene.t > 0.2 && g.scene.t < 0.6) { end++; if (!shown(cam, last, ray)) lost++; } return g.phase === 'ending' && g.scene?.beat ? false : undefined; });
    ok(all > 100 && out / all < 0.03, '친구가 창고에 남아도 들고 나간 사람이 화면에 있다', out + '/' + all); ok(end > 10 && lost === 0, '친구가 멀리 있어도 떨어지는 물건이 벽에 안 가린다', lost + '/' + end); }
  // 창고 문: 문을 나서기 전부터 앞길이 보이고(3~9m를 13곳 잰다. 언덕은 45%가 벽에 가렸다), 멀리 가면 벽이 다시 선다. 앞벽은 그림만 없어지고 몸은 막힌다
  const AHEAD = Array.from({ length: 13 }, (_, i) => 3 + i * 0.5);
  for (const [map, noun, n] of [['hill', 'cake', 1], ['neon', 'glass', 1], ['snow', 'fish', 2], ['canyon', 'sloth', 2]]) {
    let all = 0, road = 0, body = 0, up = null; ride(map, ['slightly', 'heavy', noun], n, false, 25, (g, cam, { ray, rig, last }) => {
      if (g.phase !== 'carry' || !g.players.some((p) => p.grips)) return; if (last.z < -14) { up = rig.shopCut; return rig.pos.z > -8 ? undefined : false; } if (last.z > 3 || last.z < -5) return;
      const s = g.lv.project(last.x, last.z).s, p = g.players[0].pos; all++; road += AHEAD.filter((u) => { const a = g.lv.at(s + u, {}); return shown(cam, V(a.x, a.y + 0.3, a.z), ray, rig); }).length / AHEAD.length; if (shown(cam, V(p.x, p.y + 0.3, p.z), ray, rig)) body++; });
    ok(all > 60 && road / all > 0.9 && body / all > 0.97, `${map} ${noun}: 창고 문을 나설 때 앞길 9m와 내 몸이 벽에 안 가린다`, `앞길 ${(road / all * 100).toFixed(0)}% 몸 ${(body / all * 100).toFixed(0)}% 보임`); ok(up === 99, `${map} ${noun}: 멀리 가면 창고 앞벽이 다시 선다`, up);
  }
}
// 카메라 의도: 맵에 적어 둔 쪽을 미리 보여 주되, 적힌 방향으로 길 위를 갈 때만 켜진다 (자세히 재려면 tools/probe-intent.mjs)
{ const { Intent, INTENT } = await import('../src/view/intent.js'), { MAP_IDS, levelOf } = await import('../src/sim/level.js'), { watch } = await import('./probe-intent.mjs'), D = 180 / Math.PI;
  for (const id of MAP_IDS) {
    const lv = levelOf(id), P = new Intent().load(lv), peak = P.reduce((a, b) => (Math.abs(b.turn) > Math.abs(a.turn) ? b : a)), top = peak.s; ok(P.length > 3 && P.every((p, i) => Math.abs(p.turn) < 30 && (!i || p.s > P[i - 1].s)) && !P[0].turn && !P[P.length - 1].turn, `${id}: 의도는 길 순서로 적혀 있고 30도를 안 넘고 처음과 끝은 0이다`, P.map((p) => `${p.s.toFixed(0)}:${p.turn}`).join(' '));
    { let bad = 0; for (const p of P) { const a = lv.at(p.s - 0.4, {}), b = lv.at(p.s + 0.4, {}), dir = Math.atan2(b.x - a.x, -(b.z - a.z)) * D; if (Math.abs(((dir - p.go + 540) % 360) - 180) > 12) bad++; } ok(!bad, `${id}: 적힌 진행 방향이 진짜 길과 맞다`, bad); }
    // from에서 to까지 길을 따라 걷는다. off: 길 옆으로 벗어난 거리, wait: 다 가서 서 있는 시간
    const walk = (from, to, off = 0, wait = 0) => { const it = new Intent(), n = Math.round(Math.abs(to - from) / 1.8 * 60); let most = 0; for (let i = 0; i <= n + wait * 60; i++) { const s = from + (to - from) * Math.min(1, i / n), a = lv.at(s, {}); it.step(1 / 60, lv, { x: a.x - a.tz * off, y: a.y + 0.9, z: a.z + a.tx * off }, s); if (i > 30) most = Math.max(most, Math.abs(it.turn) * D); } return { now: it.turn * D, most }; };
    const go = walk(top - 9, top), stop = walk(top - 9, top, 0, 3), back = walk(top + 0.5, top - 9), out = walk(top - 9, top, -INTENT.off[1] - 0.3); /* 모퉁이 바깥쪽으로 벗어난다. 안쪽은 곧 다음 길 위다 */
    ok(go.now > 12 && stop.now > 20, `${id}: 앞으로 가면 모퉁이 전에 돌고, 멈춰 서도 그대로다`, `${go.now.toFixed(0)}° ${stop.now.toFixed(0)}°`); ok(back.most < 1, `${id}: 되돌아가면 켜지지 않는다`, back.most.toFixed(1)); ok(out.most < 1, `${id}: 길을 벗어나면 켜지지 않는다`, out.most.toFixed(1));
    { const it = new Intent(); let s = top - 9; const at = (v, sec) => { for (let i = 0; i < sec * 60; i++) { s += v / 60; const a = lv.at(s, {}); it.step(1 / 60, lv, { x: a.x, y: a.y + 0.9, z: a.z }, s); } return it.turn * D; }, on = at(1.8, 5), off = at(-1.8, 1.6); ok(on > 12 && off < 5, `${id}: 가다가 돌아서면 화면이 제자리로 풀린다`, `${on.toFixed(0)}° → ${off.toFixed(0)}°`); }
    const r = watch(id, 1, ['slightly', 'heavy', 'cake']); ok(r.ok && r.C.on.t45 < r.C.off.t45 - 0.25 && r.C.on.t45 < r.turned, `${id}: 모퉁이에서 화면이 사람보다 먼저 돈다`, `사람 ${r.turned.toFixed(1)}초, 화면 ${r.C.on.t45.toFixed(1)}초, 의도 없이 ${r.C.off.t45.toFixed(1)}초`); ok(r.gap < 30, `${id}: 의도가 화면을 30도 넘게 돌리지 않는다`, r.gap.toFixed(1)); ok(r.C.on.see / r.N > r.C.off.see / r.N, `${id}: 앞길이 더 잘 보인다`, `${(r.C.off.see / r.N * 100).toFixed(0)}% → ${(r.C.on.see / r.N * 100).toFixed(0)}%`);
  }
  const it = new Intent(); it.turn = 0.5; ok(it.total(0.38) * D < 30 && it.total(-0.38) * D > 0, '비켜 보기와 겹쳐도 30도를 안 넘는다', (it.total(0.38) * D).toFixed(1)); }
// 처음 하는 사람이 헤맨 곳에서 고친 것
{ // 뜨는 물건도 "여기에 놓기"에서 놓으면 줄이 걸려 배달된다. 매트 밖에서 놓으면 센 것은 날아가고 약한 것은 떠올라 머문다
  const pad = (adv, noun, off, map = 'hill') => { const g = new Game(RAPIER, { players: 1, seed: 5, map, diff: 2 }), p = g.players[0]; g.stage(makeCombo(adv, 'floaty', noun)); step(g, () => { const c = g.cargo.root.body.translation(), x = c.x - p.pos.x, z = c.z - p.pos.z, l = Math.hypot(x, z) || 1; return { ...NONE, grab: true, x: x / l * 0.6, z: z / l * 0.6 }; }, 3, () => !!p.grips); /* 다가가서 잡는다 */ if (!p.grips) { g.world.free(); return null; } step(g, { ...NONE, grab: true }, 0.6); const c = g.cargo.root.body.translation(), a = g.lv.at(g.lv.project(g.pad.x, g.pad.z).s, {}), d = [g.pad.x - a.tx * off - c.x, g.pad.y - (p.pos.y - 0.9), g.pad.z - a.tz * off - c.z];
    for (const b of [...g.cargo.parts.map((q) => q.body), p.body]) { const t = b.translation(); b.setTranslation({ x: t.x + d[0], y: t.y + d[1] + 0.03, z: t.z + d[2] }, true); } const hp = g.hp, ev = step(g, { ...NONE, grab: true }, 0.4), held = !!p.grips; ev.push(...step(g, NONE, 9, (q) => q.phase !== 'carry')); const r = [g.result?.ok ? '배달' : g.result?.kind, hp - g.hp, ev.filter((e) => e.t === 'moor').length, held]; g.world.free(); return r; };
  for (const [adv, noun] of [['very', 'cake'], ['crazy', 'glass'], ['very', 'fridge'], ['crazy', 'sloth'], ['crazy', 'fish'], ['slightly', 'fish'], ['quite', 'cake']]) { const r = pad(adv, noun, 0); ok(r && r[3] && r[0] === '배달' && r[1] < 1 && r[2] === 1, `매트 위에서 놓은 뜨는 물건은 배달된다: ${adv} ${noun}`, r); }
  const away = pad('very', 'cake', 6); ok(away && away[0] === 'ascend' && !away[2], '매트 밖에서 놓으면 날아간다', away); }
{ // 네온 벨트: 망하면 멈추고, 혼나는 사람은 제자리에 있고, 새 판에서는 다시 돈다
  const g = new Game(RAPIER, { players: 2, seed: 5, map: 'neon', diff: 2 }); g.stage(makeCombo('quite', 'bouncy', 'cake')); const B = g.hazards.find((h) => h.id === 'belt'), it = B.items[0]; g.players.forEach((p, i) => p.teleport({ x: it.home.x + (B.c.ax === 'z' ? (i ? 0.9 : -0.9) : 0), y: it.home.y + 0.05, z: it.home.z + (B.c.ax === 'z' ? 0 : i ? 0.9 : -0.9), yaw: 0 })); step(g, NONE, 0.3);
  const run = Math.hypot(it.body.linvel().x, it.body.linvel().z); g._damage(500, g.cargo.center(new Vector3()), null); step(g, NONE, 1.2); const at = g.players.map((p) => p.pos.clone()); step(g, NONE, 2.5); const far = Math.max(...g.players.map((p, i) => Math.hypot(p.pos.x - at[i].x, p.pos.z - at[i].z)));
  ok(run > 1 && Math.hypot(it.body.linvel().x, it.body.linvel().z) < 0.05, '망하면 벨트가 비상 정지한다', run.toFixed(1)); ok(far < 1, '혼나는 사람이 벨트에 실려 가지 않는다', far.toFixed(2)); g.startRound(true); step(g, NONE, 0.1); ok(Math.hypot(it.body.linvel().x, it.body.linvel().z) > run * 0.95, '새 판에서는 벨트가 바로 돈다'); g.world.free(); }
{ // 망한 뒤 카메라: 충돌체가 없는 그림(바위, 노점)이 앞을 막으면 다른 쪽에 선다
  const { Blame } = await import('../src/sim/blame.js'), shot = (sight) => { const g = new Game(RAPIER, { players: 2, seed: 5, map: 'canyon', diff: 1 }); g.stage(makeCombo('quite', 'bouncy', 'cake')); step(g, NONE, 0.2); if (sight) g.sight = sight(g); const b = new Blame(g, 'break', { who: [0], why: 'slip' }, g.players[0].pos.clone()); b.cut(); const r = { x: b.dir.x, z: b.dir.z, free: b.free }; g.world.free(); return r; };
  const open = shot(), side = shot(() => (x, y, z, a, b, c, far) => (a * open.x + c * open.z > 0.5 ? Math.min(far, 2) : far)); ok(open.free > 4 && side.x * open.x + side.z * open.z < 0.6 && side.free > 4, '그림에 막힌 쪽을 피해서 선다', [open.x, open.z, side.x, side.z, side.free].map((v) => v.toFixed(2)).join()); }
{ // 망한 뒤 카메라: 앞에 선 친구가 뒷사람 얼굴을 가리는 자리에는 서지 않는다 (배경만 보고 고르다가 서로 겹친 적이 있다)
  const { Blame } = await import('../src/sim/blame.js'), over = []; for (const map of ['hill', 'neon', 'canyon', 'snow']) { const g = new Game(RAPIER, { players: 2, seed: 5, map, diff: 1 }); g.stage(makeCombo('quite', 'bouncy', 'cake')); for (let s = 16; s < g.lv.secS.at(-1); s += 6) { const a = g.lv.at(s, {}); g.players.forEach((p, i) => p.teleport({ x: a.x + a.tx * (i ? 1.1 : -1.1), y: a.y + 0.05, z: a.z + a.tz * (i ? 1.1 : -1.1), yaw: 0 })); g.world.step(); const b = new Blame(g, 'break', { who: [0], why: 'slip' }, g.players[0].pos.clone()); b.gather = () => {}; b.cut(); if (Math.abs(b.dir.x * a.tz - b.dir.z * a.tx) < 0.3) over.push(`${map}:${s}`); b.clear(); } g.world.free(); } ok(!over.length, '망한 뒤 두 얼굴이 겹치지 않는다', over.slice(0, 6)); }
{ // 가는 띠도 모이면 벽이다 (줄무늬 천막). 띄엄띄엄한 난간은 아니다. 평소 카메라가 쓰는 hit은 큰 면만 본다
  const { Blockers } = await import('../src/view/blockers.js'), T = await import('../vendor/three.module.js'), lv = { len: 4, at: (s, o) => Object.assign(o, { x: s, y: 0, z: 0 }) };
  const wall = (w, gap) => { const pos = []; for (let x = -1; x < 5; x += gap) { const a = [x, 0, 3], b = [x + w, 0, 3], c = [x + w, 3, 3], d = [x, 3, 3]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const mat = new T.MeshBasicMaterial(); mat.name = 'static'; const G = new T.Group(); G.add(new T.Mesh(geo, mat)); return new Blockers(G, lv); };
  const strip = wall(0.2, 0.2), rail = wall(0.03, 0.5), solid = wall(2, 2), q = [2, 1.5, 0, 0, 0, 6]; ok(strip.reach(...q) < 0.6 && !strip.hit(...q), '줄무늬 천막은 연기 장면에서 벽으로 친다', strip.reach(...q).toFixed(2)); ok(rail.reach(...q) === 1, '난간 창살은 가려도 괜찮다'); ok(solid.hit(...q) && solid.reach(...q) < 0.6, '큰 벽은 벽이다'); }
{ // 돌다리 옆 허공에 닿으면 추락하는 산비탈이 없다 (그림에는 없는데 있어서, 옆으로 내민 물건이 허공에서 추락하던 적이 있다)
  const { L, terrainCut } = await import('../src/maps/canyon.js'), S = L.slab, near = []; for (let x = S.x0 + 1; x < S.x0 + S.n * S.w; x += 0.5) for (const d of [2.2, 2.8, 3.4]) for (const k of [-1, 1]) if (terrainCut(x, S.z + k * d) > S.y - 0.3) near.push(`${x.toFixed(1)}/${k * d}`); ok(!near.length, '협곡 돌다리 옆은 정말 허공이다', near.slice(0, 5)); }
// 닿으면 추락인 산비탈이 창고 바닥이나 배달 길 위로 뚫고 올라오지 않는다 (눈꽃 창고 안에서 케이크가 벽에 스치자 추락이 된 적이 있다)
for (const map of ['hill', 'snow', 'neon', 'canyon']) {
  const g = new Game(RAPIER, { players: 1, seed: 3, map, diff: 1 }), lv = g.lv, off = g.world.getCollider([...g.offCols][0]), down = { x: 0, y: -1, z: 0 }, poke = []; step(g, NONE, 0.1);
  const look = (x, y, z) => { const o = off.castRay(new RAPIER.Ray({ x, y: y + 25, z }, down), 40, true), f = g.world.castRay(new RAPIER.Ray({ x, y: y + 2, z }, down), 6, true, undefined, undefined, off); if (o < 0 || !f) return; const floor = y + 2 - f.timeOfImpact; if (Math.abs(floor - y) < 0.4 && y + 25 - o > floor - 0.02) poke.push(`${x.toFixed(1)},${z.toFixed(1)}`); };
  const y0 = lv.at(0, {}).y; for (let x = -8; x <= 8; x += 0.2) for (let z = -0.8; z <= 15; z += 0.2) look(x, y0, z);
  for (let s = 0; s < lv.len; s += 0.4) { const a = lv.at(s, {}); for (let d = -2; d <= 2; d += 0.5) look(a.x - a.tz * d, a.y, a.z + a.tx * d); }
  ok(!poke.length, `산비탈이 바닥 위로 나오지 않는다: ${map}`, poke.slice(0, 6)); g.world.free();
}
// 돌아서다 스친 것과 걸어가 박은 것 (예전에는 매운맛 골목에서 한 번 스치면 체력이 절반 날아갔다)
{
  const { BUMP } = await import('../src/sim/bump.js'), { P } = await import('../src/sim/player.js'), { wallName } = await import('../src/ui/reasons.js');
  // 길의 s미터에 물건을 놓고, 앞에 서서 잡은 다음 길 방향에서 deg도 튼 쪽으로 1.2초 걷는다
  const scrape = (map, noun, s, deg, diff = 2) => {
    const g = new Game(RAPIER, { players: 1, seed: 7, map, diff }); g.stage(makeCombo('quite', 'heavy', noun)); const a = g.lv.at(s, {}), t0 = g.cargo.root.body.translation(), up = a.y - g.lv.demo.y - (g.lv.demo.fall ?? 1.2) + 0.25;
    for (const q of g.cargo.parts) { const t = q.body.translation(); q.body.setTranslation({ x: a.x + t.x - t0.x, y: t.y + up, z: a.z + t.z - t0.z }, true); }
    g.players[0].teleport({ x: a.x + a.tx * 1.5, y: a.y + 0.1, z: a.z + a.tz * 1.5, yaw: Math.atan2(-a.tx, -a.tz) }); step(g, { ...NONE, grab: true }, 2.5);
    const f = Math.atan2(a.tx, a.tz) + deg / 57.3, ev = step(g, { ...NONE, grab: true, x: Math.sin(f), z: Math.cos(f) }, 1.2); g.world.free(); return ev.filter((e) => e.t === 'crack');
  };
  for (const [map, noun, s, deg, what] of [['hill', 'cake', 26, 0, '벽'], ['canyon', 'cake', 35, 0, '담'], ['snow', 'cake', 23, 45, '눈 담'], ['neon', 'cake', 44, 0, '난간']]) {
    const c = scrape(map, noun, s, deg)[0]; ok(c && c.dmg > 3 && c.dmg < 30 && c.how === 'swing', `매운맛에서 돌다가 한 번 스치면 금은 가도 3분의 1을 넘지 않는다: ${map}`, c ? `${c.how} -${c.dmg.toFixed(0)}` : '안 부딪힘'); ok(c && wallName(c.what, c.how) === what, `무엇에 박았는지 안다: ${what}`, c?.what);
  }
  const g = new Game(RAPIER, { players: 1, seed: 7, map: 'hill', diff: 2 }); g.stage(makeCombo('quite', 'heavy', 'cake')); step(g, { ...NONE, grab: true }, 3, (q) => q.players[0].grips); const B = g.bump, away = { x: 1, y: 0, z: 0 }, W = P.walk; // away: 벽이 물건을 밀어낸 쪽
  const going = (v) => { B.went = [[{ x: -v, y: 0, z: 0 }]]; }, lost = (o) => { g.hp = 100; g.phase = 'carry'; B.hit({ dir: away, what: 'wall', ...o }); g.drain(); return 100 - g.hp; };
  going(2); ok(B.swung(6, away) === 6 - W && B.swung(W, away) === 0, '걷는 빠르기까지는 걸어가 박은 것과 같다'); going(6); ok(B.swung(6, away) === 0, '미끄러지거나 달려가 박은 것은 휘두른 것이 아니다');
  going(2); const swing = lost({ dv: 6 }), whirl = lost({ dv: 12 }), walk = lost({ dv: W }), haz = lost({ dv: 6, haz: true }); going(6); const slide = lost({ dv: 6 });
  ok(walk < swing && swing < slide && slide === haz, '같은 세기라도 휘두른 것 < 미끄러져 박은 것 = 장애물에 맞은 것', [walk, swing, slide, haz].map((x) => x.toFixed(0)).join(' ')); ok(whirl < walk + 25, '아무리 세게 휘둘러도 한 번에 크게 깨지지는 않는다', whirl.toFixed(0));
  going(2); ok(B.swung(6, { x: 0, y: 1, z: 0 }) === 0, '바닥에 떨어뜨린 것은 그대로 다 센다'); g.players[0].grips = null; g.holders = 0; ok(B.swung(6, away) === 0, '손을 놓친 뒤에 부딪힌 것도 그대로 다 센다'); g.world.free();
  // 영수증
  const T = (hurt, what) => culpritText({ solo: true, kind: 'break', combo: makeCombo('quite', 'heavy', 'giraffe'), culprit: C({ holding: [0], hurt, what }) }, ['가'])[1];
  ok(T('swing', 'cliff') === '홱 돌다가 절벽에 박았어' && T('wall', 'rail') === '기린을 난간에 박았어' && T('floor', 'stair') === '든 채로 계단에 찧었어' && T('floor', 'road') === '든 채로 바닥에 찧었어', '영수증에 무엇에 박았는지 적힌다', [T('swing', 'cliff'), T('wall', 'rail'), T('floor', 'stair')].join(' / '));
  // 벽 이름표에 빠진 말이 없다 (없으면 "턱"이 된다)
  const FLAT = new Set(['floor', 'ramp', 'slope', 'road', 'deck', 'roof', 'plank', 'sand', 'ice', 'under', undefined]), miss = [];
  for (const map of ['hill', 'snow', 'neon', 'canyon']) { const q = new Game(RAPIER, { players: 1, seed: 7, map, diff: 0 }); for (const t of new Set(q.tagOf.values())) if (!FLAT.has(t) && wallName(t, 'wall') === '턱') miss.push(`${map}:${t}`); for (const h of q.hazards) if (!['wind', 'sand'].includes(h.id) && wallName(h.id, 'wall') === '턱') miss.push(`${map}:${h.id}`); q.world.free(); }
  ok(!miss.length, '벽과 장애물마다 부르는 이름이 있다', miss.join(' '));
  // 곤돌라를 타고 가다 벽에 박아 깨졌으면 "밖으로 내밀었어"가 아니다
  const r = new Game(RAPIER, { players: 1, seed: 7, map: 'snow', diff: 1 }); r.stage(makeCombo('quite', 'heavy', 'cake')); r.cause.hit('cargo', 'gondola'); ok(r.cause.cargo('break') === undefined && r.cause.cargo('fall') === 'gondola', '타고 가다 깨진 것과 밖으로 떨어뜨린 것을 가른다'); r.world.free();
}
// 맞은 자리의 잔금
{
  const T3 = await import('../vendor/three.module.js'), { crackOf } = await import('../src/view/cargoView.js'), { Scars, scarUniforms } = await import('../src/view/scars.js'), { withJosa } = await import('../src/ui/josa.js');
  ok(crackOf(100) === 0 && crackOf(90) > 0 && crackOf(71) < crackOf(69) && crackOf(36) < crackOf(34), '기획서대로 70~100에도 잔금이 가고, 깎일수록 는다', [100, 90, 71, 69, 36, 34].map((h) => crackOf(h).toFixed(2)).join(' '));
  // 뼈 둘(몸통, 1m 위의 머리)짜리 물건: 머리가 옆으로 꺾인 채 맞으면 머리에 자국이 남는다
  const V3 = (...a) => new T3.Vector3(...a), at = (x, y, z) => new T3.Matrix4().makeTranslation(x, y, z), seeds = [Object.assign(V3(0.3, 0, 0), { bone: 0 }), Object.assign(V3(0.3, 1, 0), { bone: 1 })], u = scarUniforms(), sc = new Scars({ seeds, bones: [at(0, 0, 0), at(0, 1, 0)] }, u), M = [at(5, 0, 0), at(7, 0.5, 0)];
  sc.hit(V3(7.3, 0.5, 0), 15, M); const h = u.uScar.value[0]; ok(Math.hypot(h.x - 0.3, h.y - 1, h.z) < 1e-6 && h.w > 0.6 && h.w < 0.95, '움직인 물건도 맞은 부위에 자국이 남는다', [h.x, h.y, h.z, h.w].map((x) => x.toFixed(2)).join()); sc.hit(V3(5.3, 0, 0), 2, M); ok(u.uScar.value[1].w === 0, '살짝 스친 것은 자국이 없다');
  ok(withJosa('벽', '과') === '벽과' && withJosa('돌머리', '과') === '돌머리와' && withJosa('기린', '을') === '기린을', '받침에 맞는 조사');
}
// 나르는 동안에는 글자도 효과음도 없다. 무대에 글자를 그리는 곳은 뽑기 간판 하나뿐이다
{
  const fs = await import('node:fs'), dir = new URL('../src/view/', import.meta.url), files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js')), code = (f) => fs.readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
  const draws = files.filter((f) => /(fill|stroke)Text\(/.test(code(f))), words = files.filter((f) => f !== 'props.js' && /['"`][^'"`\n]*[가-힣][^'"`\n]*['"`]/.test(code(f).replace(/console\.\w+\([^)]*\)/g, '')));
  ok(draws.join() === 'props.js' && (code('props.js').match(/(fill|stroke)Text\(/g) || []).length === 1, '무대에서 글자를 쓰는 곳은 뽑기 간판뿐이다', draws.join()); ok(!words.length, '무대 코드에 화면에 보일 말이 없다', words.join());
  const snd = fs.readdirSync(new URL('../assets/sound/', import.meta.url)).sort(), { SOUND_NAMES } = await import('../src/audio/sound.js'); ok(snd.length === 4 && snd.join() === SOUND_NAMES.map((n) => n + '.mp3').sort().join(), '소리는 동네 음악 네 곡뿐이다', snd.join());
}
// 형용사는 플레이에 영향을 준다: 끈적이는 것은 붙었다 쩍 떨어지고, 떠오르는 것은 상한까지만 뜨고, 미끄러운 것은 흘러내린다
{ const carry = (adv, adj, noun, sec, go = 1) => { const g = new Game(RAPIER, { players: 1, seed: 5, map: 'hill', diff: 1 }), p = g.players[0]; g.forced = makeCombo(adv, adj, noun); g.startRound(); const b = new Bot(g, 0, { front: 0 }), r = { pull: 0, rise: 0, wet: 0, low: 9, n: 0, far: 0 }; let ev = [];
    for (let i = 0; i < sec * 60; i++) { const a = b.think(); g.step([go || !p.grips ? a : { ...NONE, grab: true }]); ev.push(...g.drain()); if (p.grips) { r.n++; r.pull = Math.max(r.pull, g.sticky.glue?.pull || 0); r.rise = Math.max(r.rise, g.cargo.rise); r.wet = Math.max(r.wet, p.wet); r.far = Math.max(r.far, g.cargo.center(new Vector3()).y - p.pos.y); } if (g.phase === 'receipt') break; }
    return { g, r, ev, n: (t) => ev.filter((e) => e.t === t).length }; };
  const st = carry('quite', 'sticky', 'cake', 16); ok(st.n('stick') > 1 && st.n('unstick') > 1, '끈적이는 물건은 바닥에 붙었다가 떨어진다', [st.n('stick'), st.n('unstick')].join()); ok(st.r.pull > 0.4, '붙어 있는 동안 늘어난다', st.r.pull.toFixed(2)); st.g.world.free();
  const plain = carry('quite', 'fragile', 'cake', 16); ok(!plain.n('stick'), '끈적이지 않는 물건은 안 붙는다'); plain.g.world.free();
  { const one = (adj, noun) => { const g = new Game(RAPIER, { players: 1, seed: 5, map: 'hill', diff: 1 }), p = g.players[0]; g.stage(makeCombo('very', adj, noun)); step(g, { ...NONE, grab: true }, 1.5, () => 0); let t = 0; const had = !!p.grips; p.input.grab = false; for (; t < 60 && p.grips; t++) { p.wish = 1; g.step([{ ...NONE, x: 1 }]); } g.world.free(); return had ? t : -1; }; const a = one('sticky', 'cake'), b = one('heavy', 'cake'); ok(a > b + 8 && a < 60, '손을 떼도 끈적이는 물건은 조금 뒤에 떨어진다 (영영 붙지는 않는다)', [a, b].join()); }
  // 뜨거운 것: 들고 있으면 손이 달아올라 놓치고, 내려놓으면 식는다. 세기와 동네에 따라 버티는 시간이 다르다
  { const { HEAT } = await import('../src/sim/heat.js'), hold = (adv, adj, map = 'hill', sec = 20) => { const g = new Game(RAPIER, { players: 1, seed: 5, map, diff: 1 }), p = g.players[0]; g.stage(makeCombo(adv, adj, 'cake')); let t0 = -1, t = 0; const ev = step(g, { ...NONE, grab: true }, sec, (q, e) => { if (t0 < 0 && p.grips) t0 = g.time; t = g.time - t0; return e.some((x) => x.t === 'burn'); }); return { g, p, t, burn: ev.find((e) => e.t === 'burn'), rel: ev.find((e) => e.t === 'release') }; };
    const A = hold('slightly', 'hot'), B = hold('quite', 'hot'), Z = hold('crazy', 'hot'), P0 = hold('quite', 'heavy', 'hill', 12); ok(A.burn && B.burn && Z.burn && A.t > B.t + 1 && B.t > Z.t + 1 && Z.t > 5, '뜨거운 물건은 오래 들면 놓친다. 셀수록 빨리, 그래도 5초는 든다', [A.t, B.t, Z.t].map((x) => x.toFixed(1)).join()); ok(!P0.burn && P0.p.heat === 0, '뜨겁지 않은 물건은 손이 안 달아오른다'); ok(B.rel?.why === 'slip', '데어서 놓친 것은 놓친 횟수에 든다', B.rel?.why);
    const q = B.p; ok(q.heat > 0.9, '막 놓친 손은 뜨겁다', q.heat.toFixed(2)); step(B.g, NONE, HEAT.rest + 0.1); ok(q.heat === 0, '놓고 쉬면 손이 식는다', q.heat.toFixed(2));
    const cool = (map) => { const g = new Game(RAPIER, { players: 1, seed: 5, map, diff: 1 }); g.forced = makeCombo('quite', 'hot', 'cake'); g.startRound(); step(g, bots(g), 20, (x) => x.phase === 'carry'); g.cargo.touched = true; step(g, NONE, 1); const c = g.heat.cool; g.world.free(); return c; } /* 창고 바닥에 놓아둔 채 1초 */, cs = ['snow', 'neon', 'hill', 'canyon'].map(cool); ok(cs[0] > cs[1] && cs[1] > cs[2] && cs[2] > cs[3] && cs[3] > 0.05, '내려놓은 물건은 눈밭에서 제일 잘 식고 사막에서 제일 덜 식는다', cs.map((c) => c.toFixed(2)).join());
    B.g.heat.cool = 0; const s0 = B.g.heat.span; B.g.heat.cool = 1; ok(B.g.heat.span > s0 * 2, '식힌 물건은 두 배 넘게 오래 든다', [s0, B.g.heat.span].map((x) => x.toFixed(1)).join()); for (const h of [A, B, Z, P0]) h.g.world.free();
    const T = culpritText({ solo: true, kind: 'break', combo: makeCombo('quite', 'hot', 'cake'), culprit: findCulprit({ kind: 'break', failT: 10, slips: [{ t: 9.5, p: 0, why: 'slip', how: 'hot' }], holding: [] }) }, ['가']); ok(T[1] === '뜨거워서 놓쳤어', '영수증에 데어서 놓쳤다고 적힌다', T.join()); }
  // 빙글빙글 도는 것: 들고 있어도 놓아도 세기만큼 돈다. 넘어지지 않게 스스로 서고, 좁은 다리에서도 끌려 떨어지지 않는다
  { const { SPIN } = await import('../src/sim/spin.js'), yaw = (g) => { const q = g.cargo.root.body.rotation(); return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); }, turn = (g, inp, sec) => { let a = yaw(g), sum = 0; step(g, inp, sec, () => { let d = yaw(g) - a; a += d; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; sum += d; }); return sum / sec; };
    const up = (g) => { const q = g.cargo.root.body.rotation(); return 1 - 2 * (q.x * q.x + q.z * q.z); }, HOLD = { ...NONE, grab: true };
    // 마주 잡은 손이 브레이크가 되지 않는다: 넓은 케이크도 좁은 유리잔도 둘이 들고 정한 빠르기로 돈다
    for (const k of ['cake', 'glass', 'fridge']) { const g = new Game(RAPIER, { players: 2, seed: 5, map: 'snow', diff: 0 }); g.stage(makeCombo('quite', 'spinning', k)); const go = (p) => { const c = g.cargo.root.body.worldCom(), dx = c.x - p.pos.x, dz = c.z - p.pos.z, l = Math.hypot(dx, dz); return p.grips ? HOLD : { ...HOLD, x: dx / l * 0.7, z: dz / l * 0.7 }; }; step(g, go, 3); const w = turn(g, go, 5) / (SPIN.held[0] + SPIN.held[1]); ok(g.holders === 2 && w > 0.75 && w < 1.3, `둘이 마주 잡아도 ${k} 물건은 멈추지 않고 돈다`, [g.holders, w.toFixed(2)].join()); g.world.free(); }
    for (const n of [1, 2]) { const G = ['slightly', 'quite', 'crazy'].map((adv) => { const g = new Game(RAPIER, { players: n, seed: 5, map: 'snow', diff: 0 }); g.stage(makeCombo(adv, 'spinning', 'sloth')); const free = (step(g, NONE, 2.5), turn(g, NONE, 2)), c0 = g.cargo.root.body.worldCom(), held = (step(g, (p) => { const c = g.cargo.root.body.worldCom(), dx = c.x - p.pos.x, dz = c.z - p.pos.z, l = Math.hypot(dx, dz); return p.grips ? HOLD : { ...HOLD, x: dx / l * 0.7, z: dz / l * 0.7 }; }, 3), turn(g, HOLD, 4)), all = g.holders === n, u = up(g); g.release(g.players[0], 'release'); if (n > 1) g.release(g.players[1], 'release'); step(g, NONE, 0.8); const a = g.cargo.root.body.worldCom(); step(g, NONE, 3); const b = g.cargo.root.body.worldCom(); g.world.free(); return { free, held, all, u, slide: Math.hypot(a.x - b.x, a.z - b.z), c0 }; }), S = (k) => G.map((x) => x[k].toFixed(2)).join();
      ok(G.every((x, i) => x.all && Math.abs(x.held / (SPIN.held[0] + SPIN.held[1] * [0.5, 1, 2.5][i]) - 1) < 0.25) && G[0].held < G[1].held && G[1].held < G[2].held, '도는 물건은 들고 있어도 정한 빠르기로, 세기만큼 돈다', [n, S('held')].join()); ok(G[0].free < G[1].free && G[1].free < G[2].free && G[0].free > 1, '놓여 있으면 팽이처럼 돈다', [n, S('free')].join()); ok(G.every((x) => x.u > 0.9), '도는 동안 스스로 선다', [n, S('u')].join()); ok(G.every((x) => x.slide < 0.5), '놓으면 제자리에서 돈다', [n, S('slide')].join()); }
    { const g = new Game(RAPIER, { players: 1, seed: 5, map: 'snow', diff: 0 }); g.stage(makeCombo('crazy', 'heavy', 'sloth')); step(g, HOLD, 2); const w = turn(g, HOLD, 2); ok(Math.abs(w) < 0.1 && !g.players[0].swingX, '돌지 않는 물건은 안 돈다', w.toFixed(2)); g.world.free(); }
    for (const n of [1, 2]) for (const noun of ['cake', 'fish']) { const g = new Game(RAPIER, { players: n, seed: 5, map: 'neon', diff: 3 }); g.stage(makeCombo('crazy', 'spinning', noun)); const k = g.lv.solids(3).filter((q) => q.h[2] < 0.8 && q.h[0] > 2.5 && q.c[1] > 16.5)[0], y = k.c[1] + k.h[1], t0 = g.cargo.root.body.translation(); for (const q of g.cargo.parts) { const t = q.body.translation(); q.body.setTranslation({ x: t.x - t0.x + k.c[0], y: t.y - t0.y + y + 0.1, z: t.z - t0.z + k.c[2] }, true); } g.players.forEach((p, i) => p.teleport({ x: k.c[0] + (i ? 1.7 : -1.7), y: y + 0.1, z: k.c[2], yaw: i ? -Math.PI / 2 : Math.PI / 2 })); g.rescues = 0;
      step(g, (p) => (p.grips || g.runTime > 2 ? HOLD : { ...HOLD, x: Math.sign(k.c[0] - p.pos.x) * 0.6 }), 8); ok(g.players.every((p) => p.state === 'walk' && p.pos.y > y), '좁은 널빤지 위에서 가만히 들고 있으면 끌려 떨어지지 않는다', [n, noun, g.players.map((p) => p.state + p.pos.y.toFixed(1)), y.toFixed(1), g.phase].join()); g.world.free(); }
    const T = culpritText({ solo: true, kind: 'fall', combo: makeCombo('quite', 'spinning', 'cake'), culprit: findCulprit({ kind: 'fall', failT: 10, slips: [{ t: 9.5, p: 0, why: 'fall', how: 'fell', by: 'spin' }], holding: [] }) }, ['가']); ok(T[1] === '빙글 돌다가 떨어졌어', '영수증에 돌다가 떨어졌다고 적힌다', T.join()); }
  for (const adv of ['slightly', 'crazy']) { const f = carry(adv, 'floaty', 'cake', 12); ok(f.r.rise > 0.12 && f.r.rise <= f.g.cargo.riseMax + 1e-6 && f.g.cargo.riseMax < 0.9, '떠오르는 물건은 잡고 있으면 상한까지만 뜬다', [adv, f.r.rise.toFixed(2)].join()); f.g.world.free(); }
  for (const [adv, noun] of [['slightly', 'cake'], ['quite', 'sloth'], ['needlessly', 'fridge']]) { const g = new Game(RAPIER, { players: 1, seed: 5, map: 'hill', diff: 1 }); g.stage(makeCombo(adv, 'floaty', noun)); step(g, { ...NONE, grab: true }, 1.6, () => false); step(g, NONE, 5, () => false); let lo = 9, hi = 0; for (let i = 0; i < 180; i++) { g.step([NONE]); lo = Math.min(lo, g.cargo.low); hi = Math.max(hi, g.cargo.low); } ok(g.phase === 'carry' && lo > 0.3 && hi < 1.6, '약하게 떠오르는 물건은 놓으면 떠올라 손 닿는 높이에 머문다', [adv, noun, lo.toFixed(2), hi.toFixed(2)].join()); g.world.free(); }
}
console.log(bad ? `규칙 ${n}개 중 ${bad}개 어긋남` : `규칙 ${n}개 모두 통과`); process.exit(bad ? 1 : 0);
