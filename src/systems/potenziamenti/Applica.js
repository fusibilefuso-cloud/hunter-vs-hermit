// ============================================================
// Applica.js — Assegna al giocatore locale i potenziamenti del suo ramo
// vs AI: quelli comprati (stash). Allenamento: tutti gli implementati, gratis.
// ============================================================

import { Salvataggio } from '../loop/Salvataggio.js';
import { ramoDi, tuttiPronti } from './Catalogo.js';

export function applicaPotenziamenti(giocatore, scelta, tutti = false) {
  const ramo = ramoDi(scelta.ruolo, scelta.opzione);
  giocatore.impostaPotenziamenti(tutti ? tuttiPronti(ramo) : Salvataggio.potenziamenti(ramo));
}
