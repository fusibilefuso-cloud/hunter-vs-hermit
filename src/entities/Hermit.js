// ============================================================
// Hermit.js — Eremita: si muove in prima persona e usa le trappole
// Le trappole sono gestite interamente da TrapSystem.
// ============================================================

import { Player }     from './Player.js';
import { SETTINGS }   from '../settings.js';
import { TrapSystem } from '../systems/TrapSystem.js';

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

    // La camera dell'Hermit vede il layer 1 (trappole) oltre al layer 0
    TrapSystem.configuraCameraHermit(this.camera);

    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Hermit creato`);
  }

  aggiorna(delta, bersagli = []) {
    super.aggiorna(delta, bersagli);
    if (!this.vivo) return;

    if (this.locale && this.input.locked && this.input.premuto('KeyZ'))
      this.ultimaAzione = this.trappole.alternaRinforzo();

    const hunter = bersagli.find(b => b !== this && b.vivo) ?? null;
    if (hunter && this.locale && this.input.locked) {
      const az = this.trappole.aggiorna(this.camera, this.input.tasti, hunter);
      if (az) this.ultimaAzione = az;
    }

    // Suggerimento contestuale
    const pr = this.trappole.progresso;
    const sel = this.trappole.selezionata;
    const cosa = sel === 'bomba_albero' ? 'bomba (mira un tronco)'
      : `${sel === 'tagliola' ? 'tagliola' : 'mina'} (guarda a terra)`;
    this.suggerimento = pr ? pr.testo : this.suggerimentoRaccolta
      || `1/2/3 tipo · tieni click: ${cosa} · Z rinforza · tieni E: disinnesca`;
  }

  // Espone statoTrappole per l'HUD
  get statoTrappole() { return this.trappole.statoHUD; }

  // Pulizia a fine partita (chiamata da game.js → terminaPartita)
  distruggi() {
    this.trappole.distruggi();
    super.distruggi();
  }

  _onMorte() {
    super._onMorte();
    this.trappole.distruggi();
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Hermit eliminato`);
  }
}
