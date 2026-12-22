import { MongoClient } from 'mongodb';
import { attachDatabasePool } from '@vercel/functions';
import { config } from './config.js';

// Uma única conexão por instância. A promessa fica em globalThis para que
// invocações seguidas da mesma função reutilizem o pool.
const cache = (globalThis.__triviaMongo ??= { client: null, promise: null });

export async function getDb() {
  if (!cache.promise) {
    const client = new MongoClient(config.mongoUri, {
      appName: 'trivia',
      maxPoolSize: 10,
      maxIdleTimeMS: 30_000,
      serverSelectionTimeoutMS: 6_000,
      connectTimeoutMS: 6_000,
    });
    if (config.onVercel) attachDatabasePool(client);
    cache.client = client;
    cache.promise = client.connect().catch((error) => {
      // Sem isto, uma falha momentânea ficaria em cache até a função reciclar.
      cache.promise = null;
      cache.client = null;
      client.close().catch(() => {});
      throw error;
    });
  }
  const client = await cache.promise;
  return client.db(config.mongoDbName);
}

export async function collection(name) {
  return (await getDb()).collection(name);
}

export async function closeDb() {
  const { client } = cache;
  cache.promise = null;
  cache.client = null;
  await client?.close();
}

export const isDbError = (error) => /^Mongo.*Error$/.test(error?.name || '') && error.code !== 11000;
