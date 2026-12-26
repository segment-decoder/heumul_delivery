// 움직이는 방식에 걸린 버릇 셋. 멈춰도, 틀어도, 곧장 가도 탈이 난다.
//   정중하게: 멈출 때 / 우아하게: 방향을 확 틀 때 / 은근슬쩍: 똑바로만 갈 때
import { Manner } from './mannerBase.js';
import { mulberry32 } from './rng.js';
import { Quaternion, V, clamp, quatToRotVec, wrapPi } from './mathx.js';

const _c = V(), _e = V(), _ax = V(), _q = new Quaternion(), _q2 = new Quaternion(), _q3 = new Quaternion(), UP = V(0, 1, 0), ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

// 정중하게: 걷다가 멈추면 몸을 살짝 젖혔다가 가던 쪽으로 깊이 절한다. 앞에 벽이 있으면 이마를 찧고, 앞에 선 사람은 깔린다.
// 뒤에서 든 사람은 시소처럼 들썩 들린다. 젖혔을 때 다시 걸으면 그만둔다
export class Bow extends Manner {
  constructor(g) { super(g); this.ran = 0; this.still = 0; this.t = -1; this.dir = { x: 0, z: 1 }; const b = this.cg.def.root.box; this.deep = BOW.deep * clamp(1.35 / Math.min(b[0], b[2]), 0.6, 1); } // 넓적한 물건은 바닥에 걸려서 조금 덜 숙인다
  get how() { return this.t >= BOW.wind ? 'bow' : null; }
  walk() { return this.t >= BOW.wind ? 0.3 : 1; }
  get slack() { return this.t >= 0 ? 0.6 : 0; }
  tough(dir) { return this.t >= BOW.wind && dir && dir.y > 0.5 ? 6 : 0; } // 바닥에 코가 닿는 것은 봐준다. 벽이나 턱에 찧으면 금이 간다
  // 얼마나 숙였나 (라디안). 음수면 뒤로 젖힌 것
  get lean() {
    const B = BOW, t = this.t; if (t < 0) return 0; if (t < B.wind) return -0.2 * ease(t / (B.wind * 0.7));
    const a = t - B.wind; if (a < B.down) return -0.2 + (this.deep + 0.2) * (a / B.down) ** 2; if (a < B.down + B.hold) return this.deep; return this.deep * (1 - ease((a - B.down - B.hold) / B.up));
  }
  tick(dt) {
    const g = this.g, m = this.moving(); if (!this.live() || !g.holders) { this.stop(false); this.ran = 0; return; }
    if (this.t >= 0) {
      if (this.t < BOW.wind && m.w > 0.35) { this.stop(false); this.ran = BOW.go; return; }
      const was = this.t; this.t += dt; if (was < BOW.wind && this.t >= BOW.wind) this.dip(); if (this.t > BOW.wind + BOW.down + BOW.hold + BOW.up) this.stop(true); return;
    }
    if (m.blown) { this.ran = 0; return; } // 바람을 맞으면 버티느라 인사할 틈이 없다
    if (m.w > 0.35 && m.k > 0.45) { this.ran = Math.min(1, this.ran + dt); this.still = 0; this.dir.x = m.x; this.dir.z = m.z; return; }
    if (m.w > 0.35 || !m.ground) { this.ran = Math.max(0, this.ran - dt); return; } // 막혀서 못 가는 것은 멈춘 게 아니다
    if (this.ran >= BOW.go && (this.still += dt) > 0.07) { const r = this.cg.root.body.rotation(); this.q0 = new Quaternion(r.x, r.y, r.z, r.w); this.q1 = new Quaternion().setFromUnitVectors(_ax.set(0, 1, 0).applyQuaternion(this.q0), UP).multiply(this.q0); this.t = 0; this.ran = 0; g.emit({ t: 'bowWarn', dir: { ...this.dir }, pos: this.cg.center(V()) }); } else if (this.ran < BOW.go) this.ran = Math.max(0, this.ran - dt * 2);
  }
  dip() {
    const g = this.g, c = this.cg.center(_c), d = this.dir, hits = [];
    for (const p of g.players) {
      if (p.state !== 'walk') continue; const x = p.pos.x - c.x, z = p.pos.z - c.z, a = x * d.x + z * d.z, l = Math.abs(x * d.z - z * d.x);
      if (a > 0.25 && a < BOW.reach && l < 0.95 && Math.abs(p.pos.y - c.y) < 1.8) { hits.push(p.idx); if (p.grips) { p.loose += 0.6; p.looseBy = 'bow'; } else g.flatten(p, 0.9); }
      else if (p.grips && a < 0 && p.grounded) { const v = p.body.linvel(); p.body.setLinvel({ x: v.x + d.x * 0.6, y: 3.1, z: v.z + d.z * 0.6 }, true); p.jumpCd = 0.2; p.grounded = false; p.air = 0.2; }
    }
    g.emit({ t: 'bow', hits, dir: { ...d }, pos: c.clone() });
  }
  stop(done) { if (this.t < 0) return; this.t = -1; this.still = 0; this.ran = 0; this.g.emit({ t: 'bowOff', done }); }
  sub() { // 누워 있던 물건도 예고 동안 옷매무새를 고치듯 몸을 세웠다가 숙인다
    if (this.t < 0 || !this.g.holders) return; const b = this.cg.root.body, r = b.rotation(), w = b.angvel();
    _q.setFromAxisAngle(_ax.set(this.dir.z, 0, -this.dir.x), this.lean).multiply(_q3.copy(this.q0).slerp(this.q1, BOW.tidy * ease(this.t / BOW.wind))).multiply(_q2.set(-r.x, -r.y, -r.z, r.w)); quatToRotVec(_q, _e); _e.multiplyScalar(this.t < BOW.wind ? 8 : 17); const l = _e.length(); if (l > 10) _e.multiplyScalar(10 / l);
    b.setAngvel({ x: _e.x, y: w.y * 0.9, z: _e.z }, true);
  }
}
export const BOW = { go: 0.45, wind: 0.42, down: 0.17, hold: 0.45, up: 0.42, deep: 1.12, tidy: 0.8, reach: 2.3 };

