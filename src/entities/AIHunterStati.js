// AIHunterStati.js — macchina a stati dell'AIHunter (pattuglia / cerca / insegue / spara)
// Mixin agganciato al prototype di AIHunter (vedi fondo di AIHunter.js)
import { SETTINGS } from '../settings.js';
import { CACCIA } from './AIHunterCostanti.js';

const { PLAYER, MAPPA } = SETTINGS;
const { ARCO, ACCETTA }  = SETTINGS.HUNTER;
const LOG                = SETTINGS.DEBUG.LOG_PREFIX;
const AI = SETTINGS.AI_HUNTER;

export const AIHunterStati = {

  _aggiornaPattuglia(delta) {
    // Se vede/sente il bersaglio → insegue immediatamente
    if (this._bersaglio && (this._puoVedere(this._bersaglio) || this._puoSentire(this._bersaglio))) {
      this._stato = 'insegue';
      this._tempoSenzaVista = 0;
      return;
    }
    // Ha un'ultima posizione nota → va a cercare
    if (this._ultimaPosBersaglio && this._tempoSenzaVista < CACCIA.TEMPO_MEMORIA) {
      this._stato = 'cerca';
      return;
    }

    // Waypoint sistematico: copre la mappa a settori
    const wp = this._waypointPattuglia;
    const dx = wp.x - this.camera.position.x;
    const dz = wp.z - this.camera.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 2.5 || this._cooldownWaypoint <= 0) {
      this._waypointPattuglia = this._nextWaypointSistematico();
      this._cooldownWaypoint = AI.WAYPOINT_TIMEOUT;
      return;
    }
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE);
    this._muoviAvanti(delta, AI.VELOCITA_PATTUGLIA);
  },

  _aggiornaCerca(delta) {
    // Ha ritrovato il bersaglio
    if (this._bersaglio && (this._puoVedere(this._bersaglio) || this._puoSentire(this._bersaglio))) {
      this._stato = 'insegue';
      return;
    }
    // Memoria scaduta → torna in pattuglia
    if (!this._ultimaPosBersaglio || this._tempoSenzaVista >= CACCIA.TEMPO_MEMORIA) {
      this._ultimaPosBersaglio = null;
      this._stato = 'pattuglia';
      return;
    }

    // Muoviti verso l'ultima posizione nota
    const up = this._ultimaPosBersaglio;
    const dx = up.x - this.camera.position.x;
    const dz = up.z - this.camera.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 2.0) {
      // Arrivato: se c'è un campo di grano vicino, controlla anche lì (una volta per campo)
      this._granoVisti ??= new Set();
      const campo = this.collisioni?.granoVicino(up.x, up.z, 14, this._granoVisti);
      if (campo) {
        this._granoVisti.add(campo);
        this._ultimaPosBersaglio = new THREE.Vector3(campo.x, up.y, campo.z);
        return;
      }
      // Nessun campo: torna in pattuglia
      this._ultimaPosBersaglio = null;
      this._stato = 'pattuglia';
      return;
    }
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE * 1.3);
    this._muoviAvanti(delta, CACCIA.VELOCITA_CERCA);
  },

  _aggiornaInsegue(delta) {
    if (!this._bersaglio || !this._bersaglio.vivo) {
      this._stato = 'pattuglia';
      return;
    }
    // Ancora visibile/udibile?
    const visto = this._puoVedere(this._bersaglio) || this._puoSentire(this._bersaglio);
    if (!visto) {
      // Non lo vede più → prova a cercare
      if (this._ultimaPosBersaglio && this._tempoSenzaVista < CACCIA.TEMPO_MEMORIA) {
        this._stato = 'cerca';
      } else {
        this._stato = 'pattuglia';
      }
      return;
    }

    const bp = this._bersaglio.posizione;
    const dx = bp.x - this.camera.position.x;
    const dz = bp.z - this.camera.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE * 1.8);
    // Arco: attacca da lontano; accetta: continua a inseguire finché è a portata
    if (this._arma === 'arco' && dist <= AI.RAGGIO_SPARO) {
      this._stato = 'spara';
      return;
    }
    if (this._arma === 'accetta' && dist <= ACCETTA.DISTANZA_MAX * 0.9) {
      this._stato = 'spara';
      return;
    }
    this._muoviAvanti(delta, CACCIA.VELOCITA_INSEGUIMENTO);
  },

  _aggiornaSpara(delta) {
    if (!this._bersaglio || !this._bersaglio.vivo) {
      this._stato = 'pattuglia';
      return;
    }
    const bp = this._bersaglio.posizione;
    const dx = bp.x - this.camera.position.x;
    const dz = bp.z - this.camera.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE * 2.5);

    if (this._arma === 'accetta') {
      if (dist > ACCETTA.DISTANZA_MAX * 1.3) { this._stato = 'insegue'; return; }
      if (this._cooldown <= 0) this._colpisciAccetta();
      return;
    }
    if (dist > AI.RAGGIO_SPARO * 1.4) {
      // Ha allontanato: insegui
      this._stato = 'insegue';
      return;
    }
    if (this._cooldown <= 0 && this.frecce > 0 && this._puoVedere(this._bersaglio)) {
      this._spara();
    }
  },
};
