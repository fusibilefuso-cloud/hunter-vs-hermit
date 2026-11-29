// ============================================================
// PlayerFisica.js — Fisica verticale di Player (usata anche dalle IA)
// Opera sullo stato del player: _velY, _aTerra, _altezza, camera, corpo
// ============================================================

import { SETTINGS } from '../settings.js';

const { PLAYER } = SETTINGS;

// Gravità, salto (Spazio), transizione altezza occhi e aderenza al terreno
export function aggiornaVerticale(pl, delta) {
  const p = pl.camera.position;
  if (pl.locale) {
    // Transizione fluida altezza occhi (la camera segue lo stesso spostamento)
    const obiettivo = pl.accovacciato ? PLAYER.ALTEZZA_ACCOVACCIATO : PLAYER.ALTEZZA;
    const passo = PLAYER.VELOCITA_ALZATA * delta;
    const nuova = pl._altezza + Math.max(-passo, Math.min(passo, obiettivo - pl._altezza));
    p.y += nuova - pl._altezza;
    pl._altezza = nuova;
  }
  const suolo = pl._terreno(p.x, p.z) + pl._altezza;

  if (pl.locale && pl.input.tasti.salto && pl._aTerra && !(pl._immobile > 0)) {
    pl._velY = PLAYER.VELOCITA_SALTO;
    pl._aTerra = false;
  }

  if (pl._aTerra) {
    // Segue il terreno; se il dislivello in discesa è grande, inizia a cadere
    if (p.y - suolo > PLAYER.PASSO_DISCESA) pl._aTerra = false;
    else { p.y = suolo; pl._velY = 0; }
  }
  if (!pl._aTerra) {
    pl._velY -= PLAYER.GRAVITA * delta;
    p.y += pl._velY * delta;
    if (p.y <= suolo && pl._velY <= 0) { p.y = suolo; pl._velY = 0; pl._aTerra = true; }
  }
  // Hitbox: dai piedi (p.y - altezza) con altezza ridotta se accovacciato
  pl.corpo.scale.y = pl._altezza / PLAYER.ALTEZZA;
  pl.corpo.position.y = p.y - pl._altezza / 2;
}
