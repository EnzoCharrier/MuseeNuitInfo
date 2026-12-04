// Permet à n'importe quel composant (Header, Visites…) de lancer le mode jeu
// sans passer de props :   lancerJeu();
export const EVENEMENT_JEU = 'jeu:lancer';

export function lancerJeu() {
  window.dispatchEvent(new Event(EVENEMENT_JEU));
}
