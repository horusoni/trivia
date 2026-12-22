import { Router } from 'express';
import { collection } from '../db.js';
import { audit } from '../lib/audit.js';
import { HttpError, toJson } from '../lib/http.js';
import { orderSchema, parse, parseId } from '../lib/validate.js';

const duplicate = (error) => {
  if (error.code !== 11000) throw error;
  throw new HttpError(409, 'Este endereço já está em uso.', { code: 'DUPLICATE', fields: { slug: 'Já existe outro produto com este endereço.' } });
};

// CRUD ordenável compartilhado por produtos e áreas de atuação.
export function crudRouter({ name, label, schema, patchSchema }) {
  const router = Router();
  const store = () => collection(name);
  const missing = () => new HttpError(404, 'Registro não encontrado.');

  router.get('/', async (_req, res) => {
    const docs = await (await store()).find().sort({ displayOrder: 1, _id: 1 }).toArray();
    res.json({ items: docs.map(toJson) });
  });

  // Antes de "/:id", para "order" não ser lido como identificador.
  router.put('/order', async (req, res) => {
    const { ids } = parse(orderSchema, req.body);
    const items = await store();
    const objectIds = ids.map(parseId);
    const [found, total] = await Promise.all([items.countDocuments({ _id: { $in: objectIds } }), items.countDocuments()]);
    if (found !== ids.length || total !== ids.length) {
      throw new HttpError(409, 'A lista mudou enquanto você ordenava. Recarregue a página.');
    }
    await items.bulkWrite(objectIds.map((_id, displayOrder) => ({ updateOne: { filter: { _id }, update: { $set: { displayOrder } } } })));
    await audit(req, `${name}.reorder`, label);
    res.status(204).end();
  });

  router.get('/:id', async (req, res) => {
    const doc = await (await store()).findOne({ _id: parseId(req.params.id) });
    if (!doc) throw missing();
    res.json({ item: toJson(doc) });
  });

  router.post('/', async (req, res) => {
    const data = parse(schema, req.body);
    const items = await store();
    const [last] = await items.find({}, { projection: { displayOrder: 1 } }).sort({ displayOrder: -1 }).limit(1).toArray();
    const now = new Date();
    const doc = { ...data, displayOrder: (last?.displayOrder ?? -1) + 1, createdAt: now, updatedAt: now };
    await items.insertOne(doc).catch(duplicate);
    await audit(req, `${name}.create`, doc.name);
    res.status(201).json({ item: toJson(doc) });
  });

  const update = async (req, res, data, action) => {
    const doc = await (await store()).findOneAndUpdate(
      { _id: parseId(req.params.id) },
      { $set: { ...data, updatedAt: new Date() } },
      { returnDocument: 'after' },
    ).catch(duplicate);
    if (!doc) throw missing();
    await audit(req, `${name}.${action}`, doc.name);
    res.json({ item: toJson(doc) });
  };

  router.put('/:id', (req, res) => update(req, res, parse(schema, req.body), 'update'));

  router.patch('/:id', (req, res) => {
    const data = parse(patchSchema, req.body);
    const action = data.status ? (data.status === 'published' ? 'publish' : 'unpublish') : 'feature';
    return update(req, res, data, action);
  });

  router.delete('/:id', async (req, res) => {
    const doc = await (await store()).findOneAndDelete({ _id: parseId(req.params.id) });
    if (!doc) throw missing();
    await audit(req, `${name}.delete`, doc.name);
    res.status(204).end();
  });

  return router;
}
