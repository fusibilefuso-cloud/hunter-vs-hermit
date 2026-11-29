// ============================================================
// AlberiSystem.js — Alberi che cadono: pulizia collisioni, drop e schiacciamento
// Un albero in stato 'cade' (colpi, bomba, fuoco) viene gestito una sola volta
// (collisione rimossa, legna a terra) e schiaccia chi si trova sotto.
// ============================================================

import { SETTINGS } from '../settings.js';

const { DANNO_CADUTA } = SETTINGS.ALBERO;
const LARGHEZZA = 1.1;   // semi-larghezza della chioma che schiaccia
const K_MIN = 0.55;      // da quando la caduta è abbastanza avanzata da fare danno

/**
 * @param {Object} c — CombatSystem (mappa, collisioni, dropManager, giocatori)
 */
export function aggiornaAlberiCaduti(c) {
  for (const a of c.mappa?.alberi ?? []) {
    if (a.stato !== 'cade') continue;
    if (!a.gestito) gestisciCaduta(c, a);
    schiaccia(c, a);
  }
}

// Una sola volta per albero: libera il passaggio e lascia le risorse
export function gestisciCaduta(c, albero) {
  if (albero.gestito) return;
  albero.gestito = true;
  albero.schiacciati = new Set();
  c.collisioni.rimuovi(albero);
  c.dropManager.spawnDaAlbero(albero.gruppo.position);
}

function schiaccia(c, a) {
  const k = a.avanzamentoCaduta;
  if (k < K_MIN || !a.dirCaduta) return;
  const base = a.gruppo.position, d = a.dirCaduta;
  const portata = a.lunghezzaCaduta * Math.sin((Math.PI / 2) * k * k) + 0.6;

  for (const g of c.giocatori) {
    if (!g.vivo || a.schiacciati.has(g)) continue;
    const rx = g.posizione.x - base.x, rz = g.posizione.z - base.z;
    const lungo = rx * d.x + rz * d.z;
    const lato  = Math.abs(rx * d.z - rz * d.x);
    if (lungo < 0.3 || lungo > portata || lato > LARGHEZZA) continue;
    a.schiacciati.add(g);
    g.notifica?.('🌲 Schiacciato da un albero!');
    g.subiDanno(DANNO_CADUTA, 'albero');
  }
}
