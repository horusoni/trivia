import { collection } from '../db.js';
import { HttpError } from '../lib/http.js';
import { csrfMatches, loadSession, readToken } from '../lib/session.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

// Recusa escrita vinda de outra origem, inclusive no login.
export function sameOrigin(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  const origin = req.get('origin');
  let ok = !origin;
  if (origin) { try { ok = new URL(origin).host === req.get('host'); } catch { ok = false; } }
  if (!ok || req.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, 'Origem não autorizada.', { code: 'ORIGIN' });
  next();
}

export async function requireSession(req, _res, next) {
  const token = readToken(req);
  const session = token && await loadSession(token);
  const admin = session && await (await collection('admins')).findOne({ _id: session.adminId });
  if (!admin) throw new HttpError(401, 'Sua sessão expirou. Entre novamente.', { code: 'UNAUTHENTICATED' });
  if (!SAFE.has(req.method) && !csrfMatches(token, req.get('x-csrf-token'))) {
    throw new HttpError(403, 'Não foi possível validar a requisição. Recarregue a página.', { code: 'CSRF' });
  }
  req.token = token;
  req.admin = admin;
  next();
}

export function requireFinalPassword(req, _res, next) {
  if (req.admin.mustChangePassword) {
    throw new HttpError(403, 'Defina uma nova senha para continuar.', { code: 'PASSWORD_CHANGE_REQUIRED' });
  }
  next();
}
