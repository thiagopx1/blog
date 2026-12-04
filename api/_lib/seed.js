// Carga única dos primeiros textos do blog. Roda uma vez por banco:
// a chave em `settings` garante que, se um post for apagado depois, ele não volta.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SEED_KEY = 'seed:primeiros-textos-v1';

function slugify(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function seedInitialPosts(pool) {
  const claim = await pool.query(
    `INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING RETURNING key`,
    [SEED_KEY, JSON.stringify({ at: new Date().toISOString() })]
  );
  if (!claim.rows.length) return; // já foi feito
  const posts = require('./seed-posts.json');
  try {
    for (const post of posts) {
      const { rows } = await pool.query(
        `INSERT INTO posts (slug, title, excerpt, blocks, status, published_at)
         VALUES ($1, $2, $3, $4, 'published', $5)
         ON CONFLICT (slug) DO NOTHING RETURNING id`,
        [post.slug, post.title, post.excerpt, JSON.stringify(post.blocks), post.published_at]
      );
      if (!rows.length) continue;
      let pos = 0;
      for (const name of post.tags) {
        const t = await pool.query(
          `INSERT INTO tags (name, slug) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id`,
          [name, slugify(name)]
        );
        await pool.query(`INSERT INTO post_tags (post_id, tag_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`, [rows[0].id, t.rows[0].id, pos++]);
      }
    }
  } catch (err) {
    await pool.query('DELETE FROM settings WHERE key = $1', [SEED_KEY]); // tenta de novo na próxima
    throw err;
  }
}
