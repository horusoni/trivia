import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

const COST = 12;
export const hashPassword = (password) => bcrypt.hash(password, COST);

let dummy;
// Compara sempre contra algum hash, para que o tempo de resposta não revele
// se o usuário existe.
export async function verifyPassword(password, hash) {
  dummy ??= await bcrypt.hash('usuario-inexistente', COST);
  const ok = await bcrypt.compare(password, hash || dummy);
  return Boolean(hash) && ok;
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%*-_=+';
export function generatePassword(length = 20) {
  for (;;) {
    const value = Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    if (/[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value) && /[^a-zA-Z0-9]/.test(value)) return value;
  }
}
