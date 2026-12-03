// ============================================================
// MinimapSystem.js — Minimappa HUD + mappa grande (tasto M)
//
// Minimap piccola: fisso in alto a destra, sempre visibile in partita.
//   • Sfondo scuro semitrasparente
//   • Alberi come punti verdi
//   • Giocatore locale: triangolo bianco orientato
//   • Trappole Hermit: rombi ciano (solo se ruoloLocale='hermit')
//   • Onde sonar: cerchi animati che si espandono (3 cicli, decrescenti)
//   • Trappole innescate: X rossa lampeggiante
//
// Mappa grande: si apre/chiude con M, mostra la stessa info a scala reale.
//
// API:
//   minimap.emetti(posizione, tipo)
//     tipo: 'freccia' | 'accetta' | 'trappola_scatta' | 'danno'
//
//   minimap.registraTrappola(trappola)   — chiamato da TrapSystem
//   minimap.rimuoviTrappola(trappola)    — chiamato da TrapSystem
//   minimap.trappolaInnescata(trappola)  — chiamato da TrapSystem
//
//   minimap.aggiorna(delta, posizioneLocale, rotazioneLocale)
//   minimap.distruggi()
// ============================================================

import { SETTINGS } from '../settings.js';
import { CFG } from './MinimapConfig.js';
import { OndaSonar, SegnaTrappola } from './MinimapMarcatori.js';
import { MinimapDisegno } from './MinimapDisegno.js';

const { MAPPA } = SETTINGS;


// ---- MinimapSystem ------------------------------------------
export class MinimapSystem {
  /**
   * @param {object}  mappa           — Map (con .alberi)
   * @param {string}  ruoloLocale     — 'hunter' | 'hermit'
   * @param {number}  distanzaMax     — distanza oltre cui il sonar non appare (u mondo)
   *                                    (non usato direttamente qui, gestito dal chiamante)
   */
  constructor(mappa, ruoloLocale) {
    this.mappa       = mappa;
    this.ruolo       = ruoloLocale;
    this._onde       = [];           // OndaSonar[]
    this._trappole   = [];           // SegnaTrappola[] (solo Hermit)
    this._mappaGrande = false;
    this._tasto_m    = false;

    // Posizione locale corrente (aggiornata ogni frame)
    this._posLocale  = new THREE.Vector3();
    this._rotLocale  = 0;            // yaw in radianti

    // Canvas piccolo
    this._canvasPiccolo = document.createElement('canvas');
    this._canvasPiccolo.id = 'minimap-piccola';
    const sz = CFG.PICCOLA.size;
    this._canvasPiccolo.width  = sz;
    this._canvasPiccolo.height = sz;
    Object.assign(this._canvasPiccolo.style, {
      position: 'fixed',
      top:   `${CFG.PICCOLA.padding}px`,
      right: `${CFG.PICCOLA.padding}px`,
      width:  `${sz}px`,
      height: `${sz}px`,
      borderRadius: this.ruolo === 'hunter' ? '50%' : '4px',
      border: '1px solid rgba(180,220,140,.3)',
      pointerEvents: 'none',
      zIndex: '50',
    });
    document.body.appendChild(this._canvasPiccolo);
    this._ctxP = this._canvasPiccolo.getContext('2d');

    // Canvas grande (nascosto di default)
    this._canvasGrande = document.createElement('canvas');
    this._canvasGrande.id = 'minimap-grande';
    Object.assign(this._canvasGrande.style, {
      position: 'fixed',
      top: '50%', left: '50%',
      transform: 'translate(-50%,-50%)',
      border: '1px solid rgba(180,220,140,.4)',
      borderRadius: '6px',
      pointerEvents: 'none',
      zIndex: '60',
      display: 'none',
    });
    document.body.appendChild(this._canvasGrande);
    this._ctxG = this._canvasGrande.getContext('2d');

    // Label "M — mappa"
    this._labelEl = document.createElement('div');
    Object.assign(this._labelEl.style, {
      position: 'fixed',
      top: `${CFG.PICCOLA.padding + sz + 4}px`,
      right: `${CFG.PICCOLA.padding}px`,
      fontFamily: "'Courier New', monospace",
      fontSize: '10px',
      color: 'rgba(180,220,140,.4)',
      letterSpacing: '.12em',
      pointerEvents: 'none',
      zIndex: '50',
    });
    this._labelEl.textContent = 'M — MAPPA';
    document.body.appendChild(this._labelEl);

    this._onResize = () => this._aggiornaCanvasGrande();
    window.addEventListener('resize', this._onResize);
    this._aggiornaCanvasGrande();
  }

  // ---- API pubblica ----------------------------------------

  /**
   * Emette un'onda sonar in posizione mondo (wx, wz).
   * Chiamato da CombatSystem / TrapSystem / Player.
   */
  emetti(posizione, tipo) {
    this._onde.push(new OndaSonar(posizione.x, posizione.z, tipo));
  }

  /** Registra una trappola sulla minimap (solo Hermit vede i rombi). */
  registraTrappola(trappola) {
    if (this.ruolo !== 'hermit') return;
    this._trappole.push(new SegnaTrappola(trappola));
  }

  /** Rimuove trappola rimossa manualmente (es. tasto E). */
  rimuoviTrappola(trappola) {
    this._trappole = this._trappole.filter(s => s.trappola !== trappola);
  }

  /** Marca una trappola come innescata (mostra X lampeggiante). */
  trappolaInnescata(trappola, posizione) {
    const segna = this._trappole.find(s => s.trappola === trappola);
    if (segna) {
      segna.innescata = true;
    } else if (this.ruolo === 'hermit') {
      // Safety: se non registrata, aggiungila già innescata
      const s = new SegnaTrappola(trappola);
      s.innescata = true;
      this._trappole.push(s);
    }
    // Emetti anche sonar
    this.emetti(posizione ?? trappola.posizione, 'trappola_scatta');
  }

  /** Chiamato ogni frame da game.js */
  aggiorna(delta, posLocale, yawLocale, tastiInput) {
    this._posLocale.copy(posLocale);
    this._rotLocale = yawLocale;

    // Toggle mappa grande
    const m = tastiInput?.m ?? false;
    if (m && !this._tasto_m) {
      this._mappaGrande = !this._mappaGrande;
      this._canvasGrande.style.display = this._mappaGrande ? 'block' : 'none';
    }
    this._tasto_m = m;

    // Aggiorna onde
    for (const o of this._onde) o.aggiorna(delta);
    this._onde = this._onde.filter(o => !o.finita);

    // Aggiorna trappole
    for (const s of this._trappole) s.aggiorna(delta);
    this._trappole = this._trappole.filter(s => !s.finita);

    // Ridisegna
    this._disegna(this._ctxP, CFG.PICCOLA.size, true);
    if (this._mappaGrande) {
      const sz = this._canvasGrande.width;
      this._disegna(this._ctxG, sz, false);
    }
  }

  distruggi() {
    this._canvasPiccolo.remove();
    this._canvasGrande.remove();
    this._labelEl.remove();
    window.removeEventListener('resize', this._onResize);
  }

}

// Metodi spostati in MinimapDisegno.js (file sotto 200 righe)
Object.defineProperties(MinimapSystem.prototype, Object.getOwnPropertyDescriptors(MinimapDisegno));
