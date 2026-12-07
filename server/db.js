import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const source = path.join(process.cwd(), 'data', 'musee.db');   // adapte le chemin
export let erreurDb = null;
let db = null;

try {
  const { default: Database } = await import('better-sqlite3');
  let chemin = source;

  if (process.env.VERCEL) {
    chemin = path.join(os.tmpdir(), 'musee.db');
    if (!fs.existsSync(source)) {
      throw new Error(`Base introuvable : ${source} | dossier : ${fs.readdirSync(process.cwd()).join(', ')}`);
    }
    if (!fs.existsSync(chemin)) fs.copyFileSync(source, chemin);
  }

  db = new Database(chemin);
} catch (e) {
  erreurDb = String(e?.message || e);
  console.error('[db]', erreurDb);
}

export default db;