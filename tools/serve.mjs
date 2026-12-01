// 本地静态服务器。file:// 打不开 fetch/JSON，预览游戏必须走 http。
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 服务根：不设 SERVE_ROOT 就是仓根（npm run dev / start.bat 的老行为，逐字不变）；
// 设了就从仓根解析——dist 这类相对值算在仓根下，绝对路径原样用。
const SERVE_ROOT = process.env.SERVE_ROOT
  ? path.resolve(ROOT, process.env.SERVE_ROOT)
  : ROOT;
const PORT = Number(process.env.PORT || 5173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

http
  .createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent(req.url.split('?')[0]);
    } catch {
      // 畸形百分号转义：回 400，别让一个坏请求把整个预览服务器带下去
      res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('bad request');
      return;
    }

    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');

    // 不服务任何点开头的段：.git / .npmrc / .thincoder 这类不该从浏览器拿到
    if (rel.split(/[\\/]+/).some((seg) => seg.startsWith('.'))) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('forbidden');
      return;
    }

    const file = path.resolve(SERVE_ROOT, rel);

    // 用 path.relative 判越界：字符串前缀会让同前缀的兄弟目录（如 `第二个项目2`）蒙混过关
    const fromRoot = path.relative(SERVE_ROOT, file);
    if (fromRoot.startsWith('..') || path.isAbsolute(fromRoot)) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('forbidden');
      return;
    }

    const onFile = (err, buf) => {
      if (err) {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('not found: ' + rel);
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-store',
      });
      res.end(buf);
    };

    // fs.readFile 遇到非法路径（如含 NUL）是同步抛错，接住它：
    // 一个坏请求只该毁掉这一个响应，不该把整个预览服务器带下去
    try {
      fs.readFile(file, onFile);
    } catch {
      res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('bad request');
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`serving ${SERVE_ROOT}\nhttp://127.0.0.1:${PORT}`));
