
import 'dotenv/config';

import express from 'express';
import cors from 'cors';

import { salles, frise, cartes } from './data.js';
import authRoutes from './route/auth.js';
import collectionRoutes from './route/collection.js';
import contenuRoutes from './route/contenu.js';
import croupierRoutes from './route/croupierIA.js';

const app = express();

app.disable('x-powered-by');

app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173'
}));

app.use(express.json());

// Routes REST
app.use('/api', authRoutes);
app.use('/api', collectionRoutes);
app.use('/api', contenuRoutes);
app.use('/api', croupierRoutes);

// Données
app.get('/api/salles', (_req, res) => res.json(salles));
app.get('/api/frise', (_req, res) => res.json(frise));
app.get('/api/cartes', (_req, res) => res.json(cartes));

// Route API inconnue
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Introuvable' });
});

// Démarrage uniquement en local
if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 3000;
    const HOST = process.env.IP || '0.0.0.0';

    app.listen(PORT, HOST, () => {
        console.log(`Musée : http://${HOST}:${PORT}`);
    });
}

export default app;
