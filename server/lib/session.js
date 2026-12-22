import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { collection } from '../db.js';

const ABSOLUTE = 12 * 60 * 60 * 1000;
const IDLE = 2 * 60 * 60 * 1000;
const TOUCH = 5 * 60 * 1000;

const hmac = (scope, value) => createHmac('sha256', config.sessionSecret).update(`${scope}:${value}`).digest('base64url');
// O banco guarda só o HMAC do token: quem ler a coleção não consegue se passar
// por uma sessão ativa.
const sessionId = (token) => hmac('session', token);
export const csrfToken = (token) => hmac('csrf', token);

export function csrfMatches(token, received) {
  const expected = Buffer.from(csrfToken(token));
  const actual = Buffer.from(String(received || ''));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const cookieName = () => (config.isProduction ? '__Host-trivia_session' : 'trivia_session');
const cookieOptions = () => ({ httpOnly: true, secure: config.isProduction, sameSite: 'strict', path: '/' });

export function readToken(req) {
  const name = `${cookieName()}=`;
  const part = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name));
  const token = part?.slice(name.length);
  return token && /^[\w-]{43}$/.test(token) ? token : null;
}

export async function createSession(req, res, adminId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  await (await collection('sessions')).insertOne({
    _id: sessionId(token), adminId,
    createdAt: new Date(now), lastSeenAt: new Date(now),
    absoluteExpiresAt: new Date(now + ABSOLUTE), expiresAt: new Date(now + IDLE),
  });
  res.cookie(cookieName(), token, { ...cookieOptions(), maxAge: ABSOLUTE });
  return token;
}

export async function loadSession(token) {
  const sessions = await collection('sessions');
  const _id = sessionId(token);
  const now = Date.now();
  // O índice TTL remove as vencidas com atraso; a consulta não depende dele.
  const session = await sessions.findOne({ _id, expiresAt: { $gt: new Date(now) } });
  if (!session || session.absoluteExpiresAt <= now) return null;
  if (now - session.lastSeenAt > TOUCH) {
    await sessions.updateOne({ _id }, {
      $set: { lastSeenAt: new Date(now), expiresAt: new Date(Math.min(now + IDLE, +session.absoluteExpiresAt)) },
    });
  }
  return session;
}

export async function destroySession(res, token) {
  if (token) await (await collection('sessions')).deleteOne({ _id: sessionId(token) });
  res.clearCookie(cookieName(), cookieOptions());
}
