import { useCallback, useEffect, useRef, useState } from 'react';
import { EVENEMENT } from '../mascotteBus.js';
import '../styles/Mascotte.css';

/*
  Lumi, la luciole du musée : une mascotte d'interface qui connaît le contexte,
  aide pour de vrai, et se tait quand on le lui demande.

  Montage : <Mascotte />  (une seule fois, dans App)
  Si tu n'utilises pas d'URL pour naviguer : <Mascotte page="collection" />
*/

// ---------- Réglages (mémorisés dans localStorage) ----------

const CLE_STOCKAGE = 'lumi:reglages';
const PRESENCES = [
  { valeur: 'pleine', libelle: 'Pleine', aide: 'Lumi parle selon le niveau choisi.' },
  { valeur: 'reduite', libelle: 'Réduite', aide: 'Petite, elle ne signale que les erreurs.' },
  { valeur: 'muette', libelle: 'Muette', aide: 'Elle ne dit plus rien, sauf si tu la sollicites.' },
];
const NIVEAUX = ['discrète', 'normale', 'bavarde'];

function lireReglages() {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE_STOCKAGE) || '{}');
    return {
      presence: PRESENCES.some((p) => p.valeur === brut.presence) ? brut.presence : 'pleine',
      intrusion: [0, 1, 2].includes(brut.intrusion) ? brut.intrusion : 1,
      clippy: brut.clippy === true,
    };
  } catch {
    return { presence: 'pleine', intrusion: 1, clippy: false };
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
  if (r.presence === 'reduite') return false;
  if (type === 'clippy') return r.clippy;
  if (type === 'saisie') return true;                       // prévention d'erreur, même en mode discret
  return r.clippy || r.intrusion >= 1;                      // page, succès, inactivité
}

// ---------- Contenu contextuel ----------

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
  },
  {
    cle: 'frise', test: /frise/i,
    astuce: 'La frise relie les inventions réelles aux inventions imaginées du futur (après 2026). Fais défiler pour voyager dans le temps.',
    inactif: 'Les inventions après 2026 sont imaginées : c’est le futur entrevu par le musée.',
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
  },
];

const REPLIQUE_INACTIF = 'Tu es toujours là ? Si tu cherches quelque chose, clique sur moi : je t’aide.';

const REPLIQUES_CLIPPY = [
  'Il semblerait que tu regardes un écran. Veux-tu de l’aide pour regarder un écran ?',
  'Psst ! Je me permets de te rappeler que je suis là. Encore. Toujours.',
  'Astuce n°42 : tu peux me faire taire dans mes réglages. Mais tu ne le feras pas, hein ?',
  'Je clignote, donc je suis. Besoin de quelque chose ?',
];

const AIDES_ERREUR = [
  [/déjà tiré/i, 'Ton booster du jour est déjà ouvert. Reviens demain pour un nouveau tirage !'],
  [/identifiants/i, 'Email ou mot de passe incorrect. Vérifie les majuscules, ou crée un compte si tu es nouveau.'],
  [/déjà utilisé/i, 'Ce pseudo ou cet email existe déjà. Essaie plutôt de te connecter.'],
  [/trop court/i, 'Il faut au moins 8 caractères pour le mot de passe.'],
  [/email invalide/i, 'Cet email n’a pas la bonne forme : il doit ressembler à nom@domaine.fr.'],
  [/champs manquants/i, 'Il manque un champ : pseudo, email et mot de passe sont tous nécessaires.'],
  [/non connecté/i, 'Ta session a expiré. Reconnecte-toi pour continuer.'],
  [/reseau|failed to fetch|networkerror|load failed/i, 'Je n’arrive pas à joindre le serveur. Vérifie ta connexion, puis réessaie.'],
];

const SUCCES = [
  [/\/register/, 'Compte créé ! Connecte-toi pour ouvrir ton premier booster.'],
  [/\/login/, 'Content de te revoir ! Ton booster du jour t’attend dans « Ma collection ».'],
  [/\/booster/, 'Nouvelles cartes ! Va voir ta collection pour les admirer.'],
];

