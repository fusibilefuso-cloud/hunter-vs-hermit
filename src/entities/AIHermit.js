// ============================================================
// AIHermit.js — Hermit controllato dalla CPU (AI tattica)
//
// Macchina a stati:
//   'vaga'    — si muove nel bosco, lontano dal Hunter
//   'fuggi'   — Hunter troppo vicino → si allontana velocemente
//   'piazza'  — si ferma e piazza una trappola
//   'evita'   — si allontana dalla propria trappola più vicina
//
// Comportamento tattico:
//   • Preferisce restare nella metà di mappa opposta al Hunter
//   • Piazza trappole SUL PERCORSO tra la sua pos e il Hunter
//   • Tiene una distanza minima di sicurezza dal Hunter
//   • Fugge attivamente quando il Hunter è troppo vicino
// ============================================================

import { Player }     from './Player.js';
import { SETTINGS }   from '../settings.js';
import { TrapSystem } from '../systems/TrapSystem.js';
import { CharBody }   from './CharBody.js';
import { aggiornaStati } from './StatiPlayer.js';
import { TATTICA } from './AIHermitCostanti.js';
import { AIHermitComportamento } from './AIHermitComportamento.js';

const { PLAYER, MAPPA, HERMIT } = SETTINGS;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;
const AI  = SETTINGS.AI_HERMIT;


export class AIHermit extends Player {
  constructor(scena, input, posizioneIniziale, mappa, collisioni) {
    super(scena, input, posizioneIniziale);
    this.locale = false;
    this.mappa  = mappa;
    this.ultimaAzione = '';

    this.impostaCollisioni(collisioni);

    this.trappole = new TrapSystem(scena, mappa, { senzaLimite: true });
    TrapSystem.configuraCameraHermit(this.camera);
    this.camera.layers.enable(HERMIT.LAYER_TRAPPOLE);

    this._creaCorpoVisibile(scena);

    this._stato           = 'vaga';
    this._yawAI           = Math.random() * Math.PI * 2;
    this._cooldownStato   = 0;
    this._waypointCorrente = this._waypointLontanoDaCentro();
    this._cooldownWaypoint = 0;
    this._cooldownTrap    = TATTICA.INTERVALLO_TRAPPOLA * 0.5; // prima trap subito

    // Riferimento al bersaglio (Hunter) — viene aggiornato ogni frame
    this._hunterPos = null;

    this.camera.rotation.order = 'YXZ';
    console.log(`${LOG} AIHermit (tattico) creato`);
  }

  aggiorna(delta, bersagli = []) {
    aggiornaStati(this, delta);
    if (!this.vivo) return;
    this._cooldownStato   -= delta;
    this._cooldownWaypoint -= delta;
    this._cooldownTrap    -= delta;

    // Aggiorna posizione Hunter
    const hunter = bersagli.find(b => b.vivo) ?? null;
    this._hunterPos = hunter ? hunter.posizione.clone() : null;
    // Passo silenzioso dell'Hunter: lo nota solo da molto vicino
    this._fattoreRumoreHunter = hunter?.silenzioso ? SETTINGS.POTENZIAMENTI.PASSO_SILENZIOSO.FATTORE_FUGA_IA : 1;

    switch (this._stato) {
      case 'vaga':   this._aggiornaVaga(delta); break;
      case 'fuggi':  this._aggiornaFuggi(delta); break;
      case 'piazza': this._aggiornaPiazza();     break;
      case 'evita':  this._aggiornaEvita(delta); break;
    }

    this.camera.rotation.y = this._yawAI;
    this.camera.rotation.x = 0;

    const muove = this._stato !== 'piazza';
    this._charBody?.aggiorna(this.camera.position, this._yawAI, delta, muove);
    this.passi?.aggiorna(delta); // passi udibili (audio 3D)
  }

  _aggiornaVaga(delta) {
    // 1. Priorità massima: fuga se Hunter vicino
    if (this._hunterPos && this._distanzaDa(this._hunterPos) < TATTICA.DISTANZA_FUGA * (this._fattoreRumoreHunter ?? 1)) {
      this._stato = 'fuggi';
      this._waypointCorrente = this._waypointFuga();
      this._cooldownWaypoint = 20;
      return;
    }

    // 2. Evita trappole proprie
    if (this._viciniTrappola()) {
      this._stato = 'evita';
      return;
    }

    // 3. Piazza trappola sul percorso del Hunter
    if (this._cooldownTrap <= 0 && this._hunterPos && this._posizioneBuonaPerTrappola()) {
      this._stato = 'piazza';
      this._cooldownStato = 1.2;
      return;
    }

    // 4. Vai al waypoint
    const wp  = this._waypointCorrente;
    const dx  = wp.x - this.camera.position.x;
    const dz  = wp.z - this.camera.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 1.5 || this._cooldownWaypoint <= 0) {
      this._waypointCorrente = this._waypointTattico();
      this._cooldownWaypoint = AI.WAYPOINT_TIMEOUT;
      return;
    }
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE);
    this._muoviAvanti(delta, TATTICA.VELOCITA_VAGA);
  }


  _ruotaVerso(dx, dz, delta, velocita) {
    const targetYaw = Math.atan2(dx, dz) + Math.PI;
    let diff = ((targetYaw - this._yawAI) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const maxRot = velocita * delta;
    diff = Math.max(-maxRot, Math.min(maxRot, diff));
    this._yawAI += diff;
  }

  _muoviAvanti(delta, velocita) {
    if (this._immobile > 0) return;
    const mov = new THREE.Vector3(
      Math.sin(this._yawAI + Math.PI), 0,
      Math.cos(this._yawAI + Math.PI),
    ).multiplyScalar(velocita * delta);
    this.collisioni.muovi(this.camera.position, mov, PLAYER.RAGGIO_COLLISIONE);
    this._sincronizzaCorpo();
    this._aggiornaVerticale(delta);
  }

  _creaCorpoVisibile(scena) {
    this._charBody = new CharBody(scena, {
      pelle:     0x8a7355,
      vestiti:   0x2b4a1c,
      dettaglio: 0x1a2e10,
    });
    this._charBody.aggiorna(this.camera.position, this._yawAI, 0, false);
  }

  distruggi() {
    this.trappole.distruggi();
    this._charBody?.distruggi();
    super.distruggi();
  }

  get posizione() { return this.camera.position; }
}

// Metodi spostati in AIHermitComportamento.js (file sotto 200 righe)
Object.defineProperties(AIHermit.prototype, Object.getOwnPropertyDescriptors(AIHermitComportamento));
