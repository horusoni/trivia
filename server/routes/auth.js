import { Router } from 'express';
import { collection } from '../db.js';
import { setPassword, usernameKey } from '../lib/admins.js';
import { audit } from '../lib/audit.js';
import { HttpError } from '../lib/http.js';
import { verifyPassword } from '../lib/password.js';
import { clearAttempts, registerAttempt } from '../lib/rateLimit.js';
import { createSession, csrfToken, destroySession, readToken } from '../lib/session.js';
import { changePasswordSchema, loginSchema, parse } from '../lib/validate.js';
import { requireSession } from '../middleware/auth.js';

const describe = (admin, token) => ({
  user: { id: String(admin._id), username: admin.username, mustChangePassword: Boolean(admin.mustChangePassword) },
  csrfToken: csrfToken(token),
});

// Reconfirma a senha de quem já está logado antes de uma ação sensível.
export async function confirmPassword(req, password) {
  const key = `confirmar:${req.admin.usernameKey}`;
  await registerAttempt(req.ip, key);
  if (!(await verifyPassword(password, req.admin.passwordHash))) {
    throw new HttpError(422, 'A senha atual não confere.', { code: 'VALIDATION', fields: { currentPassword: 'Senha incorreta.' } });
  }
  await clearAttempts(req.ip, key);
}

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const input = parse(loginSchema, req.body);
  const key = usernameKey(input.username);
  await registerAttempt(req.ip, key);

  const admins = await collection('admins');
  const admin = await admins.findOne({ usernameKey: key });
  if (!(await verifyPassword(input.password, admin?.passwordHash))) {
    await audit(req, 'auth.failed', key, null);
    throw new HttpError(401, 'Usuário ou senha incorretos.', { code: 'CREDENTIALS' });
  }
  if (admin.mustChangePassword && admin.temporaryExpiresAt && admin.temporaryExpiresAt <= new Date()) {
    throw new HttpError(403, 'Esta senha temporária expirou. Gere outra com "npm run admin:reset" ou peça a outro administrador.', { code: 'TEMPORARY_EXPIRED' });
  }

  await clearAttempts(req.ip, key);
  await destroySession(res, readToken(req));
  const token = await createSession(req, res, admin._id);
  await admins.updateOne({ _id: admin._id }, { $set: { lastLoginAt: new Date() } });
  await audit(req, 'auth.login', admin.username, admin);
  res.json(describe(admin, token));
});

authRouter.get('/session', requireSession, (req, res) => res.json(describe(req.admin, req.token)));

authRouter.post('/logout', requireSession, async (req, res) => {
  await destroySession(res, req.token);
  await audit(req, 'auth.logout', req.admin.username);
  res.status(204).end();
});

authRouter.post('/password', requireSession, async (req, res) => {
  const input = parse(changePasswordSchema, req.body);
  await confirmPassword(req, input.currentPassword);
  if (input.newPassword === input.currentPassword) {
    throw new HttpError(422, 'A nova senha precisa ser diferente da atual.', { code: 'VALIDATION', fields: { newPassword: 'Escolha uma senha diferente.' } });
  }
  await setPassword(req.admin._id, input.newPassword);
  const token = await createSession(req, res, req.admin._id);
  await audit(req, 'auth.password', req.admin.username);
  res.json(describe({ ...req.admin, mustChangePassword: false }, token));
});
