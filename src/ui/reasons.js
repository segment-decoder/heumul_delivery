// 영수증의 범인 칸: 왜 망했는지 한마디로. 까닭은 sim/cause.js가 적어 두고 sim/culprit.js가 고른다

import { withJosa } from './josa.js';

// 벽의 이름표(sim/kit.js가 붙인 tag)와 장애물 이름을 사람 말로
const NAME = {
  wall: '벽', lintel: '문틀', curb: '담', house: '집 벽', stair: '계단', cliff: '절벽', rock: '바위', bank: '눈 담', cushion: '눈 더미', rail: '난간', stall: '좌판', off: '비탈',
  gate: '대문', bridge: '다리', gondola: '곤돌라', lift: '승강기', crumble: '돌다리', belt: '벨트', bike: '오토바이', swing: '간판', ball: '눈덩이', stomp: '돌머리', twister: '회오리',
};
// 무엇에 부딪혔나. 바닥으로 깔린 것의 옆면에 걸렸으면 턱이다
export const wallName = (what, how) => (how === 'floor' ? (what === 'stair' ? '계단' : '바닥') : NAME[what] || '턱');

// {이} {을} {과} {}: 물건 이름을 넣는 자리
const fill = (t, noun = '물건') => t && t.replace(/\{(.?)\}/g, (_, k) => (k ? withJosa(noun, k) : noun));

