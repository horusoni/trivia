// Lê o .env na execução local. Na Vercel as variáveis já vêm do ambiente.
try { process.loadEnvFile(); } catch { /* sem .env: segue com o ambiente */ }

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
    this.status = 503;
    this.code = 'CONFIG';
  }
}

export const BOOTSTRAP_PLACEHOLDER = 'CHANGE_THIS_TEMPORARY_PASSWORD';

export const config = {
  get onVercel() { return process.env.VERCEL === '1'; },
  get isProduction() { return this.onVercel || process.env.APP_ENV === 'production'; },
  get port() { return Number(process.env.PORT) || 3000; },
  get mongoUri() {
    const uri = process.env.MONGODB_URI?.trim();
    if (!uri) throw new ConfigError('MONGODB_URI não está configurada.');
    return uri;
  },
  get mongoDbName() { return process.env.MONGODB_DB_NAME?.trim() || 'trivia'; },
  get sessionSecret() {
    const secret = process.env.SESSION_SECRET?.trim();
    if (!secret || secret.length < 32) throw new ConfigError('SESSION_SECRET precisa ter pelo menos 32 caracteres.');
    return secret;
  },
};
