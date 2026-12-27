// 형용사를 움직임으로 보여 준다. 물건에 새 물체를 붙이지도, 겉을 칠하지도 않는다. 움직임 하나로 알아보게 하고, 곁들이는 것은 되도록 적게 둔다
//   깨지기 쉬운: 달달 떤다 / 미끄러운: 물기 어린 윤기가 돌고 가끔 물이 똑 떨어진다 / 떠오르는: 부풀어 숨 쉰다 / 뜨거운: 김이 가늘게 오른다 / 끈적이는: 붙은 데서 가닥이 늘어난다
//   팔딱거리는: 새우처럼 몸을 말았다가 확 편다. 손에서 빠져나가기 전에는 크게, 오래 만다 / 무거운: 기운 채 바닥에 끌리고, 힘을 쓸 때마다 끌리는 모서리에서 흙먼지가 인다
//   탱글거리는: 움직임에 따라 온몸이 젤리 덩어리처럼 쏠리고 늘어나고 납작해진다 / 빙글빙글 도는: 팽이처럼 살짝 기울어 돈다
//   졸고 있는: 고개를 두어 번 꾸벅이다 축 늘어져 천천히 숨 쉬고, 화들짝 깬다. 눈이 있으면 눈을 감는다
//   달아나는: 가는 쪽으로 몸을 숙이고 좌우로 뒤뚱뒤뚱 총총 뛴다. 들려 있어도 발을 구르며 빠져나갈 틈을 본다
// 부사는 얼마나 심한지만 정한다: k = 0(살짝) ~ 1(미친 듯이). 모두 겉모습일 뿐이고 물리에는 영향이 없다.
import * as T from '../../vendor/three.module.js';
import { propMaterial, mk } from './materials.js';
import { COMMON } from './glsl.js';

const V = (...a) => new T.Vector3(...a), _v = V(), _w = V(), _a = V(), _b = V(), _q = new T.Quaternion();
const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); }, rnd = () => Math.random();

export function makeTrait(view, combo) { return new { fragile: Tremble, slippery: Drip, flopping: Flop, floaty: Puff, heavy: Drag, bouncy: Jelly, sticky: Goo, hot: Steam, spinning: Whirl, fleeing: Scurry, dozing: Nod }[combo.adj.id](view, view.k); }

class Trait {
  constructor(view, k) { this.view = view; this.k = k; this.casters = []; this.time = 0; }
  tick(dt) { this.time += dt; } // 규칙이 한 번 돌 때마다. (dt, world, body)
  render() {}
  event() {}
  dispose() {}
}

// ── 깨지기 쉬운: 가만히 있어도 달달 떨고, 움직이면 더 떤다 ──────
class Tremble extends Trait {
  tick(dt, world, body) {
    this.time += dt; const v = body.root.body.linvel(), go = Math.min(1, Math.hypot(v.x, v.y, v.z) / 2.5), t = this.time;
    const burst = Math.max(0, Math.sin(t * mix(3.2, 5.2, this.k))) ** 0.6, a = mix(0.007, 0.021, this.k) * (0.35 + 0.65 * Math.max(burst, go)), j = this.view.shiver;
    j.pp.copy(j.p); j.p.set(Math.sin(t * 131) * a, Math.abs(Math.sin(t * 97)) * a * 0.7, Math.cos(t * 113) * a);
  }
}

// ── 미끄러운: 물이 가끔 똑 떨어진다 ─────────────────
class Drip extends Trait {
  tick(dt, world, body) {
    this.time += dt; if (rnd() > mix(0.025, 0.075, this.k)) return;
    const S = this.view.shape.seeds, s = S[Math.floor(rnd() * S.length)]; this.view.at(s, s.bone, _v); const c = body.root.body.translation(); _v.y = mix(_v.y, c.y - 0.1, 0.75);
    world.fx.add({ p: V(_v.x, _v.y, _v.z), v: V(0, -0.2, 0), g: 9, drag: 0.1, life: 0.42 + rnd() * 0.15, s0: 0.026 + 0.012 * rnd(), s1: 0.02, kind: 1, c: [0.72, 0.9, 1] });
  }
}

