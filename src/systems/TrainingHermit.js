// TrainingHermit.js — allenamento Hermit (mappa completa, trappole illimitate, ghost Hunter)

import { SETTINGS } from '../settings.js';
import { Mannequin } from '../entities/Mannequin.js';
import { TrapSystem } from './TrapSystem.js';
import { PoligonoHunter } from './PoligonoHunter.js';
import { TrainingGhost } from './TrainingGhost.js';


const LOG = SETTINGS.DEBUG.LOG_PREFIX;

export class HermitTraining {
  /**
   * @param {THREE.Scene}  scena
   * @param {InputSystem}  input
   * @param {THREE.Camera} cameraHermit
   * @param {Map}          mappa
   * @param {Hermit}       hermit       — per resettare posizione
   */
  constructor(scena, input, cameraHermit, mappa, hermit) {
    this.scena         = scena;
    this.input         = input;
    this.cameraHermit  = cameraHermit;
    this.mappa         = mappa;
    this.hermit        = hermit;
    this._posIniziale  = cameraHermit.position.clone();
    this._tasto_t      = false;
    this._tasto_r      = false;
    this._tasto_v      = false;
    this._inPOVGhost   = false;

    // TrapSystem senza limite slot (training)
    this.trappole = new TrapSystem(scena, mappa, { senzaLimite: true });
    TrapSystem.configuraCameraHermit(cameraHermit);

    // Camera ghost (Hunter POV per verifica invisibilità)
    this.cameraGhost = new THREE.PerspectiveCamera(
      75, window.innerWidth / window.innerHeight, 0.1, 200,
    );
    // La camera ghost NON ha il layer 1 abilitato → le trappole sono invisibili
    scena.add(this.cameraGhost);

    this._onResize = () => {
      this.cameraGhost.aspect = window.innerWidth / window.innerHeight;
      this.cameraGhost.updateProjectionMatrix();
    };
    window.addEventListener('resize', this._onResize);

    // Ghost visivo (semi-trasparente)
    this._ghostAttivo   = false;
    this._ghostWaypoint = 0;
    this._ghostProgresso = 0;
    this._creaGhost();

    this._creaHUDTesto();
    console.log(`${LOG} HermitTraining pronto`);
  }

  aggiorna(delta, camera) {
    const tasti = this.input.tasti ?? {};

    // T — spawna / resetta ghost
    if (tasti.t && !this._tasto_t) this._resetGhost();
    this._tasto_t = tasti.t;

    // R — reset completo: posizione, trappole, ghost, vita
    if (tasti.r && !this._tasto_r) this._resetCompleto();
    this._tasto_r = tasti.r;

    // B — tieni premuto per POV ghost (V è riservato alle creazioni del Creazionista)
    this._inPOVGhost = !!tasti.b;

    // Aggiorna ghost
    if (this._ghostAttivo) this._muoviGhost(delta);

    // Aggiorna manichino ghost (HP, flash, numeri)
    this.manichinoGhost.aggiorna(delta, camera);

    // TrapSystem: usa ghost come bersaglio
    // (senza ghost il bersaglio è null: si piazza e si disinnesca comunque; i trigger aspettano il ghost)
    const ghostTarget = this._ghostAttivo ? this.manichinoGhost : null;
    this.trappole.aggiorna(camera, this.input.locked ? tasti : {}, ghostTarget);

    this._aggiornaTesto();
  }

  _resetCompleto() {
    // Rimuovi tutte le trappole
    this.trappole.distruggi();

    // Resetta ghost
    this._resetGhost();

    // Resetta posizione Hermit
    this.cameraHermit.position.copy(this._posIniziale);
    this.cameraHermit.position.y = SETTINGS.PLAYER.ALTEZZA;

    // Resetta vita Hermit
    if (this.hermit) {
      this.hermit.vita = SETTINGS.PLAYER.VITA_MAX;
      this.hermit.vivo = true;
      this.hermit.ultimaAzione = 'Reset completato';
    }
    console.log(`${LOG} HermitTraining: reset completo`);
  }

  get cameraAttiva() {
    return this._inPOVGhost ? this.cameraGhost : this.cameraHermit;
  }

  distruggi() {
    this.trappole.distruggi();
    this._distruggiGhost();
    this.manichinoGhost.distruggi();
    this.scena.remove(this.cameraGhost);
    window.removeEventListener('resize', this._onResize);
    this._rimuoviHUDTesto();
  }


  // ---- HUD ------------------------------------------------------
  _creaHUDTesto() {
    this._hudEl = document.createElement('div');
    this._hudEl.id = 'training-hud';
    this._hudEl.style.cssText = `
      position:fixed; bottom:40px; left:50%; transform:translateX(-50%);
      font-family:'Courier New',monospace; color:rgba(200,220,160,.85);
      font-size:12px; letter-spacing:.1em; text-align:center;
      text-shadow:0 1px 3px rgba(0,0,0,.9); pointer-events:none;
    `;
    document.body.appendChild(this._hudEl);
    this._aggiornaTesto();
  }

  _aggiornaTesto() {
    if (!this._hudEl) return;
    const trap = this.trappole.trappole.length;
    const hpGhost = this.manichinoGhost.vivo
      ? `HP ghost: ${Math.ceil(this.manichinoGhost.vita)}`
      : '💀 Ghost eliminato';
    const pov = this._inPOVGhost ? ' · 👁 POV HUNTER' : '';
    this._hudEl.innerHTML =
      `⬟ ALLENAMENTO HERMIT · ${hpGhost}${pov}<br>` +
      `Trappole: ${trap} · T — ghost · <b>R — reset completo</b> · B — POV ghost · V — creazioni · E — raccogli ingredienti<br>` +
      `X — mimetizzati (4/5/6 sagoma) · H — hoken di prova (bagliore sì/no) · B — guarda come il cacciatore`;
  }

  _rimuoviHUDTesto() {
    if (this._hudEl) { this._hudEl.remove(); this._hudEl = null; }
  }
}

// Metodi spostati in TrainingGhost.js (file sotto 200 righe)
Object.defineProperties(HermitTraining.prototype, Object.getOwnPropertyDescriptors(TrainingGhost));
