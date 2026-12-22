import { Router } from 'express';
import { CONTENT_GROUPS, SETTINGS_GROUPS, defaultsOf } from '../../shared/fields.js';
import { collection } from '../db.js';
import { createAdmin, resetToTemporary } from '../lib/admins.js';
import { audit } from '../lib/audit.js';
import { HttpError, toJson } from '../lib/http.js';
import { generatePassword } from '../lib/password.js';
import {
  confirmSchema, contentSchema, newAdminSchema, parse, parseId, productPatchSchema, productSchema,
  servicePatchSchema, serviceSchema, settingsSchema,
} from '../lib/validate.js';
import { requireFinalPassword, requireSession } from '../middleware/auth.js';
import { authRouter, confirmPassword } from './auth.js';
import { crudRouter } from './crud.js';
import { mediaUploadRouter } from './media.js';

export const adminRouter = Router();

adminRouter.use('/auth', authRouter);

// Tudo abaixo exige sessão válida e senha definitiva, verificadas no servidor.
adminRouter.use(requireSession, requireFinalPassword);

adminRouter.use('/products', crudRouter({ name: 'products', label: 'Catálogo', schema: productSchema, patchSchema: productPatchSchema }));
adminRouter.use('/services', crudRouter({ name: 'services', label: 'Áreas de atuação', schema: serviceSchema, patchSchema: servicePatchSchema }));
adminRouter.use('/media', mediaUploadRouter);

const publicLog = ({ _id, action, target, username, createdAt }) => ({ id: String(_id), action, target, username, createdAt });

adminRouter.get('/dashboard', async (_req, res) => {
  const [products, services, logs] = await Promise.all([collection('products'), collection('services'), collection('audit_logs')]);
  const [total, published, areas, areasPublished, updates] = await Promise.all([
    products.countDocuments(),
    products.countDocuments({ status: 'published' }),
    services.countDocuments(),
    services.countDocuments({ status: 'published' }),
    logs.find({ action: { $not: /^(auth|admins)\./ } }).sort({ createdAt: -1 }).limit(8).toArray(),
  ]);
  res.json({ products: { total, published, draft: total - published }, services: { total: areas, published: areasPublished }, updates: updates.map(publicLog) });
});

// Documentos únicos, editados por grupo (content e settings).
function documentRoutes(path, name, groups, schema) {
  adminRouter.get(path, async (_req, res) => {
    const doc = (await (await collection(name)).findOne({ _id: 'main' })) || {};
    const defaults = defaultsOf(groups);
    const data = Object.fromEntries(groups.map((g) => [g.key, { ...defaults[g.key], ...doc[g.key] }]));
    res.json({ data, updatedAt: doc.updatedAt ?? null });
  });
  adminRouter.put(path, async (req, res) => {
    const data = parse(schema, req.body);
    const now = new Date();
    await (await collection(name)).updateOne(
      { _id: 'main' },
      { $set: { ...data, updatedAt: now }, $setOnInsert: { createdAt: now } },
      { upsert: true },
    );
    const changed = groups.filter((g) => data[g.key]).map((g) => g.label).join(', ');
    await audit(req, `${name}.update`, changed);
    res.json({ data, updatedAt: now });
  });
}
documentRoutes('/content', 'site_content', CONTENT_GROUPS, contentSchema);
documentRoutes('/settings', 'site_settings', SETTINGS_GROUPS, settingsSchema);

adminRouter.get('/audit', async (_req, res) => {
  const logs = await (await collection('audit_logs')).find().sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ items: logs.map(publicLog) });
});

adminRouter.get('/users', async (_req, res) => {
  const docs = await (await collection('admins'))
    .find({}, { projection: { username: 1, mustChangePassword: 1, lastLoginAt: 1, createdAt: 1 } }).sort({ createdAt: 1 }).toArray();
  res.json({ items: docs.map(toJson) });
});

adminRouter.post('/users', async (req, res) => {
  const input = parse(newAdminSchema, req.body);
  await confirmPassword(req, input.currentPassword);
  const temporaryPassword = generatePassword();
  const id = await createAdmin({ username: input.username, password: temporaryPassword, temporary: true });
  await audit(req, 'admins.create', input.username);
  res.status(201).json({ item: { id: String(id), username: input.username }, temporaryPassword });
});

async function otherAdmin(req) {
  const _id = parseId(req.params.id);
  if (_id.equals(req.admin._id)) throw new HttpError(409, 'Esta ação não vale para a sua própria conta.');
  const admin = await (await collection('admins')).findOne({ _id });
  if (!admin) throw new HttpError(404, 'Administrador não encontrado.');
  await confirmPassword(req, parse(confirmSchema, req.body).currentPassword);
  return admin;
}

adminRouter.post('/users/:id/reset', async (req, res) => {
  const admin = await otherAdmin(req);
  const temporaryPassword = await resetToTemporary(admin._id);
  await audit(req, 'admins.reset', admin.username);
  res.json({ temporaryPassword });
});

adminRouter.post('/users/:id/delete', async (req, res) => {
  const admin = await otherAdmin(req);
  await (await collection('admins')).deleteOne({ _id: admin._id });
  await (await collection('sessions')).deleteMany({ adminId: admin._id });
  await audit(req, 'admins.delete', admin.username);
  res.status(204).end();
});

adminRouter.use((_req, _res) => { throw new HttpError(404, 'Rota não encontrada.'); });