// 우아하게: 가던 방향을 확 틀면 든 사람까지 매달고 한 바퀴 돈다. 멈췄다가 틀거나, 천천히 틀면 안 돈다
export class Twirl extends Manner {
  constructor(g) { super(g); this.ran = 0; this.turn = 0; this.cd = 0; this.warn = 0; this.hx = 0; this.hz = 1; this.side = 1; }
  get how() { return this.on > 0 ? 'twirl' : null; }
  get slack() { return this.on > 0 || this.pose > 0 ? 0.6 : 0; }
  get spin() { const a = TWIRL.dur - this.on; return this.on > 0 ? this.side * Math.PI * 2 / (TWIRL.dur - 0.2) * Math.min(1, a / 0.2, this.on / 0.2) : 0; } // 도는 빠르기 (라디안/초)
  tick(dt) {
    const g = this.g, m = this.moving(); this.cd = Math.max(0, this.cd - dt); this.pose = Math.max(0, (this.pose || 0) - dt); if (!this.live() || !g.holders) { this.end(false); this.pose = 0; this.warn = 0; this.ran = 0; return; }
    if (this.on > 0) { this.on -= dt; this.sweep(); if (this.on <= 0) this.end(true); return; }
    if (this.warn > 0) {
      this.idle = m.w < 0.2 ? (this.idle || 0) + dt : 0; if (this.idle > 0.08) { this.warn = 0; this.ran = 0; g.emit({ t: 'twirlOff', done: false }); return; } // 얼른 멈추면 안 돈다 (손가락을 바꿔 누르는 틈은 봐준다)
      this.warn -= dt; if (this.warn <= 0) this.begin(); return;
    }
    if (m.k > 0.4) {
      if (this.ran <= 0) { this.hx = m.x; this.hz = m.z; } const k = 1 - Math.exp(-dt * 6); this.hx += (m.x - this.hx) * k; this.hz += (m.z - this.hz) * k; const l = Math.hypot(this.hx, this.hz) || 1; this.hx /= l; this.hz /= l; this.ran = Math.min(0.5, this.ran + dt);
    } else this.ran = Math.max(0, this.ran - dt * 2.5);
    const cos = m.wx * this.hx + m.wz * this.hz; this.turn = this.ran > 0.25 && m.w > 0.4 && cos < TWIRL.cos && m.ground && !m.blown ? this.turn + dt : 0;
    if (this.turn > 0.05 && this.cd <= 0) { this.side = m.wx * this.hz - m.wz * this.hx >= 0 ? 1 : -1; this.warn = TWIRL.wind; this.turn = 0; g.emit({ t: 'twirlWarn', side: this.side, pos: this.cg.center(V()) }); }
  }
  begin() {
    const g = this.g, c = this.cg.center(_c), v = this.cg.root.body.linvel(); this.warn = 0; this.on = TWIRL.dur; this.vx = v.x * 0.4; this.vz = v.z * 0.4; this.R = new Map(); this.hit = new Set();
    for (const p of g.players) if (p.grips) this.R.set(p.idx, clamp(Math.hypot(p.pos.x - c.x, p.pos.z - c.z), 0.8, 1.7)); g.emit({ t: 'twirl', side: this.side, pos: c.clone() });
  }
  // 둘레에 서 있던 사람은 치맛자락에 치여 날아간다
  sweep() {
    const g = this.g, c = this.cg.center(_c), w = this.spin; if (Math.abs(w) < 2) return;
    for (const p of g.players) { if (p.grips || p.state !== 'walk' || this.hit.has(p.idx)) continue; const x = p.pos.x - c.x, z = p.pos.z - c.z, d = Math.hypot(x, z) || 1; if (d > TWIRL.reach || Math.abs(p.pos.y - c.y) > 1.8) continue; this.hit.add(p.idx); g.bop(p, x / d * 3.4 + z / d * w * 0.4, 2.7, z / d * 3.4 - x / d * w * 0.4); }
  }
  end(done) { if (!(this.on > 0) && !done) return; this.on = 0; this.cd = TWIRL.cd; this.pose = done ? TWIRL.pose : 0; this.ran = 0; if (done) for (const p of this.g.players) if (p.grips) { p.loose += 0.45; p.looseBy = 'twirl'; } this.g.emit({ t: 'twirlOff', done }); }
  sub(dt) { // 도는 동안 몸을 꼿꼿이 세우고, 끝나면 잠깐 자세를 잡는다
    const g = this.g, w = this.spin; if ((!w && !(this.pose > 0)) || !g.holders) return; const cg = this.cg, b = cg.root.body, a = b.angvel(), r = b.rotation(); quatToRotVec(_q.setFromUnitVectors(_ax.set(0, 1, 0).applyQuaternion(_q2.set(r.x, r.y, r.z, r.w)), UP), _e); _e.multiplyScalar(7); const l = _e.length(); if (l > 6) _e.multiplyScalar(6 / l); if (!w) { b.setAngvel({ x: _e.x, y: a.y * 0.9, z: _e.z }, true); return; }
    const v = b.linvel(), c = cg.center(_c), f = Math.exp(-dt * 1.5); this.vx *= f; this.vz *= f; let gx = 0, gz = 0; for (const p of g.players) if (p.grips) { gx += p.groundVel.x / g.holders; gz += p.groundVel.z / g.holders; }
    b.setAngvel({ x: _e.x, y: w, z: _e.z }, true); b.setLinvel({ x: this.vx + gx, y: clamp(v.y, -0.8, 1.2), z: this.vz + gz }, true);
    for (const p of g.players) {
      if (!p.grips) continue; const x = p.pos.x - c.x, z = p.pos.z - c.z, d = Math.hypot(x, z) || 1, r = ((this.R.get(p.idx) ?? 1.2) - d) * 7, u = p.body.linvel();
      p.body.setLinvel({ x: this.vx + gx + w * z + x / d * r, y: p.grounded ? u.y : Math.max(u.y, -0.5), z: this.vz + gz - w * x + z / d * r }, true); p.yaw = wrapPi(p.yaw + w * dt);
    }
  }
}
export const TWIRL = { cos: 0.6, wind: 0.3, dur: 1.35, pose: 0.4, cd: 0.9, reach: 1.95 };

