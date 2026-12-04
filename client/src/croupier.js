// Cerveau du croupier : probabilités calculées sur l'album du joueur.
// Hypothèse (affichée au joueur) : chaque carte du booster est tirée au hasard dans tout l'album.
export const NB_CARTES_BOOSTER = 3;
export const MISES = [10, 20, 50];
export const PROBA_MAX = 0.9; // au-dessus, le pari est trop certain : le croupier refuse

export function analyser(cartes) {
  const total = cartes.length;
  if (!total) return null;
  const possedees = cartes.filter((c) => c.quantite > 0).length;
  const rares = cartes.filter((c) => (c.rareteNum || 1) >= 2).length;
  const n = NB_CARTES_BOOSTER;

  const parTheme = {};
  cartes.forEach((c) => {
    const t = c.thematique || "Autres";
    parTheme[t] ??= { nom: t, manque: 0 };
    if (!(c.quantite > 0)) parTheme[t].manque++;
  });
  const theme = Object.values(parTheme).sort((a, b) => b.manque - a.manque)[0];

  return {
    total,
    possedees,
    manquantes: total - possedees,
    pNouvelle: 1 - Math.pow(possedees / total, n),
    pRare: 1 - Math.pow(1 - rares / total, n),
    theme: theme && theme.manque > 0 ? theme : null,
  };
}

// Cote avec 10 % d'avantage pour la maison, plafonnée à ×20
export const cote = (p) => (p <= 0 ? 20 : Math.min(20, Math.max(1.1, Math.round((0.9 / p) * 10) / 10)));

export const CIBLES = {
  nouvelle: { libelle: "Au moins une carte nouvelle", proba: (a) => a.pNouvelle, gagne: (cartes) => cartes.some((c) => c.nouvelle) },
  rare:     { libelle: "Au moins une carte rare ou mieux", proba: (a) => a.pRare, gagne: (cartes) => cartes.some((c) => (c.rareteNum || 1) >= 2) },
};
