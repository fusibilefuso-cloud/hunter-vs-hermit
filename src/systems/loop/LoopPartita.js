// ============================================================
// LoopPartita.js — Regole del loop (hoken) per una partita vs AI (slice offline)
//
// Il giocatore locale porta `taglia` hoken prelevati dallo stash. Esiti:
//   • vince (uccide l'IA): l'IA lascia il suo carico (+ drop minimo se match ≥ 60s,
//     + bonus di fascia) → fase 'loot' (TEMPO_LOOT s) per raccoglierlo con E
//   • perde: il carico passa all'avversario; hoken nascosti dall'Eremita → 90/5/5
//   • timer scaduto: l'Hunter perde (PENALE_TIMEOUT hoken bruciati), l'Eremita vince
//   • abbandono: tutto ciò che non è già in stash è perso
// Tasti (via SandboxSystem): E raccoglie · H lascia/nasconde gli hoken (un solo mucchio)
// ============================================================

import { SETTINGS } from '../../settings.js';
import { HokenDrop } from './HokenDrop.js';
import { Salvataggio } from './Salvataggio.js';
import { dropMinimo, bonusFascia, pedaggio, risolviNonTrovati } from './RegoleLoop.js';

const L = SETTINGS.LOOP;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;

export class LoopPartita {
  /** @param {{ruolo, taglia, scena, mappa, locale, ia, rng?}} o  `taglia` già prelevata dallo stash */
  constructor({ ruolo, taglia, scena, mappa, locale, ia, rng = Math.random }) {
    Object.assign(this, { ruolo, taglia, scena, mappa, locale, ia, rng });
    this.pila = taglia;                              // hoken in mano al giocatore locale
    this.pilaIA = L.IA_RILASCIA ? L.IA_TAGLIA : 0;   // carico dell'IA (solo per provare la slice)
    this.drops = [];
    this.dropProprio = null;                         // hoken lasciati dal locale (uno solo)
    this.durata = 0;
    this.fase = 'partita';                           // 'partita' | 'loot' | 'scelta' (solo Eremita) | 'finita'
    this.tassaUscita = 0;                            // pedaggio che pagherebbe uscendo (fase 'scelta')
    this.lootRestante = 0;
    this.raccolti = 0;                               // hoken presi da un'uccisione (→ pedaggio)
    this.esito = null;                               // { titolo, sub, righe, vince } a fine partita
    this._ritorno = 0;                               // hoken tornati al proprietario (5%)
    this._conto = { creati: 0, guadagnati: 0, persi: 0, bruciati: 0 };
    locale.loop = this;
  }

  aggiorna(delta, timerScaduto = false) {
    for (const d of this.drops) d.aggiorna(delta);
    if (this.fase === 'partita') {
      this.durata += delta;
      const localeMorto = !this.locale.vivo, iaMorta = !this.ia.vivo;
      if (localeMorto && iaMorta) this._sconfitta(null);
      else if (iaMorta) this._vittoria();
      else if (localeMorto) this._sconfitta('ia');
      else if (timerScaduto) this._timeout();
    } else if (this.fase === 'loot') {
      this.lootRestante -= delta;
      // il loot finisce quando il bottino dell'uccisione è raccolto (gli hoken lasciati dal giocatore non contano)
      if (this.lootRestante <= 0 || !this.drops.some(d => d.daUccisione)) this._chiudiLoot();
    }
  }

  // ---- Comandi del giocatore (chiamati da SandboxSystem) ----

  /** E: raccoglie il mucchio di hoken vicino. true se ha raccolto */
  raccogli(giocatore) {
    if (this.fase === 'finita') return false;
    const d = this._vicino(giocatore.posizione);
    if (!d) return false;
    this.pila += d.quantita;
    if (d.daUccisione) { this.raccolti += d.quantita; this._conto.guadagnati += d.quantita; }
    if (d === this.dropProprio) this.dropProprio = null;
    this._togli(d);
    giocatore.notifica(`+${d.quantita} hoken`);
    return true;
  }

  /** H: lascia tutti gli hoken in un solo punto (l'Eremita li nasconde all'Hunter) */
  lasciaHoken(giocatore) {
    if (this.fase !== 'partita') return;
    if (this.dropProprio) { giocatore.notifica('Hoken già lasciati: raccoglili con E'); return; }
    if (this.pila <= 0) { giocatore.notifica('Non hai hoken da lasciare'); return; }
    const hermit = this.ruolo === 'hermit';
    this.dropProprio = this._crea(giocatore.posizione, this.pila, { nascosto: hermit, attraversa: hermit });
    giocatore.notifica(hermit ? 'Hoken nascosti' : 'Hoken lasciati a terra (l\'Eremita li vede)');
    this.pila = 0;
  }

  /** Suggerimento HUD per la posizione data */
  suggerimento(pos) {
    const d = this._vicino(pos);
    if (d) return `E — raccogli ${d.quantita} hoken`;
    if (this.fase === 'partita' && this.pila > 0 && !this.dropProprio) return 'H — lascia gli hoken';
    return '';
  }

  /** Uscita dal menu a partita in corso: ciò che non è in stash è perso */
  abbandona() {
    if (this.fase === 'finita') return;
    this._conto.persi += this.pila + (this.dropProprio?.quantita ?? 0);
    this.fase = 'finita';
    console.log(`${LOG} Loop: partita abbandonata, hoken persi`);
  }

  distruggi() {
    this.drops.forEach(d => d.rimuovi());
    this.drops = [];
    if (this.locale) this.locale.loop = null;
  }

  // ---- Esiti ----

