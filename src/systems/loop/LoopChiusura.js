// LoopChiusura.js — chiusura partita e utilità del loop
// Mixin agganciato al prototype di LoopPartita
import { SETTINGS } from '../../settings.js';
import { HokenDrop } from './HokenDrop.js';
import { Salvataggio } from './Salvataggio.js';
import { ramoDi } from '../potenziamenti/Catalogo.js';
import { dropMinimo, bonusFascia, pedaggio, risolviNonTrovati } from './RegoleLoop.js';

const L = SETTINGS.LOOP;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;


export const LoopChiusura = {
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
    if (this._potPersi) righe.push(`Potenziamenti persi: −${this._potPersi}`);
    if (nota) righe.push(nota);
    if (!continua) righe.push(`<b>Stash ora: ${Salvataggio.hoken} hoken</b>`);
    this.esito = { titolo, sub, righe, vince, rientro, continua, portati: continua ? this.pila : 0 };
    console.log(`${LOG} Loop: ${titolo} — rientrano ${rientro} hoken`);
  },


  // ---- Interni ----

  _crea(pos, q, opz) {
    const d = new HokenDrop(this.scena, this.mappa, pos, q, opz);
    this.drops.push(d);
    return d;
  },


  _togli(d) {
    d.rimuovi();
    this.drops = this.drops.filter(x => x !== d);
  },


  _vicino(pos) {
    let best = null, dMin = L.RAGGIO_RACCOLTA;
    for (const d of this.drops) {
      if (!d.visibilePer(this.ruolo)) continue;
      const dist = d.distanzaDa(pos);
      if (dist < dMin) { dMin = dist; best = d; }
    }
    return best;
  },
};
