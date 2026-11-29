// ============================================================
// TrainingSystem.js — Modalità allenamento
//
// Due varianti, una per ruolo:
//
//   TrainingSystem.creaHunter(scena, input, camera, hunter)
//     → scena minimale con manichino.
//       R  — reset completo: posizione, HP giocatore, munizioni, manichino
//
//   TrainingSystem.creaHermit(scena, input, camera, mappa, hermit)
//     → mappa completa con trappole illimitate + ghost Hunter.
//       T  — spawna / resetta ghost
//       V  (tieni premuto) — POV ghost (verifica invisibilità trappole)
//       R  — reset completo: posizione, trappole, ghost, HP giocatore
//
// Tasto E / F / Click dell'Hermit restano quelli normali di TrapSystem.
//
// Il TrainingSystem va aggiornato ogni frame:
//   sistema.aggiorna(delta, camera)
//
// Al termine chiamare sistema.distruggi().
// ============================================================

import { SETTINGS } from '../settings.js';
import { Mannequin } from '../entities/Mannequin.js';
import { TrapSystem } from './TrapSystem.js';

const LOG = SETTINGS.DEBUG.LOG_PREFIX;

// ================================================================
// HUNTER training
// ================================================================
class HunterTraining {
  /**
   * @param {THREE.Scene}  scena
   * @param {InputSystem}  input
   * @param {THREE.Camera} camera
   * @param {Hunter}       hunter   — per resettare posizione / munizioni
   */
  constructor(scena, input, camera, hunter) {
    this.scena   = scena;
    this.input   = input;
    this.camera  = camera;
    this.hunter  = hunter;
    this._posIniziale = camera.position.clone();
    this._tasto_r = false;

    // Luce per vedere il manichino
    const luce = new THREE.DirectionalLight(0xffffff, 1.2);
    luce.position.set(5, 10, 5);
    scena.add(luce);
    scena.add(new THREE.AmbientLight(0x334422, 0.8));
    this._luci = [luce];

    // Pavimento
    const geoP = new THREE.PlaneGeometry(30, 30);
    const matP = new THREE.MeshStandardMaterial({ color: 0x1a2e0a });
    this._pavimento = new THREE.Mesh(geoP, matP);
    this._pavimento.rotation.x = -Math.PI / 2;
    scena.add(this._pavimento);

    // Manichino a 8 unità di fronte
    const posMan = new THREE.Vector3(0, 0, -8);
    this.manichino = new Mannequin(scena, posMan);

    this._creaHUDTesto();
    console.log(`${LOG} HunterTraining pronto`);
  }

  aggiorna(delta) {
    // R — reset completo
    const r = this.input.tasti?.r ?? false;
    if (r && !this._tasto_r) this._resetCompleto();
    this._tasto_r = r;

    this.manichino.aggiorna(delta, this.camera);
    this._aggiornaTesto();
  }

  _resetCompleto() {
    // Resetta manichino
    this.manichino.reset();

    // Resetta posizione giocatore
    this.camera.position.copy(this._posIniziale);
    this.camera.position.y = SETTINGS.PLAYER.ALTEZZA;

    // Resetta vita e munizioni Hunter
    if (this.hunter) {
      this.hunter.vita  = SETTINGS.PLAYER.VITA_MAX;
      this.hunter.vivo  = true;
      if (this.hunter.tipoArma === 'arco') {
        this.hunter.frecce = this.hunter.frecceMax;
      } else {
        this.hunter.affilatura = SETTINGS.HUNTER.ACCETTA.AFFILATURA_MAX;
      }
      this.hunter.ultimaAzione = 'Reset completato';
    }
    console.log(`${LOG} HunterTraining: reset completo`);
  }

  // Espone il manichino come bersaglio per CombatSystem
  get bersagliAllenamento() { return [this.manichino]; }

  distruggi() {
    this.manichino.distruggi();
    this.scena.remove(this._pavimento);
    for (const l of this._luci) this.scena.remove(l);
    this._rimuoviHUDTesto();
  }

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
    const v = Math.ceil(this.manichino.vita);
    const stato = this.manichino.vivo ? `HP: ${v} / 100` : '💀 ELIMINATO';
    this._hudEl.innerHTML =
      `⬟ ALLENAMENTO HUNTER · ${stato}<br>` +
      `Click / Spazio — spara · <b>R — reset completo</b>`;
  }

  _rimuoviHUDTesto() {
    if (this._hudEl) { this._hudEl.remove(); this._hudEl = null; }
  }
}

// ================================================================
// HERMIT training
// ================================================================

const GHOST_VELOCITA = 3.0;
const GHOST_PERCORSO = [
  new THREE.Vector3(-8, 0,  0),
  new THREE.Vector3( 0, 0, -8),
  new THREE.Vector3( 8, 0,  0),
  new THREE.Vector3( 0, 0,  8),
];

