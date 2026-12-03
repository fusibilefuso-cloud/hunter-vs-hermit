// ============================================================
// PoligonoHunter.js — Campo prove dei potenziamenti (allenamento Hunter)
//   • manichino lontano (z=-14): lancio dell'accetta caricato / frecce a distanza
//   • manichino ambulante (z=-11): Macellaio — le gocce di sangue formano una pista
//   • campo trappole a sinistra (mine + tagliola): Giovanna d'Arco le fa esplodere
//   • manichino oltre la nebbia (z=-32): Vista di falco
//   • pietre/legno/foglie sempre al massimo: Affilatura, frecce incendiarie
// La camera dell'Hunter vede il layer 1 (trappole) solo qui, per poterle colpire.
// ============================================================

import { Mannequin } from '../entities/Mannequin.js';
import { TrapSystem } from './TrapSystem.js';
import { verificaTrigger } from './TrapTrigger.js';

const VELOCITA_AMBULANTE = 2.5;
const LIMITE_X = 9;
const SCORTA = { pietra: 5, legno: 5, foglia: 5 };

export class PoligonoHunter {
  constructor(scena, hunter) {
    this.scena = scena;
    this.hunter = hunter;
    this.lontano = new Mannequin(scena, new THREE.Vector3(0, 0, -14));
    this.ambulante = new Mannequin(scena, new THREE.Vector3(-LIMITE_X, 0, -11));
    this.oltreNebbia = new Mannequin(scena, new THREE.Vector3(6, 0, -32));   // visibile solo con la Vista di falco
    this.manichini = [this.lontano, this.ambulante, this.oltreNebbia];
    this._dir = 1;

    hunter.camera.layers.enable(1);              // vede le trappole del campo prove
    this.trap = new TrapSystem(scena, null);
    this._piazzaTrappole();
    this.rifornisci();
  }

  _piazzaTrappole() {
    const V = (x, z) => new THREE.Vector3(x, 0, z);
    this.trap._piazzaMinaRaw(V(-8, -5));
    this.trap._piazzaMinaRaw(V(-6.2, -5.6));
    this.trap._piazzaMinaRaw(V(-7.2, -7.4));
    this.trap._piazzaATerra('tagliola', V(-9.5, -6.5));
  }

  /** Riempie la scorta (pietre per affilare, legno per le frecce incendiarie) */
  rifornisci() {
    const inv = this.hunter.inventario;
    for (const [tipo, max] of Object.entries(SCORTA)) {
      const mancano = max - inv.conta(tipo);
      if (mancano > 0) inv.aggiungi(tipo, mancano);
    }
  }

  aggiorna(delta, camera) {
    this.rifornisci();   // in allenamento le risorse sono infinite (frecce incendiarie, affilatura...)
    const m = this.ambulante, x = m.posizione.x + this._dir * VELOCITA_AMBULANTE * delta;
    if (Math.abs(x) > LIMITE_X) this._dir *= -1;
    if (m.vivo) m.sposta(Math.max(-LIMITE_X, Math.min(LIMITE_X, x)), m.posizione.z);
    for (const man of this.manichini) man.aggiorna(delta, camera);
    verificaTrigger(this.trap, null, delta);     // solo micce della reazione a catena
  }

  reset() {
    for (const man of this.manichini) man.reset();
    this.ambulante.sposta(-LIMITE_X, this.ambulante.posizione.z);
    this._dir = 1;
    for (let i = this.trap.trappole.length - 1; i >= 0; i--) this.trap._rimuoviTrappola(i);
    this._piazzaTrappole();
    this.rifornisci();
  }

  distruggi() {
    this.manichini.forEach(m => m.distruggi());
    this.trap.distruggi();
  }
}
