// 화면 촬영 도구. 진짜 게임을 크롬으로 열고, 시간을 멈춰 세운 채 원하는 순간을 찍는다. 같은 주소·같은 시드면 같은 그림이 나온다.
//
//   node tools/shot.mjs map=neon combo=very,bouncy,fridge at=carry+3        정지 화면 한 장
//   node tools/shot.mjs map=hill at=s61                                     물건이 길 61m를 지날 때 (section2+1.5, fail+0.3, success, receipt+1.2 도 된다)
//   node tools/shot.mjs map=canyon at=section3 frames=12 every=2            연속 프레임 12장(2/60초 간격)과 그것을 한 장에 모은 판
//   node tools/shot.mjs map=snow tour=1 cols=4                              처음부터 끝까지 6초마다 찍어 한 장에
//   node tools/shot.mjs play="W:0.6 D+W:0.4 F:0.2 W+F:3" at=now             봇 대신 진짜 키를 눌러서
//
// 옵션: map diff combo seed players=1|2 size=1280x720 dpr=1 out=폴더 name=이름 crop=x,y,w,h(0~1 비율) zoom=배 at= frames= every= tour= step= play= title=1 lock=1(카메라 고정) url=덧붙일주소 js=그 순간에 돌릴 코드
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', mp3: 'audio/mpeg' };

async function loadPlaywright() {
  for (const get of [() => import('playwright'), () => createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright')]) { try { const m = await get(); return m.default?.chromium ? m.default : m; } catch { /* 다음 곳을 찾는다 */ } }
  throw new Error('playwright가 없어요: npm i -g playwright 를 먼저 해 주세요');
}

export async function serve(root = ROOT) {
  const s = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html');
    fs.readFile(f, (e, d) => (e || !f.startsWith(root) ? r.writeHead(404).end() : r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(d)));
  });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok)); return { url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() };
}

// 게임을 연다. root를 주면 다른 폴더(예: 이전 커밋을 풀어 둔 곳)의 게임을 열어 전후를 비교할 수 있다
export async function open(o = {}) {
  const pw = await loadPlaywright(), srv = await serve(o.root ? path.resolve(o.root) : ROOT), [w, h] = String(o.size || '1280x720').split('x').map(Number);
  const browser = await pw.chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!o.touch, isMobile: !!o.touch }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 600))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 600)); });
  // 물방울·먼지처럼 화면에서만 쓰는 무작위도 매번 같게
  await page.addInitScript((seed) => { let s = seed | 0; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, +(o.seed ?? 7));
  if (o.store) await page.addInitScript((kv) => { for (const k in kv) if (localStorage.getItem('hm.' + k) === null) localStorage.setItem('hm.' + k, JSON.stringify(kv[k])); }, o.store);
  const Q = new URLSearchParams(); if (!o.live) Q.set('test', '1'); else Q.set('peek', '1'); Q.set('dpr', o.dpr ?? 1); Q.set('seed', o.seed ?? 7);
  for (const k of ['map', 'diff', 'combo', 'msaa', 'fancy', 'sh']) if (o[k] !== undefined) Q.set(k, o[k]); if (o.bots) Q.set('bots', '1');
  await page.goto(`${srv.url}/?${Q}${o.url ? '&' + o.url : ''}`); await Promise.race([page.waitForFunction(() => window.ready, null, { timeout: 180000 }), new Promise((_, no) => { const t = setInterval(() => { if (errors.length && errors.some((e) => /SyntaxError|ReferenceError|TypeError/.test(e))) { clearInterval(t); no(new Error('게임이 안 열려요: ' + errors.join('\n'))); } }, 300); page.once('close', () => clearInterval(t)); page.waitForFunction(() => window.ready, null, { timeout: 180000 }).then(() => clearInterval(t), () => clearInterval(t)); })]);
  const G = {
    page, errors, browser, w, h,
    close: async () => { await browser.close(); srv.close(); },
    begin: (n = 2) => page.evaluate((k) => app.begin(k), n),
    // 그리지 않고 빨리 감는다
    adv: (sec, draw = false) => page.evaluate(([s, d]) => { const g = window.adv(s, 60, d); return g; }, [sec, draw]),
    until: (expr, max = 240) => page.evaluate(([e, m]) => window.until(new Function('g', 'app', `return (${e})`), m), [expr, max]),
    info: () => page.evaluate(() => { const g = app.game, c = g.cargo?.root?.body.translation(); return { phase: g.phase, t: +g.runTime?.toFixed(2), s: +(g.cargoS ?? 0).toFixed(1), section: g.lv.sections[g.stat?.section ?? 0], hp: +g.hp.toFixed(0), combo: g.combo?.name, cargo: c && [c.x, c.y, c.z].map((v) => +v.toFixed(2)), players: g.players.map((p) => ({ at: [p.pos.x, p.pos.y, p.pos.z].map((v) => +v.toFixed(2)), state: p.state, grips: !!p.grips, stretch: +p.stretch.toFixed(2), slips: p.slips })), result: g.result && { ok: g.result.ok, kind: g.result.kind, stars: g.result.stars, section: g.result.section, who: g.result.culprit?.who, why: g.result.culprit?.why } }; }),
    shot: async (file, clip) => { fs.mkdirSync(path.dirname(file), { recursive: true }); await page.screenshot({ path: file, ...(clip ? { clip } : {}), timeout: 120000 }); return file; },
    // "W+F:1.5 .:0.1" 처럼 적은 대로 진짜 키를 누른다. "+F"는 누른 채로 두기, "-F"는 떼기
    keys: async (script, each) => { for (const tok of script.trim().split(/\s+/)) { if (/^[+-][^:]+$/.test(tok)) { await page.keyboard[tok[0] === '+' ? 'down' : 'up'](keyOf(tok.slice(1))); continue; } const m = tok.match(/^(.*):([\d.]+)$/), ks = m[1] === '_' ? [] : m[1].split('+').map(keyOf); for (const k of ks) await page.keyboard.down(k); await G.adv(+m[2]); await each?.(tok); for (const k of ks) await page.keyboard.up(k); } },
  };
  return G;
}
const KEY = { UP: 'ArrowUp', DOWN: 'ArrowDown', LEFT: 'ArrowLeft', RIGHT: 'ArrowRight', SPACE: 'Space', ESC: 'Escape', ENTER: 'Enter', '.': 'Period', '/': 'Slash' };
const keyOf = (k) => KEY[k.toUpperCase()] || (/^[a-z]$/i.test(k) ? 'Key' + k.toUpperCase() : k);

