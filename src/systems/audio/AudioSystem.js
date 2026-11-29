// ============================================================
// AudioSystem.js — Contesto Web Audio condiviso (sintesi procedurale)
// Master + compressore, rumori generati (bianco/rosa/bruno, stereo
// decorrelato) e due helper per suoni brevi: impulso() e tono().
// ============================================================

import { SETTINGS } from '../../settings.js';
import { Impostazioni } from '../Impostazioni.js';

const { AUDIO } = SETTINGS;
const POS = AUDIO.POSIZIONALE;
const DURATA_BUFFER = 4; // secondi di rumore generato

export class AudioSystem {
  constructor() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    this._sospeso = true; // finché non parte una partita (riprendi())

    // catena: bus → master → compressore → uscita
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(this.ctx.destination);
    this.bus = this.master;
    this._ascolto = { x: 0, y: 0, z: 0 }; // posizione dell'ascoltatore (camera attiva)

    this._rumori = {
      bianco: this._generaRumore('bianco'),
      rosa:   this._generaRumore('rosa'),
      bruno:  this._generaRumore('bruno'),
    };
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Audio pronto (${this.ctx.sampleRate} Hz)`);
  }

  // ---- Stato -------------------------------------------------

  /** Volume finale: impostazioni utente (muto + slider) × master di gioco. */
  get volumeEffettivo() {
    return Impostazioni.audioDisattivo ? 0 : Impostazioni.volume * AUDIO.VOLUME_MASTER;
  }

  riprendi() {
    this._sospeso = false;
    this.ctx.resume?.();
    this.master.gain.setTargetAtTime(this.volumeEffettivo, this.ctx.currentTime, 0.12);
  }

  /** Applica subito un cambio di impostazioni (muto/slider) a partita in corso. */
  aggiornaVolume() {
    if (!this._sospeso) this.master.gain.setTargetAtTime(this.volumeEffettivo, this.ctx.currentTime, 0.04);
  }

  /** Suono di prova per lo slider quando l'audio è sospeso (pausa / menu). */
  anteprima() {
    if (!this._sospeso) return; // in gioco il volume si sente già
    this.ctx.resume?.();
    this.master.gain.setTargetAtTime(this.volumeEffettivo, this.ctx.currentTime, 0.02);
    this.tono({ freq: 520, freqFine: 360, durata: 0.2, volume: 0.35 });
    clearTimeout(this._tAnteprima);
    this._tAnteprima = setTimeout(() => this.sospendi(), 600);
  }

  // Dissolvenza a zero e sospensione del contesto (pausa / menu)
  sospendi() {
    this._sospeso = true;
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    setTimeout(() => { if (this._sospeso) this.ctx.suspend?.(); }, 350);
  }

  distruggi() {
    this._sospeso = true;
    this.ctx.close?.();
  }

  // ---- Ascoltatore (audio posizionale) ---------------------------

  /** Allinea l'ascoltatore alla camera attiva (posizione + orientamento). */
  aggiornaAscoltatore(camera) {
    if (!camera) return;
    const L = this.ctx.listener, e = camera.matrixWorld.elements, t = this.ctx.currentTime;
    const p = camera.position;
    this._ascolto.x = p.x; this._ascolto.y = p.y; this._ascolto.z = p.z;
    if (L.positionX) {
      L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
      L.forwardX.setValueAtTime(-e[8], t); L.forwardY.setValueAtTime(-e[9], t); L.forwardZ.setValueAtTime(-e[10], t);
      L.upX.setValueAtTime(e[4], t); L.upY.setValueAtTime(e[5], t); L.upZ.setValueAtTime(e[6], t);
    } else { // browser datati
      L.setPosition(p.x, p.y, p.z);
      L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }
  }

  /** Distanza tra una posizione del mondo e l'ascoltatore. */
  distanza(pos) {
    const a = this._ascolto;
    return Math.hypot(pos.x - a.x, pos.y - a.y, pos.z - a.z);
  }

  /** true se una sorgente in `pos` (o un suono non posizionale) è abbastanza vicina da essere udita. */
  udibile(pos) { return !pos || this.distanza(pos) <= POS.DIST_MAX; }

  // ---- Rumore ------------------------------------------------

  _generaRumore(tipo) {
    const sr = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(2, sr * DURATA_BUFFER, sr);
    for (let c = 0; c < 2; c++) { // canali indipendenti → immagine stereo ampia
      const d = buf.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, ultimo = 0;
      for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        if (tipo === 'bianco') d[i] = w;
        else if (tipo === 'rosa') { // filtro di Paul Kellet
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
          d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
          b6 = w * 0.115926;
        } else { // bruno (integrazione con perdita)
          ultimo = (ultimo + 0.02 * w) / 1.02;
          d[i] = ultimo * 3.5;
        }
      }
    }
    return buf;
  }

  /** Sorgente di rumore; in loop parte da un punto casuale (più istanze non si sovrappongono in fase). */
  sorgente(tipo, loop = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._rumori[tipo];
    src.loop = loop;
    src._offset = Math.random() * (DURATA_BUFFER - 1);
    return src;
  }

  // ---- Suoni brevi -------------------------------------------

  /**
   * Colpo di rumore filtrato con inviluppo (passi, tic di gocce, spruzzi).
   * @param {Object} o — filtro, freq, freqFine, q, durata, attacco, volume, pan, rumore, ritardo
   */
  impulso({ filtro = 'bandpass', freq = 1000, freqFine, q = 1, durata = 0.1, attacco = 0.005,
            volume = 0.5, pan = 0, rumore = 'bianco', ritardo = 0, posizione = null }) {
    if (!this.udibile(posizione)) return;
    const c = this.ctx, t = c.currentTime + ritardo;
    const src = this.sorgente(rumore);
    const f = c.createBiquadFilter();
    f.type = filtro;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqFine) f.frequency.exponentialRampToValueAtTime(freqFine, t + attacco + durata);
    const g = this._inviluppo(t, attacco, durata, volume);
    src.connect(f).connect(g).connect(this._uscita(pan, posizione));
    src.start(t, src._offset);
    src.stop(t + attacco + durata + 0.05);
  }

  /** Tono breve con glissando (gocce d'acqua). */
  tono({ freq = 800, freqFine, durata = 0.08, attacco = 0.003, volume = 0.1, pan = 0, ritardo = 0, posizione = null }) {
    if (!this.udibile(posizione)) return;
    const c = this.ctx, t = c.currentTime + ritardo;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (freqFine) osc.frequency.exponentialRampToValueAtTime(freqFine, t + attacco + durata);
    const g = this._inviluppo(t, attacco, durata, volume);
    osc.connect(g).connect(this._uscita(pan, posizione));
    osc.start(t);
    osc.stop(t + attacco + durata + 0.05);
  }

  _inviluppo(t, attacco, durata, volume) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(volume, 0.0002), t + attacco);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attacco + durata);
    return g;
  }

  // Ingresso della catena d'uscita: pan stereo (suono proprio) oppure sorgente 3D
  // {x,y,z} con attenuazione, HRTF e passa-basso che attutisce con la distanza
  _uscita(pan, posizione) {
    if (!posizione) return this._pan(pan);
    const c = this.ctx;
    const pn = c.createPanner();
    pn.panningModel = 'HRTF';
    pn.distanceModel = 'inverse';
    pn.refDistance = POS.DIST_RIF;
    pn.rolloffFactor = POS.ROLLOFF;
    if (pn.positionX) { pn.positionX.value = posizione.x; pn.positionY.value = posizione.y; pn.positionZ.value = posizione.z; }
    else pn.setPosition(posizione.x, posizione.y, posizione.z);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(POS.FILTRO_MIN, POS.FILTRO_MAX / (1 + this.distanza(posizione) * POS.FILTRO_PER_UNITA));
    lp.connect(pn).connect(this.bus);
    return lp;
  }

  _pan(valore) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, valore));
    p.connect(this.bus);
    return p;
  }
}
