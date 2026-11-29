// ============================================================
// AIHunter.js — Hunter controllato dalla CPU (AI aggressiva)
//
// Macchina a stati:
//   'pattuglia' — waypoint casuali, copre la mappa sistematicamente
//   'cerca'     — ha perso di vista il bersaglio, va all'ultima pos nota
//   'insegue'   — vede l'Hermit, si avvicina a tutta velocità
//   'spara'     — entro raggio di tiro, punta e spara
//
// Differenze vs versione base:
//   • Memorizza ultima posizione vista (non demorde)
//   • FOV più ampio (COS_FOV ridotto)
//   • Velocità maggiorata in inseguimento
//   • Stato 'cerca': si muove all'ultima pos nota prima di rinunciare
//   • 'pattuglia' usa waypoint semi-sistematici, non completamente casuali
// ============================================================

import { Player }     from './Player.js';
import { SETTINGS }   from '../settings.js';
import { CharBody }   from './CharBody.js';
import { aggiornaStati } from './StatiPlayer.js';

const { PLAYER, MAPPA } = SETTINGS;
const { ARCO, ACCETTA }  = SETTINGS.HUNTER;
const LOG                = SETTINGS.DEBUG.LOG_PREFIX;

const AI = SETTINGS.AI_HUNTER;

// Parametri aggiuntivi aggressività
const CACCIA = {
  VELOCITA_INSEGUIMENTO: 7.5,       // più veloce del base (6.0)
  VELOCITA_CERCA:        5.5,       // velocità mentre cerca
  TEMPO_MEMORIA:         12,        // secondi prima di dimenticare l'ultima pos
  RAGGIO_VISIONE:        36,        // campo visivo più lungo (base 28)
  COS_FOV_AMPIO:        -0.15,      // FOV quasi 180° (base 0.08)
  DISTANZA_UDITO:        18,        // "sente" i passi se il bersaglio è vicino
};

export class AIHunter extends Player {
  constructor(scena, input, posizioneIniziale, combattimento, collisioni) {
    super(scena, input, posizioneIniziale);
    this.locale = false;
    this.combattimento = combattimento;
    combattimento?.registra?.(this);
    this.frecce        = ARCO.FRECCE_MAX;
    this.frecceMax     = ARCO.FRECCE_MAX;
    this.tipoArma      = 'arco';
    this.ultimaAzione  = '';

    this.impostaCollisioni(collisioni);
    this._creaCorpoVisibile(scena);

    this._stato           = 'pattuglia';
    this._arma            = 'arco';
    this._scegliArma();
    this._bersaglio       = null;
    this._cooldown        = 0;
    this._waypointCorrente = this._nuovoWaypoint();
    this._cooldownWaypoint = 0;
    this._yawAI           = Math.random() * Math.PI * 2;
    this.camera.rotation.order = 'YXZ';

    // Memoria aggressiva
    this._ultimaPosBersaglio = null;   // THREE.Vector3 — ultima pos nota
    this._tempoSenzaVista    = 0;      // secondi da quando ha perso di vista
    this._indiceSettore      = 0;   // deve esistere prima di generare il waypoint
    this._waypointPattuglia  = this._nextWaypointSistematico();

    console.log(`${LOG} AIHunter (aggressivo) creato`);
  }

  notifica(testo) { this.ultimaAzione = testo; }

