// 앞말의 받침을 보고 조사를 고른다: withJosa('벽', '과') → '벽과', withJosa('돌머리', '과') → '돌머리와'
const PAIR = { 이: '이가', 을: '을를', 과: '과와' };
export const withJosa = (word, k) => word + PAIR[k][(word.charCodeAt(word.length - 1) - 0xac00) % 28 ? 0 : 1];
