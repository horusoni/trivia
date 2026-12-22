import { z } from 'zod';
import { ObjectId } from 'mongodb';
import { CONTENT_GROUPS, SETTINGS_GROUPS } from '../../shared/fields.js';
import { ICONS } from '../../shared/icons.js';
import { HttpError } from './http.js';

const isHttpUrl = (value) => {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
};
const MEDIA_PATH = /^\/media\/[a-f0-9]{64}\.(png|jpg|webp|avif|svg|ico)$/;

const str = (max, required) => {
  const base = z.string('Informe um texto.').trim().max(max, `Use no máximo ${max} caracteres.`);
  return required ? base.min(1, 'Campo obrigatório.') : base;
};
const url = (max = 500) => str(max).refine((v) => !v || isHttpUrl(v), 'Informe um endereço completo, começando com https://.');
const image = () => str(500).refine(
  (v) => !v || MEDIA_PATH.test(v) || (v.startsWith('https://') && isHttpUrl(v)),
  'Envie uma imagem ou informe um endereço https://.',
);

const FIELD_TYPES = {
  text: (f) => str(f.max, f.required),
  textarea: (f) => str(f.max, f.required),
  url: (f) => url(f.max),
  image,
  email: (f) => str(f.max).refine((v) => !v || z.email().safeParse(v).success, 'Informe um e-mail válido.'),
  phone: (f) => str(f.max, f.required).transform((v) => v.replace(/\D/g, ''))
    .refine((v) => v.length >= 10 && v.length <= 15, 'Informe o número com código do país e DDD.'),
};

// Objetos estritos: chaves desconhecidas (inclusive operadores "$...") são
// recusadas, e todo valor é obrigatoriamente texto.
const groupsSchema = (groups) => z.strictObject(Object.fromEntries(groups.map((g) => [
  g.key,
  z.strictObject(Object.fromEntries(g.fields.map((f) => [f.key, FIELD_TYPES[f.type](f)]))).optional(),
]))).refine((v) => Object.values(v).some(Boolean), 'Nada para salvar.');

export const contentSchema = groupsSchema(CONTENT_GROUPS);
export const settingsSchema = groupsSchema(SETTINGS_GROUPS);

const status = z.enum(['draft', 'published'], 'Situação inválida.');

export const productSchema = z.strictObject({
  name: str(80, true),
  slug: str(80, true).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífens.'),
  logo: image(),
  coverImage: image(),
  shortDescription: str(220, true),
  fullDescription: str(6000, true),
  segment: str(80, true),
  features: z.array(str(140, true)).max(40, 'Use no máximo 40 recursos.'),
  websiteUrl: url(),
  ctaText: str(40, true),
  status,
  featured: z.boolean(),
  seo: z.strictObject({ title: str(70), description: str(180) }),
});
export const productPatchSchema = z.strictObject({ status: status.optional(), featured: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Nada para alterar.');

export const serviceSchema = z.strictObject({
  name: str(80, true),
  description: str(400, true),
  icon: z.enum(Object.keys(ICONS), 'Ícone inválido.'),
  image: image(),
  status,
});
export const servicePatchSchema = z.strictObject({ status });

const objectId = z.string().regex(/^[a-f0-9]{24}$/, 'Identificador inválido.');
export const orderSchema = z.strictObject({ ids: z.array(objectId).min(1).max(1000) })
  .refine((v) => new Set(v.ids).size === v.ids.length, 'Há itens repetidos na ordenação.');

export const username = str(40, true).min(3, 'Use pelo menos 3 caracteres.')
  .regex(/^[a-zA-Z0-9._@-]+$/, 'Use letras, números, ponto, hífen, sublinhado ou @.');
// O bcrypt ignora tudo depois de 72 bytes, por isso o teto.
export const password = z.string('Informe a senha.').min(12, 'Use pelo menos 12 caracteres.')
  .refine((v) => Buffer.byteLength(v) <= 72, 'A senha é longa demais (máximo de 72 bytes).')
  .refine((v) => new Set(v).size >= 6, 'Use uma senha menos repetitiva.');

const anyPassword = z.string('Informe a senha.').min(1, 'Informe a senha.').max(200);
export const loginSchema = z.strictObject({ username: z.string('Informe o usuário.').min(1, 'Informe o usuário.').max(80), password: anyPassword });
export const changePasswordSchema = z.strictObject({ currentPassword: anyPassword, newPassword: password });
export const newAdminSchema = z.strictObject({ username, currentPassword: anyPassword });
export const confirmSchema = z.strictObject({ currentPassword: anyPassword });

export function parse(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  const fields = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.') || '_';
    fields[path] ??= issue.code === 'unrecognized_keys' ? 'Campo não reconhecido.' : issue.message;
  }
  throw new HttpError(422, fields._ || 'Revise os campos destacados.', { code: 'VALIDATION', fields });
}

export function parseId(value) {
  if (!objectId.safeParse(value).success) throw new HttpError(404, 'Registro não encontrado.');
  return new ObjectId(value);
}
