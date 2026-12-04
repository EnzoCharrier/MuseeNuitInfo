import { useEffect, useRef, useState } from "react";
import { api } from "../api.js";
import { analyser, cote, CIBLES, MISES, PROBA_MAX } from "../probabilites.js";

const pct = (p) => `${Math.round(p * 100)} %`;
const SUGGESTIONS = ["Quelle thématique me manque le plus ?", "Explique-moi les cotes", "Que faire de mes jetons ?"];

/**
 * Croupier IA : le serveur calcule les chiffres et le modèle les met en phrases.
 * Si l'IA est indisponible, le conseil local (calculé ici) prend le relais.
 * Composant contrôlé pour le pari : { cible, mise } vit dans Album.
 */
export default function Croupier({ cartes, jetons, serie, pari, onPari }) {
  const a = analyser(cartes);
  const cle = a ? `${a.possedees}/${a.total}` : null;

  const [ia, setIa] = useState({ etat: "attente", texte: "" }); // attente | chargement | ok | indispo
  const [question, setQuestion] = useState("");
  const [echange, setEchange] = useState(null); // { question, charge, texte, erreur }
  const contexte = useRef({ jetons, serie });
  contexte.current = { jetons, serie };

  const demander = (corps) =>
    api("/croupier", { method: "POST", silencieux: true, body: JSON.stringify({ ...corps, ...contexte.current }) });

  // Nouveau conseil quand la collection change (et au premier chargement)
  useEffect(() => {
    if (!cle) return;
    let annule = false;
    setIa((s) => ({ ...s, etat: "chargement" }));
    demander({ mode: "conseil" })
      .then((r) => !annule && setIa({ etat: "ok", texte: r.texte }))
      .catch(() => !annule && setIa({ etat: "indispo", texte: "" }));
    return () => { annule = true; };
  }, [cle]);

  async function poser(texte) {
    const t = texte.trim();
    if (!t || echange?.charge) return;
    setQuestion("");
    setEchange({ question: t, charge: true });
    try {
      const r = await demander({ mode: "question", question: t });
      setEchange({ question: t, texte: r.texte });
    } catch {
      setEchange({ question: t, erreur: true });
    }
  }

  if (!a) return null;

  const conseilLocal = a.manquantes === 0
    ? "Collection complète, bravo ! Il ne reste qu'à admirer ton album."
    : `Il te manque ${a.manquantes} carte${a.manquantes > 1 ? "s" : ""}${a.theme ? `, surtout en « ${a.theme.nom} » (${a.theme.manque})` : ""}. `
      + `Ton prochain booster a ${pct(a.pNouvelle)} de chances d'en contenir au moins une nouvelle.`;

  const bulle = ia.etat === "ok" ? ia.texte : ia.etat === "chargement" || ia.etat === "attente" ? "Le croupier bat les cartes…" : conseilLocal;

  return (
    <aside className="croupier" aria-label="Le croupier">
      <div className="croupier__tete">
        <span className="croupier__avatar" aria-hidden="true">🎩</span>
        <div>
          <p className="croupier__badge">{ia.etat === "ok" ? "Croupier IA" : "Croupier"}</p>
          <p className="croupier__bulle" aria-live="polite">{bulle}</p>
        </div>
      </div>

      <div className="croupier__dialogue">
        <div className="croupier__suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="tcg-chip" disabled={echange?.charge} onClick={() => poser(s)}>
              {s}
            </button>
          ))}
        </div>
        <form className="croupier__form" onSubmit={(e) => { e.preventDefault(); poser(question); }}>
          <label className="croupier__label" htmlFor="question-croupier">Demande au croupier</label>
          <input
            id="question-croupier"
            className="croupier__champ"
            type="text"
            maxLength={200}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ex. : c'est quoi une carte épique ?"
          />
          <button type="submit" className="btn tcg-btn-secondaire" disabled={!question.trim() || echange?.charge}>Envoyer</button>
        </form>
        {echange && (
          <div className="croupier__echange" aria-live="polite">
            <p className="croupier__question">{echange.question}</p>
            <p className="croupier__reponse">
              {echange.charge ? "…" : echange.erreur ? "Le croupier IA est indisponible pour le moment, réessaie plus tard." : echange.texte}
            </p>
          </div>
        )}
      </div>

      <fieldset className="croupier__paris">
        <legend>Un pari sur ton prochain booster ? (jetons virtuels)</legend>
        {Object.entries(CIBLES).map(([id, c]) => {
          const p = c.proba(a);
          const refuse = p > PROBA_MAX;
          const actif = pari.cible === id;
          return (
            <button
              key={id}
              type="button"
              className={`croupier__pari ${actif ? "actif" : ""}`}
              aria-pressed={actif}
              disabled={refuse}
              onClick={() => onPari({ ...pari, cible: actif ? null : id })}
            >
              <span>{c.libelle}</span>
              <span className="croupier__cote">
                {refuse ? "Trop certain, pari refusé" : `${pct(p)} · cote ×${cote(p)}`}
              </span>
            </button>
          );
        })}

        <div className="croupier__mises" role="group" aria-label="Mise">
          {MISES.map((m) => (
            <button
              key={m}
              type="button"
              className={`tcg-chip ${pari.mise === m ? "actif" : ""}`}
              aria-pressed={pari.mise === m}
              disabled={m > jetons}
              onClick={() => onPari({ ...pari, mise: m })}
            >
              {m} jetons
            </button>
          ))}
        </div>
      </fieldset>

      <details className="croupier__calcul">
        <summary>Comment je calcule ?</summary>
        <p>
          Chaque carte du booster tire d'abord une rareté (70 % commune, 20 % rare, 8 % épique, 2 % légendaire), puis une
          carte au hasard parmi celles de cette rareté. Pour une carte, la chance d'être nouvelle est la somme, rareté par
          rareté, de (taux × part de cartes que tu n'as pas). Avec 3 cartes, la chance d'en avoir au moins une est
          1 − (1 − p)³. La cote est 0,9 ÷ probabilité : plus c'est improbable, plus ça rapporte, avec un petit avantage
          pour la maison.
        </p>
      </details>
    </aside>
  );
}