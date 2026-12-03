// AudioToni.js — toni, inviluppo e uscita (pan/posizione)
// Mixin agganciato al prototype di AudioSystem
import { SETTINGS } from '../../settings.js';
import { Impostazioni } from '../Impostazioni.js';

const { AUDIO } = SETTINGS;
const POS = AUDIO.POSIZIONALE;
const DURATA_BUFFER = 4; // secondi di rumore generato


export const AudioToni = {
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
  },


  _inviluppo(t, attacco, durata, volume) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(volume, 0.0002), t + attacco);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attacco + durata);
    return g;
  },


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
  },


  _pan(valore) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, valore));
    p.connect(this.bus);
    return p;
  },
};
