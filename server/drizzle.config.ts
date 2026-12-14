import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const rawUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/sous';
// Heroku Postgres requires SSL; append sslmode=no-verify if not localhost and no sslmode is set
const isLocal = rawUrl.includes('localhost') || rawUrl.includes('127.0.0.1');
const dbUrl =
  !isLocal && !rawUrl.includes('sslmode=')
    ? `${rawUrl}${rawUrl.includes('?') ? '&' : '?'}sslmode=no-verify`
    : rawUrl;

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: dbUrl,
  },
});
