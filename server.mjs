import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || process.argv[2] || 4173);
const mime = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8",
};

const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let rel = decodeURIComponent(url.pathname);
    if (rel === "/") rel = "/index.html";
    const file = path.resolve(root, "." + rel);
    if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403); res.end("Forbidden"); return; }
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); res.end("Not found"); return; }
      res.writeHead(200, {
        "content-type": mime[path.extname(file).toLowerCase()] || "application/octet-stream",
        "cache-control": "no-cache",
        "cross-origin-opener-policy": "same-origin",
      });
      fs.createReadStream(file).pipe(res);
    });
  } catch (err) {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }); res.end(String(err));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`\n二中枪战1.2.1\nhttp://127.0.0.1:${port}/\n调试快照：http://127.0.0.1:${port}/?debug=1\n按 Ctrl+C 停止服务。\n`);
});
