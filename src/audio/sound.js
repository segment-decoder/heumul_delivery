// 소리 담당: 배경 음악뿐이다. 효과음과 목소리는 넣지 않는다. 무슨 일이 났는지는 전부 눈으로 보인다.
// 파일은 assets/sound/이름.mp3 이고, 같은 이름으로 덮어쓰면 그대로 바뀐다
const SONG = { hill: ['music', 1], snow: ['music_snow', 0.86], neon: ['music_neon', 0.8], canyon: ['music_canyon', 0.86] }; // 동네마다 [파일, 크기]
export const SOUND_NAMES = Object.values(SONG).map(([n]) => n);
const BASE = new URL('../../assets/sound/', import.meta.url).href;
const LOOP = [0.25, 60]; // 되풀이하는 자리: 시작, 길이 (초). 파일 뒤에 앞부분이 조금 더 붙어 있다
// 장면마다 [음악 크기, 이보다 높은 소리는 깎는다(Hz)]
const MOOD = {
  title: [0.3, 2400], ready: [0.34, 700], reveal: [0.12, 500], carry: [0.31, 9000], receipt: [0.24, 1500],
  success: [0.36, 9000], giveup: [0.05, 500], fall: [0, 9000], break: [0, 9000], ascend: [0, 9000],
};

export class Sound {
  constructor(place) { this.place = SONG[place] ? place : 'hill'; this.muted = false; this.mode = 'title'; this.buf = new Map(); this.ctx = null; this.on = null; this.load(); }

  // 고른 동네의 음악부터 받고, 나머지는 뒤에서 받는다
  async load() {
    const OC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; if (!OC) return;
    const oc = new OC(1, 1, 44100), first = SONG[this.place][0];
    for (const n of [first, ...SOUND_NAMES.filter((x) => x !== first)]) {
      try { this.buf.set(n, await oc.decodeAudioData(await this.bytes(n))); this.play(); } catch { /* 음악이 없어도 게임은 계속된다 */ }
    }
  }
  async bytes(n) {
    const inl = globalThis.__SOUNDS?.[n]; // 파일 하나짜리 게임에는 음악이 글자로 들어 있다 (tools/build-single.mjs)
    if (inl) return Uint8Array.from(atob(inl), (c) => c.charCodeAt(0)).buffer;
    const r = await fetch(BASE + n + '.mp3'); if (!r.ok) throw new Error(n); return r.arrayBuffer();
  }

  // 브라우저는 처음 누를 때까지 소리를 막는다
  unlock() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
      let c; try { c = new AC(); } catch { return; } this.ctx = c;
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.9; this.master.connect(c.destination);
      this.mus = c.createGain(); this.mus.gain.value = 0; this.mus.connect(this.master);
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = 0.5; this.lp.connect(this.mus);
      this.play();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume?.().catch?.(() => {});
  }
  setMap(id) { if (!SONG[id] || id === this.place) return; this.place = id; this.play(); }
  // 동네가 바뀌면 두 음악을 겹치며 갈아 끼운다
  play() {
    const c = this.ctx, [n, v] = SONG[this.place], b = this.buf.get(n), old = this.on; if (!c || !b || old?.n === n) return;
    const t = c.currentTime, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = LOOP[0]; s.loopEnd = LOOP[0] + LOOP[1];
    g.gain.value = old ? 0 : v; s.connect(g); g.connect(this.lp); s.start(0, LOOP[0]); this.on = { n, s, g };
    if (old) { g.gain.setTargetAtTime(v, t + 0.15, 0.3); old.g.gain.setTargetAtTime(0, t, 0.22); old.s.stop(t + 1.6); }
  }

  // 떨어지거나 박살 나면 음악이 뚝 끊긴다
  scene(s) { this.mode = s; if (this.ctx && MOOD[s]?.[0] === 0) { const t = this.ctx.currentTime; this.mus.gain.cancelScheduledValues(t); this.mus.gain.setTargetAtTime(0, t, 0.012); } }
  event(e) { const s = { ready: 'ready', reveal: 'reveal', go: 'carry', fail: e.kind, success: 'success', receipt: 'receipt' }[e.t]; if (s) this.scene(s); }
  toggle() { this.muted = !this.muted; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.02); }
  duck(v) { if (this.ctx && v) this.mus.gain.setTargetAtTime(0.1, this.ctx.currentTime, 0.1); } // 잠깐 멈추면 작게
  update(game) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime, [v, f] = MOOD[this.mode] || MOOD.title;
    this.mus.gain.setTargetAtTime(v, t, this.mode === 'carry' ? 0.25 : 0.12); this.lp.frequency.setTargetAtTime(f, t, 0.18);
    this.on?.s.playbackRate.setTargetAtTime(game.phase === 'carry' && game.hp < 35 ? 1.07 : 1, t, 0.4); // 거의 다 깨졌으면 조금 빨라진다
  }
}