// ── 팔딱거리는: 튀기 직전에 몸을 말았다가, 튀는 순간 반대로 확 젖힌다 ──
// 휘는 축(쉬는 자세), 그 가운데와 반 길이. 선 것은 보는 사람 기준으로 옆으로, 누운 것은 위아래로 휜다 (뒤에서 봐도 보이게)
const BEND = { giraffe: ['y', 1.5, 1.9], sloth: ['y', 1.1, 1.1], fish: ['z', 0, 1.15], cake: ['x', 0, 0.95], fridge: ['y', 1.12, 1.12], glass: ['y', 1.1, 1.1] };
const AX = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
class Flop extends Trait {
  constructor(view, k) { super(view, k); const [ax, mid, half] = BEND[view.id]; this.ax = AX[ax]; this.to = V(0, 1, 0); this.side = 1; this.half = half; this.end = mix(0.44, 0.80, k); this.b = this.pb = this.v = 0; view.u.uBendA.value.set(this.ax.x, this.ax.y, this.ax.z, mid); }
  // 어느 쪽으로 휠지는 움츠리기 시작할 때 정하고, 한 번씩 번갈아 간다
  aim(world) {
    const c = this.view.cur[0], cam = world.stage.cam.position; this.side = -this.side; _v.copy(this.ax).applyQuaternion(c.q); _w.set(cam.x, cam.y, cam.z).sub(c.p).normalize(); this.to.crossVectors(_v, _w); if (this.to.lengthSq() < 0.05) this.to.set(1, 0, 0); else if (Math.abs(_v.y) < 0.6) this.to.set(0, this.side, 0).addScaledVector(_v, -_v.y * this.side);
    this.to.normalize().multiplyScalar(Math.abs(_v.y) < 0.6 ? 1 : this.side).applyQuaternion(_q.copy(c.q).invert());
  }
  tick(dt, world, body) {
    void body; const F = world.game.flop, k = F?.k || 0, wind = k > (this.pk || 0) || (F?.big && k > 0.9), w = wind ? 26 : 17; this.pb = this.b; if (wind && !this.was) this.aim(world); this.was = wind; this.pk = k;
    const shake = F?.big && k > 0.9 ? 0.05 * Math.sin((this.time += dt) * 58) : 0; // 크게 말고는 부르르 버틴다: 이때 멈춰 서면 된다
    this.v += ((k + shake - this.b) * w * w - 2 * (wind ? 0.9 : 0.13) * w * this.v) * dt; this.b = clamp(this.b + this.v * dt, -1.3, 1.1);
  }
  event(e) { if (e.t === 'flop' || e.t === 'flopOut') this.v = e.big || e.t === 'flopOut' ? -34 : -20; } // 확 펴는 순간
  render(al, q) {
    const u = this.view.u, k = mix(this.pb, this.b, al) * this.end; _v.copy(this.to).applyQuaternion(q); u.uBendD.value.set(_v.x, _v.y, _v.z, Math.abs(k) < 0.002 ? 0 : k / (this.half * this.half)); u.uBendW.value.copy(this.ax).applyQuaternion(q);
  }
}

// ── 떠오르는: 바람 든 풍선처럼 부풀었다 줄었다 한다 ──────────
class Puff extends Trait {
  render() { this.view.u.uSwell.value = mix(0.050, 0.092, this.k) * (1 + 0.32 * Math.sin(this.time * 2.7)); }
}

