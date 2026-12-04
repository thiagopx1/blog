// Servidor local que imita a Vercel (arquivos estáticos + rewrites + /api).
// Uso: DATABASE_URL=postgres://... ADMIN_USER=... ADMIN_PASSWORD_HASH=... npm run dev
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };

function rewrite(pathname) {
  for (const r of cfg.rewrites) {
    const names = [];
    const re = new RegExp('^' + r.source.replace(/:(\w+)\*/g, (_, n) => (names.push(n), '(.*)')).replace(/:(\w+)/g, (_, n) => (names.push(n), '([^/]+)')) + '$');
    const m = re.exec(pathname);
    if (m) {
      let dest = r.destination;
      names.forEach((n, i) => (dest = dest.replace(':' + n + '*', m[i + 1]).replace(':' + n, m[i + 1])));
      return dest;
    }
  }
  return pathname;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const dest = new URL(rewrite(url.pathname), 'http://localhost');
  for (const [k, v] of url.searchParams) if (!dest.searchParams.has(k)) dest.searchParams.set(k, v);
  if (dest.pathname.startsWith('/api/')) {
    const file = path.join(root, dest.pathname + '.js');
    if (!fs.existsSync(file)) { res.statusCode = 404; return res.end('not found'); }
    req.query = Object.fromEntries(dest.searchParams);
    const mod = await import(pathToFileURL(file).href);
    return mod.default(req, res);
  }
  let file = path.join(root, decodeURIComponent(dest.pathname));
  if (dest.pathname === '/') file = path.join(root, 'index.html');
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.statusCode = 404;
    file = path.join(root, '404.html');
    if (!fs.existsSync(file)) return res.end('not found');
  }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
}).listen(process.env.PORT || 3000, () => console.log('http://localhost:' + (process.env.PORT || 3000)));
