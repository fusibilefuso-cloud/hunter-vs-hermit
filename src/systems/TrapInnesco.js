// TrapInnesco.js — disinnesco (E tenuto) e innesco (click tenuto) delle trappole
// Mixin agganciato al prototype di TrapSystem
import { SETTINGS } from '../settings.js';
import { creaMeshMina, creaMeshBomba, creaMeshTagliola, rinforzaMesh } from './TrapMeshes.js';
import { Trappola } from './Trappola.js';
import { verificaTrigger } from './TrapTrigger.js';
import { AnteprimaTrappola } from './AnteprimaTrappola.js';
import { RICETTE, ID_RICETTE, eCreata, testoRicetta } from './creazionista/Ricette.js';
import { creaMeshCreata } from './creazionista/MeshCreate.js';

const H  = SETTINGS.HERMIT;
const LT = H.LAYER_TRAPPOLE;
const TIPI = ['mina', 'bomba_albero', 'tagliola'];
const NOMI = { mina: 'Mina', bomba_albero: 'Bomba albero', tagliola: 'Tagliola' };


export const TrapInnesco = {
  // false = nessun disinnesco, true = in corso, 'fatto' = completato ora
  _aggiornaDisinnesco(camera, premuto, dt) {
    const t = premuto ? this._trappola_vicina(camera) : null;
    if (!t) { this._disinnesco = null; return false; }
    if (this._disinnesco?.trappola !== t) this._disinnesco = { trappola: t, t: 0 };
    this._disinnesco.t += dt;
    this._innesco = null;
    const f = this._disinnesco.t / H.TEMPO_DISINNESCO;
    if (f >= 1) {
      this._rimuovi(t);
      this._disinnesco = null;
      this.progresso = null;
      return 'fatto';
    }
    this.progresso = { testo: `Disinnesco… ${Math.floor(f * 100)}%`, frazione: f };
    return true;
  },


  _aggiornaInnesco(camera, premuto, dt) {
    if (!premuto) { this._innesco = null; this._attesaRilascio = false; this.progresso = null; return ''; }
    if (this._attesaRilascio) return '';
    if (this.slotsLiberi <= 0) { this.progresso = null; return `Limite trappole raggiunto (${this.maxTrappole}/${this.maxTrappole})`; }
    if (eCreata(this.selezionata) && !this._senzaLimite) {   // servono ingredienti
      const man = this.borsa?.mancanti(this.selezionata, this.inventario) ?? ['ingredienti'];
      if (man.length) { this.progresso = null; return `Mancano: ${man.join(', ')}`; }
    }

    const b = this._bersaglioPiazzamento(camera);
    if (!b) {
      this._innesco = null; this.progresso = null;
      return this.selezionata === 'bomba_albero' ? 'Mira un albero vicino' : 'Guarda il terreno vicino';
    }
    const stesso = this._innesco && this._innesco.chiave === b.chiave
      && (!b.punto || this._innesco.punto.distanceTo(b.punto) < 0.8);
    if (!stesso) this._innesco = { chiave: b.chiave, punto: b.punto, t: 0 };
    this._innesco.t += dt;

    const f = this._innesco.t / H.TEMPO_INNESCO;
    if (f < 1) {
      this._anteprima.mostra(this.selezionata, b, camera, f, this.rinforzo);
      this.progresso = { testo: `Innesco… ${Math.floor(f * 100)}%`, frazione: f };
      return '';
    }
    this._innesco = null; this.progresso = null;
    this._attesaRilascio = true;   // serve rilasciare il click prima del prossimo
    return b.punto ? this._piazzaATerra(this.selezionata, b.punto) : this._piazzaBomba(b.albero, camera);
  },
};
