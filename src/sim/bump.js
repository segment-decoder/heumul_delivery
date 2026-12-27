// 부딪힘: 물건이 무엇에 얼마나 세게 닿았는지 알아내고, 그만큼 금을 낸다.
// 관절로 이어진 물건은 부딪히는 힘이 여러 스텝에 나뉘어 들어오므로, 짧은 동안의 운동량 변화를 모아서 한 번으로 친다.
import { GRAV } from './cargoBody.js';
import { P } from './player.js';
import { nudge } from './carry.js';
import { DOOR } from './kit.js';
import { V, clamp } from './mathx.js';

export const BUMP = {
  least: 0.9,  // 이보다(m/s) 약하면 안 친 것으로 본다
  gap: 0.12,   // 한 번 친 뒤 이만큼(초)은 새로 안 친다
  steps: 4,    // 이만큼의 서브스텝을 모아서 한 번으로 친다
  soft: 0.4,   // 눈 더미처럼 푹신한 데는 이만큼만 센다
  swing: 0.3, whirl: 0.9, // 돌아서며 팔로 휘두른 몫은 이만큼만 센다. 아무리 세게 휘둘러도 걸어가 박은 것보다 이만큼(m/s)만 더 센 것으로 친다
  back: 12,    // 몸이 얼마나 빨리 가고 있었는지는 이만큼의 서브스텝 전까지 본다 (벽에 막히면 바로 느려지므로)
  held: [0.4, 0.66], haz: [0.75, 0.62], // 들고 있을 때 말랑한 팔이 받아 주는 몫: 더 견디는 빠르기 (m/s), 깎이는 체력 배. 내가 갖다 박은 것과 장애물이 와서 친 것
  press: 1.2,  // 들고 있는 물건은 실제로 움직이던 빠르기의 이만큼까지만 깨진다: 벽에 끼어 비비적거리는 것은 부딪힘이 아니다
  stair: 2.6,  // 무거운 것을 끌고 가다 턱에서 덜컹 내려앉는 것은 이만큼(m/s) 더 견딘다: 계단 한 단은 멀쩡하고, 사람 키 높이에서 떨어뜨리면 깨진다
  side: 0.6,   // 민 방향이 이보다 서 있으면 바닥에 찧은 것, 누워 있으면 벽에 박은 것
};
const _a = V(), _b = V();
// 닿은 것들 가운데 그쪽으로 제일 세게 민 것. 바닥에 끌리면서 벽에 박으면 벽을 고른다
const facing = (on, dir) => on.reduce((best, c) => { c.k = c.f * Math.abs(c.d.x * dir.x + c.d.y * dir.y + c.d.z * dir.z); return !best || c.k > best.k ? c : best; }, null);

const doorway = (p) => Math.abs(p.z) < 0.5 && Math.abs(p.x) < DOOR.x1 + 0.4; // 창고 문 옆 벽은 문틀이라고 부른다

export class Bump {
  constructor(g) { this.g = g; this.buf = []; this.pend = null; this.press = 0; this.t = -9; this.went = []; this.held = this.sp = 0; }
  // 모으던 것을 버린다. hush: 지금부터 잠깐은 새로 안 친다
  drop(hush) { this.buf.length = 0; this.pend = null; if (hush) this.t = this.g.time; }

