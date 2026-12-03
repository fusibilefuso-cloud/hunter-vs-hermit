// ============================================================
// StatiPlayer.js — Stati alterati dei giocatori (umani e IA)
//   immobilizzato (tagliola) · ustione (frecce incendiarie, alberi in fiamme) · sanguinamento (Macellaio) ·
//   rallentato (pozza di resina) · accecato (spore) — Creazionista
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

// Pozza di resina: velocità × molt per `secondi` (si rinnova finché resta nella pozza)
export function rallenta(pl, secondi, molt) {
  const r = pl._rallenta;
  pl._rallenta = { t: Math.max(secondi, r?.t ?? 0), molt: Math.min(molt, r?.molt ?? 1) };
}

// Nube di spore: l'IA non vede né sente per `secondi`
export function accieca(pl, secondi) {
  if (!(pl._accecato > 0)) pl.notifica?.('☁ Vista offuscata!');
  pl._accecato = Math.max(pl._accecato ?? 0, secondi);
}

// Da chiamare ogni frame (anche dalle IA)
export function aggiornaStati(pl, delta) {
  if (!pl.vivo) return;
  if (pl._immobile > 0) pl._immobile = Math.max(0, pl._immobile - delta);
  if (pl._rallenta && (pl._rallenta.t -= delta) <= 0) pl._rallenta = null;
  if (pl._accecato > 0) pl._accecato -= delta;
  if (pl._sangue) pl._sangue.sys.tick(pl, delta);   // Macellaio (vedi SangueSystem)
  if (!pl.vivo) return;
  if (!(pl._ustione > 0)) return;
  pl._ustione -= delta;
  pl._ustioneT = (pl._ustioneT ?? 0) + delta;
  if (pl._ustioneT >= USTIONE_INTERVALLO) {
    pl._ustioneT = 0;
    pl.subiDanno(USTIONE_DANNO, 'fuoco');
  }
}
