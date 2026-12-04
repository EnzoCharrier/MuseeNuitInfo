import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api.js";
import CarteTCG from "./CarteTCG.jsx";
import Booster from "./Booster.jsx";
import Croupier from "./Croupier.jsx";
import PluieJetons from "./PluieJetons.jsx";
import { analyser, cote, CIBLES, PROBA_MAX } from "../probabilites.js";
import { lireJetons, ecrireJetons, serieActuelle, avancerSerie, gainsDuTirage } from "../jetons.js";
import { jouer } from "../sons.js";
import { normaliserAlbum } from "../cartes.js";

export default function Album() {
  const [cartes, setCartes] = useState([]);
  const [theme, setTheme] = useState("Tous");
  const [erreur, setErreur] = useState("");

  const [jetons, setJetons] = useState(lireJetons);
  const [serie, setSerie] = useState(serieActuelle);
  const [pari, setPari] = useState({ cible: null, mise: 10 });
  const [pluie, setPluie] = useState(0);
  const [commentaire, setCommentaire] = useState(null); // null | { charge: true } | { texte }
  const clicsEnseigne = useRef(0);
  const oeufTrouve = useRef(false);

  const charger = () =>
    api("/album")
      .then((rows) => { setErreur(""); setCartes(normaliserAlbum(rows)); })
      .catch((e) => setErreur(e.message));

  useEffect(() => { charger(); }, []);

  const analyse = useMemo(() => analyser(cartes), [cartes]);

  // Règlement d'un booster : gains en jetons + résultat du pari. Renvoie le texte affiché dans l'overlay.
  function regler(obtenues) {
    const jours = avancerSerie();
    setSerie(jours);
    const gain = gainsDuTirage(obtenues) + Math.min(jours, 7) * 2;

    let net = 0;
    let phrasePari = "";
    const cible = pari.cible && CIBLES[pari.cible];
    if (cible && analyse && pari.mise <= lireJetons()) {
      const p = cible.proba(analyse);
      if (p <= PROBA_MAX) {
        const c = cote(p);
        if (cible.gagne(obtenues)) {
          net = Math.round(pari.mise * (c - 1));
          phrasePari = ` Pari gagné (×${c}) : +${net} jetons !`;
          jouer("gain");
        } else {
          net = -pari.mise;
          phrasePari = ` Pari perdu : −${pari.mise} jetons.`;
          jouer("perdu");
        }
      }
    }

    ecrireJetons(lireJetons() + gain + net);
    setJetons(lireJetons());
    commenter(obtenues, jours);
    setPari((p) => ({ ...p, cible: null }));
    return `+${gain} jetons (nouvelles cartes, raretés, série de ${jours} jour${jours > 1 ? "s" : ""}).${phrasePari}`;
  }

  // Le croupier IA commente le booster (le serveur relit les cartes en base)
  function commenter(obtenues, jours) {
    setCommentaire({ charge: true });
    api("/croupier", {
      method: "POST",
      silencieux: true,
      body: JSON.stringify({ mode: "commentaire", ids: obtenues.map((c) => c.id), jetons: lireJetons(), serie: jours }),
    })
      .then((r) => setCommentaire({ texte: r.texte }))
      .catch(() => setCommentaire(null)); // IA indisponible : on n'affiche simplement rien
  }

  // Easter egg : 7 clics sur l'enseigne néon = 777
  function enseigneCliquee() {
    clicsEnseigne.current += 1;
    if (clicsEnseigne.current >= 7 && !oeufTrouve.current) {
      oeufTrouve.current = true;
      ecrireJetons(lireJetons() + 77);
      setJetons(lireJetons());
      setPluie((n) => n + 1);
      jouer("jackpot");
    }
  }

  const themes = ["Tous", ...new Set(cartes.map((c) => c.thematique).filter(Boolean))];
  const affichees = theme === "Tous" ? cartes : cartes.filter((c) => c.thematique === theme);
  const possedees = cartes.filter((c) => c.quantite > 0).length;
  const pourcentage = cartes.length ? Math.round((possedees / cartes.length) * 100) : 0;

  return (
    <section className="tcg-page conteneur">
      <div className="tcg-entete">
        <div>
          <h1 className="enseigne-neon" onClick={enseigneCliquee}>Salle des jeux</h1>
          <p className="tcg-sous-titre">Collectionne les réussites de l’Humanité, une carte à la fois.</p>
        </div>
        <Booster onOuvert={charger} onTirage={regler} album={cartes} commentaire={commentaire} />
      </div>

      {erreur && <p className="tcg-erreur" role="alert">{erreur}</p>}
      {pluie > 0 && <PluieJetons key={pluie} />}

      <div className="tcg-tableau">
        <div className="tcg-jetons">
          <p className="tcg-jetons__titre">Mes jetons</p>
          <p className="tcg-jetons__nombre">
            <span className="tcg-jeton-icone" aria-hidden="true" />
            <span className="compteur-jetons" aria-live="polite">{jetons}</span>
          </p>
          <p className="tcg-jetons__serie">
            {serie > 0 ? `🔥 ${serie} jour${serie > 1 ? "s" : ""} de suite` : "Ouvre un booster pour lancer ta série"}
          </p>
          <p className="tcg-jetons__note">Jetons virtuels : aucun argent réel.</p>
        </div>
        <Croupier cartes={cartes} jetons={jetons} serie={serie} pari={pari} onPari={setPari} />
      </div>

      <div className="tcg-progression">
        <p>
          <span className="compteur-jetons">{possedees} / {cartes.length}</span> cartes découvertes
        </p>
        <div
          className="tcg-barre"
          role="progressbar"
          aria-label="Progression de la collection"
          aria-valuenow={pourcentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div style={{ width: `${pourcentage}%` }} />
        </div>
      </div>

      <div className="tcg-filtres">
        {themes.map((t) => (
          <button
            key={t}
            type="button"
            className={`tcg-chip ${t === theme ? "actif" : ""}`}
            aria-pressed={t === theme}
            onClick={() => setTheme(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="tcg-grille">
        {affichees.map((c) => (
          <CarteTCG
            key={c.id}
            carte={c}
            total={cartes.length}
            verrouillee={c.quantite === 0}
            retournee
            inclinable
          />
        ))}
      </div>
    </section>
  );
}