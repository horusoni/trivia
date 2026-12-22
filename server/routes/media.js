import { createHash } from 'node:crypto';
import express, { Router } from 'express';
import { Binary } from 'mongodb';
import { collection } from '../db.js';
import { audit } from '../lib/audit.js';
import { HttpError } from '../lib/http.js';

// A Vercel limita o corpo da requisição a 4,5 MB e não tem disco persistente:
// as imagens ficam no Atlas e são servidas com cache permanente na CDN.
const MAX = '4mb';
const TYPES = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', svg: 'image/svg+xml' };

// Identifica pelo conteúdo; o Content-Type enviado pelo navegador não conta.
function detect(buffer) {
  const ascii = (from, to) => buffer.toString('latin1', from, to);
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (ascii(0, 3) === '\xff\xd8\xff') return 'jpg';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (ascii(4, 12) === 'ftypavif') return 'avif';
  if (ascii(0, 4) === '\x00\x00\x01\x00') return 'ico';
  const text = buffer.toString('utf8');
  if (/^\uFEFF?\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>[]*>\s*)?<svg[\s>]/i.test(text)) {
    if (/<script|<foreignObject|<iframe|<!ENTITY|\son\w+\s*=|javascript:/i.test(text)) {
      throw new HttpError(422, 'Este SVG contém código ativo. Exporte uma versão simples, só com formas.');
    }
    return 'svg';
  }
  return null;
}

export const mediaUploadRouter = Router();

mediaUploadRouter.post('/', express.raw({ type: () => true, limit: MAX }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(422, 'Nenhum arquivo recebido.');
  const ext = detect(req.body);
  if (!ext) throw new HttpError(422, 'Formato não aceito. Use PNG, JPG, WebP, AVIF, ICO ou SVG.');
  // O nome é o hash do conteúdo: reenviar a mesma imagem não duplica nada.
  const _id = createHash('sha256').update(req.body).digest('hex');
  const { upsertedCount } = await (await collection('media')).updateOne(
    { _id },
    { $setOnInsert: { ext, size: req.body.length, data: new Binary(req.body), createdAt: new Date() } },
    { upsert: true },
  );
  if (upsertedCount) await audit(req, 'media.upload', `${ext.toUpperCase()}, ${Math.ceil(req.body.length / 1024)} KB`);
  res.status(201).json({ url: `/media/${_id}.${ext}` });
});

export const mediaRouter = Router();

mediaRouter.get('/:file', async (req, res) => {
  const match = /^([a-f0-9]{64})\.([a-z]+)$/.exec(req.params.file);
  const doc = match && await (await collection('media')).findOne({ _id: match[1], ext: match[2] });
  if (!doc) throw new HttpError(404, 'Imagem não encontrada.');
  res.set({
    'Content-Type': TYPES[doc.ext],
    'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  });
  res.send(Buffer.from(doc.data.buffer));
});
