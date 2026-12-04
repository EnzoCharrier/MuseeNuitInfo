import dotenv from 'dotenv';
dotenv.config();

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
const dist = path.join(__dirname, '../client/dist');
const PORT = process.env.PORT || 3000;

const app = express();

app.disable('x-powered-by');

// Middlewares
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

// Routes d'authentification, de collection et de contenu
app.use('/api', authRoutes);
app.use('/api', collectionRoutes);
app.use('/api', contenuRoutes);
app.use('/api', croupierRoutes);

// Routes des données (data.js) : filet de sécurité.
// Placées après contenuRoutes : si contenu.js définit déjà ces routes, c'est lui qui répond.
app.get('/api/salles', (_req, res) => res.json(salles));
app.get('/api/frise', (_req, res) => res.json(frise));
app.get('/api/cartes', (_req, res) => res.json(cartes));

// Gestion des routes API inexistantes
app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Introuvable' });
});

// Production : Express sert le build React
app.use(express.static(dist));

app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
});

// Démarrage du serveur
app.listen(PORT, () => {
    console.log(`Musée : http://localhost:${PORT}`);
});