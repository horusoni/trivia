import { collection } from '../db.js';
import { HttpError } from './http.js';

const WINDOW = 15 * 60 * 1000;
const LIMITS = { ip: 25, user: 6 };

// No banco, e não em memória: cada invocação serverless pode cair em uma
// instância diferente.
async function hit(attempts, key, limit) {
  const now = new Date();
  const active = { $gt: ['$expiresAt', now] };
  const update = [{
    $set: {
      count: { $cond: [active, { $add: ['$count', 1] }, 1] },
      expiresAt: { $cond: [active, '$expiresAt', new Date(+now + WINDOW)] },
    },
  }];
  const run = () => attempts.findOneAndUpdate({ _id: key }, update, { upsert: true, returnDocument: 'after' });
  const doc = await run().catch((error) => (error.code === 11000 ? run() : Promise.reject(error)));
  if (doc.count > limit) {
    const retryAfter = Math.max(1, Math.ceil((doc.expiresAt - now) / 1000));
    throw new HttpError(429, `Muitas tentativas. Aguarde ${Math.ceil(retryAfter / 60)} min e tente de novo.`, { code: 'RATE_LIMIT', retryAfter });
  }
}

const userKey = (ip, user) => `user:${user}|${ip}`;

// Conta a tentativa ANTES de conferir a senha, para que requisições paralelas
// não escapem do limite.
export async function registerAttempt(ip, user) {
  const attempts = await collection('login_attempts');
  await hit(attempts, `ip:${ip}`, LIMITS.ip);
  await hit(attempts, userKey(ip, user), LIMITS.user);
}

export async function clearAttempts(ip, user) {
  const attempts = await collection('login_attempts');
  await attempts.deleteOne({ _id: userKey(ip, user) });
  await attempts.updateOne({ _id: `ip:${ip}`, count: { $gt: 0 } }, { $inc: { count: -1 } });
}
