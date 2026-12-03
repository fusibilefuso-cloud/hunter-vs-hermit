// ============================================================
// HunterAccetta.js — Logica dell'accetta
//   click: fendente (tieni per il colpo carico, più forte e più usurante)
//   tasto destro: parata (riduce il danno, consuma affilatura)
//   G tenuto (potenziamento «Ti prendo»): carica e lancia l'accetta (recuperabile con E, vedi Hunter._raccogliExtra)
//   Macellaio: chi viene colpito sanguina (vedi systems/SangueSystem.js)
// Stato sull'Hunter: affilatura, accettaInMano, parando, _caricaAccetta
// ============================================================

import { SETTINGS } from '../settings.js';

const { ACCETTA, ARCO } = SETTINGS.HUNTER;

export function aggiornaAccetta(h, bersagli, delta) {
  h.parando = false;
  if (!h.accettaInMano) { h._caricaAccetta = h._caricaLancio = 0; return; }

  if (aggiornaLancio(h, delta)) return;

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
  const trappola = h.combattimento.trappolaColpita(h.camera, ACCETTA.DISTANZA_MAX);   // solo se le vede
  if (!colpo && !trappola) { h.ultimaAzione = 'Mancato'; return; }
  if (h.accettaRotta) { h.ultimaAzione = 'Colpo inutile — accetta rotta'; return; }
  if (trappola && (!colpo || trappola.distanza < colpo.distanza)) {   // la trappola è più vicina di ciò che c'è dietro
    h.combattimento.distruggiTrappola(trappola);
    h._usura(ACCETTA.USURA_ALBERO);
    h.ultimaAzione = `Trappola distrutta!${h.accettaRotta ? ' — accetta rotta!' : ''}`;
    return;
  }

  const molt = carico ? ACCETTA.CARICA_DANNO : 1;
  const usura = carico ? ACCETTA.CARICA_USURA : 1;
  if (colpo.tipo === 'giocatore') {
    const danno = Math.round(ACCETTA.DANNO * molt * (colpo.testa ? ARCO.TESTA_MOLT : 1));
    const morto = colpo.giocatore.subiDanno(danno);
    h._usura(ACCETTA.USURA_GIOCATORE * usura);
    if (!morto && h.ha('macellaio')) h.combattimento.sangue.applica(colpo.giocatore);   // Macellaio: sanguinamento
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

// G (solo con «Ti prendo»): tieni per caricare, rilascia per lanciare. Senza potenziamento niente lancio.
// true finché G è in uso (blocca il fendente)
function aggiornaLancio(h, delta) {
  if (!h.ha('tiPrendo')) {
    if (h.input.premuto('KeyG')) h.notifica('Lancio: serve il potenziamento «Ti prendo»');
    return false;
  }
  if (h.input.tasti.g) {
    h._caricaLancio = Math.min(1, (h._caricaLancio ?? 0) + delta / ACCETTA.LANCIO.CARICA_TEMPO);
    h._caricaAccetta = h._caricaLancio;   // la barra di carica sotto il mirino è la stessa del fendente
    return true;
  }
  if (h._caricaLancio > 0) {
    const carica = h._caricaLancio;
    h._caricaLancio = h._caricaAccetta = 0;
    lancia(h, carica);
    return true;
  }
  return false;
}

function lancia(h, carica) {
  const L = ACCETTA.LANCIO;
  const potenza = L.POTENZA_MIN + (1 - L.POTENZA_MIN) * carica;
  h.accettaInMano = false;
  h.vistaArma.m.gruppo.visible = false;
  h.camera.getWorldDirection(h._mira);
  const origine = h.camera.position.clone().addScaledVector(h._mira, 0.6);
  // Il danno cala con l'usura: rotta = nessun danno
  const danno = L.DANNO * (h.affilatura / ACCETTA.AFFILATURA_MAX) * potenza;
  h.combattimento.scocca(origine, h._mira.clone(), h, { tipo: 'accetta', danno, potenza });
  h.ultimaAzione = `Accetta lanciata! (${Math.round(potenza * 100)}%)`;
}

/** Danno ridotto mentre si para; ogni colpo parato consuma affilatura */
export function parata(h, q, fonte) {
  if (!h.parando || fonte) return q; // trappole, fuoco e alberi non si parano
  h._usura(ACCETTA.PARATA.USURA);
  h.ultimaAzione = '🛡 Parato!';
  return Math.round(q * (1 - ACCETTA.PARATA.RIDUZIONE));
}
