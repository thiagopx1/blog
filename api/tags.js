import { send, fail, readBody, httpError, slugify } from './_lib/http.js';
import { isAdmin, requireAdmin } from './_lib/auth.js';
import { query } from './_lib/db.js';

export default async function handler(req, res) {
  try {
    const q = req.query || {};
    if (req.method === 'GET') {
      const admin = isAdmin(req);
      const { rows } = await query(
        `SELECT t.id, t.name, t.slug,
           count(p.id) FILTER (WHERE p.status = 'published' AND p.published_at <= now())::int AS published_count,
           count(p.id)::int AS total_count
         FROM tags t
         LEFT JOIN post_tags pt ON pt.tag_id = t.id
         LEFT JOIN posts p ON p.id = pt.post_id
         GROUP BY t.id ORDER BY lower(t.name)`
      );
      const tags = admin ? rows : rows.filter((t) => t.published_count > 0).map(({ total_count, ...t }) => t);
      return send(res, 200, { tags });
    }

    requireAdmin(req);
    const body = req.method === 'DELETE' ? {} : await readBody(req);
    const name = String(body.name || '').replace(/^#+/, '').trim().slice(0, 60);

    if (req.method === 'POST') {
      const slug = slugify(name);
      if (!slug) throw httpError(400, 'Nome inválido');
      const { rows } = await query(
        `INSERT INTO tags (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO NOTHING RETURNING *`,
        [name, slug]
      );
      if (!rows.length) throw httpError(409, 'Essa hashtag já existe');
      return send(res, 201, { tag: rows[0] });
    }

    if (req.method === 'PUT') {
      const slug = slugify(name);
      if (!slug) throw httpError(400, 'Nome inválido');
      const clash = await query('SELECT id FROM tags WHERE slug = $1 AND id <> $2', [slug, Number(q.id)]);
      if (clash.rows.length) throw httpError(409, 'Já existe uma hashtag com esse nome');
      const { rows } = await query('UPDATE tags SET name = $1, slug = $2 WHERE id = $3 RETURNING *', [name, slug, Number(q.id)]);
      if (!rows.length) throw httpError(404, 'Hashtag não encontrada');
      return send(res, 200, { tag: rows[0] });
    }

    if (req.method === 'DELETE') {
      await query('DELETE FROM tags WHERE id = $1', [Number(q.id)]);
      return send(res, 200, { ok: true });
    }
    throw httpError(405, 'Método não permitido');
  } catch (err) {
    fail(res, err);
  }
}
