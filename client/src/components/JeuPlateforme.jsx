import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { signaler } from '../mascotteBus.js';
import { son } from '../jeuSon.js';
import pinguImg from '../assets/pingu.png';
import '../styles/jeu.css';

/*
  « Le pingouin prend la page » : un jeu de plateforme joué SUR la vraie page du musée.

  Le niveau, c'est le DOM :
    · titres, lignes de salles, cartels, en-tête, pied de page → plateformes (leur bord haut est solide)
    · boutons .btn                         → trampolines (magenta)
    · boutons d'années de la frise         → atterrir dessus APPUIE vraiment sur le bouton (cyan)
    · titre du héros et cadres d'images    → GLACE : on glisse, on dérape (bleu clair)
    · lignes de salles (.salle)            → marquées « visitée » dans le DOM quand tu as tout observé
    · lignes de salles, visites, pied de page → des BUGS y patrouillent : saute dessus pour les écraser
  Les œuvres flottent au-dessus des salles : « fait réel ou imaginé ? ». Les éclats donnent des points
  (combo jusqu'à ×5). Lumi guide via signaler('jeu', …).

  Commandes : ← → / Q D pour courir · ↑ / Z / W / Espace pour sauter (double saut, maintenir = planer)
              Maj / C / E pour glisser sur le ventre (écrase les bugs) · ↓ / S : traverser / chute rapide
              H aide · R dernier point de passage · P ou Échap pause · M son
*/

// ---------- Réglages du niveau et de la physique ----------

const SELECTEURS = [
  '.site-header', '.logo', '.nav a', '.nav button', '.nav__utilisateur',
  '.hero h1', '.hero__lead', '.btn',
  '.section__tete h2', '.section__tete p',
  '.salle', '.salle h3', '.salle__meta',
  '.frise__annees', '.frise__an', '.frise__event h3', '.frise__visuel', '.tag',
  '.visites li', '.visites h3',
  '.site-footer', '.site-footer p',
].join(',');

const LARGEUR_SPRITE = 36;
const HAUTEUR_SPRITE = 48;
const DEMI_LARGEUR = 13;
const HAUT_CORPS = 44;
const HAUT_GLISSE = 20;
const GRAVITE = 2300;
const SAUT = 860;
const REBOND = 1250;
const VITESSE = 300;
const CHUTE_MAX = 1500;
const PLANEUR = 150;
const COYOTE = 0.1;
const TAMPON = 0.12;
const SPIN = 0.35;
const GLISSADE_DUREE = 0.5;
const GLISSADE_VITESSE = 620;
const GLISSADE_ATTENTE = 0.7;
const FENETRE_COMBO = 2.5;
const COMBO_MAX = 5;
const BUG_DEMI = 15;
const BUG_HAUT = 22;
const BUG_VITESSE = 55;
const OEUVRES_PAR_SALLE = 2;
const TAILLE_JETON = 30;
const TAILLE_GEMME = 18;
const COURANT_DEMI = 42; // demi-largeur d'un courant d'air ascendant
const TEMPS_BONUS = 240; // secondes : au-delà, plus de bonus de rapidité

const HUD_INITIAL = { points: 0, combo: 1, temps: 0, eclats: 0, bugs: 0 };
const nouveauJeu = () => ({ points: 0, combo: 1, comboT: 0, temps: 0, eclats: 0, bugs: 0 });

const estImagine = (inv) => inv.imagine === true || inv.imagine === 1 || inv.imagine === '1';
const tirer = (liste) => liste[Math.floor(Math.random() * liste.length)];
const lumi = (texte, humeur = 'neutre', demande = false) => signaler('jeu', { texte, humeur, demande });
const reduireMouvement = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const formatTemps = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function flash(el, classe = 'jeu-flash') {
  el.classList.remove(classe);
  void el.offsetWidth; // relance l'animation
  el.classList.add(classe);
  setTimeout(() => el.classList.remove(classe), 300);
}

// ---------- Particules (dessinées sur un canvas fixe, coordonnées « document ») ----------

function emettre(liste, x, y, n, couleurs, { vitesse = 160, haut = 120, vie = 0.5, taille = 4, grav = 700 } = {}) {
  if (reduireMouvement()) return;
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = vitesse * (0.4 + Math.random() * 0.6);
    liste.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - haut, g: grav, vie, max: vie, c: tirer(couleurs), t: taille * (0.6 + Math.random() * 0.8) });
  }
  if (liste.length > 240) liste.splice(0, liste.length - 240);
}

function flotter(liste, x, y, texte, couleur = '#fff') {
  if (reduireMouvement()) return;
  liste.push({ x, y, vx: 0, vy: -55, g: 0, vie: 0.9, max: 0.9, c: couleur, texte });
}

// ---------- Composant ----------

