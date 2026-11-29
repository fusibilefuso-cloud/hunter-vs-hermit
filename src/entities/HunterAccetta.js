// ============================================================
// HunterAccetta.js — Logica dell'accetta
//   click: fendente (tieni per il colpo carico, più forte e più usurante)
//   tasto destro: parata (riduce il danno, consuma affilatura)
//   G: lancia l'accetta (recuperabile con E, vedi Hunter._raccogliExtra)
// Stato sull'Hunter: affilatura, accettaInMano, parando, _caricaAccetta
// ============================================================

import { SETTINGS } from '../settings.js';

const { ACCETTA, ARCO } = SETTINGS.HUNTER;

export function aggiornaAccetta(h, bersagli, delta) {
  h.parando = false;
  if (!h.accettaInMano) { h._caricaAccetta = 0; return; }

  if (h.input.premuto('KeyG')) { lancia(h); return; }

  // Parata: tenendo il tasto destro non si attacca
  if (h.input.tasti.parata) {
    h.parando = true;
    h._caricaAccetta = 0;
    return;
  }

  const premuto = h.input.tasti.spazio;
  if (premuto && h._cooldown <= 0) {
    h._caricaAccetta = Math.min(1, h._caricaAccetta + delta / ACCETTA.CARICA_TEMPO);
  } else if (!premuto && h._caricaAccetta > 0) {
    colpisci(h, bersagli, h._caricaAccetta >= 1);
  }
  if (!premuto) h._caricaAccetta = 0;
}

function colpisci(h, bersagli, carico) {
  h._cooldown = ACCETTA.CADENZA;
  h.vistaArma.attacca();

  const colpo = h.combattimento.colpoRavvicinato(h.camera, bersagli, ACCETTA.DISTANZA_MAX);
  if (!colpo) { h.ultimaAzione = 'Mancato'; return; }
  if (h.accettaRotta) { h.ultimaAzione = 'Colpo inutile — accetta rotta'; return; }

  const molt = carico ? ACCETTA.CARICA_DANNO : 1;
  const usura = carico ? ACCETTA.CARICA_USURA : 1;
  if (colpo.tipo === 'giocatore') {
    const danno = Math.round(ACCETTA.DANNO * molt * (colpo.testa ? ARCO.TESTA_MOLT : 1));
    const morto = colpo.giocatore.subiDanno(danno);
    h._usura(ACCETTA.USURA_GIOCATORE * usura);
    h.ultimaAzione = morto ? '💀 Eliminato!'
      : `${carico ? 'Colpo carico! ' : ''}${colpo.testa ? '🎯 Alla testa! ' : ''}(-${danno})`;
  } else {
    // Il colpo carico conta doppio sul tronco
    let abbattuto = h.combattimento.colpisciAlbero(colpo.albero, h.camera.position);
    if (carico && !abbattuto) abbattuto = h.combattimento.colpisciAlbero(colpo.albero, h.camera.position);
    h._usura(ACCETTA.USURA_ALBERO * usura);
    h.ultimaAzione = abbattuto ? 'Albero abbattuto!' : 'Colpo al tronco';
  }
  if (h.accettaRotta) h.ultimaAzione += ' — accetta rotta!';
}

function lancia(h) {
  const L = ACCETTA.LANCIO;
  h.accettaInMano = false;
  h.vistaArma.m.gruppo.visible = false;
  h.camera.getWorldDirection(h._mira);
  const origine = h.camera.position.clone().addScaledVector(h._mira, 0.6);
  // Il danno cala con l'usura: rotta = nessun danno
  const danno = L.DANNO * (h.affilatura / ACCETTA.AFFILATURA_MAX);
  h.combattimento.scocca(origine, h._mira.clone(), h, { tipo: 'accetta', danno });
  h.ultimaAzione = 'Accetta lanciata!';
}

/** Danno ridotto mentre si para; ogni colpo parato consuma affilatura */
export function parata(h, q, fonte) {
  if (!h.parando || fonte) return q; // trappole, fuoco e alberi non si parano
  h._usura(ACCETTA.PARATA.USURA);
  h.ultimaAzione = '🛡 Parato!';
  return Math.round(q * (1 - ACCETTA.PARATA.RIDUZIONE));
}
