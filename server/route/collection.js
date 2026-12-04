import express from 'express';
import db from '../db.js';
import auth from '../middleware/auth.js';
import { RARETES } from '../format.js';

const router = express.Router();

const TAUX = {
    1: 0.70,
    2: 0.20,
    3: 0.08,
    4: 0.02
};

function tirerRarete() {
    let r = Math.random();

    for (const [rarete, p] of Object.entries(TAUX)) {
        if (r < p) return Number(rarete);
        r -= p;
    }

    return 1;
}

// Collection du joueur connecté
router.get('/collection', auth, async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT c.id, c.rarete, p.quantite,
                    i.nom, i.description, i.annee, i.image,
                    t.nom AS thematique
             FROM possede p
             JOIN carte c ON c.id = p.id_carte
             JOIN invention i ON i.id = c.id_invention
             LEFT JOIN thematique t ON t.id = i.id_thematique
             WHERE p.id_utilisateur = ?`,
            [req.userId]
        );

        res.json(rows.map((r) => ({ ...r, rarete: RARETES[r.rarete] ?? r.rarete })));

    } catch (error) {
        console.error('Erreur collection :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});
// Ouvrir un booster (1 par jour)
router.post('/booster', auth, async (req, res) => {
    try {
        const [[user]] = await db.query(
            'SELECT dernier_tirage FROM utilisateur WHERE id = ?',
            [req.userId]
        );

        if (!user) {
            return res.status(404).json({ error: 'Utilisateur introuvable' });
        }

        const aujourdhui = new Date().toISOString().slice(0, 10);

        if (
            user.dernier_tirage &&
            new Date(user.dernier_tirage).toISOString().slice(0, 10) === aujourdhui
        ) {
            return res.status(429).json({
                error: "Déjà tiré aujourd'hui"
            });
        }

        const obtenues = [];

        for (let i = 0; i < 3; i++) {
            const [[carte]] = await db.query(
                `SELECT c.id, c.rarete, i.nom, i.image
                 FROM carte c
                 JOIN invention i ON i.id = c.id_invention
                 WHERE c.rarete = ?
                 ORDER BY RAND()
                 LIMIT 1`,
                [tirerRarete()]
            );

            if (!carte) {
                return res.status(404).json({
                    error: 'Aucune carte disponible pour cette rareté'
                });
            }

            await db.query(
                `INSERT INTO possede (id_utilisateur, id_carte, quantite)
                 VALUES (?, ?, 1)
                 ON DUPLICATE KEY UPDATE quantite = quantite + 1`,
                [req.userId, carte.id]
            );

            obtenues.push(carte);
        }

        await db.query(
            'UPDATE utilisateur SET dernier_tirage = ? WHERE id = ?',
            [aujourdhui, req.userId]
        );

        res.json(obtenues);

    } catch (error) {
        console.error('Erreur booster :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

export default router;