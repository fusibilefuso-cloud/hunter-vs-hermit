// ============================================================
// HunterFalco.js — Vista di falco (potenziamento dell'arco)
// Tieni il tasto destro con l'arco: zoom e nebbia ridotta (la legge Atmosfera.impostaVisione
// tramite `hunter.falco`, 0..1). Per DURATA secondi, poi serve ricaricare (RICARICA s per
// l'intera barra, e RIPRESA_MIN prima di poterla riusare). Mentre è attiva: lento e senza corsa.
// Stato sull'Hunter: falco (intensità 0..1), _falcoEnergia (0..1), _falcoBlocco
// ============================================================

import { SETTINGS } from '../settings.js';

const P = SETTINGS.POTENZIAMENTI.VISTA_FALCO;

export function aggiornaFalco(h, delta) {
  if (!h.ha('vistaFalco')) return;
  h._falcoEnergia ??= 1;
  h._fovBase ??= h.camera.fov;

  const vuole = h.input.tasti.parata && !h._falcoBlocco && h._falcoEnergia > 0;
  if (vuole) {
    h._falcoEnergia = Math.max(0, h._falcoEnergia - delta / P.DURATA);
    if (h._falcoEnergia <= 0) h._falcoBlocco = true;           // esaurita: attende la ripresa
  } else {
    h._falcoEnergia = Math.min(1, h._falcoEnergia + delta / P.RICARICA);
    if (h._falcoBlocco && h._falcoEnergia >= P.RIPRESA_MIN) h._falcoBlocco = false;
  }

  h.falco += ((vuole ? 1 : 0) - h.falco) * Math.min(1, delta * P.TRANSIZIONE);
  if (!vuole && h.falco < 0.01) h.falco = 0;
  h.camera.fov = h._fovBase + (P.FOV - h._fovBase) * h.falco;
  h.camera.updateProjectionMatrix();
  h.corsaBloccata = vuole;
  h.moltMovimento = vuole ? P.MOLT_VEL : 1;
}

/** Testo per l'HUD ('' se la barra è piena e l'abilità è a riposo) */
export function testoFalco(h) {
  if (!h.ha('vistaFalco') || (h._falcoEnergia ?? 1) >= 1) return '';
  const pct = Math.floor((h._falcoEnergia ?? 1) * 100);
  return h._falcoBlocco ? `🦅 Vista di falco: ricarica ${pct}%` : `🦅 Vista di falco ${pct}%`;
}
