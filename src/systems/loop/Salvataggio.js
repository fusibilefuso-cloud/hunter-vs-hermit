// ============================================================
// Salvataggio.js — Stash di hoken e haken (singleton, localStorage)
// Tutto ciò che sta qui è "al sicuro": gli hoken portati in partita
// vengono prelevati dallo stash e vi rientrano solo a fine partita.
// ============================================================

import { SETTINGS } from '../../settings.js';
import { conversione } from './RegoleLoop.js';

const L = SETTINGS.LOOP;
const oggi = () => new Date().toISOString().slice(0, 10);
const intero = (v, def) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : def);

class StoreLoop {
  constructor() {
    this.reset(false);
    try {
      const s = JSON.parse(localStorage.getItem(L.CHIAVE_STORAGE) || 'null');
      if (s) {
        this.d.hoken = intero(s.hoken, this.d.hoken);
        this.d.haken = intero(s.haken, 0);
        this.d.giorno = typeof s.giorno === 'string' ? s.giorno : oggi();
        this.d.convertiti = intero(s.convertiti, 0);
      }
    } catch { /* storage non disponibile o JSON rotto: nuovo salvataggio */ }
  }

  get hoken() { return this.d.hoken; }
  get haken() { return this.d.haken; }
  /** Hoken già convertiti oggi (si azzera al cambio di giorno) */
  get convertitiOggi() { return this.d.giorno === oggi() ? this.d.convertiti : 0; }

  reset(salva = true) {
    this.d = { hoken: L.STASH_INIZIALE, haken: 0, giorno: oggi(), convertiti: 0 };
    if (salva) this._salva();
  }

  aggiungiHoken(n) {
    this.d.hoken += intero(n, 0);
    this._salva();
  }

  /** Preleva n hoken dallo stash (per portarli in partita). false se non bastano */
  preleva(n) {
    n = intero(n, -1);
    if (n < 0 || n > this.d.hoken) return false;
    this.d.hoken -= n;
    this._salva();
    return true;
  }

  /** Converte n hoken in haken (tetto giornaliero a tasso pieno). Ritorna gli haken ottenuti o null */
  converti(n) {
    n = intero(n, 0);
    if (n <= 0 || n > this.d.hoken) return null;
    const haken = conversione(n, this.convertitiOggi);
    this.d.convertiti = this.convertitiOggi + n;
    this.d.giorno = oggi();
    this.d.hoken -= n;
    this.d.haken += haken;
    this._salva();
    return haken;
  }

  _salva() {
    try { localStorage.setItem(L.CHIAVE_STORAGE, JSON.stringify(this.d)); } catch { /* ignora */ }
  }
}

export const Salvataggio = new StoreLoop();
