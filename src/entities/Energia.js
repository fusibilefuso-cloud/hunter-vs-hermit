// ============================================================
// Energia.js — Energia di corsa (consumo, attesa, rigenerazione, esaurimento)
// Usata da Player; l'HUD legge energia/esausto tramite i getter di Player.
// ============================================================

import { SETTINGS } from '../settings.js';

const { PLAYER } = SETTINGS;

export class Energia {
  constructor() {
    this.valore = PLAYER.ENERGIA_MAX;
    this.esausto = false;
    this._attesa = 0;
  }

  // Aggiorna e restituisce true se il giocatore sta correndo
  aggiorna(delta, vuoleCorrere) {
    if (this.esausto && this.valore >= PLAYER.ENERGIA_RIPRESA) this.esausto = false;
    let corre = vuoleCorrere && !this.esausto && this.valore > 0;

    if (corre) {
      this.valore = Math.max(0, this.valore - PLAYER.ENERGIA_CONSUMO * delta);
      this._attesa = PLAYER.ENERGIA_ATTESA;
      if (this.valore <= 0) { this.esausto = true; corre = false; }
    } else if (this._attesa > 0) {
      this._attesa -= delta;
    } else {
      this.valore = Math.min(PLAYER.ENERGIA_MAX, this.valore + PLAYER.ENERGIA_RIGENERA * delta);
    }
    return corre;
  }
}
