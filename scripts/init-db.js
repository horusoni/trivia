// Cria índices e conteúdo inicial. Pode rodar mais de uma vez sem sobrescrever
// nada. Com --produtos, inclui os três produtos iniciais como RASCUNHO.
import { closeDb, getDb } from '../server/db.js';
import { initDatabase } from '../server/lib/setup.js';

try {
  const db = await getDb();
  const created = await initDatabase(db, { products: process.argv.includes('--produtos') });
  console.log(`Banco "${db.databaseName}": índices verificados.`);
  console.log(created.length ? `Conteúdo inicial criado em: ${created.join(', ')}.` : 'O conteúdo já existia e não foi alterado.');
} catch (error) {
  console.error(`Não foi possível inicializar o banco: ${error.message}`);
  process.exitCode = 1;
} finally {
  await closeDb();
}
