// Recuperação de acesso. Exige a conexão do banco (.env), ou seja, só quem
// administra a infraestrutura consegue usar.
import { closeDb, getDb } from '../server/db.js';
import { setPassword, usernameKey } from '../server/lib/admins.js';
import { generatePassword } from '../server/lib/password.js';
import { password as passwordSchema } from '../server/lib/validate.js';
import { ask, choosePassword, confirm, run } from './terminal.js';

await run(async () => {
  console.log('\nTRÍVIA | Redefinição de senha\n');
  const db = await getDb();
  const admins = await db.collection('admins').find({}, { projection: { username: 1 } }).sort({ createdAt: 1 }).toArray();
  if (!admins.length) {
    console.log('Nenhum administrador cadastrado. Rode: npm run admin:setup');
    return;
  }
  console.log(`Administradores: ${admins.map((a) => a.username).join(', ')}`);
  const key = usernameKey(await ask('Usuário que terá a senha redefinida:'));
  const admin = await db.collection('admins').findOne({ usernameKey: key });
  if (!admin) throw new Error('usuário não encontrado.');

  const { password, generated } = await choosePassword(passwordSchema, generatePassword);
  if (!(await confirm(`\nRedefinir a senha de "${admin.username}" e encerrar as sessões abertas?`))) {
    console.log('Cancelado. Nada foi alterado.');
    return;
  }
  // Senha gerada aqui passou pela tela: vale só para o próximo acesso.
  await setPassword(admin._id, password, { temporary: generated });
  await db.collection('login_attempts').deleteMany({ _id: { $gte: `user:${key}|`, $lt: `user:${key}}` } });
  await db.collection('audit_logs').insertOne({ action: 'admins.reset', target: admin.username, adminId: null, username: 'terminal', ip: null, createdAt: new Date() });
  console.log('\nSenha redefinida.');
  if (generated) console.log(`Senha temporária (72 horas): ${password}\nEla terá de ser trocada no próximo acesso.`);
}, closeDb);
