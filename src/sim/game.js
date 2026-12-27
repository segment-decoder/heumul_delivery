// 한 판의 흐름과 물리 세계. 화면과 소리는 전혀 모른다 (node에서도 그대로 돈다).
import { levelOf, DIFFS } from './level.js';
import { GR } from './groups.js';
import { CargoBody, GRAV } from './cargoBody.js';
import { Player, P } from './player.js';
import { findCulprit, loyalOf, GRADE } from './culprit.js';
import { Cause } from './cause.js';
import { Blame } from './blame.js';
import { Bump } from './bump.js';
import { Together, TOGETHER } from './together.js';
import { Heat, HEAT } from './heat.js';
import { Spin } from './spin.js';
import { Flee } from './flee.js';
import { Doze } from './doze.js';
import { Flop } from './flop.js';
import { Sticky } from './sticky.js';
import { drawCombo, makeCombo } from './words.js';
import { mulberry32 } from './rng.js';
import { newLean, stepCarry, pose, duck, nudge, stand } from './carry.js';
import { V, Quaternion, clamp, wrapPi, quatToRotVec } from './mathx.js';
const _q = new Quaternion(), _q2 = new Quaternion(), UPV = V(0, 1, 0);

export const DT = 1 / 60, SUB = 2;
const STRAND = [0.7, 1.2]; // 길보다 이만큼(m) 낮은 비탈에 이만큼(초) 서 있으면 떨어진 것으로 친다
const SOFT = { lean: 0.55, fall: 2.2, time: 0.7 }; // 이보다 덜 기운 채로 놓으면 조용히 내려앉는다: 떨어지는 빠르기의 상한 (m/s)과 그동안 (초)
const WATCH = 3; // 둘이 하는 판에서 이만큼(초) 넘게 혼자 들다 지치면 구경한 짝 탓
export const LEVER = { x: 3.7, y: 13.1, z: 0.75 };
export const DROP = { x: 0, y: 12, z: 6.2 };
// 등장할 때 카메라(+z) 쪽으로 얼굴이 비스듬히 보이게
const FACE = { giraffe: 0.6, cake: 0, sloth: 0.35, fridge: 0.45, fish: 0.95, glass: 0 };
const SPAWN = [{ x: 3.7, y: 12, z: 3.0, yaw: Math.PI }, { x: -2.9, y: 12, z: 5.2, yaw: Math.PI * 0.8 }];
const _a = V(), _b = V(), _c = V();

export class Game {
  constructor(R, opts = {}) {
    this.R = R; this.lv = levelOf(opts.map || 'hill'); this.diff = DIFFS[opts.diff ?? 1]; this.pad = this.lv.pad; this.nPlayers = opts.players || 2; this.rand = mulberry32(opts.seed ?? 1);
    const w = this.world = new R.World({ x: 0, y: -GRAV, z: 0 });
    w.timestep = DT / SUB; w.numSolverIterations = 6;
    this.queue = new R.EventQueue(true);
    this.events = []; this.time = 0; this.frame = 0; this.clock = 0; this.subT = 0;
    this.offCols = new Set(); this.hazOf = new Map(); this.iceCols = new Set(); this.tagOf = new Map(); this.softCols = new Set(); this.gate = this.bridge = null; this.phase = 'ready';
    this._static();
    this.hazards = this.lv.hazards(this);
    this.players = [];
    for (let i = 0; i < this.nPlayers; i++) this.players.push(new Player(R, w, i, SPAWN[i]));
    this.together = new Together(this); this.sticky = new Sticky(this); this.heat = new Heat(this); this.spin = new Spin(this); this.flee = new Flee(this); this.doze = new Doze(this); this.flop = new Flop(this); this.cause = new Cause(this); this.bump = new Bump(this); this.soloRules = this.nPlayers === 1;
    this.phase = 'ready'; this.phaseT = 0; this.puller = 0; this.combo = null; this.prevCombo = null; this.cargo = null;
    this.streak = 0; this.best = 0; this.round = 0; this.hp = 100; this.scene = null; this.lean = newLean(1);
    this.result = null; this.slips = []; this.giveUp = 0; this.holders = 0; this.dragging = false; this.tugT = this.tug = 0; // tug: 무거운 것을 끄는 사람이 지금 얼마나 힘을 쓰고 있나 (-1~1)
  }

  get now() { return this.clock + this.subT; } // 장애물 시계: 판마다 0에서 시작한다
  own(col, hz) { this.hazOf.set(col.handle, hz); }
  emit(e) { e.time = this.time; this.events.push(e); }

  _static() {
    const { R, world } = this, fixed = world.createRigidBody(R.RigidBodyDesc.fixed()), lv = this.lv;
    for (const s of lv.solids(this.diff.id)) {
      const e = /floor|deck|sand|ice/.test(s.tag || '') && lv.id !== 'hill' ? 0.025 : 0; /* 이어 붙인 바닥의 모서리를 살짝 둥글려, 낮게 든 물건이 보이지 않는 턱에 걸리지 않게 */
      const d = (e ? R.ColliderDesc.roundCuboid(s.h[0] - e, s.h[1] - e, s.h[2] - e, e) : R.ColliderDesc.cuboid(...s.h)).setTranslation(...s.c).setFriction(0.7).setCollisionGroups(GR.static);
      if (s.q) { const [ax, a] = s.q, k = Math.sin(a / 2); d.setRotation({ x: ax[0] * k, y: ax[1] * k, z: ax[2] * k, w: Math.cos(a / 2) }); }
      if (s.f !== undefined) d.setFriction(s.f).setFrictionCombineRule(R.CoefficientCombineRule.Min);
      const col = world.createCollider(d, fixed); this.tagOf.set(col.handle, s.tag); if (s.f !== undefined && s.f < 0.2) this.iceCols.add(col.handle); if (s.soft) this.softCols.add(col.handle);
    }
    // 순한맛: 낭떠러지마다 난간
    if (this.diff.rails) for (const [xa, za, xb, zb, ya, yb] of lv.rails) { const len = Math.hypot(xb - xa, zb - za), yaw = Math.atan2(-(zb - za), xb - xa), pit = Math.atan2(yb - ya, len), q = new Quaternion().setFromAxisAngle(UPV, yaw).multiply(_q.setFromAxisAngle(_a.set(0, 0, 1), pit)); const rail = world.createCollider(R.ColliderDesc.cuboid(Math.hypot(len, yb - ya) / 2, 0.55, 0.06).setTranslation((xa + xb) / 2, (ya + yb) / 2 + 0.55, (za + zb) / 2).setRotation(q).setFriction(0.3).setCollisionGroups(GR.static), fixed); this.tagOf.set(rail.handle, 'rail'); }
    // 길 밖 산비탈
    const [x0, x1, z0, z1, n] = lv.box, verts = [], idx = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * j / n; verts.push(x, (lv.offCut || lv.terrainCut)(x, z), z); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const off = world.createCollider(R.ColliderDesc.trimesh(new Float32Array(verts), new Uint32Array(idx)).setFriction(0.8).setCollisionGroups(GR.off), fixed);
    this.offCols.add(off.handle); this.tagOf.set(off.handle, 'off');
  }

