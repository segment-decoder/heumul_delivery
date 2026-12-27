// 카메라 의도: 맵이 길을 따라 미리 적어 둔 "여기서는 이쪽을 보여 줘"를 읽는다 (src/maps/*.js의 intent).
//   사람이 몸을 돌리기 전에 화면이 먼저 갈 쪽으로 슬쩍 돈다. 누르는 방향은 그대로다. 화면만 돈다.
//   적힌 진행 방향과 사람이 가는 방향이 맞을 때만 켜진다. 되돌아가거나 길을 벗어나면 꺼진다.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, DEG = Math.PI / 180;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const INTENT = {
  max: 29 * DEG,   // 옆으로 비켜 보기까지 더해도 이 각도를 넘지 않는다 (30도 아래)
  agree: [50, 80], // 가는 방향이 적힌 방향과 이만큼(도) 어긋나면 줄기 시작해서, 이만큼이면 꺼진다
  off: [2.8, 4.2], // 길 가운데에서 이만큼(m) 벗어나면 줄기 시작해서, 이만큼이면 꺼진다
  drop: [1.6, 2.8], // 길바닥보다 이만큼(m) 아래나 위에 있을 때도
  walk: 0.4,       // 이보다 느리면(m/s) 멈춘 것으로 본다. 멈추면 마지막으로 가던 방향을 기억한다
  on: 0.7, out: 0.4, // 켜지고 꺼지는 데 걸리는 시간 (초)
  w: 3.2,          // 화면이 따라 도는 빠르기 (클수록 빠르다)
};

export class Intent {
  constructor() { this.on = true; this.reset(); }
  reset() { this.k = 0; this.turn = this.ahead = this.up = this.lift = 0; this.v = { turn: 0, ahead: 0, up: 0, lift: 0 }; this.head = null; this.mx = this.mz = 0; this.last = null; }
  // 맵에 적힌 줄: [x, z, 진행 방향(도: 0 = -z, 90 = +x), 옆으로 돌기(도, + 오른쪽), 앞을 더 보기(m), 위를 더 보기(m), 카메라를 더 올리기(m)]
  load(lv) { if (this.lv !== lv) { this.lv = lv; this.P = (lv.intent || []).map(([x, z, go, turn, ahead = 0, up = 0, lift = 0]) => ({ s: lv.project(x, z).s, go, turn, ahead, up, lift })); } return this.P; }
  // 길 위 s에서의 의도. 적힌 자리 사이는 부드럽게 잇는다
  at(lv, s) {
    const P = this.load(lv); if (!P.length) return null; let i = 0; while (i < P.length && P[i].s <= s) i++; if (!i || i === P.length) return P[clamp(i - 1, 0, P.length - 1)];
    const a = P[i - 1], b = P[i], t = sst(a.s, b.s, s), mix = (k) => a[k] + (b[k] - a[k]) * t; return { s, go: mix('go'), turn: mix('turn'), ahead: mix('ahead'), up: mix('up'), lift: mix('lift') };
  }
  // 이 사람이 적힌 방향으로 길 위를 가고 있나 (0~1)
  match(lv, p, go) {
    if (this.head === null) return 0; const r = lv.project(p.x, p.z), dy = Math.abs(p.y - 0.9 - r.y);
    return (1 - sst(INTENT.agree[0], INTENT.agree[1], Math.abs(wrap(this.head - go * DEG)) / DEG)) * (1 - sst(INTENT.off[0], INTENT.off[1], r.d)) * (1 - sst(INTENT.drop[0], INTENT.drop[1], dy));
  }
  // p: 앞장선 사람의 자리, s: 화면 가운데가 길의 어디쯤인가
  step(dt, lv, p, s, snap) {
    if (p && this.last && dt > 0) { // 실제로 움직인 만큼 잰다. 탈것에 실려 가는 것도 나아가는 것이다
      const x = p.x - this.last.x, z = p.z - this.last.z; if (Math.hypot(x, z) < 1.2) { const e = 1 - Math.exp(-dt / 0.28); this.mx += (x / dt - this.mx) * e; this.mz += (z / dt - this.mz) * e; if (Math.hypot(this.mx, this.mz) > INTENT.walk) this.head = Math.atan2(this.mx, -this.mz); } else { this.mx = this.mz = 0; this.head = null; }
    }
    this.last = p ? { x: p.x, z: p.z } : null; const I = p && this.on ? this.at(lv, s) : null, want = I ? this.match(lv, p, I.go) : 0;
    this.k = snap ? want : clamp(want, this.k - dt / INTENT.out, this.k + dt / INTENT.on); const w = INTENT.w, n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
    for (const c of ['turn', 'ahead', 'up', 'lift']) { const to = I ? I[c] * this.k * (c === 'turn' ? DEG : 1) : 0; if (snap) { this[c] = to; this.v[c] = 0; } else for (let i = 0; i < n; i++) { this.v[c] += ((to - this[c]) * w * w - 2 * w * this.v[c]) * h; this[c] += this.v[c] * h; } }
    return this;
  }
  // 옆으로 비켜 보는 각도와 더하되 상한을 넘지 않는다
  total(side) { return clamp(side + this.turn, -INTENT.max, INTENT.max); }
}
