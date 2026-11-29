// ============================================================
// StatiPlayer.js — Stati alterati dei giocatori (umani e IA)
//   immobilizzato (tagliola) · ustione (frecce incendiarie, alberi in fiamme)
// Lo stato vive sul player: _immobile (s), _ustione (s), _ustioneT (accumulatore)
// ============================================================

import { SETTINGS } from '../settings.js';

const { USTIONE_DANNO, USTIONE_INTERVALLO } = SETTINGS.STATI;

export function immobilizza(pl, secondi) {
  pl._immobile = Math.max(pl._immobile ?? 0, secondi);
  pl.notifica?.('🪤 Immobilizzato!');
}

export function brucia(pl, secondi) {
  pl._ustione = Math.max(pl._ustione ?? 0, secondi);
  pl.notifica?.('🔥 Stai bruciando!');
}

// Da chiamare ogni frame (anche dalle IA)
export function aggiornaStati(pl, delta) {
  if (!pl.vivo) return;
  if (pl._immobile > 0) pl._immobile = Math.max(0, pl._immobile - delta);
  if (!(pl._ustione > 0)) return;
  pl._ustione -= delta;
  pl._ustioneT = (pl._ustioneT ?? 0) + delta;
  if (pl._ustioneT >= USTIONE_INTERVALLO) {
    pl._ustioneT = 0;
    pl.subiDanno(USTIONE_DANNO, 'fuoco');
  }
}
