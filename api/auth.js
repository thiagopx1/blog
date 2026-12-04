import { send, fail, readBody, httpError } from './_lib/http.js';
import { adminConfigured, checkCredentials, setSession, clearSession, isAdmin, clientIp } from './_lib/auth.js';
import { query } from './_lib/db.js';

const WINDOW_MIN = 15;
const MAX_FAILS = 8;

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      return send(res, 200, { admin: isAdmin(req), configured: adminConfigured() });
    }
    if (req.method !== 'POST') throw httpError(405, 'Método não permitido');
    const body = await readBody(req);

    if (body.action === 'logout') {
      clearSession(req, res);
      return send(res, 200, { ok: true });
    }

    if (!adminConfigured()) throw httpError(503, 'Login do admin ainda não configurado na Vercel');

    const ip = clientIp(req);
    const { rows } = await query(
      `SELECT count(*)::int AS n FROM login_attempts WHERE ip = $1 AND at > now() - interval '${WINDOW_MIN} minutes'`,
      [ip]
    );
    if (rows[0].n >= MAX_FAILS) throw httpError(429, 'Muitas tentativas. Aguarde alguns minutos.');

    if (!checkCredentials(body.user, body.password)) {
      await query('INSERT INTO login_attempts (ip) VALUES ($1)', [ip]);
      await new Promise((r) => setTimeout(r, 600));
      throw httpError(401, 'Usuário ou senha incorretos');
    }
    await query(`DELETE FROM login_attempts WHERE ip = $1 OR at < now() - interval '1 day'`, [ip]);
    setSession(req, res);
    return send(res, 200, { ok: true });
  } catch (err) {
    fail(res, err);
  }
}
