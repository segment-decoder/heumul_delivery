// 자동 배달원. 첫 화면 뒤에서 시범을 보이고, 180가지 조합이 전부 배달되는지 시험할 때도 쓴다.
import { L, PATH_LEN, pathAt, projectPath } from './level.js';
import { LEVER, DROP } from './game.js';
import { clamp, wrapPi } from './mathx.js';

const DROPZ = DROP.z;
const GATE_S = projectPath(L.gate.x, L.bridge.z).s;
const GAP0 = L.bridge.x0 + L.bridge.missing * (L.bridge.x1 - L.bridge.x0) / L.bridge.n, GAP1 = GAP0 + (L.bridge.x1 - L.bridge.x0) / L.bridge.n;

const cs0 = (g) => g.cargoS ?? 0;
export class Bot {
  constructor(game, idx, o = {}) { this.g = game; this.idx = idx; this.o = o; this.reset(); }
  reset() { this.angle = 0; this.stuckT = 0; this.bestS = -1; this.wait = 0; this.regrip = 0; this.settle = 0; this.jumpT = 0; this.tries = 0; this.t = 0; }
  get me() { return this.g.players.find((p) => p.idx === this.idx); }

  think() {
    const g = this.g, p = this.me, out = { x: 0, z: 0, jump: false, grab: false, giveup: false };
    if (!p || p.state !== 'walk') return out;
    this.t += 1 / 60;
    const go = (tx, tz, sp = 1, stop = 0.12) => { const dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz); if (d > stop) { const k = Math.min(1, d * 2.2) * sp / d; out.x = dx * k; out.z = dz * k; } return d; };
    if (g.phase === 'ready') {
      this.reset();
      if (g.players[g.puller] === p) { const d = go(LEVER.x, LEVER.z + 1.1); if (d < 0.5 && g.phaseT > (this.o.leverDelay ?? 0.4)) out.grab = true; }
      return out;
    }
    if (g.phase === 'spin') return out;
    const cg = g.cargo; if (!cg || (g.phase !== 'carry' && g.phase !== 'reveal')) return out;
    const c = cg.root.body.worldCom(), cs = projectPath(c.x, c.z).s, duo = g.players.length > 1;
    const other = duo ? g.players.find((q) => q !== p) : null;
    const onBr = cs0(g) > 61.5 && cs0(g) < 79;
    // 끌고 가야 하는 물건은 다리에서 앞에 서서 당긴다. 둘 다 뒤에 남았으면 같이 뒤에서 민다.
    let front = duo ? this.idx === (this.o.front ?? 0) : g.dragging && cs0(g) > 57 && cs0(g) < 79;
    if (duo && front && onBr && !p.grips && projectPath(p.pos.x, p.pos.z).s < cs0(g) - 0.3 && this.stuckT > 1.5) front = false;
    const at = pathAt(cs, {}), my = projectPath(p.pos.x, p.pos.z);
    const delicate = cg.frag > 1.6 || cg.combo.noun.id === 'glass' || (cg.combo.noun.id === 'cake');

    if (g.phase === 'reveal') { // 떨어질 자리에서 비켜서 기다린다
      const side = duo ? (front ? -1 : 1) : 1; go(0, DROPZ + side * 2.4, 0.9, 0.3); return out;
    }
    // 진행이 멈췄는지
    if (cs > this.bestS + 0.35) { this.bestS = cs; this.stuckT = 0; } else this.stuckT += 1 / 60;
    if (this.stuckT > (this.gateWait || onBr ? 9 : 4.5)) { this.stuckT = 0; this.bestS = cs - 0.2; this.tries++; this.regrip = 0.5; this.angle = [0, 0.7, -0.7, 1.2, -1.2, 0.35, -0.35][this.tries % 7]; }