  // ── 판 시작 ───────────────────────────────
  startRound(retry = false) {
    if (this.trial) { this.combo = this.lastCombo = this.trial; retry = true; } // 체험 모드: 뽑기 없이 고른 물건이 바로 나온다
    this.scene?.clear(); this.scene = null; this._clearCargo(); this._clearCargoSoon = false; // 부서지는 바로 그 순간에 다시 시작해도 된다
    this.phase = 'ready'; this.phaseT = 0; this.hp = 100; this.slips = []; this.result = null; this.giveUp = 0; this.runTime = 0; this.padT = 0;
    this.bump.drop(); this.floatT = 0; this.rescueT = 0; this.stat = { section: 0, maxS: 0 }; this.clock = 0; this.rescues = this.diff.rescue; this.rescued = 0; this.lean = newLean(Math.floor(this.rand() * 1e9)); this.softT = -9; this.plant = false; this.dropT = undefined; this.dropD = this.drops = this.rests = 0; this.dropBad = false; for (const h of this.hazards) h.reset();
    if (!retry && this.round > 0) this.puller = (this.puller + 1) % this.players.length;
    this.round++;
    this.players.forEach((p, i) => {
      p.grips = null; p.power = 1; p.weak = p.numb = false; p.restT = 9; p.aloneT = 0; p.leftAt = -9; p.slips = 0; p.holdTime = 0; p.maxSection = 0; p.checkpoint = 0;
      const sp = retry ? { x: i ? -2.4 : 2.4, y: 12, z: 7, yaw: Math.PI + (i ? -0.6 : 0.6) } : SPAWN[this.players.length === 1 ? 0 : i === this.puller ? 0 : 1];
      p.teleport(sp); p.col.setFriction(0);
    });
    if (this.players.length === 1) this.puller = 0; this.together.reset(); this.sticky.reset(); this.heat.reset(); this.spin.reset(); this.flee.reset(); this.doze.reset(); this.flop.reset(); this.tugT = this.tug = 0; this.cause.reset();
    if (retry && this.combo) { this._reveal(); } else { this.combo = null; this.emit({ t: 'ready', puller: this.puller }); }
  }

  // 이번 판 포기하고 다시 시작. 물건을 뽑은 뒤에 그만두면 이어 온 배달이 끊긴다
  quit() { if (this.canQuit) this.streak = 0; this.startRound(); }
  get canQuit() { return this.phase === 'spin' || this.phase === 'reveal' || this.phase === 'carry'; }

  pullLever(combo) {
    if (this.phase !== 'ready') return;
    this.prevCombo = this.lastCombo; this.combo = combo || drawCombo(this.rand, this.lastCombo); this.lastCombo = this.combo;
    this.phase = 'spin'; this.phaseT = 0; this._reel = 0; this.emit({ t: 'lever', p: this.puller });
  }

  _reveal() {
    this.phase = 'reveal'; this.phaseT = 0; this.emit({ t: 'reveal', combo: this.combo });
    this._spawnCargo();
  }

  _spawnCargo() {
    this._clearCargo();
    this.cargo = new CargoBody(this.R, this.world, this.combo, V(DROP.x, DROP.y + 5.2, DROP.z), FACE[this.combo.noun.id] ?? 0, this.players.length === 1 ? 0.5 : 1);
    this.cargo.active = false;
  }
  // 첫 화면 시범용: 뽑기를 건너뛰고 다리 앞에서 바로 시작한다
  stage(combo) {
    const { x, z } = this.lv.demo, fy = this.lv.demo.y, y = fy + (this.lv.demo.fall ?? 1.2), at = this.lv.at(this.lv.project(x, z).s, {});
    this.startRound(); this.combo = combo; this._reveal(); const cg = this.cargo, t0 = cg.root.body.translation();
    for (const p of cg.parts) { const t = p.body.translation(); p.body.setTranslation({ x: x + t.x - t0.x, y: t.y - t0.y + y, z: z + t.z - t0.z }, true); }
    this.players.forEach((p, i) => { const k = i ? -1.7 : 1.7, yaw = Math.atan2(at.tx, at.tz); p.teleport({ x: x + at.tx * k, y: fy + 0.1, z: z + at.tz * k + (i ? 0.2 : -0.2), yaw: i ? yaw : yaw + Math.PI }); });
    this.phase = 'carry'; this.phaseT = 0; this.runTime = 0; cg.active = true; cg.standY = 1; this.emit({ t: 'go' });
  }
  _clearCargo() { if (this.cargo) { this.cargo.removeFrom(this.world); this.cargo = null; } for (const p of this.players) p.grips = null; this.holders = 0; }

  removePlayer(i) { // 중간에 나가면 남은 사람 기준으로
    if (this.players.length < 2) return;
    const p = this.players[i]; this.release(p, 'leave'); this.world.removeRigidBody(p.body); this.players.splice(i, 1);
    this.soloRules = true; this.cargo?.setMassScale(0.5); if (this.puller >= this.players.length) this.puller = 0; this.emit({ t: 'leave', p: p.idx });
  }

