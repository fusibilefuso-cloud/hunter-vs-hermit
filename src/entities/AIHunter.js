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
import { CACCIA } from './AIHunterCostanti.js';
import { AIHunterPercezione } from './AIHunterPercezione.js';
import { AIHunterStati } from './AIHunterStati.js';

const { PLAYER, MAPPA } = SETTINGS;
const { ARCO, ACCETTA }  = SETTINGS.HUNTER;
const LOG                = SETTINGS.DEBUG.LOG_PREFIX;

const AI = SETTINGS.AI_HUNTER;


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

// Metodi spostati in AIHunterPercezione.js (file sotto 200 righe)
Object.defineProperties(AIHunter.prototype, Object.getOwnPropertyDescriptors(AIHunterPercezione));

// Metodi spostati in AIHunterStati.js (file sotto 200 righe)
Object.defineProperties(AIHunter.prototype, Object.getOwnPropertyDescriptors(AIHunterStati));