// 여러 장을 한 판에 모은다
export async function sheet(G, files, out, cols = 4, cell = 480, labels = []) {
  const p = await G.browser.newPage({ viewport: { width: cols * cell, height: 100 } });
  await p.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},${cell}px)">${files.map((f, i) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"><b style="position:absolute;left:4px;top:3px;font:700 13px monospace;color:#fff;background:#000a;padding:1px 5px">${labels[i] ?? i}</b></div>`).join('')}</body>`);
  await p.screenshot({ path: out, fullPage: true }); await p.close(); return out;
}
// at= 을 조건으로 바꾼다: 앞은 사건, 뒤는 더 흘려보낼 시간
export function moment(at) {
  const m = String(at).match(/^([a-z]+)([\d.]*)(?:\+([\d.]+))?$/i); if (!m) throw new Error('at= 을 읽을 수 없어요: ' + at); const [, k, n, plus] = m;
  const E = { now: 'true', ready: "g.phase==='ready'", spin: "g.phase==='spin'", reveal: "g.phase==='reveal'", carry: "g.phase==='carry'", grab: 'g.players.some(p=>p.grips)', both: 'g.players.every(p=>p.grips)', s: `g.phase!=='carry'?g.phase==='receipt':g.cargoS>=${n}`, section: `g.phase==='receipt'||(g.phase==='carry'&&g.stat.section>=${n})`, fail: 'g.result&&!g.result.ok', success: 'g.result&&g.result.ok', end: "g.phase==='ending'", receipt: "g.phase==='receipt'" }[k.toLowerCase()];
  if (!E) throw new Error('모르는 순간: ' + k); return { expr: E, plus: +(plus || 0) };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf('='); return i < 0 ? [a, '1'] : [a.slice(0, i), a.slice(i + 1)]; }));
  const out = path.resolve(o.out || path.join(os.tmpdir(), 'heumul-shots')), name = o.name || [o.map || 'hill', o.diff ?? 1, (o.combo || 'any').replace(/,/g, '-'), o.tour ? 'tour' : o.at || 'now'].join('_'), n = +(o.players || 2);
  const G = await open({ ...o, bots: !o.play && !o.title }); const t0 = Date.now();
  const clip = o.crop && (() => { const [x, y, w, h] = o.crop.split(',').map(Number); return { x: x * G.w, y: y * G.h, width: w * G.w, height: h * G.h }; })();
  if (o.title) { if (+o.title > 0) await G.adv(+o.title); } else await G.begin(n);
  if (o.play) await G.keys(o.play);
  const files = [], labels = []; let i = 0; const take = async (l) => { const f = path.join(out, `${name}${i || o.frames || o.tour ? '_' + String(i).padStart(2, '0') : ''}.png`); i++; await G.adv(1 / 60, true); await G.shot(f, clip); files.push(f); labels.push(l); };
  if (o.tour) { const step = +(o.step || 6); for (let k = 0; k < 60; k++) { const s = await G.info(); await take(`${s.phase} ${s.t}s s${s.s} hp${s.hp}`); if (s.phase === 'receipt') { await G.adv(2); await take('영수증'); break; } await G.until(`g.phase==='receipt'||(this.__n=(this.__n||0)+1)%${Math.round(step * 60)}===0`); } }
  else { const m = moment(o.at || 'now'); if (m.expr !== 'true') console.log('도착:', await G.until(m.expr)); if (m.plus) await G.adv(m.plus); if (o.js) await G.page.evaluate(o.js); const N = +(o.frames || 1), every = +(o.every || 1); for (let k = 0; k < N; k++) { if (k) await G.adv((every - 1) / 60); await take(`+${((k * every) / 60).toFixed(2)}s`); } }
  if (files.length > 1) console.log('모음:', await sheet(G, files, path.join(out, `${name}_sheet.png`), +(o.cols || 4), +(o.cell || 480), labels)); else console.log('사진:', files[0]);
  console.log(JSON.stringify(await G.info())); if (G.errors.length) console.log('오류:', G.errors.join('\n')); console.log(`${((Date.now() - t0) / 1000).toFixed(1)}초`); await G.close();
}
