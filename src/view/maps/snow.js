import * as T from '../../../vendor/three.module.js';
import { Geo } from '../geo.js';
import { staticMaterial } from '../materials.js';
import { makeSkyDome } from '../sky.js';
import { warehouse } from '../warehouse.js';
import { terrainMesh, steps } from '../terrain.js';
import { mulberry32 } from '../../sim/rng.js';
import { solidsGeo } from './rough.js';
import { SNOW_EXTRA as LIB } from '../mat/snow.js';

export async function build({ stage, G, say, lv }) {
  await say(0.1); const R = mulberry32(5), g = new Geo(), lamps = []; warehouse(g, R, lamps); solidsGeo(lv, 1, (s) => (['wall', 'lintel'].includes(s.tag) || (s.tag === 'floor' && s.c[2] > 5) ? null : s.tag === 'ice' ? ['#9fd0e0', 21] : s.tag === 'rail' ? ['#a9713f', 2] : s.tag === 'house' ? ['#a9713f', 2] : s.tag === 'rock' ? ['#77706a', 8] : ['#ffffff', 20]), g);
  const tg = new Geo(); terrainMesh(tg, steps(-60, 120, (x) => (x > -8 && x < 72 ? 0.7 : 3)), steps(-90, 60, (z) => (z > -48 && z < 4 ? 0.7 : 3)), lv.terrainCut, (x, z, y, n) => ({ c: '#ffffff', m: 20 }));
  await say(0.4); const mat = staticMaterial({ lib: LIB }), a = new T.Mesh(g.build(), mat), b = new T.Mesh(tg.build(), mat); G.add(a, b, makeSkyDome(false)); void stage;
  return { statics: [a, b] };
}
