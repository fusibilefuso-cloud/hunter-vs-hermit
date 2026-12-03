// ============================================================
// Impostazioni.js — Impostazioni utente (singleton, salvate in localStorage)
// Chiavi: audioDisattivo (bool) · volume (0..1) · giorno (bool) · neve (bool)
// Chi vuole reagire ai cambi si registra con suCambio(fn(chiave, valore)).
// ============================================================

import { SETTINGS } from '../settings.js';

const { CHIAVE_STORAGE, DEFAULT } = SETTINGS.IMPOSTAZIONI;

// Valida un valore in base al tipo del default (ignora dati corrotti)
function normalizza(chiave, valore) {
  if (typeof DEFAULT[chiave] === 'boolean') return valore === true;
  const n = Number(valore);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : DEFAULT[chiave];
}

class StoreImpostazioni {
  constructor() {
    this.valori = { ...DEFAULT };
    this._ascoltatori = new Set();
    this._anteprima = new Set();
    try {
      const salvato = JSON.parse(localStorage.getItem(CHIAVE_STORAGE) || '{}');
      for (const k of Object.keys(DEFAULT)) if (k in salvato) this.valori[k] = normalizza(k, salvato[k]);
    } catch { /* storage non disponibile o JSON rotto: restano i default */ }
  }

  get audioDisattivo() { return this.valori.audioDisattivo; }
  get volume()         { return this.valori.volume; }
  get giorno()         { return this.valori.giorno; }
  get neve()           { return this.valori.neve; }

  imposta(chiave, valore) {
    if (!(chiave in DEFAULT)) return;
    const v = normalizza(chiave, valore);
    if (v === this.valori[chiave]) return;
    this.valori[chiave] = v;
    try { localStorage.setItem(CHIAVE_STORAGE, JSON.stringify(this.valori)); } catch { /* ignora */ }
    this._ascoltatori.forEach(fn => fn(chiave, v));
  }

  /** Registra un ascoltatore dei cambi; ritorna la funzione per annullarlo. */
  suCambio(fn) { this._ascoltatori.add(fn); return () => this._ascoltatori.delete(fn); }

  /** Richiesta di un suono di prova (slider volume rilasciato, anche in pausa/menu). */
  suAnteprima(fn) { this._anteprima.add(fn); return () => this._anteprima.delete(fn); }
  anteprimaVolume() { this._anteprima.forEach(fn => fn()); }
}

export const Impostazioni = new StoreImpostazioni();
