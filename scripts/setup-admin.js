// Cria o primeiro administrador. Seguro para rodar de novo: se já houver um
// administrador, nada é alterado.
//
//   npm run admin:setup                  modo interativo
//   npm run admin:setup -- --bootstrap   usa ADMIN_BOOTSTRAP_* do .env
import { BOOTSTRAP_PLACEHOLDER } from '../server/config.js';
import { closeDb, getDb } from '../server/db.js';
import { createAdmin } from '../server/lib/admins.js';
import { generatePassword } from '../server/lib/password.js';
import { initDatabase } from '../server/lib/setup.js';
import { password as passwordSchema, username as usernameSchema } from '../server/lib/validate.js';
import { ask, askValid, choosePassword, confirm, run } from './terminal.js';

function bootstrapCredentials() {
  const { ADMIN_BOOTSTRAP_USER: user, ADMIN_BOOTSTRAP_PASSWORD: pass } = process.env;
  if (!pass || pass === BOOTSTRAP_PLACEHOLDER) {
    throw new Error('Troque ADMIN_BOOTSTRAP_PASSWORD no .env por uma senha temporária sua.');
  }
  const parsedUser = usernameSchema.safeParse(user);
  const parsedPass = passwordSchema.safeParse(pass);
  if (!parsedUser.success) throw new Error(`ADMIN_BOOTSTRAP_USER: ${parsedUser.error.issues[0].message}`);
  if (!parsedPass.success) throw new Error(`ADMIN_BOOTSTRAP_PASSWORD: ${parsedPass.error.issues[0].message}`);
  return { username: parsedUser.data, password: parsedPass.data, temporary: true };
}

await run(async () => {
  console.log('\nTRÍVIA | Configuração do administrador\n');
  const db = await getDb();
  await initDatabase(db);

  const total = await db.collection('admins').countDocuments();
  if (total) {
    console.log(`Já existe${total > 1 ? 'm' : ''} ${total} administrador${total > 1 ? 'es' : ''} em "${db.databaseName}". Nada foi alterado.`);
    console.log('Para recuperar o acesso: npm run admin:reset');
    console.log('Para criar outros administradores: painel > Usuários e segurança');
    return;
  }

  let account;
  let generated = false;
  if (process.argv.includes('--bootstrap')) {
    account = bootstrapCredentials();
  } else {
    const username = await askValid(() => ask('Nome de usuário:'), usernameSchema);
    const choice = await choosePassword(passwordSchema, generatePassword);
    generated = choice.generated;
    account = { username, password: choice.password, temporary: false };
    if (!(await confirm(`\nCriar o administrador "${username}" no banco "${db.databaseName}"?`))) {
      console.log('Cancelado. Nenhum administrador foi criado.');
      return;
    }
  }

  await createAdmin(account);
  console.log(`\nAdministrador "${account.username}" criado.`);
  if (generated) console.log(`Senha: ${account.password}\nGuarde-a agora em um gerenciador de senhas: ela não será exibida de novo.`);
  if (account.temporary) {
    console.log('A senha do .env é temporária: vale por 72 horas e terá de ser trocada no primeiro acesso.');
    console.log('Depois disso, apague ADMIN_BOOTSTRAP_PASSWORD do .env.');
  }
  console.log('Acesse o painel em /admin.');
}, closeDb);