    if (!p.grips) {
      this.held = 0;
      if (this.regrip > 0) { this.regrip -= 1 / 60; go(p.pos.x - at.tx * 0.5 * (front ? -1 : 1), p.pos.z - at.tz * 0.5 * (front ? -1 : 1), 0.7); return out; }
      // 잡을 자리: 앞사람은 진행 방향 앞, 뒷사람(혼자)은 뒤
      const sd = front ? 1 : -1, a = Math.atan2(at.tx * sd, at.tz * sd) + this.angle;
      const n = g.nearCargo(p), ca = Math.atan2(p.pos.x - c.x, p.pos.z - c.z), da = wrapPi(a - ca), R = Math.max(1.35, Math.hypot(p.pos.x - c.x, p.pos.z - c.z));
      if (Math.abs(da) > 0.5 && R < 4.5) { // 물건을 빙 돌아간다
        const na = ca + clamp(da, -0.7, 0.7), rr = Math.max(1.75, Math.min(R, 2.4));
        let tx = c.x + Math.sin(na) * rr, tz = c.z + Math.cos(na) * rr; go(tx, tz, 1);
        // 좁은 데서는 옆으로 비비며 지난다
        if (this.stuckT > 1.8 && n && n.d < 0.6) { out.jump = Math.floor(this.t * 2) % 2 === 0; }
      } else {
        const d = go(c.x, c.z, 0.85, 0.2); out.grab = !!n && n.d < 0.62; if (n && n.d > 1.6 && d > 3) out.grab = false;
        const f = Math.atan2(c.x - p.pos.x, c.z - p.pos.z); if (out.grab && Math.abs(wrapPi(f - p.yaw)) > 0.7) out.grab = false;
      }
      this._hazard(p, out, false);
      return out;
    }
    // 든 다음
    out.grab = true; this.held += 1 / 60;
    if (this.regrip > 0) { out.grab = false; return out; }
    if (this.held < 0.45) return out;
    if (duo && !other.grips && other.state !== 'gone' && this.held < 6 && !(this.solo > 0)) { return out; }
    // 도착: 발판 가운데에 물건을 둔다
    const goal = PATH_LEN - 0.05;
    if (cs > goal - 1.3) { const dx = L.pad.x - c.x, dz = L.pad.z - c.z, d = Math.hypot(dx, dz); if (d > 0.35) { out.x = dx / d * 0.6; out.z = dz / d * 0.6; } return out; }
    const lead = pathAt(Math.min(PATH_LEN + 0, my.s + 1.3), {}); let lx = lead.x, lz = lead.z;
    if (my.s >= PATH_LEN - 1.3 && front) { lx += at.tx * 2; lz += at.tz * 2; }
    if (g.dragging && p.pos.z < -3.2 && p.pos.z > -15) lx = 3.05; // 무거우면 비탈길로
    if (g.dragging && p.pos.z <= -3.2 + 2.4 && p.pos.z > -4.4) { lx = 3.05; }
    let dx = lx - p.pos.x, dz = lz - p.pos.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    // 물건 가운데가 길 가운데에 오게
    if (!g.dragging || p.pos.z < -15) { const w = 0.35; dx += (at.x - c.x) * w * Math.abs(at.tz); dz += (at.z - c.z) * w * Math.abs(at.tx); }
    let sp = (delicate ? 0.72 : 0.95) * (this.o.speed ?? 1);
    if (cg.adj === 'slippery') sp *= cg.s > 1.6 ? 0.55 : 0.75;
    if (cg.adj === 'flopping') { sp *= 0.9; if (p.loose > 0.55) this.settle = 0.5; if ((this.settle -= 1 / 60) > 0 || (cg.s > 1.2 && cg._winding && cg.flopT - cg.flopClock < 0.12)) return out; }
    if (p.stretch > 0.35) { // 팔이 늘어나면 물건 쪽으로
      const gx = p.gripCenter.x - p.pos.x, gz = p.gripCenter.z - p.pos.z, gd = Math.hypot(gx, gz) || 1, k = clamp((p.stretch - 0.35) * 1.8, 0, 1.4); dx = dx * (1 - 0.6 * Math.min(1, k)) + gx / gd * k; dz = dz * (1 - 0.6 * Math.min(1, k)) + gz / gd * k;
    }
    if (!duo && front && my.s < cs - 0.4) { this.regrip = 0.3; out.grab = false; return out; }
    if (duo && other.grips) { const gap = Math.abs(my.s - projectPath(other.pos.x, other.pos.z).s); if (front && other.stretch > 0.4) sp *= 0.45; if (!front && gap < 1.35 && !g.dragging) sp *= 0.6; }
    const n2 = Math.hypot(dx, dz); if (n2 > 1) { dx /= n2; dz /= n2; }
    out.x = dx * sp; out.z = dz * sp;
    // 문틀에 걸리면 뒤로 살짝 뺐다가 다시
    if (this.stuckT > 2.2 && this.stuckT < 2.7) { out.x *= -0.7; out.z *= -0.7; }
    if (this.stuckT > 3.2 && this.stuckT < 3.3) out.jump = true;
    this._hazard(p, out, true);
    return out;
  }

  _hazard(p, out, carry) {
    const g = this.g, my = projectPath(p.pos.x, p.pos.z), gt = g.gate; this.gateWait = false;
    // 대문
    const toGate = GATE_S - my.s, ahead = carry ? 3.4 : 1.6;
    if (out.x > 0.05 && toGate > 0.35 && toGate < ahead && Math.abs(p.pos.z - L.bridge.z) < 2) {
      const ok = gt.phase === 'open' && gt.t < 1.1; if (!ok && !(this.pass > 0)) { out.x = 0; out.z = 0; this.gateWait = true; } else if (ok) this.pass = 3;
    }
    this.pass = Math.max(0, (this.pass || 0) - 1 / 60);
    // 빠진 발판: 끝에서 뛴다
    const y = p.pos.y - 0.9;
    if (y < 8 && p.pos.x > GAP0 - 0.42 && p.pos.x < GAP0 + 0.2 && Math.abs(p.pos.z - L.bridge.z) < 1.4 && out.x > 0.05) { out.jump = !p.lastJumpPress; out.x = Math.max(out.x, 1); }
    if (y < 8.4 && !p.grounded && p.pos.x > GAP0 - 0.5 && p.pos.x < GAP1 + 0.3 && this.dirX) out.x = this.dirX; // 뛰는 동안엔 끝까지 민다
    if (out.jump) this.dirX = Math.sign(out.x); else if (p.grounded) this.dirX = 0;
    if (y < 8 && p.pos.x < GAP1 + 0.42 && p.pos.x > GAP1 - 0.2 && Math.abs(p.pos.z - L.bridge.z) < 1.4 && out.x < -0.05) { out.jump = !p.lastJumpPress; out.x = -1; }
  }
}
export { GAP0, GAP1 };
