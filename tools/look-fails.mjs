// 망하는 순간부터 영수증까지를 연속으로 찍어 한 장에 모은다. 범인이 한눈에 보이는지 확인할 때 쓴다.
//
//   node tools/look-fails.mjs                         기본 장면 여러 개
//   node tools/look-fails.mjs break,both hide=1       이름과 글자를 가리고 (범인 맞히기용)
//   node tools/look-fails.mjs snowfall every=12 frames=16 size=390x844 skip=0.35 out=폴더 root=다른판폴더
import os from 'node:os'; import path from 'node:path'; import { open, sheet } from './shot.mjs';

const slip = (i) => `g.release(g.players[${i}],'slip','stretch');`;
const drop = (i) => `g.release(g.players[${i}],'release');`;
const only = `g.slips.length=1;`;
const smash = `g._damage(500,g.cargo.center(app.world.stage.cam.position.clone()),null);`;
// 물건을 길 옆으로 d만큼 옮겨 v로 던진다
const shove = (d, h, v) => `{ const d=app.world.rig.dir; for(const p of g.cargo.parts){ const t=p.body.translation(); p.body.setTranslation({x:t.x-d.z*${d},y:t.y+${h},z:t.z+d.x*${d}},true); p.body.setLinvel({x:-d.z*${v}+d.x*1.5,y:2.5,z:d.x*${v}+d.z*1.5},true); } }`;
const fallOff = (i) => `{ const p=g.players[${i}]; p.body.setTranslation({x:p.pos.x,y:p.pos.y-0.3,z:p.pos.z+2.4},true); }`;
// 두 번째 구역부터 길옆이 깊은 곳을 찾아 물건이 거기 왔을 때, 절벽 쪽으로 던진다
const cliff = `(()=>{ const L=g.lv; if(!window._cl){ window._cl=[]; for(let s=0;s<L.len;s+=0.25){ const a=L.at(s,{}); if(L.section(s)<1) continue; for(const k of [1,-1]) if([3.2,4.2,5.4].every((d)=>L.terrainCut(a.x-a.tz*d*k,a.z+a.tx*d*k)<=a.y-4)) window._cl.push({s,k,a:{...a}}); } } const c=window._cl[0]; return c&&g.cargoS>=c.s+0.5; })()`;
const throwOff = `{ const c=window._cl[0], a=c.a, m=g.lv.at(g.cargoS,{}), r=g.cargo.root.body.translation(), o=[r.x,r.z]; for(const p of g.cargo.parts){ const t=p.body.translation(); p.body.setTranslation({x:t.x-o[0]+m.x-a.tz*c.k*3,y:t.y+0.9,z:t.z-o[1]+m.z+a.tx*c.k*3},true); p.body.setLinvel({x:-a.tz*c.k*2.2,y:2.2,z:a.tx*c.k*2.2},true); } }`;
const stairs = 'g.stat.section===1&&g.cargoS>21', alley = 'g.stat.section===2&&g.cargoS>33', bridge = (n) => `g.stat.section===3&&g.cargoS>g.lv.secS[3]+${n}`;

const SCENES = {
  break: { map: 'hill', combo: 'quite,fragile,glass', at: stairs, js: slip(1) + smash },                                  // 파랑이 놓쳐서 박살
  breakred: { map: 'canyon', combo: 'quite,fragile,giraffe', at: 'g.stat.section===1', js: slip(0) + smash },             // 빨강이 놓쳐서 박살
  both: { map: 'hill', combo: 'quite,fragile,fridge', at: alley, js: slip(0) + slip(1) + smash },                         // 둘 다 놓침
  gravity: { map: 'hill', combo: 'quite,fragile,cake', at: stairs, js: drop(0) + drop(1) + `g.slips.length=0;` + smash }, // 아무도 안 놓침
  solo: { map: 'hill', n: 1, combo: 'crazy,fragile,cake', at: 'g.stat.section===2&&g.cargoS>34', js: smash },             // 혼자
  ascend: { map: 'hill', combo: 'crazy,floaty,giraffe', at: 'g.stat.section===1&&g.cargoS>24', js: slip(1) + slip(0) },   // 하늘로
  sink: { map: 'hill', combo: 'quite,bouncy,cake', at: bridge(4.5), js: slip(0) + drop(1) + only + shove(2.2, 1.3, 3) },   // 셋 다 물에
  fellblue: { map: 'hill', combo: 'quite,bouncy,sloth', at: bridge(6), js: slip(1) + drop(0) + only + fallOff(1) + shove(-2.2, 1.3, -3) }, // 범인만 물에
  snowfall: { map: 'snow', combo: 'slightly,heavy,fridge', at: cliff, js: slip(1) + drop(0) + only + throwOff },          // 설산 절벽
  canyonfall: { map: 'canyon', combo: 'very,bouncy,fridge', at: cliff, js: slip(1) + throwOff },                          // 협곡 절벽
};

const args = process.argv.slice(2), o = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
const which = args.find((a) => !a.includes('='))?.split(',') || Object.keys(SCENES), every = +(o.every || 15), frames = +(o.frames || 16), out = path.resolve(o.out || path.join(os.tmpdir(), 'heumul-fails'));
for (const name of which) {
  const c = SCENES[name]; if (!c) { console.log(`${name}: 없는 장면. ${Object.keys(SCENES).join(' ')}`); continue; }
  const G = await open({ map: c.map, seed: 7, diff: 1, combo: c.combo, root: o.root, size: o.size || '800x450', bots: 1 });
  await G.begin(c.n || 2); await G.until("g.phase==='carry'", 60); await G.until(c.at, 90);
  await G.page.evaluate((js) => new Function('g', 'app', js)(app.game, app), c.js); await G.until("g.phase!=='carry'", 8);
  if (o.skip) await G.adv(+o.skip);
  if (o.hide) await G.page.addStyleTag({ content: '#ui,#ui *{visibility:hidden!important}' });
  const inf = await G.info(), files = [], labels = [];
  for (let i = 0; i < frames; i++) {
    await G.adv(1 / 60, true); files.push(await G.shot(path.join(out, `${name}_${String(i).padStart(2, '0')}.png`)));
    labels.push(`${(i * every / 60).toFixed(2)}s ${await G.page.evaluate(() => `${app.game.phase} ${app.game.phaseT.toFixed(2)}`)}`); if (every > 1) await G.adv((every - 1) / 60);
  }
  const f = await sheet(G, files, path.join(out, `${name}.png`), 4, 480, labels);
  console.log(name, inf.result ? JSON.stringify(inf.result) : '실패가 일어나지 않았어요', f, G.errors.length ? G.errors : ''); await G.close();
}
