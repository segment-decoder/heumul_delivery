// 영수증 글: 범인 이유와 한줄평
const recent = []; // 최근에 나온 말은 피한다
const pick = (l, r) => { const f = l.filter((x) => !recent.includes(x)), m = f.length ? f : [...l].sort((a, b) => recent.lastIndexOf(a) - recent.lastIndexOf(b)).slice(0, Math.ceil(l.length / 2)), v = m[Math.floor(r() * m.length) % m.length]; recent.push(v); if (recent.length > 8) recent.shift(); return v; };
const LINES = {
  break: ['고객님이 울고 계십니다', '조립식인 줄 알았습니다', '배송은 됐습니다. 여러 번에 나눠서요', '"파손 주의" 스티커도 깨졌습니다', '지금부터 퍼즐로 분류합니다', '포장지는 무사합니다. 없었으니까요'],
  fall: ['바다로 배달됐습니다', '받는 분: 물고기', '중력이 먼저 받아 갔습니다', '주소는 맞는데 높이가 틀렸습니다', '갈매기가 서명했습니다', '수심 배송은 추가 요금입니다'],
  ascend: ['하늘나라 배달은 추가 요금입니다', '우주에서 반송될 예정입니다', '위성이 수령했습니다', '배달지 고도를 확인해 주세요', '잡고 있으라고 했잖아요'],
  giveup: ['물건보다 사람이 먼저 지쳤습니다', '합의하에 없던 일로 합니다', '포기도 배송 상태의 하나입니다', '물건은 그 자리에서 잘 지낸답니다'],
};
const NOUN = {
  giraffe: { ok: ['현관문은 기린 키로 재지 않았습니다', '고객님 댁 천장이 걱정입니다'], break: ['목이 길어서 슬픈 조각들', '기린은 끝까지 평온했습니다'], fall: ['목만 먼저 도착했습니다'], ascend: ['키가 더 컸습니다'] },
  cake: { ok: ['촛불은 고객님이 끄시면 됩니다', '손가락 자국은 장식입니다'], break: ['생일이 없던 일이 됐습니다', '촛불보다 먼저 꺼졌습니다'], fall: ['갈매기의 생일을 축하합니다'] },
  sloth: { ok: ['본인은 아직 출발 전인 줄 압니다', '걸어왔으면 내년에 도착했습니다'], break: ['나무늘보는 아직 눈치채지 못했습니다'], fall: ['떨어지는 중에도 하품을 했습니다'], ascend: ['태어나서 제일 빨랐습니다'] },
  fridge: { ok: ['안에 있던 달걀까지 무사합니다', '설치는 셀프입니다'], break: ['반찬까지 전부 배달 완료'], fall: ['김치가 바다에 간을 했습니다'], ascend: ['냉장고가 구름을 얼리는 중입니다'] },
  fish: { ok: ['바다를 두고 굳이 배달시키셨습니다', '물은 별도 구매입니다'], break: ['회는 주문하신 적이 없습니다'], fall: ['물고기가 별점 다섯 개를 줬습니다', '사실상 귀가입니다'], ascend: ['날치였을지도 모릅니다'] },
  glass: { ok: ['심장은 저희가 졸였습니다', '설거지는 고객님 몫입니다'], break: ['건배!', '투명해서 더 안 보이게 됐습니다'], fall: ['바다에게 한 잔 권했습니다'] },
};
const OK = { 3: ['고객님이 의심하기 시작했습니다', '이게 되네', '누가 봐도 우연입니다', '흠집 하나 없음. 사람만 빼고', '이 영수증은 액자에 넣으세요'], 2: ['고객님이 금을 디자인으로 아십니다', '약간의 사용감이 있습니다', '테이프 값은 별도입니다', '살살 다루라고 전해 주세요'], 1: ['숨 쉬면 깨집니다', '도착은 했습니다. 도착만요', '고객님, 재채기 금지입니다', '문 닫는 소리에 조심하세요'] };
export function oneLiner(res, rnd) { const own = NOUN[res.combo.noun.id]; if (res.ok) return pick(res.stars === 3 && rnd() < 0.4 ? own.ok : OK[res.stars], rnd); const n = own?.[res.kind]; if (n && rnd() < 0.45) return pick(n, rnd); if (res.kind === 'fall' && res.sectionIdx !== 3 && res.sectionIdx !== 2) { const l = LINES.fall.filter((x) => !/바다|물고기|갈매기|수심/.test(x)).concat(['옆집 옥상으로 오배송됐습니다', '지름길이라고 했습니다']); return pick(l, rnd); } return pick(LINES[res.kind], rnd); }
export function culpritText(res, names) {
  const c = res.culprit, solo = res.solo; if (c.why === 'giveup') return ['공동 포기', '']; if (c.why === 'gravity') return ['중력', '아무도 안 잡고 있었어'];
  if (solo) return ['너', c.why === 'slip' ? '마지막으로 손을 놨어' : '너밖에 없었어']; const n = c.who.map((i) => names[i]).join(', ');
  if (c.why === 'slip') return c.who.length > 1 ? [n, '거의 동시에 손을 놨어'] : [n, res.kind === 'ascend' ? '마지막으로 손을 놨어' : '마지막으로 손을 놨어']; return [n, c.who.length > 1 ? '끝까지 들고 있었어' : '그때 혼자 들고 있었어'];
}
export const mmss = (t) => `${Math.floor(t / 60)}분 ${String(Math.floor(t % 60)).padStart(2, '0')}초`;
