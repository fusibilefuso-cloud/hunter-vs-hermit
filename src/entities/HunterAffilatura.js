// ============================================================
// HunterAffilatura.js — Affilare l'accetta con una pietra (tieni F)
//   base: +QUOTA_BASE% in TEMPO_BASE s · potenziamento 'affilatura': 100% in TEMPO s
// Stato sull'Hunter: _affilando (secondi trascorsi, null = inattivo)
// ============================================================

import { SETTINGS } from '../settings.js';

const P = SETTINGS.POTENZIAMENTI.AFFILATURA;
const MAX = SETTINGS.HUNTER.ACCETTA.AFFILATURA_MAX;

const durata = h => (h.ha('affilatura') ? P.TEMPO : P.TEMPO_BASE);

/** F premuto con una pietra selezionata: inizia (il progresso avanza finché F resta tenuto) */
export function avviaAffilatura(h) {
  if (h.affilatura >= MAX) { h.ultimaAzione = 'Accetta già affilata'; return; }
  h._affilando = 0;
}

/** Aggiorna l'affilatura in corso. true finché è attiva (blocca attacco e lancio) */
export function aggiornaAffilatura(h, delta) {
  if (h._affilando == null) return false;
  const inv = h.inventario;
  if (!h.input.tasti.f || inv.tipoSelezionato !== 'pietra' || inv.conta('pietra') < 1 || !h.accettaInMano) {
    h._affilando = null;          // rilasciato, cambiato slot o niente pietra: annulla
    return false;
  }
  h._affilando += delta;
  if (h._affilando < durata(h)) return true;

  inv.rimuovi('pietra');
  h._affilando = null;
  h.affilatura = h.ha('affilatura') ? MAX : Math.min(MAX, h.affilatura + P.QUOTA_BASE);
  h.ultimaAzione = `Accetta affilata! (${Math.round(h.affilatura)}%)`;
  return false;
}

/** 0..1 per il suggerimento HUD, null se inattiva */
export function progressoAffilatura(h) {
  return h._affilando == null ? null : Math.min(1, h._affilando / durata(h));
}
