import { useRef, useState } from 'react';
import { useApi } from '../hooks/useApi.js';

function Carte({ c }) {
  const [retournee, setRetournee] = useState(false);
  const ref = useRef(null);

  const incline = (e) => {
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty('--tilt-y', `${x * 16}deg`);
    ref.current.style.setProperty('--tilt-x', `${-y * 16}deg`);
  };
  const remet = () => {
    ref.current.style.setProperty('--tilt-y', '0deg');
    ref.current.style.setProperty('--tilt-x', '0deg');
  };
  const bascule = () => setRetournee((v) => !v);

  return (
    <article
      ref={ref}
      className={`carte carte--${c.rarete}${retournee ? ' est-retournee' : ''}`}
      data-enseigne={c.enseigne}
      role="button"
      tabIndex={0}
      aria-pressed={retournee}
      aria-label={retournee ? `${c.nom}, ${c.auteur}. Rareté ${c.rarete}.` : 'Carte face cachée. Activer pour la révéler.'}
      onClick={bascule}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bascule(); } }}
      onPointerMove={incline}
      onPointerLeave={remet}
    >
      <div className="carte__inner">
        <div className="carte__face carte__face--avant">
          <header className="carte__nom">{c.nom}</header>
          <div className="carte__image" style={{ background: `radial-gradient(circle at 50% 35%, ${c.teinte[0]}, ${c.teinte[1]})` }}>
            <span aria-hidden="true">{c.glyphe}</span>
          </div>
          <footer className="carte__pied">
            <span className="carte__enseigne" aria-hidden="true">{c.symbole}</span>
            <span className="carte__auteur">{c.auteur}</span>
            <span className="carte__numero">{c.numero}</span>
          </footer>
        </div>
        <div className="carte__face carte__face--dos">
          <span className="carte__monogramme" aria-hidden="true">M</span>
        </div>
      </div>
    </article>
  );
}

export default function CasinoTeaser() {
  const { data, error } = useApi('/api/cartes');
  return (
    <section className="casino theme-casino" aria-labelledby="t-casino">
      <div className="conteneur casino__in">
        <div className="marquee">
          <h2 id="t-casino" className="enseigne-neon">Salle des jeux</h2>
          <p>
            Ouvrez des packs et collectionnez les œuvres du musée sous forme de cartes.
            Les plus rares sont holographiques.
          </p>
          <p className="casino__note">Jetons virtuels uniquement : aucun argent réel n’est en jeu.</p>
          <a className="btn" href="/casino">Entrer dans la salle des jeux</a>
        </div>
        <div className="casino__cartes">
          {error && <p role="alert">Impossible de charger les cartes.</p>}
          {data?.map((c) => <Carte key={c.id} c={c} />)}
        </div>
      </div>
    </section>
  );
}