  // 물리 한 서브스텝 뒤에: 부딪힌 것들을 훑고 세기를 잰다. v0: 손힘까지 준 뒤의 속도, vb: 주기 전의 속도
  step(dt, v0, vb) {
    const g = this.g, cg = g.cargo; if (!cg) { g.queue.drainContactForceEvents(() => {}); return; }
    const c = this.touches(dt), dir = this.pushed(dt, v0, vb, c.touch); let dv = dir ? dir.dv : 0;
    this.went.push(g.players.filter((p) => p.grips).map((p) => ({ x: p.vel.x, y: p.vel.y, z: p.vel.z }))); if (this.went.length > BUMP.back) this.went.shift();
    { let x = 0, y = 0, z = 0; cg.parts.forEach((q, i) => { x += q.m * v0[i].x; y += q.m * v0[i].y; z += q.m * v0[i].z; }); this.sp = Math.max(Math.hypot(x, y, z) / cg.mass, this.sp - dt * 14); if (g.holders && !c.hz) dv = Math.min(dv, this.sp * BUMP.press); }
    if (dir && Math.abs(dir.y) < 0.75 && dir.now > cg.mass * 0.02) cg.wallT = g.time;
    if (g.dropBad && c.touch && !g.holders && cg.lift <= 0 && g.phase === 'carry' && g.time - g.dropT > 0.12 && cg.floorT === g.time) { g.dropBad = false; if (!g.dropD) g._damage(g._dropMin(), this.spot(c.on[0]?.pair), { x: 0, y: 1, z: 0 }, { how: 'floor', what: c.on[0]?.what }); if (g.phase !== 'carry') return; } // 손에서 놓쳐 떨어지면 아무리 낮아도 멀쩡할 수는 없다
    if (c.soft) dv *= BUMP.soft; if (c.haz) dv = Math.max(dv, c.haz);
    this.gather(dv, dir, c.on.length && dir ? facing(c.on, dir) : null, c.haz > 0);
  }

  // 닿은 것들: 사람이면 넘어뜨리고, 장애물이면 알려 주고, 길 밖이면 적어 둔다
  touches(dt) {
    const g = this.g, cg = g.cargo, out = { touch: false, soft: false, haz: 0, hz: false, on: [] };
    g.queue.drainContactForceEvents((e) => {
      const h1 = e.collider1(), h2 = e.collider2(), o1 = cg.colOwner.get(h1), o2 = cg.colOwner.get(h2), f = e.totalForceMagnitude();
      if (!o1 && !o2) { // 사람이 문에 치임
        const hz = g.hazOf.get(h1) || g.hazOf.get(h2);
        if (hz?.hitPlayer) { const p = g.players.find((q) => q.col.handle === h1 || q.col.handle === h2); if (p) hz.hitPlayer(g, p); }
        return;
      }
      const o = o1 || o2, other = o1 ? h2 : h1, pl = g.players.find((q) => q.col.handle === other);
      if (pl) return this.person(pl, o, f * dt / P.mass);
      if (o.door) o.door.blocked = 0.12;
      const hz = g.hazOf.get(other); if (hz) out.hz = true; if (hz?.hitCargo) out.haz = Math.max(out.haz, hz.hitCargo(g));
      if (g.offCols.has(other) && o.part === cg.root) g.offroad = true; // 목이나 꼬리가 길 밖에 걸친 건 괜찮다: 몸통이 떨어져야 추락
      if (g.softCols.has(other)) out.soft = true;
      out.touch = true; out.on.push({ f, d: e.maxForceDirection(), pair: [h1, h2], what: hz ? hz.id : g.tagOf.get(other) });
    });
    return out;
  }
  // 물건에 세게 맞은 사람. j: 받은 충격 (m/s)
  person(pl, o, j) {
    const g = this.g, cg = g.cargo; if (!cg.touched && !cg.tied && cg.active && g.phase === 'carry') { const v = cg.root.body.linvel(); if (Math.hypot(v.x, v.z) > 0.5) cg.touched = true; } // 잡지 않고 몸으로 밀어도 손댄 것이다
    const cv = o.part.body.linvel(), rx = cv.x - pl.vel.x, ry = cv.y - pl.vel.y, rz = cv.z - pl.vel.z, sp = Math.hypot(rx, ry, rz), lim = pl.grips ? 6.2 : 4.2;
    if (!(j > 1.5 && sp > lim && g.time - (pl.lastKnock ?? -9) > 1.6)) return;
    pl.lastKnock = g.time; g.cause.hit(pl.idx, 'cargo'); if (pl.knock(rx * 0.45, 2.4, rz * 0.45, g)) g.emit({ t: 'bonk', p: pl.idx, v: sp });
  }

