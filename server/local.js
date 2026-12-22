// Execução fora da Vercel: "npm run dev" (com Vite) ou "npm start" (dist/).
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import express from 'express';
import { config } from './config.js';
import { closeDb } from './db.js';

const dev = process.argv.includes('--dev');
if (dev) process.env.TRIVIA_DEV = '1';
else if (!existsSync('dist/manifest.json')) {
  console.error('Build não encontrado. Rode "npm run build" antes de "npm start".');
  process.exit(1);
}

const { default: app } = await import('./app.js');
const server = createServer();
const root = express();
root.disable('x-powered-by');

if (dev) {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } });
  root.use(vite.middlewares);
} else {
  root.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y', index: false }));
  root.use(express.static('dist', { index: false }));
}
root.use(app);

server.on('request', root);
server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `A porta ${config.port} já está em uso. Altere PORT no .env.` : error);
  process.exit(1);
});
server.listen(config.port, () => {
  console.log(`\n  TRÍVIA   http://localhost:${config.port}\n  Painel   http://localhost:${config.port}/admin\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => { await closeDb(); process.exit(0); });
}
