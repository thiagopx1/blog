import crypto from 'node:crypto';
import { send, fail, readBody, httpError } from './_lib/http.js';
import { requireAdmin } from './_lib/auth.js';
import { query } from './_lib/db.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);


export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const id = String(req.query?.id || '');
      if (!/^[a-f0-9]{24}$/.test(id)) throw httpError(404, 'Imagem não encontrada');
      const { rows } = await query('SELECT mime, data FROM images WHERE id = $1', [id]);
      if (!rows.length) throw httpError(404, 'Imagem não encontrada');
      const buf = Buffer.from(rows[0].data, 'base64');
      res.statusCode = 200;
      res.setHeader('Content-Type', rows[0].mime);
      res.setHeader('Content-Length', buf.length);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      return res.end(buf);
    }
    if (req.method === 'POST') {
      requireAdmin(req);
      const body = await readBody(req);
      const m = /^data:([a-z/+-]+);base64,(.+)$/s.exec(String(body.data || ''));
      if (!m || !ALLOWED.has(m[1])) throw httpError(400, 'Formato de imagem não suportado');
      const bytes = Buffer.byteLength(m[2], 'base64');
      if (bytes > 3.2 * 1024 * 1024) throw httpError(413, 'Imagem muito grande (máx. ~3 MB após compressão)');
      const id = crypto.randomBytes(12).toString('hex');
      await query('INSERT INTO images (id, mime, data, width, height) VALUES ($1, $2, $3, $4, $5)', [
        id, m[1], m[2], Number(body.width) || null, Number(body.height) || null,
      ]);
      return send(res, 201, { id, url: `/img/${id}` });
    }
    throw httpError(405, 'Método não permitido');
  } catch (err) {
    fail(res, err);
  }
}
