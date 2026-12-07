import Database from 'better-sqlite3';
import path from 'node:path';

const dbPath = path.resolve(process.env.DB_PATH || './musee.db');

const sqlite = new Database(dbPath);
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('journal_mode = WAL');

function run(sql, params = []) {
    const stmt = sqlite.prepare(sql);

    // SELECT : on renvoie [rows], comme mysql2
    if (stmt.reader) {
        return [stmt.all(...params)];
    }

    // INSERT / UPDATE / DELETE : on renvoie [{ insertId, affectedRows }]
    const info = stmt.run(...params);
    return [{
        insertId: Number(info.lastInsertRowid),
        affectedRows: info.changes
    }];
}

const db = {
    query: async (sql, params) => run(sql, params),
    execute: async (sql, params) => run(sql, params),
    raw: sqlite // accès direct à better-sqlite3 si besoin
};

export default db;