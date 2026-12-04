import 'dotenv/config'; // en premier : db.js et les routes lisent process.env dès leur import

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
// alwaysdata impose l'IP et le port d'écoute via les variables d'environnement
const PORT = process.env.PORT || process.env.ALWAYSDATA_HTTPD_PORT || 3000;
const HOST = process.env.IP || process.env.ALWAYSDATA_HTTPD_IP; // vide en local : toutes les interfaces

const app = express();

app.disable('x-powered-by');

// Middlewares
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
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
const demarre = () =>
    console.log(`Musée : http://${HOST ?? 'localhost'}:${PORT}`);

if (process.env.VERCEL) {
    // Vercel récupère l'application via l'export ES Module
} else {
    if (HOST) app.listen(PORT, HOST, demarre);
    else app.listen(PORT, demarre);
}


app.get('*', (req, res) => {
    res.sendFile('index.html', { root: '../client/dist' });
});

export default app;