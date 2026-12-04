import { analyser, cote, CIBLES, MISES, PROBA_MAX } from "../croupier.js";

const pct = (p) => `${Math.round(p * 100)} %`;

/**
 * Croupier : explique les probabilités du prochain booster et propose un pari en jetons virtuels.
 * Composant contrôlé : le pari { cible, mise } vit dans Album.
 */
export default function Croupier({ cartes, jetons, pari, onPari }) {
  const a = analyser(cartes);
  if (!a) return null;

  const conseil = a.manquantes === 0
    ? "Collection complète, bravo ! Il ne reste qu'à admirer ton album."
    : `Il te manque ${a.manquantes} carte${a.manquantes > 1 ? "s" : ""}${a.theme ? `, surtout en « ${a.theme.nom} » (${a.theme.manque})` : ""}. `
      + `Ton prochain booster a ${pct(a.pNouvelle)} de chances d'en contenir au moins une nouvelle.`;

  return (
    <aside className="croupier" aria-label="Le croupier">
      <div className="croupier__tete">
        <span className="croupier__avatar" aria-hidden="true">🎩</span>
        <p className="croupier__bulle" aria-live="polite">{conseil}</p>
      </div>

      <fieldset className="croupier__paris">
        <legend>Un pari sur ton prochain booster ? (jetons virtuels)</legend>
        {Object.entries(CIBLES).map(([id, cible]) => {
          const p = cible.proba(a);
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
              <span>{cible.libelle}</span>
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
          Chaque booster contient 3 cartes tirées au hasard dans l'album. La chance de n'avoir <em>aucune</em> carte
          nouvelle est (cartes déjà possédées ÷ total)³ ; la chance d'en avoir au moins une est donc 1 − ce résultat.
          La cote est 0,9 ÷ probabilité : plus c'est improbable, plus ça rapporte, avec un petit avantage pour la maison.
          Ce sont des estimations : le vrai tirage peut favoriser certaines raretés.
        </p>
      </details>
    </aside>
  );
}
