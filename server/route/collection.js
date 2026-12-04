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


// Date du jour au format AAAA-MM-JJ, en heure locale (toISOString décale d'un jour en France)
function jour(d = new Date()) {
    const x = new Date(d);
    const m = String(x.getMonth() + 1).padStart(2, '0');
    const j = String(x.getDate()).padStart(2, '0');
    return `${x.getFullYear()}-${m}-${j}`;
}

async function dernierTirage(idUtilisateur) {
    const [[user]] = await db.query('SELECT dernier_tirage FROM utilisateur WHERE id = ?', [idUtilisateur]);
    return user;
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

// Album : TOUTES les cartes du jeu, avec la quantité possédée (0 = pas encore découverte)
router.get('/album', auth, async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT c.id, c.rarete, COALESCE(p.quantite, 0) AS quantite,
                    i.nom, i.description, i.annee, i.image,
                    t.nom AS thematique
             FROM carte c
             JOIN invention i ON i.id = c.id_invention
             LEFT JOIN thematique t ON t.id = i.id_thematique
             LEFT JOIN possede p ON p.id_carte = c.id AND p.id_utilisateur = ?
             ORDER BY c.rarete DESC, i.annee`,
            [req.userId]
        );

        res.json(rows.map((r) => ({
            ...r,
            rarete: RARETES[r.rarete] ?? r.rarete,
            decouverte: r.quantite > 0
        })));

    } catch (error) {
        console.error('Erreur album :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Statut du booster : peut-on en ouvrir un aujourd'hui ?
router.get('/booster/statut', auth, async (req, res) => {
    try {
        const user = await dernierTirage(req.userId);

        if (!user) {
            return res.status(404).json({ error: 'Utilisateur introuvable' });
        }

        const dejaTire = !!user.dernier_tirage && jour(user.dernier_tirage) === jour();
        const demain = new Date();
        demain.setHours(24, 0, 0, 0); // prochain minuit

        res.json({
            disponible: !dejaTire,
            prochain: dejaTire ? demain.toISOString() : null
        });

    } catch (error) {
        console.error('Erreur statut booster :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

// Ouvrir un booster (1 par jour)
router.post('/booster', auth, async (req, res) => {
    try {
        const user = await dernierTirage(req.userId);

        if (!user) {
            return res.status(404).json({ error: 'Utilisateur introuvable' });
        }

        const aujourdhui = jour();

        if (user.dernier_tirage && jour(user.dernier_tirage) === aujourdhui) {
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