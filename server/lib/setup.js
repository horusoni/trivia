import { CONTENT_GROUPS, SETTINGS_GROUPS, defaultsOf } from '../../shared/fields.js';
import { SEED_PRODUCTS, SEED_SERVICES } from './seed.js';

const YEAR = 60 * 60 * 24 * 365;
const INDEXES = {
  admins: [[{ usernameKey: 1 }, { unique: true }]],
  products: [[{ slug: 1 }, { unique: true }], [{ status: 1, displayOrder: 1 }], [{ displayOrder: 1 }]],
  services: [[{ status: 1, displayOrder: 1 }], [{ displayOrder: 1 }]],
  audit_logs: [[{ createdAt: -1 }, { expireAfterSeconds: YEAR }]],
  sessions: [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }], [{ adminId: 1 }]],
  login_attempts: [[{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
};

export async function ensureIndexes(db) {
  for (const [name, list] of Object.entries(INDEXES)) {
    for (const [keys, options = {}] of list) await db.collection(name).createIndex(keys, options);
  }
}

// Só insere o que ainda não existe: pode rodar quantas vezes for preciso sem
// sobrescrever nada editado no painel.
export async function initDatabase(db, { products = false } = {}) {
  await ensureIndexes(db);
  const now = new Date();
  const created = [];

  for (const [name, groups] of [['site_content', CONTENT_GROUPS], ['site_settings', SETTINGS_GROUPS]]) {
    const result = await db.collection(name).updateOne(
      { _id: 'main' },
      { $setOnInsert: { ...defaultsOf(groups), createdAt: now, updatedAt: now } },
      { upsert: true },
    );
    if (result.upsertedCount) created.push(name);
  }

  // "seeds" registra o que já foi semeado: se a equipe apagar tudo depois, o
  // conteúdo inicial não volta sozinho.
  const { seeds = {} } = (await db.collection('site_settings').findOne({ _id: 'main' }, { projection: { seeds: 1 } })) || {};
  const seedOnce = async (name, docs) => {
    if (seeds[name] || (await db.collection(name).countDocuments({}, { limit: 1 }))) return;
    await db.collection(name).insertMany(docs.map((doc, i) => ({ ...doc, displayOrder: i, createdAt: now, updatedAt: now })));
    await db.collection('site_settings').updateOne({ _id: 'main' }, { $set: { [`seeds.${name}`]: now } });
    created.push(name);
  };
  await seedOnce('services', SEED_SERVICES);
  if (products) await seedOnce('products', SEED_PRODUCTS);
  return created;
}