export default function JeuPlateforme({ onQuitter }) {
  const [donnees, setDonnees] = useState(null);
  const [erreur, setErreur] = useState(false);
  const [jetons, setJetons] = useState([]);
  const [gemmes, setGemmes] = useState([]);
  const [ennemis, setEnnemis] = useState([]);
  const [courants, setCourants] = useState([]);
  const [prisesVue, setPrisesVue] = useState(() => new Set());
  const [hauteurDoc, setHauteurDoc] = useState(1);
  const [resultats, setResultats] = useState({}); // id → true | false
  const [actif, setActif] = useState(null);
  const [reponse, setReponse] = useState(null);
  const [fleche, setFleche] = useState('•');
  const [phase, setPhase] = useState('intro'); // 'intro' | 'jeu' | 'pause'
  const [hud, setHud] = useState(HUD_INITIAL);
  const [bilan, setBilan] = useState(null);
  const [muet, setMuet] = useState(() => son.estMuet());

  // États « chauds » lus par la boucle de jeu (pas de re-rendu à chaque image)
  const etat = useRef({
    pret: false, x: 0, y: 0, vx: 0, vy: 0, enSol: false, sur: null, sauts: 0, coyote: 0, tampon: 0, face: 1,
    ecrase: 0, saut: false, limiteChute: null, glisse: 0, attenteGlisse: 0, demandeGlisse: 0, etourdi: 0,
    invuln: 0, spin: 0, planeur: false, trail: 0, vent: 0, point: null,
  });
  const touches = useRef({ gauche: false, droite: false, bas: false, haut: false });
  const plats = useRef([]);
  const parEl = useRef(new Map());
  const solRef = useRef({ el: null, genre: 'sol', left: -1e5, right: 1e5, top: 0 });
  const hauteurRef = useRef(1);
  const donneesRef = useRef(null);
  const jetonsRef = useRef([]);
  const gemmesRef = useRef([]);
  const prises = useRef(new Set());
  const placements = useRef(new Map()); // œuvre → { el, fx, h } : emplacement tiré au hasard
  const fxCourants = useRef([]);
  const courantsRef = useRef([]);
  const bugs = useRef(new Map()); // élément-plateforme → bug
  const compteurBug = useRef(0);
  const idsBugs = useRef('');
  const noeudsBug = useRef({});
  const particules = useRef([]);
  const jeuRef = useRef(nouveauJeu());
  const resultatsRef = useRef({});
  const pauseRef = useRef(true);
  const actifRef = useRef(null);
  const finiRef = useRef(false);
  const phaseRef = useRef('intro');
  const refroidi = useRef({});
  const vus = useRef({ rebond: false, bouton: false, bug: false, glisse: false, eclat: false, courant: false });
  const spriteRef = useRef(null);
  const lucioleRef = useRef(null);
  const canvasRef = useRef(null);
  const railRef = useRef(null);
  const panneauRef = useRef(null);
  const continuerRef = useRef(null);
  const actions = useRef({});

  const total = jetons.length;
  const fait = Object.keys(resultats).length;
  const score = Object.values(resultats).filter(Boolean).length;
  const fini = total > 0 && fait === total && !actif;
  const suivant = jetons.find((j) => resultats[j.id] === undefined) ?? null;

  resultatsRef.current = resultats;
  actifRef.current = actif;
  finiRef.current = fini;
  phaseRef.current = phase;
  pauseRef.current = phase !== 'jeu' || !!actif || fini;

  // ---- Chargement des salles et œuvres (mêmes routes que le reste du site) ----
  useEffect(() => {
    const ctrl = new AbortController();
    const get = (p) =>
      fetch(p, { signal: ctrl.signal }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
    (async () => {
      try {
        const liste = await get('/api/salles');
        const details = await Promise.all(liste.map((s) => get(`/api/salles/${s.id}`)));
        const salles = liste.map((s, i) => ({
          id: s.id,
          nom: s.nom,
          oeuvres: (details[i].inventions ?? []).slice(0, OEUVRES_PAR_SALLE),
        }));
        donneesRef.current = salles;
        setDonnees(salles);
      } catch (e) {
        if (e.name !== 'AbortError') setErreur(true);
      }
    })();
    return () => ctrl.abort();
  }, []);

  // ---- Moteur : mesure de la page, physique, rendu ----
  useEffect(() => {
    const e = etat.current;
    const reduit = reduireMouvement();
    document.body.classList.add('jeu-actif');

    // Canvas de particules (taille de la fenêtre, net sur écrans HD)
    let dpr = 1;
    const ajusterCanvas = () => {
      const cv = canvasRef.current;
      if (!cv) return;
      dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(window.innerWidth * dpr);
      cv.height = Math.round(window.innerHeight * dpr);
    };
    ajusterCanvas();

    const placerDepart = () => {
      const ancre = document.querySelector('.hero__lead') || document.querySelector('.hero h1');
      if (!ancre) return false;
      const r = ancre.getBoundingClientRect();
      e.x = r.left + window.scrollX + 80;
      e.y = r.top + window.scrollY - 90;
      e.vx = 0;
      e.vy = 0;
      return true;
    };

    // 1. Mesure : chaque élément solide devient une plateforme en coordonnées « document »
    const mesurer = () => {
      const sx = window.scrollX;
      const sy = window.scrollY;
      const liste = [];
      const index = new Map();
      document.querySelectorAll(SELECTEURS).forEach((el) => {
        if (el.closest('.jeu-racine, .lumi, .modal-fond')) return;
        const r = el.getBoundingClientRect();
        if (r.width < 24 || r.height < 12) return;
        const genre = el.matches('.frise__an') ? 'bouton'
          : el.matches('.btn') ? 'rebond'
          : el.matches('.hero h1, .frise__visuel') ? 'glace'
          : 'sol';
        el.classList.add('jeu-sol', `jeu-${genre}`);
        const p = { el, genre, left: r.left + sx, right: r.right + sx, top: r.top + sy };
        liste.push(p);
        index.set(el, p);
      });
      const hDoc = document.documentElement.scrollHeight;
      const sol = { el: null, genre: 'sol', left: -1e5, right: 1e5, top: hDoc };
      liste.push(sol);
      plats.current = liste;
      parEl.current = index;
      solRef.current = sol;
      hauteurRef.current = hDoc;
      setHauteurDoc((h) => (Math.abs(h - hDoc) > 2 ? hDoc : h));

      // Œuvres à observer : posées au hasard sur des plateformes de la page.
      // Le tirage est gardé pendant toute la partie (il est refait quand on rejoue).
      const candidates = liste.filter((p) => p.el && (p.genre === 'sol' || p.genre === 'glace')
        && p.right - p.left >= 90 && !p.el.closest('.site-header'));
      const pris = new Set([...placements.current.values()].map((q) => q.el));
      const nouveaux = [];
      (donneesRef.current ?? []).forEach((salle, i) => {
        salle.oeuvres.forEach((inv, j) => {
          const id = `${salle.id}-${inv.id ?? j}`;
          let pl = placements.current.get(id);
          if (pl && !index.has(pl.el)) { pris.delete(pl.el); pl = null; }
          if (!pl && candidates.length) {
            const libres = candidates.filter((p) => !pris.has(p.el));
            const reserve = libres.length ? libres : candidates;
            // 8 tirages, on garde celui qui est le plus loin (en hauteur) des œuvres déjà placées
            let meilleur = null;
            let meilleurScore = -1;
            for (let k = 0; k < 8; k += 1) {
              const p = tirer(reserve);
              const dmin = nouveaux.length ? Math.min(...nouveaux.map((n) => Math.abs(n.y - p.top))) : 1e9;
              if (dmin > meilleurScore) { meilleurScore = dmin; meilleur = p; }
            }
            pl = { el: meilleur.el, fx: 0.12 + 0.76 * Math.random(), h: Math.random() < 0.5 ? 30 : 105 };
            placements.current.set(id, pl);
            pris.add(pl.el);
          }
          const p = pl ? index.get(pl.el) : null;
          if (!p) return;
          nouveaux.push({
            id,
            salle: i,
            inv,
            x: Math.round(p.left + (p.right - p.left) * pl.fx),
            y: Math.round(p.top - pl.h),
          });
        });
      });
      const ancien = jetonsRef.current;
      const identique = ancien.length === nouveaux.length && ancien.every((a, k) => a.id === nouveaux[k].id && a.x === nouveaux[k].x && a.y === nouveaux[k].y);
      if (!identique) {
        jetonsRef.current = nouveaux;
        setJetons(nouveaux);
      }

      // Éclats : bonus de points posés au-dessus des plateformes (trampolines = éclats en hauteur)
      const gems = [];
      const poser = (x, y) => { if (y > 24) gems.push({ id: `g${gems.length}`, x: Math.round(x), y: Math.round(y) }); };
      liste.forEach((p) => {
        if (!p.el) return;
        const largeur = p.right - p.left;
        const milieu = (p.left + p.right) / 2;
        if (p.genre === 'rebond' && !p.el.closest('.site-header')) [130, 230, 320].forEach((h) => poser(milieu, p.top - h));
        else if (p.el.matches('.salle')) { poser(p.left + largeur * 0.12, p.top - 55); poser(p.left + largeur * 0.88, p.top - 55); }
        else if (p.el.matches('.section__tete h2, .visites h3')) poser(milieu, p.top - 60);
      });
      if (JSON.stringify(gems) !== JSON.stringify(gemmesRef.current)) {
        gemmesRef.current = gems;
        setGemmes(gems);
      }

      // Bugs : ils patrouillent sur certaines plateformes
      const candidats = [];
      document.querySelectorAll('.salles > .salle').forEach((el, i) => { if (i % 2 === 1) candidats.push(el); });
      document.querySelectorAll('.visites li').forEach((el, i) => { if (i === 1) candidats.push(el); });
      const pied = document.querySelector('.site-footer');
      if (pied) candidats.push(pied);
      bugs.current.forEach((_, el) => { if (!el.isConnected) bugs.current.delete(el); });
      candidats.forEach((el) => {
        const p = index.get(el);
        if (!p) return;
        let b = bugs.current.get(el);
        if (!b) {
          const x0 = p.left + (p.right - p.left) * (0.35 + 0.3 * Math.random());
          compteurBug.current += 1;
          b = { id: `b${compteurBug.current}`, el, x0, x: x0, y: p.top, dir: Math.random() < 0.5 ? -1 : 1, vivant: true, visible: true, min: 0, max: 0 };
          bugs.current.set(el, b);
        }
        b.min = Math.max(p.left + 24, b.x0 - 170);
        b.max = Math.min(p.right - 24, b.x0 + 170);
        b.x = Math.max(b.min, Math.min(b.max, b.x));
      });
      // Courants d'air ascendants : pour remonter d'une section à la précédente (saut maintenu)
      const larg = document.documentElement.clientWidth;
      const cour = [];
      document.querySelectorAll('main > section, .site-footer').forEach((sec, k, tous) => {
        if (k === 0) return;
        if (fxCourants.current[k] === undefined) fxCourants.current[k] = 0.1 + 0.8 * Math.random();
        const r = sec.getBoundingClientRect();
        const prec = tous[k - 1].getBoundingClientRect();
        cour.push({
          id: `c${k}`,
          x: Math.round(Math.max(COURANT_DEMI + 8, Math.min(larg - COURANT_DEMI - 8, fxCourants.current[k] * larg))),
          top: Math.round(prec.top + sy + 60),
          bottom: Math.round(r.bottom + sy),
        });
      });
      if (JSON.stringify(cour) !== JSON.stringify(courantsRef.current)) {
        courantsRef.current = cour;
        setCourants(cour);
      }

      const ids = [...bugs.current.values()].map((b) => b.id).join(',');
      if (ids !== idsBugs.current) {
        idsBugs.current = ids;
        setEnnemis(ids ? ids.split(',') : []);
      }

      // Premier placement du pingouin : au-dessus du texte d'accroche du héros
      if (!e.pret && placerDepart()) {
        e.pret = true;
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    };

    let minuteur = 0;
    const planifier = () => {
      clearTimeout(minuteur);
      minuteur = setTimeout(mesurer, 80);
    };
    const observateur = new MutationObserver((muts) => {
      if (muts.some((m) => !(m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest('.jeu-racine'))) planifier();
    });
    observateur.observe(document.body, { childList: true, subtree: true, characterData: true });
    const surRedim = () => { planifier(); ajusterCanvas(); };
    window.addEventListener('resize', surRedim);
    const horloge = setInterval(mesurer, 500);
    mesurer();
    actions.current.mesurer = mesurer;
    actions.current.placerDepart = placerDepart;

    // 2. Effets quand le pingouin atterrit sur un élément
    const atterrir = (p) => {
      if (!p.el) return;
      if (p.genre === 'rebond') {
        e.vy = -REBOND;
        e.enSol = false;
        e.sur = null;
        e.saut = false;
        e.sauts = 1;
        flash(p.el);
        son.rebond();
        emettre(particules.current, e.x, e.y, 14, ['#FF2E93', '#ffd34d', '#fff'], { vitesse: 220, haut: 160, vie: 0.55 });
        if (!vus.current.rebond) {
          vus.current.rebond = true;
          lumi('Ce bouton est un trampoline ! Tous les boutons de la page te propulsent. Là-haut, des éclats t’attendent.', 'content');
        }
      } else if (p.genre === 'bouton') {
        p.el.click(); // un vrai clic : la frise change réellement d'année
        flash(p.el);
        son.clic();
        emettre(particules.current, e.x, e.y, 10, ['#2EF2FF', '#fff'], { vitesse: 170, haut: 120 });
        if (!vus.current.bouton) {
          vus.current.bouton = true;
          lumi(`Tu viens d’appuyer sur le bouton « ${p.el.textContent.trim()} » : la frise a changé ! Sur cette page, tout est du terrain de jeu.`, 'content');
        }
      }
    };

    // Éclat ramassé : combo ×1 à ×5 si on enchaîne
    const ramasserGemme = (g) => {
      const J = jeuRef.current;
      J.combo = J.comboT > 0 ? Math.min(COMBO_MAX, J.combo + 1) : 1;
      J.comboT = FENETRE_COMBO;
      const gain = 10 * J.combo;
      J.points += gain;
      J.eclats += 1;
      emettre(particules.current, g.x, g.y, 8, ['#2EF2FF', '#ffffff', '#7be3ff'], { vitesse: 130, haut: 60, vie: 0.45, taille: 4, grav: 300 });
      flotter(particules.current, g.x, g.y - 14, `+${gain}`, '#2EF2FF');
      son.eclat(J.combo - 1);
      setPrisesVue(new Set(prises.current));
      if (!vus.current.eclat) {
        vus.current.eclat = true;
        lumi('Des éclats ! Enchaîne-les vite : le combo multiplie les points jusqu’à ×5.', 'content');
      }
    };

    // Bug écrasé (en tombant dessus ou en glissant)
    const ecraser = (b, dessus) => {
      const J = jeuRef.current;
      b.vivant = false;
      J.bugs += 1;
      J.combo = J.comboT > 0 ? Math.min(COMBO_MAX, J.combo + 1) : 1;
      J.comboT = FENETRE_COMBO;
      J.points += 50;
      noeudsBug.current[b.id]?.classList.add('jeu-bug--ecrase');
      emettre(particules.current, b.x, b.y - 10, 16, ['#C0182F', '#ffd34d', '#ffffff'], { vitesse: 200, haut: 140, vie: 0.6 });
      flotter(particules.current, b.x, b.y - 28, '+50', '#ffd34d');
      son.ecrase();
      if (dessus) {
        e.vy = -640;
        e.enSol = false;
        e.sur = null;
        e.sauts = 1;
        e.saut = false;
      }
    };

    // Touché par un bug : recul, étourdissement bref, petite perte de points
    const blesser = (b) => {
      const J = jeuRef.current;
      const loin = e.x < b.x ? -1 : 1;
      e.vx = loin * 380;
      e.vy = -520;
      e.enSol = false;
      e.sur = null;
      e.glisse = 0;
      e.etourdi = 0.45;
      e.invuln = 1.6;
      J.combo = 1;
      J.comboT = 0;
      J.points = Math.max(0, J.points - 20);
      son.aie();
      emettre(particules.current, e.x, e.y - 24, 10, ['#f0b0a0', '#ffffff'], { vitesse: 150, haut: 100 });
      flotter(particules.current, e.x, e.y - 60, '−20', '#f0b0a0');
    };

    // 3. Une image de physique
    const etape = (dt) => {
      const t = touches.current;
      const J = jeuRef.current;
      const sol = solRef.current;
      const etaitAuSol = e.enSol;

      J.temps += dt;
      J.comboT -= dt;
      if (J.comboT <= 0) J.combo = 1;
      const libre = e.etourdi <= 0;
      if (e.etourdi > 0) e.etourdi -= dt;
      if (e.invuln > 0) e.invuln -= dt;
      if (e.spin > 0) e.spin -= dt;
      if (e.attenteGlisse > 0) e.attenteGlisse -= dt;

      // Rester collé à la plateforme si la mise en page bouge
      if (etaitAuSol && e.sur) {
        const maj = e.sur.el ? parEl.current.get(e.sur.el) : sol;
        if (maj) { e.sur = maj; e.y = maj.top; } else { e.enSol = false; e.sur = null; }
      }

      // Glissade sur le ventre : départ
      if (e.demandeGlisse > 0) {
        e.demandeGlisse -= dt;
        if (libre && e.enSol && e.glisse <= 0 && e.attenteGlisse <= 0) {
          e.glisse = GLISSADE_DUREE;
          e.attenteGlisse = GLISSADE_ATTENTE;
          e.demandeGlisse = 0;
          e.vx = e.face * GLISSADE_VITESSE;
          son.glisse();
          if (!vus.current.glisse) {
            vus.current.glisse = true;
            lumi('Glissade de pingouin ! Elle écrase les bugs, et si tu sautes en plein élan, tu fais un grand saut.', 'content');
          }
        }
      }

      // Course (ou glissade, ou étourdissement)
      if (e.glisse > 0) {
        e.glisse -= dt;
        if (!e.enSol) e.glisse = 0;
        else e.vx = e.face * GLISSADE_VITESSE * (0.4 + (0.6 * Math.max(0, e.glisse)) / GLISSADE_DUREE);
        e.trail -= dt;
        if (e.trail <= 0) {
          e.trail = 0.035;
          emettre(particules.current, e.x - e.face * 10, e.y - 4, 2, ['#bfe9ff', '#ffffff'], { vitesse: 50, haut: 30, vie: 0.35, taille: 4, grav: 200 });
        }
      } else if (libre) {
        const cibleVx = ((t.droite ? 1 : 0) - (t.gauche ? 1 : 0)) * VITESSE;
        const glace = e.enSol && e.sur?.genre === 'glace';
        e.vx += (cibleVx - e.vx) * Math.min(1, (e.enSol ? (glace ? 2.4 : 18) : 10) * dt);
        if (cibleVx !== 0) e.face = cibleVx > 0 ? 1 : -1;
      } else {
        e.vx += (0 - e.vx) * Math.min(1, 2.5 * dt);
      }

      // Saut : temps de grâce (coyote), tampon d'appui, double saut
      if (e.enSol) { e.coyote = COYOTE; e.sauts = 0; } else { e.coyote -= dt; if (e.coyote <= 0 && e.sauts === 0) e.sauts = 1; }
      if (e.tampon > 0) {
        e.tampon -= dt;
        if (libre) {
          if (e.enSol || e.coyote > 0) {
            e.vy = -SAUT; e.enSol = false; e.sur = null; e.coyote = 0; e.sauts = 1; e.saut = true; e.tampon = 0;
            son.saut();
            emettre(particules.current, e.x, e.y, 5, ['#efeae0', '#d8d0bd'], { vitesse: 90, haut: 40, vie: 0.35, taille: 5, grav: 300 });
          } else if (e.sauts < 2) {
            e.vy = -SAUT * 0.92; e.sauts = 2; e.saut = true; e.tampon = 0; e.spin = SPIN;
            son.doubleSaut();
            emettre(particules.current, e.x, e.y - 10, 10, ['#ffffff', '#bfe9ff', '#ffd34d'], { vitesse: 140, haut: 0, vie: 0.4, grav: 100 });
          }
        }
      }

      // Traverser une plateforme vers le bas
      if (t.bas && libre && e.enSol && e.sur?.el && e.limiteChute === null) {
        e.limiteChute = e.y + 48;
        e.y += 4;
        e.enSol = false;
        e.sur = null;
        e.coyote = 0;
      }
      if (e.limiteChute !== null && e.y > e.limiteChute) e.limiteChute = null;

      // Intégration : planeur (saut maintenu en chute) et chute rapide (↓ en l'air)
      e.planeur = libre && t.haut && !e.enSol && e.vy > 0 && e.sauts > 0;
      const grav = !e.enSol && t.bas && !e.planeur ? GRAVITE * 1.8 : GRAVITE;
      e.vy = Math.min(e.vy + grav * dt, CHUTE_MAX);
      if (e.planeur) e.vy = Math.min(e.vy, PLANEUR);
      const courant = courantsRef.current.find((c) => Math.abs(e.x - c.x) < COURANT_DEMI && e.y > c.top && e.y < c.bottom + 30);
      if (courant && libre && t.haut) {
        e.vy = Math.max(e.vy - (GRAVITE + 2300) * dt, -460);
        e.planeur = false;
        e.sauts = Math.max(e.sauts, 1);
        e.saut = false;
        e.vent -= dt;
        if (e.vent <= 0) {
          e.vent = 0.05;
          emettre(particules.current, e.x + (Math.random() - 0.5) * 40, e.y, 1, ['#2EF2FF', '#ffffff'], { vitesse: 20, haut: -60, vie: 0.5, taille: 3, grav: -200 });
        }
        if (!vus.current.courant) {
          vus.current.courant = true;
          lumi('Un courant d’air ! Maintiens le saut (↑ ou Espace) pour remonter jusqu’à la section précédente.', 'content');
        }
      }
      const vyAvant = e.vy;
      const pieds = e.y;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const largeurPage = document.documentElement.clientWidth;
      e.x = Math.max(DEMI_LARGEUR, Math.min(largeurPage - DEMI_LARGEUR, e.x));

      // Collisions : plateformes « à sens unique » (on les traverse par en dessous)
      e.enSol = false;
      if (e.vy >= 0) {
        let meilleure = null;
        for (const p of plats.current) {
          if (e.limiteChute !== null && p.top <= e.limiteChute) continue;
          if (e.x + DEMI_LARGEUR > p.left && e.x - DEMI_LARGEUR < p.right && pieds <= p.top + 2 && e.y >= p.top) {
            if (!meilleure || p.top < meilleure.top) meilleure = p;
          }
        }
        if (meilleure) {
          const impact = e.vy;
          e.y = meilleure.top;
          e.vy = 0;
          e.enSol = true;
          e.sur = meilleure;
          if (!etaitAuSol) {
            e.ecrase = 0.12;
            e.saut = false;
            if (impact > 450) {
              son.atterrit();
              emettre(particules.current, e.x, e.y, 6, ['#efeae0', '#d8d0bd', '#ffffff'], { vitesse: 110, haut: 50, vie: 0.35, taille: 5, grav: 300 });
            }
            atterrir(meilleure);
          }
        }
      }
      // Jamais sous le bas de la page
      if (e.y > sol.top) { e.y = sol.top; e.vy = 0; e.enSol = true; e.sur = sol; }
      if (e.ecrase > 0) e.ecrase -= dt;

      const corps = e.glisse > 0 ? HAUT_GLISSE : HAUT_CORPS;

      // Bugs : patrouille, écrasement ou contact
      for (const b of bugs.current.values()) {
        const p = parEl.current.get(b.el);
        b.visible = !!p;
        if (!p) continue;
        b.y = p.top;
        if (!b.vivant) continue;
        b.x += b.dir * BUG_VITESSE * dt;
        if (b.x < b.min) { b.x = b.min; b.dir = 1; } else if (b.x > b.max) { b.x = b.max; b.dir = -1; }

        if (!vus.current.bug && Math.abs(e.x - b.x) < 380 && Math.abs(e.y - b.y) < 220) {
          vus.current.bug = true;
          lumi('Un bug ! Saute-lui dessus pour l’écraser, ou fonce-lui dedans en glissant (Maj). Sinon, il te repousse.', 'neutre');
        }
        if (Math.abs(e.x - b.x) < DEMI_LARGEUR + BUG_DEMI && e.y > b.y - BUG_HAUT && e.y - corps < b.y) {
          const dessus = vyAvant > 0 && pieds <= b.y - 6;
          if (dessus || e.glisse > 0) ecraser(b, dessus);
          else if (e.invuln <= 0) blesser(b);
        }
      }

      // Éclats à ramasser
      for (const g of gemmesRef.current) {
        if (prises.current.has(g.id)) continue;
        if (Math.abs(e.x - g.x) < DEMI_LARGEUR + TAILLE_GEMME / 2 + 4 && e.y - corps - 8 < g.y && e.y + 10 > g.y) {
          prises.current.add(g.id);
          ramasserGemme(g);
        }
      }

      // Œuvres à observer
      const maintenant = performance.now();
      for (const j of jetonsRef.current) {
        if (resultatsRef.current[j.id] !== undefined) continue;
        if ((refroidi.current[j.id] ?? 0) > maintenant) continue;
        const dx = Math.abs(e.x - j.x);
        const dedans = e.y - corps - TAILLE_JETON / 2 < j.y && e.y + TAILLE_JETON / 2 > j.y;
        if (dx < DEMI_LARGEUR + TAILLE_JETON / 2 && dedans) {
          actions.current.ouvrir(j);
          e.vx = 0;
          break;
        }
      }

      // Caméra : le défilement suit le pingouin, avec une zone morte
      const h = window.innerHeight;
      const ecran = e.y - window.scrollY;
      let cible = window.scrollY;
      if (ecran < h * 0.3) cible = e.y - h * 0.3;
      else if (ecran > h * 0.7) cible = e.y - h * 0.7;
      cible = Math.max(0, Math.min(document.documentElement.scrollHeight - h, cible));
      if (cible !== window.scrollY) {
        window.scrollTo({ top: reduit ? cible : window.scrollY + (cible - window.scrollY) * Math.min(1, dt * 10), behavior: 'instant' });
      }
    };

    // 4. Rendu (directement sur les éléments, sans passer par React)
    let luX = 0;
    let luY = 0;
    const dessiner = (ms, dt) => {
      const sprite = spriteRef.current;
      if (!sprite) return;
      sprite.style.visibility = e.pret ? 'visible' : 'hidden';

      let transf;
      if (e.glisse > 0) {
        // Couché sur le ventre, tête dans le sens de la glisse
        const tx = e.x - 24 * e.face - LARGEUR_SPRITE / 2;
        const ty = e.y - 18 - HAUTEUR_SPRITE;
        transf = `translate(${tx}px, ${ty}px) rotate(${90 * e.face}deg)`;
      } else {
        const marche = e.enSol && Math.abs(e.vx) > 30;
        let angle = marche && !reduit ? Math.sin(ms / 60) * 7 : 0;
        let sx = 1;
        let sy = 1;
        if (!reduit) {
          const v = Math.min(Math.abs(e.vy) / 3500, 0.16);
          sy = 1 + v;
          sx = 1 - v * 0.7;
          if (e.ecrase > 0) { sy *= 0.82; sx *= 1.14; }
          if (e.spin > 0) angle += (1 - e.spin / SPIN) * 360 * e.face;
          if (e.etourdi > 0) angle += Math.sin(ms / 35) * 10;
          if (e.planeur) { sx *= 1.2; sy *= 0.92; }
        }
        transf = `translate(${e.x - LARGEUR_SPRITE / 2}px, ${e.y - HAUTEUR_SPRITE}px) rotate(${angle}deg) scale(${e.face * sx}, ${sy})`;
      }
      sprite.style.transform = transf;
      sprite.style.opacity = e.invuln > 0 && Math.floor(ms / 90) % 2 ? '0.35' : '1';

      const lu = lucioleRef.current;
      if (lu) {
        const cx = e.x - e.face * 30;
        const cy = e.y - 66 + (reduit ? 0 : Math.sin(ms / 380) * 6);
        luX += (cx - luX) * 0.12;
        luY += (cy - luY) * 0.12;
        lu.style.transform = `translate(${luX - 10}px, ${luY - 10}px)`;
      }

      // Bugs
      bugs.current.forEach((b) => {
        const n = noeudsBug.current[b.id];
        if (!n) return;
        n.style.display = b.visible ? '' : 'none';
        n.style.transform = `translate(${b.x - BUG_DEMI}px, ${b.y - BUG_HAUT}px) scaleX(${b.dir})`;
      });

      // Rail de progression (repère du pingouin sur toute la hauteur de la page)
      const rp = railRef.current;
      if (rp) rp.style.top = `${Math.min(100, (e.y / hauteurRef.current) * 100)}%`;

      // Particules
      const cv = canvasRef.current;
      if (cv) {
        const c = cv.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, window.innerWidth, window.innerHeight);
        const L = particules.current;
        for (let i = L.length - 1; i >= 0; i -= 1) {
          const p = L[i];
          p.vie -= dt;
          if (p.vie <= 0) { L.splice(i, 1); continue; }
          p.vy += p.g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          const px = p.x - window.scrollX;
          const py = p.y - window.scrollY;
          c.globalAlpha = Math.min(1, (p.vie / p.max) * 1.5);
          c.fillStyle = p.c;
          if (p.texte) {
            c.font = '700 15px system-ui, sans-serif';
            c.textAlign = 'center';
            c.lineWidth = 3;
            c.strokeStyle = '#1a1a1a';
            c.strokeText(p.texte, px, py);
            c.fillText(p.texte, px, py);
          } else {
            c.fillRect(px - p.t / 2, py - p.t / 2, p.t, p.t);
          }
        }
        c.globalAlpha = 1;
      }
    };

    // 5. Boucle
    let raf = 0;
    let dernier = performance.now();
    let derniereFleche = '';
    let compteurFleche = 0;
    const boucle = (ms) => {
      raf = requestAnimationFrame(boucle);
      const dt = Math.min(0.033, (ms - dernier) / 1000);
      dernier = ms;
      if (e.pret && !pauseRef.current) etape(dt);
      dessiner(ms, dt);

      // Flèche d'orientation + chiffres du bandeau, mis à jour 4×/s
      compteurFleche += dt;
      if (compteurFleche > 0.25) {
        compteurFleche = 0;
        const cible = jetonsRef.current.find((j) => resultatsRef.current[j.id] === undefined);
        let f = '•';
        if (cible) {
          const dy = cible.y - (e.y - 22);
          const dx = cible.x - e.x;
          f = Math.abs(dy) > 160 ? (dy < 0 ? '↑' : '↓') : dx > 0 ? '→' : '←';
        }
        if (f !== derniereFleche) { derniereFleche = f; setFleche(f); }
        const J = jeuRef.current;
        const sec = Math.floor(J.temps);
        setHud((h) => (h.points === J.points && h.combo === J.combo && h.temps === sec && h.eclats === J.eclats && h.bugs === J.bugs
          ? h
          : { points: J.points, combo: J.combo, temps: sec, eclats: J.eclats, bugs: J.bugs }));
      }
    };
    raf = requestAnimationFrame(boucle);

    // 6. Clavier
    const ignore = (ev) => {
      const el = ev.target;
      return ev.ctrlKey || ev.metaKey || ev.altKey ||
        (el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.closest('.lumi, .modal-fond, .jeu-panneau')));
    };
    const surBas = (ev) => {
      if (ignore(ev)) return;
      const c = ev.code;
      if (c === 'KeyM') { if (!ev.repeat) actions.current.muet(); return; }
      const gauche = c === 'ArrowLeft' || c === 'KeyA';
      const droite = c === 'ArrowRight' || c === 'KeyD';
      const haut = c === 'ArrowUp' || c === 'KeyW' || c === 'Space';
      const bas = c === 'ArrowDown' || c === 'KeyS';
      const glisse = c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyC' || c === 'KeyE';
      if (!(gauche || droite || haut || bas || glisse || c === 'KeyH' || c === 'KeyR')) return;
      if (ev.target instanceof HTMLElement && ev.target.closest('.jeu-hud') && c === 'Space') return;
      ev.preventDefault();
      if (pauseRef.current) return;
      if (gauche) touches.current.gauche = true;
      if (droite) touches.current.droite = true;
      if (bas) touches.current.bas = true;
      if (haut) { touches.current.haut = true; if (!ev.repeat) e.tampon = TAMPON; }
      if (glisse && !ev.repeat) e.demandeGlisse = 0.15;
      if (c === 'KeyH' && !ev.repeat) actions.current.indice();
      if (c === 'KeyR' && !ev.repeat) actions.current.reapparaitre();
    };
    const surHaut = (ev) => {
      const c = ev.code;
      if (c === 'ArrowLeft' || c === 'KeyA') touches.current.gauche = false;
      if (c === 'ArrowRight' || c === 'KeyD') touches.current.droite = false;
      if (c === 'ArrowDown' || c === 'KeyS') touches.current.bas = false;
      if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') {
        touches.current.haut = false;
        if (e.saut && e.vy < -250) { e.vy *= 0.5; e.saut = false; }
      }
    };
    const surFlou = () => {
      touches.current = { gauche: false, droite: false, bas: false, haut: false };
      setPhase((p) => (p === 'jeu' ? 'pause' : p)); // on change de fenêtre : pause automatique
    };
    // Pause : P ou Échap (sauf si une fiche, la fin de partie ou une fenêtre du site est ouverte)
    const surPause = (ev) => {
      if (ev.code !== 'Escape' && ev.code !== 'KeyP') return;
      if (ev.repeat || phaseRef.current === 'intro' || actifRef.current || finiRef.current) return;
      const el = ev.target;
      if (el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.closest('.lumi, .modal-fond'))) return;
      ev.preventDefault();
      touches.current = { gauche: false, droite: false, bas: false, haut: false };
      setPhase((p) => (p === 'jeu' ? 'pause' : p === 'pause' ? 'jeu' : p));
    };
    window.addEventListener('keydown', surBas);
    window.addEventListener('keydown', surPause);
    window.addEventListener('keyup', surHaut);
    window.addEventListener('blur', surFlou);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(horloge);
      clearTimeout(minuteur);
      observateur.disconnect();
      window.removeEventListener('resize', surRedim);
      window.removeEventListener('keydown', surBas);
      window.removeEventListener('keydown', surPause);
      window.removeEventListener('keyup', surHaut);
      window.removeEventListener('blur', surFlou);
      document.body.classList.remove('jeu-actif');
      document.querySelectorAll('.jeu-sol, .jeu-visitee, [data-jeu-progres]').forEach((el) => {
        el.classList.remove('jeu-sol', 'jeu-bouton', 'jeu-rebond', 'jeu-glace', 'jeu-flash', 'jeu-visitee');
        el.removeAttribute('data-jeu-progres');
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dès que les œuvres sont chargées, on repositionne tout
  useEffect(() => {
    if (donnees) actions.current.mesurer?.();
  }, [donnees]);

  // ---- Actions (toujours la version la plus récente, pour le moteur) ----
  const commencer = () => {
    son.activer();
    setPhase('jeu');
    lumi('Bienvenue dans le terrain de jeu ! Observe les œuvres, ramasse les éclats et écrase les bugs. Touche H : je t’aiguille.', 'content');
  };

  const ouvrir = (j) => {
    const e = etat.current;
    e.vx = 0;
    touches.current = { gauche: false, droite: false, bas: false, haut: false };
    son.oeuvre();
    setActif(j);
    setReponse(null);
  };

  const fermer = () => {
    if (actif && resultats[actif.id] === undefined) refroidi.current[actif.id] = performance.now() + 1500;
    setActif(null);
    setReponse(null);
  };

  const repondre = (choixImagine) => {
    const inv = actif.inv;
    const juste = choixImagine === estImagine(inv);
    const apres = { ...resultats, [actif.id]: juste };
    setResultats(apres);
    setReponse({ juste });
    etat.current.point = { x: actif.x, y: actif.y }; // point de passage : R y ramène

    if (juste) {
      jeuRef.current.points += 200;
      flotter(particules.current, actif.x, actif.y - 20, '+200', '#7be3a1');
      emettre(particules.current, actif.x, actif.y, 18, ['#7be3a1', '#ffd34d', '#ffffff'], { vitesse: 220, haut: 120, vie: 0.7 });
      son.juste();
    } else {
      son.rate();
    }

    // Le jeu écrit dans la vraie page : la ligne de la salle est marquée dans le DOM
    const ligne = document.querySelectorAll('.salles > .salle')[actif.salle];
    const deLaSalle = jetons.filter((j) => j.salle === actif.salle);
    const faites = deLaSalle.filter((j) => apres[j.id] !== undefined).length;
    if (ligne) {
      ligne.dataset.jeuProgres = `${faites}/${deLaSalle.length}`;
      if (faites === deLaSalle.length) ligne.classList.add('jeu-visitee');
    }

    const verite = estImagine(inv) ? 'Cette invention est imaginée : elle vient du futur entrevu par le musée.' : 'C’était un fait réel.';
    let texte = juste ? `${tirer(['Bien vu !', 'Exact !', 'Tu as l’œil !'])} ${verite}` : `${tirer(['Pas tout à fait…', 'Presque !', 'Piège !'])} ${verite}`;
    const reste = jetons.find((j) => apres[j.id] === undefined);
    if (!reste) texte += ' Tu as tout observé !';
    else if (faites === deLaSalle.length) texte += ` Salle « ${donnees[actif.salle].nom} » visitée ! Cap sur la suivante.`;
    lumi(texte, juste ? 'content' : 'neutre');
  };

  const indice = () => {
    const e = etat.current;
    if (!suivant) return lumi('Tu as tout vu, bravo !', 'content', true);
    const salle = donnees?.[suivant.salle];
    const dy = suivant.y - (e.y - 22);
    const dx = suivant.x - e.x;
    let texte;
    if (Math.abs(dy) < 160 && Math.abs(dx) < 500) {
      texte = `Une œuvre de la salle « ${salle.nom} » est tout près, ${dx > 0 ? 'à droite' : 'à gauche'}.`;
    } else if (dy > 0) {
      texte = `Descends vers une œuvre de la salle « ${salle.nom} », environ ${Math.max(1, Math.round(dy / window.innerHeight))} écran plus bas. Astuce : ↓ te laisse traverser une plateforme, et en l’air il accélère ta chute.`;
    } else {
      texte = `Remonte vers une œuvre de la salle « ${salle.nom} ». Astuce : les courants d’air bleus te font monter si tu maintiens le saut, et les boutons sont des trampolines.`;
    }
    return lumi(texte, 'content', true);
  };

  const reapparaitre = () => {
    const e = etat.current;
    if (e.point) {
      e.x = e.point.x;
      e.y = e.point.y;
      e.vx = 0;
      e.vy = 0;
      window.scrollTo({ top: Math.max(0, e.y - window.innerHeight * 0.5), behavior: 'instant' });
      lumi('Retour au dernier point de passage !', 'neutre');
      return;
    }
    if (!actions.current.placerDepart?.()) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    lumi('Retour au départ !', 'neutre');
  };

  const rejouer = () => {
    document.querySelectorAll('.jeu-visitee, [data-jeu-progres]').forEach((el) => {
      el.classList.remove('jeu-visitee');
      el.removeAttribute('data-jeu-progres');
    });
    setResultats({});
    prises.current = new Set();
    setPrisesVue(new Set());
    jeuRef.current = nouveauJeu();
    setHud(HUD_INITIAL);
    bugs.current.forEach((b) => {
      b.vivant = true;
      noeudsBug.current[b.id]?.classList.remove('jeu-bug--ecrase');
    });
    placements.current = new Map();
    fxCourants.current = [];
    actions.current.mesurer?.();
    etat.current.point = null;
    etat.current.invuln = 0;
    etat.current.etourdi = 0;
    setBilan(null);
    setPhase('jeu');
    reapparaitre();
  };

  const basculerSon = () => setMuet(son.basculer());

  actions.current.ouvrir = ouvrir;
  actions.current.indice = indice;
  actions.current.reapparaitre = reapparaitre;
  actions.current.muet = basculerSon;

  // Échap ferme la fiche
  useEffect(() => {
    if (!actif) return undefined;
    const surEchap = (ev) => { if (ev.key === 'Escape') fermer(); };
    window.addEventListener('keydown', surEchap);
    return () => window.removeEventListener('keydown', surEchap);
  });

  useEffect(() => {
    if (actif && !reponse) panneauRef.current?.querySelector('button')?.focus();
  }, [actif, reponse]);
  useEffect(() => {
    if (reponse) continuerRef.current?.focus();
  }, [reponse]);

  // Fin de partie : bilan, records, étoiles
  useEffect(() => {
    if (!fini) return undefined;
    const J = jeuRef.current;
    const temps = Math.floor(J.temps);
    const bonus = Math.max(0, TEMPS_BONUS - temps) * 2;
    const totalPoints = J.points + bonus;
    let recordPoints = totalPoints;
    let recordQuiz = score;
    try {
      const ancienPts = Number(localStorage.getItem('jeu:points'));
      if (ancienPts > recordPoints) recordPoints = ancienPts;
      localStorage.setItem('jeu:points', String(recordPoints));
      const ancienQuiz = Number(localStorage.getItem('jeu:meilleur'));
      if (ancienQuiz > recordQuiz) recordQuiz = ancienQuiz;
      localStorage.setItem('jeu:meilleur', String(recordQuiz));
    } catch { /* stockage indisponible */ }
    const ratio = total ? score / total : 0;
    setBilan({
      temps, bonus, totalPoints, recordPoints, recordQuiz,
      eclats: J.eclats, bugs: J.bugs,
      etoiles: ratio === 1 ? 3 : ratio >= 0.6 ? 2 : 1,
      nouveauRecord: totalPoints >= recordPoints,
    });
    son.fin();
    const t = setTimeout(() => lumi(score === total ? 'Sans faute ! Tu connais le futur mieux que moi.' : 'Visite terminée ! Rejoue pour améliorer ton score.', 'content'), 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fini]);

  // Commandes tactiles
  const tenir = (cle) => ({
    onPointerDown: (ev) => { ev.preventDefault(); if (!pauseRef.current) touches.current[cle] = true; },
    onPointerUp: () => { touches.current[cle] = false; },
    onPointerLeave: () => { touches.current[cle] = false; },
    onPointerCancel: () => { touches.current[cle] = false; },
  });
  const relacherSaut = () => {
    touches.current.haut = false;
    const e = etat.current;
    if (e.saut && e.vy < -250) { e.vy *= 0.5; e.saut = false; }
  };

  const inv = actif?.inv;
  const nomSalle = (i) => donnees?.[i]?.nom ?? '';
  const totalBugs = ennemis.length;

  return createPortal(
    <div className="jeu-racine">
      {/* Calque en coordonnées « document » : il défile avec la page */}
      <div className="jeu-calque" aria-hidden="true">
        {courants.map((c) => (
          <div key={c.id} className="jeu-courant" style={{ left: c.x - COURANT_DEMI, top: c.top, width: COURANT_DEMI * 2, height: c.bottom - c.top }} />
        ))}
        {gemmes.map((g) => (
          <div
            key={g.id}
            className={`jeu-gemme${prisesVue.has(g.id) ? ' jeu-gemme--prise' : ''}`}
            style={{ left: g.x - TAILLE_GEMME / 2, top: g.y - TAILLE_GEMME / 2 }}
          />
        ))}
        {jetons.map((j) => {
          const r = resultats[j.id];
          return (
            <div
              key={j.id}
              className={`jeu-jeton ${r === undefined ? 'jeu-jeton--neuf' : r ? 'jeu-jeton--juste' : 'jeu-jeton--rate'}`}
              style={{ left: j.x - TAILLE_JETON / 2, top: j.y - TAILLE_JETON / 2 }}
            >
              {r === undefined ? '?' : r ? '✓' : '•'}
            </div>
          );
        })}
        {ennemis.map((id) => (
          <div
            key={id}
            className="jeu-bug"
            ref={(n) => { if (n) noeudsBug.current[id] = n; else delete noeudsBug.current[id]; }}
          >
            <svg className="jeu-bug__corps" viewBox="0 0 30 22" width="30" height="22">
              <g className="jeu-bug__pattes" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" fill="none">
                <path d="M6 15 L2 21 M12 17 L10 22 M19 17 L21 22 M25 15 L29 21" />
              </g>
              <path d="M10 5 L7 1 M20 5 L23 1" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" fill="none" />
              <path d="M3 16 C3 7 9 3 15 3 C21 3 27 7 27 16 Z" fill="#C0182F" stroke="#1a1a1a" strokeWidth="1.5" />
              <circle cx="11" cy="11" r="3" fill="#fff" />
              <circle cx="19" cy="11" r="3" fill="#fff" />
              <circle cx="12" cy="11.5" r="1.4" fill="#1a1a1a" />
              <circle cx="20" cy="11.5" r="1.4" fill="#1a1a1a" />
            </svg>
          </div>
        ))}
        <div ref={lucioleRef} className="jeu-luciole" />
        <img ref={spriteRef} className="jeu-pingu" src={pinguImg} alt="" width={LARGEUR_SPRITE} height={HAUTEUR_SPRITE} draggable="false" />
      </div>

      <canvas ref={canvasRef} className="jeu-canvas" aria-hidden="true" />

      {/* Rail : où je suis sur la page, où sont les œuvres */}
      <div className="jeu-rail" aria-hidden="true">
        {jetons.map((j) => (
          <span
            key={j.id}
            className={`jeu-rail__point ${resultats[j.id] === undefined ? '' : resultats[j.id] ? 'jeu-rail__point--juste' : 'jeu-rail__point--rate'}`}
            style={{ top: `${(j.y / hauteurDoc) * 100}%` }}
          />
        ))}
        <span ref={railRef} className="jeu-rail__pingu" />
      </div>

      <div className="jeu-hud" role="region" aria-label="Visite avec Lumi">
        <p className="jeu-hud__obj" aria-live="polite">
          {erreur
            ? 'Impossible de charger les œuvres.'
            : !donnees
              ? 'Chargement des œuvres…'
              : total === 0
                ? 'Cherche la section des salles : les œuvres y apparaissent.'
                : suivant
                  ? <><span className="jeu-hud__fleche" aria-hidden="true">{fleche}</span> Objectif : une œuvre de la salle « {nomSalle(suivant.salle)} »</>
                  : 'Toutes les œuvres sont observées !'}
        </p>
        <p className="jeu-hud__score">
          Œuvres {fait}/{total} · <strong>{hud.points} pts</strong>
          {hud.combo > 1 && <strong className="jeu-hud__combo"> ×{hud.combo}</strong>}
          {' '}· ◆ {hud.eclats} · bugs {hud.bugs}/{totalBugs} · {formatTemps(hud.temps)}
        </p>
        <button type="button" className="btn btn--discret" onClick={(ev) => { indice(); ev.currentTarget.blur(); }}>Aide (H)</button>
        <button type="button" className="btn btn--discret" aria-pressed={muet} onClick={(ev) => { basculerSon(); ev.currentTarget.blur(); }}>{muet ? 'Son coupé' : 'Son (M)'}</button>
        <button type="button" className="btn btn--discret" onClick={(ev) => { if (phase === 'jeu') setPhase('pause'); ev.currentTarget.blur(); }}>Pause (P)</button>
        <button type="button" className="btn btn--discret" onClick={onQuitter}>Quitter</button>
      </div>

      <div className="jeu-pad" aria-hidden="true">
        <button type="button" {...tenir('gauche')}>◀</button>
        <button type="button" {...tenir('droite')}>▶</button>
        <button
          type="button"
          onPointerDown={(ev) => { ev.preventDefault(); if (!pauseRef.current) { etat.current.tampon = TAMPON; touches.current.haut = true; } }}
          onPointerUp={relacherSaut}
          onPointerLeave={relacherSaut}
          onPointerCancel={relacherSaut}
        >▲</button>
        <button type="button" {...tenir('bas')}>▼</button>
        <button type="button" onPointerDown={(ev) => { ev.preventDefault(); if (!pauseRef.current) etat.current.demandeGlisse = 0.15; }}>⇢</button>
      </div>

      {phase === 'intro' && (
        <div className="jeu-fond">
          <div className="jeu-panneau jeu-panneau--texte" role="dialog" aria-modal="true" aria-labelledby="jeu-intro">
            <div>
              <h2 id="jeu-intro">Le pingouin prend la page</h2>
              <p>
                Les souvenirs du futur s’effacent… Traverse la page du musée avec Pingu : titres, boutons et cadres deviennent
                plateformes, trampolines ou glace. Les œuvres sont cachées au hasard sur la page, à chaque partie. Observe chaque œuvre et devine si elle est <strong>réelle ou imaginée</strong>.
              </p>
              <ul className="jeu-touches">
                <li><kbd>←</kbd> <kbd>→</kbd> ou <kbd>Q</kbd> <kbd>D</kbd> : courir</li>
                <li><kbd>↑</kbd> ou <kbd>Espace</kbd> : sauter (deux fois), <strong>maintenu en chute : planer</strong></li>
                <li><kbd>Maj</kbd> ou <kbd>C</kbd> : glisser sur le ventre, écrase les bugs</li>
                <li><kbd>↓</kbd> : traverser une plateforme, ou chuter plus vite</li>
                <li>Dans un <strong>courant d’air</strong> bleu, maintiens le saut pour remonter</li>
                <li><kbd>H</kbd> aide · <kbd>R</kbd> point de passage · <kbd>P</kbd> pause · <kbd>M</kbd> son</li>
              </ul>
              <p className="cartel">Ramasse les ◆ éclats en enchaînant (combo ×5). Évite les bugs sur le côté : ils te repoussent.</p>
              <div className="jeu-choix">
                <button type="button" className="btn" onClick={commencer} autoFocus>Jouer</button>
                <button type="button" className="btn btn--discret" onClick={onQuitter}>Retour au musée</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {phase === 'pause' && !actif && !fini && (
        <div className="jeu-fond">
          <div className="jeu-panneau jeu-panneau--texte" role="dialog" aria-modal="true" aria-labelledby="jeu-pause">
            <div>
              <h2 id="jeu-pause">Pause</h2>
              <p className="cartel">{fait}/{total} œuvres · {hud.points} pts · {formatTemps(hud.temps)}</p>
              <div className="jeu-choix">
                <button type="button" className="btn" onClick={() => setPhase('jeu')} autoFocus>Reprendre</button>
                <button type="button" className="btn btn--discret" aria-pressed={muet} onClick={basculerSon}>{muet ? 'Réactiver le son' : 'Couper le son'}</button>
                <button type="button" className="btn btn--discret" onClick={onQuitter}>Quitter</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {actif && inv && (
        <div className="jeu-fond">
          <div ref={panneauRef} className="jeu-panneau" role="dialog" aria-modal="true" aria-labelledby="jeu-oeuvre">
            <div>
              <p className="cartel">{nomSalle(actif.salle)}</p>
              <h2 id="jeu-oeuvre">{inv.titre}</h2>
              <p>{inv.texte}</p>
              {!reponse && (
                <>
                  <p><strong>Fait réel ou imaginé ?</strong></p>
                  <div className="jeu-choix">
                    <button type="button" className="btn" onClick={() => repondre(false)}>Fait réel</button>
                    <button type="button" className="btn" onClick={() => repondre(true)}>Imaginé</button>
                    <button type="button" className="btn btn--discret" onClick={fermer}>Plus tard</button>
                  </div>
                </>
              )}
              {reponse && (
                <div role="status">
                  <p>
                    <span className={estImagine(inv) ? 'tag tag--imagine' : 'tag'}>{estImagine(inv) ? 'Imaginé' : 'Fait réel'}</span>{' '}
                    <span className="cartel">{inv.annee}</span>
                  </p>
                  <p><strong>{reponse.juste ? 'Bonne réponse ! +200 pts' : 'Raté, ce sera pour la prochaine fois.'}</strong></p>
                  <button ref={continuerRef} type="button" className="btn" onClick={fermer}>Continuer</button>
                </div>
              )}
            </div>
            {inv.image && (
              <figure className="jeu-visuel">
                <img src={inv.image} alt={`Illustration : ${inv.titre}`} />
              </figure>
            )}
          </div>
        </div>
      )}

      {fini && bilan && (
        <div className="jeu-fond">
          <div className="jeu-panneau jeu-panneau--fin" role="dialog" aria-modal="true" aria-labelledby="jeu-fin">
            <div>
              <h2 id="jeu-fin">Visite terminée</h2>
              <p className="jeu-etoiles" aria-label={`${bilan.etoiles} étoiles sur 3`}>{'★'.repeat(bilan.etoiles)}{'☆'.repeat(3 - bilan.etoiles)}</p>
              <p className="jeu-gros">{score} / {total}</p>
              <p>
                {score === total ? 'Sans faute : le futur n’a plus de secret pour toi.'
                  : score >= total / 2 ? 'Beau parcours ! Certaines inventions du futur t’ont encore échappé.'
                  : 'Les souvenirs du futur s’effacent vite… Une deuxième visite ?'}
              </p>
              <dl className="jeu-bilan">
                <div><dt>Éclats</dt><dd>{bilan.eclats} / {gemmes.length}</dd></div>
                <div><dt>Bugs écrasés</dt><dd>{bilan.bugs} / {totalBugs}</dd></div>
                <div><dt>Temps</dt><dd>{formatTemps(bilan.temps)}</dd></div>
                <div><dt>Bonus de rapidité</dt><dd>+{bilan.bonus}</dd></div>
                <div className="jeu-bilan__total"><dt>Total</dt><dd>{bilan.totalPoints} pts</dd></div>
              </dl>
              <p className="cartel">
                {bilan.nouveauRecord ? 'Nouveau record !' : `Record : ${bilan.recordPoints} pts`} · Meilleur quiz : {bilan.recordQuiz} / {total}
              </p>
              <div className="jeu-choix">
                <button type="button" className="btn" onClick={rejouer} autoFocus>Rejouer</button>
                <button type="button" className="btn btn--discret" onClick={onQuitter}>Retour au musée</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}