import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const source = path.join(process.cwd(), 'data', 'musee.db');   // adapte le chemin à ton fichier
let chemin = source;

if (process.env.VERCEL) {                                      // seulement sur Vercel
  chemin = path.join(os.tmpdir(), 'musee.db');                 // = /tmp sur le serveur
  if (!fs.existsSync(chemin)) fs.copyFileSync(source, chemin);
}

export default new Database(chemin);