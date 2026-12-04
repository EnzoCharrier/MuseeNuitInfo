import { LithaCoffeeLoader } from 'sees-litha-coffee-loader';

const DELAI_AFFICHAGE = 250;   // ms : évite un flash sur les requêtes quasi instantanées (0 = toujours afficher)
const PLAFOND = 20000;         // ms : sécurité, on ferme si une requête ne répond jamais

let loader = null;
let enCours = 0;
let minuteur = null;
let plafond = null;

function obtenir() {
  loader ||= new LithaCoffeeLoader({ readyDelay: 600, soundToggle: true });
  return loader;
}

function ouvrir() {
  obtenir().start();
  clearTimeout(plafond);
  plafond = setTimeout(() => {
    enCours = 0;
    loader?.stop();
  }, PLAFOND);
}

export function debut(immediat = false) {
  enCours++;
  if (enCours !== 1) return;
  clearTimeout(minuteur);
  if (immediat || loader?.isOpen) ouvrir();
  else minuteur = setTimeout(ouvrir, DELAI_AFFICHAGE);
}

export function fin() {
  enCours = Math.max(0, enCours - 1);
  if (enCours > 0) return;
  clearTimeout(minuteur);
  clearTimeout(plafond);
  if (loader?.isOpen) loader.stop();
}

/** Affiche le café pendant toute promesse (pour ce qui n'est pas un fetch). */
export function suivre(promesse) {
  debut();
  return Promise.resolve(promesse).finally(fin);
}

/** Chaque fetch de l'application déclenche le café. */
export function installer() {
  if (window.__cafeInstalle) return;
  window.__cafeInstalle = true;
  const original = window.fetch.bind(window);
  window.fetch = (input, init) => {
    if (init && init.sansCafe) return original(input, init); // exception : fetch(url, { sansCafe: true })
    debut();
    return original(input, init).finally(fin);
  };
}

/** Chargement de la page : on laisse au moins 1,5 s pour voir la machine. */
export function chargementInitial(dureeMini = 600) {
  debut(true);
  Promise.all([
    document.readyState === 'complete'
      ? null
      : new Promise((r) => window.addEventListener('load', r, { once: true })),
    document.fonts ? document.fonts.ready : null,
    new Promise((r) => setTimeout(r, dureeMini)),
  ]).finally(fin);
}