  // ── 손 ───────────────────────────────────
  // why: 왜 놓았나 (slip 놓침, tired 손힘이 다 풀림, spill 기울어 쏟아짐, release 스스로 툭, put 내려놓음, fall 넘어지거나 떨어짐). how: 영수증에 쓸 자세한 까닭
  // blame: 놓친 사람 말고 다른 사람 탓이면 그 사람 번호 (tire)
  release(p, why, how, blame) {
    if (!p.grips) return false;
    p.grips = null; p.grabCd = why === 'slip' || why === 'tired' ? 0.55 : 0.16; p.stretchT = 0; p.lastSlip = this.time;
    this.holders = this.players.filter((q) => q.grips).length;
    const play = this.phase === 'carry' && why !== 'leave' && why !== 'end', cg = this.cargo;
    if (play && this.holders) { // 짝이 손을 놓으면 그쪽이 푹 꺼진다. 말없이 놓치면 더 크게, 남은 사람 손힘도 뚝 떨어진다
      const c = cg.center(_a), dx = p.gripCenter.x - c.x, dz = p.gripCenter.z - c.z, d = Math.hypot(dx, dz) || 1; nudge(this, dx / d, dz / d, why === 'release' || why === 'flop' ? 0.5 : 2.4);
      if (why === 'tired' || why === 'slip') for (const q of this.players) if (q.grips) { q.power = Math.max(0.04, q.power - 0.34); this.emit({ t: 'strain', p: q.idx }); }
    }
    if (why === 'put' || why === 'flop') { if (!this.holders) this.dropT = undefined; } // 제대로 내려놓은 것과 물건이 제풀에 튀어나간 것은 떨어뜨린 것이 아니다
    else if (!this.holders) {
      this.dropT = this.time; this.dropD = 0; this.dropBad = why === 'spill' || why === 'tired' || why === 'slip'; if (this.dropBad && play) this.drops++;
      if (cg) cg.freeT = this.dropBad ? Math.min(0.8, 0.22 * (this.drops - 1)) : 0; if (cg?.lift > 0) for (const q of cg.parts) { const v = q.body.linvel(); q.body.setLinvel({ x: v.x * 0.35, y: v.y * 0.5, z: v.z * 0.35 }, true); }
    }
    if (play) {
      this.slips.push({ t: this.time, p: p.idx, why, how: how || why, blame, by: this.cause.slip(p, how || why) }); const meant = why === 'put' || (why === 'release' && (this.holders > 0 || this.padT > 0));
      if (!meant) { p.slips++; for (const q of this.players) if (q !== p && why === 'release' && this.time - (q.leftAt ?? -9) < 0.25) { q.slips++; q.leftAt = -9; } } // 거의 같이 놓아서 떨어졌으면 둘 다 센다
      p.leftAt = meant && why === 'release' && !(this.padT > 0) ? this.time : -9; // 살살 내려놓은 것, 친구가 들고 있을 때 손만 뺀 것, 발판에 놓은 것은 놓친 횟수에 안 센다
    }
    this.emit({ t: 'release', p: p.idx, why, stretch: p.stretch, pos: p.gripCenter.clone() });
    return true;
  }
  // 잡기 단추를 떼면 그 자리에서 바로 손이 떨어진다. 두 발로 서 있었으면 물건은 조용히 내려앉고, 뛰는 중이거나 많이 기운 채였으면 툭 떨어진다
  // 둘이 들고 있으면 내 손만 빠지고, 마지막으로 떼는 사람이 내려놓는 셈이다
  letGo(p) {
    const cg = this.cargo; if (this.phase !== 'carry' || this.holders > 1 || !p.grounded || p.wedge || p.inHole || cg.lift > 0 || this.lean.m >= SOFT.lean) return this.release(p, 'release');
    for (const q of cg.parts) { const v = q.body.linvel(), w = q.body.angvel(), k = Math.hypot(v.x, v.z) > 0.9 ? 0.6 : 0.25; q.body.setLinvel({ x: v.x * k, y: Math.min(0, v.y), z: v.z * k }, true); q.body.setAngvel({ x: w.x * 0.4, y: w.y * 0.3, z: w.z * 0.4 }, true); }
    this.rests++; this.softT = this.time; this.plant = true; if (cg.adj === 'bouncy') cg.bounceLeft = this.padT > 0 ? 0.2 : Math.max(0.6, cg.bounceLeft); if (this.flop.on) this.flop.t = -1.5; // 내려놓으면 팔딱이도 잠깐 얌전하고, 탱글거리는 것은 발판 밖에서는 통통 튄다
    this.emit({ t: 'put', p: p.idx, pos: cg.center(V()) }); return this.release(p, 'put');
  }
  _ease() { const cg = this.cargo; if (this.holders || cg.adj === 'bouncy' || this.time - this.softT > SOFT.time) return; for (const q of cg.parts) { const v = q.body.linvel(); if (v.y < -SOFT.fall) q.body.setLinvel({ x: v.x, y: -SOFT.fall, z: v.z }, true); } }
  // 손을 놓은 사람이 생겼는지 다시 세고, 짝 없이 혼자 든 시간을 잰다
  _held(dt) { this.holders = this.players.filter((p) => p.grips).length; if (dt) for (const p of this.players) p.aloneT = p.grips && this.holders === 1 && this.nPlayers > 1 && !this.soloRules ? (p.aloneT || 0) + dt : 0; }
  // 손힘이 다 풀려 놓쳤다. 둘이 하는 판에서 오래 혼자 들었으면 까닭은 짝에게 돌아간다: 구경만 했거나, 떨어져서 자리를 비웠거나. 옆에서 손을 뻗고 있었으면 봐준다
  tire(p) { const m = this.players.find((q) => q !== p), alone = m && !m.grips && p.aloneT > WATCH, near = m?.state === 'walk' && m.input.grab && this.nearCargo(m)?.d < 2; return alone && !near ? this.release(p, 'tired', this.time - (m.fellT ?? -99) < 9 || m.state !== 'walk' ? 'absent' : 'watch', m.idx) : this.release(p, 'tired'); }
  // 물건 겉면 q에서 바깥을 보는 방향 (사람 p 쪽에서 본 겉면)
  surfaceAt(p, q) { const cg = this.cargo, dx = p.pos.x - q.x, dy = p.pos.y - 0.1 - q.y, dz = p.pos.z - q.z, l = Math.hypot(dx, dy, dz) || 1, h = this.world.castRayAndGetNormal(new this.R.Ray({ x: q.x + dx / l * 0.12, y: q.y + dy / l * 0.12, z: q.z + dz / l * 0.12 }, { x: -dx / l, y: -dy / l, z: -dz / l }), 0.3, false, undefined, undefined, undefined, undefined, (col) => cg.colOwner.has(col.handle)); return h && Math.hypot(h.normal.x, h.normal.y, h.normal.z) > 0.5 ? h.normal : { x: dx / l, y: 0, z: dz / l }; }
  // 쿵 내려서면 들고 있는 물건도 같이 덜컹한다
  jolt(p, v) {
    const cg = this.cargo; if (this.phase !== 'carry' || !cg || this.dragging || cg.lift > 0 || v < 1.2) return;
    if (cg.adj === 'bouncy' && v > 2.4 && p.grounded) { const up = v * Math.min(0.72, 0.36 + 0.15 * cg.s), b = p.body, u = b.linvel(); b.setLinvel({ x: u.x, y: up, z: u.z }, true); p.jumpCd = 0.12; p.grounded = false; p.leapt = true; this.emit({ t: 'bounce', v: up, pos: cg.center(V()), dir: { x: 0, y: 1, z: 0 } }); } // 탱글거리는 것을 안고 뛰어내리면 같이 통통 튄다 const a = this.lean.rand() * 6.283, h = Math.hypot(p.vel.x, p.vel.z), k = Math.min(0.55, 0.1 + Math.max(0, v - 2.8) * 0.2); nudge(this, h > 0.5 ? p.vel.x / h : Math.sin(a), h > 0.5 ? p.vel.z / h : Math.cos(a), k); p.power = Math.max(0.02, p.power - clamp((v - 2.9) * 0.04, 0, 0.12));
    const dv = v * (v < 3.5 ? 0.42 : 0.56) / this.holders ** 0.5; if (dv > cg.tough) this.bump.hit({ dv: Math.min(dv, cg.tough + 0.75), dir: { x: 0, y: 1, z: 0 }, jolt: true }); else this.emit({ t: 'rattle', v });
  }
  // 길의 s미터 언저리가 장애물이 지나는 자리인가. 바람 길은 아니다: 바람은 물건을 날리지 때리지 않는다
  busy(s, pad) { const Z = this._zones ||= this.hazards.filter((h) => h !== this.wind).flatMap((h) => h.gates?.() ?? []).map((w) => (w.s0 !== undefined ? [w.s0, w.s1] : [w.s - 1, w.s + 1])); return Z.some(([a, b]) => s > a - pad && s < b + pad); }
  nearCargo(p) {
    const cg = this.cargo; let bd = 1e9, bx = 0, bz = 0;
    _a.copy(p.pos); _a.y -= 0.15;
    for (const part of cg.parts) for (const { col } of part.cols) {
      const pr = col.projectPoint(_a, true); if (!pr) continue;
      const d = Math.hypot(pr.point.x - _a.x, pr.point.z - _a.z) + Math.abs(pr.point.y - _a.y) * 0.5;
      if (d < bd) { bd = d; bx = pr.point.x; bz = pr.point.z; }
    }
    return bd < 1e8 ? { d: bd, a: Math.atan2(bx - p.pos.x, bz - p.pos.z) } : null;
  }

