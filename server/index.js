import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { salles, frise, cartes } from './data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, '../client/dist');
const PORT = process.env.PORT || 3000;

const app = express();
app.disable('x-powered-by');

app.get('/api/salles', (_req, res) => res.json(salles));
app.get('/api/frise', (_req, res) => res.json(frise));
app.get('/api/cartes', (_req, res) => res.json(cartes));
app.use('/api', (_req, res) => res.status(404).json({ erreur: 'Introuvable' }));

// Production : Express sert le build React
app.use(express.static(dist));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

app.listen(PORT, () => console.log(`Musée : http://localhost:${PORT}`));
