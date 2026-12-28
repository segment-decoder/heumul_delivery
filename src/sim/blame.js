// 망한 뒤의 짧은 연기. 0막 사고(물건과 사람을 한 화면에) → 1막 놀란 얼굴 → 2막 범인 콕 집기(고무 팔이 범인 볼을 찌른다).
// 누가 무엇을 하고 어느 쪽을 보는지만 정한다. 그리는 일은 view가 한다.
import { GR } from './groups.js';
import { V, clamp, wrapPi } from './mathx.js';

const ROOM = 3.6;                                // 카메라가 이만큼은 물러설 수 있어야 좋은 무대다 (m)
const NEARBY = [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6, 8, -8, 10, -10, 13, -13]; // 길 위에서 무대를 찾아보는 순서 (m)
const SOAK = [[0, 0], [1.6, 0], [3, 0], [1.6, 3], [1.6, -3], [4.5, 0], [3, 5], [3, -5]]; // 물이나 눈밭에서 [길 바깥으로, 길을 따라] 비켜 보는 순서 (m)
const GAP = 1.8, PAUSE = 0.42, HOLD = 1.55;     // 놀란 얼굴로 굳어 있는 시간, 콕 집은 채로 멈춰 있는 시간
export const LOOK = [0.55, 1.05];                 // 중력 탓일 때: 으쓱 → 이 동안 서로 쳐다보고 → 동시에 고개를 떨군다
export const NEAR = 4.4;                        // 이보다 멀면 손가락이 볼까지 닿지 않는다
export const pokeAt = (n) => (n < 3 ? 0.36 + n * 0.4 : 1.16 + (n - 2) * 1.7); // n번째로 콕 찌르는 때 (2막 시작부터)
const _p = V(), _d = V();
const flat = (v) => { v.y = 0; const l = v.length(); return l > 1e-4 ? v.multiplyScalar(1 / l) : v.set(0, 0, 1); };

// p의 (발에서 가운데까지 뺀) 높이 y에서 카메라로 가는 줄(dx, dy, dz)이 q의 몸을 스치나 = 카메라에서 보면 p가 q 뒤에 있나
const KNEE = -0.12; // 무릎 위로만 트이면 된다. 발은 턱이나 난간에 좀 가려도 표정이 보이는 쪽이 낫다
const SEEN = [[0.42, 0.5], [0.05, 0.5], [-0.42, 0.15]]; // 얼굴, 가슴, 발의 높이와 저마다의 무게
const BODY = { r: 0.62, lo: -0.6, hi: 0.72 }; // 몸통 반지름 0.33에 얼굴 반쪽을 더한 너비: 얼굴이 반만 보여도 가린 것으로 친다
const behind = (p, q, y, dx, dy, dz) => {
  const l2 = dx * dx + dz * dz, t = clamp(((q.x - p.x) * dx + (q.z - p.z) * dz) / l2, 0, 1); if (t <= 0.02) return false;
  const h = p.y + y + dy * t - q.y; return h > BODY.lo && h < BODY.hi && Math.hypot(p.x + dx * t - q.x, p.z + dz * t - q.z) < BODY.r;
};