  _vittoria() {
    const base = this.pilaIA + dropMinimo(this.durata, this.pilaIA);
    const extra = bonusFascia(base, this.pila);
    this._conto.creati += (base - this.pilaIA) + extra;
    this.pilaIA = 0;
    if (base + extra > 0) {
      const c = this._crea(this.ia.posizione, base + extra, { attraversa: this.ruolo === 'hermit' });
      c.daUccisione = true;
    }
    this.fase = 'loot';
    this.lootRestante = L.TEMPO_LOOT;
    this.locale.notifica(base + extra > 0 ? `Hai vinto! Raccogli gli hoken (${base + extra})` : 'Hai vinto!');
    if (!this.drops.some(d => d.daUccisione)) this._chiudiLoot();
  }

  _chiudiLoot() {
    if (this.dropProprio) {                     // i propri hoken lasciati prima non sono "non trovati": tornano in mano
      this.pila += this.dropProprio.quantita; this._togli(this.dropProprio); this.dropProprio = null;
    }
    for (const d of [...this.drops]) {          // non raccolti: 90% svanisce, 5% a chi vince
      const r = risolviNonTrovati(d.quantita, this.rng);
      this._conto.bruciati += r.svaniti + r.proprietario;
      this.pila += r.altro; this._conto.guadagnati += r.altro;
      this._togli(d);
    }
    if (this.ruolo === 'hermit') {              // l'Eremita sceglie: restare nella lobby o uscire (con pedaggio)
      this.tassaUscita = pedaggio(this.raccolti, this.pila);
      this.fase = 'scelta';
      console.log(`${LOG} Loop: Eremita vincitore, scelta continua/esci (pedaggio ${this.tassaUscita})`);
      return;
    }
    this._chiudi('HUNTER VINCE', 'Hai vinto', true);
  }

  /**
   * Scelta dell'Eremita dopo aver raccolto il bottino: 'continua' (resta, nuovo Hunter, niente pedaggio,
   * gli hoken restano in mano) oppure 'esci' (paga il pedaggio e rientra in pre-lobby).
   */
  scegli(azione) {
    if (this.fase !== 'scelta') return;
    if (azione === 'continua') {
      this._chiudi('HERMIT VINCE', 'Resti nella lobby', true, `Porti con te ${this.pila} hoken`, true);
    } else {
      const tassa = this.tassaUscita;
      this.pila -= tassa; this._conto.bruciati += tassa;
      this._chiudi('HERMIT VINCE', 'Hai vinto', true, tassa ? `Pedaggio di uscita: −${tassa} hoken` : '');
    }
  }

  _sconfitta(vincitore) {
    this._conto.persi += this.pila; this.pila = 0;
    const d = this.dropProprio;
    if (d) {                                   // hoken lasciati prima di morire
      if (this.ruolo === 'hermit') {           // nascosti: l'IA non li cerca → 90/5/5
        const r = risolviNonTrovati(d.quantita, this.rng);
        this._conto.bruciati += r.svaniti; this._conto.persi += r.altro; this._ritorno += r.proprietario;
      } else this._conto.persi += d.quantita;
      this._togli(d); this.dropProprio = null;
    }
    this._chiudi(vincitore ? 'SCONFITTA' : 'NESSUN VINCITORE', vincitore ? 'Sei stato eliminato' : 'Morte simultanea', false);
  }

  _timeout() {
    if (this.ruolo === 'hunter') {
      const paga = Math.min(L.PENALE_TIMEOUT, this.pila);
      this.pila -= paga; this._conto.bruciati += paga;
      if (this.dropProprio) { this._conto.persi += this.dropProprio.quantita; this._togli(this.dropProprio); this.dropProprio = null; }
      this._chiudi('TEMPO SCADUTO', 'L\'eremita è sopravvissuto', false, paga ? `Penale: −${paga} hoken bruciato` : 'Nessun hoken da pagare');
    } else {
      if (this.dropProprio) { this.pila += this.dropProprio.quantita; this._togli(this.dropProprio); this.dropProprio = null; }
      this._chiudi('HERMIT VINCE', 'Sei sopravvissuto', true);
    }
  }

  _chiudi(titolo, sub, vince, nota = '', continua = false) {
    this.fase = 'finita';
    const rientro = continua ? 0 : this.pila + this._ritorno; // in serie gli hoken restano in mano
    if (!continua) Salvataggio.aggiungiHoken(rientro);
    const c = this._conto;
    const righe = [`Hoken portati: ${this.taglia}`];
    if (c.guadagnati) righe.push(`Guadagnati: +${c.guadagnati}`);
    if (c.persi) righe.push(`Persi: −${c.persi}`);
    if (c.bruciati) righe.push(`Bruciati: −${c.bruciati}`);
    if (this._ritorno) righe.push(`Ritrovati al rientro: +${this._ritorno}`);
    if (nota) righe.push(nota);
    if (!continua) righe.push(`<b>Stash ora: ${Salvataggio.hoken} hoken</b>`);
    this.esito = { titolo, sub, righe, vince, rientro, continua, portati: continua ? this.pila : 0 };
    console.log(`${LOG} Loop: ${titolo} — rientrano ${rientro} hoken`);
  }

  // ---- Interni ----

  _crea(pos, q, opz) {
    const d = new HokenDrop(this.scena, this.mappa, pos, q, opz);
    this.drops.push(d);
    return d;
  }

  _togli(d) {
    d.rimuovi();
    this.drops = this.drops.filter(x => x !== d);
  }

  _vicino(pos) {
    let best = null, dMin = L.RAGGIO_RACCOLTA;
    for (const d of this.drops) {
      if (!d.visibilePer(this.ruolo)) continue;
      const dist = d.distanzaDa(pos);
      if (dist < dMin) { dMin = dist; best = d; }
    }
    return best;
  }
}
