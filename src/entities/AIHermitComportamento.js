// AIHermitComportamento.js — stati fuga/piazza/evita e waypoint tattici dell'AIHermit
// Mixin agganciato al prototype di AIHermit (vedi fondo di AIHermit.js)
import { SETTINGS } from '../settings.js';
import { TATTICA } from './AIHermitCostanti.js';

const { PLAYER, MAPPA, HERMIT } = SETTINGS;
const LOG = SETTINGS.DEBUG.LOG_PREFIX;
const AI  = SETTINGS.AI_HERMIT;

export const AIHermitComportamento = {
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
  },

  _aggiornaPiazza() {
    if (this._cooldownStato > 0) return;
    this._piazzaTrappola();
    this._cooldownTrap = TATTICA.INTERVALLO_TRAPPOLA;
    this._stato = 'vaga';
  },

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
  },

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
  },

  // ---- Helpers distanza / trappole ----------------------------

  _distanzaDa(pos) {
    const dx = pos.x - this.camera.position.x;
    const dz = pos.z - this.camera.position.z;
    return Math.sqrt(dx * dx + dz * dz);
  },

  _viciniTrappola() {
    const t = this._trappolaPiuVicina();
    return t && t.dist < HERMIT.MINA.RAGGIO_ESPLOSIONE * 1.5;
  },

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
  },

  _posizioneBuonaPerTrappola() {
    // Non piazzare se già ci sono trappole vicine
    const pos = this.camera.position;
    for (const t of this.trappole.trappole) {
      const dx = t.posizione.x - pos.x;
      const dz = t.posizione.z - pos.z;
      if (dx * dx + dz * dz < TATTICA.DISTANZA_MIN_TRAPPOLE ** 2) return false;
    }
    return true;
  },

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
  },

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
  },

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
  },
};
