import { useState } from 'react';
import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Salles from './components/Salles.jsx';
import Frise from './components/Frise.jsx';
import Visites from './components/Visites.jsx';
import Footer from './components/Footer.jsx';
import Register from './components/Register.jsx';
import Login from './components/Login.jsx';
import Modal from './components/Modal.jsx';

// Relit l'utilisateur sauvegardé au chargement de la page
function utilisateurSauvegarde() {
  try {
    if (!localStorage.getItem("token")) return null;
    return JSON.parse(localStorage.getItem("utilisateur"));
  } catch {
    return null;
  }
}

export default function App() {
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
      <Header
        utilisateur={utilisateur}
        onInscription={() => setModale("inscription")}
        onConnexion={() => setModale("connexion")}
        onDeconnexion={handleDeconnexion}
      />
      <main id="contenu">
        <Hero />
        <Salles />
        <Frise />
        <Visites />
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