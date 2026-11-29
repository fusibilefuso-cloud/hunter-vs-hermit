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

const { PLAYER, MAPPA, HERMIT } = SETTINGS;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;
const AI  = SETTINGS.AI_HERMIT;

// Parametri tattici aggiuntivi
const TATTICA = {
  DISTANZA_FUGA:        20,   // se il Hunter è < 20u → fuggi
  VELOCITA_FUGA:        5.5,  // velocità di fuga
  VELOCITA_VAGA:        3.2,  // velocità normale
  DISTANZA_TRAPPOLA_HUNTER: 8,  // piazza la trappola a questa distanza dal Hunter (verso di lui)
  INTERVALLO_TRAPPOLA:  10,   // secondi tra una trappola e l'altra
  DISTANZA_MIN_TRAPPOLE: 4,   // non piazzare trappole troppo vicine tra loro
  RAGGIO_FUGA:          35,   // waypoint di fuga max 35u da Hunter (nella direzione opposta)
};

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
    if (this._hunterPos && this._distanzaDa(this._hunterPos) < TATTICA.DISTANZA_FUGA) {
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

  _aggiornaFuggi(delta) {
    // Fine fuga se il Hunter si è allontanato abbastanza
    if (!this._hunterPos || this._distanzaDa(this._hunterPos) > TATTICA.DISTANZA_FUGA * 1.5) {
      this._stato = 'vaga';
      this._waypointCorrente = this._waypointTattico();
      this._cooldownWaypoint = AI.WAYPOINT_TIMEOUT;
      return;
    }

    const wp = this._waypointCorrente;
    const dx = wp.x - this.camera.position.x;
    const dz = wp.z - this.camera.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 2.0 || this._cooldownWaypoint <= 0) {
      this._waypointCorrente = this._waypointFuga();
      this._cooldownWaypoint = 15;
    }
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE * 1.5);
    this._muoviAvanti(delta, TATTICA.VELOCITA_FUGA);
  }

  _aggiornaPiazza() {
    if (this._cooldownStato > 0) return;
    this._piazzaTrappola();
    this._cooldownTrap = TATTICA.INTERVALLO_TRAPPOLA;
    this._stato = 'vaga';
  }

  // Piazza la trappola nel punto tra la propria pos e il Hunter
  _piazzaTrappola() {
    let pos;
    if (this._hunterPos) {
      // Punto a metà strada verso il Hunter, leggermente dal lato dell'Hermit
      const me = this.camera.position;
      const dx = this._hunterPos.x - me.x;
      const dz = this._hunterPos.z - me.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      // La trappola va piazzata a ~8u verso il Hunter (tra Hermit e Hunter)
      const t = Math.min(TATTICA.DISTANZA_TRAPPOLA_HUNTER / dist, 0.6);
      pos = new THREE.Vector3(
        me.x + dx * t + (Math.random() - 0.5) * 2,
        0,
        me.z + dz * t + (Math.random() - 0.5) * 2,
      );
    } else {
      // Fallback: davanti a sé
      const avanti = new THREE.Vector3(
        Math.sin(this._yawAI + Math.PI), 0, Math.cos(this._yawAI + Math.PI),
      ).normalize();
      pos = this.camera.position.clone().addScaledVector(avanti, HERMIT.DISTANZA_PIAZZAMENTO);
    }
    this.trappole.piazzaMinaInPos(pos);
    this.ultimaAzione = 'Trappola piazzata';
    console.log(`${LOG} AIHermit piazza trappola in`, pos);
  }

  _aggiornaEvita(delta) {
    const trap = this._trappolaPiuVicina();
    if (!trap || trap.dist > HERMIT.MINA.RAGGIO_ESPLOSIONE * 2) {
      this._stato = 'vaga';
      return;
    }
    const tp = trap.posizione;
    const dx = this.camera.position.x - tp.x;
    const dz = this.camera.position.z - tp.z;
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE * 2);
    this._muoviAvanti(delta, TATTICA.VELOCITA_VAGA * 1.5);
  }

  // ---- Helpers distanza / trappole ----------------------------

  _distanzaDa(pos) {
    const dx = pos.x - this.camera.position.x;
    const dz = pos.z - this.camera.position.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  _viciniTrappola() {
    const t = this._trappolaPiuVicina();
    return t && t.dist < HERMIT.MINA.RAGGIO_ESPLOSIONE * 1.5;
  }

  _trappolaPiuVicina() {
    let best = null, bestDist = Infinity;
    const pos = this.camera.position;
    for (const t of this.trappole.trappole) {
      if (!t.attiva) continue;
      const dx = t.posizione.x - pos.x;
      const dz = t.posizione.z - pos.z;
      const d  = Math.sqrt(dx * dx + dz * dz);
      if (d < bestDist) { bestDist = d; best = t; }
    }
    return best ? { posizione: best.posizione, dist: bestDist } : null;
  }

  _posizioneBuonaPerTrappola() {
    // Non piazzare se già ci sono trappole vicine
    const pos = this.camera.position;
    for (const t of this.trappole.trappole) {
      const dx = t.posizione.x - pos.x;
      const dz = t.posizione.z - pos.z;
      if (dx * dx + dz * dz < TATTICA.DISTANZA_MIN_TRAPPOLE ** 2) return false;
    }
    return true;
  }

  // ---- Waypoint -------------------------------------------

  // Waypoint tattico: metà mappa opposta al Hunter, con rumore
  _waypointTattico() {
    if (!this._hunterPos) return this._waypointLontanoDaCentro();

    const me = this.camera.position;
    const hp = this._hunterPos;

    // Direzione opposta al Hunter
    let dxOpp = me.x - hp.x;
    let dzOpp = me.z - hp.z;
    const len = Math.sqrt(dxOpp * dxOpp + dzOpp * dzOpp);
    if (len < 0.1) return this._waypointLontanoDaCentro();

    dxOpp /= len;
    dzOpp /= len;

    // 20-45 unità nella direzione opposta, con jitter
    const dist = 20 + Math.random() * 25;
    const jx = (Math.random() - 0.5) * 15;
    const jz = (Math.random() - 0.5) * 15;
    const limite = MAPPA.LARGHEZZA / 2 - 8;

    return new THREE.Vector3(
      Math.max(-limite, Math.min(limite, me.x + dxOpp * dist + jx)),
      0,
      Math.max(-limite, Math.min(limite, me.z + dzOpp * dist + jz)),
    );
  }

  // Waypoint di fuga: direzione opposta al Hunter con velocità
  _waypointFuga() {
    if (!this._hunterPos) return this._waypointLontanoDaCentro();
    const me = this.camera.position;
    const hp = this._hunterPos;
    let dx = me.x - hp.x;
    let dz = me.z - hp.z;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    dx /= len; dz /= len;

    const dist = 30 + Math.random() * 20;
    const jx = (Math.random() - 0.5) * 10;
    const jz = (Math.random() - 0.5) * 10;
    const limite = MAPPA.LARGHEZZA / 2 - 8;
    return new THREE.Vector3(
      Math.max(-limite, Math.min(limite, me.x + dx * dist + jx)),
      0,
      Math.max(-limite, Math.min(limite, me.z + dz * dist + jz)),
    );
  }

  // Waypoint casuale lontano dal centro (per inizio partita)
  _waypointLontanoDaCentro() {
    const lim = MAPPA.LARGHEZZA / 2 - 10;
    // Preferisce angoli della mappa
    const angolo = Math.floor(Math.random() * 4);
    const sx = angolo % 2 === 0 ? 1 : -1;
    const sz = angolo < 2 ? 1 : -1;
    return new THREE.Vector3(
      sx * (25 + Math.random() * 30),
      0,
      sz * (25 + Math.random() * 30),
    );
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
