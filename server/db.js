import mysql from 'mysql2/promise';

const db = mysql.createPool({
    host: process.env.DB_HOST || '172.16.119.144',
    user: process.env.DB_USER || 'adminMusee',
    password: process.env.DB_PASSWORD || 'adminMusee',
    database: process.env.DB_NAME || 'MuseeNuitInfo'
});

export default db;
