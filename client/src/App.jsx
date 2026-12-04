import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />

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
