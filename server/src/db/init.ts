import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function run() {
  const candidates = [
    path.resolve(__dirname, 'schema.sql'),
    path.resolve(__dirname, '../../src/db/schema.sql'),
    path.resolve(process.cwd(), 'src/db/schema.sql'),
  ];

  const sqlPath = candidates.find((p) => fs.existsSync(p));
  if (!sqlPath) {
    throw new Error(`Could not locate schema.sql. Checked: ${candidates.join(', ')}`);
  }

  const sql = fs.readFileSync(sqlPath, 'utf8');
  console.log(`[SEKH DB] Applying schema from ${sqlPath}...`);
  await pool.query(sql);
  console.log('[SEKH DB] All tables and indexes are ready.');
}

run()
  .then(() => pool.end())
  .catch(async (err) => {
    console.error('[SEKH DB] Schema initialization failed:', err);
    await pool.end().catch(() => {});
    process.exit(1);
  });
