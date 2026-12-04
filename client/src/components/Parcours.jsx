import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useApi } from '../hooks/useApi.js';

export default function Parcours() {
  const { id } = useParams();
  const { data, error } = useApi(`/api/salles/${id}`);
  const [i, setI] = useState(0);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const oeuvres = data?.inventions ?? [];
  const ev = oeuvres[i];

  return (
    <section className="section section--sable" aria-labelledby="t-parcours">
      <div className="conteneur">
        <p><a className="lien-bouton" href="/#salles">← Toutes les salles</a></p>

        {error && <p role="alert">Cette salle est introuvable.</p>}
        {!data && !error && <p>Chargement du parcours…</p>}

        {data && (
          <>
            <div className="section__tete">
              <h2 id="t-parcours">{data.nom}</h2>
              <p>Parcours thématique · {oeuvres.length} œuvres</p>
            </div>

            {!ev && <p>Cette salle est vide pour le moment.</p>}

            {ev && (
              <>
                <div
                  className="parcours__barre"
                  role="progressbar"
                  aria-valuemin={1}
                  aria-valuemax={oeuvres.length}
                  aria-valuenow={i + 1}
                  aria-label="Progression du parcours"
                >
                  <span style={{ width: `${((i + 1) / oeuvres.length) * 100}%` }} />
                </div>

                <article className="frise__event" aria-live="polite">
                  <p className="frise__grand" aria-hidden="true">{ev.annee}</p>
                  <div>
                    <p className="frise__tag">
                      <span className={ev.imagine ? 'tag tag--imagine' : 'tag'}>
                        {ev.imagine ? 'Imaginé' : 'Fait réel'}
                      </span>
                      <span className="cartel">Œuvre {i + 1} sur {oeuvres.length}</span>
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

                <div className="parcours__nav">
                  <button type="button" className="btn" disabled={i === 0} onClick={() => setI(i - 1)}>
                    ← Précédente
                  </button>
                  {i < oeuvres.length - 1 ? (
                    <button type="button" className="btn" onClick={() => setI(i + 1)}>
                      Suivante →
                    </button>
                  ) : (
                    <a className="btn" href="/#salles">Terminer la visite</a>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}