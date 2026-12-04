const visites = [
  { titre: 'Visite express', duree: '20 minutes', texte: 'Les pièces maîtresses du musée, réunies en un seul parcours guidé.' },
  { titre: 'Parcours thématique', duree: 'À votre rythme', texte: 'Choisissez une salle et suivez le fil, d’une œuvre à l’autre.', lien: '#salles', cta: 'Choisir une salle →' },
  { titre: 'Expositions éphémères', duree: 'Changent chaque saison', texte: 'Des collections insolites qui n’existent que le temps d’une exposition.' }
];

export default function Visites() {
  return (
    <section id="visites" className="section" aria-labelledby="t-visites">
      <div className="conteneur">
        <div className="section__tete">
          <h2 id="t-visites">Trois façons de visiter</h2>
          <p>Un musée ouvert à toutes et tous, au clavier comme à la souris.</p>
        </div>
        <ul className="visites">
          {visites.map((v) => (
            <li key={v.titre}>
              <h3>{v.titre}</h3>
              <p className="cartel">{v.duree}</p>
              <p>{v.texte}</p>
              {v.lien && <p><a href={v.lien}>{v.cta}</a></p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}