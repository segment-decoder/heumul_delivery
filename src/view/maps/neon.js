import * as T from '../../../vendor/three.module.js';
import { Geo } from '../geo.js';
import { staticMaterial } from '../materials.js';
import { makeSkyDome } from '../sky.js';
import { warehouse } from '../warehouse.js';
import { terrainMesh, steps } from '../terrain.js';
import { mulberry32 } from '../../sim/rng.js';
import { solidsGeo } from './rough.js';
const LIB = null;

export async function build({ stage, G, say, lv }) {
  await say(0.1); const R = mulberry32(5), g = new Geo(), lamps = []; warehouse(g, R, lamps); solidsGeo(lv, 1, (s) => (['wall', 'lintel'].includes(s.tag) || (s.tag === 'floor' && s.c[2] > 5) ? null : s.tag === 'house' ? ['#6a5a78', 0] : s.tag === 'stall' ? ['#c86a4a', 11] : s.tag === 'rail' ? ['#e0b030', 11] : ['#4a4c55', 1]), g);
  const tg = new Geo(); terrainMesh(tg, steps(-60, 120, (x) => (x > -8 && x < 72 ? 0.7 : 3)), steps(-90, 60, (z) => (z > -48 && z < 4 ? 0.7 : 3)), lv.terrainCut, (x, z, y, n) => ({ c: '#33343c', m: 1 }));
  await say(0.4); const mat = staticMaterial({ lib: LIB }), a = new T.Mesh(g.build(), mat), b = new T.Mesh(tg.build(), mat); G.add(a, b, makeSkyDome(false)); void stage;
  return { statics: [a, b] };
}