// ── 무거운: 바닥에 끌린다. 끌린 자리가 옅게 남았다가 금세 사라지고, 왈칵 당길 때마다 끌리는 모서리에서 흙먼지가 낮게 인다 ─────
const PTS = 72, GAP = 0.11, FADE = 3.2; // 자국의 마디 수, 마디 사이(m), 사라지는 시간(초)
class Drag extends Trait {
  constructor(view, k) {
    super(view, k); const n = PTS * 2, I = []; this.P = new Float32Array(n * 3); this.A = new Float32Array(n * 2); for (let i = 0; i < n; i++) this.A[i * 2] = i % 2 ? 1 : -1; for (let i = 0; i < PTS - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.BufferGeometry(), dyn = (a, z) => { const t = new T.BufferAttribute(a, z); t.setUsage(T.DynamicDrawUsage); return t; }; g.setAttribute('position', dyn(this.P, 3)); g.setAttribute('ua', dyn(this.A, 2)); g.setIndex(I);
    this.mesh = new T.Mesh(g, mk({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute vec2 ua; varying vec2 vA; varying vec3 vP; void main(){ vA = ua; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: COMMON + 'varying vec2 vA; varying vec3 vP; void main(){ float a = abs(vA.x), e = smoothstep(0.60, 0.72, a) * smoothstep(1.0, 0.88, a), n = texture2D(uNoise, vec2(vA.x * 0.35, 0.0) + vP.xz * 0.02).r; gl_FragColor = vec4(0.07, 0.055, 0.05, vA.y * (e * 0.30 + 0.10 * smoothstep(0.42, 0.66, n) * smoothstep(1.0, 0.8, a))); }' }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; view.group.add(this.mesh); this.L = []; // 새 마디가 앞
  }
  tick(dt, world, body) {
    const g = world.game, c = body.root.body.worldCom(), v = body.root.body.linvel(), hv = Math.hypot(v.x, v.z); this.time += dt; const L = this.L; for (const q of L) q.t += dt; while (L.length && L[L.length - 1].t > FADE) L.pop();
    const on = g.dragging && g.holders && hv > 0.3 && g.time - (body.floorT ?? -9) < 0.1, w = Math.min(...body.def.half);
    if (on) {
      const dx = v.x / hv, dz = v.z / hv, x = c.x - dx * w * 0.6, z = c.z - dz * w * 0.6, q = L[0]; if (!q || Math.hypot(q.x - x, q.z - z) > GAP) { const y = world.castDown(x, c.y, z, 3); if (y !== null) { L.unshift({ x, y: y + 0.012, z, nx: -dz * w * 0.8, nz: dx * w * 0.8, t: 0, cut: !this.on || (q && Math.abs(q.y - y) > 0.1) }); if (L.length > PTS) L.pop(); this.on = true; } } // 계단 턱에서는 자국이 끊긴다
      if (rnd() < (0.06 + 0.30 * Math.max(0, g.tug)) * (0.6 + 0.8 * this.k)) { const a = rnd() * 2 - 1, r = 0.08 + 0.05 * this.k, by = L[0]?.y ?? body.bottomY(); world.fx.add({ p: V(x - dz * a * w, by + 0.05, z + dx * a * w), v: V(-v.x * 0.2 - dz * a * 0.3, 0.25 + rnd() * 0.25, -v.z * 0.2 + dx * a * 0.3), drag: 2.4, life: 0.45 + rnd() * 0.35, s0: r, s1: r * 3.0, c: [0.86, 0.8, 0.7], a: 0.38 }); }
    } else this.on = false;
    const P = this.P, A = this.A; for (let i = 0; i < PTS; i++) { const q = L[Math.min(i, L.length - 1)], o = i * 6; if (!q) { A[i * 4 + 1] = A[i * 4 + 3] = 0; continue; } P[o] = q.x - q.nx; P[o + 1] = P[o + 4] = q.y; P[o + 2] = q.z - q.nz; P[o + 3] = q.x + q.nx; P[o + 5] = q.z + q.nz; const p = L[i - 1]; A[i * 4 + 1] = A[i * 4 + 3] = i >= L.length || q.cut || p?.cut ? 0 : smooth((FADE - q.t) / 1.6); }
    const G = this.mesh.geometry.attributes; G.position.needsUpdate = G.ua.needsUpdate = true;
  }
  event(e, world) { if (e.t === 'put' || (e.t === 'hit' && e.v > 1.2)) world.rig.shake(mix(0.08, 0.22, this.k)); } // 내려놓으면 쿵
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

// ── 탱글거리는: 젤리 덩어리. 밑동(들고 있으면 손이 쥔 데)은 붙어 있고 나머지는 한 박자 늦게 따라온다 ──
//   빨라지면 뒤로 쏠리고, 멈추면 앞으로 쏠렸다가 출렁출렁 되돌아온다. 바닥에 닿으면 납작해졌다 길쭉해진다. 물리(물건의 가속도)만 보고 움직인다
class Jelly extends Trait {
  constructor(view, k) { super(view, k); const b = view.shape.geo.boundingBox; this.tall = b.max.y - b.min.y; this.x = V(); this.v = V(); this.px = V(); this.t2 = V(); this.v2 = V(); this.pt = V(); this.y = this.vy = this.py = 0; this.u = null; this.pin = null; this.off = view.soft = V(); this.shear = view.shear = V(0, 0, 1); }
  tick(dt, world, body) {
    const b = body.root.body, l = b.linvel(), g = this.g = world.game, u = this.u || (this.u = V(l.x, l.y, l.z)), ax = clamp((l.x - u.x) / dt, -70, 70), ay = clamp((l.y - u.y) / dt + (body.held ? 0 : 18), -160, 160), az = clamp((l.z - u.z) / dt, -70, 70); u.set(l.x, l.y, l.z); this.time += dt; void ay;
    const w = mix(10.5, 7.6, this.k), z = 0.14, a = mix(0.8, 2.1, this.k), lim = Math.min(mix(0.34, 0.80, this.k), 1.5 / this.tall * 1.1); this.px.copy(this.x); this.pt.copy(this.t2); this.py = this.y;
    for (const [i, acc] of [['x', ax], ['z', az]]) { this.v[i] += (-this.x[i] * w * w - 2 * z * w * this.v[i] - acc * a) * dt; this.x[i] = clamp(this.x[i] + this.v[i] * dt, -lim, lim); if (Math.abs(this.x[i]) === lim) this.v[i] *= -0.25; // 온몸이 쏠린다
      const w2 = w * 1.9; this.v2[i] += ((this.x[i] * 0.55 - this.t2[i]) * w2 * w2 - 2 * 0.12 * w2 * this.v2[i]) * dt; this.t2[i] = clamp(this.t2[i] + this.v2[i] * dt, -lim, lim); } // 윗동은 그보다 더 늦게 휘청인다
    const wy = w * 1.35, air = !body.held && g.time - (body.floorT ?? -9) > 0.05 ? clamp(Math.abs(l.y) * 0.035, 0, 0.16) : 0; this.vy += ((air - this.y) * wy * wy - 2 * z * wy * this.vy) * dt; this.y = clamp(this.y + this.vy * dt, -0.40, 0.42); // 날 때는 길쭉해진다
    const H = g.players.filter((p) => p.grips); let to = body.bottomY(); if (H.length && !g.dragging) { let s = 0, n = 0; for (const p of H) for (const q of p.grips) { s += q.world.y; n++; } to = s / n; } to -= b.worldCom().y; this.pin = this.pin === null ? to : this.pin + (to - this.pin) * (1 - Math.exp(-dt * 14)); this.com = b.worldCom().y - b.translation().y;
  }
  render(al, q) {
    const v = this.view, u = v.u, x = mix(this.px.x, this.x.x, al), z = mix(this.px.z, this.x.z, al), sy = 1 + mix(this.py, this.y, al), y0 = (this.pin || 0) + (this.com || 0); // y0: 붙어 있는 높이 (몸 가운데 기준)
    this.shear.set(x, z, sy); this.off.set(-x * y0, -y0 * (sy - 1), -z * y0);
    const tx = mix(this.pt.x, this.t2.x, al), tz = mix(this.pt.z, this.t2.z, al), t = Math.hypot(tx, tz), r = v.shape.bones[0].elements, k = t / Math.max(1.2, this.tall) * 0.9; _v.set(0, 1, 0).applyQuaternion(_q.copy(q).invert());
    u.uBendA.value.set(_v.x, _v.y, _v.z, _v.x * r[12] + _v.y * r[13] + _v.z * r[14] + y0); u.uBendD.value.set(t > 1e-3 ? tx / t : 1, 0, t > 1e-3 ? tz / t : 0, t > 1e-3 ? k : 0); u.uBendW.value.set(0, 1, 0);
  }
  hit(v) { this.vy -= v * mix(0.9, 1.5, this.k); } // 어디에 닿든 납작해졌다 튕긴다
  event(e) { if (e.t === 'bounce') this.hit(clamp(e.v, 1, 5.5)); if (e.t === 'grab') { this.hit(0.8); } if (e.t === 'step') { const p = this.g?.players.find((q) => q.idx === e.p); if (p?.grips) { this.hit(0.55); this.foot = -(this.foot || 1); const k = this.foot * mix(0.35, 1.0, this.k); this.v.x += Math.cos(p.yaw) * k; this.v.z -= Math.sin(p.yaw) * k; } } } // 걸음마다 좌우로 출렁인다
}

// ── 빙글빙글 도는: 도는 것은 규칙(sim/spin.js)이 한다. 여기서는 팽이처럼 기울기만 준다. 넘어져 있으면 안 기운다 ──
const TIP = { glass: [0.15, 0.24], cake: [0.08, 0.13], fridge: [0.05, 0.09], fish: [0.07, 0.12], sloth: [0.07, 0.12], giraffe: [0.04, 0.07] };
class Whirl extends Trait {
  tick(dt, world, body) { this.time += dt; const r = body.root.body.rotation(), up = 1 - 2 * (r.x * r.x + r.z * r.z), to = up > 0.8 ? mix(...TIP[this.view.id], this.k) : 0, v = this.view; v.lean += (to - v.lean) * Math.min(1, dt * 5); v.leanY = Math.sin(v.lean) * body.def.half[0] * 0.8; }
}

// ── 달아나는: 발이 없는 물건도 밑동을 번갈아 들며 총총 뛴다. 가는 쪽으로 몸을 숙이고, 뛰쳐나가기 전에는 반대로 움찔 웅크린다 ──
const WADDLE = { giraffe: 0.62, sloth: 0.8, fish: 0.75, cake: 0.9, fridge: 0.85, glass: 0.95 }; // 키가 크면 조금만 기울어도 끝이 크게 흔들린다
class Scurry extends Trait {
  constructor(view, k) { super(view, k); this.ph = 0; this.amp = 0; this.up = this.upV = 0; this.fwd = 0; this.sag = 0; this.d = V(0, 0, 1); view.gait = { p: [0, 0, 0, 0], c: [0, 0, 0, 0], h: 1 }; }
  tick(dt, world, body) {
    const F = world.game.flee, m = F?.mode || 'calm', G = this.view.gait, w = WADDLE[this.view.id], go = F?.k || 0, held = m === 'held' || m === 'tell' || m === 'dash', to = (o, n, r) => o + (n - o) * (1 - Math.exp(-dt * r)); G.p = G.c; if (F) this.d.lerp(F.dir, Math.min(1, dt * 12));
    this.ph += dt * Math.PI * mix(3.4, 6.6, this.k) * Math.max(m === 'held' ? 0.55 : 0, go); // 한 걸음에 π
    this.amp = to(this.amp, Math.max(go, m === 'held' ? 0.42 : 0), 9); this.fwd = to(this.fwd, m === 'tell' ? -0.55 : go, m === 'tell' ? 16 : 8);
    this.time += dt; const pant = m === 'puff' ? 0.05 + 0.035 * Math.sin(this.time * 11) : m === 'tell' ? 0.13 : 0; this.sag = to(this.sag, pant, 18); this.view.sag = this.sag; // 헐떡헐떡, 움찔
    if (m === 'start' && this.was !== 'start') this.upV = mix(2.3, 3.3, this.k); this.was = m; this.up += this.upV * dt; this.upV -= 17 * dt; if (this.up < 0) this.up = this.upV = 0; // 화들짝 뛰어오른다
    const roll = Math.sin(this.ph) * mix(0.14, 0.30, this.k) * this.amp * w, lean = this.fwd * mix(0.14, 0.32, this.k) * w * (held ? 0.7 : 1), hop = Math.abs(Math.sin(this.ph)) * mix(0.07, 0.18, this.k) * this.amp + this.up; G.h = Math.max(0.2, body.root.body.worldCom().y - (body.bottom ?? body.root.body.worldCom().y - body.def.half[1])); if (G.h > 3) G.h = body.def.half[1];
    const { x, z } = this.d; G.c = [z * lean + x * roll, -x * lean + z * roll, hop, 0]; // 숙이는 축은 옆, 뒤뚱거리는 축은 앞
  }
}

// ── 졸고 있는: 얼마나 깊이 잠들었는지는 규칙(sim/doze.js)이 정한다. 여기서는 그만큼 숙이고, 윗동이 고개처럼 떨어지고, 눈이 감긴다 ──
//   잠들면 배가 크게 오르내린다. 깨면 휘둥그레져서 부르르 떤다
const DROWSE = { giraffe: [0.34, 0], sloth: [0.85, 0.34], fish: [0.75, 0.30], cake: [0.80, 0.34], fridge: [0.62, 0.44], glass: [0.72, 0.46] }; // 몸이 기우는 정도, 윗동이 떨어지는 거리(m)
const SNORE = 4.4; // 숨 쉬는 빠르기 (rad/s): 1.4초에 한 번
class Nod extends Trait {
  constructor(view, k) {
    super(view, k); const b = view.shape.geo.boundingBox; this.h = b.max.y - b.min.y; this.long = view.id === 'fish'; // 누운 물고기는 고개 대신 양 끝이 축 처진다
    this.long ? view.u.uBendA.value.set(0, 0, 1, 0) : view.u.uBendA.value.set(0, 1, 0, b.min.y); view.gait = { p: [0, 0, 0, 0], c: [0, 0, 0, 0], h: 1 }; view.lids = 0;
    this.d = V(0, 0, 1); this.a = this.pa = this.v = 0; this.wide = 0; this.hang = 0; this.ph = 0; this.pin = null;
  }
  tick(dt, world, body) {
    this.time += dt; const g = world.game, D = g.doze, G = this.view.gait, k = D?.bed ? 0.12 : D?.k || 0, jolt = this.wide > 0 && D?.mode !== 'nod', ease = (r) => 1 - Math.exp(-dt * r); if (!D) return; G.p = G.c;
    if (this.a < 0.1) this.d.copy(D.dir); else this.d.lerp(D.dir, ease(6));
    const w = jolt ? 17 : 34; this.pa = this.a; this.v += ((k - this.a) * w * w - 2 * (jolt ? 0.2 : 0.9) * w * this.v) * dt; this.a += this.v * dt; // 깰 때는 반대로 넘어갔다 돌아온다
    const deep = smooth((D.k - 0.75) / 0.25) * (D.mode === 'sleep' ? 1 : 0); this.deep = (this.deep || 0) + (deep - (this.deep || 0)) * ease(8); this.ph += dt * SNORE; const air = 0.5 - 0.5 * Math.cos(this.ph); if (deep < 0.01) this.ph = 0; // 들이쉬면 부풀며 솟고, 내쉬면 납작해진다
    this.view.sag = this.deep * (0.10 - 0.17 * air); this.view.u.uSwell.value = this.deep * 0.075 * air;
    this.wide = Math.max(0, this.wide - dt * 1.35);
    const S = this.view.shiver, z = 0.05 * smooth(this.wide * 1.6 - 0.2); S.pp.copy(S.p); S.p.set(Math.sin(this.time * 74) * z, 0, Math.cos(this.time * 61) * z * 0.5); // 부르르
    this.view.lids += ((this.wide > 0 ? -0.35 * this.wide : clamp(D.k * 2.6 - 0.25, 0, 1)) - this.view.lids) * ease(this.wide > 0 ? 40 : 14);
    // 어디를 딛고 기우나: 놓여 있으면 밑동, 들고 있으면 손이 쥔 높이 (손에서 떨어져 보이지 않게)
    const H = g.players.filter((p) => p.grips), root = body.root.body, y = root.translation().y; let to = Math.max(0.1, y - body.bottomY()); if (H.length && !D.fast) { let s = 0, n = 0; for (const p of H) for (const q of p.grips) { s += q.world.y; n++; } to = y - s / n; } else if (root.worldCom().y - body.bottomY() > body.def.half[1] * 1.6) to = this.pin ?? to;
    this.pin = this.pin === null ? to : this.pin + (to - this.pin) * ease(10); G.h = this.pin; this.hang += ((H.length ? 1 : 0) - this.hang) * ease(6);
    const lean = (this.a + this.deep * 0.10 * (0.5 - air)) * mix(0.42, 0.70, this.k) * DROWSE[this.view.id][0], { x, z: f } = this.d; G.c = [f * lean, -x * lean, 0, 0];
  }
  render(al, q) {
    const u = this.view.u, k = mix(this.pa, this.a, al) * DROWSE[this.view.id][1] * mix(0.8, 1.35, this.k);
    if (this.long) { const b = k * this.hang; u.uBendD.value.set(0, -1, 0, Math.abs(b) < 0.002 ? 0 : b); u.uBendW.value.set(0, 0, 1).applyQuaternion(q); return; } // 물고기는 들려 있을 때만
    u.uBendD.value.set(this.d.x, -0.35 * Math.sign(k), this.d.z, Math.abs(k) < 0.002 ? 0 : k / (this.h * this.h)); u.uBendW.value.set(0, 1, 0).applyQuaternion(q);
  }
  event(e) { if (e.t === 'wake') { this.view.kick(e.by === 'self' ? mix(1.2, 2.2, this.k) : 0.7, { x: 0, y: 1, z: 0 }); this.wide = 1; } }
}

// ── 뜨거운: 김이 가늘게 오른다. 식히면 잦아들고, 바닥에 닿는 순간 치익 하고 솟는다. 얼마나 뜨거운지는 장갑이 달아오르는 것으로 보인다 ──
class Steam extends Trait {
  tick(dt, world) { this.time += dt; if (rnd() < mix(0.06, 0.15, this.k) * (1 - 0.8 * (world.game.heat?.cool || 0))) this.wisp(world); }
  wisp(world) { const S = this.view.shape.seeds, s = S[Math.floor(rnd() * S.length)]; this.view.at(s, s.bone, _v); const z = 0.07 + 0.05 * rnd(); world.fx.add({ p: V(_v.x, _v.y + 0.05, _v.z), v: V((rnd() - 0.5) * 0.15, 0.55 + rnd() * 0.4, (rnd() - 0.5) * 0.15), drag: 0.5, life: 0.9 + rnd() * 0.6, s0: z, s1: z * 3.0, c: [1, 1, 1], a: 0.17, wob: 0.22 }); }
  event(e, world) {
    if (e.t === 'sizzle') { const n = Math.round(mix(5, 14, Math.min(1, e.k))), c = this.view.cur[0].p; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, z = 0.16 + rnd() * 0.14; world.fx.add({ p: V(c.x + Math.cos(a) * 0.55, e.pos.y - 0.7, c.z + Math.sin(a) * 0.55), v: V(Math.cos(a) * (0.5 + rnd() * 0.7), 0.7 + rnd() * 1.1, Math.sin(a) * (0.5 + rnd() * 0.7)), drag: 1.4, life: 0.8 + rnd() * 0.7, s0: z, s1: z * 3.0, c: [1, 1, 1], a: 0.24 }); } }
    if (e.t === 'burn') this.view.kick(1.4, { x: 0, y: 1, z: 0 });
  }
}

// ── 끈적이는: 붙은 자리와 손에서 꿀 가닥이 엿처럼 늘어나다 뚝 끊긴다 ──
const N = 4, HANDS = 2, RING = 9, SIDE = 7, SPOT = 6;
class Goo extends Trait {
  constructor(view, k) {
    super(view, k); const n = N + HANDS, P = this.P = new Float32Array(n * RING * SIDE * 3), Q = this.Q = new Float32Array(P.length), C = [], M = [], I = [];
    for (let s = 0; s < n; s++) for (let r = 0; r < RING; r++) for (let i = 0; i < SIDE; i++) { C.push(0.86, 0.36, 0.015); M.push(0.07); const a = (s * RING + r) * SIDE, b = a + SIDE, j = (i + 1) % SIDE; if (r < RING - 1) I.push(a + i, a + j, b + i, a + j, b + j, b + i); }
    const g = new T.BufferGeometry(), dyn = (a) => { const t = new T.BufferAttribute(a, 3); t.setUsage(T.DynamicDrawUsage); return t; }; g.setAttribute('position', dyn(P)); g.setAttribute('normal', dyn(Q)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('mid', new T.Float32BufferAttribute(M, 1)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(C.length / 3 * 2), 2)); g.setIndex(I);
    this.mesh = new T.Mesh(g, propMaterial({ lit: 0.22, double: true })); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; view.group.add(this.mesh); this.casters = [this.mesh];
    { // 붙었던 자리에 남는 꿀 자국. 조금 있다가 졸아들어 없어진다
      const d = new T.SphereGeometry(1, 44, 8, 0, Math.PI * 2, 0, Math.PI / 2), m = d.attributes.position; for (let i = 0; i < m.count; i++) { const x = m.getX(i), z = m.getZ(i), a = Math.atan2(z, x), r = 1 + 0.06 * Math.sin(a * 2 + 1) + 0.04 * Math.sin(a * 3); m.setXYZ(i, x * r, m.getY(i) * 0.11, z * r); } d.computeVertexNormals(); d.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: m.count }, () => [0.86, 0.36, 0.015]).flat(), 3)); d.setAttribute('mid', new T.Float32BufferAttribute(new Float32Array(m.count).fill(0.07), 1));
      this.spots = Array.from({ length: SPOT }, () => { const q = new T.Mesh(d, this.mesh.material); q.frustumCulled = false; q.matrixAutoUpdate = false; q.visible = false; view.group.add(q); return { m: q, t: 9, p: V(), s: 0 }; }); this.spotGeo = d; this.spotI = 0;
    }
    this.A = V(); this.B = V(); this.L = V(); this.wide = { glass: 0.6, giraffe: 0.7, sloth: 0.8, fish: 0.8 }[view.id] || 1; this.on = 0; this.cut = 1; this.H = []; this.spread = Array.from({ length: N }, (_, i) => { const a = i * 2.4, r = i ? 0.16 + 0.05 * i : 0; return { x: Math.cos(a) * r, z: Math.sin(a) * r, w: i ? 0.7 + 0.5 * ((i * 0.618) % 1) : 1.3, sag: 0.03 + 0.05 * ((i * 0.37) % 1) }; });
  }
  tick(dt, world, body) {
    this.time += dt; const G = world.game.sticky?.glue; this.cut = Math.min(1, this.cut + dt / 0.34);
    if (G) { this.A.copy(G.A); this.B.copy(G.B); this.wall = G.wall; this.on = 1; this.cut = 0; this.keep(); if (this.now) { this.now.p.copy(G.B); this.now.t = 0; } } else { this.on = 0; this.now = null; }
    for (const q of this.spots) { q.t += dt; q.m.visible = q.t < 4; if (q.m.visible) { q.s = Math.min(1, q.s + dt * 7); const r = mix(0.20, 0.30, this.k) * this.wide * q.s * (1 - smooth((q.t - 2) / 2)); q.m.matrix.makeScale(r, r, r).setPosition(q.p); q.m.matrixWorldNeedsUpdate = true; } }
    for (const h of this.H) h.t += dt; this.H = this.H.filter((h) => h.t < 0.5); void body;
  }
  event(e, world) {
    if (e.t === 'stick' && !e.wall) { this.now = this.spots[this.spotI++ % SPOT]; this.now.t = 0; this.now.s = 0; this.now.p.copy(e.pos); }
    if (e.t === 'stick') { this.view.kick(0.5, { x: 0, y: 1, z: 0 }); }
    if (e.t === 'unstick') { this.A.copy(e.a); this.B.copy(e.b); this.keep(); this.cut = 0; world.fx.drops(_v.copy(e.a).lerp(e.b, 0.5), 3, 0.6, [1, 0.62, 0.12]); this.view.kick(1.2 + e.v, { x: 0, y: 1, z: 0 }); }
    if (e.t === 'release' && this.view.cur.length) { const c = world.char(e.p); if (c) for (const a of c.arms) { const at = a.n[a.n.length - 1].clone(), q = this.view.cur[0]; this.H.push({ arm: a, on: at.sub(q.p).applyQuaternion(_q.copy(q.q).invert()), t: 0 }); } while (this.H.length > HANDS) this.H.shift(); }
  }
  keep() { const c = this.view.cur[0]; this.L.copy(this.A).sub(c.p).applyQuaternion(_q.copy(c.q).invert()); } // 끊긴 뒤에도 윗동은 물건에 달려 간다
  // 두 점 사이의 가닥 하나. 양 끝은 퍼지고 가운데는 늘어난 만큼 가늘다. cut: 0 이어짐 → 1 양쪽으로 말려 들어감
  strand(s, a, b, w, sag, cut) {
    const d = _w.copy(b).sub(a), L = d.length() || 1e-3; d.divideScalar(L); const u = _a.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = _b.crossVectors(d, u); let o = s * RING * SIDE * 3; const P = this.P, Q = this.Q, thin = w * clamp(0.06 / (L + 0.10), 0.030, 0.3);
    for (let r = 0; r < RING; r++) {
      let t = r / (RING - 1); if (cut > 0) { const m = 0.5 * (1 - cut); t = r < RING / 2 ? t * 2 * m : 1 - (1 - t) * 2 * m; } // 끊기면 양쪽 끝으로 말려 들어간다
      const e = Math.abs(t * 2 - 1), R = w <= 0 ? 0 : (thin + w * 0.045 * e ** 3 * Math.min(1, 0.25 + 0.9 / (1 + L * 2))) * 0.5 * (cut > 0 && Math.abs(r - (RING - 1) / 2) < 0.6 ? 0 : 1) * (1 - 0.6 * cut), dy = -sag * (1 - e * e) * Math.min(1, L * 2);
      for (let i = 0; i < SIDE; i++) { const g = i / SIDE * 6.283, x = Math.cos(g), y = Math.sin(g), nx = u.x * x + v.x * y, ny = u.y * x + v.y * y, nz = u.z * x + v.z * y; P[o] = a.x + d.x * L * t + nx * R; P[o + 1] = a.y + d.y * L * t + ny * R + dy; P[o + 2] = a.z + d.z * L * t + nz * R; Q[o] = nx; Q[o + 1] = ny; Q[o + 2] = nz; o += 3; }
    }
  }
  render(al, q) {
    const live = this.on || this.cut < 1, g = this.mesh.geometry, W = mix(0.75, 1.25, this.k), f = this.on ? 0 : this.cut, a = V(), b = V(), p = V().copy(this.view.prev[0].p).lerp(this.view.cur[0].p, al), K = this.wide; this.A.copy(this.L).applyQuaternion(q).add(p);
    for (let i = 0; i < N; i++) { const s = this.spread[i]; if (this.wall) { a.set(this.A.x + s.x * 0.4, this.A.y + s.z, this.A.z + s.x * 0.4); b.set(this.B.x + s.x * 0.6, this.B.y + s.z * 0.8, this.B.z + s.x * 0.6); } else { a.set(this.A.x + s.x * K, this.A.y + 0.10, this.A.z + s.z * K); b.set(this.B.x + s.x * 0.44 * K, this.B.y + 0.012, this.B.z + s.z * 0.44 * K); } this.strand(i, a, b, live ? s.w * W : 0, s.sag, f); }
    for (let i = 0; i < HANDS; i++) { const h = this.H[i]; if (!h) { this.strand(N + i, a, b, 0, 0, 0); continue; } a.copy(h.on).applyQuaternion(q).add(p); b.copy(h.arm.n[h.arm.n.length - 1]); const L = a.distanceTo(b); if (L > 0.8 && !h.cut) h.cut = h.t; const cut = h.cut !== undefined ? clamp((h.t - h.cut) / 0.16, 0, 1) : clamp((h.t - 0.34) / 0.16, 0, 1); this.strand(N + i, a, b, cut < 1 ? 0.9 * W : 0, 0.05, cut); }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  dispose() { this.spotGeo.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
