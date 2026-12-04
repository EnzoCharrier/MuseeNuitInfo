// POST /booster ne renvoie que { id, rarete (nombre 1-4), nom, image }.
// L'album, lui, a tout : description, année, thématique, quantité possédée.
// On complète donc les cartes du booster avec l'album chargé AVANT le tirage.
export const RARETE_NUM = { commune: 1, rare: 2, epique: 3, legendaire: 4 };
export const RARETE_NOM = { 1: "commune", 2: "rare", 3: "epique", 4: "legendaire" };

// L'album renvoie la rareté en texte : on ajoute le nombre attendu par CarteTCG
export const normaliserAlbum = (rows) =>
  rows.map((c) => ({ ...c, rareteNum: RARETE_NUM[c.rarete] ?? Number(c.rareteNum) ?? 1 }));

export function enrichir(obtenues, album = []) {
  const vues = {};
  return obtenues.map((o) => {
    const ref = album.find((c) => c.id === o.id) ?? {};
    const avant = ref.quantite ?? 0;
    vues[o.id] = (vues[o.id] ?? 0) + 1;
    const rareteNum = typeof o.rarete === "number" ? o.rarete : RARETE_NUM[o.rarete] ?? ref.rareteNum ?? 1;
    return {
      ...ref,
      ...o,
      rarete: RARETE_NOM[rareteNum],
      rareteNum,
      nouvelle: avant === 0 && vues[o.id] === 1,
      quantite: avant + vues[o.id],
    };
  });
}
