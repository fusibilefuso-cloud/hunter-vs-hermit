// ============================================================
// Pioggia.js — Paesaggio sonoro della pioggia nel bosco
// Tre strati continui (scroscio, sibilo, corpo grave) con raffiche
// lente + gocce casuali sulle foglie e dalla chioma (Poisson).
// ============================================================

import { SETTINGS } from '../../settings.js';

const { PIOGGIA } = SETTINGS.AUDIO;
const casuale = (a, b) => a + Math.random() * (b - a);
const intervallo = (frequenza) => -Math.log(1 - Math.random()) / frequenza; // attesa esponenziale

export class Pioggia {
  constructor(audio) {
    this.audio = audio;
    this.attiva = false;
    this._strati = [];
    this._prossimaFoglia = 0;
    this._prossimaChioma = 0;
    this._prossimaRaffica = 0;
  }

  avvia() {
    const { ctx, bus } = this.audio;
    this.uscita = ctx.createGain();
    this.uscita.gain.value = 0;
    this.uscita.connect(bus);

    // scroscio (rosa) · sibilo (bianco) · corpo grave (bruno, pioggia sulla chioma lontana)
    this._strato('rosa',   [['highpass', 450, 0.7], ['lowpass', 6500, 0.7]], 0.55, true);
    this._strato('bianco', [['bandpass', 6200, 0.45]],                        0.10, true);
    this._strato('bruno',  [['lowpass', 420, 0.7]],                           0.60, false);

    this.uscita.gain.setTargetAtTime(PIOGGIA.VOLUME, ctx.currentTime, 1.2); // dissolvenza d'ingresso
    this.attiva = true;
  }

  // Dissolvenza d'uscita e rilascio delle sorgenti
  ferma() {
    if (!this.attiva) return;
    this.attiva = false;
    const { ctx } = this.audio;
    this.uscita.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
    setTimeout(() => {
      this._strati.forEach(s => { try { s.src.stop(); } catch (e) { /* già fermo */ } });
      this.uscita.disconnect();
    }, 1500);
  }

  aggiorna(delta) {
    if (!this.attiva) return;
    this._raffiche(delta);
    this._gocce(delta);
  }

  // ---- Strati continui ----------------------------------------

  _strato(tipo, filtri, livello, modulato) {
    const { ctx } = this.audio;
    const src = this.audio.sorgente(tipo, true);
    let nodo = src;
    for (const [tipoF, freq, q] of filtri) {
      const f = ctx.createBiquadFilter();
      f.type = tipoF; f.frequency.value = freq; f.Q.value = q;
      nodo = nodo.connect(f);
    }
    const g = ctx.createGain();
    g.gain.value = livello;
    nodo.connect(g).connect(this.uscita);
    src.start(0, src._offset);
    this._strati.push({ src, g, livello, modulato });
  }

  // Raffiche lente: l'intensità di scroscio e sibilo ondeggia
  _raffiche(delta) {
    this._prossimaRaffica -= delta;
    if (this._prossimaRaffica > 0) return;
    this._prossimaRaffica = casuale(2, 5);
    const k = casuale(0.72, 1.18);
    const t = this.audio.ctx.currentTime;
    for (const s of this._strati) {
      if (s.modulato) s.g.gain.setTargetAtTime(s.livello * k, t, 1.4);
    }
  }

  // ---- Gocce ---------------------------------------------------

  _gocce(delta) {
    this._prossimaFoglia -= delta;
    this._prossimaChioma -= delta;
    while (this._prossimaFoglia <= 0) {
      this._prossimaFoglia += intervallo(PIOGGIA.GOCCE_FOGLIE);
      this._gocciaFoglia();
    }
    while (this._prossimaChioma <= 0) {
      this._prossimaChioma += intervallo(PIOGGIA.GOCCE_CHIOMA);
      this._gocciaChioma();
    }
  }

  // Tic secco di una goccia che colpisce una foglia
  _gocciaFoglia() {
    this.audio.impulso({
      filtro: 'bandpass', freq: casuale(2200, 5800), q: 5, durata: 0.02, attacco: 0.001,
      volume: casuale(0.04, 0.13) * PIOGGIA.VOLUME * 2, pan: casuale(-0.9, 0.9),
    });
  }

  // "Plink" più pieno: goccia grossa che cade dalla chioma su foglia/pozza
  _gocciaChioma() {
    const f = casuale(900, 2200);
    this.audio.tono({
      freq: f, freqFine: f * casuale(0.55, 0.85), durata: casuale(0.05, 0.1), attacco: 0.002,
      volume: casuale(0.025, 0.06) * PIOGGIA.VOLUME * 2, pan: casuale(-0.8, 0.8),
    });
  }
}
