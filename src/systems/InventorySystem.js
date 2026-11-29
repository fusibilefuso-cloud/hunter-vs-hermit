// ============================================================
// InventorySystem.js — Inventario sandbox (max 3 slot)
//
// Risorse: 'legno' | 'pietra' | 'foglia'
//
// Comandi (uguali per Hunter e Hermit, gestiti da SandboxSystem):
//   Tab → cambia oggetto selezionato · Q → lancia · F → usa
//
// Ricette:
//   2× pietra + 1× foglia             →  +1 freccia (arco)
//   1× pietra + 1× foglia + 1× legno  →  distrazione (richiamo per l'avversario)
//   pietra  → affila accetta
//
// Regole slot:
//   • Max 3 oggetti totali
//   • Stesso tipo si stacka sullo stesso slot
//   • Slot per tipo: uno slot per tipo, le unità si accumulano
// ============================================================

export class InventorySystem {
  constructor() {
    // slots: Array di { tipo: string, qty: number }
    this._slots = [];   // max 3 tipi distinti
    this.indiceSel = 0; // slot selezionato (Tab)
    this.MAX_SLOT = 3;
    this.MAX_PER_TIPO = 5; // max 5 unità per ogni tipo
  }

  // ---- Query -----------------------------------------------

  /** Totale oggetti (somma qty di tutti gli slot) */
  get totaleOggetti() {
    return this._slots.reduce((s, sl) => s + sl.qty, 0);
  }

  /** Conta gli oggetti di un tipo */
  conta(tipo) {
    const sl = this._slots.find(s => s.tipo === tipo);
    return sl ? sl.qty : 0;
  }

  /** true se c'è spazio per aggiungere un oggetto del tipo dato */
  puoAggiungere(tipo) {
    const esistente = this._slots.find(s => s.tipo === tipo);
    if (esistente) return esistente.qty < this.MAX_PER_TIPO;
    return this._slots.length < this.MAX_SLOT; // nuovo slot libero
  }

  /** Tipo dell'oggetto selezionato (null se inventario vuoto) */
  get tipoSelezionato() { return this._slots[this.indiceSel]?.tipo ?? null; }

  /** Passa allo slot successivo (Tab) */
  ciclaSelezione() {
    if (this._slots.length > 0) this.indiceSel = (this.indiceSel + 1) % this._slots.length;
  }

  /** Copia degli slot per l'HUD */
  get slots() {
    return this._slots.map(s => ({ ...s }));
  }

  // ---- Modifica --------------------------------------------

  /** Aggiunge qty unità di tipo. Restituisce true se riuscito. */
  aggiungi(tipo, qty = 1) {
    const esistente = this._slots.find(s => s.tipo === tipo);
    if (esistente) {
      if (esistente.qty + qty > this.MAX_PER_TIPO) return false;
      esistente.qty += qty;
      return true;
    }
    if (this._slots.length >= this.MAX_SLOT) return false;
    this._slots.push({ tipo, qty });
    return true;
  }

  /** Rimuove qty unità di tipo. Restituisce true se le aveva. */
  rimuovi(tipo, qty = 1) {
    const sl = this._slots.find(s => s.tipo === tipo);
    if (!sl || sl.qty < qty) return false;
    sl.qty -= qty;
    if (sl.qty <= 0) this._slots = this._slots.filter(s => s.tipo !== tipo);
    this.indiceSel = Math.min(this.indiceSel, Math.max(0, this._slots.length - 1));
    return true;
  }

  // ---- Crafting --------------------------------------------

  /** Consuma gli ingredienti se presenti. Es: consuma(InventorySystem.RICETTA_FRECCIA) */
  consuma(ricetta) {
    if (!Object.entries(ricetta).every(([t, q]) => this.conta(t) >= q)) return false;
    for (const [t, q] of Object.entries(ricetta)) this.rimuovi(t, q);
    return true;
  }

  static RICETTA_FRECCIA     = { pietra: 2, foglia: 1 };
  static RICETTA_DISTRAZIONE = { pietra: 1, foglia: 1, legno: 1 };

  // ---- Debug -----------------------------------------------
  toString() {
    return this._slots.map(s => `${s.tipo}×${s.qty}`).join(', ') || '(vuoto)';
  }
}
