// ============================================================
// Borsa.js — Ingredienti dell'Eremita creazionista (separata dall'inventario a 3 slot)
// Max MAX_PER_TIPO per ingrediente. Le ricette usano anche risorse comuni dell'inventario.
// ============================================================

import { SETTINGS } from '../../settings.js';
import { INGREDIENTI, RICETTE } from './Ricette.js';

const MAX = SETTINGS.POTENZIAMENTI.CREAZIONISTA.MAX_PER_TIPO;

export class Borsa {
  constructor() {
    this.q = Object.fromEntries(Object.keys(INGREDIENTI).map(t => [t, 0]));
  }

  conta(tipo) { return this.q[tipo] ?? 0; }

  /** false se la borsa è piena per quel tipo */
  aggiungi(tipo, n = 1) {
    if (!(tipo in this.q) || this.q[tipo] + n > MAX) return false;
    this.q[tipo] += n;
    return true;
  }

  /** Cosa manca per creare la ricetta (lista di testi; vuota = si può creare) */
  mancanti(id, inventario) {
    const r = RICETTE[id], m = [];
    for (const [t, q] of Object.entries(r.ing)) if (this.conta(t) < q) m.push(`${q}× ${INGREDIENTI[t].nome}`);
    for (const [t, q] of Object.entries(r.comuni)) if ((inventario?.conta(t) ?? 0) < q) m.push(`${q}× ${t}`);
    return m;
  }

  /** Consuma gli ingredienti della ricetta. false (e niente consumato) se mancano */
  consuma(id, inventario) {
    if (this.mancanti(id, inventario).length) return false;
    const r = RICETTE[id];
    for (const [t, q] of Object.entries(r.ing)) this.q[t] -= q;
    for (const [t, q] of Object.entries(r.comuni)) inventario.rimuovi(t, q);
    return true;
  }

  /** Per l'HUD: "🟠2 🍄0 🦴1 🍒0" */
  get testo() {
    return Object.entries(INGREDIENTI).map(([t, i]) => `${i.emoji}${this.q[t]}`).join(' ');
  }
}