// 은근슬쩍: 똑바로만 가면 눈을 옆으로 굴리다가 그쪽으로 슬금슬금 샌다. 반대로 당기면 들켜서 시치미를 뗀다
export class Sneak extends Manner {
  constructor(g) { super(g); this.st = 0; this.t = 0; this.cd = 0; this.side = 1; this.dx = 0; this.dz = 1; this.no = 0; this.pull = 0; this.rng = mulberry32(Math.floor(g.rand() * 1e9)); }
  get how() { return this.st === 2 && this.pull > 0.4 ? 'sneak' : null; }
  get lat() { return { x: -this.dz * this.side, z: this.dx * this.side }; } // 새는 쪽 (side 1이면 가는 방향의 오른쪽)
  tick(dt) {
    const g = this.g, m = this.moving(), S = SNEAK; this.cd = Math.max(0, this.cd - dt); if (!this.live() || !g.holders) { this.rest(null); return; }
    if (this.st === 0) {
      if (m.w < 0.4 || m.k < 0.35 || !m.ground || m.blown || !g.stat.section) this.t = Math.max(0, this.t - dt * 2);
      else if (m.wx * this.dx + m.wz * this.dz < 0.94) { this.dx = m.wx; this.dz = m.wz; this.t = 0; }
      else { const k = 1 - Math.exp(-dt * 2); this.dx += (m.wx - this.dx) * k; this.dz += (m.wz - this.dz) * k; if (this.cd <= 0) this.t += dt; }
      // 창고 안에서는 문틀에 가려 눈이 안 보이니 얌전하다
      if (this.t > S.after) { this.st = 1; this.t = 0; this.side = this.rng() < 0.5 ? 1 : -1; g.emit({ t: 'peek', side: this.side, pos: this.cg.center(V()) }); } return;
    }
    this.t += dt; const L = this.lat, w = m.wx * L.x + m.wz * L.z; if (m.w > 0.4 && w > -0.25) { const k = 1 - Math.exp(-dt * 2); this.dx += (m.wx - this.dx) * k; this.dz += (m.wz - this.dz) * k; const l = Math.hypot(this.dx, this.dz) || 1; this.dx /= l; this.dz /= l; }
    this.no = m.w > 0.3 && w < -0.3 ? this.no + dt : m.w < 0.2 ? this.no + dt * 0.5 : 0; if (this.no > S.catch) return this.rest(true);
    if (this.st === 1) { if (this.t > S.warn) { this.st = 2; this.t = 0; this.foot = 0; g.emit({ t: 'sneak', side: this.side }); } return; }
    this.pull = Math.min(1, this.t / S.ramp); if (this.t > S.give) return this.rest(false);
    // 살금, 살금: 고르게 미끄러지면 내가 삐뚤게 간 줄 안다. 한 발씩 끊어 디뎌서 물건이 걷는 게 보이게 한다 (평균 빠르기는 v 그대로)
    if (this.t >= this.foot * S.step) g.emit({ t: 'tiptoe', n: this.foot++, side: this.side, pos: this.cg.center(V()) });
    const f = (this.t % S.step) / S.step; this.push = S.v * this.pull * (0.25 + (f < 0.75 ? 0.75 * Math.sin(Math.PI * f / 0.75) * Math.PI / 1.5 : 0)); for (const p of g.players) p.nudge = p.grips && p.grounded ? { x: L.x * this.push, z: L.z * this.push } : null;
  }
  rest(caught) { if (this.st) { this.st = 0; this.cd = SNEAK.cd; if (caught !== null) this.g.emit({ t: caught ? 'caught' : 'sneakOff', side: this.side, pos: this.cg.center(V()) }); } this.t = this.no = this.pull = this.push = 0; for (const p of this.g.players) p.nudge = null; }
  sub(dt) { // 물건도 함께 옆으로 민다. 무거워도 새는 빠르기는 같다
    if (this.st !== 2 || !this.g.holders) return; const b = this.cg.root.body, v = b.linvel(), L = this.lat, s = v.x * L.x + v.z * L.z, a = clamp((this.push || 0) - s, 0, 14 * dt); if (a > 0) b.setLinvel({ x: v.x + L.x * a, y: v.y, z: v.z + L.z * a }, true);
  }
}
export const SNEAK = { after: 0.9, warn: 0.75, ramp: 0.9, v: 1.25, give: 3.8, cd: 1.4, catch: 0.16, step: 0.42 };
