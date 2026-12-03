import { useEffect, useState } from 'react';

// Le voyage dans le temps : l'année défile de 2006 à 2046 une seule fois, à l'arrivée.
function useCompteur(de, a, ms) {
  const [v, setV] = useState(a);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id, t0;
    setV(de);
    const tick = (t) => {
      t0 ??= t;
      const p = Math.min((t - t0) / ms, 1);
      setV(Math.round(de + (a - de) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [de, a, ms]);
  return v;
}

export default function Hero() {
  const annee = useCompteur(2006, 2046, 2200);
  return (
    <section className="hero" aria-labelledby="t-hero">
      <span className="hero__annee" aria-hidden="true">{annee}</span>
      <div className="conteneur">
        <div className="hero__txt">
          <h1 id="t-hero">Le musée des réussites de l’Humanité</h1>
          <p className="hero__lead">
            De 2006 à 2046, quarante ans d’inventions, de collectifs têtus et de hasards heureux.
            Les souvenirs du futur s’effacent vite : venez les voir avant qu’ils ne disparaissent.
          </p>
          <div className="hero__actions">
            <a className="btn" href="#salles">Commencer la visite</a>
            <a className="btn btn--discret" href="#frise">Parcourir la frise</a>
          </div>
        </div>
      </div>
    </section>
  );
}
