import { config } from '../config.js';
import { isDbError } from '../db.js';

export function apiErrors(error, req, res, _next) {
  let { status = 500, message, code, fields } = error;
  if (error.type === 'entity.too.large') [status, message] = [413, 'O arquivo ou conteúdo é grande demais.'];
  else if (error.type === 'entity.parse.failed') [status, message] = [400, 'JSON inválido.'];
  else if (isDbError(error)) [status, message, code] = [503, 'O banco de dados está indisponível no momento. Tente novamente.', 'DATABASE'];

  if (status >= 500) {
    console.error(`[erro] ${req.method} ${req.path}`, error);
    if (code === 'CONFIG' && config.isProduction) message = 'O servidor ainda não foi configurado.';
    else if (status === 500) [message, code] = ['Ocorreu um erro inesperado.', 'INTERNAL'];
  }
  if (error.retryAfter) res.set('Retry-After', String(error.retryAfter));
  res.status(status).set('Cache-Control', 'no-store').json({ error: { message, code, fields } });
}