export class Blame {
  constructor(g, kind, culprit, item) {
    this.g = g; this.kind = kind; this.why = culprit.why; this.who = culprit.who; this.beat = 0; this.t = 0; this.t1 = kind === 'break' ? 0.5 : kind === 'ascend' ? 1.05 : 1.5;
    const on = g.players.filter((p) => p.state !== 'gone'); this.item = item.clone(); const pr = g.lv.project(item.x, item.z), at = g.lv.at(pr.s, {});
    // 멀리 떨어진 사람은 이 장면에 나오지 않는다. 다만 범인은 빼지 않는다
    const near = on.filter((p) => p.pos.distanceTo(item) < 9 || this.who.includes(p.idx)); this.cast = near; this.where = new Map(g.players.map((p) => [p.idx, p.pos.clone()]));
    const back = V(-at.tx, 0, -at.tz), one = near.reduce((a, p) => (!a || p.pos.distanceTo(item) < a.pos.distanceTo(item) ? p : a), null);
    // 첫 화면에는 물건 곁에 있던 사람만 담는다 (같이 떨어졌으면 아무도 없다). 멀리 있던 범인까지 담으려다 둘 사이의 벽만 보인다. 범인은 다음 장면에 끼어든다
    this.shown = near.filter((p) => p.pos.distanceTo(one.pos) < 6); const from = this.shown.length ? this.shown.map((p) => p.pos) : [item];
    // 추락은 낭떠러지 바깥에서 마주 본다: 떨어지는 물건과 놀란 얼굴이 한 화면에 들어온다
    this.dir = kind === 'fall' ? this.front(from, null, flat(flat(V(item.x - at.x, 0, item.z - at.z)).addScaledVector(back, 0.6)), 2.8, 9, [0.36, 0.7]) : kind === 'ascend' ? this.front(from, null, back, 1.2, 8, [0.06, 0.3, 0.6, 0.9]) : back;
    for (const p of near) { p.act = 'gasp'; p.actT = 0; p.aim = this.item.clone(); }
  }
  // 배우들이 바라볼 쪽 = 카메라가 설 쪽. 트여 있고, 두 사람이 서로를 가리지 않고, 거기 서면 얼굴이 정말 보이는 데를 고른다.
  // 눈둑이나 계단이 아랫몸을 가리면 더 높은 데(el = 오르는 기울기)에서 내려다본다
  front(from, axis, prefer, w, max, els = [0.12, 0.4, 0.75], star = null) {
    const mid = V(); for (const p of from) mid.addScaledVector(p, 1 / from.length); let best = -1e9; const out = V(0, 0, 1);
    for (let i = 0; i < 24; i++) for (const el of els) {
      const a = i / 24 * Math.PI * 2, l = Math.hypot(1, el), x = Math.sin(a), z = Math.cos(a), ray = [x / l, el / l, z / l]; let free = max;
      for (const p of [...from, mid]) for (const y of [KNEE, 0.5]) free = Math.min(free, this.open(p.x, p.y + y, p.z, ...ray, max));
      const D = Math.min(7.6, Math.max(2.8, free * 0.92)), hid = this.hidden(from, mid, ray, D), off = star && ((mid.x - star.x) * z - (mid.z - star.z) * x), late = (k) => this.hidden(from, _p.set(z, 0, -x).multiplyScalar(0.33 * D * k).add(star), ray, D); // 영수증이 올라오면 카메라가 범인 옆으로 비켜선다. 둘이면 짝이 보이는 쪽으로, 혼자면 더 트인 쪽으로
      const go = !star ? 0 : from.length > 1 ? (off >= 0 ? 1 : -1) : 0, l1 = star ? late(go || 1) : hid, l2 = star && !go && l1 > 0.01 ? late(-1) : 9, move = go || (l2 < l1 ? -1 : 1), then = Math.min(l1, l2);
      const s = clamp((free - 1.6) / (max * 0.75 - 1.6), 0, 1) * 3 - (hid + then) * 5 + (axis ? 3 * (1 - Math.abs(x * axis.x + z * axis.z)) : 0) + w * (x * prefer.x + z * prefer.z) - el * 1.2;
      if (s > best) { best = s; out.set(x, 0, z); this.free = free; this.el = el; this.hid = hid + then; this.side = star ? move : 0; }
    }
    return out;
  }
  // 가운데 c에서 ray 쪽으로 D만큼 물러선 카메라에서, 얼굴과 가슴이 얼마나 가려지나 (0 다 보임 ~ 1 다 가림).
  // 바위나 노점뿐 아니라 앞에 선 친구가 가리는 것도 센다
  hidden(from, c, ray, D) {
    const ex = c.x + ray[0] * D, ey = c.y + 0.24 + ray[1] * D, ez = c.z + ray[2] * D, lv = this.g.lv; let n = 0;
    for (const [k, w] of [[1, 1.5], [0.66, 0.5], [0.33, 0.5]]) if (c.y + 0.24 + ray[1] * D * k < lv.terrainCut(c.x + ray[0] * D * k, c.z + ray[2] * D * k) + 0.3 * k) n += w * from.length; // 산비탈 속으로 들어가지 않게
    for (const p of from) for (const [y, k] of SEEN) {
      const dx = ex - p.x, dy = ey - p.y - y, dz = ez - p.z, L = Math.hypot(dx, dy, dz);
      if (from.some((q) => q !== p && behind(p, q, y, dx, dy, dz)) || this.open(p.x, p.y + y, p.z, dx / L, dy / L, dz / L, L + 0.35) < L + 0.34) n += k;
      else if (this.g.close?.(ex, ey, ez, -dx / L, -dy / L, -dz / L)) n += k * 0.6;
    }
    return n / from.length;
  }
  // 이쪽으로 얼마나 트였나. 바위나 노점 그림에는 충돌체가 없으니, 화면이 있으면 그림도 재 본다 (sight와 close는 view/world.js가 붙인다)
  open(x, y, z, a, b, c, far) {
    const { R, world, sight } = this.g, h = world.castRay(new R.Ray({ x, y, z }, { x: a, y: b, z: c }), far, true, undefined, GR.viewRay);
    const d = h ? h.timeOfImpact : far; return sight ? Math.min(d, sight(x, y, z, a, b, c, far)) : d;
  }
  landed() { if (this.kind === 'fall' && !this.beat) this.t1 = Math.min(this.t1, Math.max(0.85, this.t + 0.4)); }
  get end() { return this.beat === 3 ? this.t1 + 0.35 : this.beat ? this.t1 + PAUSE + HOLD : 99; }

