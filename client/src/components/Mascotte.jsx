import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EVENEMENT } from '../mascotteBus.js';
import '../styles/Mascotte.css';

/*
  Lumi, la luciole du musée : une mascotte d'interface qui connaît le contexte,
  aide pour de vrai, se déplace pour montrer les choses, et se tait quand on le lui demande.

  Montage : <Mascotte />  (une seule fois, dans App)
  Si tu n'utilises pas d'URL pour naviguer : <Mascotte page="collection" />

  Déplacements (réglage « Déplacements ») :
    fixe       → Lumi reste dans son coin, toujours à la même taille.
    sur demande → elle vole vers le champ en erreur, vers l'élément à voir après une réussite,
                  et pendant la visite guidée (Alt+G ou bouton « Me guider »).
    autonome   → en plus : visite guidée proposée d'elle-même à la 1re arrivée sur une page,
                  elle vient près du bouton principal si tu restes inactif, et elle SE BALADE toute seule :
                  petits vols le long des bords, taille variable (au loin = plus petite), elle recule
                  quand le pointeur fonce sur elle, et elle s'endort dans son coin après 1 min sans activité.
                  (Pas de balade si l'intrusion est « discrète », si elle est réduite/muette, ou si le système
                  demande moins d'animations.)
  Elle grossit quand elle te montre quelque chose, rétrécit quand tu tapes au clavier.
  Les réglages « Présence » et « Intrusion » restent prioritaires : muette = aucune initiative.
*/

// ---------- Réglages (mémorisés dans localStorage) ----------

const CLE_STOCKAGE = 'lumi:reglages';
const PRESENCES = [
  { valeur: 'pleine', libelle: 'Pleine', aide: 'Lumi parle selon le niveau choisi.' },
  { valeur: 'reduite', libelle: 'Réduite', aide: 'Petite, elle ne signale que les erreurs.' },
  { valeur: 'muette', libelle: 'Muette', aide: 'Elle ne dit plus rien, sauf si tu la sollicites.' },
];
const DEPLACEMENTS = [
  { valeur: 'fixe', libelle: 'Fixe', aide: 'Elle reste dans son coin, toujours à la même taille.' },
  { valeur: 'demande', libelle: 'Sur demande', aide: 'Elle vole vers le champ en erreur ou pour la visite guidée.' },
  { valeur: 'libre', libelle: 'Autonome', aide: 'Elle te propose la visite d’elle-même et se balade toute seule quand tu es actif (pas si l’intrusion est « discrète »).' },
];
const NIVEAUX = ['discrète', 'normale', 'bavarde'];

function lireReglages() {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE_STOCKAGE) || '{}');
    return {
      presence: PRESENCES.some((p) => p.valeur === brut.presence) ? brut.presence : 'pleine',
      intrusion: [0, 1, 2].includes(brut.intrusion) ? brut.intrusion : 1,
      clippy: brut.clippy === true,
      deplacement: DEPLACEMENTS.some((d) => d.valeur === brut.deplacement) ? brut.deplacement : 'demande',
    };
  } catch {
    return { presence: 'pleine', intrusion: 1, clippy: false, deplacement: 'demande' };
  }
}

function ecrireReglages(reglages) {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(reglages));
  } catch {
    /* stockage indisponible : on ignore */
  }
}

// Qui a le droit de parler, et quand ?
function autorise(r, type) {
  if (r.presence === 'muette') return type === 'demande';
  if (type === 'demande' || type === 'erreur') return true; // aide sollicitée / erreur : toujours utile
  if (type === 'jeu') return r.presence === 'pleine';      // guidage de la visite-jeu
  if (r.presence === 'reduite') return false;
  if (type === 'clippy') return r.clippy;
  if (type === 'saisie') return true;                       // prévention d'erreur, même en mode discret
  return r.clippy || r.intrusion >= 1;                      // page, succès, inactivité
}

// Qui a le droit de se déplacer ? (même règles que la parole, plus le réglage « Déplacements »)
function peutBouger(r, type) {
  if (r.deplacement === 'fixe' || !autorise(r, type)) return false;
  if (type === 'page' || type === 'inactivite' || type === 'clippy') return r.deplacement === 'libre';
  return true; // demande, erreur, succès
}

// Balade autonome : réglage « Autonome », présence pleine, pas en intrusion « discrète », pas d'animations réduites
function peutSeBalader(r) {
  return r.deplacement === 'libre' && r.presence === 'pleine' && (r.clippy || r.intrusion >= 1) && !mouvementReduit();
}

// ---------- Contenu contextuel ----------
// visite : étapes de la visite guidée { cible (sélecteur CSS), texte, cote? }
// action : élément principal de la page, vers lequel Lumi vient si tu restes inactif (mode autonome)

