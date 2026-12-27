// 10번: 범인은 위에서부터 맞는 걸로 정한다.
import { SPAN } from './cause.js';
// slips: [{ t, p, how, by }] 시간순 (how: 어떻게 놓쳤는지, by: 무엇에 떠밀렸는지. 영수증에 그대로 쓴다), holding: 실패 순간 잡고 있던 사람 번호들
// offs: [{ p, t, by, held }] 발이 길에서 빠진 사람들 (cause.js), by: 물건이 무엇에 떠밀렸는지, hurt: 든 채로 망했을 때 floor 바닥에 찧음 / wall 벽에 박음 / swing 돌다가 휘둘러 박음 / out 길 밖으로 내밂, what: 무엇에 박았는지
const PULLED = new Set(['arm', 'release', 'fell']); // 딸려 가다 놓친 것
const OWN = new Set(['self', 'jump', 'ice']);           // 아무것도 안 밀었는데 나간 것
const CALM = new Set(['put']);                       // 제대로 내려놓은 것
const ROLL = 8;                                      // 놓친 물건이 이만큼(초) 안에 굴러가 깨지면 놓친 사람 탓
const CHAIN = 1.7, SAME = 0.25, FRESH = 2.5;        // 누가 빠지고 이만큼(초) 안에 놓쳤으면 딸려 간 것 / 이만큼 안이면 동시 / 이보다 오래된 일은 잊는다

// 물건을 길 밖으로 데리고 나간 사람: 물건을 든 채 발이 먼저 빠진 사람. 물건에 끌려간 것은 빼고, 잇달아 빠졌으면 맨 먼저 빠진 사람부터 따진다
function taker({ kind, failT, offs, last, slips, holding }) {
  if (kind === 'ascend' || last?.blame !== undefined) return null;
  const E = offs.filter((o) => o.held && o.by !== 'drag' && failT - o.t <= FRESH + 0.6).sort((a, b) => a.t - b.t); if (!E.length) return null;
  let i = E.length - 1; while (i > 0 && E[i].t - E[i - 1].t <= CHAIN) i--;
  const e = E[i], G = E.filter((o) => o.t >= e.t && o.t - e.t <= SAME), who = [...new Set(G.map((o) => o.p))].sort();
  // 발이 빠지는 그 순간 친구도 같은 까닭으로 놓쳤으면 한 사람 탓이 아니다
  const mine = slips.filter((s) => s.p === e.p && Math.abs(s.t - e.t) <= SAME); if (mine.some((m) => slips.some((s) => s.p !== e.p && s.how === m.how && !PULLED.has(s.how) && Math.abs(s.t - m.t) <= SAME))) return null;
  // 그 뒤에 다른 사람이 놓쳤는데, 딸려 가다 놓친 것이 아니면 그 사람 탓이다. 나간 사람이 계속 매달려 있었으면 오래 버티다 놓쳐도 딸려 간 것이다
  const hung = last && (holding.includes(e.p) || slips.some((s) => s.p === e.p && s.t >= last.t - SAME));
  if (last && !who.includes(last.p) && last.t > e.t && (!PULLED.has(last.how) || (last.t - e.t > CHAIN && !hung))) return null;
  return { who, why: 'slip', how: 'fell', by: (G.find((o) => !OWN.has(o.by)) || e).by, t: e.t };
}

export function findCulprit({ kind, failT, slips, holding, offs = [], by, hurt, what }) {
  if (kind === 'giveup') return { who: [], why: 'giveup' };
  const last = slips[slips.length - 1], fresh = last && (kind === 'ascend' || failT - last.t <= FRESH);
  if (kind === 'break' && by && holding.length) return { who: [...holding].sort(), why: 'holding', by }; // 들고 있는 물건을 무언가가 들이받아 깼다
  const out = taker({ kind, failT, offs, last: fresh ? last : null, slips, holding }); if (out) return out;
  if (fresh) {
    const who = [last.blame ?? last.p]; let how = last.how;
    // 거의 동시에 (0.25초 안) 놓쳤으면 공동 범인
    for (let i = slips.length - 2; i >= 0; i--) if (last.blame === undefined && last.t - slips[i].t <= SAME && !who.includes(slips[i].p)) { who.push(slips[i].p); if (slips[i].how !== how) how = [how, slips[i].how].every((h) => h === 'arm' || h === 'fell' || h === 'pulled') ? 'pulled' : 'both'; }
    return { who: who.sort(), why: 'slip', how, by: last.by, t: last.t };
  }
  if (holding.length) return { who: [...holding].sort(), why: 'holding', by, hurt, what };
  if (last && !by && failT - last.t <= ROLL && !CALM.has(last.how)) return { who: [last.blame ?? last.p], why: 'slip', how: last.how, by: last.by, t: last.t }; // 놓친 물건이 굴러가 깨졌다. 그새 아무도 다시 안 잡았으면 놓친 사람 탓
  return { who: [], why: 'gravity', by };
}

// 의리상: 남이 물건을 데리고 나갔는데도 붙잡고 있던 사람 [{ p, how }].
// how: held 끝까지 붙잡고 있었음 / arm 팔이 빠질 때까지 버팀 / follow 뒤따라 걸어 나감. 동시에 놓쳤거나, 제 손으로 놓았거나, 자기도 무엇에 떠밀렸으면 상은 없다
export function loyalOf({ kind, culprit: c, slips, holding, offs = [], players }) {
  if (kind !== 'fall' || players < 2 || c.why !== 'slip' || c.t === undefined) return [];
  const out = [];
  for (let p = 0; p < players; p++) {
    if (c.who.includes(p)) continue; const off = offs.filter((o) => o.p === p && o.t >= c.t).pop(), mine = slips.filter((s) => s.p === p && s.t >= c.t - SAME), last = mine[mine.length - 1];
    if (off && (SPAN[off.by] || off.by === 'gap' || off.by === 'hole')) continue;
    if (last && last.t - c.t <= SAME && !holding.includes(p)) continue;
    if (holding.includes(p) ? !mine.length : last?.how === 'fell') out.push({ p, how: off?.by === 'self' ? 'follow' : 'held' });
    else if (last?.how === 'arm') out.push({ p, how: 'arm' });
  }
  return out;
}

export const GRADE = (hp) => (hp >= 70 ? { stars: 3, label: '멀쩡함' } : hp >= 35 ? { stars: 2, label: '금 감' } : hp > 0 ? { stars: 1, label: '박살 직전' } : { stars: 0, label: '박살' });