  // 무거운 것을 당기는데 턱이나 이음매에 걸려 안 움직이면, 잠깐 으라차 들어 올려 넘긴다 (up: 0 끈다 ~ 1 든다)
  _hoist(hl) {
    let x = 0, z = 0; for (const p of this.players) if (p.grips && p.wish > 0.15 && p.stretch > 0.05) { x += p.wishX; z += p.wishZ; } const l = Math.hypot(x, z), v = this.cargo.root.body.linvel();
    const jam = l > 0.15 && this.phase === 'carry' && !this.doze.fast && (v.x * x + v.z * z) / l < 0.35; hl.jam = clamp(hl.jam + (jam ? DT : -1.5 * DT), 0, 0.7); hl.up = clamp((hl.jam - 0.25) / 0.25, 0, 1);
  }

  // ── 한 틱 (1/60초) ────────────────────────
  step(inputs) {
    this.time += DT; this.phaseT += DT; this.frame++; this.clock += DT;
    this.players.forEach((p, i) => { const s = inputs?.[p.idx] ?? inputs?.[i]; if (s) Object.assign(p.input, s); });
    this._flow(); this._cheer(); this.scene?.step(DT); this.together.step(DT); this.heat.step(DT); this.spin.step(DT); if (this.flee.on) this.flee.step(DT); if (this.doze.on) this.doze.step(DT); if (this.flop.on) this.flop.step(DT);
    const cg = this.cargo;
    const frozen = this.phase === 'receipt';
    this.holders = this.players.filter((p) => p.grips).length;
    // 드는 사람 수와 무게에 따른 걸음
    if (cg) {
      const eff = cg.mass * cg.gScale * GRAV, cap = P.cap * Math.max(1, this.holders), over = eff / cap;
      this.dragging = over > 1.02 || !!cg.haul; const hl = cg.haul; // 무거운 물건은 바닥에 끌고 간다. 셀수록 느리고, 힘을 쓸 때마다 왈칵왈칵 움직인다
      if (hl) { this.tugT = this.players.some((p) => p.grips && p.wish > 0.1) ? this.tugT + DT * (6.6 - 2 * hl.k) : 0; this.tug = Math.sin(this.tugT); this._hoist(hl); }
      for (const p of this.players) {
        let k = 1; if (p.grips) { k = 0.9 - 0.34 * clamp(over, 0, 1); if (over > 1) k = clamp(0.52 - (over - 1) * 0.14, 0.37, 0.52); if (hl) k = Math.min(hl.walk[this.holders > 1 ? 1 : 0], hl.cap(cg.plain * cg.massScale * GRAV / cap)) * (over > 1 ? 0.9 : 1) * (1 + hl.tug * this.tug); if (p.heat > HEAT.from) k *= 1 + HEAT.hurry * this.heat.antsy(p); }
        p.speedK += (k - p.speedK) * (hl ? 0.4 : 0.2);
      }
      const f = cg.friction * (this.holders && this.dragging ? 0.22 : this.holders ? 0.7 : this.flee.k > 0.3 ? 0.15 : 1); // 총총 뛰는 동안은 바닥에 덜 끌린다
      if (f !== this._cf) { this._cf = f; for (const [h] of cg.colOwner) this.world.getCollider(h)?.setFriction(f); }
    } else for (const p of this.players) p.speedK += (1 - p.speedK) * 0.2;

    this.sticky.look(DT); if (cg?.riseMax) this._rise(cg);
    for (let s = 0; s < SUB; s++) {
      const dt = DT / SUB, vb = cg ? cg.parts.map((q) => q.body.linvel()) : null;
      for (const p of this.players) p.update(dt, this);
      if (cg) {
        for (const p of this.players) {
          if (p.input.grab && !p.grips && !frozen && (this.phase === 'carry' || (this.phase === 'reveal' && this.phaseT > 0.9))) { if (p.tryGrab(this)) { this.holders++; cg.tied = false; cg.touched = true; } }
          else if (p.grips && !p.input.grab) this.letGo(p);
        }
        stepCarry(this, dt); this._held(dt); this.spin.hold(dt); for (const p of this.players) if (p.grips) p.applyGrips(dt, this);
        this._held(0); pose(this, dt); duck(this, dt); stand(this, dt); this._ease();
        for (const d of cg.doors) d.gripped = this.players.some((p) => p.grips?.some((q) => q.owner.door === d));
        cg.substep(dt, this.holders, (e) => this.emit(e)); this.sticky.step(dt); this.spin.sub(dt); this.flee.sub(dt); this.doze.sub(dt);
      }
      this.subT = s * dt; for (const h of this.hazards) h.step(dt, this);
      const v0 = cg ? cg.parts.map((q) => q.body.linvel()) : null;
      this.world.step(this.queue);
      this.bump.step(dt, v0, vb);
    }
    this._after();
  }

