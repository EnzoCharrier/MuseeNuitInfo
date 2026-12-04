import { useApi } from '../hooks/useApi.js';
import { Link } from 'react-router-dom';

export default function Salles() {
  const { data, error } = useApi('/api/salles');
  return (
    <section id="salles" className="section" aria-labelledby="t-salles">
      <div className="conteneur">
        <div className="section__tete">
          <h2 id="t-salles">Les salles du musée</h2>
          <p>Chaque salle réunit les réussites d’un même domaine.</p>
        </div>
        {error && <p role="alert">Impossible de charger les salles. Rechargez la page.</p>}
        {!data && !error && <p>Chargement des salles…</p>}
        {data && (
          <ul className="salles">
            {data.map((s) => (
              <li key={s.id} className="salle">
                <div>
                  <h3><Link to={`/salles/${s.id}`}>{s.nom}</Link></h3>
                  <p className="cartel">{s.theme}</p>
                </div>
                <p>{s.description}</p>
                <p className="salle__meta">{s.annees}<br />{s.oeuvres} œuvres</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