  step(dt) {
    const g = this.g; this.t += dt; this.cast = this.cast.filter((p) => g.players.includes(p) && (p.state !== 'gone' || p.float || p.home));
    if (g.cargo) g.cargo.center(this.item);
    if (!this.beat) { // 다 같이 떨어졌으면 모두 바닥에 닿을 때까지 기다렸다가 머리를 내민다
      if (!this.cast.length && this.t < 2.4) { if (g.players.every((p) => p.state === 'walk' || p.dipped || p.goneT > 1.1 || (p.goneT > 0.3 && Math.abs(p.vel.y) < 1))) this.t1 = Math.min(this.t1, this.t + 0.3); else this.t1 = Math.max(this.t1, this.t + 0.3); }
      if (this.t >= this.t1) this.cut();
    } else if (this.beat === 1 && this.t >= this.t1 + PAUSE) this.accuse();
    const t2 = this.t - this.t1 - PAUSE;
    for (const p of this.cast) {
      const i = p.input; i.grab = i.jump = false; i.x = i.z = 0; p.actT += dt; if (this.beat) this.hold(p); if (p.state !== 'walk' && !p.float) continue;
      if (p.back) { if (this.beat < 2 || (p.actT < 0.5 && Math.hypot(p.pos.x - p.back.q.pos.x, p.pos.z - p.back.q.pos.z) < GAP)) { i.x = p.back.x; i.z = p.back.z; if (Math.hypot(p.pos.x - p.back.q.pos.x, p.pos.z - p.back.q.pos.z) >= GAP) i.x = i.z = 0; } else { p.back = null; p.home?.copy(p.pos); } }
      if (!this.beat) { // 펄쩍 뛰며 두 볼을 감싼다
        p.aim.copy(this.item); if (!p.took && p.grounded && p.actT > 0.07) { p.took = true; p.body.applyImpulse({ x: 0, y: p.body.mass() * 2.5, z: 0 }, true); p.jumpCd = 0.16; }
      } else if (p.act === 'point') { this.faceOf(p.to, p.aim); while (t2 - p.lag >= pokeAt(p.pokes)) { if (p.near) g.emit({ t: 'poke', p: p.to, by: p.idx, n: p.pokes, dx: p.aim.x - p.pos.x, dz: p.aim.z - p.pos.z }); p.pokes++; } }
      p.yaw += clamp(wrapPi(this.gaze(p) - p.yaw), -11 * dt, 11 * dt);
      if (p.float) { const k = Math.min(1, (this.t - this.t1) / 0.32), up = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2), F = p.float; p.body.setTranslation({ x: F.x, y: F.y - 1.1 * (1 - up) + (F.wet ? 0.05 * Math.sin(this.t * 3.1 + p.idx * 2) : 0), z: F.z }, true); p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); }
    }
  }
  // 몸을 돌릴 쪽: 서로 똑바로 마주 보지 않고, 늘 카메라 쪽으로 반쯤 튼다
  gaze(p) {
    if (!this.beat) flat(_d.copy(this.item).sub(p.pos)).addScaledVector(this.dir, this.kind === 'break' ? 1.15 : 1);
    else if (p.act === 'point') flat(_d.copy(p.aim).sub(p.pos)).addScaledVector(this.dir, this.star.length > 1 ? 1.35 : 0.95);
    else if (p.act === 'gasp') flat(_d.copy(this.item).sub(p.pos)).multiplyScalar(0.25).add(this.dir);
    else if (p.act === 'shrug' && this.cast.length > 1 && p.actT > LOOK[0] && p.actT < LOOK[1]) flat(_d.copy(this.cast.find((q) => q !== p).pos).sub(p.pos)).addScaledVector(this.dir, 0.8); // 으쓱하다 서로 눈이 마주친다
    else { _d.copy(this.dir); if (p.by) _d.addScaledVector(flat(_p.copy(p.by.pos).sub(p.pos)), -0.12); }
    return Math.atan2(_d.x, _d.z);
  }
  // 범인의 볼 자리. 그 사이 떨어져 사라졌으면 마지막으로 서 있던 곳
  faceOf(idx, out) { const q = this.g.players.find((p) => p.idx === idx); if (q && (q.state !== 'gone' || q.float)) this.where.get(idx)?.copy(q.pos); out.copy(this.where.get(idx) || this.item); out.y += 0.36; return out; }

  // 무대 고르기. 화면이 탁 바뀌는 순간이라 배우를 옮겨도 티가 안 난다. 떨어진 물이나 눈, 서 있던 자리, 곁에 끼어들 자리, 길 위 가까운 자리 순서로
  // 몸이 들어가고, 바닥이 움직이지 않고, 카메라가 설 데가 트인 첫 자리를 쓴다. 다 나쁘면 그중 가장 나은 자리
  stage() {
    const g = this.g, L = [...g.players].sort((a, b) => a.pos.distanceTo(this.item) - b.pos.distanceTo(this.item)), up = L.filter((p) => p.state === 'walk'), a = up[0], n = L.length; let best = null;
    const shot = (P, fit, soak = null) => { // P: 저마다 설 자리(가운데 높이). 좋은 자리면 true
      const ax = n > 1 ? flat(P[1].clone().sub(P[0])) : null, guilty = L.findIndex((p) => this.who.includes(p.idx)), one = n === 1 ? P[0] : L.filter((p) => this.who.includes(p.idx)).length === 1 ? P[guilty] : null, dir = this.front(P, ax, this.dir, this.kind === 'fall' ? 1.1 : 0.45, 5.2, undefined, one).clone();
      const bad = this.hid * 4 + Math.max(0, ROOM - this.free) + (fit ? 0 : 6); if (!best || bad < best.bad) best = { P, dir, free: this.free, el: this.el, side: this.side, soak, bad }; return bad < 0.5;
    };
    const pick = () => {
      if (!up.length) for (const [k, side] of SOAK) { const W = this.wash(L, k, side); if (W && shot(W.map((f) => V(f.x, f.y, f.z)), W.every((f) => this.wade(f)), W)) return; }
      if (a && up.length === n && L.every((p) => p.pos.distanceTo(a.pos) < 2.7) && shot(L.map((p) => p.pos.clone()), L.every((p) => p.grounded && this.fits(p.pos)))) return;
      if (a && n > 1 && a.grounded && this.fits(a.pos)) { const t = g.lv.at(g.lv.project(a.pos.x, a.pos.z).s, {}); for (const [x, z] of [[t.tx, t.tz], [-t.tx, -t.tz], [-t.tz, t.tx], [t.tz, -t.tx]]) if (this.ground(a, x, z, 1.8)) { const q = V(a.pos.x + x * 1.8, a.pos.y, a.pos.z + z * 1.8); if (this.fits(q) && shot(L.map((p) => (p === a ? a.pos.clone() : q.clone())), true)) return; } }
      const s0 = g.lv.project((a?.pos || this.item).x, (a?.pos || this.item).z).s, h = n > 1 ? 1 : 0; for (const ds of NEARBY) { const s = s0 + ds; if (s < 0 || s > g.lv.len) continue; const t = g.lv.at(s, {}); for (const [x, z] of n > 1 ? [[t.tx, t.tz], [-t.tz, t.tx]] : [[0, 0]]) { const P = L.map((p, i) => this.floor(t.x + x * h * (i ? -1 : 1), t.y, t.z + z * h * (i ? -1 : 1))); if (P.every((q) => q && this.fits(q)) && shot(P, true)) return; } }
    }; pick();
    if (!best) best = { P: L.map((p) => p.pos.clone()), dir: this.dir, free: this.free ?? 5, el: this.el ?? 0.4, soak: null };
    this.dir = best.dir; this.free = best.free; this.el = best.el; this.side = best.side; this.cast = L;
    L.forEach((p, i) => {
      const q = best.P[i], f = best.soak?.[i]; p.act = 'gasp'; p.actT = 0; p.aim = this.item.clone(); this.where.set(p.idx, q.clone());
      if (f) { p.wet = f.wet; p.teleport({ x: f.x, y: f.y - 0.9 - 1.1, z: f.z, yaw: p.yaw }); p.state = 'gone'; p.float = f; p.grounded = !f.wet; p.pos.copy(q); g.emit({ t: 'surface', p: p.idx, wet: f.wet, pos: V(f.x, f.wet ? g.lv.water(f.x, f.z) : f.y - 0.5, f.z) }); }
      else if (p.state !== 'walk' || p.pos.distanceTo(q) > 0.05) { p.wet = p.state === 'gone' && !!p.dipped; p.teleport({ x: q.x, y: q.y - 0.9, z: q.z, yaw: p.yaw }); p.took = true; g.emit({ t: 'late', p: p.idx, pos: p.pos.clone() }); }
      p.home = q.clone();
    });
  }
  // 떨어진 자리에서 머리를 쏙 내민다 (물이면 떠 있고, 눈이면 파묻혀 있다). 다리나 처마 밑이면 k만큼 길 바깥으로, side만큼 길을 따라 비켜서
  wash(L, k, side) {
    const lv = this.g.lv, at = (x, z) => { const w = lv.water(x, z), h = lv.terrainCut(x, z), wet = w !== null && w > h + 0.35; return { x, z, wet, y: wet ? w + 0.17 : h + (lv.id === 'snow' ? 0.42 : 0.9) }; };
    let P = L.map((p) => V(p.pos.x, 0, p.pos.z)); if (P.length > 1) { const c = P[0].clone().add(P[1]).multiplyScalar(0.5), d = flat(P[1].clone().sub(P[0])), h = clamp(P[0].distanceTo(P[1]) / 2, 0.95, 1.1); if (P[0].distanceTo(P[1]) > 5) c.copy(P[Math.max(0, L.findIndex((p) => this.who.includes(p.idx)))]); P = [c.clone().addScaledVector(d, -h), c.clone().addScaledVector(d, h)]; }
    const t = lv.at(lv.project(P[0].x, P[0].z).s, {}), out = Math.sign((P[0].x - t.x) * -t.tz + (P[0].z - t.z) * t.tx) || 1; for (const p of P) { p.x += -t.tz * out * k + t.tx * side; p.z += t.tx * out * k + t.tz * side; }
    const W = P.map((p) => at(p.x, p.z)); return W.some((f) => !Number.isFinite(f.y)) ? null : W;
  }
  // 물이나 눈밭에 떠 있어도 되나: 머리 위로 지붕이 없고, 바위나 기둥 속이 아니고, 눈밭이면 가파르지 않다
  wade(f) {
    const lv = this.g.lv; if (this.open(f.x, f.y + 0.5, f.z, 0, 1, 0, 5) < 5 || !this.clearOf(f.x, f.y + 0.1, f.z)) return false; if (f.wet) return true;
    return [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([x, z]) => Math.abs(lv.terrainCut(f.x + x, f.z + z) - lv.terrainCut(f.x, f.z)) < 0.45);
  }
  floor(x, y, z) { const { R, world } = this.g, h = world.castRay(new R.Ray({ x, y: y + 1.2, z }, { x: 0, y: -1, z: 0 }), 2, true, undefined, GR.viewRay); return h ? V(x, y + 1.2 - h.timeOfImpact + 0.9, z) : null; }
  // 몸이 벽이나 노점에 안 끼나 (서 있는 몸보다 조금 큰 통으로 잰다)
  clearOf(x, y, z) { const { R, world } = this.g; this.tub ||= new R.Capsule(0.2, 0.4); return !world.intersectionWithShape({ x, y: y + 0.12, z }, { x: 0, y: 0, z: 0, w: 1 }, this.tub, undefined, GR.viewRay); }
  // 여기 서 있어도 되나: 평평하고 가만히 있는 바닥 위, 장애물이 안 지나가는 데
  fits(q) {
    const { R, world } = this.g, g = this.g, s = g.lv.project(q.x, q.z).s; if (g.busy(s, 0.8) || !this.clearOf(q.x, q.y, q.z)) return false;
    return [[0, 0], [0.32, 0], [-0.32, 0], [0, 0.32], [0, -0.32]].every(([x, z]) => { const h = world.castRay(new R.Ray({ x: q.x + x, y: q.y, z: q.z + z }, { x: 0, y: -1, z: 0 }), 1.4, true, undefined, GR.viewRay); return h && Math.abs(h.timeOfImpact - 0.9) < 0.28 && h.collider.parent()?.isFixed(); });
  }
  // 연기하는 동안 자리를 지킨다: 바닥이 꺼지거나 눈덩이에 밀려도 화면 밖으로 안 나간다
  hold(p) { const H = p.home, t = p.body.translation(); if (!H || p.float || p.back) return; const x = t.x - H.x, z = t.z - H.z, d = Math.hypot(x, z); if (d > 0.3 || t.y < H.y - 0.35) { const k = d > 0.3 ? 0.3 / d : 1; p.body.setTranslation({ x: H.x + x * k, y: Math.max(t.y, H.y - 0.05), z: H.z + z * k }, true); const v = p.body.linvel(); p.body.setLinvel({ x: 0, y: Math.max(0, v.y), z: 0 }, true); } }
  // 1막: 탁 바뀌어 놀란 얼굴들을 가까이
  cut() {
    this.stage(); const L = this.cast, guilty = L.filter((p) => this.who.includes(p.idx)); this.beat = 1; this.star = guilty.length ? guilty : L; this.extra = L.filter((p) => !this.star.includes(p));
    const a = L[0], b = L[1], ax = b ? flat(V(b.pos.x - a.pos.x, 0, b.pos.z - a.pos.z)) : null;
    // 화면이 바뀌는 순간 이미 반쯤 돌아서 있다 (등부터 보이지 않게)
    for (const p of L) if (p.state === 'walk' || p.float) { const y = this.gaze(p); p.yaw = wrapPi(y + clamp(wrapPi(p.yaw - y), -0.5, 0.5)); }
    // 코앞에 붙어 있으면 손가락이 안 보인다: 뒤가 안전한 사람이 한 걸음 물러선다
    if (b && !a.float && a.pos.distanceTo(b.pos) < GAP) { const safe = [[a, -1], [b, 1]].filter(([p, k]) => p.state === 'walk' && this.ground(p, ax.x * k, ax.z * k)); for (const [p, k] of safe) p.back = { x: ax.x * k, z: ax.z * k, q: p === a ? b : a }; }
    this.g.emit({ t: 'closeup' });
  }
  // 2막: 범인 콕 집기
  accuse() {
    const g = this.g, L = this.cast, guilty = L.filter((p) => this.who.includes(p.idx)); this.beat = 2; if (!L.length) { this.beat = 3; this.t1 = this.t; return; }
    for (const p of L) {
      p.actT = 0; p.by = null; p.lag = p.pokes = 0; p.arc = 0.07; const other = guilty.find((q) => q !== p), miss = this.who.find((i) => i !== p.idx);
      if (!this.who.length) p.act = 'shrug'; // 중력 탓
      else if (other || (miss !== undefined && !guilty.includes(p))) { p.act = 'point'; p.to = other ? other.idx : miss; if (other) other.by = p; }
      else p.act = 'sorry';
    }
    const pt = L.filter((p) => p.act === 'point'); if (pt.length > 1) { pt[0].arc = 0.26; pt[1].arc = -0.2; pt[1].lag = 0.2; } // 서로 찌를 때는 번갈아, 팔이 위아래로 비켜 가게
    for (const p of pt) { this.faceOf(p.to, p.aim); p.near = p.pos.distanceTo(p.aim) < NEAR && L.some((q) => q.idx === p.to); }
    g.emit({ t: 'blame', who: this.who, acts: L.map((p) => [p.idx, p.act]) });
  }
  ground(p, x, z, len = 1.0) { // 이쪽으로 len만큼 가도 발 디딜 데가 있나
    const { R, world } = this.g; if (world.castRay(new R.Ray({ x: p.pos.x, y: p.pos.y - 0.1, z: p.pos.z }, { x, y: 0, z }), len + 0.15, true, undefined, GR.viewRay)) return false;
    for (let d = 0.35; d <= len + 0.01; d += 0.325) { const h = world.castRay(new R.Ray({ x: p.pos.x + x * d, y: p.pos.y, z: p.pos.z + z * d }, { x: 0, y: -1, z: 0 }), 1.6, true, undefined, GR.viewRay); if (!h || Math.abs(h.timeOfImpact - 0.9) > 0.3) return false; }
    return true;
  }
  clear() { for (const p of this.g.players) { p.back = p.float = p.by = p.act = p.home = null; p.took = p.wet = false; } }
}