  // 떠오르는 물건은 들고 있어도 상한까지 둥실 떠오른다. 낮은 문틀이나 천장 밑에서는 그만큼만 뜨고, 내려놓을 때는 가라앉는다
  _rise(cg) {
    const on = this.holders > 0; let top = cg.riseMax * (1 - clamp(1.6 * Math.max(0, ...this.players.map((p) => (p.grips ? p.stretch : 0))), 0, 1)); cg.bob += DT; // 팔이 팽팽해지면 더 안 뜬다
    if (!this.holders) { const c = cg.center(_a), y = cg.bottomY(); cg.low = null; for (const d of [0, 0.25, -0.25]) { const hit = this.world.castRay(new this.R.Ray({ x: c.x + d, y: c.y, z: c.z + d }, { x: 0, y: -1, z: 0 }), 5, true, undefined, GR.worldRay); if (hit) { cg.low = y - (c.y - hit.timeOfImpact); break; } } } // 바닥 이음매에 딱 걸리면 옆을 다시 본다
    if (on) {
      const c = cg.center(_a), v = cg.root.body.linvel(), l = Math.hypot(v.x, v.z), far = { x: c.x, y: c.y + 6, z: c.z }; let y = c.y; for (const [h] of cg.colOwner) { const pr = this.world.getCollider(h)?.projectPoint(far, true); if (pr) y = Math.max(y, pr.point.y); }
      let roof = 9; for (const d of [0, -0.45, 0.45, 0.9, 1.35, 1.8]) { const k = l > 0.3 ? d / l : 0, hit = this.world.castRay(new this.R.Ray({ x: c.x + v.x * k, y: c.y, z: c.z + v.z * k }, { x: 0, y: 1, z: 0 }), 4, true, undefined, GR.worldRay); if (hit) roof = Math.min(roof, cg.rise + c.y + hit.timeOfImpact - y - 0.22); if (l <= 0.3) break; }
      if (roof < cg.riseMax && roof <= (cg.roofT > 0 ? cg.roof : 9)) { cg.roof = roof; cg.roofT = 0.45; } else cg.roofT = Math.max(0, (cg.roofT || 0) - DT); if (cg.roofT > 0) top = Math.min(top, cg.roof); // 문틀을 다 지날 때까지 낮춘 채로
    }
    const to = on ? Math.max(0, top) * (0.76 + 0.24 * Math.sin(cg.bob * 2.7)) : 0; cg.rise += clamp(to - cg.rise, -1.5 * DT, 0.8 * DT);
  }

  // ── 장애물이 쓰는 도구 ─────────────────────
  // 사람을 툭 쳐서 넘어뜨린다
  bop(p, vx, vy, vz, id) { if (p.state !== 'walk' || this.time - (p.lastKnock ?? -9) < 1.4) return false; p.lastKnock = this.time; if (id) this.cause.hit(p.idx, id); if (!p.knock(vx, vy, vz, this)) return false; this.emit({ t: 'bonk', p: p.idx, v: Math.hypot(vx, vy, vz) }); return true; }
  // 사람을 납작하게 만든다
  flatten(p, dur, id) { if (p.state === 'gone' || p.state === 'flat' || p.state === 'bubble') return; if (id) this.cause.hit(p.idx, id); this.release(p, 'fall', 'flat'); p.flatten(dur); this.emit({ t: 'flat', p: p.idx, pos: p.pos.clone() }); }
  // 공 모양 자리(at, r)에 물건이 닿아 있으면 dir 쪽으로 kc만큼 밀치고 dv만큼의 충격을 준다
  smack(at, r, dir, kc, dv, up, id, slab) {
    const cg = this.cargo; if (!cg || this.phase !== 'carry' || !cg.touched) return false; let near = null, nd = r;
    for (const [h, o] of cg.colOwner) { const col = this.world.getCollider(h), pr = col?.projectPoint(at, true); if (!pr) continue; if (slab && Math.abs(slab.F.uv(pr.point.x, pr.point.z)[0] - slab.u) > slab.hu + 0.12) continue; const d = pr.isInside ? 0 : Math.hypot(pr.point.x - at.x, pr.point.y - at.y, pr.point.z - at.z); if (d < nd) { nd = d; near = { o, x: pr.point.x, y: pr.point.y, z: pr.point.z }; } }
    if (!near) return false; if (id) this.cause.hit('cargo', id); const firm = cg.haul?.firm ?? 1, k = clamp(62 / cg.mass, 0.55, 1.15) * (this.holders ? 0.75 : 1) * firm * firm; // 무거운 것은 들이받혀도 꿈쩍 않고 덜 다친다: 느려서 못 피하는 대신
    if (kc) for (const p of cg.parts) { const v = p.body.linvel(), al = v.x * dir.x + v.z * dir.z, j = Math.max(0, kc * k - al) * p.m; p.body.applyImpulse({ x: dir.x * j, y: up * k * p.m, z: dir.z * j }, true); }
    this.bump.drop(true); this.bump.hit({ dv: dv * Math.min(firm, clamp(62 / cg.mass, 0.7, 1)), dir, at: near, what: id, haz: true }); return true; // 아주 무거운 것은 부딪혀도 덜 튄다
  }
  // by: { how: floor 찧음 / wall 박음 / swing 돌다가 휘두름, what: 무엇에 (벽의 이름표나 장애물 이름) }
  // 놓쳐서 떨어뜨린 값은 정해진 폭 안에서: 여러 번 튀어도 한 번으로 친다. 한 번 금이 간 물건은 다음에 더 크게 벌어진다
  _worse() { return 1 + 0.35 * clamp((this.drops || 1) - 1, 0, 4); }
  _dropMin() { const c = this.cargo; return 18 * Math.sqrt(c.frag) * this.diff.dmg * (c.adj === 'floaty' ? 0.8 : c.adj === 'bouncy' ? 1.2 : 1) * this._worse(); }
  _dropMax() { const c = this.cargo; return (22 + 15 * Math.min(1.75, this.combo.noun.frag) + (c.adj === 'fragile' ? 11 * c.s : 0)) * Math.sqrt(this.diff.dmg) * this._worse(); }
  _damage(d, pos, dir, by) {
    if (this.dropT !== undefined && this.time - this.dropT < 2.4 && !this.holders) { if (!this.dropD) d = Math.max(d, this._dropMin()); d = Math.min(d, this._dropMax() - this.dropD); this.dropD += d; if (d < 0.5) return; }
    const was = this.hp; this.hp = Math.max(0, this.hp - d); this.cause.hurt(by);
    this.emit({ t: 'crack', held: this.holders > 0, dmg: d, hp: this.hp, was, pos, dir, ...by });
    if (this.hp <= 0) this._fail('break', pos);
  }