const PAGES_PAR_DEFAUT = [
  {
    cle: 'inscription', test: /regist|inscri/i,
    astuce: 'Pour créer ton compte : un pseudo, un email valide et un mot de passe de 8 caractères minimum. Je te préviens si ça coince !',
    inactif: 'Besoin d’un coup de main pour l’inscription ? Il te faut juste un pseudo, un email et 8 caractères de mot de passe.',
  },
  {
    cle: 'connexion', test: /login|connex/i,
    astuce: 'Connecte-toi avec ton email et ton mot de passe. Pas encore de compte ? Passe d’abord par l’inscription.',
    inactif: 'Tu hésites ? Vérifie l’email utilisé à l’inscription, c’est lui qui sert d’identifiant.',
  },
  {
    cle: 'collection', test: /collection|cartes/i,
    astuce: 'Voici ta collection. Ton booster du jour t’attend : appuie sur la touche B pour l’ouvrir sans cliquer.',
    inactif: 'Psst… as-tu ouvert ton booster du jour ? Raccourci : touche B.',
    clippy: 'On dirait que tu regardes tes cartes. Veux-tu de l’aide pour regarder tes cartes ?',
    visite: [
      { cible: '[data-mascotte="booster"]', texte: 'Ton booster du jour : trois cartes offertes, une fois par jour. Raccourci clavier : la touche B.', cote: 'droite' },
      { cible: '.grille', texte: 'Ici, toutes tes cartes, avec leur nombre d’exemplaires (×2, ×3…). Plus tu en ouvres, plus ta collection grandit !', cote: 'bas' },
    ],
    action: '[data-mascotte="booster"]',
  },
  {
    cle: 'frise', test: /frise/i,
    astuce: 'La frise relie les inventions réelles aux inventions imaginées du futur (après 2026). Fais défiler pour voyager dans le temps.',
    inactif: 'Les inventions après 2026 sont imaginées : c’est le futur entrevu par le musée.',
  },
  {
    cle: 'parcours', test: /salles\/\d+/i,
    astuce: 'Tu suis le parcours d’une salle : avance œuvre après œuvre avec les boutons « Précédente » et « Suivante ».',
    inactif: 'Tu peux passer à l’œuvre suivante avec le bouton « Suivante ». Je te le montre ?',
    visite: [
      { cible: '.parcours__barre', texte: 'Ta progression dans la salle : la barre se remplit à chaque œuvre découverte.', cote: 'haut' },
      { cible: '.parcours__nav', texte: 'Avance ou reviens en arrière avec ces boutons. À la fin, « Terminer la visite » te ramène aux salles.', cote: 'haut' },
    ],
    action: '.parcours__nav',
  },
  {
    cle: 'salles', test: /salle/i,
    astuce: 'Chaque salle regroupe des inventions par thème. Choisis celle qui t’intrigue !',
    inactif: 'Une salle te tente ? Clique sur une thématique pour la découvrir.',
  },
  {
    cle: 'accueil', test: /^\/?$/,
    astuce: 'Bienvenue au musée des réussites de l’Humanité ! Explore les salles, ou ouvre un booster pour enrichir ta collection.',
    inactif: 'Tu cherches quelque chose ? Clique sur moi : je peux t’expliquer cette page.',
    visite: [
      { cible: '#salles .section__tete', texte: 'Voici les salles du musée : une par thématique. Clique sur l’une d’elles pour suivre un parcours guidé, œuvre après œuvre.', cote: 'bas' },
      { cible: '#frise .section__tete', texte: 'La frise du temps : choisis une année pour découvrir l’œuvre exposée. Après 2026, ce sont des inventions imaginées.', cote: 'bas' },
      { cible: '#visites .section__tete', texte: 'Trois façons de visiter le musée. Le parcours thématique te ramène vers les salles.', cote: 'bas' },
      { cible: '.nav__casino', texte: 'Et la Salle des jeux : ouvre ton booster du jour pour enrichir ta collection de cartes.', cote: 'bas' },
    ],
    action: '.hero__actions',
  },
];

const REPLIQUE_INACTIF = 'Tu es toujours là ? Si tu cherches quelque chose, clique sur moi : je t’aide.';

const REPLIQUES_CLIPPY = [
  'Il semblerait que tu regardes un écran. Veux-tu de l’aide pour regarder un écran ?',
  'Psst ! Je me permets de te rappeler que je suis là. Encore. Toujours.',
  'Astuce n°42 : tu peux me faire taire dans mes réglages. Mais tu ne le feras pas, hein ?',
  'Je clignote, donc je suis. Besoin de quelque chose ?',
];

// [motif du message d'erreur, aide, élément à montrer]
const AIDES_ERREUR = [
  [/déjà tiré/i, 'Ton booster du jour est déjà ouvert. Reviens demain pour un nouveau tirage !', '[data-mascotte="booster"]'],
  [/identifiants/i, 'Email ou mot de passe incorrect. Vérifie les majuscules, ou crée un compte si tu es nouveau.', '.modal-fond input[type="password"]'],
  [/déjà utilisé/i, 'Ce pseudo ou cet email existe déjà. Essaie plutôt de te connecter.', '.modal-fond input[type="email"]'],
  [/trop court/i, 'Il faut au moins 8 caractères pour le mot de passe.', '.modal-fond input[type="password"]'],
  [/email invalide/i, 'Cet email n’a pas la bonne forme : il doit ressembler à nom@domaine.fr.', '.modal-fond input[type="email"]'],
  [/champs manquants/i, 'Il manque un champ : pseudo, email et mot de passe sont tous nécessaires.', ':champ-vide'],
  [/non connecté/i, 'Ta session a expiré. Reconnecte-toi pour continuer.', null],
  [/reseau|failed to fetch|networkerror|load failed/i, 'Je n’arrive pas à joindre le serveur. Vérifie ta connexion, puis réessaie.', null],
];

// [chemin de l'API, message, élément à montrer ensuite]
const SUCCES = [
  [/\/register/, 'Compte créé ! Connecte-toi pour ouvrir ton premier booster.', '.modal-fond .lien-bouton'],
  [/\/login/, 'Content de te revoir ! Ton booster du jour t’attend dans « Ma collection ».', null],
  [/\/booster/, 'Nouvelles cartes ! Va voir ta collection pour les admirer.', '.grille'],
];

function aideErreur(message) {
  const trouve = AIDES_ERREUR.find(([re]) => re.test(message));
  return {
    texte: trouve ? trouve[1] : message || 'Quelque chose s’est mal passé. Réessaie dans un instant.',
    cible: trouve ? trouve[2] : null,
  };
}

function trouverPage(pages, chemin) {
  return pages.find((p) => p.test.test(chemin)) || null;
}

