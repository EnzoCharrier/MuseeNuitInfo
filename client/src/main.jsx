import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/charte.css';
import './styles/home.css';
import './styles/modal.css';
import './styles/tcg.css';
import { installer, chargementInitial } from './chargement.js';

installer();
chargementInitial();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);