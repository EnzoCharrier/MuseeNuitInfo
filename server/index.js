
import 'dotenv/config';
import { erreurDb, infoDb } from './db.js';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { salles, frise, cartes } from './data.js';
import authRoutes from './route/auth.js';
import collectionRoutes from './route/collection.js';
import contenuRoutes from './route/contenu.js';
import croupierRoutes from './route/croupierIA.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '../client/dist');

const PORT = process.env.PORT || 3000;
const HOST = process.env.IP;

const app = express();

app.disable('x-powered-by');

app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173'
}));

app.use(express.json());

// Routes API
app.use('/api', authRoutes);
app.use('/api', collectionRoutes);
app.use('/api', contenuRoutes);
app.use('/api', croupierRoutes);

// Données
app.get('/api/salles', (_req, res) => res.json(salles));
app.get('/api/frise', (_req, res) => res.json(frise));
app.get('/api/cartes', (_req, res) => res.json(cartes));

app.get('/api/debug', (_req, res) => {
  res.json({ erreurDb, infoDb, surVercel: Boolean(process.env.VERCEL) });
});
// API inconnue
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Introuvable' });
});

// Fichiers React
app.use(express.static(dist));

// Toutes les autres routes React
app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
});

// Démarrage local uniquement
if (!process.env.VERCEL) {
    if (HOST) {
        app.listen(PORT, HOST, () => {
            console.log(`Serveur démarré sur ${HOST}:${PORT}`);
        });
    } else {
        app.listen(PORT, () => {
            console.log(`Serveur démarré sur le port ${PORT}`);
        });
    }
}

export default app;