  // 바깥에서 민 방향과 세기 { x, y, z, dv }. 관절끼리 주고받는 힘은 온몸을 합치면 0이라 바깥 충돌만 남는다
  pushed(dt, v0, vb, touch) {
    const cg = this.g.cargo, J = [0, 0, 0], D = [0, 0, 0];
    cg.parts.forEach((q, i) => { const v = q.body.linvel(), a = v0[i]; J[0] += q.m * (v.x - a.x); J[1] += q.m * (v.y - a.y + GRAV * cg.gScale * dt); J[2] += q.m * (v.z - a.z); });
    if (!touch) J.fill(0);
    if (J[1] > cg.mass * GRAV * dt * 0.12) cg.floorT = this.g.time; { const k = J[1] / (cg.mass * cg.gScale * GRAV * dt); this.held += (clamp(k, 0, 2) - this.held) * Math.min(1, dt * 30); } // 바닥이 물건 무게의 얼마를 받치고 있나
    // 손으로 눌러 대는 힘은 부딪힘이 아니다: 손까지 합쳐서 실제로 속도가 바뀐 만큼만 센다
    if (vb) cg.parts.forEach((q, i) => { const v = q.body.linvel(), a = vb[i]; D[0] += q.m * (v.x - a.x); D[1] += q.m * (v.y - a.y); D[2] += q.m * (v.z - a.z); });
    this.buf.push([...J, ...D]); if (this.buf.length > BUMP.steps) this.buf.shift();
    const S = [0, 1, 2, 3, 4, 5].map((k) => this.buf.reduce((s, b) => s + b[k], 0)), sum = Math.hypot(S[0], S[1], S[2]);
    this.press += (Math.min(Math.hypot(...J), cg.mass * GRAV * dt * 3) - this.press) * 0.05; // 가만히 기대 누르는 힘은 뺀다
    if (!(sum > 0)) return null;
    const x = S[0] / sum, y = S[1] / sum, z = S[2] / sum;
    return { x, y, z, now: Math.hypot(...J), dv: Math.min(sum - 4 * this.press, S[3] * x + S[4] * y + S[5] * z) / cg.mass };
  }
  // 세기가 꺾일 때까지 모았다가 제일 셌던 값으로 한 번 친다
  gather(dv, dir, on, haz) {
    const now = this.g.time;
    if (dv > BUMP.least && now - this.t > BUMP.gap) this.pend = this.pend ? { ...this.pend, dv: Math.max(dv, this.pend.dv), n: this.pend.n + 1 } : { dv, dir, haz, pair: on?.pair, what: on?.what, n: 1 };
    const h = this.pend; if (h && (dv < h.dv * 0.98 || h.n >= BUMP.steps || !(dv > BUMP.least))) { this.drop(true); this.hit(h); }
  }

  // 몸이 가던 빠르기와 팔로 휘두른 몫을 나눈다. 돌려주는 것은 휘두른 몫 (m/s)
  // 걷는 빠르기까지는 걸어가 박은 것과 똑같이 치고, 미끄러지거나 달려가 박은 것도 그대로 친다
  swung(dv, dir) {
    if (!dir || !this.g.holders || Math.abs(dir.y) > BUMP.side) return 0; // 바닥에 찧은 것은 휘두른 것이 아니다
    let go = P.walk; for (const H of this.went) for (const v of H) go = Math.max(go, -(v.x * dir.x + v.y * dir.y + v.z * dir.z));
    return Math.max(0, dv - go);
  }

