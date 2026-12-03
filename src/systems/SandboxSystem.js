// ============================================================
// SandboxSystem.js — Interazioni comuni a Hunter e Hermit
//
// Un'unica implementazione dei comandi condivisi (usata da Player):
//   C    accovacciati (toggle) — gestito in Player
//   E    raccogli oggetto (o altro, via player._raccogliExtra)
//   Q    lancia l'oggetto selezionato
//   F    usa l'oggetto selezionato (via player._usaOggetto, default: distrazione)
//   Tab  cambia oggetto selezionato tra i 3 slot
// ============================================================

import { SETTINGS }        from '../settings.js';
import { InventorySystem } from './InventorySystem.js';

const S = SETTINGS.SANDBOX;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;

export class SandboxSystem {
  constructor(player) {
    this.player = player;
    this.inventario = new InventorySystem();
    this._cadenza = 0;
    this._mira = new THREE.Vector3();
  }

  // Drop vicino (null senza DropManager, es. allenamento Hermit)
  dropVicino() {
    return this.player.dropManager?.dropVicino(this.player.camera.position) ?? null;
  }

  aggiorna(delta, bersagli) {
    const p = this.player, inp = p.input;
    if (this._cadenza > 0) this._cadenza -= delta;

    if (inp.premuto('Tab')) this.inventario.ciclaSelezione();
    if (inp.premuto('KeyE')) this._raccogli();
    if (inp.premuto('KeyF')) this._usa();
    if (inp.premuto('KeyQ')) this._lancia(bersagli);
    if (inp.premuto('KeyH')) { if (p.loop) p.loop.lasciaHoken(p); else p.alternaHokenProva?.(); }   // loop hoken (null fuori dal vs AI)

    const drop = this.dropVicino();
    p.suggerimentoRaccolta = drop ? `E — raccogli ${drop.tipo}` : '';
  }

  _raccogli() {
    const p = this.player, drop = this.dropVicino();
    if (drop) {
      if (!this.inventario.puoAggiungere(drop.tipo)) { p.notifica('Inventario pieno'); return; }
      this.inventario.aggiungi(drop.tipo);
      p.dropManager.raccogli(drop);
      p.notifica(`+1 ${drop.tipo}`);
      console.log(`${LOG} Raccolto: ${drop.tipo} — inv: ${this.inventario}`);
    } else if (!p.loop?.raccogli(p)) {   // hoken vicini (loop), altrimenti azione del ruolo
      p._raccogliExtra();
    }
  }

  _lancia(bersagli) {
    const p = this.player, tipo = this.inventario.tipoSelezionato;
    if (!p.combattimento) { p.notifica('Lancio non disponibile'); return; }
    if (!tipo) { p.notifica('Niente da lanciare'); return; }
    if (this._cadenza > 0) { p.notifica('Lancio in ricarica'); return; }

    this.inventario.rimuovi(tipo);
    this._cadenza = S.CADENZA_LANCIO;
    p.camera.getWorldDirection(this._mira);
    const origine = p.camera.position.clone().addScaledVector(this._mira, 0.5);
    p.combattimento.lanciaOggetto(tipo, origine, this._mira.clone(), p, bersagli);
  }

  _usa() {
    const p = this.player;
    if (!p._usaOggetto(this.inventario.tipoSelezionato, this.inventario)) this._distrazione();
  }

  // Crea un richiamo sonoro davanti al giocatore (attira le IA)
  _distrazione() {
    const p = this.player;
    if (!p.combattimento) { p.notifica('Non disponibile qui'); return; }
    if (!this.inventario.consuma(InventorySystem.RICETTA_DISTRAZIONE)) {
      p.notifica('Distrazione: serve 1 pietra + 1 foglia + 1 legno');
      return;
    }
    p.camera.getWorldDirection(this._mira);
    const pos = p.camera.position.clone();
    pos.x += this._mira.x * S.DISTRAZIONE.DISTANZA;
    pos.z += this._mira.z * S.DISTRAZIONE.DISTANZA;
    p.combattimento.creaDistrazione(pos);
    p.notifica('Distrazione creata!');
  }
}
