// Cliente da API. O token CSRF vive só em memória; a sessão, em cookie HttpOnly.
let csrf = '';
export const setCsrf = (token) => { csrf = token || ''; };

export class ApiError extends Error {
  constructor(status, { message, code, fields } = {}) {
    super(message || 'Não foi possível concluir. Tente novamente.');
    this.status = status;
    this.code = code;
    this.fields = fields || {};
  }
}

async function request(method, path, body) {
  const binary = body instanceof Blob;
  let response;
  try {
    response = await fetch(`/api/admin${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(method !== 'GET' && { 'X-CSRF-Token': csrf }),
        ...(body !== undefined && { 'Content-Type': binary ? body.type || 'application/octet-stream' : 'application/json' }),
      },
      body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { message: 'Sem conexão com o servidor. Verifique a internet e tente de novo.' });
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  const error = new ApiError(response.status, data.error);
  // Sessão vencida ou senha pendente: quem decide a tela é o main.js.
  if (path !== '/auth/login' && ['UNAUTHENTICATED', 'PASSWORD_CHANGE_REQUIRED'].includes(error.code)) {
    dispatchEvent(new CustomEvent('trivia:auth', { detail: error.code }));
  }
  throw error;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};
