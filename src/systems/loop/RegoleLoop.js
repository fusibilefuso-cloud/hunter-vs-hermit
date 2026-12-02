// ============================================================
// RegoleLoop.js — Regole pure del loop hoken/haken (nessun DOM, nessun THREE)
// Vedi docs/LOOP.md. Testabili in Node: tools/test/loop.mjs
// ============================================================

import { SETTINGS } from '../../settings.js';

const L = SETTINGS.LOOP;

/** Fascia di taglia: 0 (nessun hoken) · 1 (1-2) · 2 (3+) */
export const fascia = taglia => L.SOGLIE_FASCIA.filter(s => taglia >= s).length;

/** Drop minimo: 1 hoken se il morto non ne aveva e il match è durato abbastanza */
export const dropMinimo = (durata, carico) => (carico <= 0 && durata >= L.DURATA_MIN_DROP ? 1 : 0);

/** Hoken extra per chi vince con taglia in fascia t: preso × 25% × t (arrotondato) */
export const bonusFascia = (preso, tagliaVincitore) =>
  Math.round(preso * L.BONUS_FASCIA * fascia(tagliaVincitore));

/** Pedaggio di uscita dell'Eremita: solo se ha raccolto hoken da un'uccisione */
export const pedaggio = (raccolti, inMano) =>
  raccolti > 0 && inMano >= L.PEDAGGIO ? L.PEDAGGIO : 0;

/** Haken ottenuti convertendo n hoken, dato quanto già convertito oggi (tetto giornaliero) */
export function conversione(n, giaOggi) {
  const pieno = Math.min(n, Math.max(0, L.TETTO_GIORNO - giaOggi));
  return pieno * L.CONVERSIONE + (n - pieno) * L.CONVERSIONE_ECCESSO;
}

/**
 * Hoken non trovati allo scadere: tiro per ogni singolo hoken.
 * 90% svanisce · 5% torna al proprietario · 5% va all'avversario.
 */
export function risolviNonTrovati(n, rng = Math.random) {
  const r = { svaniti: 0, proprietario: 0, altro: 0 };
  for (let i = 0; i < n; i++) {
    const x = rng();
    if (x < L.NON_TROVATI.SVANISCE) r.svaniti++;
    else if (x < L.NON_TROVATI.SVANISCE + L.NON_TROVATI.PROPRIETARIO) r.proprietario++;
    else r.altro++;
  }
  return r;
}
