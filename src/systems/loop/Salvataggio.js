// ============================================================
// Salvataggio.js — Stash di hoken e haken (singleton, localStorage)
// Tutto ciò che sta qui è "al sicuro": gli hoken portati in partita
// vengono prelevati dallo stash e vi rientrano solo a fine partita.
// ============================================================

import { SETTINGS } from '../../settings.js';
import { conversione } from './RegoleLoop.js';
import { RAMI, trova, costoProssimo } from '../potenziamenti/Catalogo.js';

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
        for (const r of Object.keys(RAMI)) {   // solo id validi, senza doppioni, max 3; costo pagato (default: posizione+1)
          const v = Array.isArray(s.pot?.[r]) ? s.pot[r] : [], c = Array.isArray(s.costi?.[r]) ? s.costi[r] : [];
          const visti = new Set();
          v.forEach((id, i) => {
            if (!trova(r, id) || visti.has(id) || visti.size >= 3) return;
            visti.add(id);
            this.d.pot[r].push(id);
            this.d.costi[r].push(intero(c[i], 0) || this.d.pot[r].length);
          });
        }
      }
    } catch { /* storage non disponibile o JSON rotto: nuovo salvataggio */ }
  }

  get hoken() { return this.d.hoken; }
  get haken() { return this.d.haken; }
  /** Hoken già convertiti oggi (si azzera al cambio di giorno) */
  get convertitiOggi() { return this.d.giorno === oggi() ? this.d.convertiti : 0; }

  reset(salva = true) {
    this.d = { hoken: L.STASH_INIZIALE, haken: 0, giorno: oggi(), convertiti: 0, pot: { arco: [], accetta: [], eremita: [] }, costi: { arco: [], accetta: [], eremita: [] } };
    if (salva) this._salva();
  }

  /** Hard reset: tutto alla base (hoken, haken, potenziamenti, conversioni), si riparte con STASH_HARD_RESET hoken. */
  hardReset() {
    this.reset(false);
    this.d.hoken = L.STASH_HARD_RESET;
    this._salva();
  }

  // ---- Potenziamenti (permanenti, si perdono alla morte nel ramo giocato) ----
  potenziamenti(ramo) { return [...(this.d.pot[ramo] ?? [])]; }

  /** Compra un potenziamento: l'N-esimo del ramo costa N hoken. { ok, costo | motivo } */
  compraPotenziamento(ramo, id) {
    const p = trova(ramo, id), mio = this.d.pot[ramo];
    if (!p || !mio) return { ok: false, motivo: 'Potenziamento sconosciuto' };
    if (!p.pronto) return { ok: false, motivo: 'Non ancora disponibile' };
    if (mio.includes(id)) return { ok: false, motivo: 'Già sbloccato' };
    const costo = costoProssimo(mio.length);
    if (costo === null) return { ok: false, motivo: 'Ramo completo' };
    if (costo > this.d.hoken) return { ok: false, motivo: `Servono ${costo} hoken` };
    this.d.hoken -= costo;
    mio.push(id);
    this.d.costi[ramo].push(costo);   // si ricorda quanto è costato: il rimborso è esatto
    this._salva();
    return { ok: true, costo };
  }

  /** Hoken pagati per un potenziamento posseduto (0 se non lo possiedi) */
  costoPagato(ramo, id) {
    const i = this.d.pot[ramo]?.indexOf(id) ?? -1;
    return i < 0 ? 0 : this.d.costi[ramo][i];
  }

  /** Rimuove un potenziamento e rende TUTTI gli hoken pagati per esso (solo prima di entrare in partita) */
  rimuoviPotenziamento(ramo, id) {
    const mio = this.d.pot[ramo], i = mio?.indexOf(id) ?? -1;
    if (i < 0) return { ok: false, motivo: 'Non lo possiedi' };
    const rimborso = this.d.costi[ramo][i];
    mio.splice(i, 1); this.d.costi[ramo].splice(i, 1);
    this.d.hoken += rimborso;
    this._salva();
    return { ok: true, rimborso };
  }

  /** Morte: il ramo giocato perde tutti i potenziamenti. Ritorna quanti ne ha persi */
  perdiPotenziamenti(ramo) {
    const n = this.d.pot[ramo]?.length ?? 0;
    if (n > 0) { this.d.pot[ramo] = []; this.d.costi[ramo] = []; this._salva(); }
    return n;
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
