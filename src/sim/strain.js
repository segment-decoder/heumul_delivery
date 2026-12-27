// 팔 힘: 둘이 하는 판에서 한 명만 물건을 들고 있으면 팔이 부들부들 떨리다가 힘이 빠져 놓친다.
// 친구가 같이 잡아 주면 금방 풀린다. 혼자 하는 판(물건 무게가 절반)에는 없다.
import { V, clamp } from './mathx.js';

export const STRAIN = {
  kg: [6.4, 0.05], span: [2.8, 6], // 버티는 시간(초) = 6.4 - 0.05 × 무게(kg), 2.8~6초
  float: 8,     // 둥둥 뜨는 물건은 가벼워서 오래 버틴다
  stand: 0.5,   // 가만히 서 있으면 절반만 힘들다
  wait: 0.6,    // 친구가 떨어졌거나 넘어져서 못 오는 동안은 이만큼만 힘들다
  near: 0.35,   // 친구가 옆에서 손을 뻗고 있으면 (3m 안) 거의 안 힘들다: 잡으려는 찰나에 떨어지면 억울하다
  shake: 0.35,  // 여기부터 떨린다
  share: 1.1,   // 같이 들면 이만큼(초) 만에 다 풀린다
  rest: 4.5,    // 손을 놓고 쉬면
  puff: 1.5,    // 힘이 다 빠지면 나동그라져 헉헉대느라 이만큼 못 잡는다
  left: 0.75,   // 놓친 뒤에 남는 피로
  toss: [1.3, 2.6], // 놓칠 때 물건이 앞으로, 위로 튕기는 빠르기 (m/s)
  fall: 2.6,    // 놓친 사람이 뒤로 나동그라지는 빠르기 (m/s). 길 방향으로만 밀려서 옆으로 떨어지지는 않는다
  help: 0.45,   // 이만큼 힘들 때 친구가 잡아 주면 "살았다!"
  tick: [1.15, 0.5], // 낑낑 소리 간격 (떨리기 시작할 때, 놓치기 직전)
};

export class Strain {
  constructor(g) { this.g = g; this.reset(); }
  reset() { for (const p of this.g.players) { p.tire = p.puff = p.grunt = p.saved = 0; p.alone = false; } }
  // 지금 무게로 혼자 몇 초를 버티나
  get span() { const cg = this.g.cargo, S = STRAIN; return cg.lift > 0 ? S.float : clamp(S.kg[0] - S.kg[1] * cg.mass * cg.gScale, ...S.span); }
  shake(p) { return clamp((p.tire - STRAIN.shake) / (1 - STRAIN.shake), 0, 1); } // 얼마나 떨리나 (0~1)

  step(dt) {
    const g = this.g, S = STRAIN, on = g.phase === 'carry' && g.cargo && !g.soloRules;
    for (const p of g.players) {
      p.puff = Math.max(0, p.puff - dt); p.saved = Math.max(0, p.saved - dt); const mate = g.players.find((q) => q !== p);
      if (on && p.grips && mate?.grips && p.alone && p.tire > S.help) { p.saved = 1.1; g.emit({ t: 'relief', p: p.idx, by: mate.idx, pos: g.cargo.center(V()) }); }
      p.alone = !!on && !!p.grips && g.holders === 1;
      if (!p.alone) { p.tire = Math.max(0, p.tire - dt / (p.grips ? S.share : S.rest)); p.grunt = 0; continue; }
      if (g.padT > 0) { p.grunt = 0; continue; } // 도착 발판 위에서는 봐준다
      const slow = mate.state !== 'walk' ? S.wait : this.reaching(p, mate) ? S.near : 1, move = clamp(p.wish || 0, 0, 1);
      p.tire = Math.min(1, p.tire + dt / this.span * (S.stand + (1 - S.stand) * move) * slow);
      const k = this.shake(p); if (k > 0 && (p.grunt -= dt) <= 0) { p.grunt = S.tick[0] + (S.tick[1] - S.tick[0]) * k; g.emit({ t: 'strain', p: p.idx, k }); }
      if (p.tire >= 1) this.drop(p, mate);
    }
  }
  reaching(p, mate) { return mate.state === 'walk' && mate.input.grab && mate.pos.distanceTo(p.pos) < 3; }
  // 뒤로 나동그라지고 물건은 쿵 떨어진다. 까닭은 친구에게 돌아간다: 구경만 했거나, 떨어져서 자리를 비웠거나. 도우려고 옆에서 손을 뻗고 있었으면 봐준다
  drop(p, mate) {
    const g = this.g, S = STRAIN, near = this.reaching(p, mate), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), fell = g.time - (mate.fellT ?? -99) < 9 || mate.state !== 'walk';
    g.release(p, 'slip', near ? 'tired' : fell ? 'absent' : 'watch', near ? undefined : mate.idx); p.puff = p.grabCd = S.puff; p.tire = S.left;
    for (const q of g.cargo.parts) q.body.applyImpulse({ x: fx * S.toss[0] * q.m, y: S.toss[1] * q.m, z: fz * S.toss[0] * q.m }, true);
    const at = g.lv.at(g.lv.project(p.pos.x, p.pos.z).s, {}), back = clamp(-(fx * at.tx + fz * at.tz) * 1.6, -1, 1) * S.fall;
    p.knock(at.tx * back, 2.4, at.tz * back, g); g.emit({ t: 'tired', p: p.idx, pos: p.pos.clone() });
  }
}