class HermitTraining {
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

    // V — tieni premuto per POV ghost
    this._inPOVGhost = !!tasti.v;

    // Aggiorna ghost
    if (this._ghostAttivo) this._muoviGhost(delta);

    // Aggiorna manichino ghost (HP, flash, numeri)
    this.manichinoGhost.aggiorna(delta, camera);

    // TrapSystem: usa ghost come bersaglio
    const ghostTarget = this._ghostAttivo ? this.manichinoGhost : null;
    if (ghostTarget && this.input.locked) {
      this.trappole.aggiorna(camera, tasti, ghostTarget);
    }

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

  // ---- Ghost ----------------------------------------------------
  _creaGhost() {
    const startPos = GHOST_PERCORSO[0].clone();
    this.manichinoGhost = new Mannequin(this.scena, startPos);

    const geo = new THREE.CapsuleGeometry(0.4, 1.0, 6, 12);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4488ff, transparent: true, opacity: 0.35,
      depthWrite: false, roughness: 0.5,
    });
    this._ghostMesh = new THREE.Mesh(geo, mat);
    this._ghostMesh.position.copy(startPos);
    this._ghostMesh.position.y = SETTINGS.PLAYER.ALTEZZA / 2;
    this.scena.add(this._ghostMesh);

    this._sincronizzaGhost(startPos);
    this._ghostAttivo = false;
  }

  _resetGhost() {
    this._ghostWaypoint  = 0;
    this._ghostProgresso = 0;
    this._ghostAttivo    = true;
    this.manichinoGhost.reset();

    const pos = GHOST_PERCORSO[0].clone();
    this._ghostMesh.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA / 2, pos.z);
    this._sincronizzaGhost(pos);
    console.log(`${LOG} Ghost Hunter spawnato`);
  }

  _muoviGhost(delta) {
    if (!this.manichinoGhost.vivo) {
      this._ghostAttivo = false;
      return;
    }

    const da  = GHOST_PERCORSO[this._ghostWaypoint];
    const a   = GHOST_PERCORSO[(this._ghostWaypoint + 1) % GHOST_PERCORSO.length];
    const seg = a.clone().sub(da);
    const len = seg.length();

    this._ghostProgresso += (GHOST_VELOCITA * delta) / len;
    if (this._ghostProgresso >= 1) {
      this._ghostProgresso -= 1;
      this._ghostWaypoint  = (this._ghostWaypoint + 1) % GHOST_PERCORSO.length;
    }

    const daNext = GHOST_PERCORSO[this._ghostWaypoint];
    const aNext  = GHOST_PERCORSO[(this._ghostWaypoint + 1) % GHOST_PERCORSO.length];
    const pos    = daNext.clone().lerp(aNext, this._ghostProgresso);

    this._ghostMesh.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA / 2, pos.z);
    this._sincronizzaGhost(pos);

    this.manichinoGhost._pos.set(pos.x, SETTINGS.PLAYER.ALTEZZA, pos.z);
    this.manichinoGhost.corpo.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA / 2, pos.z);
    this.manichinoGhost._testa.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA + 0.32, pos.z);
    this.manichinoGhost._barMesh.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA + 0.9, pos.z);
  }

  _sincronizzaGhost(pos) {
    this.cameraGhost.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA, pos.z);
    const pross = GHOST_PERCORSO[(this._ghostWaypoint + 1) % GHOST_PERCORSO.length];
    this.cameraGhost.lookAt(pross.x, SETTINGS.PLAYER.ALTEZZA, pross.z);
  }

  _distruggiGhost() {
    if (this._ghostMesh) {
      this.scena.remove(this._ghostMesh);
      this._ghostMesh.geometry.dispose();
      this._ghostMesh.material.dispose();
    }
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
      `Trappole: ${trap} · T — ghost · <b>R — reset completo</b> · V — POV ghost`;
  }

  _rimuoviHUDTesto() {
    if (this._hudEl) { this._hudEl.remove(); this._hudEl = null; }
  }
}

// ================================================================
// Factory pubblica
// ================================================================
export class TrainingSystem {
  /**
   * @param {THREE.Scene} scena
   * @param {InputSystem} input
   * @param {THREE.Camera} camera
   * @param {Hunter} hunter  — per reset posizione/munizioni
   */
  static creaHunter(scena, input, camera, hunter) {
    return new HunterTraining(scena, input, camera, hunter);
  }

  /**
   * @param {THREE.Scene} scena
   * @param {InputSystem} input
   * @param {THREE.Camera} camera
   * @param {Map} mappa
   * @param {Hermit} hermit  — per reset posizione/vita
   */
  static creaHermit(scena, input, camera, mappa, hermit) {
    return new HermitTraining(scena, input, camera, mappa, hermit);
  }
}
