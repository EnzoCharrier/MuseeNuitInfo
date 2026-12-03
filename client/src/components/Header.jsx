export default function Header({ utilisateur, onInscription, onConnexion, onDeconnexion }) {
  return (
    <header className="site-header">
      <div className="conteneur site-header__in">
        <a className="logo" href="/">
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="16.5" fill="none" stroke="#B8923A" strokeWidth="1.5" />
            <text x="18" y="24.5" textAnchor="middle" fontFamily="Cormorant Garamond, serif" fontSize="20" fontWeight="700" fill="currentColor">M</text>
          </svg>
          <span>Musée des réussites<br />de l’Humanité</span>
        </a>
        <nav className="nav" aria-label="Navigation principale">
          <a href="#salles">Salles</a>
          <a href="#frise">Frise</a>
          <a href="#visites">Visites</a>
          <a className="nav__casino" href="/casino">
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3" />
            </svg>
            Salle des jeux
          </a>
                     {utilisateur ? (
            <>
              <span className="nav__utilisateur">{utilisateur.nom}</span>
              <button type="button" className="btn btn--discret" onClick={onDeconnexion}>
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--discret" onClick={onConnexion}>
                Connexion
              </button>
              <button type="button" className="btn" onClick={onInscription}>
                Inscription
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}