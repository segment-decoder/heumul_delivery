// 카메라: 뒤에서 조금 위로 따라가며 물건과 동료를 늘 한 화면에 담는다.
import * as T from '../../vendor/three.module.js';
import { SHOP } from './shop.js';
import { Intent } from './intent.js';

const V = (...a) => new T.Vector3(...a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// 비켜 보기: 든 물건이 몸을 가리면 옆으로 돌고, 앞길만 가리면 위로 올라가서 본다. 누르는 방향은 그대로 길 방향이다.
// 몸이 잘 보이는데 길 때문에 옆으로 돌면 길이 비스듬해져서 오히려 나쁘다
const SIDE = {
  spots: [[0, 0], [0.5, 0], [-0.5, 0], [1, 0], [-1, 0], [0, 0.5], [0.5, 0.5], [-0.5, 0.5], [1, 0.5], [-1, 0.5], [0, 1], [0.5, 1], [-0.5, 1], [1, 1], [-1, 1]], // 후보 자리: [옆으로 -1~1, 위로 0~1]
  turn: 0.38,        // 옆으로 가장 많이 도는 각도 (라디안). 더 돌면 앞으로 눌러도 화면에서 비스듬히 걷는다
  lift: [0.6, 4.2],  // 들고 있을 때 더 올라가는 높이: 보통, 위에서 볼 때 (m)
  body: 2.4, road: 1.8, wall: 3, edge: 1.2, turned: 1.1, idle: 5, up: 0.3, // 몸이 가림, 앞길이 가림, 벽이 막음, 화면 가장자리로 지붕이나 간판이 밀고 들어옴, 옆으로 돎(많이 돌수록 더. 몸이 다 보이면 idle), 위로 감: 클수록 싫어한다
  better: 0.8, rise: 0.25, // 이만큼 더 나아야 옆으로, 위아래로 자리를 옮긴다 (왔다 갔다 하지 않게)
  look: 0.2, stay: 0.8, flip: 9, // 다시 살피는 간격, 옮긴 뒤 머무는 시간, 반대쪽으로 넘어가기 전 기다리는 시간 (초)
};
export class CameraRig {
  constructor(cam) { this.cam = cam; this.pos = V(0, 16, 13); this.look = V(0, 13, 2); this.pv = V(); this.lv = V(); this.fov = 44; this.trauma = 0; this.t = 0; this.dir = V(0, 0, -1); this.focus = V(); this.snap = true; this.side = this.sideV = this.lift = this.liftV = 0; this.want = SIDE.spots[0]; this.sign = 0; this.lookT = this.flipT = 0; this.shop = this.door = 0; this.shopOn = false; this.intent = new Intent(); }
  shake(k) { this.trauma = Math.min(1, this.trauma + k); }
  // 누구를 화면에 담을지. 모여 있으면 물건과 사람을 다 같이, 흩어지면 앞장선 사람(sim/together.js)을 따라간다
  _party(o, act) {
    const c = o.cargo || o.lastCargo || o.players[0]?.pos || V(0, 12.9, 6), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), L = act.find((p) => p.idx === o.lead) || act.find((p) => p.state !== 'bubble') || act[0], pts = [];
    this.lost = L || o.phase !== 'carry' ? 0 : (this.lost || 0) + o.dt; if (this.lost > 0 && this.lost < 0.9 && this.fo) return { fo: this.fo, r: 0, pts }; // 혼자 떨어지면 잠깐 그 자리를 본다
    if (o.phase !== 'carry' || !L) { pts.push({ p: c, w: 1.4 }); for (const p of act) pts.push({ p: p.pos, w: 1 }); }
    else {
      const away = L.pos.distanceTo(c), wc = 1 - sst(6.5, 9.5, away); if (wc > 0) pts.push({ p: c, w: 1.4 * wc });
      for (const p of act) { const left = p === L ? 0 : sst(0.8, -0.8, L.pos.z) * sst(-0.4, 0.8, p.pos.z) * sst(2.5, 4.5, p.pos.distanceTo(L.pos)); /* 든 사람은 문밖, 이 사람은 창고 안: 둘 다 담으려다 간판만 보인다 */ const w = p === L ? 1 : (1 - left) * ( p.state === 'bubble' ? 0 : p.s > L.s ? 1 - sst(8.5, 11.5, Math.max(p.pos.distanceTo(L.pos), p.s - L.s)) : 1 - sst(10, 13, p.pos.distanceTo(L.pos))); /* 앞질러 모퉁이를 돈 친구까지 담으려다 바위 속에 들어가지 않게, 앞은 길 따라 잰 거리로 놓아준다 */ if (w > 0) pts.push({ p: p.pos, w, who: 1, v: p.vel }); }
    }
    const fo = V(); let sum = 0, r = 0; for (const q of pts) { fo.addScaledVector(q.p, q.w); sum += q.w; } fo.multiplyScalar(1 / sum);
    if (L && o.phase === 'carry' && act.length === 1) { const k = sst(6.5, 9.5, L.pos.distanceTo(c)) * 1.8 / Math.max(1, flat(c, L.pos)); fo.x += (c.x - L.pos.x) * k; fo.z += (c.z - L.pos.z) * k; } // 혼자 멀어지면 돌아갈 쪽을 조금 더 보여 준다
    { const go = this.go ||= V(), k = L && o.phase === 'carry' ? sst(6.5, 9.5, L.pos.distanceTo(c)) * 0.45 : 0, v = L?.vel; go.x += ((v ? v.x : 0) * k - go.x) * (1 - Math.exp(-o.dt * 3)); go.z += ((v ? v.z : 0) * k - go.z) * (1 - Math.exp(-o.dt * 3)); fo.x += go.x; fo.z += go.z; } // 물건 없이 달릴 때는 카메라가 가는 쪽으로 조금 앞선다
    for (const q of pts) r = Math.max(r, flat(q.p, fo) * Math.min(1, q.w)); this.fo = fo; return { fo, r, pts };
  }
  // 창고 앞벽을 내릴까 (0 서 있음 ~ 1 다 내려감)
  _shop(o, fo) {
    const z = this.pos.z, at = Math.min(fo.z + SHOP.bare, o.cargo?.z ?? 99); // 친구가 창고에 남아도 나가는 물건을 따라 열린다
    if (o.phase === 'carry') this.shopOn = this.shopOn ? at < SHOP.far && z > SHOP.out : at < SHOP.near && z > SHOP.back;
    this.shop = this.snap ? +this.shopOn : clamp(this.shop + (this.shopOn ? 1 : -1) * o.dt / SHOP.sec, 0, 1);
    const past = (o.cargo?.z ?? 0) < SHOP.past;
    this.door = this.snap ? +past : clamp(this.door + (past ? 1 : -1) * o.dt / SHOP.doorSec, 0, 1);
  }
  get shopCut() { return this.shop > 0 ? SHOP.top + (SHOP.low - SHOP.top) * sst(0, 1, this.shop) : 99; } // 이 높이 위로는 앞벽이 없다
  get shopDoor() { return SHOP.door + (SHOP.low - SHOP.door) * this.door; } // 이 높이까지는 문틀이 남는다
  // 벽에 막히는지 재는 광선. 1이면 안 막힘. 앞벽이 내려가 있으면 창고 안(z > -0.9) 부분은 빼고 잰다
  _ray(o, x, y, z, a, b, c) {
    const Z = -0.9, from = z > Z, to = z + c > Z; if (this.shop <= 0.5 || (!from && !to)) return o.ray(x, y, z, a, b, c);
    if (from && to) return 1;
    const k = (Z - z) / c, l = from ? 1 - k : k; return from ? o.ray(x + a * k, y + b * k, Z, a * l, b * l, c * l) : o.ray(x, y, z, a * l, b * l, c * l);
  }
  // 얼마나 물러설지. 사람이 머리부터 발까지 다 들어올 때까지 물러선다. 이쪽으로 걸어오면 0.55초 뒤 자리까지 담는다. 물러서기는 빠르게, 다가오기는 천천히
  _back(pts, fo, D, F, o, tall) {
    const tan = Math.tan(F * Math.PI / 360), d = this.dir, high = (D) => 3.9 + Math.max(0, (D - 7.4 - tall * 3.5 - (o.tall || 0) * 0.55) / 1.15) * 0.55 + (o.tall || 0) * 0.42, who = pts.filter((q) => q.who && q.w > 0.3);
    const fits = (D) => {
      const H = high(D), ay = 0.25 + (o.tall || 0) * 0.42 - tall * 1.5 + this.intent.up, far = D + 1.6 + this.intent.ahead, l = Math.hypot(far, ay - H), fx = far / l, fy = (ay - H) / l; // 앞(d)과 위(y)로 본 시선
      return who.every(({ p, v: go }) => [-0.8, 0.8].every((h) => { const u = (p.x - fo.x) * d.x + (p.z - fo.z) * d.z + Math.min(0, go.x * d.x + go.z * d.z) * 0.55 + D, v = p.y + h - fo.y - H, side = Math.abs((p.x - fo.x) * -d.z + (p.z - fo.z) * d.x), z = u * fx + v * fy, y = v * fx - u * fy; return z > 0.5 && Math.abs(y) < z * tan * 0.86 && side < z * tan * o.aspect * 0.9; }));
    };
    while (D < 19 && !fits(D)) D += 0.5; if (this.snap || this.D === undefined || o.phase !== 'carry') this.D = D; this.D += (D - this.D) * (1 - Math.exp(-o.dt * (D > this.D ? 6 : 1.6))); return { D: this.D, H: high(this.D) };
  }
  // 어디서 볼지 고른다. 후보 자리마다 몸 세 군데와 앞길 세 군데가 물건에 가리는지, 벽이 막는지 재 본다
  _side(o, fo, act, back) {
    const on = o.phase === 'carry' && !!o.cargo && !!o.see && act.some((p) => p.grips) && (!o.mode || o.mode === 'ok'), out = Math.max(this.shop, sst(2.4, -3.2, fo.z)), room = on ? out : 0, rise = room * (this.snap ? 1 : Math.max(this.shop, sst(-0.8, -4, this.pos.z))) /* 천장이 없어졌거나 카메라까지 문을 나온 다음에 올라간다 */, turn = SIDE.turn * (o.aspect < 1 ? 0.7 : 1), high = (u) => SIDE.lift[0] + (SIDE.lift[1] - SIDE.lift[0]) * u;
    this.flipT = Math.max(0, this.flipT - o.dt); this.lookT -= o.dt;
    if (!on || out <= 0) this.want = SIDE.spots[0];
    else if (this.lookT <= 0) {
      this.lookT = SIDE.look; const cost = this._cost(o, fo, act, back, turn * room, (u) => high(u) * rise), now = cost(this.want); let best = this.want, low = now;
      for (const w of SIDE.spots) { if (w === this.want || (w[0] * this.sign < 0 && this.flipT > 0)) continue; const k = cost(w) + (w[0] === this.want[0] ? SIDE.rise : SIDE.better); if (k < low) { low = k; best = w; } }
      if (best !== this.want) { const f = Math.sign(best[0]); if (f && f !== this.sign) { this.sign = f; this.flipT = SIDE.flip; } this.want = best; this.lookT = SIDE.stay; }
    }
    const v = this.look.clone().sub(this.pos), off = Math.atan2(v.z * this.dir.x - v.x * this.dir.z, v.x * this.dir.x + v.z * this.dir.z) - this.intent.turn, lag = this.snap ? 0 : off * Math.sign(this.want[0]) - Math.abs(this.side); // 모퉁이에서는 화면이 길보다 늦게 돈다. 그쪽으로 또 비키면 앞으로 눌러도 옆으로 걷는다
    const side = this.want[0] * turn * room * (1 - sst(0.1, 0.4, lag)), lift = high(this.want[1]) * rise; if (this.snap) { this.side = side; this.lift = lift; this.sideV = this.liftV = 0; return; }
    const h = Math.min(0.05, o.dt); this.sideV += ((side - this.side) * 3.4 - this.sideV * 3.7) * h; this.side += this.sideV * h; this.liftV += ((lift - this.lift) * 3.4 - this.liftV * 3.7) * h; this.lift += this.liftV * h;
  }
  _cost(o, fo, act, back, turn, high) {
    const s = o.lv.project(o.cargo.x, o.cargo.z).s, walk = act.filter((p) => p.state === 'walk'), body = walk.flatMap((p) => [0.55, 0.1, -0.35].map((h) => [p.pos.x, p.pos.y + h, p.pos.z])), wall = [[fo.x, fo.y + 0.5, fo.z], ...walk.map((p) => [p.pos.x, p.pos.y + 0.55, p.pos.z])];
    const road = [2.5, 3.5, 4.5].map((u) => { const a = o.lv.at(Math.min(o.lv.len, s + u), {}); return [a.x, a.y + 0.15, a.z]; }), part = (L, bad) => (L.length ? L.filter(bad).length / L.length : 0);
    const rim = [[-4.2, -1], [4.2, -1], [-4.2, 1], [4.2, 1]]; // 화면 네 귀퉁이: 눈에서 [옆, 위]로 가는 길의 앞쪽 절반이 막히는지 본다
    const at = (f, u) => this._eye(fo, this.intent.total(f * turn), back.D, back.H + this.intent.lift + high(u)), dark = (e) => (q) => !o.see(e.x, e.y, e.z, ...q), turned = body.some(dark(at(0, 0))) ? SIDE.turned : SIDE.idle;
    return ([f, u]) => { const px = -this.dir.z, pz = this.dir.x, e = at(f, u), hid = dark(e); return SIDE.body * part(body, hid) + SIDE.road * part(road, hid) + SIDE.wall * part(wall, (q) => this._ray(o, ...q, e.x - q[0], e.y - q[1], e.z - q[2]) < 1) + SIDE.edge * part(rim, (q) => { const w = [fo.x + (q[0] * px) - e.x, fo.y + q[1] - e.y, fo.z + (q[0] * pz) - e.z].map((v) => v * 0.55); return this._ray(o, e.x, e.y, e.z, ...w) < 1; }) + turned * f * f + SIDE.up * u; };
  }
  _eye(fo, turn, D, H) { const d = this.dir, c = Math.cos(turn), s = Math.sin(turn); return V(fo.x - D * (d.x * c - d.z * s), fo.y + H, fo.z - D * (d.z * c + d.x * s)); }
  _aim(o) { // 상황별 목표
    const { phase, players, aspect } = o, tall = aspect < 1 ? 1 : 0; let P = V(), A = V(), F = 44;
    if (phase === 'ready' && o.tut) { P.set(0.3, 17.9, 14.4); A.set(0.3, 12.7, 4.9); F = tall ? 82 : 64; if (tall) { P.set(0.3, 18.1, 14.4); A.set(0.3, 11.2, 4.4); } }
    else if (phase === 'ready' || phase === 'spin') { P.set(0.5, 15.6, 14.0 + tall * 0.6); A.set(0.5, 14.35 - tall * 2.2, 2.0); F = tall ? 82 : 50; if (phase === 'spin') { P.set(0.1, 16.0, 11.6 + tall * 3); A.set(0.05, 15.45 - tall * 3.0, 1.0); F = tall ? 82 : 46; } }
    else if (phase === 'reveal') { P.set(0.2, 14.9, 14.3); A.set(0, 13.75 - tall * 1.7, 5.6); F = tall ? 80 : 50; }
    else {
      const act = players.filter((p) => p.state !== 'gone'), { fo, r, pts } = this._party(o, act);
      const lv = o.lv, L = o.phase === 'carry' ? act.find((p) => p.idx === o.lead && p.state !== 'bubble') || act.find((p) => p.state !== 'bubble') : null, s0 = lv.project(fo.x, fo.z).s, s = s0 + (L ? clamp(lv.project(L.pos.x, L.pos.z).s - s0, 0, 1.6) + 0.75 : 0) /* 반 발짝 앞을 본다. 앞장선 사람 쪽으로도 당긴다: 무거운 것을 끌면 사람이 한참 앞에 있다: 사람이 모퉁이를 돌 때 화면도 돈다 */, a = lv.at(s - 1.2, {}), b = lv.at(s + 3.6, {}); const d = V(b.x - a.x, 0, b.z - a.z); if (d.lengthSq() > 0.01) d.normalize(); else d.copy(this.dir); if (!this.dirT) this.dirT = d.clone(); this.dirT.copy(d);
      const tallItem = o.tall || 0, inside = sst(-3.5, 1.5, fo.z); this.dir.lerp(this.dirT, this.snap ? 1 : 1 - Math.exp(-o.dt * 2.1)).normalize();
      this.intent.step(o.dt, lv, L?.pos, s, this.snap);
      this._shop(o, fo); const wall = 1 - this.shop; F = tall ? 60 : 46; const back = this._back(pts, fo, clamp(7.4 + Math.max(0, r - 2) * 1.15 + tallItem * 0.55 + tall * 3.5, 7.4, 17), F, o, tall);
      this._side(o, fo, act, back); const look = this.intent, yaw = look.total(this.side), c = Math.cos(look.turn), q = Math.sin(look.turn), on = 1.6 - Math.abs(this.side) * 0.9 + look.ahead; P.copy(this._eye(fo, yaw, back.D, back.H + this.lift + look.lift)); A.set(fo.x + (this.dir.x * c - this.dir.z * q) * on, 0, fo.z + (this.dir.z * c + this.dir.x * q) * on); A.y = fo.y + 0.25 + tallItem * 0.42 - tall * 1.5 + look.up;
      if (inside > 0) { P.z = Math.min(P.z, 14.4); P.y = Math.min(P.y, 18.6 + this.shop * 9); P.x = clamp(P.x, -5.6, 5.6); }
      // 앞벽이 서 있을 때 창고 문을 지나면 카메라도 문틀 아래로 몸을 낮춘다 (간판을 뚫고 지나가지 않게)
      const dk = wall * sst(10.2, 6.2, P.z) * sst(-2.6, -0.9, P.z); if (Math.abs(fo.x) < 6 && dk > 0) { P.y += (Math.min(P.y, 14.2 + clamp(P.z - 4, 0, 6) * 0.14) - P.y) * dk; P.x += (clamp(P.x, -0.7, 0.7) - P.x) * dk; A.y += (Math.max(A.y, 13.1) - A.y) * dk * 0.75; }
      if (o.mode && o.mode !== 'ok') { this.endP ??= P.clone(); P.copy(this.endP); } else this.endP = null; // 끝난 자리에서 지켜본다
      if (o.mode === 'break') { A.lerp(o.lastCargo, 0.7); F = 42; }
      if (o.scene) return this._scene(o, act, { P, A, F });
      if (o.mode === 'ok') { const Q = lv.pad; P.set(Q.x - 6.1 - tall * 3.0, Q.y + 2.35 + tall * 0.5, Q.z + 0.9 * (1 - tall)); A.set(Q.x + 0.9, Q.y + 1.25 + (o.tall ? 0.7 : 0) - tall * 1.2, Q.z); F = tall ? 66 : 42 + (o.tall ? 6 : 0); }
    }
    return { P, A, F };
  }
  // 망한 뒤 연기 (sim/blame.js). 1막: 떨어지거나 날아가는 물건과 놀란 얼굴을 한 화면에. 2막: 탁 바뀌어 범인을 가운데에
  _scene(o, act, base) {
    const sc = o.scene, d = sc.dir, tall = o.aspect < 1 ? 1 : 0, wide = o.aspect > 1.25, key = sc.beat ? 'blame' : sc.kind, P = V(), A = V(); let F = 44;
    const star = sc.beat ? act.filter((p) => sc.star.some((q) => q.idx === p.idx)) : []; if (this.shot !== sc) { this.shot = sc; this.shotK = this.fallP = null; }
    if (star.length) {
      const M = V(); for (const p of star) M.addScaledVector(p.pos, 1 / star.length); const ex = act.filter((p) => !star.includes(p) && sc.extra.some((q) => q.idx === p.idx)); let sep = 0; for (const p of [...ex, ...star]) sep = Math.max(sep, Math.hypot(p.pos.x - M.x, p.pos.z - M.z));
      const t = sc.t - sc.t1, rx = d.z, rz = -d.x; let side = 0; for (const p of ex) side += (p.pos.x - M.x) * rx + (p.pos.z - M.z) * rz; let dy = 0; for (const p of ex) dy += p.pos.y - M.y; // 화면 오른쪽 = (d.z, -d.x)
      let D = clamp((star.length > 1 ? 3.4 + sep * 1.5 : 3.7 + Math.max(0, sep - 1.4) * 0.75 + Math.abs(dy) * 0.8) + tall * 1.4, 3.4, 8) - 0.35 * sst(0, 1.6, t); if (!tall) D = Math.max(D, Math.abs(side) * 1.8); D = Math.min(D, Math.max(2.8, (sc.free ?? 9) * 0.92)); F = 40 + tall * 14;
      // 영수증이 올라오면 범인은 그 옆으로 비켜선다. 찌르는 손가락은 영수증 뒤에서 튀어나온다
      const k = wide ? sst(0.05, 0.55, o.phaseT ?? 0) * (o.paper ? 1 : 0) : 0; if (star.length > 1) D += (clamp(sep * 3.1, 3.0, D) - D) * k; else if (ex.length && Math.abs(side) > 1.2) D += (clamp(Math.abs(side) * 1.55, 2.6, D) - D) * k; // 친구도 영수증 반대쪽으로 다 나오게 다가선다
      const W = 2 * Math.tan(F * Math.PI / 360) * D * o.aspect; let off = star.length > 1 ? 0 : (sc.side || (side >= 0 ? 1 : -1)) * W * ((ex.length ? 0.268 : 0.255) * k + clamp(Math.abs(side) / W - 0.38, ex.length ? 0.03 : 0, 0.13) * (1 - k));
      if (tall) { // 세로로 긴 화면: 두 사람의 양 끝이 폭에 꼭 들어오게 물러서고, 모자라면 화각을 넓힌다
        const X = [...ex, ...star].map((p) => (p.pos.x - M.x) * rx + (p.pos.z - M.z) * rz), lo = Math.min(...X), hi = Math.max(...X), need = hi - lo + 1.6; off = (lo + hi) / 2;
        D = clamp(need / (2 * Math.tan(27 * Math.PI / 180) * o.aspect), 4.2, Math.max(2.8, Math.min(7, (sc.free ?? 9) * 0.92))) - 0.35 * sst(0, 1.6, t); F = clamp(Math.atan(need / (2 * D * o.aspect)) * 114.6, 50, 84);
      }
      A.set(M.x + rx * off, M.y + 0.24 + clamp(dy, -1, 1) * 0.32 - tall * 0.5, M.z + rz * off); const ce = 1 / Math.hypot(1, sc.el); P.copy(A).addScaledVector(d, D * ce); P.y = M.y + 0.24 + D * ce * sc.el + tall * 0.1;
      // 세로 화면은 영수증이 아래쪽을 다 덮는다. 고개를 숙여 얼굴을 영수증 위 빈 자리로 올린다
      if (tall) { const h = Math.hypot(A.x - P.x, A.z - P.z), up = Math.atan2(M.y + 0.42 + Math.max(0, dy) * 0.5 - P.y, h) - Math.atan(0.56 * Math.tan(F * Math.PI / 360)), k2 = sst(0.05, 0.55, o.phaseT ?? 0) * (o.paper ? 1 : 0); A.y += (P.y + h * Math.tan(up) - A.y) * k2; }
    } else if (sc.kind !== 'break') {
      act = act.filter((p) => sc.shown.some((q) => q.idx === p.idx)); /* 곁에 아무도 안 남았으면 떨어지는 물건을 본다 */ const M = V(), I = o.lastCargo; if (act.length) for (const p of act) M.addScaledVector(p.pos, 1 / act.length); else M.set(I.x - d.x * 2.5, (this.fallY ??= I.y + 2), I.z - d.z * 2.5); if (act.length) this.fallY = M.y;
      const up = sc.kind === 'ascend', D = Math.min((up ? 7.6 : 7.4) + tall * 1.2, Math.max(3.2, (sc.free ?? 9) * 0.92)); const ce = 1 / Math.hypot(1, sc.el); P.copy(M).addScaledVector(d, D * ce); P.y = M.y + 0.4 + D * ce * sc.el; P.copy(this.fallP ??= P.clone()); // 사람이 떨어져도 카메라는 제자리에서 고개만 돌린다 (따라 내려가면 벽에 박힌다)
      const ang = (q, h) => Math.atan2(q.y + h - P.y, Math.max(1.2, Math.hypot(q.x - P.x, q.z - P.z))), am = ang(M, 0.45), ai = ang(I, up ? 0.9 + (o.tall ? 1.6 : 0) : 0), sp = Math.abs(am - ai) * 57.3; F = clamp(sp + 20, 46, 72 + tall * 8); const lim = (F / 2 - 9) / 57.3, c0 = clamp((am + ai) / 2, am - lim, am + lim), c = !act.length ? ai : c0 + (ai - c0) * (up ? 0.85 * sst(0.4, 0.95, sc.t) : 0.45 * sst(0.1, 0.4, sc.t)); // 놀란 얼굴을 보여 준 다음에는 물건 쪽을 더 따라간다
      const hx = I.x - P.x, hz = I.z - P.z, yaw = Math.atan2(M.x - P.x, M.z - P.z), dy = Math.atan2(Math.sin(Math.atan2(hx, hz) - yaw), Math.cos(Math.atan2(hx, hz) - yaw)), y2 = yaw + clamp(dy * 0.5, -0.4, 0.4); A.set(P.x + Math.sin(y2) * Math.cos(c) * 6, P.y + Math.sin(c) * 6, P.z + Math.cos(y2) * Math.cos(c) * 6);
    } else return base;
    if (this.shotK !== key) { const f = V(this.look.x - this.pos.x, 0, this.look.z - this.pos.z).normalize(); if (sc.beat || f.x * -d.x + f.z * -d.z < 0.72) { this.snap = true; } this.shotK = key; }
    return { P, A, F };
  }
  update(dt, o) {
    this.t += dt; if (!o.scene) this.shot = this.fallY = this.fallP = null; if (o.cine || o.scene?.beat || (o.phase !== 'carry' && o.phase !== 'ending')) { this.shop = this.door = 0; this.shopOn = false; } const { P, A, F } = o.cine ? o.cine : this._aim({ ...o, dt }); if (this.snap) { this.pos.copy(P); this.look.copy(A); this.fov = F; this.pv.set(0, 0, 0); this.lv.set(0, 0, 0); this.snap = false; }
    const sp = (x, v, t, w) => { const e = x.clone().sub(t), n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; for (let i = 0; i < n; i++) { v.addScaledVector(e, -w * w * h).multiplyScalar(1 / (1 + 2 * w * h)); e.addScaledVector(v, h); } x.copy(t).add(e); }; const k = o.phase === 'carry' ? 1 : 1.15;
    sp(this.pos, this.pv, P, (this.pos.z < -0.8 && this.pos.z > -9 && P.y > this.pos.y ? 5.4 : 3.6) * k); sp(this.look, this.lv, A, 5.2 * k); this.fov += (F - this.fov) * (1 - Math.exp(-dt * 3));
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    if (!o.scene) { const k = (1 - this.shop) * (this.pos.z > 0 ? sst(3.2, 1.2, this.pos.z) : sst(-1.4, -0.6, this.pos.z)); if (k > 0 && Math.abs(this.pos.x) < 4) { this.pos.y += (Math.min(this.pos.y, 14.3) - this.pos.y) * k; this.pos.x += (clamp(this.pos.x, -1.0, 1.0) - this.pos.x) * k; } }
    const c = this.cam, q = this.trauma * this.trauma, n = (a, b) => Math.sin(this.t * a) * 0.6 + Math.sin(this.t * a * 1.73 + b) * 0.4; c.position.copy(this.pos); c.position.x += n(31, 1) * q * 0.22; c.position.y += n(37, 2) * q * 0.22; c.fov = this.fov; c.updateProjectionMatrix(); c.up.set(0, 1, 0); c.lookAt(this.look.x, this.look.y, this.look.z); c.rotateZ(n(27, 3) * q * 0.03); c.updateMatrixWorld();
  }
}
