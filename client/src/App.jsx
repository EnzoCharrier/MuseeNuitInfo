import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Salles from './components/Salles.jsx';
import Frise from './components/Frise.jsx';
import Visites from './components/Visites.jsx';
import Footer from './components/Footer.jsx';
import Register from './components/Register.jsx';
import Login from './components/Login.jsx';
import Modal from './components/Modal.jsx';
import Parcours from './components/Parcours.jsx';
import Mascotte from './components/Mascotte.jsx';
import Casino from './components/Casino.jsx';
import JeuPlateforme from './components/JeuPlateforme.jsx';
import { EVENEMENT_JEU } from './jeuBus.js';
import { suivre } from './chargement.js';

// Relit l'utilisateur sauvegardé au chargement de la page
function utilisateurSauvegarde() {
  try {
    if (!localStorage.getItem("token")) return null;
    return JSON.parse(localStorage.getItem("utilisateur"));
  } catch {
    return null;
  }
}

function Accueil() {
  return (
    <>
      <Hero />
      <Salles />
      <Frise />
      <Visites />
    </>
  );
}

function Site() {
  const [modale, setModale] = useState(null); // null | "inscription" | "connexion"
  const [utilisateur, setUtilisateur] = useState(utilisateurSauvegarde);
  const fermer = () => setModale(null);

  // Mode jeu : « Le pingouin prend la page » (joué sur la vraie page d'accueil)
  const [jeu, setJeu] = useState(false);
  const navigate = useNavigate();
  const { pathname, hash } = useLocation();

  // Écran de chargement lors d'un changement de page
  const pagePrecedente = useRef(pathname);
  useEffect(() => {
    if (pagePrecedente.current === pathname) return;
    pagePrecedente.current = pathname;
    suivre(new Promise((resolve) => setTimeout(resolve, 400)));
  }, [pathname]);

  // Sur /casino, header et footer prennent aussi le thème casino (voir casino.css)
  useEffect(() => {
    document.body.classList.toggle('sur-casino', pathname === '/casino');
    return () => document.body.classList.remove('sur-casino');
  }, [pathname]);

  // Nouvelle page : on repart en haut (sauf si le lien vise une ancre #salles...)
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  // Lancement du jeu depuis le bouton « Visite avec Lumi »
  useEffect(() => {
    const lancer = () => { navigate('/'); setJeu(true); };
    window.addEventListener(EVENEMENT_JEU, lancer);
    return () => window.removeEventListener(EVENEMENT_JEU, lancer);
  }, [navigate]);
  useEffect(() => { if (pathname !== '/') setJeu(false); }, [pathname]);

  const handleConnexion = (data) => {
    localStorage.setItem("token", data.token);
    localStorage.setItem("utilisateur", JSON.stringify(data.utilisateur));
    setUtilisateur(data.utilisateur);
    fermer();
  };

  const handleDeconnexion = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("utilisateur");
    setUtilisateur(null);
    navigate("/");
  };

  return (
    <>
      <a className="skip" href="#contenu">Aller au contenu</a>
      <Mascotte />
      <Header
        utilisateur={utilisateur}
        onInscription={() => setModale("inscription")}
        onConnexion={() => setModale("connexion")}
        onDeconnexion={handleDeconnexion}
      />
      <main id="contenu">
        <Routes>
          <Route path="/" element={<Accueil />} />
          <Route path="/salles/:id" element={<Parcours />} />
          <Route
            path="/casino"
            element={<Casino utilisateur={utilisateur} onConnexion={() => setModale("connexion")} />}
          />
          <Route path="/collection" element={<Navigate to="/casino" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      {jeu && <JeuPlateforme onQuitter={() => setJeu(false)} />}

      {modale === "inscription" && (
        <Modal titre="Créer un compte" onClose={fermer}>
          <Register onSwitch={() => setModale("connexion")} />
        </Modal>
      )}
      {modale === "connexion" && (
        <Modal titre="Connexion" onClose={fermer}>
          <Login onSuccess={handleConnexion} onSwitch={() => setModale("inscription")} />
        </Modal>
      )}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Site />
    </BrowserRouter>
  );
}