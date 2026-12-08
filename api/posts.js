import { send, fail, readBody, httpError, slugify } from './_lib/http.js';
import { isAdmin, requireAdmin } from './_lib/auth.js';
import { query } from './_lib/db.js';

const BLOCK_TYPES = new Set(['text', 'heading', 'quote', 'image']);
const STATUSES = new Set(['draft', 'published']);

const TAGS_SQL = `COALESCE((
  SELECT json_agg(json_build_object('id', t.id, 'name', t.name, 'slug', t.slug) ORDER BY pt.position)
  FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id
), '[]'::json) AS tags`;

const LIVE = `p.status = 'published' AND p.published_at <= now()`;

function cleanBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];
  return blocks
    .filter((b) => b && BLOCK_TYPES.has(b.type))
    .slice(0, 500)
    .map((b) => {
      const out = { type: b.type };
      if (b.type === 'image') {
        out.src = String(b.src || '').slice(0, 500);
        out.caption = String(b.caption || '').slice(0, 1000);
        out.alt = String(b.alt || '').slice(0, 500);
      } else {
        out.text = String(b.text || '').slice(0, 100_000);
      }
      return out;
    });
}

async function uniqueSlug(base, excludeId) {
  let slug = slugify(base) || 'post';
  for (let i = 1; i < 200; i++) {
    const candidate = i === 1 ? slug : `${slug}-${i}`;
    const { rows } = await query('SELECT id FROM posts WHERE slug = $1 AND ($2::int IS NULL OR id <> $2)', [
      candidate,
      excludeId ?? null,
    ]);
    if (!rows.length) return candidate;
  }
  return `${slug}-${Date.now()}`;
}

async function setTags(postId, tags) {
  await query('DELETE FROM post_tags WHERE post_id = $1', [postId]);
  if (!Array.isArray(tags)) return;
  let pos = 0;
  const seen = new Set();
  for (const raw of tags.slice(0, 30)) {
    const name = String(raw?.name ?? raw ?? '').replace(/^#+/, '').trim();
    const slug = slugify(name);
    if (!name || !slug || seen.has(slug)) continue;
    seen.add(slug);
    const { rows } = await query(
      `INSERT INTO tags (name, slug) VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id`,
      [name, slug]
    );
    await query('INSERT INTO post_tags (post_id, tag_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [
      postId,
      rows[0].id,
      pos++,
    ]);
  }
}

function normalize(body, existing = {}) {
  const status = STATUSES.has(body.status) ? body.status : existing.status || 'draft';
  let publishedAt = body.published_at ? new Date(body.published_at) : existing.published_at || null;
  if (publishedAt && isNaN(publishedAt)) publishedAt = null;
  if (status === 'published' && !publishedAt) publishedAt = new Date();
  return {
    title: String(body.title ?? existing.title ?? '').slice(0, 300),
    excerpt: String(body.excerpt ?? existing.excerpt ?? '').slice(0, 1000),
    cover_image: body.cover_image === undefined ? existing.cover_image ?? null : body.cover_image || null,
    blocks: body.blocks === undefined ? existing.blocks || [] : cleanBlocks(body.blocks),
    status,
    published_at: publishedAt,
  };
}

async function getFull(where, params) {
  const { rows } = await query(`SELECT p.*, ${TAGS_SQL} FROM posts p WHERE ${where} LIMIT 1`, params);
  return rows[0] || null;
}

export default async function handler(req, res) {
  try {
    const q = req.query || {};

    if (req.method === 'GET') {
      // Post individual (público)
      if (q.slug) {
        const admin = isAdmin(req);
        const post = await getFull(admin && q.preview ? 'p.slug = $1' : `p.slug = $1 AND ${LIVE}`, [q.slug]);
        if (!post) throw httpError(404, 'Conteúdo não encontrado');
        if (!admin) res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
        return send(res, 200, { post });
      }

      // Post individual (admin)
      if (q.id) {
        requireAdmin(req);
        const post = await getFull('p.id = $1', [Number(q.id)]);
        if (!post) throw httpError(404, 'Post não encontrado');
        return send(res, 200, { post });
      }

      // Lista completa (admin)
      if (q.admin) {
        requireAdmin(req);
        const params = [];
        const where = [];
        if (q.q) {
          params.push(`%${q.q}%`);
          where.push(`(p.title ILIKE $${params.length} OR p.slug ILIKE $${params.length} OR p.excerpt ILIKE $${params.length})`);
        }
        if (q.status === 'draft' || q.status === 'published') {
          params.push(q.status);
          where.push(`p.status = $${params.length}`);
        }
        if (q.tag) {
          params.push(q.tag);
          where.push(`EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = $${params.length})`);
        }
        const { rows } = await query(
          `SELECT p.id, p.slug, p.title, p.excerpt, p.cover_image, p.status, p.published_at, p.created_at, p.updated_at,
                  (p.status = 'published' AND p.published_at > now()) AS scheduled, ${TAGS_SQL}
           FROM posts p ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
           ORDER BY COALESCE(p.published_at, p.updated_at) DESC, p.id DESC`,
          params
        );
        const counts = await query(
          `SELECT count(*)::int AS total,
                  count(*) FILTER (WHERE status = 'published')::int AS published,
                  count(*) FILTER (WHERE status = 'draft')::int AS draft FROM posts`
        );
        return send(res, 200, { posts: rows, counts: counts.rows[0] });
      }

      // Lista pública
      const params = [];
      let tagFilter = '';
      if (q.tag) {
        params.push(q.tag);
        tagFilter = `AND EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id AND t.slug = $1)`;
      }
      const { rows } = await query(
        `SELECT p.slug, p.title, p.cover_image, p.published_at, ${TAGS_SQL}
         FROM posts p WHERE ${LIVE} ${tagFilter}
         ORDER BY p.published_at DESC, p.id DESC`,
        params
      );
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
      return send(res, 200, { posts: rows });
    }

    requireAdmin(req);

    if (req.method === 'POST') {
      const body = await readBody(req);
      const data = normalize(body);
      const slug = await uniqueSlug(body.slug || data.title || 'rascunho');
      const { rows } = await query(
        `INSERT INTO posts (slug, title, excerpt, cover_image, blocks, status, published_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [slug, data.title, data.excerpt, data.cover_image, JSON.stringify(data.blocks), data.status, data.published_at]
      );
      await setTags(rows[0].id, body.tags);
      return send(res, 201, { post: await getFull('p.id = $1', [rows[0].id]) });
    }

    if (req.method === 'PUT') {
      const id = Number(q.id);
      const existing = await getFull('p.id = $1', [id]);
      if (!existing) throw httpError(404, 'Post não encontrado');
      const body = await readBody(req);
      const data = normalize(body, existing);
      const slug = body.slug !== undefined ? await uniqueSlug(body.slug || data.title, id) : existing.slug;
      await query(
        `UPDATE posts SET slug=$1, title=$2, excerpt=$3, cover_image=$4, blocks=$5, status=$6, published_at=$7, updated_at=now()
         WHERE id=$8`,
        [slug, data.title, data.excerpt, data.cover_image, JSON.stringify(data.blocks), data.status, data.published_at, id]
      );
      if (body.tags !== undefined) await setTags(id, body.tags);
      return send(res, 200, { post: await getFull('p.id = $1', [id]) });
    }

    if (req.method === 'DELETE') {
      await query('DELETE FROM posts WHERE id = $1', [Number(q.id)]);
      return send(res, 200, { ok: true });
    }

    throw httpError(405, 'Método não permitido');
  } catch (err) {
    fail(res, err);
  }
}