function saisieEnCours(el) {
  return el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

// Suit l'URL même avec un routeur qui utilise l'API History
function useChemin() {
  const [chemin, setChemin] = useState(window.location.pathname);
  useEffect(() => {
    const maj = () => setChemin(window.location.pathname);
    const { pushState, replaceState } = window.history;
    window.history.pushState = function (...args) {
      const r = pushState.apply(this, args);
      maj();
      return r;
    };
    window.history.replaceState = function (...args) {
      const r = replaceState.apply(this, args);
      maj();
      return r;
    };
    window.addEventListener('popstate', maj);
    return () => {
      window.history.pushState = pushState;
      window.history.replaceState = replaceState;
      window.removeEventListener('popstate', maj);
    };
  }, []);
  return chemin;
}

// ---------- Déplacements : retrouver, cadrer et approcher un élément ----------

const MARGE = 8;      // distance minimale au bord de l'écran
const ECART = 14;     // distance entre Lumi et l'élément montré
const ACCUEIL = 16;   // distance du coin d'origine (même valeur que dans Mascotte.css)
const GAP = 10;       // espace entre bulle, panneau et corps (même valeur que dans Mascotte.css)
const COTES_PAR_DEFAUT = ['droite', 'gauche', 'bas', 'haut'];

const modaleOuverte = () => !!document.querySelector('.modal-fond');

function mouvementReduit() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function listeCotes(cote) {
  return cote ? [cote, ...COTES_PAR_DEFAUT.filter((c) => c !== cote)] : COTES_PAR_DEFAUT;
}

function visible(el) {
  if (!(el instanceof HTMLElement) || !el.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

// Sélecteur CSS, fonction, ou « premier champ vide » du formulaire ouvert
function trouverCible(cible) {
  if (!cible) return null;
  let el = null;
  if (typeof cible === 'function') el = cible();
  else if (cible === ':champ-vide') el = [...document.querySelectorAll('.modal-fond input')].find((i) => !i.value) ?? null;
  else el = document.querySelector(cible);
  return visible(el) ? el : null;
}

// Fait défiler la page si l'élément est mal placé (sans toucher aux formulaires en fenêtre)
function amenerEnVue(el) {
  if (el.closest('.modal-fond')) return;
  const r = el.getBoundingClientRect();
  if (r.top >= 90 && r.bottom <= window.innerHeight - 170) return;
  el.scrollIntoView({
    behavior: mouvementReduit() ? 'auto' : 'smooth',
    block: r.height > window.innerHeight * 0.6 ? 'start' : 'center',
  });
}

// Zone à désigner : la partie visible de l'élément, limitée à sa bande du haut (si l'élément est très grand)
function zone(r) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const top = Math.min(Math.max(r.top, 0), H - 1);
  const left = Math.min(Math.max(r.left, 0), W - 1);
  const right = Math.max(Math.min(r.right, W), left + 1);
  const bottom = Math.min(Math.max(r.bottom, top + 1), top + 140);
  return { left, right, top, bottom, width: right - left, height: bottom - top };
}

// Où poser Lumi (bulle comprise) autour de la zone ? Premier côté qui tient à l'écran sans la recouvrir.
// w, h : taille du bloc complet ; bs : taille du corps de Lumi.
function placer(T, { w, h, bs }, cotes) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const cx = T.left + T.width / 2;
  const cy = T.top + T.height / 2;
  const essais = [];
  for (const cote of cotes) {
    if (cote === 'bas' || cote === 'haut') {
      const droite = cx > W / 2;
      const x = droite ? cx + bs / 2 - w : cx - bs / 2;
      essais.push(cote === 'bas'
        ? { x, y: T.bottom + ECART, droite, bas: true }
        : { x, y: T.top - ECART - h, droite, bas: false });
    } else {
      const x = cote === 'droite' ? T.right + ECART : T.left - ECART - w;
      const droite = cote === 'gauche';
      for (const bas of [cy < H / 2, cy >= H / 2]) {
        essais.push({ x, y: bas ? cy - bs / 2 : cy + bs / 2 - h, droite, bas });
      }
    }
  }
  const dedans = (e) => e.x >= MARGE && e.y >= MARGE && e.x + w <= W - MARGE && e.y + h <= H - MARGE;
  const chevauche = (e) => e.x < T.right + 4 && e.x + w > T.left - 4 && e.y < T.bottom + 4 && e.y + h > T.top - 4;
  const choix = essais.find((e) => dedans(e) && !chevauche(e)) ?? essais.find(dedans) ?? essais[0];
  return {
    ...choix,
    x: Math.min(Math.max(choix.x, MARGE), Math.max(MARGE, W - w - MARGE)),
    y: Math.min(Math.max(choix.y, MARGE), Math.max(MARGE, H - h - MARGE)),
  };
}

// Taille du corps de Lumi : grossit quand elle montre quelque chose, rétrécit quand on tape au clavier,
// quand elle s'éloigne en se baladant (profondeur d : 0 = au loin, 1 = au premier plan) ou quand elle dort
function calculerTaille({ presence, clippy, deplacement }, { pointe, tape, balade, endormie }) {
  const base = presence !== 'pleine' ? 34 : clippy ? 92 : 64;
  if (deplacement === 'fixe') return base;
  if (pointe) return Math.round(base * 1.4);
  if (tape || endormie) return Math.max(28, Math.round(base * 0.7));
  if (balade) return Math.max(28, Math.round(base * (0.55 + 0.45 * balade.d)));
  return base;
}

// Point d'arrivée d'une balade : le plus souvent sur les côtés et en bas (pour ne pas gêner la lecture)
function pointAleatoire() {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const alea = (min, max) => min + Math.random() * Math.max(0, max - min);
  const d = Math.random();
  const tirage = Math.random();
  if (tirage < 0.25) return { x: alea(50, 50 + 150), y: alea(110, H - 70), d };            // bord gauche
  if (tirage < 0.5) return { x: alea(W - 50 - 150, W - 50), y: alea(110, H - 70), d };     // bord droit
  if (tirage < 0.7) return { x: alea(60, W - 60), y: alea(H - 60 - 150, H - 60), d };      // en bas
  return { x: alea(80, W - 80), y: alea(120, H - 80), d };                                 // un tour au milieu
}

// Visite guidée d'un formulaire ouvert (inscription / connexion) : un champ après l'autre
function etapesFormulaire() {
  const TEXTES = {
    password: 'Le mot de passe : 8 caractères minimum à la création du compte. Je te préviens si ça coince !',
    email: 'Ton adresse email : elle sert d’identifiant pour te connecter.',
    text: 'Ton pseudo, tel qu’il apparaîtra sur le site.',
  };
  return [...document.querySelectorAll('.modal-fond input')].map((el) => ({
    cible: () => el,
    texte: TEXTES[el.type] ?? 'Remplis ce champ.',
    cote: 'droite',
  }));
}

// ---------- Visuel ----------

// Petits signes d'humeur autour du cœur (la carte n'a plus de visage)
function Signe({ humeur }) {
  const encre = '#3a2a00';
  if (humeur === 'content') {
    return (
      <g>
        <path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" transform="translate(46.5 38.5)" fill="#fff" fillOpacity=".95" />
        <path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" transform="translate(54 27) scale(.8)" fill="#ffd34d" stroke={encre} strokeWidth=".8" />
        <path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1 Z" transform="translate(27 59) scale(.7)" fill="#ffd34d" stroke={encre} strokeWidth=".9" />
      </g>
    );
  }
  if (humeur === 'inquiet') {
    return (
      <text x="54" y="29" textAnchor="middle" fontSize="13" fontWeight="700" fontFamily="Georgia, serif" fill="#ff8a00" stroke={encre} strokeWidth=".6">!</text>
    );
  }
  if (humeur === 'endormi') {
    return <text x="64" y="20" fontSize="12" fill={encre} fontWeight="700">z</text>;
  }
  return null;
}

// Coin de carte (valeur + couleur), dessiné en haut à gauche puis retourné en bas à droite
const COEUR = 'M0 3 C-5 -1 -3 -4.5 0 -2 C3 -4.5 5 -1 0 3 Z';

function Indice({ encre }) {
  return (
    <g>
      <text x="24.5" y="26" textAnchor="middle" fontSize="9" fontWeight="700" fontFamily="Georgia, serif" fill={encre}>A</text>
      <path d={COEUR} transform="translate(24.5 32.5)" fill="#c0182f" />
    </g>
  );
}

// Ailes façon Navi : quatre ailes pointues et translucides (2 grandes en haut, 2 petites en bas)
function Aile({ cote }) {
  const miroir = cote === 'd' ? 'matrix(-1 0 0 1 80 0)' : undefined;
  return (
    <g className={`lumi-aile lumi-aile--${cote}`}>
      <g transform={miroir}>
        <g fill="url(#lumi-aile-fond)" stroke="#8cc4f0" strokeWidth=".8" strokeLinejoin="round">
          <path d="M21 40 C12 40 4 30 2 10 C11 14 20 24 21 40 Z" />
          <path d="M21 47 C13 47 6 55 5 67 C13 64 20 58 21 47 Z" />
        </g>
        <g fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth=".7" strokeLinecap="round">
          <path d="M21 40 Q8 28 2.5 11" />
          <path d="M21 47 Q11 54 5.5 66" />
        </g>
      </g>
    </g>
  );
}

function LumiSvg({ humeur }) {
  const encre = '#3a2a00';
  return (
    <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lumi-papier" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffdf5" />
          <stop offset="100%" stopColor="#f5e8c8" />
        </linearGradient>
        <linearGradient id="lumi-aile-fond" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#bfe6ff" stopOpacity=".5" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity=".95" />
        </linearGradient>
        <radialGradient id="lumi-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#bfe6ff" stopOpacity=".6" />
          <stop offset="100%" stopColor="#bfe6ff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Halo de lumière, puis ailes (derrière la carte) */}
      <circle cx="40" cy="44" r="36" fill="url(#lumi-halo)" />
      <Aile cote="g" />
      <Aile cote="d" />

      {/* Carte : As de cœur */}
      <rect x="18" y="14" width="44" height="63" rx="5" fill="url(#lumi-papier)" stroke={encre} strokeWidth="1.6" />
      <Indice encre={encre} />
      <g transform="rotate(180 40 45.5)"><Indice encre={encre} /></g>
      <path d={COEUR} transform="translate(40 46) scale(3.6)" fill="#c0182f" fillOpacity={humeur === 'endormi' ? 0.5 : 1} />

      <Signe humeur={humeur} />
    </svg>
  );
}

// ---------- Composant principal ----------

export default function Mascotte({ page = null, pages = PAGES_PAR_DEFAUT }) {
  const [reglages, setReglages] = useState(lireReglages);
  const [ouvert, setOuvert] = useState(false);
  const [bulle, setBulle] = useState(null);
  const [humeur, setHumeur] = useState('neutre');
  const [focus, setFocus] = useState(null);   // ce que Lumi montre : { el, cotes }
  const [visite, setVisite] = useState(null); // visite guidée en cours : { etapes, i, demande }
  const [place, setPlace] = useState(null);   // décalage par rapport à son coin : { dx, dy, droite, bas }
  const [tape, setTape] = useState(false);    // l'utilisateur écrit dans un champ
  const [balade, setBalade] = useState(null);   // point où elle se balade : { x, y, d, vif }
  const [endormie, setEndormie] = useState(false); // elle dort après 1 min sans activité

  const chemin = useChemin();
  const contexte = trouverPage(pages, page ?? chemin);

  const reglagesRef = useRef(reglages);
  const contexteRef = useRef(contexte);
  const visiteRef = useRef(visite);
  const minuteurBulle = useRef(0);
  const conteneurRef = useRef(null);
  const boutonRef = useRef(null);
  const panneauRef = useRef(null);
  const suivantRef = useRef(null);
  const dejaVues = useRef(new Set());
  const rotation = useRef(0);
  const pointeur = useRef({ x: 0, y: 0, t: 0, fuite: 0, sur: false });
  const etatRef = useRef({});

  contexteRef.current = contexte;
  visiteRef.current = visite;

  const peutRoder = peutSeBalader(reglages);
  const taillePx = calculerTaille(reglages, { pointe: !!focus, tape, balade, endormie });
  etatRef.current = { rode: peutRoder, pointe: !!focus, visite: !!visite, ouvert, endormie };

  // Mémorisation des réglages
  useEffect(() => {
    reglagesRef.current = reglages;
    ecrireReglages(reglages);
  }, [reglages]);

  const masquerBulle = useCallback(() => {
    clearTimeout(minuteurBulle.current);
    setBulle(null);
    setHumeur('neutre');
    if (!visiteRef.current) setFocus(null);
  }, []);

  // Arrête la visite guidée et ramène Lumi dans son coin
  const arreterVisite = useCallback(() => {
    clearTimeout(minuteurBulle.current);
    setVisite(null);
    setFocus(null);
    setBulle((b) => (b && b.type === 'guide' ? null : b));
    setHumeur('neutre');
  }, []);

  // Lumi parle ; si on lui donne une cible (et que les réglages l'autorisent), elle vole la montrer
  const parler = useCallback((texte, { type = 'info', humeur: h = 'neutre', cible = null, cote } = {}) => {
    const r = reglagesRef.current;
    if (!autorise(r, type)) return;
    const enVisite = !!visiteRef.current;
    if (enVisite && type !== 'erreur' && type !== 'demande') return; // on n'interrompt pas la visite
    if (enVisite) setVisite(null);
    clearTimeout(minuteurBulle.current);
    const el = cible && peutBouger(r, type) ? trouverCible(cible) : null;
    const guidable = ['page', 'inactivite', 'demande'].includes(type) && !!(contexteRef.current?.visite || modaleOuverte());
    setBulle({ id: Date.now(), texte, type, guidable });
    setHumeur(h);
    setFocus(el ? { el, cotes: listeCotes(cote) } : null);
    minuteurBulle.current = setTimeout(() => {
      setBulle(null);
      setHumeur('neutre');
      setFocus(null);
    }, type === 'erreur' ? 14000 : 9000);
  }, []);

  useEffect(() => () => clearTimeout(minuteurBulle.current), []);

  // ----- Visite guidée -----

  // Montre l'étape k (ou la première suivante dont l'élément existe, dans le sens donné)
  const allerEtape = useCallback((etapes, debut, sens, demande) => {
    let k = debut;
    while (k >= 0 && k < etapes.length) {
      const el = trouverCible(etapes[k].cible);
      if (el) {
        clearTimeout(minuteurBulle.current);
        setVisite({ etapes, i: k, demande });
        setFocus({ el, cotes: listeCotes(etapes[k].cote) });
        setBulle({ id: Date.now(), texte: etapes[k].texte, type: 'guide', guidable: false });
        setHumeur('content');
        return true;
      }
      k += sens;
    }
    return false;
  }, []);

  const terminerVisite = useCallback(() => {
    arreterVisite();
    parler('Voilà, tu connais l’essentiel ! Je reste dans mon coin si tu as besoin de moi.', { type: 'demande', humeur: 'content' });
  }, [arreterVisite, parler]);

  const demarrerVisite = useCallback((demande = true) => {
    const etapes = modaleOuverte() ? etapesFormulaire() : contexteRef.current?.visite;
    if (!etapes?.length) {
      if (demande) parler('Je n’ai pas de visite guidée pour cette page, mais je reste là si tu as une question.', { type: 'demande' });
      return false;
    }
    const ok = allerEtape(etapes, 0, 1, demande);
    if (!ok && demande) parler('Je ne trouve rien à te montrer ici pour l’instant.', { type: 'demande' });
    return ok;
  }, [allerEtape, parler]);

  const suivante = useCallback(() => {
    const v = visiteRef.current;
    if (!v) return;
    if (!allerEtape(v.etapes, v.i + 1, 1, v.demande)) terminerVisite();
  }, [allerEtape, terminerVisite]);

  const precedente = useCallback(() => {
    const v = visiteRef.current;
    if (v) allerEtape(v.etapes, v.i - 1, -1, v.demande);
  }, [allerEtape]);

  // La visite s'arrête quand on change de page
  const cleContexte = contexte?.cle;
  useEffect(() => {
    if (visiteRef.current) arreterVisite();
  }, [cleContexte, arreterVisite]);

  // ----- Ce que Lumi montre : surlignage + défilement + position -----

  useEffect(() => {
    const el = focus?.el;
    if (!el) return undefined;
    el.classList.add('lumi-cible');
    amenerEnVue(el);
    return () => el.classList.remove('lumi-cible');
  }, [focus]);

  useLayoutEffect(() => {
    const conteneur = conteneurRef.current;
    if (!conteneur) return undefined;
    const pointe = !!focus?.el;
    if (reglages.deplacement === 'fixe' || (!pointe && !balade)) {
      setPlace(null);
      return undefined;
    }
    let raf = 0;
    const calculer = () => {
      if (pointe && !focus.el.isConnected) {
        setFocus(null);
        return;
      }
      // Taille du bloc entier (bulle + panneau + corps), avec la taille FINALE du corps
      const autres = [...conteneur.children].filter((c) => c !== boutonRef.current && !c.classList.contains('lumi-sr'));
      const bs = taillePx;
      const w = Math.max(bs, ...autres.map((c) => c.offsetWidth));
      const h = bs + autres.reduce((somme, c) => somme + c.offsetHeight + GAP, 0);
      const W = window.innerWidth;
      const H = window.innerHeight;
      let p;
      if (pointe) {
        p = placer(zone(focus.el.getBoundingClientRect()), { w, h, bs }, focus.cotes);
      } else {
        // Balade : le corps de Lumi se pose au point choisi, la bulle s'ouvre vers l'intérieur de l'écran
        const droite = balade.x > W / 2;
        const bas = balade.y < H / 2;
        p = {
          droite,
          bas,
          x: Math.min(Math.max(droite ? balade.x + bs / 2 - w : balade.x - bs / 2, MARGE), Math.max(MARGE, W - w - MARGE)),
          y: Math.min(Math.max(bas ? balade.y - bs / 2 : balade.y + bs / 2 - h, MARGE), Math.max(MARGE, H - h - MARGE)),
        };
      }
      const suivant = {
        dx: Math.round(p.x - ACCUEIL),
        dy: Math.round(p.y - (H - ACCUEIL - h)),
        droite: p.droite,
        bas: p.bas,
      };
      setPlace((a) => (a && a.dx === suivant.dx && a.dy === suivant.dy && a.droite === suivant.droite && a.bas === suivant.bas ? a : suivant));
    };
    const planifier = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(calculer);
    };
    calculer();
    window.addEventListener('scroll', planifier, { passive: true, capture: true });
    window.addEventListener('resize', planifier);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', planifier, { capture: true });
      window.removeEventListener('resize', planifier);
    };
  }, [focus, balade, reglages.deplacement, taillePx, bulle?.id, ouvert, visite?.i]);

  // Lumi rétrécit pendant qu'on écrit pour ne pas gêner
  useEffect(() => {
    let t;
    const surTouche = (e) => {
      if (!saisieEnCours(e.target) || e.target.closest?.('.lumi')) return;
      setTape(true);
      clearTimeout(t);
      t = setTimeout(() => setTape(false), 2500);
    };
    document.addEventListener('keydown', surTouche);
    return () => {
      document.removeEventListener('keydown', surTouche);
      clearTimeout(t);
    };
  }, []);

  // ----- Balade autonome (réglage « Autonome ») -----

  // Elle visite l'écran de temps en temps. Dès qu'elle a quelque chose à dire ou à montrer, qu'un panneau est
  // ouvert ou que tu écris, elle se fige où elle est ; en dehors de ça elle reprend sa route.
  const enPause = !!(focus || visite || ouvert || tape || bulle);
  useEffect(() => {
    if (!peutRoder || endormie) {
      setBalade(null);
      return undefined;
    }
    if (enPause) return undefined;
    let t;
    const suivant = () => {
      if (document.hidden) {
        t = setTimeout(suivant, 3000);
        return;
      }
      setBalade(modaleOuverte() ? null : pointAleatoire()); // formulaire ouvert : elle retourne dans son coin
      t = setTimeout(suivant, 4500 + Math.random() * 4000);
    };
    t = setTimeout(suivant, 1800);
    return () => clearTimeout(t);
  }, [peutRoder, endormie, enPause]);

  // Elle recule (et rapetisse) quand le pointeur FONCE sur elle. Une approche lente pour cliquer ne la fait pas fuir,
  // et elle ne bouge jamais quand le pointeur est sur elle ou sur sa bulle.
  useEffect(() => {
    const surPointeur = (e) => {
      if (e.pointerType === 'touch') return;
      const p = pointeur.current;
      const dt = Math.max(1, e.timeStamp - p.t);
      const vitesse = Math.hypot(e.clientX - p.x, e.clientY - p.y) / dt; // px par ms
      p.x = e.clientX;
      p.y = e.clientY;
      p.t = e.timeStamp;
      const s = etatRef.current;
      if (!s.rode || s.pointe || s.visite || s.ouvert || s.endormie || p.sur) return;
      if (vitesse < 1 || e.timeStamp - p.fuite < 1500) return;
      const corps = boutonRef.current?.getBoundingClientRect();
      if (!corps || !corps.width) return;
      const cx = corps.left + corps.width / 2;
      const cy = corps.top + corps.height / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) > 130) return;
      p.fuite = e.timeStamp;
      const W = window.innerWidth;
      const H = window.innerHeight;
      let dx = cx - e.clientX;
      let dy = cy - e.clientY;
      const n = Math.hypot(dx, dy) || 1;
      dx /= n;
      dy /= n;
      let x = cx + dx * 300;
      let y = cy + dy * 300;
      // contre un mur, elle file sur le côté au lieu de rester coincée
      if (x < 60 || x > W - 60) y += (cy > H / 2 ? -1 : 1) * 220;
      if (y < 100 || y > H - 60) x += (cx > W / 2 ? -1 : 1) * 220;
      setBalade({
        x: Math.min(Math.max(x, 60), Math.max(60, W - 60)),
        y: Math.min(Math.max(y, 100), Math.max(100, H - 60)),
        d: Math.random() * 0.25,
        vif: true,
      });
    };
    window.addEventListener('pointermove', surPointeur, { passive: true });
    return () => window.removeEventListener('pointermove', surPointeur);
  }, []);

  // Elle s'endort dans son coin (plus petite) après une minute sans aucune activité, et se réveille au moindre geste
  useEffect(() => {
    if (!peutRoder) {
      setEndormie(false);
      return undefined;
    }
    let t;
    let dernier = 0;
    const armer = () => {
      clearTimeout(t);
      t = setTimeout(() => setEndormie(true), 60000);
    };
    const activite = () => {
      const maintenant = Date.now();
      if (maintenant - dernier < 400) return;
      dernier = maintenant;
      setEndormie(false);
      armer();
    };
    const evenements = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'];
    evenements.forEach((n) => window.addEventListener(n, activite, { passive: true }));
    armer();
    return () => {
      clearTimeout(t);
      evenements.forEach((n) => window.removeEventListener(n, activite));
    };
  }, [peutRoder]);

  // Pendant une visite lancée à la demande, le focus clavier passe au bouton « Suivant »
  useEffect(() => {
    if (bulle?.type === 'guide' && visiteRef.current?.demande) suivantRef.current?.focus({ preventScroll: true });
  }, [bulle?.id, bulle?.type]);

  // ----- Événements de l'application -----

  // 1. Arrivée sur une page
  useEffect(() => {
    if (!cleContexte) return undefined;
    const t = setTimeout(() => {
      const ctx = contexteRef.current;
      const r = reglagesRef.current;
      if (!ctx || (!r.clippy && dejaVues.current.has(ctx.cle))) return;
      dejaVues.current.add(ctx.cle);
      if (ctx.visite && peutBouger(r, 'page') && !modaleOuverte()) {
        demarrerVisite(false); // mode autonome : elle propose la visite d'elle-même
        return;
      }
      parler(r.clippy && ctx.clippy ? ctx.clippy : ctx.astuce, { type: 'page' });
    }, 1200);
    return () => clearTimeout(t);
  }, [cleContexte, parler, demarrerVisite]);

  // 2. Erreurs et réussites signalées par l'application
  useEffect(() => {
    const surSignal = (e) => {
      const { type, message = '', chemin: chemApi = '', texte = '', demande = false, humeur: humeurJeu = 'neutre' } = e.detail || {};
      if (type === 'jeu' && texte) parler(texte, { type: demande ? 'demande' : 'jeu', humeur: humeurJeu });
      if (type === 'erreur') {
        const { texte, cible } = aideErreur(message);
        parler(texte, { type: 'erreur', humeur: 'inquiet', cible });
      }
      if (type === 'succes') {
        const trouve = SUCCES.find(([re]) => re.test(chemApi));
        if (trouve) parler(trouve[1], { type: 'succes', humeur: 'content', cible: trouve[2] });
      }
    };
    window.addEventListener(EVENEMENT, surSignal);
    return () => window.removeEventListener(EVENEMENT, surSignal);
  }, [parler]);

  // 3. Aide à la saisie (prévention d'erreur) : mot de passe trop court, email incomplet
  useEffect(() => {
    const surSaisie = (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) || el.type !== 'password') return;
      const min = Number(el.dataset.mascotteMin);
      if (!min || !el.value.length) return;
      const reste = min - el.value.length;
      if (reste > 0) {
        parler(`Encore ${reste} caractère${reste > 1 ? 's' : ''} pour un mot de passe valide (${min} minimum).`, { type: 'saisie', humeur: 'inquiet' });
      } else if (reste === 0) {
        parler('Parfait : ton mot de passe a la bonne longueur ✔', { type: 'saisie', humeur: 'content' });
      }
    };
    const surSortie = (e) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.type === 'email' && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value)) {
        parler('Cet email a l’air incomplet : il doit ressembler à nom@domaine.fr.', { type: 'saisie', humeur: 'inquiet' });
      }
    };
    document.addEventListener('input', surSaisie);
    document.addEventListener('focusout', surSortie);
    return () => {
      document.removeEventListener('input', surSaisie);
      document.removeEventListener('focusout', surSortie);
    };
  }, [parler]);

  // 4. Inactivité (30 s par défaut, plus court si Lumi est « bavarde » ou en mode Clippy).
  //    En mode « autonome », elle vient se poser près du bouton principal de la page.
  useEffect(() => {
    const { presence, intrusion, clippy } = reglages;
    const delai = clippy ? 10000 : intrusion === 2 ? 20000 : intrusion === 1 ? 30000 : 0;
    if (!delai || presence !== 'pleine') return undefined;

    let minuteur;
    let dernier = 0;
    const armer = () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(() => {
        const ctx = contexteRef.current;
        const r = reglagesRef.current;
        const texte = r.clippy
          ? REPLIQUES_CLIPPY[rotation.current++ % REPLIQUES_CLIPPY.length]
          : ctx?.inactif ?? REPLIQUE_INACTIF;
        parler(texte, { type: 'inactivite', humeur: 'endormi', cible: ctx?.action ?? null });
        if (r.clippy) armer(); // Clippy insiste
      }, delai);
    };
    const activite = () => {
      const maintenant = Date.now();
      if (maintenant - dernier < 400) return;
      dernier = maintenant;
      armer();
    };
    const evenements = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'];
    evenements.forEach((n) => window.addEventListener(n, activite, { passive: true }));
    armer();
    return () => {
      clearTimeout(minuteur);
      evenements.forEach((n) => window.removeEventListener(n, activite));
    };
  }, [reglages, parler]);

  // 5. Mode Clippy : interruptions régulières (bonus, désactivé par défaut)
  useEffect(() => {
    if (!reglages.clippy || reglages.presence !== 'pleine') return undefined;
    const id = setInterval(() => {
      parler(REPLIQUES_CLIPPY[rotation.current++ % REPLIQUES_CLIPPY.length], { type: 'clippy', humeur: 'content' });
    }, 20000);
    return () => clearInterval(id);
  }, [reglages.clippy, reglages.presence, parler]);

  // 6. Clavier : Échap, Alt+L (réglages), Alt+G (visite guidée), Alt+←/→ (étapes), B (booster du jour)
  useEffect(() => {
    const surTouche = (e) => {
      if (e.key === 'Escape') {
        if (ouvert) {
          setOuvert(false);
          boutonRef.current?.focus();
        } else if (visiteRef.current) {
          arreterVisite();
        } else {
          masquerBulle();
        }
        return;
      }
      if (e.altKey && e.code === 'KeyL') {
        e.preventDefault();
        setOuvert((o) => !o);
        return;
      }
      if (e.altKey && e.code === 'KeyG') {
        e.preventDefault();
        if (visiteRef.current) arreterVisite();
        else demarrerVisite(true);
        return;
      }
      if (visiteRef.current && e.altKey && (e.code === 'ArrowRight' || e.code === 'ArrowLeft')) {
        e.preventDefault();
        if (e.code === 'ArrowRight') suivante();
        else precedente();
        return;
      }
      if (e.code === 'KeyB' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !saisieEnCours(e.target)) {
        const bouton = document.querySelector('[data-mascotte="booster"]');
        if (bouton && !bouton.disabled) {
          e.preventDefault();
          bouton.click();
        }
      }
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [ouvert, masquerBulle, arreterVisite, demarrerVisite, suivante, precedente]);

  // Focus : à l'ouverture du panneau, on place le focus dedans
  useEffect(() => {
    if (ouvert) panneauRef.current?.querySelector('button, input')?.focus();
  }, [ouvert]);

  const changer = (patch) => setReglages((r) => ({ ...r, ...patch }));
  const fermerPanneau = () => {
    setOuvert(false);
    boutonRef.current?.focus();
  };
  const aideIci = () => {
    parler(
      contexteRef.current?.astuce ??
        'Je ne connais pas encore cette page, mais je reste dispo : règle ma discrétion dans mon panneau.',
      { type: 'demande' }
    );
    fermerPanneau();
  };
  const guider = () => {
    fermerPanneau();
    demarrerVisite(true);
  };

  const enGuide = bulle?.type === 'guide' && !!visite;
  const pause = () => clearTimeout(minuteurBulle.current);
  const reprendre = () => {
    if (enGuide) return; // une étape de visite reste affichée jusqu'au clic
    clearTimeout(minuteurBulle.current);
    minuteurBulle.current = setTimeout(masquerBulle, 4000);
  };

  const { presence, intrusion, clippy, deplacement } = reglages;
  const libelleBouton = `Lumi, assistante du musée${presence === 'muette' ? ' (muette)' : ''}. Ouvrir les réglages (Alt+L)`;
  const classes = [
    'lumi',
    `lumi--${presence}`,
    clippy && 'lumi--clippy',
    place?.droite && 'lumi--droite',
    place?.bas && 'lumi--bas',
    focus && 'lumi--pointe',
    balade && !focus && 'lumi--balade',
    balade?.vif && !focus && 'lumi--vif',
  ].filter(Boolean).join(' ');
  const humeurVue = endormie && !bulle ? 'endormi' : humeur;
  const duree = focus ? 0.8 : balade ? (balade.vif ? 1.1 : 3.4) : 0.8; // secondes : glisse lente en balade, fuite rapide
  const style = {
    '--lumi-px': `${taillePx}px`,
    '--lumi-duree': `${duree}s`,
    transform: place ? `translate(${place.dx}px, ${place.dy}px)` : undefined,
  };

  return (
    <div
      ref={conteneurRef}
      className={classes}
      data-humeur={humeurVue}
      style={style}
      onPointerEnter={() => { pointeur.current.sur = true; }}
      onPointerLeave={() => { pointeur.current.sur = false; }}
    >
      {/* Annonces pour lecteurs d'écran (silencieuses visuellement) */}
      <div className="lumi-sr" role="status" aria-live="polite" aria-atomic="true">
        {bulle && bulle.type !== 'erreur' ? bulle.texte : ''}
      </div>
      <div className="lumi-sr" role="alert" aria-atomic="true">
        {bulle && bulle.type === 'erreur' ? bulle.texte : ''}
      </div>

      {bulle && (
        <div
          key={bulle.id}
          className={`lumi-bulle lumi-bulle--${bulle.type}`}
          onMouseEnter={pause}
          onMouseLeave={reprendre}
          onFocus={pause}
          onBlur={reprendre}
        >
          <p>{bulle.texte}</p>

          {enGuide && (
            <div className="lumi-etapes">
              <span className="lumi-compteur">Étape {visite.i + 1} / {visite.etapes.length}</span>
              <span className="lumi-etapes-boutons">
                <button type="button" className="lumi-action lumi-action--secondaire" onClick={precedente} disabled={visite.i === 0} title="Alt + ←">
                  Précédent
                </button>
                <button ref={suivantRef} type="button" className="lumi-action" onClick={suivante} title="Alt + →">
                  {visite.i >= visite.etapes.length - 1 ? 'Terminer' : 'Suivant'}
                </button>
              </span>
            </div>
          )}

          {bulle.guidable && (
            <button type="button" className="lumi-action" onClick={() => demarrerVisite(true)}>
              Me guider
            </button>
          )}

          <button
            type="button"
            className="lumi-fermer"
            onClick={enGuide ? arreterVisite : masquerBulle}
            aria-label={enGuide ? 'Arrêter la visite guidée' : 'Fermer le message de Lumi'}
          >
            ×
          </button>
        </div>
      )}

      {ouvert && (
        <div ref={panneauRef} className="lumi-panneau" role="dialog" aria-label="Réglages de Lumi">
          <h2>Lumi</h2>

          {(modaleOuverte() || contexte?.visite) && (
            <button type="button" className="lumi-action" onClick={guider}>
              {modaleOuverte() ? 'Me guider dans ce formulaire' : 'Visite guidée de cette page'}
            </button>
          )}
          <button type="button" className="lumi-action lumi-action--secondaire" onClick={aideIci}>
            Besoin d’aide ici ?
          </button>

          <fieldset>
            <legend>Présence</legend>
            {PRESENCES.map((p) => (
              <label key={p.valeur} className="lumi-choix">
                <input
                  type="radio"
                  name="lumi-presence"
                  value={p.valeur}
                  checked={presence === p.valeur}
                  onChange={() => changer({ presence: p.valeur })}
                />
                <span><strong>{p.libelle}</strong> — {p.aide}</span>
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>Déplacements</legend>
            {DEPLACEMENTS.map((d) => (
              <label key={d.valeur} className="lumi-choix">
                <input
                  type="radio"
                  name="lumi-deplacement"
                  value={d.valeur}
                  checked={deplacement === d.valeur}
                  onChange={() => changer({ deplacement: d.valeur })}
                />
                <span><strong>{d.libelle}</strong> — {d.aide}</span>
              </label>
            ))}
          </fieldset>

          <div className="lumi-reglage">
            <label htmlFor="lumi-intrusion">
              Intrusion : <strong>{NIVEAUX[intrusion]}</strong>
            </label>
            <input
              id="lumi-intrusion"
              type="range"
              min="0"
              max="2"
              step="1"
              value={intrusion}
              aria-valuetext={NIVEAUX[intrusion]}
              onChange={(e) => changer({ intrusion: Number(e.target.value) })}
            />
            <div className="lumi-echelle" aria-hidden="true">
              <span>discrète</span>
              <span>bavarde</span>
            </div>
          </div>

          <label className="lumi-choix">
            <input type="checkbox" checked={clippy} onChange={(e) => changer({ clippy: e.target.checked })} />
            <span><strong>Mode Clippy</strong> — volontairement insistant, pour comparer.</span>
          </label>

          <p className="lumi-raccourcis">Alt+L réglages · Alt+G visite guidée · Alt+←/→ étapes · Échap arrête</p>

          <button type="button" className="lumi-action lumi-action--secondaire" onClick={fermerPanneau}>
            Fermer
          </button>
        </div>
      )}

      <button
        ref={boutonRef}
        type="button"
        className="lumi-corps"
        onClick={() => setOuvert((o) => !o)}
        aria-expanded={ouvert}
        aria-haspopup="dialog"
        aria-label={libelleBouton}
        title="Lumi (Alt+L)"
      >
        <LumiSvg humeur={humeurVue} />
        {presence === 'muette' && <span className="lumi-badge" aria-hidden="true">🔇</span>}
      </button>
    </div>
  );
}