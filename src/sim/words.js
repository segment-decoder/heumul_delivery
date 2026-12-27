// 7번 단어표. 명사 = 모양과 무게, 형용사 = 성질 하나, 부사 = 성질의 세기.
// 부사는 형용사를 바꾸는 말이다. 형용사와 상관없는 버릇이나 소품을 물건에 새로 붙이지 않는다

export const ADVERBS = [
  { id: 'slightly', ko: '살짝', s: 0.5 },
  { id: 'quite', ko: '꽤', s: 1.0 },
  { id: 'vigorously', ko: '힘차게', s: 1.5 },
  { id: 'very', ko: '엄청', s: 1.8 },
  { id: 'crazy', ko: '미친 듯이', s: 2.5 },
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
  return adv.id === 'crazy' && MISMATCH[adj.id].includes(noun.id);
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

// 모든 단어 같은 확률. 직전 판의 명사와 형용사는 바로 다음 판에 안 나온다.
export function drawCombo(rand, prev) {
  const pick = (list, ban) => {
    const pool = ban ? list.filter((w) => w.id !== ban) : list;
    return pool[Math.floor(rand() * pool.length)];
  };
  return makeCombo(pick(ADVERBS).id, pick(ADJECTIVES, prev?.adj.id).id, pick(NOUNS, prev?.noun.id).id);
}