  aggiorna(delta, bersagli = []) {
    aggiornaStati(this, delta);
    if (!this.vivo) return;
    if (this._cooldown > 0) this._cooldown -= delta;
    this._cooldownWaypoint -= delta;
    this._bersaglio = bersagli.find(b => b.vivo) ?? null;

    // Aggiorna stato memoria
    if (this._bersaglio) {
      const visto = this._puoVedere(this._bersaglio) || this._puoSentire(this._bersaglio);
      if (visto) {
        this._ultimaPosBersaglio = this._bersaglio.posizione.clone();
        this._tempoSenzaVista = 0;
      } else {
        this._tempoSenzaVista += delta;
      }
    }

    // Distrazione (F dell'avversario): in pattuglia va a controllare il rumore, una sola volta
    const richiamo = this.combattimento?.distrazioneUdibile(this.camera.position);
    if (richiamo && richiamo !== this._ultimoRichiamo && this._stato === 'pattuglia') {
      this._ultimoRichiamo = richiamo;
      this._ultimaPosBersaglio = richiamo.clone();
      this._tempoSenzaVista = 0;
      this._stato = 'cerca';
    }

    switch (this._stato) {
      case 'pattuglia': this._aggiornaPattuglia(delta); break;
      case 'cerca':     this._aggiornaCerca(delta);     break;
      case 'insegue':   this._aggiornaInsegue(delta);   break;
      case 'spara':     this._aggiornaSpara(delta);     break;
    }

    this.camera.rotation.y = this._yawAI;
    this.camera.rotation.x = 0;

    const muoveAI = this._stato !== 'spara';
    this._charBody?.aggiorna(this.camera.position, this._yawAI, delta, muoveAI);
    this.passi?.aggiorna(delta); // passi udibili (audio 3D)
  }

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
  }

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
      // Arrivato all'ultima pos nota ma non lo vede → torna in pattuglia
      this._ultimaPosBersaglio = null;
      this._stato = 'pattuglia';
      return;
    }
    this._ruotaVerso(dx, dz, delta, AI.VELOCITA_ROTAZIONE * 1.3);
    this._muoviAvanti(delta, CACCIA.VELOCITA_CERCA);
  }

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
  }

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
  }

  // Scelta casuale arco/accetta, rilanciata dopo ogni attacco
  _scegliArma() {
    this._arma = Math.random() < 0.5 ? 'arco' : 'accetta';
    console.log(`${LOG} AIHunter arma scelta: ${this._arma}`);
  }

  _colpisciAccetta() {
    this._cooldown = ACCETTA.CADENZA;
    this._bersaglio.subiDanno(ACCETTA.DANNO);
    this.ultimaAzione = 'Accetta!';
    console.log(`${LOG} AIHunter colpisce con l'accetta (-${ACCETTA.DANNO})`);
    this._scegliArma();
    this._stato = 'insegue';
  }

  _spara() {
    this.frecce--;
    this._cooldown = AI.CADENZA_SPARO;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    dir.x += (Math.random() - 0.5) * AI.ERRORE_MIRA;
    dir.z += (Math.random() - 0.5) * AI.ERRORE_MIRA;
    dir.normalize();
    const origine = this.camera.position.clone().addScaledVector(dir, 0.6);
    this.combattimento.scocca(origine, dir, this);
    console.log(`${LOG} AIHunter spara — frecce rimaste: ${this.frecce}`);
    if (this.frecce <= 0) this.frecce = this.frecceMax;
    this._scegliArma();
  }

  // Visibilità: FOV ampio e raggio esteso
  _puoVedere(target) {
    const posAI  = this.camera.position;
    const posTgt = target.posizione;
    const dx = posTgt.x - posAI.x;
    const dz = posTgt.z - posAI.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > CACCIA.RAGGIO_VISIONE * this._fattoreVisibilita(target)) return false;
    // Sguardo/movimento = (-sin yaw, -cos yaw), coerente con camera e _muoviAvanti
    const dirAI  = new THREE.Vector3(-Math.sin(this._yawAI), 0, -Math.cos(this._yawAI));
    const dirTgt = new THREE.Vector3(dx / dist, 0, dz / dist);
    return dirAI.dot(dirTgt) > CACCIA.COS_FOV_AMPIO;
  }

  // "Udito": rileva il bersaglio vicino anche fuori FOV (simulazione passi/rumore)
  _puoSentire(target) {
    const posAI  = this.camera.position;
    const posTgt = target.posizione;
    const dx = posTgt.x - posAI.x;
    const dz = posTgt.z - posAI.z;
    return (dx * dx + dz * dz) < (CACCIA.DISTANZA_UDITO * this._fattoreVisibilita(target)) ** 2;
  }

  // Un bersaglio accovacciato è meno visibile e più silenzioso
  _fattoreVisibilita(target) {
    return target.accovacciato ? PLAYER.VISIBILITA_ACCOVACCIATO : 1;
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

  // Waypoint sistematico: divide la mappa in 9 settori e li visita a rotazione
  _nextWaypointSistematico() {
    const settori = [
      [-40, -40], [0, -40], [40, -40],
      [-40,   0], [0,   0], [40,   0],
      [-40,  40], [0,  40], [40,  40],
    ];
    this._indiceSettore = (this._indiceSettore + 1) % settori.length;
    const [sx, sz] = settori[this._indiceSettore];
    // Offset casuale dentro il settore
    return new THREE.Vector3(
      sx + (Math.random() - 0.5) * 24,
      0,
      sz + (Math.random() - 0.5) * 24,
    );
  }

  _nuovoWaypoint() {
    const hx = MAPPA.LARGHEZZA / 2 - 5;
    const hz = MAPPA.PROFONDITA / 2 - 5;
    return new THREE.Vector3(
      (Math.random() * 2 - 1) * hx, 0,
      (Math.random() * 2 - 1) * hz,
    );
  }

  _creaCorpoVisibile(scena) {
    this._charBody = new CharBody(scena, {
      pelle:     0xc68642,
      vestiti:   0x6b3a1f,
      dettaglio: 0x3d2008,
    });
    this._charBody.aggiorna(this.camera.position, this._yawAI, 0, false);
  }

  distruggi() {
    this._charBody?.distruggi();
    super.distruggi();
  }

  get posizione() { return this.camera.position; }
}
