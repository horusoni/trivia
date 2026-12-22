import { collection } from '../db.js';
import { HttpError } from './http.js';
import { generatePassword, hashPassword } from './password.js';

const TEMP_TTL = 72 * 60 * 60 * 1000;
export const usernameKey = (name) => String(name).trim().toLowerCase();

const credentials = async (password, temporary) => ({
  passwordHash: await hashPassword(password),
  mustChangePassword: temporary,
  temporaryExpiresAt: temporary ? new Date(Date.now() + TEMP_TTL) : null,
  passwordChangedAt: new Date(),
});

export async function createAdmin({ username, password, temporary }) {
  const admins = await collection('admins');
  const now = new Date();
  try {
    const { insertedId } = await admins.insertOne({
      username, usernameKey: usernameKey(username), ...(await credentials(password, temporary)),
      createdAt: now, updatedAt: now, lastLoginAt: null,
    });
    return insertedId;
  } catch (error) {
    if (error.code === 11000) {
      throw new HttpError(409, 'Já existe um administrador com esse usuário.', { fields: { username: 'Usuário já cadastrado.' } });
    }
    throw error;
  }
}

// Trocar a senha encerra todas as sessões abertas da conta.
export async function setPassword(adminId, password, { temporary = false } = {}) {
  const admins = await collection('admins');
  const { matchedCount } = await admins.updateOne(
    { _id: adminId },
    { $set: { ...(await credentials(password, temporary)), updatedAt: new Date() } },
  );
  if (!matchedCount) throw new HttpError(404, 'Administrador não encontrado.');
  await (await collection('sessions')).deleteMany({ adminId });
}

export async function resetToTemporary(adminId) {
  const password = generatePassword();
  await setPassword(adminId, password, { temporary: true });
  return password;
}
