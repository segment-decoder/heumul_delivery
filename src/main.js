// 게임 전체를 묶는 곳: 입력 → 물리(고정 60Hz) → 그림·소리·글자
import * as T from '../vendor/three.module.js';
import RAPIER from '../vendor/rapier.js';
import { Game, DT } from './sim/game.js';
import { Bot } from './sim/bot.js';
import { makeCombo } from './sim/words.js';
import { World } from './view/world.js';
import { UI } from './ui/ui.js';
import { Input } from './input.js';
import { Sound } from './audio/sound.js';

const q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('hm.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('hm.' + k, JSON.stringify(v)); } catch { /* 저장 못 해도 게임은 된다 */ } } };
const isTouch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches;

class App {
  constructor() { this.ui = new UI($('#ui')); this.input = new Input(); this.snd = new Sound(); this.world = new World($('#game'), { msaa: +(q.get('msaa') ?? 4), preserve: q.has('test'), fancy: q.has('fancy') ? q.get('fancy') !== '0' : !isTouch, staticShadow: +(q.get('sh') ?? (isTouch ? 2048 : 4096)) }); this.names = store.get('names', ['윤형', '관우']); this.rec = store.get('rec', { best: 0, no: 0, seen: false }); this.scene = 'load'; this.acc = 0; this.slow = 1; this.slowT = 0; this.water = 0; this.paused = false; this.fpsT = []; this.scale = 1; }
  async start() {
    const f = ['10px "Black Han Sans"', '10px "Do Hyeon"', '10px Galmuri11', '700 10px Galmuri11']; await Promise.race([Promise.all(f.map((x) => document.fonts.load(x, '흐물배달가나다'))), new Promise((r) => setTimeout(r, 4000))]);
    await RAPIER.init(); this.resize(); addEventListener('resize', () => this.resize()); await this.world.build((k) => this.ui.progress(k * 0.9)); this.bind(); this.toTitle(); this.world.board.tutorial(false, ['W A S D', '스페이스', 'F']); this.ui.progress(1);
    if (!q.has('test')) requestAnimationFrame((t) => this.loop(t)); else this.testHooks(); if (q.has('peek')) window.app = this; window.ready = true;
  }
  resize() { const w = innerWidth, h = innerHeight, d = +(q.get('dpr') ?? Math.min(devicePixelRatio || 1, isTouch ? 1.6 : 2)); this.world.stage.scale = this.scale; this.world.stage.resize(w, h, d); }
  bind() {
    const ui = this.ui, on = (s, f) => $(s).addEventListener('click', (e) => { this.snd.unlock(); this.snd.play('ui'); f(e); e.currentTarget?.blur?.(); });
    on('#p1', () => this.begin(1)); on('#p2', () => this.begin(2)); on('#bNew', () => this.again(false)); on('#bSame', () => this.again(true)); on('#bPause', () => this.pause(!this.paused)); on('#bGo', () => this.pause(false)); on('#bGive', () => { this.pause(false); if (this.game.phase === 'carry') this.game._fail('giveup'); }); on('#bHome', () => { this.pause(false); this.toTitle(); }); on('#bSnd', () => { this.snd.toggle(); $('#bSnd').classList.toggle('off', this.snd.muted); });
    [0, 1].forEach((i) => { const n = $('#n' + i); n.value = this.names[i]; n.addEventListener('input', () => { this.names[i] = n.value.trim() || ['윤형', '관우'][i]; store.set('names', this.names); }); n.addEventListener('keydown', (e) => { if (e.key === 'Enter') n.blur(); }); });
    addEventListener('pointerdown', (e) => { this.snd.unlock(); this.showCorner(); if (e.pointerType === 'touch') { this.input.last = 'touch'; } }, true); addEventListener('mousemove', () => this.showCorner()); addEventListener('keydown', () => this.snd.unlock(), true); document.addEventListener('visibilitychange', () => { if (document.hidden && this.scene === 'play') this.pause(true); });
    // 손가락 조작
    const t = this.input.touch, st = $('#stick'), ring = $('#stick i'), knob = $('#stick b'); let id = null, c = null; const mv = (e) => { const r = ring.offsetWidth / 2; let dx = e.clientX - c.x, dy = e.clientY - c.y; const l = Math.hypot(dx, dy); if (l > r) { dx *= r / l; dy *= r / l; } t.x = dx / r; t.z = dy / r; if (Math.hypot(t.x, t.z) < 0.18) t.x = t.z = 0; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    st.addEventListener('pointerdown', (e) => { id = e.pointerId; st.setPointerCapture(id); const r = ring.offsetWidth / 2, b = st.getBoundingClientRect(); c = { x: e.clientX, y: e.clientY }; ring.style.left = `${e.clientX - b.left - r}px`; ring.style.bottom = `${b.bottom - e.clientY - r}px`; mv(e); }); st.addEventListener('pointermove', (e) => { if (e.pointerId === id) mv(e); }); const end = (e) => { if (e.pointerId !== id) return; id = null; t.x = t.z = 0; knob.style.transform = ''; ring.style.left = ring.style.bottom = ''; }; st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end); st.addEventListener('lostpointercapture', end);
    for (const [s, k] of [['#tj', 'jump'], ['#tg', 'grab']]) { const b = $(s); b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); t[k] = true; b.classList.add('hold'); e.preventDefault(); }); const u = () => { t[k] = false; b.classList.remove('hold'); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('lostpointercapture', u); }
  }
  showCorner() { this.cornerT = 2.6; this.ui.corner.classList.add('on'); }
  newGame(n, bots) { this.game?.world?.free?.(); this.game = new Game(RAPIER, { players: n, seed: (q.has('seed') ? +q.get('seed') : (Math.random() * 1e9) | 0) }); this.bots = bots ? [0, 1].slice(0, n).map((i) => new Bot(this.game, i, { front: 0, leverDelay: 1.2 })) : null; this.world.attach(this.game); this.game.best = this.rec.best; this.world.board.set(0, this.rec.best); this.acc = 0; this.slow = 1; this.ui.setTags(this.names, n === 1); this.ui.clearStamp(); this.ui.hideReceipt(); this.ui.setName(null); this.ui.setHp(100, false); this.ui.T.length = 0; }
  toTitle() { this.scene = 'title'; this.newGame(2, true); this.world.board.tutorial(false); this.titleNext(); this.ui.title.classList.add('on'); this.ui.touch.classList.remove('on'); this.snd.music('title'); }
  // 첫 화면 뒤: 봇 둘이 흔들다리에서 낑낑댄다
  titleNext() { const l = [['slightly', 'bouncy', 'cake'], ['slightly', 'heavy', 'giraffe'], ['quite', 'slippery', 'fish'], ['slightly', 'heavy', 'sloth']]; this.tc = ((this.tc ?? -1) + 1) % l.length; this.titleT = 0; this.titleEnd = 0; this.bots.forEach((b) => b.reset()); this.game.stage(makeCombo(...l[this.tc]), 24.3, 8.4, -31.65); this.world.rig.snap = true; }
  begin(n) { this.scene = 'play'; this.ui.title.classList.remove('on'); this.newGame(n, q.has('bots')); if (q.has('combo')) this.game.forced = makeCombo(...q.get('combo').split(',')); this.world.cine = null; this.world.rig.snap = true; this.game.startRound(); this.first = !this.rec.seen; { const t = isTouch || this.input.last === 'touch'; this.world.board.tutorial(true, n > 1 ? ['WASD · 방향키', '스페이스 · 점(.)', 'F · 빗금(/)'] : t ? ['', '', ''] : this.input.last === 'pad' ? ['왼쪽 스틱', 'A', 'X'] : ['W A S D', '스페이스', 'F'], innerWidth < innerHeight); } this.touchUI(); this.snd.music('play'); }
  touchUI() { this.ui.touch.classList.toggle('on', this.scene === 'play' && (isTouch || this.input.last === 'touch') && this.game.nPlayers === 1 && this.game.phase !== 'receipt'); this.input.touch.on = this.ui.touch.classList.contains('on'); }
  again(same) { if (this.game.phase !== 'receipt') return; this.ui.hideReceipt(); this.ui.clearStamp(); this.ui.setName(null); this.world.rig.snap = true; this.game.startRound(same); this.world.board.tutorial(false); this.rec.seen = true; store.set('rec', this.rec); this.snd.music('play'); this.slow = 1; this.rcpT = 0; }
  pause(v) { if (this.scene !== 'play') return; this.paused = v; this.ui.pause.classList.toggle('on', v); this.snd.duck(v); if (v) $('#bGo').focus({ preventScroll: true }); }

  events() {
    const g = this.game, ui = this.ui, play = this.scene === 'play';
    for (const e of g.drain()) {
      this.world.event(e, (n, o) => play && this.snd.play(n, o)); if (this.scene === 'title') { if (e.t === 'reveal') { /* 조용히 */ } continue; }
      this.snd.event(e, g);
      if (e.t === 'reveal') { ui.clearStamp(); const c = e.combo, d = c.rare ? 620 : 60; [c.adv, c.adj, c.noun].forEach((w, i) => ui.after(d + i * 230, () => { ui.stampWord(i, w.ko, c.rare); this.world.rig.shake(0.3); this.snd.play('stamp', { i, rare: c.rare }); })); ui.after(d + 520, () => this.snd.announce(c)); ui.after(1700 + (c.rare ? 260 : 0), () => { ui.stampOut(); ui.setName(c); }); ui.say(''); }
      if (e.t === 'go') this.goT = 0; if (e.t === 'grab') this.grabbed = true;
      if (e.t === 'fail') { ui.setHp(g.hp, false); if (e.kind === 'fall' || e.kind === 'ascend') { this.slow = 0.32; this.slowT = 1.0; } if (e.kind === 'break') { this.slow = 0.45; this.slowT = 0.35; } }
      if (e.t === 'success') { ui.setHp(g.hp, false); this.rec.best = Math.max(this.rec.best, g.best); store.set('rec', this.rec); this.world.board.set(g.streak, g.best); }
      if (e.t === 'receipt') { this.rec.no++; this.rec.seen = true; store.set('rec', this.rec); this.rcpT = 0; const pad = this.input.last === 'pad', tch = this.input.touch.on; const rnd = Math.random; ui.setName(null); ui.receipt(e.result, this.names, this.rec.no, rnd, (k) => this.snd.play(k > 1 ? 'seal' : 'print', { k }), tch ? ['', ''] : pad ? ['A', 'Y'] : ['점프', '잡기']); }
    }
  }
  hints() { this.touchUI(); const g = this.game, ui = this.ui, tch = this.input.touch.on, pad = this.input.last === 'pad'; let h = ''; if (this.first && g.phase === 'ready' && g.phaseT > 1.2) { const p = g.players[g.puller], k = tch ? '잡기 단추' : pad ? 'X 단추' : p.idx ? '/ 키' : 'F 키'; h = p.nearLever ? `${k}로 레버를 당겨요` : `${g.nPlayers > 1 ? this.names[p.idx] + ', ' : ''}오른쪽 레버로 가요`; } else if (this.first && g.phase === 'carry' && !this.grabbed && g.phaseT > 1.5) h = tch ? '물건에 다가가 잡기를 꾹 눌러요' : '물건에 다가가 잡기 키를 꾹 눌러요'; ui.say(h); ui.giving(g.phase === 'carry' ? (g.giveUp / 2 || (g.players.some((p) => p.input.giveup) ? 0.03 : 0)) : 0, g.players.every((p) => p.input.giveup)); }

  frame(rdt) {
    const g = this.game, inp = this.input, ui = this.ui; if (inp.hit('Escape')) { if (this.scene === 'play') this.pause(!this.paused); } if (inp.hit('KeyM')) { this.snd.toggle(); $('#bSnd').classList.toggle('off', this.snd.muted); }
    if (this.paused) { inp.end(); return; }
    this.cornerT = (this.cornerT ?? 0) - rdt; if (this.cornerT < 0) ui.corner.classList.remove('on'); ui.update(rdt); this.water += rdt * (0.35 + 0.65 * this.slow);
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.slowBack = 1; } if (this.slowT <= 0 && this.slow < 1) this.slow = Math.min(1, this.slow + rdt * 3.2);
    const padHit = inp.padHit(); if (g.phase === 'receipt' && this.scene === 'play') { this.rcpT += rdt; if (this.rcpT > 0.9) { if (inp.hit('Space', 'Period', 'KeyN', 'KeyK') || padHit) this.again(false); else if (inp.hit('KeyF', 'KeyE', 'Slash', 'KeyL', 'KeyB') || inp.padAlt) this.again(true); } }
    this.acc = Math.min(this.acc + rdt * this.slow, 0.1); let n = 0;
    while (this.acc >= DT && n++ < 6) { this.acc -= DT; g.step(this.controls()); this.events(); this.world.tick(DT); if (this.game !== g) return; }
    if (this.scene === 'title') this.titleTick(rdt);
    this.world.render(this.acc / DT, rdt, rdt * this.slow, this.water); this.hud(); this.snd.update(rdt, g, this.world, this.slow); if (this.scene === 'play') this.hints(); inp.end();
  }
  controls() { const g = this.game; if (this.bots) return this.bots.map((b) => b.think()); const raw = this.input.read(g.players.length), d = this.world.rig.dir, cut = g.phase === 'ready' || g.phase === 'spin' || g.phase === 'reveal'; const fx = cut ? 0 : d.x, fz = cut ? -1 : d.z; for (const o of raw) { let l = Math.hypot(o.x, o.z); if (l > 1) { o.x /= l; o.z /= l; } const x = -fz * o.x - fx * o.z, z = fx * o.x - fz * o.z; o.x = x; o.z = z; } if (this.input.any(['Backspace'])) for (const o of raw) o.giveup = true; return raw; }
  hud() { const g = this.game, ui = this.ui, w = this.world, a = this._a ||= {}; if (this.scene !== 'play') { ui.setHp(100, false); ui.tagEls.forEach((t) => ui.place(t, 0, 0, false)); return; }
    const cg = w.cargo, on = !!cg && g.phase === 'carry'; if (cg) { const p = cg.prev[0].p.clone().lerp(cg.cur[0].p, this.acc / DT); p.y += { giraffe: 2.4, cake: 2.35, sloth: 2.35, fridge: 2.55, fish: 1.6, glass: 2.45 }[cg.id]; w.project(p, a); const m = w.stage.h * 0.115; a.y = Math.max(a.y, m); this.hpAt = [a.x, a.y]; } ui.setHp(g.hp, on);
    let lift = 0; const U1 = Math.min(w.stage.h, w.stage.w * (w.stage.w / w.stage.h <= 0.75 ? 1.75 : 1.35)) / 100, H = this.hpAt;
    g.players.forEach((p) => { const el = ui.tagEls[p.idx], show = g.players.length > 1 && p.state !== 'gone' && (g.phase === 'carry' || g.phase === 'ready'); if (show) { w.project(w.char(p.idx).headPos(this.acc / DT, new T.Vector3()), a); ui.place(el, a.x, a.y, a.on); if (on && Math.abs(a.x - H[0]) < 11 * U1 && a.y > H[1] - 3.4 * U1 && a.y - 2.9 * U1 < H[1]) lift = Math.max(lift, H[1] - a.y + 3.2 * U1); } else ui.place(el, 0, 0, false); });
    // 이름과 겹치면 체력 막대가 살짝 비켜 준다
    if (cg) { this.lift = (this.lift || 0) + (lift - (this.lift || 0)) * 0.22; ui.hp.style.transform = `translate(${H[0].toFixed(1)}px,${Math.max(H[1] - this.lift, w.stage.h * 0.112).toFixed(1)}px) translate(-50%,-100%)`; } }
  titleTick(dt) {
    const g = this.game, w = this.world; this.titleT += dt; const c = g.cargo && g.phase === 'carry' ? w.lastCargo : null, tall = innerWidth < innerHeight; if (c) (this.tcam ??= new T.Vector3()).copy(c);
    if (g.phase !== 'carry' || this.titleT > 60 || (c && c.x > 36.4)) this.titleEnd += dt; if (this.titleEnd > (g.phase === 'carry' ? 0 : 1.6)) return this.titleNext();
    const A = this.tcam || new T.Vector3(22, 8.4, -31.65), x = Math.min(32.5, Math.max(25.6, A.x)), k = tall ? 0 : 1; w.cine = { P: new T.Vector3(x - 1.2 * k + 0.6, 9.0 + (tall ? 1.6 : 0), -31.65 + (tall ? 12.5 : 8.3)), A: new T.Vector3(x - 1.95 * k, 8.75 - (tall ? 1.5 : 0), -31.65), F: tall ? 58 : 42 };
  }
  loop(t) { requestAnimationFrame((x) => this.loop(x)); const d = Math.min(0.1, (t - (this.lt ?? t)) / 1000); this.lt = t; this.frame(d); this.perf(d); }
  // 느린 기기면 먼저 젤리 굴절·구석 그늘을 끄고 털을 솎은 다음, 그래도 느리면 해상도를 조금씩 낮춘다
  perf(d) {
    if (document.hidden) return; const L = this.fpsT; L.push(d); this.fpsS = (this.fpsS || 0) + d; if (L.length < 50 && (this.fpsS < 2 || L.length < 12)) return;
    const m = L.sort((a, b) => a - b)[Math.floor(L.length * 0.6)], st = this.world.stage, old = this.scale; L.length = 0; this.fpsS = 0;
    if (m > 1 / 47) { this.up = 0; if (st.fancy) { st.fancy = false; st.furN = 9; if (m > 1 / 28) this.scale = Math.max(0.5, this.scale * 0.8); } else if (this.scale > 0.5) this.scale = Math.max(0.5, this.scale * (m > 1 / 32 ? 0.8 : 0.9)); }
    else if (m < 1 / 58 && this.scale < 1 && (this.up = (this.up || 0) + 1) > 8) { this.scale = Math.min(1, this.scale * 1.08); this.up = 0; }
    if (old !== this.scale) this.resize();
  }
  testHooks() { window.app = this; window.adv = (sec, fps = 60, draw = true) => { const n = Math.round(sec * fps); for (let i = 0; i < n; i++) { if (!draw && i < n - 1) { const r = this.world.stage.render; this.world.stage.render = () => {}; this.frame(1 / fps); this.world.stage.render = r; } else this.frame(1 / fps); } return this.game.phase; }; window.until = (f, max = 240) => { const r = this.world.stage.render; this.world.stage.render = () => {}; let n = 0; try { while (!f(this.game, this) && n++ < max * 60) this.frame(1 / 60); } finally { this.world.stage.render = r; } this.frame(1e-4); return [this.game.phase, +(n / 60).toFixed(1)]; }; window.adv(1 / 60); }
}
const app = new App(); app.start().catch((e) => { console.error(e); $('#load').innerHTML = `<div class="blob"></div><div>이 기기에서는 화면을 열 수 없었어요.</div><div style="font-size:.7em;max-width:80vw;text-align:center">최신 크롬, 엣지, 사파리에서 다시 열어 보세요.</div>`; window.ready = 'err'; });
