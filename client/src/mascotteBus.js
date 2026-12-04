// Permet à n'importe quel fichier de prévenir Lumi sans passer par React.
//   signaler('erreur', { message: 'Identifiants invalides' });
//   signaler('succes', { chemin: '/booster' });
export const EVENEMENT = 'mascotte';

export function signaler(type, detail = {}) {
  window.dispatchEvent(new CustomEvent(EVENEMENT, { detail: { type, ...detail } }));
}
