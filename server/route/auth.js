
import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import db from '../db.js';

const router = express.Router();

router.post('/register', async (req, res) => {
    const { email, mdp } = req.body;

    try {
        const hash = await bcrypt.hash(mdp, 10);

        await db.query(
            'INSERT INTO utilisateur (email, mdp) VALUES (?, ?)',
            [email, hash]
        );

        res.status(201).json({ ok: true });

    } catch (error) {
        console.error('Erreur inscription :', error);
        res.status(400).json({ error: 'Email déjà utilisé' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, mdp } = req.body;

        const [rows] = await db.query(
            'SELECT * FROM utilisateur WHERE email = ?',
            [email]
        );

        const user = rows[0];

        if (!user || !(await bcrypt.compare(mdp, user.mdp))) {
            return res.status(401).json({
                error: 'Identifiants invalides'
            });
        }

        const token = jwt.sign(
            { id: user.id },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({ token });

    } catch (error) {
        console.error('Erreur connexion :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

export default router;
