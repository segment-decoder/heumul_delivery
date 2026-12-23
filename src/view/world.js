// 눈에 보이는 세상 전체를 만든다.
import * as T from '../../vendor/three.module.js';
import { U } from './glsl.js';
import { Stage } from './stage.js';
import { makeSkyDome } from './sky.js';
import { staticMaterial } from './materials.js';
import { buildTown } from './town.js';
import { bakeShore, makeSea } from './sea.js';

export class World {
  constructor(canvas, o = {}) { this.o = o; this.stage = new Stage(canvas, o); }
  async build(onStep) {
    const st = this.stage, sc = st.scene, say = async (k) => { onStep?.(k); await new Promise((r) => setTimeout(r)); };
    await say(0.1); const town = this.town = buildTown();
    await say(0.3); this.mTown = staticMaterial({}); this.town1 = new T.Mesh(town.g.build(), this.mTown); this.ground = new T.Mesh(town.tg.build(), this.mTown); sc.add(this.town1, this.ground);
    this.statics = [this.town1, this.ground];
    await say(0.45); st.bakeSky(); sc.add(makeSkyDome());
    await say(0.6); this.sea = makeSea(bakeShore(st, [this.town1, this.ground])); sc.add(this.sea);
    await say(0.7); st.bakeStaticShadow(this.statics);
  }
}
void U;
