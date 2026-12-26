// 영수증 글: 범인 이유와 한줄평
const recent = []; // 최근에 나온 말은 피한다
const pick = (l, r) => { const f = l.filter((x) => !recent.includes(x)), m = f.length ? f : [...l].sort((a, b) => recent.lastIndexOf(a) - recent.lastIndexOf(b)).slice(0, Math.ceil(l.length / 2)), v = m[Math.floor(r() * m.length) % m.length]; recent.push(v); if (recent.length > 8) recent.shift(); return v; };
const LINES = {
  break: ['고객님이 울고 계십니다', '조립식인 줄 알았습니다', '배송은 됐습니다. 여러 번에 나눠서요', '"파손 주의" 스티커도 깨졌습니다', '지금부터 퍼즐로 분류합니다', '포장지는 무사합니다. 없었으니까요'],
  fall: ['바다로 배달됐습니다', '받는 분: 물고기', '중력이 먼저 받아 갔습니다', '주소는 맞는데 높이가 틀렸습니다', '갈매기가 서명했습니다', '수심 배송은 추가 요금입니다'],
  ascend: ['하늘나라 배달은 추가 요금입니다', '우주에서 반송될 예정입니다', '위성이 수령했습니다', '배달지 고도를 확인해 주세요', '잡고 있으라고 했잖아요'],
  giveup: ['물건보다 사람이 먼저 지쳤습니다', '합의하에 없던 일로 합니다', '포기도 배송 상태의 하나입니다', '물건은 그 자리에서 잘 지낸답니다'],
};
// 동네마다 떨어진 곳이 다르다. wet: 물에 빠졌을 때
const FALL = {
  hill: ['옆집 옥상으로 오배송됐습니다', '지름길이라고 했습니다'],
  snow: ['눈 속에 보관 중입니다. 봄에 찾아가세요', '산 아래 지점으로 이관됐습니다', '냉동 보관 상태는 최상입니다', '눈사람이 대신 받았습니다', '썰매를 탄 건 물건뿐입니다'],
  neon: ['아랫길 포장마차로 오배송됐습니다', '택시 지붕에 배달됐습니다', '1층 손님이 먼저 받으셨습니다', '비보다 빨리 떨어졌습니다', '승강기보다 빨랐습니다'],
  canyon: ['천 년 뒤에 유물로 발굴됩니다', '독수리가 서명했습니다', '메아리만 돌아왔습니다', '협곡 바닥에 잘 보관 중입니다'],
  river: ['강물이 먼저 받아 갔습니다', '하류 지점으로 이관됐습니다', '래프팅은 추가 요금입니다'],
};
const SEA = /바다|물고기|갈매기|수심|귀가/;
const NOUN = {
  giraffe: { ok: ['현관문은 기린 키로 재지 않았습니다', '고객님 댁 천장이 걱정입니다'], break: ['목이 길어서 슬픈 조각들', '기린은 끝까지 평온했습니다'], fall: ['목만 먼저 도착했습니다'], ascend: ['키가 더 컸습니다'] },
  cake: { ok: ['촛불은 고객님이 끄시면 됩니다', '손가락 자국은 장식입니다'], break: ['생일이 없던 일이 됐습니다', '촛불보다 먼저 꺼졌습니다'], fall: ['갈매기의 생일을 축하합니다'] },
  sloth: { ok: ['본인은 아직 출발 전인 줄 압니다', '걸어왔으면 내년에 도착했습니다'], break: ['나무늘보는 아직 눈치채지 못했습니다'], fall: ['떨어지는 중에도 하품을 했습니다'], ascend: ['태어나서 제일 빨랐습니다'] },
  fridge: { ok: ['안에 있던 달걀까지 무사합니다', '설치는 셀프입니다'], break: ['반찬까지 전부 배달 완료'], fall: ['김치가 바다에 간을 했습니다'], ascend: ['냉장고가 구름을 얼리는 중입니다'] },
  fish: { ok: ['바다를 두고 굳이 배달시키셨습니다', '물은 별도 구매입니다'], break: ['회는 주문하신 적이 없습니다'], fall: ['물고기가 별점 다섯 개를 줬습니다', '사실상 귀가입니다'], ascend: ['날치였을지도 모릅니다'] },
  glass: { ok: ['심장은 저희가 졸였습니다', '설거지는 고객님 몫입니다'], break: ['건배!', '투명해서 더 안 보이게 됐습니다'], fall: ['바다에게 한 잔 권했습니다'] },
};
// 부사마다 한마디
const ADV = {
  quickly: { ok: ['총알 배송이 이런 뜻이었군요', '물건보다 배달원이 먼저 도착했습니다'], break: ['과속 벌점은 배달원 부담입니다', '빨리 온 만큼 잘게 왔습니다'], fall: ['길이 끝났는데 발은 안 끝났습니다'] },
  vigorously: { ok: ['끝까지 놓지 않은 손에 박수를', '로켓 배송인데 걸어왔습니다'], break: ['로켓 배송이 정말 로켓이었습니다', '힘은 좋았습니다. 방향이 문제였죠'], fall: ['궤도 진입에 실패했습니다'] },
  fiercely: { ok: ['맞으면서 배운 배달입니다', '판정승입니다'], break: ['케이오로 끝났습니다', '물건도 배달원도 졌습니다'], fall: ['링 밖으로 떨어졌습니다'] },
  leisurely: { ok: ['쉬엄쉬엄 왔는데 도착은 했습니다', '물건이 휴가를 마쳤습니다'], break: ['쉬는 데는 이유가 있었습니다', '오래오래 쉬게 됐습니다'], fall: ['바닥에서 계속 쉬는 중입니다'] },
  politely: { ok: ['예의는 배달비에 없습니다', '물건이 먼저 인사드렸습니다'], break: ['이마가 바닥보다 약했습니다', '마지막까지 예의는 발랐습니다'], fall: ['절벽에도 인사드렸습니다'] },
  gracefully: { ok: ['앙코르는 안 받습니다', '배달원이 아직도 돌고 있습니다'], break: ['무대가 좁았습니다', '착지 점수 0점입니다'], fall: ['커튼콜은 바닥에서 하겠습니다'] },
  slyly: { ok: ['눈치 싸움에서 이겼습니다', '곧장 온 척하겠습니다'], break: ['저는 못 봤습니다', '슬쩍 깨졌습니다'], fall: ['분명히 똑바로 갔습니다', '옆길도 길입니다'] },
  excitedly: { ok: ['박자는 정확했습니다', '이웃집에서 시끄럽다고 합니다'], break: ['마지막 곡이었습니다', '흥이 물건보다 오래갔습니다'], fall: ['신나서 길을 못 봤습니다', '무대에서 내려가셨습니다'] },
  bravely: { ok: ['벽이 먼저 비켰습니다', '기사님이 정말 기사님이었습니다'], break: ['벽은 무사합니다', '용기와 내구성은 다릅니다'], fall: ['용기가 길보다 길었습니다'] },
};
const OK = { 3: ['고객님이 의심하기 시작했습니다', '이게 되네', '누가 봐도 우연입니다', '흠집 하나 없음. 사람만 빼고', '이 영수증은 액자에 넣으세요'], 2: ['고객님이 금을 디자인으로 아십니다', '약간의 사용감이 있습니다', '테이프 값은 별도입니다', '살살 다루라고 전해 주세요'], 1: ['숨 쉬면 깨집니다', '도착은 했습니다. 도착만요', '고객님, 재채기 금지입니다', '문 닫는 소리에 조심하세요'] };
export function oneLiner(res, rnd) {
  const own = NOUN[res.combo.noun.id], hb = ADV[res.combo.adv.id]?.[res.ok ? 'ok' : res.kind]; if (hb && !(res.ok && res.stars < 2) && rnd() < 0.4) return pick(hb, rnd); if (res.ok) { if (res.rescued && rnd() < 0.6) return '풍선값은 배달비에 포함됐습니다'; if (res.diff === 3 && rnd() < 0.5) return pick(['불맛인데 안 매우신가 봅니다', '손에서 연기가 납니다', '이 정도면 흐물이 아니라 단단입니다'], rnd); return pick(res.stars === 3 && rnd() < 0.4 ? own.ok : OK[res.stars], rnd); }
  const sea = res.map === 'hill' && res.wet, n = (own?.[res.kind] || []).filter((x) => sea || res.kind !== 'fall' || !SEA.test(x)); if (n.length && rnd() < 0.45) return pick(n, rnd);
  if (res.kind === 'fall' && !sea) return pick(LINES.fall.filter((x) => !SEA.test(x)).concat(res.wet ? FALL.river : FALL[res.map]), rnd); return pick(LINES[res.kind], rnd);
}
// 어떻게 놓쳤는지: 왜 망했는지 한마디로 말할 수 있어야 한다
const HOW = {
  hole: '구멍에서 안 뛰었어', arm: '팔이 끝까지 늘어났어', wet: '손이 미끄러졌어', flop: '팔딱이는 바람에 놓쳤어',
  punch: '주먹에 맞고 놓쳤어', rest: '쉬는 애를 잡아끌었어',
  bow: '절하는 이마에 받혔어', twirl: '빙글 돌다 놓쳤어', sneak: '옆으로 새는 데 딸려 갔어',
  dance: '점프 박자를 놓쳤어', charge: '벽에 들이받고 놓쳤어', pinch: '벽 사이에 꼈어',
  tired: '손힘이 다 풀렸어', watch: '구경만 하고 안 들어 줬어', absent: '떨어져서 자리를 비웠어',
  release: '그냥 손을 놨어', put: '하필 거기 내려놨어', knock: '부딪혀 넘어졌어', fell: '먼저 떨어졌어', flat: '밟혀서 납작해졌어',
};
// 끝까지 들고 있었는데도 망했으면, 그때 물건이 무슨 버릇을 부리고 있었는지
const HELD = { bow: '절하는 걸 못 말렸어', twirl: '빙글 도는 걸 못 버텼어', sneak: '옆으로 새는 걸 못 봤어', rest: '쉬는 걸 못 깨웠어', dance: '신나서 뛰는 걸 못 따라갔어', charge: '들이받는 걸 못 말렸어' };
export function culpritText(res, names) {
  const c = res.culprit, how = (res.combo?.adv.how === 'throw' && c.how === 'release' ? '놓으면 날아간다니까' : HOW[c.how]) || '마지막으로 손을 놨어';
  if (c.why === 'giveup') return ['공동 포기', ''];
  if (c.why === 'gravity') return ['중력', '아무도 안 잡고 있었어'];
  if (res.solo) return ['너', c.why === 'slip' ? how : HELD[c.how] || '너밖에 없었어'];
  const n = c.who.map((i) => names[i]).join(', '), both = c.who.length > 1;
  if (c.why === 'slip') return [n, both ? '거의 동시에 손을 놨어' : how];
  return [n, HELD[c.how] ? HELD[c.how] : both ? '끝까지 들고 있었어' : '그때 혼자 들고 있었어'];
}
export const mmss = (t) => `${Math.floor(t / 60)}분 ${String(Math.floor(t % 60)).padStart(2, '0')}초`;
// 두고 가면 물건이 부르는 말. 물건마다 한마디씩, 번갈아 나온다
const LOST = {
  giraffe: ['위에서 다 보여. 돌아와', '목 빠지게 기다린다'], cake: ['촛불 꺼진다?', '나 먹고 가는 거 아니지?'], sloth: ['천… 천히… 와…', '나보다 느리면 어떡해'],
  fridge: ['문 열고 기다린다?', '나 두고 야식 먹어?'], fish: ['나 말라…', '물이라도 주고 가'], glass: ['나 혼자 두면 깨진다?', '지금 쨍그랑할까?'],
};
// 돌아오기 시작하면
const HOME = { giraffe: '머리꼭지 보인다!', cake: '초 하나 더 켤게', sloth: '빠… 르… 네…', fridge: '문 닫고 기다릴게', fish: '물 가져왔지?', glass: '살살 와, 살살' };
export const homeLine = (noun) => HOME[noun] || '어, 온다 온다';
export const lostLine = (noun, n) => { const L = [...(LOST[noun] || []), '나 두고 가?', '저기요, 배달은요?']; return L[n % L.length]; };
