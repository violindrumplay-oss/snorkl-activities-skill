// 문항 이미지·채점 규칙(JSON)·도우미 스크립트를 스노클 교사 페이지에서 fetch할 수 있게 로컬에서만 내보낸다.
// 페이지에서 읽은 긴 글은 POST /save/<경로>.json으로 <폴더>/_dump/ 아래에 저장한다(대화에 길게 싣지 않으려고).
// node scripts/local-server.mjs <폴더> [포트=8765]   (127.0.0.1에만 열린다. 폴더 밖은 막는다)
import http from "http"; import fs from "fs"; import path from "path";
const [dir, port = 8765] = process.argv.slice(2);
if (!dir) { console.error("쓰는 법: node local-server.mjs <폴더> [포트]"); process.exit(2); }
const root = path.resolve(dir);
const dump = path.resolve(root, "_dump");
// 잘못된 % 인코딩 주소 하나에 서버가 죽지 않게 한다(URIError로 꺼진 적이 있다).
const dec = (u) => { try { return decodeURIComponent(u); } catch { return null; } };
const TYPES = { ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".html": "text/html; charset=utf-8" };
http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "https://teacher.snorkl.app");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method === "POST") {
    const url = req.url || "";
    const rel = /^\/save\//.test(url) ? dec(url.replace(/^\/save\//, "").split("?")[0]) : null;
    const out = rel === null ? null : path.resolve(dump, rel);
    if (!out || !out.startsWith(dump + path.sep) || !out.endsWith(".json")) { res.writeHead(400); return res.end("bad path"); }
    // 받은 조각을 Buffer로 모은 뒤 한 번에 쓴다. 조각마다 글자로 바꿔 이어 붙이면 64KB 경계에 걸린 한글이 깨진다.
    const parts = []; let n = 0;
    req.on("data", c => { parts.push(c); n += c.length; if (n > 16e6) req.destroy(); });
    req.on("end", () => { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, Buffer.concat(parts)); res.writeHead(200); res.end("saved"); });
    return;
  }
  const name = dec((req.url || "/").split("?")[0].slice(1));
  if (name === null) { res.writeHead(400); return res.end("bad path"); }
  const file = path.resolve(root, name);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(root + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
}).listen(+port, "127.0.0.1", () => console.log(`serving ${root} on http://127.0.0.1:${port} (save → ${dump})`));
