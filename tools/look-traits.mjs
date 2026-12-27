// 형용사 비교판: 같은 자리, 같은 카메라에서 형용사와 세기만 바꿔 찍어 한 장에 모은다.
//   node tools/look-traits.mjs noun=giraffe,cake adv=slightly,crazy adj=fragile,floaty side=game|side|front out=폴더 blind=1(이름 대신 번호) root=다른폴더
import path from 'node:path'; import os from 'node:os'; import { open, sheet } from './shot.mjs';
const A = Object.fromEntries(process.argv.slice(2).map((s) => s.split('='))), L = (k, d) => (A[k] || d).split(',');
const adjs = L('adj', 'fragile,slippery,flopping,floaty,heavy,bouncy,sticky,hot,spinning,fleeing,dozing'), out = A.out || path.join(os.tmpdir(), 'heumul-traits');
const G = await open({ map: A.map || 'hill', seed: 7, diff: 0, root: A.root, size: '640x640' }); await G.begin(1); const files = [], names = [];
for (const n of L('noun', 'giraffe,cake')) for (const a of L('adv', 'slightly,crazy')) for (const j of adjs) {
  await G.page.evaluate(async ([a, j, n, side]) => {
    const { makeCombo } = await import('/src/sim/words.js'), w = app.world, st = w.stage; app.game.stage(makeCombo(a, j, n)); app.nameC = app.game.combo; w.rig.snap = true; app.first = false; document.querySelector('#ui').style.display = 'none'; if (side === 'game') return;
    window.CAM = side === 'front' ? [4.2, 2.0, 3.4] : [-4.6, 2.4, 2.2]; const h = n === 'giraffe' ? 2.4 : 1.1; if (n === 'giraffe') window.CAM = window.CAM.map((v) => v * 1.35); window.CAMH = h; if (st._r) return;
    st._r = st.render; st.render = function (...x) { const c = app.game.cargo?.root.body.translation(); if (c) { st.cam.position.set(c.x + window.CAM[0], c.y + window.CAM[1], c.z + window.CAM[2]); st.cam.lookAt(c.x, c.y + window.CAMH, c.z); st.cam.updateMatrixWorld(); } return st._r.apply(this, x); };
  }, [a, j, n, A.side || 'game']);
  await G.adv(+(A.t || 1.2)); await G.adv(1 / 60, true); files.push(await G.shot(path.join(out, `${n}_${a}_${j}.png`))); names.push(A.blind ? String(files.length) : `${a} ${j} ${n}`);
}
const f = path.join(out, 'sheet.png'); await sheet(G, files, f, +(A.cols || adjs.length), +(A.cell || 320), names); console.log(f, G.errors); await G.close();
