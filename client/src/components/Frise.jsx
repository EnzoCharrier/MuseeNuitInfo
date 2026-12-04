import { useState } from 'react';
import { useApi } from '../hooks/useApi.js';

export default function Frise() {
  const { data, error } = useApi('/api/frise');
  const [i, setI] = useState(0);
  const ev = data?.[i];

  return (
    <section id="frise" className="section section--sable" aria-labelledby="t-frise">
      <div className="conteneur">
        <div className="section__tete">
          <h2 id="t-frise">La frise du temps</h2>
          <p>Choisissez une année pour découvrir l’œuvre exposée.</p>
        </div>
        {error && <p role="alert">Impossible de charger la frise. Rechargez la page.</p>}
        {!data && !error && <p>Chargement de la frise…</p>}
        {ev && (
          <>
            <div className="frise__annees" role="group" aria-label="Choisir une année">
              {data.map((e, k) => (
                <button key={e.id} type="button" className="frise__an" aria-pressed={k === i} onClick={() => setI(k)}>
                  {e.annee}
                </button>
              ))}
            </div>
            <article className="frise__event" aria-live="polite">
              <p className="frise__grand" aria-hidden="true">{ev.annee}</p>
              <div>
                <p className="frise__tag">
                  <span className={ev.imagine ? 'tag tag--imagine' : 'tag'}>{ev.imagine ? 'Imaginé' : 'Fait réel'}</span>
                  <span className="cartel">{ev.salle}</span>
                </p>
                <h3>{ev.titre}</h3>
                <p>{ev.texte}</p>
              </div>
              {ev.image && (
                <figure className="frise__visuel">
                  <img key={ev.id} src={ev.image} alt={`Illustration : ${ev.titre}`} />
                </figure>
              )}
            </article>
          </>
        )}
      </div>
    </section>
  );
}