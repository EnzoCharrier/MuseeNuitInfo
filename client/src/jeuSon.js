// Sons du jeu « Le pingouin prend la page » : tout est synthétisé (WebAudio), aucun fichier à charger.
// Le contexte audio n'est créé qu'au premier son, après un geste de l'utilisateur (clic sur « Jouer »).

let ctx = null;
let muet = false;
try { muet = localStorage.getItem('jeu:muet') === '1'; } catch { /* stockage indisponible */ }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function note(freq, duree, { type = 'square', vol = 0.05, glisse = 1, delai = 0 } = {}) {
  if (muet) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + delai;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glisse !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glisse), t + duree);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g);
  g.connect(c.destination);
  o.start(t);
  o.stop(t + duree + 0.03);
}

const GAMME = [1, 1.125, 1.25, 1.5, 1.667, 2];

export const son = {
  estMuet: () => muet,
  basculer() {
    muet = !muet;
    try { localStorage.setItem('jeu:muet', muet ? '1' : '0'); } catch { /* ignoré */ }
    return muet;
  },
  activer: () => { if (!muet) audio(); },

  saut:       () => note(380, 0.14, { glisse: 1.9, vol: 0.04 }),
  doubleSaut: () => note(520, 0.18, { glisse: 2.1, vol: 0.045 }),
  atterrit:   () => note(130, 0.09, { type: 'triangle', glisse: 0.55, vol: 0.07 }),
  rebond:     () => note(200, 0.32, { type: 'sine', glisse: 4, vol: 0.09 }),
  clic:       () => { note(880, 0.06, { type: 'square', vol: 0.04 }); note(1320, 0.08, { type: 'square', vol: 0.04, delai: 0.06 }); },
  glisse:     () => note(300, 0.35, { type: 'sawtooth', glisse: 0.4, vol: 0.025 }),
  eclat:      (n = 0) => note(660 * GAMME[Math.min(n, GAMME.length - 1)], 0.16, { type: 'triangle', vol: 0.06 }),
  oeuvre:     () => { note(520, 0.1, { type: 'sine', vol: 0.06 }); note(780, 0.16, { type: 'sine', vol: 0.06, delai: 0.08 }); },
  juste:      () => [523, 659, 784, 1046].forEach((f, i) => note(f, 0.16, { type: 'triangle', vol: 0.06, delai: i * 0.09 })),
  rate:       () => { note(240, 0.2, { type: 'sawtooth', glisse: 0.6, vol: 0.04 }); note(180, 0.28, { type: 'sawtooth', glisse: 0.6, vol: 0.04, delai: 0.16 }); },
  ecrase:     () => { note(300, 0.12, { type: 'square', glisse: 0.3, vol: 0.06 }); note(120, 0.1, { type: 'triangle', vol: 0.07, delai: 0.05 }); },
  aie:        () => note(260, 0.3, { type: 'sawtooth', glisse: 0.35, vol: 0.06 }),
  fin:        () => [392, 523, 659, 784, 1046].forEach((f, i) => note(f, 0.22, { type: 'triangle', vol: 0.06, delai: i * 0.11 })),
};
