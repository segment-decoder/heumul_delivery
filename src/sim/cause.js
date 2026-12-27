// 까닭 적어 두기: 누가 무엇에 떠밀렸나, 누구 발이 먼저 길에서 빠졌나.
// 망한 뒤에 "칼바람에 날아갔어", "눈덩이를 못 피했어"처럼 한마디로 말하고, 범인을 억울하지 않게 고르려고 쓴다 (culprit.js, ui/reasons.js)

// 떠밀리고 나서 이만큼(초) 안에 벌어진 일이면 그 탓으로 친다
export const SPAN = {
  ball: 1.6, bike: 1.6, swing: 1.6, stomp: 1.6, gate: 1.2, door: 1.2, cargo: 1.2, drop: 1.2, snap: 0.9, twister: 0.9, // 한 번 세게 친다
  crumble: 0.45, gondola: 0.3, gondola0: 0.3, lift: 0.3, lift0: 0.3,                                       // 밟고 선 바닥
  wind: 0.25, sand: 0.25, belt: 0.25, flee: 0.4, doze: 0.4,                                                                      // 계속 민다: 밀리는 쪽으로 갔을 때만
};
const DROP = 0.5;   // 발이 길보다 이만큼(m) 내려가면 길에서 빠진 것으로 친다
const JOLT = 0.7;   // 든 물건이 세게 맞고 이만큼(초) 안에 발이 빠졌으면 그 탓이다
const OLD = 0.3;     // 물건을 다시 잡았으면 그 전에(초) 치인 것은 떨쳐 낸 것이다
const WILL = 0.25;  // 걷는 키와 가는 쪽이 이만큼은 맞아야 제 발로 나간 것이다

const RIDES = new Set(['gondola', 'gondola0', 'lift', 'lift0']);
const CALM = new Set(['release', 'put', 'tired', 'watch', 'absent', 'hot']); // 물건이 얻어맞았는지와 상관없이 손을 놓은 것

export class Cause {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.log = new Map(); this.foot = new Map(); this.offs = []; this.last = null; }
  // 장애물이 부른다. who: 사람 번호 또는 'cargo'. x, z: 계속 미는 것이면 미는 쪽
  hit(who, id, x, z) { let m = this.log.get(who); if (!m) this.log.set(who, m = {}); m[id] = { t: this.g.time, x, z }; }
  // 지금 무엇에 떠밀리고 있나. 여럿이면 가장 나중 것 (세게 친 것이 먼저)
  of(who, vx = 0, vz = 0, long = 0) {
    const m = this.log.get(who); if (!m) return; const l = Math.hypot(vx, vz); let id, best = -1e9;
    for (const k in m) {
      const e = m[k], age = this.g.time - e.t, push = e.x !== undefined; if (age > Math.max(SPAN[k], long)) continue;
      if (push && l > 0.3 && (e.x * vx + e.z * vz) / l < 0.1) continue; // 미는 쪽으로 가지 않았다
      const s = (push ? 0 : 10) - age; if (s > best) { best = s; id = k; }
    }
    return id;
  }
  // 한 틱에 한 번: 발이 길에서 빠지는 순간의 까닭을 적어 둔다
  step() {
    const g = this.g;
    for (const p of g.players) {
      let f = this.foot.get(p.idx); if (!f) this.foot.set(p.idx, f = { on: false, t: -9 }); if (p.state === 'gone' || p.state === 'bubble') { f.on = f.fall = f.out = false; continue; }
      if (p.grips && !f.grip) this.shake(p.idx); f.grip = !!p.grips;
      const low = p.pos.y - 0.9 - this.floor(p);
      if (p.grounded && low > -DROP) { // 빠졌다가 제 발로 다시 올라왔으면 없던 일로 친다
        if (f.out) { f.out = false; this.offs = this.offs.filter((o) => o.p !== p.idx); }
        f.on = true; f.fall = false; f.ice = p.ice; continue;
      }
      if (f.on) { // 막 발이 떨어졌다
        f.on = false; f.fall = true; f.t = g.time; f.held = !!p.grips; f.by = this.off(p, f.ice);
      }
      if (f.fall && low < -DROP) { f.fall = false; f.out = true; if (g.phase === 'carry') this.offs.push({ p: p.idx, t: f.t, by: f.by, held: f.held || !!p.grips }); }
    }
  }
  // 디디고 설 바닥의 높이. 곤돌라·승강기는 길보다 낮거나 높게 떠 있다
  floor(p) { const r = this.g.ride; return r?.on(p.pos.x, p.pos.y - 0.9, p.pos.z, 0.3) ? r.pos[1] : this.g.lv.project(p.pos.x, p.pos.z).y; }
  // 다시 일어나 물건을 잡았다: 아까 치인 것은 이제 핑계가 못 된다
  shake(who) { const m = this.log.get(who); for (const k in m || {}) if (this.g.time - m[k].t > OLD) delete m[k]; }
  // 발이 왜 떨어졌나. 떠밀린 것 → 바닥이 없던 것 → 제 발 순서로 본다
  off(p, ice) {
    const vx = p.vel.x - p.groundVel.x, vz = p.vel.z - p.groundVel.z, l = Math.hypot(vx, vz), will = l > 0.2 ? ((p.wishX || 0) * vx + (p.wishZ || 0) * vz) / l : 0;
    return this.of(p.idx, vx, vz) || (p.grips && this.jolt()) || this.gap(p) || (p.leapt ? 'jump' : will > WILL ? 'self' : ice ? 'ice' : p.grips && Math.hypot(p.swingX || 0, p.swingZ || 0) > 0.15 ? 'spin' : 'drag');
  }
  // 든 물건을 방금 무언가가 세게 쳤나
  jolt() { const m = this.log.get('cargo'); for (const k in m || {}) if (SPAN[k] > 1 && this.g.time - m[k].t < JOLT) return k; }
  // 바닥이 없어진 자리로 걸어 들어갔나
  gap(p) {
    const c = this.g.crumble; if (p.inHole) return 'hole'; if (!c) return;
    const [u, v] = c.F.uv(p.pos.x, p.pos.z), it = c.items[Math.floor(u / c.c.w)]; if (it && it.st !== 'ok' && it.st !== 'crack' && Math.abs(v) < c.c.hw + 0.2) return 'gap';
  }
  // 손을 놓친 까닭 뒤에 무엇이 있었나
  slip(p, how) {
    if (how === 'fell') return this.foot.get(p.idx)?.by; if (how === 'knock' || how === 'flat') return this.of(p.idx);
    if (how === 'arm') return this.of(p.idx, p.vel.x, p.vel.z) || this.cargo('break');
    if (!CALM.has(how)) return this.jolt(); // 물건이 얻어맞는 바람에 놓쳤다
  }
  // 물건이 다쳤다: 어디에 부딪혔는지
  hurt(by) { this.last = { t: this.g.time, how: by?.how, what: by?.what }; }
  // 망한 순간 물건 쪽 까닭: 막 친 것이 있으면 그것
  cargo(kind) {
    const v = this.g.cargo?.root.body.linvel(), id = this.of('cargo', v?.x, v?.z, kind === 'fall' ? 1 : 0);
    return kind === 'break' && RIDES.has(id) ? undefined : id; // 타고 가는 중에 깨진 것은 밖으로 내민 것이 아니다. 어디에 박았는지로 말한다
  }
}