// 어떻게 놓쳤는지
const HOW = {
  hole: '구멍에서 안 뛰었어', arm: '팔이 끝까지 늘어났어', wet: '손이 미끄러졌어', flop: '팔딱이는 바람에 놓쳤어', wake: '{이} 화들짝 깨는 바람에 놓쳤어', hot: '뜨거워서 놓쳤어',
  tired: '손힘이 다 풀렸어', watch: '구경만 하고 안 들어 줬어', absent: '떨어져서 자리를 비웠어',
  release: '그냥 손을 놨어', put: '하필 거기 내려놨어', knock: '부딪혀 넘어졌어', fell: '먼저 떨어졌어', flat: '밟혀서 납작해졌어',
};
// 끝까지 들고 있었는데 까닭도 없으면 물건이 어디에 부딪혔는지. 돌아서다가 휘둘러 박은 것과 걸어가 박은 것을 가른다
const HURT = {
  floor: (c) => `든 채로 ${wallName(c.what, 'floor')}에 찧었어`, wall: (c) => (c.what ? `{을} ${wallName(c.what)}에 박았어` : '든 채로 들이박았어'),
  swing: (c) => `홱 돌다가 ${wallName(c.what)}에 박았어`, out: () => '물건을 길 밖으로 내밀었어',
};
// 발이 길에서 빠진 까닭 (무엇에 떠밀린 게 아닐 때)
const FELL = { self: '길 밖으로 걸어 나갔어', jump: '뛰다가 길 밖으로 나갔어', ice: '얼음에 미끄러졌어', drag: '물건에 끌려 떨어졌어', spin: '빙글 돌다가 떨어졌어', gap: '돌이 꺼진 자리로 걸어갔어', hole: '다리 구멍에 빠졌어' };
// 무엇에 떠밀렸는지. fell 발이 빠짐, knock 넘어짐, arm 팔이 끊어짐, held 든 채로 망함, free 아무도 안 잡고 있었음
const BY = {
  wind: { fell: '칼바람에 날아갔어', arm: '칼바람에 손이 빠졌어', held: '칼바람을 못 버텼어', free: '두고 간 사이 바람이 채 갔어' },
  ball: { fell: '눈덩이에 밀려 떨어졌어', knock: '눈덩이에 치였어', arm: '눈덩이에 치여 놓쳤어', held: '눈덩이를 못 피했어', free: '두고 간 사이 눈덩이가 치고 갔어' },
  bike: { fell: '오토바이에 밀려 떨어졌어', knock: '오토바이에 치였어', arm: '오토바이에 치여 놓쳤어', held: '오토바이를 못 피했어', free: '두고 간 사이 오토바이가 치고 갔어' },
  swing: { fell: '간판에 밀려 떨어졌어', knock: '간판에 맞았어', arm: '간판에 맞고 놓쳤어', held: '간판을 못 피했어', free: '두고 간 사이 간판이 치고 갔어' },
  stomp: { fell: '돌머리에 밟히고 떨어졌어', flat: '돌머리에 밟혀 납작해졌어', arm: '돌머리에 찍혀 놓쳤어', held: '돌머리 밑으로 들어갔어', free: '돌머리 밑에 두고 갔어' },
  twister: { fell: '회오리에 날아갔어', knock: '회오리에 휘말렸어', arm: '회오리에 손이 빠졌어', held: '회오리에 들어갔어', free: '두고 간 사이 회오리가 채 갔어' },
  sand: { fell: '모래에 쓸려 갔어', arm: '모래에 쓸려 손이 빠졌어', held: '모래를 못 버텼어', free: '두고 간 사이 모래에 쓸려 갔어' },
  belt: { fell: '벨트에 실려 갔어', arm: '벨트에 실려 가다 놓쳤어', held: '벨트를 못 버텼어', free: '벨트 위에 두고 갔어' },
  crumble: { fell: '밟은 돌이 꺼졌어', arm: '돌이 꺼져서 놓쳤어', held: '돌이 꺼질 때까지 서 있었어', free: '꺼지는 돌에 두고 갔어' },
  gondola: { fell: '곤돌라가 가는데 내렸어', arm: '곤돌라가 가는데 놓쳤어', held: '가는 곤돌라 밖으로 내밀었어', free: '가는 곤돌라에 두고 내렸어' },
  gondola0: { fell: '곤돌라가 안 떠났는데 내렸어', held: '곤돌라가 안 떠났는데 내밀었어' },
  lift: { fell: '승강기가 가는데 내렸어', arm: '승강기가 가는데 놓쳤어', held: '가는 승강기 밖으로 내밀었어', free: '가는 승강기에 두고 내렸어' },
  lift0: { fell: '승강기가 안 떠났는데 내렸어', held: '승강기가 안 떠났는데 내밀었어' },
  gate: { fell: '대문에 밀려 떨어졌어', knock: '대문에 치였어', arm: '대문에 치여 놓쳤어', held: '닫히는 대문에 끼웠어', free: '대문 앞에 두고 갔어' },
  door: { fell: '냉장고 문에 맞고 떨어졌어', knock: '냉장고 문에 맞았어' },
  cargo: { fell: '물건에 받혀 떨어졌어', knock: '물건에 받혔어' },
  snap: { fell: '끈적이가 쩍 떨어지는 바람에 튕겨 나갔어', arm: '끈적이에 손이 딸려 갔어', held: '끈적이가 떨어지며 튕겼어', free: '끈적이에 붙여 두고 갔어' },
  flee: { fell: '달아나는 {}에 끌려 나갔어', arm: '{이} 손을 뿌리치고 내뺐어', held: '달아나는 {을} 못 붙들었어', free: '두고 간 사이 {이} 달아났어' },
  doze: { fell: '잠든 {}에 기대다 떨어졌어', arm: '잠든 {}에 팔이 빠졌어', held: '잠든 {을} 못 받쳤어', free: '두고 간 사이 {이} 졸다 넘어갔어' },
  drop: { fell: '높은 데서 굴러떨어졌어', knock: '높은 데서 떨어져 뒹굴었어' },
};
const slipText = (c) => BY[c.by]?.[c.how] || (c.how === 'fell' ? FELL[c.by] : BY[c.by]?.arm) || HOW[c.how] || '마지막으로 손을 놨어';
const together = (c) => ({ arm: BY[c.by]?.arm || '서로 잡아당기다 놓쳤어', release: '거의 동시에 손을 놨어', both: '거의 동시에 손을 놨어', pulled: '물건에 같이 끌려갔어' }[c.how] || `둘 다 ${slipText(c)}`);
const heldText = (c) => BY[c.by]?.held || HURT[c.hurt]?.(c);

export function culpritText(res, names) { const [who, why] = reason(res, names); return [who, fill(why, res.combo?.noun.ko)]; }
function reason(res, names) {
  const c = res.culprit;
  if (c.why === 'giveup') return ['공동 포기', ''];
  if (c.why === 'gravity') return ['중력', BY[c.by]?.free || '아무도 안 잡고 있었어'];
  if (res.solo) return ['너', c.why === 'slip' ? slipText(c) : heldText(c) || '너밖에 없었어'];
  const n = c.who.map((i) => names[i]).join(', '), both = c.who.length > 1;
  if (c.why === 'slip') return [n, both ? together(c) : slipText(c)];
  return [n, heldText(c) || (both ? '끝까지 들고 있었어' : '그때 혼자 들고 있었어')];
}
