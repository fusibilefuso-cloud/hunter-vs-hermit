// ============================================================
// Hunter.js — Cacciatore: arco (frecce limitate) o accetta (affilatura)
//
// Comandi condivisi (inventario, E/Q/F/Tab, C) → Player + SandboxSystem.
// Specifico Hunter:
//   E — recupera anche le frecce conficcate
//   F — pietra: affila l'accetta · con l'arco crea una freccia
//       (2 pietre + 1 foglia); altrimenti distrazione (base)
//   Click sinistro — arco: tieni per caricare, rilascia per scoccare · R tipo freccia
//                    accetta: fendente (tieni = colpo carico) · tasto destro parata · G lancio
//   Logica in HunterArco.js / HunterAccetta.js
// ============================================================

import { Player }           from './Player.js';
import { SETTINGS }         from '../settings.js';
import { WeaponView }       from './weapons/WeaponView.js';
import { InventorySystem }  from '../systems/InventorySystem.js';
import { aggiornaArco }     from './HunterArco.js';
import { aggiornaAccetta, parata } from './HunterAccetta.js';

const { ARCO, ACCETTA } = SETTINGS.HUNTER;
const { AFFILATURA_PIETRA } = SETTINGS.SANDBOX;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;

export class Hunter extends Player {
  constructor(scena, input, posizioneIniziale, tipoArma = 'arco') {
    super(scena, input, posizioneIniziale);
    this.tipoArma     = tipoArma;
    this.suggerimento = '';
    this._cooldown    = 0;
    this._mira        = new THREE.Vector3();
    this._carica      = 0;        // arco: carica del tiro (0..1)
    this._caricando   = false;
    this.tipoFreccia  = 'normale';
    this._caricaAccetta = 0;      // accetta: carica del fendente (0..1)
    this.accettaInMano = true;    // false mentre è stata lanciata
    this.parando      = false;

    if (tipoArma === 'arco') {
      this.frecce    = ARCO.FRECCE_MAX;
      this.frecceMax = ARCO.FRECCE_MAX;
    } else {
      this.affilatura = ACCETTA.AFFILATURA_MAX;
    }

    this.vistaArma = new WeaponView(this.camera, tipoArma);
    console.log(`${LOG} Hunter — arma: ${tipoArma}`);
  }

  // ---- Hook dei comandi condivisi --------------------------

  // E senza drop vicino: recupera una freccia conficcata o l'accetta lanciata
  _raccogliExtra() {
    if (!this.combattimento) return;
    const arco = this.tipoArma === 'arco';
    const vicina = this.combattimento.frecciaVicina(this.camera.position, arco ? 'freccia' : 'accetta');
    if (!vicina || !this.combattimento.raccogli(vicina)) return;
    if (arco) {
      this.frecce = Math.min(this.frecceMax, this.frecce + 1);
      this.ultimaAzione = 'Freccia recuperata';
    } else {
      this.accettaInMano = true;
      this.ultimaAzione = 'Accetta recuperata';
    }
  }

  // Accetta lanciata andata persa: torna in mano
  accettaPersa() { this.accettaInMano = true; }

  // Danno ridotto dalla parata
  _modificaDanno(q, fonte) { return this.tipoArma === 'accetta' ? parata(this, q, fonte) : q; }

  // F: affila l'accetta o crea una freccia; false → distrazione
  _usaOggetto(tipo, inv) {
    if (tipo === 'pietra' && this.tipoArma === 'accetta') {
      if (this.affilatura >= ACCETTA.AFFILATURA_MAX) { this.ultimaAzione = 'Accetta già affilata'; return true; }
      inv.rimuovi('pietra');
      this.affilatura = Math.min(ACCETTA.AFFILATURA_MAX, this.affilatura + AFFILATURA_PIETRA);
      this.ultimaAzione = `Accetta affilata! (+${AFFILATURA_PIETRA}%)`;
      return true;
    }
    if ((tipo === 'pietra' || tipo === 'foglia') && this.tipoArma === 'arco') {
      if (this.frecce >= this.frecceMax) { this.ultimaAzione = 'Faretra piena'; return true; }
      if (!inv.consuma(InventorySystem.RICETTA_FRECCIA)) {
        this.ultimaAzione = 'Freccia: serve 2 pietre + 1 foglia';
        return true;
      }
      this.frecce++;
      this.ultimaAzione = 'Freccia creata!';
      return true;
    }
    return false;
  }

  get accettaRotta() { return this.tipoArma === 'accetta' && this.affilatura <= 0; }

  get statoArma() {
    if (this.tipoArma === 'arco')
      return { nome: `ARCO · ${ARCO.TIPI[this.tipoFreccia].nome}`,
               testo: `${this.frecce} <span>/ ${this.frecceMax}</span>`,
               frazione: this.frecce / this.frecceMax, carica: this._carica };
    const f = this.affilatura / ACCETTA.AFFILATURA_MAX;
    const testo = !this.accettaInMano ? 'LANCIATA' : this.parando ? 'PARATA 🛡'
      : this.accettaRotta ? 'ROTTA' : `${Math.round(f * 100)}%`;
    return { nome: 'ACCETTA', testo, frazione: f, barra: true, carica: this._caricaAccetta };
  }

  aggiorna(delta, bersagli = []) {
    super.aggiorna(delta, bersagli);
    this.vistaArma.m.gruppo.visible = this.locale && this.accettaInMano;
    if (!this.vivo || !this.locale || !this.input.locked || !this.combattimento) return;
    if (this._cooldown > 0) this._cooldown -= delta;

    this._aggiornaSuggerimento();
    if (this.tipoArma === 'arco') aggiornaArco(this, delta);
    else                           aggiornaAccetta(this, bersagli, delta);
    this._aggiornaVistaArma(delta);
  }

  _aggiornaSuggerimento() {
    if (this.suggerimentoRaccolta) { this.suggerimento = this.suggerimentoRaccolta; return; }
    if (this.tipoArma === 'arco') {
      this.suggerimento = this.combattimento.frecciaVicina(this.camera.position) ? 'E — raccogli freccia' : '';
    } else if (!this.accettaInMano) {
      this.suggerimento = this.combattimento.frecciaVicina(this.camera.position, 'accetta')
        ? 'E — recupera accetta' : 'Accetta lanciata: vai a recuperarla';
    } else {
      this.suggerimento = this.accettaRotta
        ? (this.inventario.conta('pietra') > 0 ? 'F — affila accetta con pietra' : 'Accetta rotta: nessun danno')
        : '';
    }
  }

  // ---- Vista arma ------------------------------------------

  _aggiornaVistaArma(delta) {
    const { x, z } = this.input.leggiDirezione();
    this.vistaArma.aggiorna(delta, {
      inMovimento:   x !== 0 || z !== 0,
      inCorsa:       this.staCorrendo,
      fase:          this.passi?.fase, // bob sincronizzato ai passi
      frecciaPronta: this.tipoArma === 'arco' && this.frecce > 0 && this._cooldown <= ARCO.CADENZA * 0.5,
      carica:        this.tipoArma === 'arco' ? this._carica : this._caricaAccetta,
      parando:       this.parando,
      tipoFreccia:   this.tipoFreccia,
      affilatura:    this.tipoArma === 'accetta' ? this.affilatura / ACCETTA.AFFILATURA_MAX : 1,
    });
  }

  _usura(quanto) {
    this.affilatura = Math.max(0, this.affilatura - quanto);
  }

  _onMorte() {
    super._onMorte();
    console.log(`${LOG} Hunter eliminato`);
  }
}