function aideErreur(message) {
  const trouve = AIDES_ERREUR.find(([re]) => re.test(message));
  return trouve ? trouve[1] : message || 'Quelque chose s’est mal passé. Réessaie dans un instant.';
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

// ---------- Visuel ----------

function Visage({ humeur }) {
  const encre = '#3a2a00';
  if (humeur === 'content') {
    return (
      <g stroke={encre} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M30 42 q3 -4 6 0" /><path d="M44 42 q3 -4 6 0" /><path d="M33 52 q7 8 14 0" />
      </g>
    );
  }
  if (humeur === 'inquiet') {
    return (
      <g>
        <circle cx="33" cy="43" r="3" fill={encre} /><circle cx="47" cy="43" r="3" fill={encre} />
        <path d="M28 36 l9 3 M52 36 l-9 3" stroke={encre} strokeWidth="2" strokeLinecap="round" />
        <path d="M33 56 q3 -3 6 0 t6 0" stroke={encre} strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (humeur === 'endormi') {
    return (
      <g stroke={encre} strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M29 43 h8" /><path d="M43 43 h8" /><circle cx="40" cy="55" r="2.5" />
        <text x="60" y="24" fontSize="13" fill="#fff" stroke="none" fontWeight="700">z</text>
      </g>
    );
  }
  return (
    <g>
      <circle cx="33" cy="42" r="3" fill={encre} /><circle cx="47" cy="42" r="3" fill={encre} />
      <path d="M34 52 q6 5 12 0" stroke={encre} strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

function LumiSvg({ humeur }) {
  return (
    <svg viewBox="0 0 80 80" width="64" height="64" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="lumi-lueur" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#fff7c2" />
          <stop offset="60%" stopColor="#ffd34d" />
          <stop offset="100%" stopColor="#ff9f1c" />
        </radialGradient>
      </defs>
      <g className="lumi-aile lumi-aile--g">
        <ellipse cx="20" cy="30" rx="14" ry="8" transform="rotate(-30 20 30)" fill="#bfe3ff" fillOpacity=".75" stroke="#8cc4f0" />
      </g>
      <g className="lumi-aile lumi-aile--d">
        <ellipse cx="60" cy="30" rx="14" ry="8" transform="rotate(30 60 30)" fill="#bfe3ff" fillOpacity=".75" stroke="#8cc4f0" />
      </g>
      <path d="M34 24 q-4 -10 -10 -13" stroke="#ffb300" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M46 24 q4 -10 10 -13" stroke="#ffb300" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="10" r="2.5" fill="#ffd34d" />
      <circle cx="56" cy="10" r="2.5" fill="#ffd34d" />
      <circle cx="40" cy="44" r="22" fill="url(#lumi-lueur)" />
      <Visage humeur={humeur} />
    </svg>
  );
}

// ---------- Composant principal ----------

export default function Mascotte({ page = null, pages = PAGES_PAR_DEFAUT }) {
  const [reglages, setReglages] = useState(lireReglages);
  const [ouvert, setOuvert] = useState(false);
  const [bulle, setBulle] = useState(null);
  const [humeur, setHumeur] = useState('neutre');

  const chemin = useChemin();
  const contexte = trouverPage(pages, page ?? chemin);

  const reglagesRef = useRef(reglages);
  const contexteRef = useRef(contexte);
  const minuteurBulle = useRef(0);
  const boutonRef = useRef(null);
  const panneauRef = useRef(null);
  const dejaVues = useRef(new Set());
  const rotation = useRef(0);

  contexteRef.current = contexte;

  // Mémorisation des réglages
  useEffect(() => {
    reglagesRef.current = reglages;
    ecrireReglages(reglages);
  }, [reglages]);

  const masquerBulle = useCallback(() => {
    clearTimeout(minuteurBulle.current);
    setBulle(null);
    setHumeur('neutre');
  }, []);

  const parler = useCallback((texte, { type = 'info', humeur: h = 'neutre' } = {}) => {
    if (!autorise(reglagesRef.current, type)) return;
    clearTimeout(minuteurBulle.current);
    setBulle({ id: Date.now(), texte, type });
    setHumeur(h);
    minuteurBulle.current = setTimeout(() => {
      setBulle(null);
      setHumeur('neutre');
    }, type === 'erreur' ? 14000 : 9000);
  }, []);

  useEffect(() => () => clearTimeout(minuteurBulle.current), []);

  // 1. Arrivée sur une page
  const cleContexte = contexte?.cle;
  useEffect(() => {
    if (!cleContexte) return undefined;
    const t = setTimeout(() => {
      const ctx = contexteRef.current;
      const { clippy } = reglagesRef.current;
      if (!ctx || (!clippy && dejaVues.current.has(ctx.cle))) return;
      dejaVues.current.add(ctx.cle);
      parler(clippy && ctx.clippy ? ctx.clippy : ctx.astuce, { type: 'page' });
    }, 1200);
    return () => clearTimeout(t);
  }, [cleContexte, parler]);

  // 2. Erreurs et réussites signalées par l'application
  useEffect(() => {
    const surSignal = (e) => {
      const { type, message = '', chemin: chemApi = '' } = e.detail || {};
      if (type === 'erreur') parler(aideErreur(message), { type: 'erreur', humeur: 'inquiet' });
      if (type === 'succes') {
        const trouve = SUCCES.find(([re]) => re.test(chemApi));
        if (trouve) parler(trouve[1], { type: 'succes', humeur: 'content' });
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

  // 4. Inactivité (30 s par défaut, plus court si Lumi est « bavarde » ou en mode Clippy)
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
        const texte = reglagesRef.current.clippy
          ? REPLIQUES_CLIPPY[rotation.current++ % REPLIQUES_CLIPPY.length]
          : ctx?.inactif ?? REPLIQUE_INACTIF;
        parler(texte, { type: 'inactivite', humeur: 'endormi' });
        if (reglagesRef.current.clippy) armer(); // Clippy insiste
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

  // 6. Clavier : Échap, Alt+L (réglages), B (raccourci : booster du jour)
  useEffect(() => {
    const surTouche = (e) => {
      if (e.key === 'Escape') {
        if (ouvert) {
          setOuvert(false);
          boutonRef.current?.focus();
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
  }, [ouvert, masquerBulle]);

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

  const pause = () => clearTimeout(minuteurBulle.current);
  const reprendre = () => {
    clearTimeout(minuteurBulle.current);
    minuteurBulle.current = setTimeout(masquerBulle, 4000);
  };

  const { presence, intrusion, clippy } = reglages;
  const libelleBouton = `Lumi, assistante du musée${presence === 'muette' ? ' (muette)' : ''}. Ouvrir les réglages (Alt+L)`;

  return (
    <div className={`lumi lumi--${presence}${clippy ? ' lumi--clippy' : ''}`} data-humeur={humeur}>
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
          <button type="button" className="lumi-fermer" onClick={masquerBulle} aria-label="Fermer le message de Lumi">
            ×
          </button>
        </div>
      )}

      {ouvert && (
        <div ref={panneauRef} className="lumi-panneau" role="dialog" aria-label="Réglages de Lumi">
          <h2>Lumi</h2>

          <button type="button" className="lumi-action" onClick={aideIci}>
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
        <LumiSvg humeur={humeur} />
        {presence === 'muette' && <span className="lumi-badge" aria-hidden="true">🔇</span>}
      </button>
    </div>
  );
}
