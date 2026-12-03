import Header from './components/Header.jsx';
import Hero from './components/Hero.jsx';
import Salles from './components/Salles.jsx';
import Frise from './components/Frise.jsx';
import Visites from './components/Visites.jsx';
import Footer from './components/Footer.jsx';
import Register from './components/Register.jsx';

export default function App() {
  return (
    <>
      <a className="skip" href="#contenu">Aller au contenu</a>
      <Header />
      <main id="contenu">
        <Register />
        <Hero />
        <Salles />
        <Frise />
        <Visites />
      </main>
      <Footer />
    </>
  );
}
