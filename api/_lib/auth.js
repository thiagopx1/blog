import crypto from 'node:crypto';
import { httpError } from './http.js';

const COOKIE = 'sumasu_admin';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 dias

function secret() {
  const base =
    process.env.SESSION_SECRET ||
    (process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD || '') +
      '|' + (process.env.DATABASE_URL || process.env.POSTGRES_URL || '');
  if (!base || base === '|') throw httpError(500, 'Admin não configurado');
  return crypto.createHash('sha256').update('sumasu-session:' + base).digest();
}

export function adminConfigured() {
  return Boolean(process.env.ADMIN_USER && (process.env.ADMIN_PASSWORD_HASH || process.env.ADMIN_PASSWORD));
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// Formato: scrypt$N$r$p$salt(hex)$hash(hex)
export function hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
  const N = 16384, r = 8, p = 1;
  const hash = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 32, { N, r, p, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${r}$${p}$${saltHex}$${hash.toString('hex')}`;
}

function verifyPassword(password) {
  const stored = process.env.ADMIN_PASSWORD_HASH;
  if (stored) {
    const parts = stored.trim().split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, N, r, p, salt, hex] = parts;
    const hash = crypto.scryptSync(password, Buffer.from(salt, 'hex'), hex.length / 2, {
      N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
    });
    return crypto.timingSafeEqual(hash, Buffer.from(hex, 'hex'));
  }
  if (process.env.ADMIN_PASSWORD) return safeEqual(password, process.env.ADMIN_PASSWORD);
  return false;
}

export function checkCredentials(user, password) {
  if (!adminConfigured()) return false;
  const userOk = safeEqual(String(user || '').trim(), process.env.ADMIN_USER.trim());
  const passOk = verifyPassword(String(password || ''));
  return userOk && passOk;
}

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (!safeEqual(mac, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  const h = req.headers.cookie || '';
  for (const part of h.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function isSecure(req) {
  return (req.headers['x-forwarded-proto'] || '').includes('https');
}

export function setSession(req, res) {
  const token = sign({ u: process.env.ADMIN_USER, exp: Math.floor(Date.now() / 1000) + MAX_AGE });
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${isSecure(req) ? '; Secure' : ''}`);
}

export function clearSession(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure(req) ? '; Secure' : ''}`);
}

export function isAdmin(req) {
  if (!adminConfigured()) return false;
  return Boolean(verify(parseCookies(req)[COOKIE]));
}

export function requireAdmin(req) {
  if (!isAdmin(req)) throw httpError(401, 'Não autorizado');
  // Proteção simples contra CSRF: escrita só a partir do mesmo site.
  if (req.method !== 'GET') {
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (origin && host && new URL(origin).host !== host) throw httpError(403, 'Origem inválida');
  }
}

export function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
}
