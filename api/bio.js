import { send, fail, readBody, httpError } from './_lib/http.js';
import { requireAdmin } from './_lib/auth.js';
import { query } from './_lib/db.js';

const DEFAULT_BIO = {
  text:
    'Sumasu (澄ます) é um verbo japonês que fala sobre deixar algo límpido, aquietar, apurar os ouvidos. ' +
    'Este é um espaço para escrever com calma e pensar com clareza.\n\n' +
    'Sumaseba é um sussurro aleatório: um jeito de encontrar um texto sem saber qual vai ser.\n\n' +
    '(Edite este texto no painel de administração, em Bio.)',
};

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { rows } = await query(`SELECT value, updated_at FROM settings WHERE key = 'bio'`);
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
      return send(res, 200, { bio: rows[0]?.value || DEFAULT_BIO, updated_at: rows[0]?.updated_at || null });
    }
    if (req.method === 'PUT') {
      requireAdmin(req);
      const body = await readBody(req);
      const value = { text: String(body.text || '').slice(0, 50_000) };
      await query(
        `INSERT INTO settings (key, value, updated_at) VALUES ('bio', $1, now())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [JSON.stringify(value)]
      );
      return send(res, 200, { bio: value });
    }
    throw httpError(405, 'Método não permitido');
  } catch (err) {
    fail(res, err);
  }
}
