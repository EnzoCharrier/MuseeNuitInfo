// Probabilités du croupier, alignées sur le serveur (route/collection.js) :
// chaque carte du booster tire d'abord une rareté (70 / 20 / 8 / 2 %), puis une carte au hasard de cette rareté.
export const NB_CARTES_BOOSTER = 3;
export const TAUX = { 1: 0.70, 2: 0.20, 3: 0.08, 4: 0.02 }; // identiques à collection.js
export const MISES = [10, 20, 50];
export const PROBA_MAX = 0.9; // au-dessus, le pari est trop certain : le croupier refuse

export function analyser(cartes) {
  const total = cartes.length;
  if (!total) return null;
  const possedees = cartes.filter((c) => c.quantite > 0).length;

  const parRarete = {};
  const parTheme = {};
  cartes.forEach((c) => {
    const r = c.rareteNum || 1;
    const p = (parRarete[r] ??= { total: 0, manquantes: 0 });
    p.total++;
    const t = c.thematique || "Autres";
    parTheme[t] ??= { nom: t, manque: 0 };
    if (!(c.quantite > 0)) { p.manquantes++; parTheme[t].manque++; }
  });

  // Rareté sans aucune carte : on répartit son taux sur les autres
  const presentes = Object.keys(parRarete).map(Number);
  const somme = presentes.reduce((s, r) => s + (TAUX[r] ?? 0), 0) || 1;
  const poids = (r) => (TAUX[r] ?? 0) / somme;

  // Pour UNE carte tirée, puis pour un booster : au moins une
  const uneNouvelle = presentes.reduce((s, r) => s + poids(r) * (parRarete[r].manquantes / parRarete[r].total), 0);
  const uneRare = presentes.filter((r) => r >= 2).reduce((s, r) => s + poids(r), 0);
  const uneLegendaire = presentes.includes(4) ? poids(4) : 0;
  const auMoinsUne = (p) => 1 - Math.pow(1 - p, NB_CARTES_BOOSTER);

  const theme = Object.values(parTheme).sort((a, b) => b.manque - a.manque)[0];
  return {
    total,
    possedees,
    manquantes: total - possedees,
    pNouvelle: auMoinsUne(uneNouvelle),
    pRare: auMoinsUne(uneRare),
    pLegendaire: auMoinsUne(uneLegendaire),
    theme: theme && theme.manque > 0 ? theme : null,
  };
}

// Cote avec 10 % d'avantage pour la maison, plafonnée à ×20
export const cote = (p) => (p <= 0 ? 20 : Math.min(20, Math.max(1.1, Math.round((0.9 / p) * 10) / 10)));

export const CIBLES = {
  nouvelle:   { libelle: "Au moins une carte nouvelle",       proba: (a) => a.pNouvelle,   gagne: (cartes) => cartes.some((c) => c.nouvelle) },
  rare:       { libelle: "Au moins une carte rare ou mieux",  proba: (a) => a.pRare,       gagne: (cartes) => cartes.some((c) => (c.rareteNum || 1) >= 2) },
  legendaire: { libelle: "Une carte légendaire",              proba: (a) => a.pLegendaire, gagne: (cartes) => cartes.some((c) => c.rareteNum === 4) },
};
