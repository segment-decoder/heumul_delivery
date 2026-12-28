// 7번 단어표. 명사 = 모양과 무게, 형용사 = 성질 하나(재미의 핵심), 부사 = 그 성질의 세기.
// 부사는 형용사가 작동하는 방식을 바꾸지 않는다. 얼마나 센지만 정하고, 세기는 모두 다르다.

// only: 'move'면 움직임을 꾸미는 말이라 움직이는 형용사에만 붙는다 ("거세게 탱글거리는"은 되고 "거세게 무거운"은 말이 안 된다)
export const ADVERBS = [
  { id: 'slightly', ko: '살짝', s: 0.5 },
  { id: 'leisurely', ko: '느긋하게', s: 0.65, only: 'move' },
  { id: 'subtly', ko: '은근히', s: 0.75 },
  { id: 'quite', ko: '꽤', s: 1.0 },
  { id: 'needlessly', ko: '쓸데없이', s: 1.25 },
  { id: 'busily', ko: '부지런히', s: 1.35, only: 'move' },
  { id: 'vigorously', ko: '힘차게', s: 1.5, only: 'move' },
  { id: 'boisterously', ko: '요란하게', s: 1.65, only: 'move' },
  { id: 'very', ko: '엄청', s: 1.8 },
  { id: 'fiercely', ko: '거세게', s: 2.15, only: 'move' },
  { id: 'crazy', ko: '미친 듯이', s: 2.5 },
];

// 물건이 사람, 땅, 벽과 어떻게 어울리는지를 정한다. kind: 'move' 스스로 움직이는 것, 'state' 늘 그런 것. not: 말이 안 되는 부사
export const ADJECTIVES = [
  { id: 'fragile', ko: '깨지기 쉬운', kind: 'state' },
  { id: 'slippery', ko: '미끄러운', kind: 'state' },
  { id: 'flopping', ko: '팔딱거리는', kind: 'move' },
  { id: 'floaty', ko: '떠오르는', kind: 'move' },
  { id: 'heavy', ko: '무거운', kind: 'state' },
  { id: 'bouncy', ko: '탱글거리는', kind: 'move' },
  { id: 'sticky', ko: '끈적이는', kind: 'state' },
  { id: 'hot', ko: '뜨거운', kind: 'state' },
  { id: 'spinning', ko: '빙글빙글 도는', kind: 'move' },
  { id: 'fleeing', ko: '달아나는', kind: 'move' },
  { id: 'dozing', ko: '졸고 있는', kind: 'move', not: ['vigorously', 'fiercely'] },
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
  sticky: ['fridge', 'glass'],
  hot: ['fridge', 'fish'],
  spinning: ['fridge', 'sloth', 'giraffe'],
  fleeing: ['fridge', 'sloth', 'cake'],
  dozing: ['fridge', 'cake', 'glass'],
};

export const byId = (list, id) => list.find((w) => w.id === id);

export function isRare(adv, adj, noun) {
  return adv.id === 'crazy' && MISMATCH[adj.id].includes(noun.id);
}

export function makeCombo(advId, adjId, nounId) {
  const adv = byId(ADVERBS, advId), adj = byId(ADJECTIVES, adjId), noun = byId(NOUNS, nounId);
  return { adv, adj, noun, s: adv.s, name: `${adv.ko} ${adj.ko} ${noun.ko}`, rare: isRare(adv, adj, noun) };
}

// 부사와 형용사가 말이 되나
export const fits = (adv, adj) => (!adv.only || adv.only === adj.kind) && !adj.not?.includes(adv.id);

export function allCombos() {
  const out = [];
  for (const a of ADVERBS) for (const j of ADJECTIVES) if (fits(a, j)) for (const n of NOUNS) out.push(makeCombo(a.id, j.id, n.id));
  return out;
}

// 형용사와 명사는 똑같은 확률로, 부사는 그 형용사에 말이 되는 것 중에서 똑같은 확률로. 직전 판의 명사와 형용사는 바로 다음 판에 안 나온다.
export function drawCombo(rand, prev) {
  const pick = (list) => list[Math.floor(rand() * list.length)], but = (list, id) => list.filter((w) => w.id !== id);
  const adj = pick(but(ADJECTIVES, prev?.adj.id)), adv = pick(ADVERBS.filter((a) => fits(a, adj))), noun = pick(but(NOUNS, prev?.noun.id));
  return makeCombo(adv.id, adj.id, noun.id);
}
