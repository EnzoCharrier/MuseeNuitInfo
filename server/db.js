import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Chemin "statique" vers ta base : adapte './data/musee.db' à son emplacement réel,
// à partir du dossier de ce fichier (server/)
let source = fileURLToPath(new URL('./data/musee.db', import.meta.url));

export let erreurDb = null;
export let infoDb = null;
let sqlite = null;

function trouverBases(dossier, profondeur = 4, trouves = []) {
  if (profondeur < 0) return trouves;
  let entrees = [];
  try { entrees = fs.readdirSync(dossier, { withFileTypes: true }); } catch { return trouves; }
  for (const e of entrees) {
    if (['node_modules', '.v8-cache', '___vc', '.git'].includes(e.name)) continue;
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) trouverBases(p, profondeur - 1, trouves);
    else if (/\.(db|sqlite3?)$/i.test(e.name)) trouves.push(p);
  }
  return trouves;
}

try {
  const { default: Database } = await import('better-sqlite3');
  let chemin = source;

  if (process.env.VERCEL) {
    if (!fs.existsSync(source)) {
      const trouvees = trouverBases(process.cwd());
      if (!trouvees.length) {
        throw new Error(`Aucune base dans le déploiement. Attendue : ${source} | contenu de server : ${fs.readdirSync(path.dirname(source)).join(', ')}`);
      }
      source = trouvees[0];            // on utilise la première trouvée
    }
    infoDb = `base utilisée : ${source}`;
    chemin = path.join(os.tmpdir(), 'musee.db');
    if (!fs.existsSync(chemin)) fs.copyFileSync(source, chemin);
  }

  sqlite = new Database(chemin);
} catch (e) {
  erreurDb = String(e?.message || e);
  console.error('[db]', erreurDb);
}

// Adaptateur : imite l'API de mysql2/promise (db.query renvoie [rows, fields])
const db = {
  async query(sql, params = []) {
    if (!sqlite) throw new Error(erreurDb || 'Base de données indisponible');
    const stmt = sqlite.prepare(sql);
    if (stmt.reader) {
      return [stmt.all(...params), []];
    }
    const info = stmt.run(...params);
    return [{ insertId: Number(info.lastInsertRowid), affectedRows: info.changes }, []];
  },
};

export default db;