  // 한 번 부딪혔다. at: 부딪힌 자리를 알면, what: 무엇에, haz: 장애물이 와서 쳤나
  // jolt: 부딪힌 것이 아니라 뛰어내리면서 덜컹한 것
  hit({ dv, pair, dir, at, what, haz, jolt }) {
    const g = this.g, cg = g.cargo, pos = this.spot(pair, at);
    if (cg.adj === 'bouncy' && dv > 1.6 && dir && g.phase === 'carry' && cg.touched) this.bounce(dv, dir, pos);
    if (g.holders && dir && !jolt) nudge(g, dir.x, dir.z, Math.min(0.9, dv * 0.16));
    const safe = g.phase !== 'carry' || !cg.active || !cg.touched, own = haz || jolt ? 0 : this.swung(dv, dir), dmg = safe ? 0 : this.harm(dv - own + Math.min(own * BUMP.swing, BUMP.whirl), haz, jolt, !!dir && dir.y > BUMP.side); // 아무도 손대기 전에는 금이 안 간다
    g.emit({ t: 'hit', v: dv, pos, dir, dmg, held: g.holders > 0, jolt });
    if (dmg > 0.8) g._damage(dmg, pos, dir, { how: dir && Math.abs(dir.y) > BUMP.side ? 'floor' : own > 0.5 ? 'swing' : 'wall', what: what === 'wall' && doorway(pos) ? 'lintel' : what });
  }
  spot(pair, at) {
    const g = this.g, pos = g.cargo.center(_a).clone(), [a, b] = pair ? pair.map((h) => g.world.getCollider(h)) : [];
    if (a && b) g.world.contactPair(a, b, (m) => { if (m.numSolverContacts() > 0) { const c = m.solverContactPoint(0); if (c) pos.set(c.x, c.y, c.z); } });
    if (at) pos.set(at.x, at.y, at.z);
    if (pos.distanceTo(g.cargo.center(_b)) > 5) pos.copy(_b); return pos;
  }
  // 탱글: 바닥이든 벽이든 닿으면 튕겨 나간다. 바닥에서는 곧게 통통 튄다
  bounce(dv, dir, pos) {
    const g = this.g, cg = g.cargo, v = cg.root.body.linvel(); if (dir.y > 0.7) { dir = { x: 0, y: 1, z: 0 }; if (!g.holders) for (const p of cg.parts) { const u = p.body.linvel(), w = p.body.angvel(); p.body.setLinvel({ x: u.x * 0.55, y: u.y, z: u.z * 0.55 }, true); p.body.setAngvel({ x: w.x * 0.5, y: w.y * 0.7, z: w.z * 0.5 }, true); } }
    const out = v.x * dir.x + v.y * dir.y + v.z * dir.z, want = Math.min(cg.bounceV, dv * (0.78 + cg.s * 0.2)) * cg.bounceLeft * (g.holders ? 0.55 : 1), k = want - out;
    if (k > 0) for (const p of cg.parts) p.body.applyImpulse({ x: dir.x * k * p.m, y: dir.y * k * p.m, z: dir.z * k * p.m }, true);
    cg.bounceLeft = Math.max(0.12, cg.bounceLeft * (0.72 + cg.s * 0.07)); g.emit({ t: 'bounce', v: want, pos, dir });
  }
  // 이 세기면 체력이 얼마나 깎이나
  harm(dv, haz, jolt, floor) {
    const g = this.g, cg = g.cargo, held = g.holders > 0; let tough = cg.tough;
    if (!haz && g.flop.hush > 0) { if (!held || g.flop.spent > 1.2) return 0; tough += 2.4; } // 팔딱여서 튄 것은 물건 탓이라 다치지 않는다
    if (cg.adj === 'bouncy') tough += !held && !haz ? cg.bounceV + 0.5 : 0.5; // 제가 튀어 오른 높이에서 떨어지는 것은 괜찮다
    if (!held && g.time - g.softT < (cg.adj === 'bouncy' ? 1.4 : 0.7) && (dv < 3.6 || cg.adj === 'bouncy')) return 0; // 내려놓은 뒤 바닥에 자리 잡는 덜컹거림
    const [arm, k] = haz ? BUMP.haz : BUMP.held; if (held && !jolt) tough += arm; // 들고 있어도 부딪히면 깨진다. 말랑한 팔이 아주 조금 받아 줄 뿐이다
    if (held && cg.haul && floor && !haz) tough += BUMP.stair; // 끌고 가다 계단 턱에서 덜컹거리는 것은 괜찮다
    const over = dv - tough, top = (52 + (cg.adj === 'fragile' ? 9 * cg.s : 0)) * (haz ? (cg.haul?.firm ?? 1) ** 2 : 1); // 무거운 것은 느려서 못 피하는 대신 덜 다친다 if (!(over > 0)) return 0;
    return Math.min(17 * cg.frag * (held ? k : 1) * Math.pow(over, 1.12) * g.diff.dmg, top);
  }
}
