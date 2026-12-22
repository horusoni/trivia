// Entrada interativa compartilhada pelos scripts, com digitação oculta.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

let muted = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!muted) process.stdout.write(chunk, encoding);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });

// Fila própria: com entrada redirecionada, as linhas podem chegar antes da pergunta.
const lines = [];
const waiting = [];
let closed = false;
rl.on('line', (line) => (waiting.length ? waiting.shift().resolve(line) : lines.push(line)));
rl.on('close', () => { closed = true; waiting.splice(0).forEach((w) => w.reject(new Error('Operação cancelada.'))); });
rl.on('SIGINT', () => { process.stdout.write('\n'); rl.close(); });

const nextLine = () => {
  if (lines.length) return Promise.resolve(lines.shift());
  if (closed) return Promise.reject(new Error('Operação cancelada.'));
  return new Promise((resolve, reject) => { waiting.push({ resolve, reject }); });
};

export async function ask(question) {
  process.stdout.write(`${question} `);
  return (await nextLine()).trim();
}

export async function askSecret(question) {
  process.stdout.write(`${question} `);
  muted = true;
  try { return await nextLine(); } finally { muted = false; process.stdout.write('\n'); }
}

export async function confirm(question) {
  return /^s(im)?$/i.test(await ask(`${question} (s/N)`));
}

export async function askValid(read, schema) {
  for (;;) {
    const result = schema.safeParse(await read());
    if (result.success) return result.data;
    console.log(`  ${result.error.issues[0].message}`);
  }
}

// Devolve { password, generated }.
export async function choosePassword(schema, generate) {
  console.log('\n  1) Digitar uma senha\n  2) Gerar uma senha forte');
  for (;;) {
    const option = await ask('Opção:');
    if (option === '2') return { password: generate(), generated: true };
    if (option !== '1') continue;
    const password = await askValid(() => askSecret('Senha (mínimo de 12 caracteres):'), schema);
    if ((await askSecret('Confirme a senha:')) === password) return { password, generated: false };
    console.log('  As senhas não conferem. Escolha de novo.');
  }
}

export async function run(main, closeDb) {
  try {
    await main();
  } catch (error) {
    const hint = /^Mongo/.test(error.name) ? '\nConfira MONGODB_URI e se o seu IP está liberado em Network Access, no Atlas.' : '';
    console.error(`\nNão foi possível concluir: ${error.message}${hint}`);
    process.exitCode = 1;
  } finally {
    rl.close();
    await closeDb();
  }
}
