// ============================================================
// TrapSystem.js — Trappole dell'Hermit
//
// Tipi:
//   1 'mina'         — disco a terra (guarda il terreno), esplode per prossimità
//   2 'bomba_albero' — si aggancia al tronco mirato, esplode per prossimità
//   3 'tagliola'     — a terra, danno + immobilizza il bersaglio
//
// Controlli: 1/2/3 cambia tipo · click sinistro TENUTO 2s = innesca
//            E TENUTO 3s su una trappola = disinnesca
//            Z arma il rinforzo (costa 1 pietra): la prossima trappola è più forte
// Effetti, esplosioni e reazione a catena → TrapTrigger.js
//
// Visibilità: le mesh sono su SETTINGS.HERMIT.LAYER_TRAPPOLE (layer 1).
// ============================================================

import { SETTINGS } from '../settings.js';
import { creaMeshMina, creaMeshBomba, creaMeshTagliola, rinforzaMesh } from './TrapMeshes.js';
import { verificaTrigger } from './TrapTrigger.js';
import { AnteprimaTrappola } from './AnteprimaTrappola.js';
import { RICETTE, ID_RICETTE, eCreata, testoRicetta } from './creazionista/Ricette.js';
import { creaMeshCreata } from './creazionista/MeshCreate.js';
import { TrapPiazzamento } from './TrapPiazzamento.js';
import { TrapInnesco } from './TrapInnesco.js';

const H  = SETTINGS.HERMIT;
const LT = H.LAYER_TRAPPOLE;
const TIPI = ['mina', 'bomba_albero', 'tagliola'];
const NOMI = { mina: 'Mina', bomba_albero: 'Bomba albero', tagliola: 'Tagliola' };

export class TrapSystem {
  constructor(scena, mappa, opzioni = {}) {
    this.scena      = scena;
    this.mappa      = mappa;
    this._senzaLimite = opzioni.senzaLimite ?? false;
    this.maxTrappole = H.MAX_TRAPPOLE;   // 5 con il potenziamento Tradizionale (vedi Hermit)
    this.trappole   = [];
    this.selezionata = 'mina';
    this._raycaster  = new THREE.Raycaster();
    this._raycaster.layers.set(LT);
    this._centro     = new THREE.Vector2(0, 0);
    this._tPrec      = performance.now();
    this._tasto      = { 1: false, 2: false, 3: false };
    this._innesco    = null;   // { chiave, punto, t } piazzamento in corso
    this._disinnesco = null;   // { trappola, t } disinnesco in corso
    this._attesaRilascio = false;
    this.progresso   = null;   // { testo, frazione } per l'HUD
    this.rinforzo    = false;  // prossima trappola rinforzata (Z)
    this.inventario  = null;   // impostato da Hermit (serve per il rinforzo)
    this.bloccato    = false;  // true mentre l'Eremita è mimetizzato
    this.borsa       = null;   // ingredienti del Creazionista (impostata da Hermit)
    this.combattimento = null; // per i richiami dell'esca (impostato da Hermit)
    this._anteprima  = new AnteprimaTrappola(scena, p => this._quotaTerreno(p));
  }

  /** V (Creazionista): cicla le trappole create; dopo l'ultima torna alla mina */
  ciclaCreazione() {
    const i = ID_RICETTE.indexOf(this.selezionata);
    this.selezionata = i < 0 ? ID_RICETTE[0] : i + 1 < ID_RICETTE.length ? ID_RICETTE[i + 1] : 'mina';
    this._innesco = null;
    if (!eCreata(this.selezionata)) return `Selezionata: ${NOMI.mina}`;
    const r = RICETTE[this.selezionata], man = this._senzaLimite ? [] : (this.borsa?.mancanti(this.selezionata, this.inventario) ?? ['ingredienti']);
    return `${r.emoji} ${r.nome}: ${testoRicetta(this.selezionata)}${man.length ? ` — mancano: ${man.join(', ')}` : ''}`;
  }

  /** Z: arma/disarma il rinforzo del prossimo piazzamento (costa una pietra) */
  alternaRinforzo() {
    if (this.rinforzo) { this.rinforzo = false; return 'Rinforzo annullato'; }
    if (!this.inventario) return 'Rinforzo non disponibile';
    if (!this._senzaLimite && this.inventario.conta(H.RINFORZO.COSTO) < 1) return `Rinforzo: serve 1 ${H.RINFORZO.COSTO}`;
    this.rinforzo = true;
    return 'Rinforzo armato: la prossima trappola sarà più forte';
  }

  // Alla posa: se armato consuma la pietra e potenzia la trappola
  _applicaRinforzo(trappola) {
    if (!this.rinforzo || eCreata(trappola.tipo)) return;   // il rinforzo vale solo per le trappole base
    this.rinforzo = false;
    if (!this._senzaLimite && !this.inventario?.rimuovi(H.RINFORZO.COSTO)) return;
    trappola.rinforzata = true;
    rinforzaMesh(trappola.mesh);
  }

  impostaMinimap(mm) { this._minimap = mm; }

  get slotsLiberi() {
    if (this._senzaLimite) return Infinity;
    return this.maxTrappole - this.trappole.length;
  }
  get totaleAttive() { return this.trappole.length; }

  get statoHUD() {
    return {
      selezionata: this.selezionata,
      attive: this.trappole.length,
      ingredienti: this.borsa?.testo ?? '',   // solo Creazionista (Hermit li espone)
      max: this._senzaLimite ? '∞' : this.maxTrappole,
      totale: this._senzaLimite ? Math.max(3, this.trappole.length) : this.maxTrappole,
      rinforzo: this.rinforzo,
      trappole: this.trappole.map(t => t.tipo),
    };
  }

  static configuraCameraHermit(camera) {
    camera.layers.enable(LT);
  }

  aggiorna(camera, tasti, hunter) {
    if (this.bloccato) tasti = {};   // mimetizzato: niente piazzamento/disinnesco (i trigger continuano)
    const ora = performance.now();
    const dt = Math.min((ora - this._tPrec) / 1000, 0.1);
    this._tPrec = ora;
    let azione = '';

    // 1/2/3 — cambio tipo
    for (const n of [1, 2, 3]) {
      if (tasti[n] && !this._tasto[n]) azione = this._seleziona(n) || azione;
      this._tasto[n] = !!tasti[n];
    }

    for (const t of this.trappole) t.aggiornaPostura();
    this._anteprima.nascondi();   // riattivata da _aggiornaInnesco se serve

    // E tenuto su una trappola = disinnesco; altrimenti click sinistro tenuto = innesco
    const risDis = this._aggiornaDisinnesco(camera, tasti.e, dt);
    if (risDis === 'fatto') azione = 'Trappola disinnescata';
    else if (!risDis) azione = this._aggiornaInnesco(camera, tasti.spazio, dt) || azione;

    azione = verificaTrigger(this, hunter, dt) || azione;
    return azione;
  }

  _seleziona(n) {
    if (n > H.TIPI_SBLOCCATI) return 'Trappola bloccata';
    this.selezionata = TIPI[n - 1];
    this._innesco = null;
    return `Selezionata: ${NOMI[this.selezionata]}`;
  }

}

// Metodi spostati in TrapPiazzamento.js (file sotto 200 righe)
Object.defineProperties(TrapSystem.prototype, Object.getOwnPropertyDescriptors(TrapPiazzamento));
Object.defineProperties(TrapSystem.prototype, Object.getOwnPropertyDescriptors(TrapInnesco));
