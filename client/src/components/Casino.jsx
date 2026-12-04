import Album from "./Album.jsx";
import "../casino.css";

// Page /casino : cette zone prend le thème casino (voir charte.css + casino.css).
// Le header et le footer passent aussi en rouge casino grâce à la classe « sur-casino » posée sur <body> par App.jsx.
export default function Casino({ utilisateur, onConnexion }) {
  return (
    <div className="theme-casino casino-page">
      <div className="rideau rideau--gauche" aria-hidden="true" />
      <div className="rideau rideau--droit" aria-hidden="true" />
      {utilisateur ? (
        <Album />
      ) : (
        <section className="conteneur tcg-page">
          <div className="marquee tcg-protege">
            <h1 className="enseigne-neon">Salle des jeux</h1>
            <p>Connecte-toi pour ouvrir ton booster du jour et compléter ta collection de réussites.</p>
            <button type="button" className="btn btn-jeton" onClick={onConnexion}>
              Se connecter
            </button>
          </div>
        </section>
      )}
    </div>
  );
}