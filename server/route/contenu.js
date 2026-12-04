import express from 'express';
import db from '../db.js';
import { SELECT_CARTE, formatCarte } from '../format.js';

const router = express.Router();
const ANNEE_COURANTE = new Date().getFullYear();

// Salles = thématiques. "oeuvres" et "annees" sont calculées depuis tes inventions.
router.get('/salles', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT t.*, COUNT(i.id) AS oeuvres, MIN(i.annee) AS debut, MAX(i.annee) AS fin
             FROM thematique t
             LEFT JOIN invention i ON i.id_thematique = t.id
             GROUP BY t.id
             ORDER BY t.id`
        );
        res.json(rows.map(({ debut, fin, ...salle }) => ({
            ...salle,
            annees: debut != null ? `${debut} – ${fin}` : '',
        })));
    } catch (error) {
        console.error('Erreur salles :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Frise = tes inventions, triées par année
router.get('/frise', async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT i.*, t.nom AS salle
             FROM invention i
             LEFT JOIN thematique t ON t.id = i.id_thematique
             ORDER BY i.annee`
        );
        res.json(rows.map((r) => ({
            ...r,
            titre: r.nom,
            texte: r.description,
            imagine: r.annee > ANNEE_COURANTE,
        })));
    } catch (error) {
        console.error('Erreur frise :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Catalogue des cartes
router.get('/cartes', async (req, res) => {
    try {
        const [rows] = await db.query(`${SELECT_CARTE} ORDER BY c.id`);
        res.json(rows.map(formatCarte));
    } catch (error) {
        console.error('Erreur cartes :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Une salle (thématique) avec ses inventions, triées par année
router.get('/salles/:id', async (req, res) => {
    try {
        const [[salle]] = await db.query('SELECT * FROM thematique WHERE id = ?', [req.params.id]);
        if (!salle) {
            return res.status(404).json({ error: 'Salle introuvable' });
        }
        const [inventions] = await db.query(
            'SELECT * FROM invention WHERE id_thematique = ? ORDER BY annee, id',
            [req.params.id]
        );
        res.json({
            ...salle,
            inventions: inventions.map((i) => ({
                ...i,
                titre: i.nom,
                texte: i.description,
                imagine: i.annee > ANNEE_COURANTE,
            })),
        });
    } catch (error) {
        console.error('Erreur salle :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

export default router;