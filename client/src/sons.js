// Sons du casino synthétisés avec WebAudio : aucun fichier audio à charger.
// Les sons ne partent qu'après un geste de l'utilisateur (levier, clic sur une carte).
let ctx = null;
const CLE = "casino-muet";

export function estMuet() {
  try { return localStorage.getItem(CLE) === "1"; } catch { return false; }
}
export function basculerMuet() {
  const muet = !estMuet();
  try { localStorage.setItem(CLE, muet ? "1" : "0"); } catch { /* stockage indisponible */ }
  return muet;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function bip({ f = 440, f2, duree = 0.12, type = "square", vol = 0.06, delai = 0 }) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delai;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + duree);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + duree + 0.02);
}

const SONS = {
  levier:    () => { bip({ f: 180, f2: 90, duree: 0.25, type: "sawtooth", vol: 0.08 }); bip({ f: 900, f2: 300, duree: 0.08, delai: 0.22 }); },
  cliquetis: () => bip({ f: 500 + Math.random() * 300, duree: 0.03, vol: 0.025 }),
  arret:     () => bip({ f: 220, f2: 160, duree: 0.12, vol: 0.08 }),
  retourne:  () => bip({ f: 700, f2: 1100, duree: 0.09, type: "triangle", vol: 0.06 }),
  gain:      () => [523, 659, 784].forEach((f, i) => bip({ f, duree: 0.15, type: "triangle", vol: 0.07, delai: i * 0.09 })),
  perdu:     () => bip({ f: 300, f2: 120, duree: 0.35, type: "sawtooth", vol: 0.05 }),
  jackpot:   () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => bip({ f, duree: 0.18, vol: 0.06, delai: i * 0.1 })),
};

export function jouer(nom) {
  if (estMuet()) return;
  try { SONS[nom]?.(); } catch { /* le son ne doit jamais casser le jeu */ }
}
