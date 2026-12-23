// 파일을 그대로 내주는 작은 서버: npm start → http://localhost:5173
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = +process.argv[2] || 5173;
const type = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', mp3: 'audio/mpeg', wav: 'audio/wav', bin: 'application/octet-stream', wasm: 'application/wasm' };
http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = p.endsWith(path.sep) || p === root ? path.join(p, 'index.html') : p;
  if (!f.startsWith(root)) { s.writeHead(403).end(); return; }
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404).end('없음'); return; } s.writeHead(200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(d); });
}).listen(port, () => console.log(`http://localhost:${port}`));
