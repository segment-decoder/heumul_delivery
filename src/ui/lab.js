// 체험 모드: 부사·형용사·명사를 직접 골라 바로 들어 보는 창. 첫 화면, 잠깐 멈춤, 영수증에서 연다. 여기서 한 판은 기록에 안 남는다.
import { ADVERBS, ADJECTIVES, NOUNS, byId, fits, makeCombo } from '../sim/words.js';

const ROWS = [['adv', '부사', ADVERBS], ['adj', '형용사', ADJECTIVES], ['noun', '명사', NOUNS]];
export const LAB = `<div id="lab" role="dialog" aria-label="체험 모드"><div class="box"><h2>체험 모드</h2>
${ROWS.map(([k, ko, L]) => `<div class="words nav" role="radiogroup" aria-label="${ko}" data-row="${k}"><span>${ko}</span><div>${L.map((w) => `<button class="chip" role="radio" data-id="${w.id}">${w.ko}</button>`).join('')}</div></div>`).join('')}
<div class="acts nav"><button class="btn pri" data-n="1">혼자 하기</button><button class="btn pri" data-n="2">둘이 하기</button><button class="btn pri" data-n="0">이걸로 시작</button><button class="btn" data-n="x">닫기</button></div></div></div>`;

export class Lab {
  // pick: 지난번에 고른 세 낱말, go(combo, n): 시작 (n = 0이면 하던 인원 그대로), changed(pick): 고른 것 저장
  constructor(root, pick, { go, changed, closed }) {
    this.el = root.querySelector('#lab'); this.on = false; this.closed = closed; this.changed = changed; this.pick = ROWS.map(([, , L], i) => (byId(L, pick?.[i]) || L[[3, 4, 1][i]]).id);
    for (const b of this.el.querySelectorAll('.chip')) b.addEventListener('click', () => this.choose(b.closest('.words').dataset.row, b.dataset.id));
    for (const b of this.el.querySelectorAll('.acts button')) b.addEventListener('click', () => { const n = b.dataset.n; b.blur(); if (n === 'x') return this.close(); this.show(false); go(this.combo, +n); });
    this.choose();
  }
  get combo() { return makeCombo(...this.pick); }
  // 안 어울리는 부사는 못 고른다. 형용사를 바꿔서 지금 부사가 안 어울리면 세기가 가장 가까운 부사로 옮긴다
  choose(row, id) {
    if (row) this.pick[ROWS.findIndex((r) => r[0] === row)] = id; const adj = byId(ADJECTIVES, this.pick[1]), adv = byId(ADVERBS, this.pick[0]);
    if (!fits(adv, adj)) this.pick[0] = ADVERBS.filter((a) => fits(a, adj)).reduce((a, b) => (Math.abs(b.s - adv.s) < Math.abs(a.s - adv.s) ? b : a)).id;
    for (const b of this.el.querySelectorAll('.chip')) { const r = b.closest('.words').dataset.row, on = this.pick.includes(b.dataset.id); b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; b.disabled = r === 'adv' && !fits(byId(ADVERBS, b.dataset.id), adj); }
    if (row) this.changed(this.pick);
  }
  // playing: 하던 판에서 열었으면 인원은 그대로 두고 물건만 바꾼다
  open(playing) { this.el.classList.toggle('playing', playing); this.show(true); this.el.querySelector('[data-row="adj"] .sel').focus({ preventScroll: true }); }
  show(v) { this.on = v; this.el.classList.toggle('on', v); }
  close() { this.show(false); this.closed(); }
  // 화살표와 패드: 줄 안에서 옮기면 바로 골라진다
  nav(dx, dy) {
    const rows = [...this.el.querySelectorAll('.nav')], at = rows.findIndex((r) => r.contains(document.activeElement)), kids = (r) => [...r.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent), r = at < 0 ? 1 : Math.max(0, Math.min(rows.length - 1, at + dy)), K = kids(rows[r]);
    let c = K.findIndex((b) => (r < 3 ? b.classList.contains('sel') : b === document.activeElement)); if (c < 0) c = 0; if (at >= 0 && dx) c = Math.max(0, Math.min(K.length - 1, c + dx)); K[c].focus({ preventScroll: true }); this.el.classList.add('keys'); if (dx && r < 3) K[c].click();
  }
}
