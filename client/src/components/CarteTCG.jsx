// En base : "/images/inventions/xxx.svg" -> fichiers dans client/public/images/inventions/
// Vite les sert à la racine du site : on utilise le chemin tel quel.
export function urlImage(chemin) {
  return chemin || "";
}

// rareteNum (1 à 4) -> classe de la charte
const CLASSE_RARETE = { 1: "commune", 2: "rare", 3: "epique", 4: "legendaire" };

// Les enseignes de la charte (♠ ♥ ♦ ♣) servent ici à repérer les thématiques :
// chaque thématique reçoit toujours la même enseigne.
const ENSEIGNES = [
  ["peinture", "♠"],
  ["sculpture", "♥"],
  ["photo", "♦"],
  ["deco", "♣"],
];
export function enseigneDe(thematique = "") {
  const somme = [...thematique].reduce((s, c) => s + c.charCodeAt(0), 0);
  return ENSEIGNES[somme % ENSEIGNES.length];
}

/**
 * Props :
 *  - carte        : { id, nom, description, annee, image, thematique, rarete, rareteNum, quantite }
 *  - retournee    : true = face visible, false = dos visible
 *  - verrouillee  : carte non découverte (on n'affiche que le dos, sans fuite d'infos)
 *  - total        : nombre total de cartes, pour le numéro "042/350"
 *  - inclinable   : léger effet 3D au survol de la souris
 */
export default function CarteTCG({ carte, retournee = true, verrouillee = false, total, inclinable = false }) {
  const [dataEnseigne, symbole] = enseigneDe(carte.thematique);
  const numero = String(carte.id).padStart(3, "0") + (total ? `/${String(total).padStart(3, "0")}` : "");

  function incliner(e) {
    if (!inclinable || !retournee) return;
    const r = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - r.top) / r.height - 0.5;
    e.currentTarget.style.setProperty("--tilt-x", `${-y * 14}deg`);
  }
  function remettre(e) {
    e.currentTarget.style.setProperty("--tilt-x", "0deg");
  }

  const classes = [
    "carte",
    `carte--${CLASSE_RARETE[carte.rareteNum] ?? "commune"}`,
    retournee && !verrouillee ? "est-retournee" : "",
    verrouillee ? "verrouillee" : "",
  ].join(" ");

  return (
    <div
      className={classes}
      data-enseigne={dataEnseigne}
      onMouseMove={incliner}
      onMouseLeave={remettre}
      role={verrouillee ? "img" : undefined}
      aria-label={verrouillee ? "Carte non découverte" : undefined}
    >
      <div className="carte__inner">
        {!verrouillee && (
          <div className="carte__face carte__face--avant">
            {carte.quantite > 1 && <span className="tcg-quantite">x{carte.quantite}</span>}
            <header className="carte__nom"><span>{carte.nom}</span></header>
            <img className="carte__image" src={urlImage(carte.image)} alt={carte.nom} loading="lazy" />
            <span className="carte__rarete">{carte.rarete}</span>
            <p className="carte__desc">{carte.description}</p>
            <footer className="carte__pied">
              <span className="carte__enseigne" aria-hidden="true">{symbole}</span>
              <span className="carte__auteur">
                {[carte.thematique, carte.annee].filter(Boolean).join(" · ")}
              </span>
              <span className="carte__numero">{numero}</span>
            </footer>
          </div>
        )}
        <div className="carte__face carte__face--dos" aria-hidden="true">
          <span className="carte__monogramme">M</span>
        </div>
      </div>
    </div>
  );
}