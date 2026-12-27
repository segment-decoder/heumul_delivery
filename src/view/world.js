// 눈에 보이는 세상 전체. 시뮬레이션의 사건을 받아 그림으로 바꾼다.
import * as T from '../../vendor/three.module.js';
import { U } from './glsl.js';
import { Stage } from './stage.js';
import { applyTheme } from './theme.js';
import { BridgeView, GateView, SlotView, BoardView, PadView, CustomerView } from './props.js';
import { makeHazards, Rails, Balloon } from './hazards.js';
import { Bubbles } from './bubble.js';
import { CharacterView } from './character.js';
import { CargoView } from './cargoView.js';
import { Particles, Debris, Crown } from './fx.js';
import { Strays } from './traits.js';
import { WallTop } from './warehouse.js';
import { CameraRig } from './camera.js';
import { Blockers } from './blockers.js';
import { GR } from '../sim/groups.js';
import { levelOf } from '../sim/level.js';
import { build as hill } from './maps/hill.js';
import { build as snow } from './maps/snow.js';
import { build as neon } from './maps/neon.js';
import { build as canyon } from './maps/canyon.js';

const BUILD = { hill, snow, neon, canyon };
const V = (...a) => new T.Vector3(...a), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), _v = V();
const drop = (g) => { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material, o.userData.depthMat].flat()) if (m && !m.userData.keep) { for (const t of m.userData.own || []) t.dispose(); for (const u of Object.values(m.uniforms || {})) if (u.value?.userData?.draw) u.value.dispose(); m.dispose(); } }); };
export class World {
  constructor(canvas, o = {}) { this.o = o; this.stage = new Stage(canvas, o); this.rig = new CameraRig(this.stage.cam); this.chars = []; this.cargo = null; this.mode = null; this.light = 1; this.gold = 0; this.time = 0; this.cine = null; this.views = []; }
  // 어느 맵에서나 쓰는 것: 뽑기 기계, 기록판, 튀는 입자
  build() { const sc = this.stage.scene; this.slot = new SlotView(sc); this.board = new BoardView(sc); this.wallTop = new WallTop(sc); this.fx = new Particles(sc); this.crowns = [0, 1, 2].map((i) => new Crown(sc, i)); /* 물건, 사람 1, 사람 2 */ this.makeBeam(); this.debris = new Debris(sc, (x, y, z) => this.castDown(x, y, z)); this.strays = new Strays(sc, (x, y, z) => this.castDown(x, y, z)); }
  // 맵 갈아 끼우기: 이전 맵은 그래픽 메모리까지 비운다
  async setMap(id, onStep) {
    if (this.mapId === id) return; const st = this.stage, say = async (k) => { onStep?.(k); await new Promise((r) => setTimeout(r)); }; await say(0.02);
    this.dropGame(); if (this.mapG) { this.map.free?.(); drop(this.mapG); } this.mapId = id; const lv = this.lv = levelOf(id), th = this.theme = applyTheme(id, st), G = this.mapG = new T.Group(); st.bakeSky(th.sky); st.scene.add(G);
    U.uLv.value = 0; U.uMirOn.value = 0; st.mirror = null; this.map = await BUILD[id]({ stage: st, G, say, lv, theme: th });
    this.solid = new Blockers(G, lv); await say(0.8); st.bakeStaticShadow(this.map.statics, ...th.shadow); this.pad = new PadView(G, lv.pad); this.customer = new CustomerView(G, lv.house, this.map.customer); this.rig.snap = true; await say(0.95);
  }
  dropGame() { if (this.gameG) drop(this.gameG); this.gameG = null; this.views = []; this.viewKey = null; }
  makeBeam() { // 희귀 조합 금빛 조명 줄기
    const geo = new T.CylinderGeometry(0.28, 2.05, 7.2, 40, 1, true); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { k: { value: 0 }, uTime: U.uTime },
      vertexShader: 'varying vec3 n, v; varying vec2 u; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - w.xyz); u = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying vec3 n, v; varying vec2 u; uniform float k, uTime; void main(){ vec2 a = normalize(n.xz + 1e-5), b = normalize(v.xz + 1e-5); float f = abs(dot(a, b)); f = f * f * (3.0 - 2.0 * f); float s = 0.86 + 0.14 * sin(u.x * 50.26 + uTime * 0.7) * sin(u.x * 18.85 - uTime * 0.4); gl_FragColor = vec4(vec3(1.0, 0.70, 0.24) * f * s * k * mix(0.03, 0.34, u.y * u.y * u.y) * smoothstep(0.0, 0.06, u.y), 1.0); }' });
    const b = new T.Mesh(geo, m); b.position.set(0, 15.6, 6.2); b.visible = false; b.renderOrder = 6; this.beam = b; this.stage.scene.add(b);
  }
  // p에서 d쪽으로 막힌 데까지의 거리 (없으면 max)
  room(p, d, max) { const g = this.game, h = g?.world.castRay(new g.R.Ray(p, d), max, true, undefined, GR.propRay); return h ? h.timeOfImpact : max; }
  castDown(x, y, z, max = 9) { const g = this.game; if (!g) return null; const h = g.world.castRay(new g.R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), max, true, undefined, GR.worldRay); return h ? y - h.timeOfImpact : null; }
  attach(game) {
    game.sight = (x, y, z, a, b, c, far) => far * (this.solid?.reach(x, y, z, a * far, b * far, c * far) ?? 1); game.close = (x, y, z, a, b, c) => !!this.solid?.near(x, y, z, a, b, c); // 망한 뒤 연기에서 카메라 자리를 고를 때 (sim/blame.js)
    this.game = game; const key = `${game.lv.id}/${game.diff.id}`; if (this.viewKey !== key) { // 난이도마다 장애물 모양이 조금씩 다르다
      this.dropGame(); this.viewKey = key; const G = this.gameG = new T.Group(); this.stage.scene.add(G); if (game.gate) this.views.push(this.gate = new GateView(G, game.gate.c)); else this.gate = null; if (game.bridge) this.views.push(this.bridge = new BridgeView(G, game.bridge.c)); else this.bridge = null;
      this.views.push(...makeHazards(G, game, this)); this.views.push(new Bubbles(G)); if (game.diff.rails) this.views.push(new Rails(G, game)); if (game.diff.rescue) this.views.push(new Balloon(G, game)); }
    for (const c of this.chars) c.dispose(); this.chars = game.players.map((p) => new CharacterView(p.idx, this.stage.scene, (x, z, fy) => { const r = this.castDown(x, fy + 0.55, z, 1.3); return r; })); this.setCargo(null); this.debris.clear(); this.strays.clear(); this.rig.snap = true; this.mode = null; }
  setCargo(c) { this.cargo?.dispose(); this.cargo = null; if (c) this.cargo = new CargoView(this.stage.scene, this.stage, this.game.combo, c); }
  char(i) { return this.chars.find((c) => c.idx === i); }
  // 물건이 바닥에 닿은 자리 둘레로 먼지 고리. 크기는 놓은 사람까지의 거리로 어림한다
  ring(o, who, n, k, out = 1) {
    const p = this.game.players.find((q) => q.idx === who), r = p ? clamp(Math.hypot(p.pos.x - o.x, p.pos.z - o.z) - 0.35, 0.45, 1.7) : 0.8;
    for (let i = 0; i < n; i++) { const a = (i + Math.random() * 0.5) / n * 6.283, x = o.x + Math.cos(a) * r, z = o.z + Math.sin(a) * r, y = this.castDown(x, (p ? p.pos.y : o.y) + 0.3, z, 2.2); if (y === null) continue;
      this.fx.add({ p: V(x, y + 0.07, z), v: V(Math.cos(a) * 1.1 * out * k, 0.18 + 0.25 * k * out, Math.sin(a) * 1.1 * out * k), drag: 3.2, life: 0.5 + Math.random() * 0.25, s0: 0.12 * k, s1: 0.5 * k, c: [0.93, 0.89, 0.8], a: 0.55 }); }
  }

  event(e, snd) {
    const g = this.game, cg = this.cargo;
    switch (e.t) {
      case 'ready': this.setCargo(null); this.debris.clear(); this.strays.clear(); this.mode = null; this.slot.idle(); this.customer.reset(); this.goldT = 0; this.board.set(g.streak, g.best); break;
      case 'lever': this.slot.lever(); break;
      case 'reel': this.slot.stop(e.i, e.combo); this.rig.shake(0.22); break;
      case 'reveal': this.debris.clear(); this.strays.clear(); this.mode = null; this.customer.reset(); this.setCargo(g.cargo); this.slot.show(e.combo); this.goldT = e.combo.rare ? 1 : 0; this.darkT = e.combo.rare ? 0.55 : 0; this.board.set(g.streak, g.best); break;
      case 'step': { const p = g.players.find((q) => q.idx === e.p); if (p) this.fx.drops(_v.set(p.pos.x, p.pos.y - 0.86, p.pos.z), 2, 0.55, this.dropCol(e.p)); break; }
      case 'jump': this.char(e.p)?.squashHit(-3.2); break;
      case 'hole': this.char(e.p)?.squashHit(4.5); this.char(e.p)?.gasp(0.6); this.fx.dust(_v.set(e.pos.x, e.pos.y, e.pos.z), 7, 0.8, [0.85, 0.7, 0.5]); this.rig.shake(0.2); break;
      case 'holeSlip': this.char(e.p)?.squashHit(-3.4); this.char(e.p)?.gasp(0.35); this.fx.drops(_v.set(e.pos.x, e.pos.y + 0.7, e.pos.z), 5, 0.8, this.dropCol(e.p)); break;
      case 'land': { const p = g.players.find((q) => q.idx === e.p); this.char(e.p)?.squashHit(clamp(e.v * 0.75, 0.8, 7)); if (e.v > 2 && p) this.fx.dust(_v.set(p.pos.x, p.pos.y - 0.88, p.pos.z), 5, clamp(e.v / 6, 0.5, 1.3)); break; }
      case 'grab': this.fx.drops(e.pos, 4, 0.6, this.dropCol(e.p)); break;
      case 'release': if (e.why === 'slip') { this.char(e.p)?.recoil(); this.fx.drops(e.pos, 12, 1.1, this.dropCol(e.p)); } else if (e.why === 'release' && !g.holders) this.dropped = { t: g.time, p: e.p }; break;
      case 'lower': for (const p of g.players) if (p.grips) this.char(p.idx)?.squashHit(1.4); break;
      case 'moor': cg?.kick(-1.2, { x: 0, y: 1, z: 0 }); this.fx.dust(e.pos, 8, 0.8, [0.98, 0.86, 0.45]); break; // 매트에 줄이 걸렸다: 덜컥 멈추고 내려앉는다
      case 'put': { cg?.kick(-1.5, { x: 0, y: 1, z: 0 }); this.ring(e.pos, e.who[0], 12, 0.8); for (const i of e.who) { const c = this.char(i); if (c) { c.squashHit(-2.4); if (e.dur > 0.25) c.phew = 0.6; } } break; } // 살포시: 낮은 먼지가 물건 둘레로 동그랗게 퍼지고, 굽혔던 몸을 편다
      case 'hit': if (this.dropped && g.time - this.dropped.t < 1.2 && e.v > 1.2) { this.ring(e.pos, this.dropped.p, 14, 1.25, 1.7); this.rig.shake(0.14); this.dropped = null; } /* 툭: 굵은 먼지가 확 퍼진다 */ cg?.kick(clamp(e.v * (g.combo.adj.id === 'bouncy' ? 1.0 : 0.35), 0, 5), e.dir); if (e.v > 1.7) this.fx.dust(_v.copy(e.pos), 5, clamp(e.v / 5, 0.5, 1.4)); if (e.v > 3.4) this.rig.shake(clamp(e.v * 0.035, 0, 0.3)); break;
      case 'crack': cg?.setHp(e.hp, e.pos, e.dmg); this.rig.shake(clamp(0.28 + e.dmg * 0.012, 0, 0.7)); for (const c of this.chars) c.gasp(0.8); this.fx.dust(_v.copy(e.pos), 6, 0.8, [0.97, 0.95, 0.92]); this.chips(e.pos, clamp(e.dmg / 5, 2, 10)); break;
      case 'bounce': cg?.kick(clamp(e.v * 1.1, 1, 6), e.dir); break;
      case 'strain': this.char(e.p)?.squashHit(1.2 + 1.6 * e.k); break;
      case 'tired': this.char(e.p)?.squashHit(5); this.rig.shake(0.35); if (cg) { cg.kick(5, { x: 0, y: 1, z: 0 }); const c = cg.cur[0].p; this.fx.dust(_v.set(c.x, c.y + 0.2, c.z), 10, 1.3, [0.97, 0.95, 0.92]); this.chips(_v.set(c.x, c.y + 0.9, c.z), 9, 1.2); } { const c = this.char(e.p); if (c) for (let i = 0; i < 7; i++) this.sweat(c, 1); } break;
      case 'relief': for (const i of [e.p, e.by]) this.char(i)?.squashHit(-4.6); cg?.kick(4.5, { x: 0, y: 1, z: 0 }); this.fx.spark(_v.copy(e.pos), 26, [1, 0.92, 0.5], 1.4); break;
      case 'heave': this.char(e.p)?.squashHit(-2.6); { const p = g.players.find((q) => q.idx === e.p); if (p) this.fx.dust(_v.set(p.pos.x, p.pos.y - 0.86, p.pos.z), 3, 0.6); } break;
      case 'flop': this.fx.dust(_v.copy(cg.cur[0].p), 6, 1); break;
      case 'bonk': case 'doorHit': this.rig.shake(0.3); { const p = g.players.find((q) => q.idx === e.p); if (p) this.fx.spark(p.pos, 8, [1, 0.9, 0.5]); } break;
      // 부사의 버릇 (habits.js가 소품을, 여기는 둘레의 먼지와 흔들림을)
      case 'launch': cg?.habit?.event(e); this.rig.shake(0.35 * e.k); this.fx.dust(e.pos, 14, 1.5, [0.95, 0.93, 0.9]); break;
      case 'punch': cg?.habit?.event(e, g); cg?.kick(1.5 + 2 * e.k, { x: 0, y: 1, z: 0 }); this.rig.shake(0.2 + 0.25 * e.k); for (const h of e.hits) { const p = g.players.find((q) => q.idx === h.p); if (!p) continue; _v.set(p.pos.x - Math.sin(h.a) * 0.35, p.pos.y + 0.25, p.pos.z - Math.cos(h.a) * 0.35); this.fx.spark(_v, 14, [1, 0.88, 0.4], 1.3); this.char(h.p)?.squashHit(7 + 4 * e.k); this.char(h.p)?.gasp(0.5); } break;
      case 'yawn': cg?.habit?.event(e); cg?.kick(-1.6, { x: 0, y: 1, z: 0 }); break;
      case 'restOn': cg?.habit?.event(e); cg?.kick(2.2, { x: 0, y: 1, z: 0 }); this.fx.dust(_v.set(e.pos.x, e.pos.y - 0.8, e.pos.z), 6, 0.8); break;
      case 'restOff': cg?.habit?.event(e); cg?.kick(e.woke ? -3.4 : -1.8, { x: 0, y: 1, z: 0 }); break;
      case 'bowWarn': case 'sneakOff': case 'bowOff': cg?.habit?.event(e, g); break;
      case 'twirlWarn': cg?.habit?.event(e, g); cg?.kick(2.6, { x: 0, y: 1, z: 0 }); this.fx.spark(_v.copy(e.pos), 12, [1, 0.7, 0.88], 0.9); break;
      case 'twirlOff': cg?.habit?.event(e, g); if (e.done && cg) { cg.kick(-2.2, { x: 0, y: 1, z: 0 }); this.fx.spark(_v.copy(cg.cur[0].p), 26, [1, 0.8, 0.9], 1.3); } break;
      case 'sneak': { cg?.habit?.event(e, g); cg?.kick(2, { x: 0, y: 1, z: 0 }); const L = g.manner.lat, c = cg.cur[0].p; for (let i = 0; i < 3; i++) this.fx.dust(_v.set(c.x - L.x * (0.5 + i * 0.25), c.y - 0.1, c.z - L.z * (0.5 + i * 0.25)), 4, 0.8); break; }
      case 'tiptoe': cg?.habit?.event(e, g); cg?.kick(1.6, { x: 0, y: 1, z: 0 }); break;
      case 'peek': cg?.habit?.event(e, g); cg?.kick(-1.2, { x: 0, y: 1, z: 0 }); break;
      case 'caught': cg?.habit?.event(e, g); cg?.kick(3, { x: 0, y: 1, z: 0 }); this.fx.drops(_v.set(e.pos.x, e.pos.y + 1.2, e.pos.z), 7, 1, [0.75, 0.9, 1]); break;
      case 'bow': cg?.habit?.event(e, g); cg?.kick(2.4, { x: 0, y: 1, z: 0 }); this.fx.dust(_v.set(e.pos.x + e.dir.x, e.pos.y - 0.7, e.pos.z + e.dir.z), 7, 1); for (const i of e.hits) { const p = g.players.find((q) => q.idx === i); this.char(i)?.squashHit(8); this.char(i)?.gasp(0.6); if (p) this.fx.spark(_v.set(p.pos.x, p.pos.y + 0.5, p.pos.z), 10, [1, 0.88, 0.4], 1.1); } break;
      case 'beat': cg?.habit?.event(e, g); cg?.kick(e.n ? 1.4 + 0.7 * e.n : 1.1, { x: 0, y: 1, z: 0 }); for (const p of g.players) if (p.state === 'walk') this.char(p.idx)?.squashHit(e.n ? 1.6 + 0.8 * e.n : 1.1); break; // 흐물이들도 박자를 탄다
      case 'drop': cg?.habit?.event(e, g); cg?.kick(-5, { x: 0, y: 1, z: 0 }); this.fx.dust(_v.set(e.pos.x, e.pos.y - 0.7, e.pos.z), 10, 1.4); for (const c of [[1, 0.42, 0.68], [1, 0.84, 0.25], [0.3, 0.85, 0.5]]) this.fx.spark(_v.copy(e.pos), 9, c, 1.5); break;
      case 'danced': cg?.habit?.event(e, g); for (const i of e.hit) this.char(i)?.squashHit(-3.6); for (const i of e.miss) this.char(i)?.gasp(0.7); if (e.miss.length) this.rig.shake(0.3); break;
      case 'beatOff': case 'chargeOff': cg?.habit?.event(e, g); break;
      case 'dare': cg?.habit?.event(e, g); cg?.kick(2.2, { x: 0, y: 1, z: 0 }); break;
      case 'charge': cg?.habit?.event(e, g); cg?.kick(-3, { x: 0, y: 1, z: 0 }); this.rig.shake(0.18); this.fx.dust(_v.set(e.pos.x - e.dir.x, e.pos.y - 0.7, e.pos.z - e.dir.z), 12, 1.6); break;
      case 'crash': cg?.habit?.event(e, g); cg?.kick(6, { x: e.dir.x, y: 0, z: e.dir.z }); this.rig.shake(0.35 + Math.min(0.4, e.v * 0.06)); this.fx.dust(_v.set(e.pos.x + e.dir.x * 0.9, e.pos.y, e.pos.z + e.dir.z * 0.9), 14, 1.7); this.fx.spark(_v.set(e.pos.x + e.dir.x * 0.8, e.pos.y + 0.5, e.pos.z + e.dir.z * 0.8), 18, [1, 0.88, 0.4], 1.5); for (const p of g.players) if (p.grips) this.char(p.idx)?.squashHit(6); break;
      case 'calmed': cg?.habit?.event(e, g); if (e.told) { cg?.kick(-1.5, { x: 0, y: 1, z: 0 }); this.fx.drops(_v.set(e.pos.x, e.pos.y + 1.2, e.pos.z), 6, 0.9, [0.75, 0.9, 1]); } break;
      case 'sniff': case 'echoSet': cg?.habit?.event(e, g); cg?.kick(-1.1, { x: 0, y: 1, z: 0 }); break;
      case 'wail': case 'sob': cg?.habit?.event(e, g); cg?.kick(2.6, { x: 0, y: 1, z: 0 }); if (e.t === 'wail') this.rig.shake(0.16); break;
      case 'hushed': cg?.habit?.event(e, g); if (e.told) { cg?.kick(-2, { x: 0, y: 1, z: 0 }); this.fx.spark(_v.set(e.pos.x, e.pos.y + 1, e.pos.z), 14, [1, 0.72, 0.82], 1); } break;
      case 'tearSlip': this.char(e.p)?.gasp(0.7); this.char(e.p)?.squashHit(-3); this.fx.drops(_v.set(e.pos.x, e.pos.y - 0.8, e.pos.z), 14, 0.9, [0.78, 0.92, 1]); break;
      case 'echo': cg?.habit?.event(e, g); cg?.kick(-4.5, { x: 0, y: 1, z: 0 }); this.fx.dust(_v.set(e.pos.x, e.pos.y - 0.7, e.pos.z), 10, 1.4); if (e.go.length) this.rig.shake(0.24); for (const i of e.go) { this.char(i)?.gasp(0.8); this.char(i)?.squashHit(-5); } break;
      case 'twirl': cg?.habit?.event(e, g); cg?.kick(-2.4, { x: 0, y: 1, z: 0 }); break;
      case 'gateHit': case 'gateShut': this.gate.shake = e.t === 'gateHit' ? 1 : 0.4; if (e.t === 'gateHit') this.rig.shake(0.35); break;
      case 'playerFall': case 'bubble': this.char(e.p)?.gasp(e.t === 'bubble' ? 0.9 : 2); break;
      case 'respawn': { const p = g.players.find((q) => q.idx === e.p); this.fx.spark(p.pos, 14, [0.7, 0.9, 1]); break; }
      case 'late': this.char(e.p)?.gasp(1.1); this.fx.drops(e.pos, 16, 1.4, this.dropCol(e.p)); break;
      case 'pad': { const P = g.pad; this.fx.spark(_v.set(P.x, P.y + 0.4, P.z), 14); break; }
      case 'fail': this.mode = e.kind === 'fall' ? 'fall' : e.kind === 'ascend' ? 'ascend' : e.kind === 'break' ? 'break' : null; for (const c of this.chars) c.gasp(2.5); break;
      case 'shatter': if (cg) { const c = cg.cur[0].p.clone(), v = e.pose?.[0]?.v || [0, 0, 0]; const lo = _v.copy(c); lo.y += 0.8; this.lastCargo = lo.clone(); this.debris.burst(cg, lo.clone(), V(...v), this.stage.cam.position.clone(), (k, p) => snd?.('shard', { k, p }), 1, g.result?.kind === 'fall' ? 0 : 4); /* 추락은 놀란 얼굴을 멀리서 함께 찍으니 조각이 화면을 덮지 않게 */ const thud = (p, hit, heavy) => { this.fx.dust(p, heavy ? 10 : 3, heavy ? 1.4 : 0.6); if (heavy) this.rig.shake(clamp(hit * 0.06, 0, 0.5)); snd?.('hit_metal', { g: clamp(hit / 8, 0.1, 0.9) * (heavy ? 1 : 0.35), r: heavy ? 0.6 : 1.5 });  }; for (const t of [cg.trait, cg.habit]) if (t) this.strays.take(t, V(...v), thud); this.setCargo(null); this.rig.shake(1); this.fx.dust(lo, 22, 2.2, [0.98, 0.96, 0.93]); this.chips(lo, 40, 2.4); } break;
      case 'surface': if (e.wet) { this.fx.splash(e.pos, 0.1); this.fx.drops(e.pos, 26, 1.0, [0.9, 0.97, 1], 0.8); /* 놀란 얼굴을 덮지 않을 만큼만 */ } else this.fx.dust(_v.copy(e.pos), 12, 1.3, this.game.lv.id === 'snow' ? [1, 1, 1] : [0.85, 0.75, 0.6]); this.char(e.p)?.squashHit(-3.5); break;
      case 'closeup': for (const c of this.chars) c.squashHit(-3.0); break;
      case 'blame': for (const [i] of e.acts) this.char(i)?.squashHit(2.6); break;
      case 'poke': { const c = this.char(e.p); c?.poked(e.dx, e.dz); if (c && e.n < 3) { c.headPos(1, _v); _v.y -= 0.35; this.fx.drops(_v, 4, 0.7, this.dropCol(e.p)); } break; }
      case 'dip': this.fx.splash(e.pos, 0.55); this.crowns[1 + (e.p % 2)].start(e.pos, 0.55); break;
      case 'splash': this.fx.splash(e.pos); this.crowns[0].start(e.pos); if (cg) cg.group.visible = false; break;
      case 'success': this.mode = 'ok'; this.customer.start(this.game.cargo.center(V())); { const P = g.pad; this.fx.confetti(V(P.x + 1.3, P.y + 2.1, P.z), P.y); } break;
      default:
    }
    for (const v of this.views) v.event?.(e, this, g); this.map.event?.(e, this, g);
  }
  chips(p, n, k = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.fx.add({ p: V(p.x, p.y, p.z), v: V(Math.cos(a) * (0.8 + Math.random() * 2) * k, 1.2 + Math.random() * 2.4 * k, Math.sin(a) * (0.8 + Math.random() * 2) * k), g: 13, drag: 0.3, life: 0.7 + Math.random() * 0.7, s0: 0.035, s1: 0.03, kind: 3, c: [0.98, 0.95, 0.9], w: 14 }); } }
  dropCol(i) { return i ? [0.35, 0.72, 1] : [1, 0.45, 0.4]; }

  tick(dt) { // 물리 한 틱마다
    const g = this.game; this.time += dt; for (const v of this.views) v.tick(v === this.bridge ? g.bridge : v === this.gate ? g.gate : g, dt, this); this.map.tick?.(g, dt, this); this.slot.tick(dt); if (this.customer.on && this.customer.t < 1.4 && g.cargo) g.cargo.center(this.customer.from); this.customer.tick(dt); this.fx.step(dt); for (const c of this.crowns) c.step(dt); this.debris.step(dt); this.strays.step(dt);
    for (const c of this.chars) { const p = g.players.find((q) => q.idx === c.idx); if (!p) continue; c.tick(p, dt, g); const k = c.st.weak || 0; if (k > 0.08 && Math.random() < 0.10 + 0.22 * k) this.sweat(c, k); }
    if (this.cargo && g.cargo && g.cargo.parts.length) { this.cargo.tick(g.cargo, dt); this.lastCargo = this.cargo.cur[0].p.clone(); this.lastCargo.y += 0.7; this.cargo.trait.tick(dt, this, g.cargo); this.cargo.habit?.tick(dt, this, g.cargo); if (g.combo.rare && g.frame % 5 === 0 && Math.random() < 0.6) { const b = this.cargo.cur[0].p; this.fx.spark(_v.set(b.x, b.y + 0.9, b.z), 1, [1, 0.8, 0.3], 0.5); } }
    if (this.goldT && !(this.darkT > 0) && Math.random() < 0.3) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 1.7; this.fx.add({ p: V(Math.cos(a) * r, 12.3 + Math.random() * 5, 6.2 + Math.sin(a) * r), v: V(0, -0.25, 0), life: 1.6, s0: 0.045, s1: 0.02, kind: 1, c: [1.6, 1.15, 0.4], wob: 0.4, drag: 0.2 }); }
    // 창고 불: 희귀 조합이면 꺼졌다가 황금빛
    if (this.darkT > 0) this.darkT -= dt; const wantG = this.goldT && !(this.darkT > 0) ? 1 : 0, wantL = this.goldT ? 0 : 1; this.gold += (wantG - this.gold) * 0.07; this.light += ((this.darkT > 0 ? 0 : wantL) - this.light) * 0.35; if (g.phase === 'carry' && g.phaseT > 3 && this.goldT) this.goldT = 0;
  }
  // 땀방울: 머리 옆으로 톡톡 튄다
  sweat(c, k) { c.headPos(1, _v); const s = Math.random() < 0.5 ? -1 : 1, h = c.st.hyaw; this.fx.add({ p: V(_v.x + Math.cos(h) * 0.27 * s, _v.y - 0.12, _v.z - Math.sin(h) * 0.27 * s), v: V(Math.cos(h) * s * (0.7 + Math.random() * 0.6), 1.3 + Math.random() * 0.9 + k * 0.5, -Math.sin(h) * s * (0.7 + Math.random() * 0.6)), g: 9, drag: 0.4, life: 0.55 + Math.random() * 0.2, s0: 0.05 + 0.03 * k, s1: 0.03, kind: 0, c: [0.72, 0.92, 1.1] }); }
  names(i) { return this.char(i); }
  // 카메라가 자리를 고를 때 쓰는 눈: ray = 벽까지 (1이면 안 막힘), see = 물건에 안 가리고 보이는가
  // 카메라가 묻는 것. ray: (x,y,z)에서 (a,b,c)만큼 가는 동안 벽이나 큰 그림이 막는 데까지(0~1, 안 막히면 1), see: 두 점 사이를 배달 물건이 안 가리나
  sight() {
    return (this._sight ||= {
      ray: (x, y, z, a, b, c) => { const g = this.game, t = g.world.castRay(new g.R.Ray({ x, y, z }, { x: a, y: b, z: c }), 1, true, undefined, GR.worldRay)?.timeOfImpact ?? 1; return t < 1 ? t : this.solid?.hit(x, y, z, a, b, c) ? 0.5 : 1; },
      see: (x, y, z, a, b, c) => { const g = this.game; return !g.world.castRay(new g.R.Ray({ x, y, z }, { x: a - x, y: b - y, z: c - z }), 0.985, true, undefined, GR.cargoRay); },
    });
  }
  render(al, rdt, simDt, water) {
    const g = this.game, st = this.stage; U.uTime.value = water; U.uIndoor.value = this.light; U.uGold.value = this.gold; this.beam.visible = this.gold > 0.02; this.beam.material.uniforms.k.value = this.gold;
    for (const v of this.views) v.render(al, water, g, this); this.map.render?.(water, rdt, this, g); this.slot.render(this.gold > 0.5); this.pad.render(g.phase === 'carry' ? g.padT / 3 : 0, water); this.customer.render(); for (const c of this.chars) c.render(al); this.debris.render(al); this.strays.render(al);
    const cg = this.cargo; if (cg) { if (this.customer.on && this.customer.pull !== undefined) { const off = _v.copy(this.customer.item || this.customer.from).sub(this.customer.from); cg.u.uOff.value.copy(off); const s = 1 - 0.62 * clamp(this.customer.pull * 1.5 - 0.1, 0, 1); cg.group.visible = !this.customer.taken; cg.render(al); cg.u.uDef.value.multiplyScalar(s); } else cg.render(al); cg.u.uGlow.value = this.gold * (g.combo?.rare ? 0.22 : 0); cg.trait.render(al); cg.habit?.render(al); }
    const P = g.players.map((p) => { const c = this.char(p.idx), a = c.prev[1].p, b = c.cur[1].p; return { idx: p.idx, state: p.float ? 'float' : p.state, vel: p.vel, s: p.s ?? 0, grips: !!p.grips, pos: V(a.x + (b.x - a.x) * al, p.float ? p.float.y - 0.18 : a.y + (b.y - a.y) * al, a.z + (b.z - a.z) * al) }; }); let cp = null; if (cg) { cp = V().copy(cg.prev[0].p).lerp(cg.cur[0].p, al); cp.y += 0.7; this.lastCargo = cp.clone(); }
    this.rig.update(rdt, { lv: g.lv, phase: g.phase === 'receipt' ? 'ending' : g.phase, cargo: cp, lastCargo: this.lastCargo || V(0, 13, 6), players: P, aspect: st.w / st.h, mode: this.mode, tall: g.combo?.noun.id === 'giraffe' ? 3 : 0, cine: this.cine, tut: this.board.floor[0].m.visible, rush: g.phase === 'carry' ? this.cargo?.habit?.rush || 0 : 0, scene: g.scene, paper: g.phase === 'receipt', phaseT: g.phaseT, lead: g.together.lead, ...this.sight() });
    U.uShopCut.value = this.rig.shopCut; U.uShopDoor.value = this.rig.shopDoor; this.wallTop.render(this.rig.shopCut, this.rig.shopDoor);
    if (g.scene?.beat) for (const p of g.players) if (p.wet && this.char(p.idx) && ((this.drip ||= [])[p.idx] = (this.drip[p.idx] || 0) - rdt) < 0) { this.drip[p.idx] = 0.045; this.char(p.idx).headPos(1, _v); const a = Math.random() * 6.28; _v.x += Math.cos(a) * 0.3; _v.z += Math.sin(a) * 0.3; _v.y -= 0.35 + Math.random() * 0.6; this.fx.drops(_v, 1, 0.35, [0.8, 0.94, 1], -0.2); } // 물에 빠졌던 친구는 물을 뚝뚝 흘린다
    if (g.scene?.beat && this.debris.L.length) for (const p of P) if (p.state !== 'gone') this.debris.clearView(st.cam.position, p.pos, rdt);
    const sc = g.scene?.beat ? P.filter((p) => g.scene.star?.some((q) => q.idx === p.idx)) : [], star = sc.length ? sc.reduce((a, p) => a.addScaledVector(p.pos, 1 / sc.length), V()) : null;
    const boss = g.phase === 'carry' && P.find((p) => p.idx === g.together.lead && p.state !== 'gone'), eye = boss && cp && boss.pos.distanceTo(cp) > 8 ? boss.pos : cp; // 물건을 두고 멀리 갔으면 사람을 본다
    const fo = this.focus = V(); if (star) fo.copy(star); else if (eye) fo.copy(eye); else fo.copy(P[0].pos); if (!star && this.debris.L.length && this.lastCargo) fo.copy(this.lastCargo); const cam = st.cam.position, d = fo.distanceTo(cam); U.uFocus.value.copy(star || eye || (this.debris.L.length && this.lastCargo) || P[0].pos); { const on = this.map.gateCut && !this.cine && cp && U.uFocus.value.x > 7.6 && cam.x < 10.8 && U.uFocus.value.z < -30; this.gateCut = clamp((this.gateCut || 0) + (on ? 1 : -1) * rdt / 0.22, 0, 1); U.uGateCut.value = this.gateCut; } { const on = !this.cine && (g.phase === 'carry' || g.phase === 'ending' || g.phase === 'receipt'), sunk = cg && !cg.group.visible && this.mode !== 'ok'; this.cutK = on ? clamp((this.cutK ?? 1) + (sunk ? -rdt * 3 : rdt * 4), 0, 1) : 0; U.uCut.value = this.cutK; } if (d > 24) fo.lerp(cam, 0.3);
    st.ghost = clamp((st.ghost || 0) + (!this.cine && g.phase === 'carry' ? 1 : -1) * rdt * 5, 0, 1); const casters = [...this.views.flatMap((v) => v.casters || []), ...this.slot.casters, ...this.customer.casters, ...this.debris.casters, ...this.strays.casters]; for (const c of this.chars) casters.push(...c.casters); if (cg && cg.group.visible) casters.push(...cg.casters, ...cg.eyes);
    { const J = []; for (const c of this.chars) { const p = P.find((q) => q.idx === c.idx), on = p && p.state !== 'gone' && c.group.visible; if (on) J.push(...c.casters); const A = U.uJA.value[c.idx], B = U.uJB.value[c.idx]; if (A) { const h = c.prev[0].p, h2 = c.cur[0].p, t = c.prev[2].p, t2 = c.cur[2].p; A.set(h.x + (h2.x - h.x) * al, h.y + (h2.y - h.y) * al - 0.12, h.z + (h2.z - h.z) * al, on ? 1 : 0); B.set(t.x + (t2.x - t.x) * al, t.y + (t2.y - t.y) * al + 0.2, t.z + (t2.z - t.z) * al); } } if (this.chars.length < 2) U.uJA.value[1].w = 0;
      { const O = U.uOc.value; for (const o of O) o.w = 0; [0, 1].forEach((i) => { const a = U.uJA.value[i]; if (a.w > 0) O[i].set(a.x, a.y + 0.1, a.z, 0.34); }); if (cg && cg.group.visible) cg.cur.slice(0, 3).forEach((c, i) => { const q = cg.prev[i], r = [{ giraffe: 0.42, cake: 0.72, sloth: 0.46, fridge: 0.74, fish: 0.6, glass: 0.4 }[cg.id], 0.2, 0.2][i]; O[2 + i].set(q.p.x + (c.p.x - q.p.x) * al, q.p.y + (c.p.y - q.p.y) * al + (i ? 0.1 : cg.id === 'giraffe' ? 1.1 : r * 0.8), q.p.z + (c.p.z - q.p.z) * al, r); }); } if (this.customer.jelly) J.push(...this.customer.jelly()); st.render(casters, fo, cg?.isGlass && cg.group.visible ? [cg.mesh] : null, J); } void simDt;
  }
  // 화면 어디에 있는지. x, y는 가운데가 0이고 가장자리가 ±1. 카메라 뒤에 있으면 아래쪽으로 친다
  whereabouts(p, out = {}) {
    const c = this.stage.cam, t = Math.tan(c.fov * Math.PI / 360); _v.copy(p).applyMatrix4(c.matrixWorldInverse); const z = -_v.z; out.behind = z < 0.6;
    out.x = _v.x / ((out.behind ? 0.6 : z) * t * c.aspect); out.y = out.behind ? -9 : _v.y / (z * t); out.on = !out.behind && Math.abs(out.x) < 0.97 && Math.abs(out.y) < 0.97; return out;
  }
  project(p, out) { _v.copy(p).project(this.stage.cam); out.x = (_v.x * 0.5 + 0.5) * this.stage.w; out.y = (-_v.y * 0.5 + 0.5) * this.stage.h; out.on = _v.z < 1 && _v.z > -1; return out; }
}
