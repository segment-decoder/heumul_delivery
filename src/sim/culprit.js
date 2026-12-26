// 10번: 범인은 위에서부터 맞는 걸로 정한다.
// slips: [{ t, p, how }] 시간순 (how: 어떻게 놓쳤는지, 영수증에 그대로 쓴다), holding: 실패 순간 잡고 있던 사람 번호들
// habit: 그때 날뛰던 부사 버릇 (든 채로 망했을 때 까닭으로 적는다)
export function findCulprit({ kind, failT, slips, holding, habit }) {
  if (kind === 'giveup') return { who: [], why: 'giveup' };
  const last = slips[slips.length - 1];
  if (last && (kind === 'ascend' || failT - last.t <= 2.5)) {
    const who = [last.blame ?? last.p];
    // 거의 동시에 (0.25초 안) 놓쳤으면 공동 범인
    for (let i = slips.length - 2; i >= 0; i--) if (last.blame === undefined && last.t - slips[i].t <= 0.25 && !who.includes(slips[i].p)) who.push(slips[i].p);
    return { who: who.sort(), why: 'slip', how: last.how };
  }
  if (holding.length) return { who: [...holding].sort(), why: 'holding', how: habit || undefined };
  return { who: [], why: 'gravity' };
}

export const GRADE = (hp) => (hp >= 70 ? { stars: 3, label: '멀쩡함' } : hp >= 35 ? { stars: 2, label: '금 감' } : hp > 0 ? { stars: 1, label: '박살 직전' } : { stars: 0, label: '박살' });
