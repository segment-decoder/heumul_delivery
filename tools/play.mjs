// 화면을 보며 진짜 키로 한 걸음씩 플레이하는 도구. 게임 시간은 키를 누르는 동안만 흐른다.
//
//   node tools/play.mjs start [map=snow diff=2 combo=... seed=3 players=1|2 title=1] &   게임을 켜 둔다 (끝낼 때 stop)
//   node tools/play.mjs W+F:1.5            W와 F를 1.5초 누르고, 그때 화면을 찍어 경로를 알려 준다
//   node tools/play.mjs "D:0.4 W:0.6 F:0.1"  차례로 여러 번
//   node tools/play.mjs "+F W:2" 다음 "D:1 -F"  +F는 누른 채로 두기, -F는 떼기 (물건을 계속 들고 있을 때)
//   node tools/play.mjs film=W:3           3초 동안 0.25초마다 찍어 한 장에 모은다
//   node tools/play.mjs click=#p2          단추 누르기 (첫 화면)
//   node tools/play.mjs stop
//
// 첫째는 WASD·SPACE·F·R, 둘째는 UP DOWN LEFT RIGHT · . · / · P. 아무것도 안 누르기는 _:1
// 포트는 port=5199, 사진 폴더는 out= 으로 바꾼다. 여러 명이 동시에 할 때는 port를 다르게 한다.
import http from 'node:http'; import path from 'node:path'; import os from 'node:os'; import { open, sheet } from './shot.mjs';
const args = process.argv.slice(2), o = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)])), port = +(o.port || 5199);

if (args.includes('start')) {
  const out = path.resolve(o.out || path.join(os.tmpdir(), 'heumul-play')), G = await open(o); let k = 0;
  if (!o.title) { await G.begin(+(o.players || 1)); if (o.bots) await G.until("g.phase==='carry'"); }
  const log = await G.page.evaluate(() => { window.__log = []; const ev = app.events.bind(app); app.events = () => { for (const e of app.game.events) if (!/^(step|land|jump|hit|flopWarn)$/.test(e.t)) window.__log.push(e.t + (e.p !== undefined ? e.p : '') + (e.why ? ':' + e.why : '') + (e.kind ? ':' + e.kind : '') + (e.dmg ? `-${e.dmg.toFixed(0)}` : '')); ev(); }; return 'ok'; }); void log;
  const look = async (extra = {}) => { const f = path.join(out, `p${port}_${String(++k).padStart(3, '0')}.png`); await G.adv(1 / 60, true); await G.shot(f); const ev = await G.page.evaluate(() => window.__log.splice(0)); return JSON.stringify({ 사진: f, 사건: ev.join(' '), ...(await G.info()), ...(G.errors.length ? { 오류: G.errors.splice(0) } : {}), ...extra }); };
  http.createServer(async (q, r) => {
    const cmd = decodeURIComponent(q.url.slice(1)); try {
      if (cmd === 'stop') { r.end('끝'); await G.close(); process.exit(0); }
      if (cmd.startsWith('click=')) { await G.page.click(cmd.slice(6)); await G.page.waitForTimeout(400); await G.page.waitForFunction(() => !app.swapping && !app.starting && !app.loading, null, { timeout: 180000 }); await G.adv(0.1); return r.end(await look()); }
      if (cmd.startsWith('js=')) return r.end(JSON.stringify(await G.page.evaluate(cmd.slice(3))));
      if (cmd.startsWith('film=')) { // film=W+F:3  → 0.25초마다 찍어 한 장으로
        const [ks, sec] = cmd.slice(5).split(':'), files = [], n = Math.round(+sec / 0.25); for (let i = 0; i < n; i++) { await G.keys(`${ks}:0.25`); await G.adv(1 / 60, true); files.push(await G.shot(path.join(out, `film${port}_${i}.png`))); }
        return r.end(await look({ 모음: await sheet(G, files, path.join(out, `p${port}_${k}_film.png`), 4, 400, files.map((_, i) => `${((i + 1) / 4).toFixed(2)}s`)) })); }
      if (cmd !== 'look') await G.keys(cmd); r.end(await look());
    } catch (e) { r.statusCode = 500; r.end('오류: ' + String(e).slice(0, 400)); }
  }).listen(port, '127.0.0.1', () => console.log(`준비됨: 포트 ${port}`));
} else {
  const cmd = args.filter((a) => !/^(port|out)=/.test(a)).join(' ') || 'look';
  http.get(`http://127.0.0.1:${port}/${encodeURIComponent(cmd)}`, (r) => { r.setEncoding('utf8'); let s = ''; r.on('data', (d) => (s += d)); r.on('end', () => { console.log(s); process.exit(r.statusCode === 200 ? 0 : 1); }); }).on('error', (e) => { console.log('게임이 꺼져 있어요. 먼저 start 하세요:', e.code); process.exit(1); });
}
