// Jetons et série de jours : 100 % côté navigateur (localStorage), un compteur par utilisateur.
// Ce sont des jetons virtuels : aucun argent réel n'intervient.
export const JETONS_DEPART = 50;

function cle(suffixe) {
  try {
    const u = JSON.parse(localStorage.getItem("utilisateur"));
    return `casino:${u?.id ?? u?.nom ?? "invite"}:${suffixe}`;
  } catch {
    return `casino:invite:${suffixe}`;
  }
}
function lire(suffixe, defaut) {
  try {
    const v = localStorage.getItem(cle(suffixe));
    return v === null ? defaut : JSON.parse(v);
  } catch {
    return defaut;
  }
}
function ecrire(suffixe, valeur) {
  try { localStorage.setItem(cle(suffixe), JSON.stringify(valeur)); } catch { /* ignoré */ }
}

export const lireJetons = () => lire("jetons", JETONS_DEPART);
export const ecrireJetons = (n) => ecrire("jetons", Math.max(0, Math.round(n)));

const jourLocal = (d = new Date()) => d.toLocaleDateString("sv-SE"); // AAAA-MM-JJ, heure locale

// Série affichée : 0 si le dernier booster date d'avant hier
export function serieActuelle() {
  const s = lire("serie", { jour: null, n: 0 });
  const hier = jourLocal(new Date(Date.now() - 864e5));
  return s.jour === jourLocal() || s.jour === hier ? s.n : 0;
}

// À appeler à chaque booster ouvert : renvoie la série du jour
export function avancerSerie() {
  const s = lire("serie", { jour: null, n: 0 });
  const aujourdhui = jourLocal();
  if (s.jour === aujourdhui) return s.n;
  const hier = jourLocal(new Date(Date.now() - 864e5));
  const n = s.jour === hier ? s.n + 1 : 1;
  ecrire("serie", { jour: aujourdhui, n });
  return n;
}

// Gain d'un booster : nouvelle carte +10, doublon +3, bonus de rareté +5 par palier
export function gainsDuTirage(cartes) {
  return cartes.reduce(
    (g, c) => g + (c.nouvelle ? 10 : 3) + (Math.max(1, c.rareteNum || 1) - 1) * 5,
    0
  );
}
