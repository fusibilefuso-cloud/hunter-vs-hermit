// ============================================================
// Hermit.js — Eremita: si muove in prima persona e usa le trappole
// Le trappole sono gestite interamente da TrapSystem.
// ============================================================

import { Player }     from './Player.js';
import { SETTINGS }   from '../settings.js';
import { TrapSystem } from '../systems/TrapSystem.js';
import { Borsa } from '../systems/creazionista/Borsa.js';
import { IngredientiMondo } from '../systems/creazionista/IngredientiMondo.js';
import { eCreata, RICETTE } from '../systems/creazionista/Ricette.js';
import { aggiornaMimetismo, rompiMimetismo, raggioBagliore, testoMimetismo } from './HermitMimetista.js';

export class Hermit extends Player {
  constructor(scena, input, posizioneIniziale, mappa) {
    super(scena, input, posizioneIniziale);
    // Parte guardando a sud (+Z); l'Hunter guarda a nord (yaw 0 = -Z)
    this._yaw = Math.PI;
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this._yaw;
    this.trappole    = new TrapSystem(scena, mappa);
    this.trappole.inventario = this.inventario;   // per il rinforzo (Z)
    this.suggerimento = '';
    this.borsa = new Borsa();           // ingredienti (Creazionista)
    this.trappole.borsa = this.borsa;
    this._mimFase = 'no';               // Mimetista: 'no' | 'trasforma' | 'attiva'
    this.propScelto = 'cespuglio';
    this.inMovimento = false;
    this.hokenProva = SETTINGS.POTENZIAMENTI.MIMETISTA.HOKEN_PROVA;   // solo allenamento (senza loop): H li alterna
    this.mondoIng = null;               // ingredienti nella mappa (solo con Creazionista)

    // La camera dell'Hermit vede il layer 1 (trappole) oltre al layer 0
    TrapSystem.configuraCameraHermit(this.camera);

    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Hermit creato`);
  }

  aggiorna(delta, bersagli = []) {
    super.aggiorna(delta, bersagli);
    if (!this.vivo) return;

    if (this.locale && this.input.locked && this.input.premuto('KeyZ'))
      this.ultimaAzione = this.trappole.alternaRinforzo();

    aggiornaMimetismo(this, delta);
    this.trappole.bloccato = this._mimFase !== 'no';
    this.mondoIng?.aggiorna(delta);
    if (this.locale && this.input.locked && this.ha('creazionista')) {
      if (this.input.premuto('KeyV')) this.ultimaAzione = this.trappole.ciclaCreazione();   // V: creazioni
      const ing = this.mondoIng?.vicino(this.posizione);
      if (ing && !this.suggerimentoRaccolta) this.suggerimentoRaccolta = `E — raccogli ${ing.tipo}`;
    }

    const hunter = bersagli.find(b => b !== this && b.vivo) ?? null;
    if (hunter && this.locale && this.input.locked) {
      const az = this.trappole.aggiorna(this.camera, this.input.tasti, hunter);
      if (az) this.ultimaAzione = az;
    }

    // Suggerimento contestuale
    const pr = this.trappole.progresso;
    const sel = this.trappole.selezionata;
    const cosa = sel === 'bomba_albero' ? 'bomba (mira un tronco)'
      : eCreata(sel) ? `${RICETTE[sel].nome} (guarda a terra)`
      : `${sel === 'tagliola' ? 'tagliola' : 'mina'} (guarda a terra)`;
    this.suggerimento = pr ? pr.testo : testoMimetismo(this) || this.suggerimentoRaccolta
      || `1/2/3 tipo · tieni click: ${cosa} · Z rinforza · tieni E: disinnesca${this.ha('mimetista') ? ' · X mimetizzati (4/5/6 sagoma)' : ''}`;
  }

  impostaCombattimento(c) {
    super.impostaCombattimento(c);
    this.trappole.combattimento = c;   // l'esca crea un richiamo per l'IA
  }

  // Tradizionale: più trappole attive insieme · Creazionista: ingredienti nella mappa
  impostaPotenziamenti(ids) {
    super.impostaPotenziamenti(ids);
    if (this.ha('creazionista') && !this.mondoIng) this.mondoIng = new IngredientiMondo(this.scena, this.trappole.mappa, this.collisioni);
    else if (!this.ha('creazionista') && this.mondoIng) { this.mondoIng.distruggi(); this.mondoIng = null; }
    this.trappole.maxTrappole = this.ha('tradizionale')
      ? SETTINGS.POTENZIAMENTI.TRADIZIONALE.SLOT : SETTINGS.HERMIT.MAX_TRAPPOLE;
  }

  // Mimetista: hoken in mano (loop) o di prova (allenamento) e raggio del bagliore letto dall'IA
  get hokenInMano() { return this.loop ? this.loop.pila : this.hokenProva; }
  get raggioBagliore() { return raggioBagliore(this); }
  alternaHokenProva() {
    this.hokenProva = this.hokenProva > 0 ? 0 : SETTINGS.POTENZIAMENTI.MIMETISTA.HOKEN_PROVA;
    this.notifica(`Hoken di prova: ${this.hokenProva}${this.hokenProva ? ' (bagliore)' : ' (invisibile)'}`);
  }

  // Qualsiasi danno svela il mimetizzato
  _modificaDanno(q) { rompiMimetismo(this, '💥 Mimetismo rotto!'); return q; }

  // E senza drop vicino: raccoglie un ingrediente (Creazionista)
  _raccogliExtra() {
    const msg = this.mondoIng?.raccogli(this.posizione, this.borsa);
    if (msg) this.ultimaAzione = msg;
  }

  // Espone statoTrappole per l'HUD
  get statoTrappole() {
    const st = this.trappole.statoHUD;
    return this.ha('creazionista') ? st : { ...st, ingredienti: '' };   // ingredienti e [V] solo con Creazionista
  }

  // Pulizia a fine partita (chiamata da game.js → terminaPartita)
  distruggi() {
    rompiMimetismo(this);
    this.mondoIng?.distruggi();
    this.trappole.distruggi();
    super.distruggi();
  }

  _onMorte() {
    super._onMorte();
    rompiMimetismo(this);
    this.trappole.distruggi();
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Hermit eliminato`);
  }
}