  _fail(kind, pos) {
    if (this.phase !== 'carry') return;
    const holding = this.players.filter((p) => p.grips).map((p) => p.idx); for (const p of this.players) this.together.pop(p);
    const c = findCulprit({ kind, failT: this.time, slips: this.slips, holding, offs: this.cause.offs, by: this.cause.cargo(kind), hurt: kind === 'fall' ? 'out' : this.cause.last?.how, what: this.cause.last?.what });
    this.phase = 'ending'; this.phaseT = 0; this.streakWas = this.streak; this.streak = 0;
    this._finish({ ok: false, kind, culprit: c, loyal: loyalOf({ kind, culprit: c, slips: this.slips, holding, offs: this.cause.offs, players: this.players.length }), state: { break: '박살', fall: '추락', ascend: '승천', giveup: '포기' }[kind] });
    const at = pos?.clone?.() || this.cargo?.center(V()); this.emit({ t: 'fail', kind, pos: at });
    this.scene = kind === 'giveup' || !at ? null : new Blame(this, kind, c, at);
    if (kind === 'break') { this._clearCargoSoon = true; }
  }
  _succeed() {
    for (const p of this.players) this.together.pop(p);
    this.phase = 'ending'; this.phaseT = 0; for (const p of this.players) { p.spot = undefined; p.there = false; p.hopT = 0; } const g = GRADE(this.hp); this.streak++; this.newBest = this.streak > this.best; this.best = Math.max(this.best, this.streak);
    const mx = Math.max(...this.players.map((p) => p.holdTime)); const lead = this.players.filter((p) => p.holdTime > mx - 0.25).map((p) => p.idx);
    this._finish({ ok: true, kind: 'ok', state: g.label, stars: g.stars, longest: lead, holdTime: mx });
    this.emit({ t: 'success', stars: g.stars });
    // 길에서 떨어졌거나 한참 뒤처진 친구도 축하 자리에는 하늘에서 떨어져 끼어든다
    if (this.players.length > 1) { const D = this.pad, [fx, fz] = this.lv.face, far = (p) => p.state === 'gone' || Math.hypot(p.pos.x - D.x, p.pos.z - D.z) > 5 || Math.abs(p.pos.y - 0.9 - D.y) > 2.5, [a, b] = this.players; if (far(a) || far(b)) { const q = far(a) ? b : a; q.spot = fx ? (q.pos.z - D.z) * fx < 0 ? -1 : 1 : (q.pos.x - D.x) * -fz < 0 ? -1 : 1; (q === a ? b : a).spot = -q.spot; for (const p of this.players) if (far(p)) { this.release(p, 'fall'); p.teleport({ x: D.x - fx * 0.75 - fz * p.spot * 1.95, y: D.y + 4.2, z: D.z - fz * 0.75 + fx * p.spot * 1.95, yaw: Math.atan2(-fx, -fz) }); p.late = true; this.emit({ t: 'late', p: p.idx, pos: p.pos.clone() }); } } }
  }
  // 배달 성공: 물건 양옆으로 비켜서서 화면을 보고 폴짝폴짝 뛴다
  _cheer() {
    const on = !!this.result?.ok && (this.phase === 'ending' || this.phase === 'receipt'); if (!on) { for (const p of this.players) p.cheer = 0; return; }
    const [fx, fz] = this.lv.face, yawF = Math.atan2(-fx, -fz); const cg = this.cargo; if (cg) { // 물건도 발판 위에 똑바로 서서 얼굴을 내민다
      cg.active = false; cg.tied = true; const b = cg.root.body, p = b.translation(), r = b.rotation(), v = b.linvel(), w = b.angvel(), k = Math.min(1, this.phaseT * 3), sp = (x, m) => clamp(x * 9, -m, m);
      const ty = this.pad.y + (cg.standY ?? 1) + 0.05 + 0.5 * Math.sin(Math.min(1, this.phaseT / 0.55) * Math.PI);
      _q.setFromAxisAngle(UPV, yawF + ({ cake: 0, glass: 0, fridge: 0.35 }[this.combo.noun.id] ?? 0.55)).multiply(_q2.set(r.x, r.y, r.z, r.w).invert()); quatToRotVec(_q, _b); if (_b.length() > 0.9) _b.setLength(0.9);
      b.setLinvel({ x: v.x + (sp(this.pad.x + 0.1 * fx - p.x, 4) - v.x) * k * 0.5, y: v.y + (sp(ty - p.y, 5) - v.y) * k * 0.5, z: v.z + (sp(this.pad.z + 0.1 * fz - p.z, 4) - v.z) * k * 0.5 }, true); b.setAngvel({ x: w.x + (_b.x * 9 - w.x) * k * 0.5, y: w.y + (_b.y * 9 - w.y) * k * 0.5, z: w.z + (_b.z * 9 - w.z) * k * 0.5 }, true);
    }
    const solo = this.players.length === 1, left = solo ? null : this.players[0].pos.z <= this.players[1].pos.z ? 0 : 1; const t = this.time;
    for (const p of this.players) {
      const inp = p.input; inp.grab = false; inp.jump = false; inp.x = inp.z = 0; if (p.state !== 'walk') { p.cheer = 0; continue; }
      p.spot ??= (solo ? (p.pos.z < this.pad.z ? -1 : 1) : this.players.indexOf(p) === left ? -1 : 1);
      const dx = this.pad.x - fx * 0.75 - fz * p.spot * 1.95 - p.pos.x, dz = this.pad.z - fz * 0.75 + fx * p.spot * 1.95 - p.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.22 && !p.there) { const k = Math.min(1, d * 1.6 + 0.25); inp.x = dx / d * k; inp.z = dz / d * k; if (this.phaseT > 1.6 && this.phase === 'ending') p.there = true; continue; }
      p.there = true; p.cheer = 1; p.yaw += clamp(wrapPi(yawF - p.spot * 0.42 - p.yaw), -9 * DT, 9 * DT);
      if (p.grounded && t > (p.hopT ?? 0)) { p.hopT = t + (this.phase === 'ending' ? 0.5 : 1.15) + p.idx * 0.07; p.body.applyImpulse({ x: 0, y: P.mass * 3.3, z: 0 }, true); p.jumpCd = 0.16; }
    }
  }
  _finish(r) {
    const mostN = Math.max(0, ...this.players.map((p) => p.slips));
    this.result = { ...r, combo: this.combo, time: this.runTime, section: this.lv.sections[this.stat.section], sectionIdx: this.stat.section, map: this.lv.id, diff: this.diff.id, wet: !!this.cargo && this.lv.water(this.cargo.center(_c).x, _c.z) !== null, rescued: this.rescued, rides: [...this.together.rides], puller: this.puller, hp: this.hp,
      most: mostN ? { who: this.players.filter((p) => p.slips === mostN).map((p) => p.idx), n: mostN } : null, streak: this.streak, best: this.best, solo: this.players.length === 1 };
  }

  _flow() {
    // 다 같이 포기 2초. 나르는 중이면 영수증(공동 포기)이 나오고, 아직 뽑는 중이면 곧바로 처음부터
    if (this.canQuit) { if (this.players.every((p) => p.input.giveup)) { this.giveUp += DT; if (this.giveUp >= 2) { if (this.phase === 'carry') this._fail('giveup'); else return this.quit(); } } else this.giveUp = Math.max(0, this.giveUp - DT * 3); }
    const t = this.phaseT;
    if (this.phase === 'ready') {
      const p = this.players[this.puller]; if (!p) return;
      const d = Math.hypot(p.pos.x - LEVER.x, p.pos.z - LEVER.z); p.nearLever = d < 2.5;
      if (p.nearLever && p.input.grab && t > 0.25) { p.leverHold = true; this.pullLever(this.forced); }
    } else if (this.phase === 'spin') {
      for (let i = 0; i < 3; i++) if (this._reel === i && t >= 1.15 + i * 0.75) { this._reel++; this.emit({ t: 'reel', i, combo: this.combo }); }
      if (t > 0.6) for (const p of this.players) p.leverHold = false;
      if (t >= 2.95) this._reveal();
    } else if (this.phase === 'reveal') {
      if (t >= 2) { this.phase = 'carry'; this.phaseT = 0; this.runTime = 0; this.cargo.active = true; this.cargo.standY = this.cargo.root.body.translation().y - DROP.y; this.emit({ t: 'go' }); }
    } else if (this.phase === 'carry') {
      this.runTime += DT;
      for (const p of this.players) if (p.grips) p.holdTime += DT;
    } else if (this.phase === 'ending') {
      if (t >= (this.result.ok ? 3.0 : this.scene?.end ?? 0.5)) { this.phase = 'receipt'; this.phaseT = 0; for (const p of this.players) this.release(p, 'end'); this.emit({ t: 'receipt', result: this.result }); }
    }
  }

  // 떨어진 사람이 다시 나올 자리: 물건이 있는 구간의 시작점. 앞질러 갔어도 물건을 지나치지 않고, 뒤처졌어도 물건 근처로 돌아온다
  _backSpot(p) {
    const cg = this.cargo, S = this.lv.respawn[cg ? this.lv.section(this.cargoS) : p.checkpoint], a = this.lv.at(this.lv.project(S.x, S.z).s, {});
    const busy = [...this.players.filter((q) => q !== p && q.state !== 'gone').map((q) => [q.pos, 0.9]), ...(cg ? [[cg.center(V()), 1.9]] : [])];
    const open = (x, z) => busy.every(([q, r]) => Math.abs(q.y - S.y) > 4 || Math.hypot(q.x - x, q.z - z) > r);
    const floor = (x, z) => { const h = this.world.castRay(new this.R.Ray({ x, y: S.y + 1.6, z }, { x: 0, y: -1, z: 0 }), 2.4, true, undefined, GR.viewRay); return h && Math.abs(1.6 - h.timeOfImpact) < 0.7; };
    // 비어 있으면 제자리, 아니면 조금씩 뒤·옆·앞으로 비켜서
    for (const d of [0, 1.0, 2.0, 2.8]) for (const [f, l] of d ? [[-1, 0], [0, 1], [0, -1], [-0.7, 0.7], [-0.7, -0.7], [1, 0]] : [[0, 0]]) { const x = S.x + (a.tx * f - a.tz * l) * d, z = S.z + (a.tz * f + a.tx * l) * d; if (open(x, z) && (!d || floor(x, z))) return { ...S, x, z }; }
    return S;
  }

  _after() {
    const cg = this.cargo;
    for (const p of this.players) {
      const t = p.body.translation(), v = p.body.linvel(); p.pos.set(t.x, t.y, t.z); p.vel.set(v.x, v.y, v.z);
      const pr = this.lv.project(t.x, t.z), wet = this.lv.water(t.x, t.z); p.s = pr.s;
      if (p.float || p.home) continue; /* 연기 중. 자리는 blame.js가 지킨다 */ if (p.state === 'gone') { if (p.stateT > 0) p.stateT += 0; p.goneT += DT; if (!p.dipped && t.y < 0.35 && p.goneWater) { p.dipped = true; this.emit({ t: 'dip', p: p.idx, pos: p.pos.clone() }); } if (p.goneT > 2 && !this.scene) { // 망한 뒤에는 되살리지 않는다: 되살아나는 자리는 장면에서 한참 멀다. 어디 세울지는 blame.js가 정한다
        p.teleport(this._backSpot(p));
        this.emit({ t: 'respawn', p: p.idx }); const L = this.together.leader(); if (this.phase === 'carry' && L && L !== p && this.together.here(L) && p.pos.distanceTo(L.pos) > TOGETHER.leash) this.together.wrap(p); /* 친구가 멀리 갔으면 바로 방울로 */ } continue; }
      if (p.state === 'bubble') continue;
      if (p.grounded && pr.d < 3.4 && Math.abs(t.y - 0.9 - pr.y) < 1.6) p.checkpoint = Math.max(p.checkpoint, this.lv.section(pr.s));
      // 길옆 비탈에 내려서 버린 사람: 뛰어도 못 올라올 만큼 낮으면 떨어진 것과 같다 (회오리에 날려 턱 밖에 선 채 못 돌아오던 일)
      if (p.grounded) p.lostT = p.offRoad && t.y - 0.9 < pr.y - STRAND[0] ? p.lostT + DT : 0; else if (p.lostT) p.lostT += DT; // 콩콩 뛰는 동안에도 센다
      if (t.y < pr.y - 2.6 || t.y < this.lv.killY || p.lostT > STRAND[1]) {
        p.lostT = 0; this.release(p, 'fall', 'fell'); p.state = 'gone'; p.stateT = 0; p.goneT = 0; p.fellT = this.time; this.emit({ t: 'playerFall', p: p.idx, water: wet !== null });
        p.goneY = t.y; p.dipped = false; p.goneWater = wet !== null;
      }
    }
    // 사라지는 동안엔 계속 떨어지게 두고 물에 닿으면 멈춘다
    for (const p of this.players) if (p.state === 'gone' && !p.float && p.pos.y < -3) { p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.body.setTranslation({ x: p.pos.x, y: -3, z: p.pos.z }, true); }
    this.cause.step();
    if (this._clearCargoSoon) { this._clearCargoSoon = false; this.brokenPose = this._pose(); this.emit({ t: 'shatter', pose: this.brokenPose }); this._clearCargo(); return; }
    if (!cg || !this.cargo) return;
    const c = cg.center(_a), pr = this.lv.project(c.x, c.z); this.cargoS = pr.s; cg.s0 = pr.s;
    if (this.phase === 'carry') {
      if (pr.d < 4) { this.stat.section = this.lv.section(pr.s); this.stat.maxS = Math.max(this.stat.maxS, pr.s); }
      if (!cg.touched && cg.adj === 'bouncy') for (const p of cg.parts) { const v = p.body.linvel(); if (v.y > 0) p.body.setLinvel({ x: v.x * 0.97, y: v.y * 0.94, z: v.z * 0.97 }, true); }
      if (this.holders) { this.floatT = 0; cg.bounceLeft = Math.min(1, cg.bounceLeft + DT * 0.6); }
      // 승천
      if (cg.lift > 0 && !this.holders && !cg.tied) { this.floatT += DT; if (c.y > pr.y + 6.2 || (this.floatT > 5 && c.y > pr.y + 4)) return this._fail('ascend'); }
      // 추락
      if (c.y < pr.y - 1.7 || this.offroad) { this.offroad = false; if (this.rescues > 0) return this._rescue(); return this._fail('fall'); }
      if (this.rescueT > 0) this._float(cg);
      // 배달 발판
      const on = Math.hypot(c.x - this.pad.x, c.z - this.pad.z) < this.pad.r + 0.25 && c.y < this.pad.y + 3.4;
      if (on && (cg.lift > 0 || cg.hover) && !this.holders) this._moor(cg);
      if (on) { if (!this.padT) this.emit({ t: 'pad' }); this.padT += DT; const k = Math.floor(this.padT); if (k > 0 && k < 3 && k !== Math.floor(this.padT - DT)) this.emit({ t: 'padTick', k }); } else this.padT = Math.max(0, this.padT - DT * 1.5);
      if (this.padT >= 3) this._succeed();
    } else if (this.phase === 'ending' && this.result && !this.result.ok) {
      if (this.offroad && !this._offHit && this.result.kind === 'fall') { this._offHit = true; const w = this.lv.water(c.x, c.z) !== null && c.y < 1.5; if (!w) { this.emit({ t: 'shatter', pose: this._pose() }); this.scene?.landed(); this._clearCargo(); } }
      if (this.cargo && this.result.kind === 'fall' && this.lv.water(c.x, c.z) !== null && c.y < 0.3 && !this._splashed) { this._splashed = true; this.scene?.landed(); this.emit({ t: 'splash', pos: c.clone() }); }
    }
    this.offroad = false;
    if (this.phase !== 'ending') { this._offHit = false; this._splashed = false; }
    // 문짝에 맞음
    if (this.cargo) for (const d of cg.doors) if (d.w > 2.4 && d.hitCd <= 0) {
      for (const p of this.players) {
        if (p.state !== 'walk' || (p.grips && d.w < 4.6)) continue; // 물건을 쥔 사람은 세게 열릴 때만 맞는다
        const b = cg.root.body, t = b.translation(), r = b.rotation(); const q = new Quaternion(r.x, r.y, r.z, r.w).invert();
        _b.copy(p.pos).sub(t).applyQuaternion(q); if (_b.y < -0.2 || _b.y > 2.4) continue;
        const x = (_b.x - d.hinge[0]) * -d.side, z = _b.z - d.hinge[2], rr = Math.hypot(x, z), a = Math.atan2(z, x);
        if (rr < 1.15 && rr > 0.2 && Math.abs(a - d.a) < 0.42) { d.hitCd = 1; d.w *= 0.4; _b.set(0, 0, 1).applyQuaternion(q.invert()); this.emit({ t: 'doorHit', p: p.idx }); this.cause.hit(p.idx, 'door'); p.knock(_b.x * 4.4, 2.6, _b.z * 4.4, this); }
      }
    }
  }

  // 순한맛: 떨어진 물건을 풍선이 한 번 건져 준다
  _rescue() {
    this.rescues--; this.rescued++; this.rescueT = 2.6; const cg = this.cargo, sp = this.lv.respawn[this.stat.section], t0 = cg.root.body.translation(), dx = sp.x - t0.x, dy = sp.y + 4.2 - t0.y, dz = sp.z - t0.z;
    for (const p of this.players) if (p.grips) this.release(p, 'fall'); for (const p of cg.parts) { const t = p.body.translation(); p.body.setTranslation({ x: t.x + dx, y: t.y + dy, z: t.z + dz }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
    this.bump.drop(); this.emit({ t: 'rescue', pos: V(sp.x, sp.y + 4, sp.z), section: this.stat.section });
  }
  _float(cg) { this.rescueT -= DT; if (this.holders) this.rescueT = 0; this.bump.drop(true); for (const p of cg.parts) { const v = p.body.linvel(), w = p.body.angvel(); p.body.setLinvel({ x: v.x * 0.9, y: Math.max(v.y, -1.9), z: v.z * 0.9 }, true); p.body.setAngvel({ x: w.x * 0.9, y: w.y * 0.9, z: w.z * 0.9 }, true); } cg.root.body.applyTorqueImpulse({ x: 0, y: 0, z: 0 }, true); }

  // 매트 위에서 놓은 뜨는 물건은 줄이 매트에 걸려 천천히 내려앉는다. "여기에 놓기"라고 적힌 데서 놓았는데 날아가 버리면 억울하다.
  _moor(cg) {
    if (!cg.tied) { cg.tied = true; this.emit({ t: 'moor', pos: cg.center(V()) }); }
    for (const { body } of cg.parts) { const v = body.linvel(); body.setLinvel({ x: v.x * 0.9, y: clamp(v.y, -1.2, 0.6), z: v.z * 0.9 }, true); }
  }

  _pose() { return this.cargo.parts.map((p) => { const t = p.body.translation(), r = p.body.rotation(), v = p.body.linvel(), w = p.body.angvel(); return { name: p.name, p: [t.x, t.y, t.z], q: [r.x, r.y, r.z, r.w], v: [v.x, v.y, v.z], w: [w.x, w.y, w.z] }; }); }
  drain() { const e = this.events; this.events = []; return e; }
}
export { makeCombo };
