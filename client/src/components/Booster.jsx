import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import CarteTCG, { enseigneDe } from "./CarteTCG.jsx";
import PluieJetons from "./PluieJetons.jsx";
import { jouer, estMuet, basculerMuet } from "../sons.js";
import { enrichir } from "../cartes.js";

const SYMBOLES = ["♠", "♥", "♦", "♣", "7"];
const REPOS = ["♠", "♥", "♦"];
const alea = () => SYMBOLES[Math.floor(Math.random() * SYMBOLES.length)];

// Symboles où s'arrêtent les rouleaux : l'enseigne de chaque carte, ou 7-7-7 si une légendaire sort
function symbolesFinaux(cartes) {
  if (cartes.some((c) => c.rareteNum === 4)) return ["7", "7", "7"];
  return [0, 1, 2].map((i) => enseigneDe(cartes[i % cartes.length]?.thematique)[1]);
}

/**
 * Machine à sous : on tire le levier (souris, doigt ou clavier) pour ouvrir le booster du jour.
 * Props :
 *  - onOuvert : appelé quand l'overlay est fermé (l'album se recharge)
 *  - onTirage : appelé avec les cartes obtenues, renvoie le texte du bilan (jetons, pari)
 */
export default function Booster({ onOuvert, onTirage, album, commentaire }) {
  const [disponible, setDisponible] = useState(false);
  const [cartes, setCartes] = useState(null);
  const [retournees, setRetournees] = useState([]);
  const [erreur, setErreur] = useState("");
  const [bilan, setBilan] = useState("");

  // Machine
  const [enCours, setEnCours] = useState(false);
  const [rotation, setRotation] = useState(false);
  const [symboles, setSymboles] = useState(REPOS);
  const [arretes, setArretes] = useState([false, false, false]);
  const [jackpot, setJackpot] = useState(false);
  const [pluie, setPluie] = useState(0);
  const [muet, setMuet] = useState(estMuet);

  // Levier
  const [bas, setBas] = useState(false);
  const [glisse, setGlisse] = useState(false);
  const [tirage, setTirage] = useState(0);
  const drag = useRef({ actif: false, y0: 0, declenche: false });

  const dialogRef = useRef(null);
  const timers = useRef([]);
  const intervalle = useRef(null);
  const arretesRef = useRef([false, false, false]);
  const tirageRef = useRef(onTirage);
  tirageRef.current = onTirage;
  const albumRef = useRef(album);
  albumRef.current = album;

  useEffect(() => {
    api("/booster/statut")
      .then((s) => setDisponible(s.disponible))
      .catch(() => {});
    return () => {
      timers.current.forEach(clearTimeout);
      clearInterval(intervalle.current);
    };
  }, []);

  const attendre = (ms) => new Promise((resolve) => timers.current.push(setTimeout(resolve, ms)));

  function arreter(i, symbole) {
    arretesRef.current[i] = true;
    setArretes([...arretesRef.current]);
    setSymboles((s) => s.map((x, j) => (j === i ? symbole : x)));
    jouer("arret");
  }

  async function tirer() {
    if (!disponible || enCours) return;
    setErreur("");
    setBilan("");
    setJackpot(false);
    setEnCours(true);
    setRotation(true);
    arretesRef.current = [false, false, false];
    setArretes([false, false, false]);

    jouer("levier");
    setBas(true);
    attendre(380).then(() => setBas(false));

    const reduit = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!reduit) {
      intervalle.current = setInterval(() => {
        setSymboles((s) => s.map((x, i) => (arretesRef.current[i] ? x : alea())));
        jouer("cliquetis");
      }, 90);
    }

    let brut;
    try {
      // Les rouleaux tournent au moins 1,3 s, même si le serveur répond plus vite
      [brut] = await Promise.all([api("/booster", { method: "POST" }), attendre(1300)]);
    } catch (e) {
      clearInterval(intervalle.current);
      setErreur(e.message);
      setRotation(false);
      setEnCours(false);
      setSymboles(REPOS);
      return;
    }

    // POST /booster ne renvoie que id, rareté (nombre), nom et image : on complète avec l'album
    const obtenues = enrichir(brut, albumRef.current);
    const finaux = symbolesFinaux(obtenues);
    const aJackpot = obtenues.some((c) => c.rareteNum === 4);
    for (let i = 0; i < 3; i++) {
      if (i > 0) await attendre(450);
      arreter(i, finaux[i]);
    }
    clearInterval(intervalle.current);
    setRotation(false);

    setBilan(tirageRef.current?.(obtenues) ?? "");
    setDisponible(false);

    if (aJackpot) {
      setJackpot(true);
      setPluie((n) => n + 1);
      jouer("jackpot");
      await attendre(1300);
    } else {
      await attendre(500);
    }
    setCartes(obtenues);
    setRetournees([]);
    setEnCours(false);
  }

  // Glisser le levier vers le bas (souris / doigt). Un simple clic ou Entrée / Espace le tire aussi.
  function pointerDown(e) {
    if (!disponible || enCours) return;
    drag.current = { actif: true, y0: e.clientY, declenche: false };
    setGlisse(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function pointerMove(e) {
    if (!drag.current.actif) return;
    const d = Math.max(0, Math.min(1, (e.clientY - drag.current.y0) / 70));
    setTirage(d);
    if (d >= 1 && !drag.current.declenche) {
      drag.current.declenche = true;
      tirer();
    }
  }
  function pointerUp() {
    drag.current.actif = false;
    setGlisse(false);
    setTirage(0);
  }
  function clic() {
    if (drag.current.declenche) { drag.current.declenche = false; return; }
    tirer();
  }

  function fermer() {
    setCartes(null);
    setJackpot(false);
    onOuvert?.();
  }

  // Overlay accessible : focus à l'ouverture, Échap pour fermer, Tab reste dans la fenêtre
  useEffect(() => {
    if (!cartes) return;
    const dialog = dialogRef.current;
    dialog?.focus();

    function touche(e) {
      if (e.key === "Escape") return fermer();
      if (e.key !== "Tab") return;
      const focusables = dialog.querySelectorAll("button:not(:disabled)");
      if (!focusables.length) return;
      const premier = focusables[0];
      const dernier = focusables[focusables.length - 1];
      const actif = document.activeElement;
      if (e.shiftKey && (actif === premier || actif === dialog)) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && actif === dernier) {
        e.preventDefault();
        premier.focus();
      }
    }
    document.addEventListener("keydown", touche);
    return () => document.removeEventListener("keydown", touche);
  }, [cartes]);

  const retourner = (i) => {
    if (retournees.includes(i)) return;
    jouer("retourne");
    setRetournees((r) => [...r, i]);
  };
  const toutRetourner = () => {
    jouer("retourne");
    setRetournees(cartes.map((_, i) => i));
  };
  const toutVu = cartes && retournees.length === cartes.length;

  const bloque = !disponible || enCours;

  return (
    <div className="machine-zone">
      <div className={`machine ${jackpot ? "jackpot" : ""}`}>
        <div className="machine__corps">
          <button
            type="button"
            className="machine__muet"
            aria-pressed={muet}
            aria-label={muet ? "Activer le son" : "Couper le son"}
            onClick={() => setMuet(basculerMuet())}
          >
            {muet ? "🔇" : "🔊"}
          </button>
          <p className="machine__titre" aria-hidden="true">Jackpot</p>
          <div className="machine__rouleaux" aria-hidden="true">
            {symboles.map((s, i) => (
              <div key={i} className={`rouleau ${rotation && !arretes[i] ? "tourne" : ""}`} data-s={s}>
                <span className="rouleau__symbole">{s}</span>
              </div>
            ))}
          </div>
          <p className="machine__etat" aria-live="polite">
            {enCours ? "Les rouleaux tournent…" : disponible ? "Tire le levier pour ouvrir ton booster du jour" : "Prochain booster demain"}
          </p>
        </div>

        <button
          type="button"
          className={`levier ${bas ? "bas" : ""} ${glisse ? "glisse" : ""}`}
          style={glisse ? { "--tirage": tirage } : undefined}
          disabled={bloque}
          aria-label="Tirer le levier pour ouvrir le booster du jour"
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={pointerUp}
          onClick={clic}
        >
          <span className="levier__tige" />
          <span className="levier__boule" />
          <span className="levier__socle" />
        </button>
      </div>

      {erreur && <p className="tcg-erreur" role="alert">{erreur}</p>}
      {pluie > 0 && <PluieJetons key={pluie} />}

      {cartes && (
        <div
          className="tcg-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Ouverture du booster"
          tabIndex={-1}
          ref={dialogRef}
        >
          <h2>Ton booster</h2>
          <p className="tcg-consigne" aria-live="polite">
            {toutVu ? "Voilà ce que tu as obtenu !" : "Clique sur les cartes pour les retourner"}
          </p>

          <div className="tcg-booster-cartes">
            {cartes.map((c, i) => {
              const vue = retournees.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  className={`tcg-carte-bouton ${vue ? "deja" : ""}`}
                  onClick={() => retourner(i)}
                  aria-label={vue ? `${c.nom}, ${c.rarete}` : `Retourner la carte ${i + 1}`}
                >
                  <CarteTCG carte={c} retournee={vue} />
                  {vue && c.nouvelle && <span className="tcg-nouvelle">NOUVELLE</span>}
                </button>
              );
            })}
          </div>

          {bilan && <p className="tcg-bilan" aria-live="polite">{bilan}</p>}
          {commentaire && (
            <p className="tcg-commentaire" aria-live="polite">
              🎩 {commentaire.charge ? "Le croupier regarde tes cartes…" : commentaire.texte}
            </p>
          )}

          <div className="tcg-actions">
            {!toutVu && (
              <button type="button" className="btn tcg-btn-secondaire" onClick={toutRetourner}>
                Tout retourner
              </button>
            )}
            <button type="button" className="btn btn-jeton" onClick={fermer}>
              {toutVu ? "Ajouter à ma collection" : "Fermer"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}