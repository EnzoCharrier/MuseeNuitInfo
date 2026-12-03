# Musée des réussites de l'Humanité (React + Express)

## Lancer en développement
    npm install
    npm --prefix client install
    npm run dev          # API sur :3000, site sur http://localhost:5173

## Production
    npm run build        # build React dans client/dist
    npm start            # Express sert l'API + le site sur :3000

## Structure
- server/index.js : API (/api/salles, /api/frise, /api/cartes) + service du build
- server/data.js  : contenu provisoire (à remplacer par les vraies œuvres)
- client/src/styles/charte.css : variables et composants de la charte
- client/src/styles/home.css   : mise en page de l'accueil
- client/src/components/       : Header, Hero, Salles, Frise, Visites, CasinoTeaser, Footer
