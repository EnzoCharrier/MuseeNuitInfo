import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import db from '../db.js';
 
const router = express.Router();
 
router.post('/login', async (req, res) => {
    const { email, mdp } = req.body;

    if (!email || !mdp) {
        return res.status(400).json({ error: 'Champs manquants' });
    }

    try {
        const [rows] = await db.query(
            'SELECT id, nom, email, mdp FROM utilisateur WHERE email = ?',
            [email.toLowerCase().trim()]
        );
        const utilisateur = rows[0];

        // Même message dans les deux cas : on ne dit pas si c'est l'email ou le mot de passe qui est faux
        const valide = utilisateur && await bcrypt.compare(mdp, utilisateur.mdp);
        if (!valide) {
            return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
        }

        const token = jwt.sign(
            { id: utilisateur.id, nom: utilisateur.nom },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );
        res.json({
            token,
            utilisateur: { id: utilisateur.id, nom: utilisateur.nom, email: utilisateur.email },
        });

    } catch (error) {
        console.error('Erreur connexion :', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});
 
export default router;