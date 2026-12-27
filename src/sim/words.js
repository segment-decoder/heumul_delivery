// 7번 단어표. 명사 = 모양과 무게, 형용사 = 성질 하나, 부사 = 성질의 세기 또는 버릇 하나.

export const ADVERBS = [
  // 세기: 성질이 얼마나 심한지. lv는 소품 크기 (0~4)
  { id: 'slightly', ko: '살짝', s: 0.5, lv: 0 },
  { id: 'quite', ko: '꽤', s: 1.0, lv: 1 },
  { id: 'very', ko: '엄청', s: 1.8, lv: 3 },
  { id: 'crazy', ko: '미친 듯이', s: 2.5, lv: 4 },
  // 버릇: 언제 날뛰는지 (manner.js). 성질의 세기는 모두 같다. tip은 뽑힌 뒤 화면 아래에 나오는 한 줄 규칙
  // odd: 이 부사와 말이 안 어울려 더 웃긴 형용사. 명사까지 안 어울리면 레어
  { id: 'quickly', ko: '빠르게', s: 1.2, lv: 2, how: 'fast', odd: 'heavy', tip: '들면 발이 저절로 빨라져요. 미리 멈춰요!' },
  { id: 'vigorously', ko: '힘차게', s: 1.2, lv: 2, how: 'throw', odd: 'fragile', tip: '손을 놓으면 날아가요. 꼭 잡고 있어요!' },
  { id: 'fiercely', ko: '거세게', s: 1.2, lv: 2, how: 'punch', odd: 'bouncy', tip: '쿵 하면 주먹이 나와요. 살살 다뤄요!' },
  { id: 'leisurely', ko: '느긋하게', s: 1.2, lv: 2, how: 'rest', odd: 'flopping', tip: '자꾸 쉬었다 가요. 급하면 뛰어서 깨워요!' },
  { id: 'politely', ko: '정중하게', s: 1.2, lv: 2, how: 'bow', odd: 'slippery', tip: '멈출 때마다 절해요. 앞이 트인 데서 멈춰요!' },
  { id: 'gracefully', ko: '우아하게', s: 1.2, lv: 2, how: 'twirl', odd: 'flopping', tip: '확 틀면 빙글 돌아요. 멈췄다가 틀어요!' },
  { id: 'slyly', ko: '은근슬쩍', s: 1.2, lv: 2, how: 'sneak', odd: 'floaty', tip: '곧장 가면 옆으로 새요. 눈 반대쪽으로 당겨요!' },
  { id: 'excitedly', ko: '신나게', s: 1.2, lv: 2, how: 'dance', odd: 'heavy', tip: '하나, 둘, 셋에 맞춰 같이 뛰어요!' },
  { id: 'bravely', ko: '용감하게', s: 1.2, lv: 2, how: 'charge', odd: 'fragile', tip: '앞이 막히면 들이받아요. 미리 멈춰요!' },
  { id: 'sadly', ko: '서럽게', s: 1.2, lv: 2, how: 'weep', odd: 'bouncy', tip: '혼자 두면 울어요. 눈물에 미끄러져요!' },
  { id: 'belatedly', ko: '뒤늦게', s: 1.2, lv: 2, how: 'echo', odd: 'slippery', tip: '뛰면 한 박자 뒤에 따라 뛰어요. 기다려요!' },
];

export const ADJECTIVES = [
  { id: 'fragile', ko: '깨지기 쉬운' },
  { id: 'slippery', ko: '미끄러운' },
  { id: 'flopping', ko: '팔딱거리는' },
  { id: 'floaty', ko: '둥둥 뜨는' },
  { id: 'heavy', ko: '무거운' },
  { id: 'bouncy', ko: '출렁이는' },
];

// frag: 부딪혔을 때 금 가는 정도, tough: 이 속도(m/s)까지는 금이 안 감
export const NOUNS = [
  { id: 'giraffe', ko: '기린', mass: 42, frag: 1.0, tough: 2.3 },
  { id: 'cake', ko: '케이크', mass: 20, frag: 1.35, tough: 2.1 },
  { id: 'sloth', ko: '나무늘보', mass: 42, frag: 0.62, tough: 2.6 },
  { id: 'fridge', ko: '냉장고', mass: 84, frag: 0.5, tough: 2.6 },
  { id: 'fish', ko: '물고기', mass: 20, frag: 1.0, tough: 2.3 },
  { id: 'glass', ko: '유리잔', mass: 11, frag: 1.75, tough: 1.9 },
];

const MISMATCH = {
  floaty: ['fridge', 'giraffe', 'sloth'],
  heavy: ['cake', 'glass', 'fish'],
  fragile: ['fridge', 'sloth'],
  flopping: ['fridge', 'cake', 'glass', 'giraffe', 'sloth'],
  bouncy: ['glass', 'fridge'],
  slippery: ['sloth', 'giraffe'],
};

export const byId = (list, id) => list.find((w) => w.id === id);

export function isRare(adv, adj, noun) {
  return (adv.id === 'crazy' || adv.odd === adj.id) && MISMATCH[adj.id].includes(noun.id);
}

export function makeCombo(advId, adjId, nounId) {
  const adv = byId(ADVERBS, advId), adj = byId(ADJECTIVES, adjId), noun = byId(NOUNS, nounId);
  return { adv, adj, noun, s: adv.s, name: `${adv.ko} ${adj.ko} ${noun.ko}`, rare: isRare(adv, adj, noun) };
}

export function allCombos() {
  const out = [];
  for (const a of ADVERBS) for (const j of ADJECTIVES) for (const n of NOUNS) out.push(makeCombo(a.id, j.id, n.id));
  return out;
}

// 모든 단어 같은 확률. 직전 판의 단어는 셋 다 바로 다음 판에 안 나온다.
export function drawCombo(rand, prev) {
  const pick = (list, ban) => {
    const pool = ban ? list.filter((w) => w.id !== ban) : list;
    return pool[Math.floor(rand() * pool.length)];
  };
  return makeCombo(pick(ADVERBS, prev?.adv.id).id, pick(ADJECTIVES, prev?.adj.id).id, pick(NOUNS, prev?.noun.id).id);
}
