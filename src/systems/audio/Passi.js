// ============================================================
// Passi.js — Passi del giocatore locale, sincronizzati al movimento
//
// La FASE del passo avanza con la distanza realmente percorsa (non
// col tempo): un passo = π di fase. Il piede tocca terra quando
// |cos(fase)| = 0, cioè al punto più basso del bob dell'arma
// (WeaponView usa la stessa fase). Pozzanghera (velocità ×0.5),
// accovacciato, corsa, collisioni con alberi: la cadenza segue da sola.
// Timbro per terreno (erba / sentiero / pozza) + atterraggio e stacco.
// ============================================================

import { SETTINGS } from '../../settings.js';

const { PASSI } = SETTINGS.AUDIO;
const casuale = (a, b) => a + Math.random() * (b - a);
const MEZZO = Math.PI / 2;

export class Passi {
  /**
   * @param {AudioSystem} audio
   * @param {Player} player — giocatore locale
   * @param {Map|null} mappa — per riconoscere sentieri e pozzanghere (null in allenamento Hunter)
   */
  constructor(audio, player, mappa) {
    this.audio = audio;
    this.pl = player;
    this.mappa = mappa;
    this.fase = 0;
    this._x = player.camera.position.x;
    this._z = player.camera.position.z;
    this._fermo = 1;       // secondi senza spostamento
    this._velocita = 0;    // u/s dell'ultimo spostamento (stile delle IA)
    this._destro = false;  // alterna piede sinistro/destro (pan)
    this._aTerra = true;
    this._vyMin = 0;       // massima velocità di caduta durante il volo
  }

  aggiorna(delta) {
    const pl = this.pl, p = pl.camera.position;
    const dx = p.x - this._x, dz = p.z - this._z;
    this._x = p.x; this._z = p.z;

    this._aria(delta);
    const dist = pl._aTerra ? Math.hypot(dx, dz) : 0;
    if (dist <= 0 || dist > 3) { this._fermo += delta; return; } // fermo (o teletrasporto di spawn)
    this._velocita = dist / Math.max(delta, 1e-3);

    if (this._fermo > 0.12) this._partenza();
    this._fermo = 0;
    const prima = this.fase;
    this.fase += Math.PI * dist / this._lunghezza();
    if (Math.floor(this.fase / Math.PI - 0.5) > Math.floor(prima / Math.PI - 0.5)) {
      this._passo(this._stile(), 1);
    }
  }

  // Partendo da fermo il primo piede tocca terra subito (~70 ms), non dopo mezzo passo
  _partenza() {
    this.fase = Math.floor(this.fase / Math.PI) * Math.PI + MEZZO - 0.15 * Math.PI;
  }

  // Giocatore locale: dallo stato (corsa/accovacciato). IA: dalla velocità reale
  _stile() {
    const pl = this.pl;
    if (!pl.locale) return this._velocita > PASSI.VELOCITA_CORSA_IA ? 'CORSA' : 'CAMMINATA';
    return pl.staCorrendo ? 'CORSA' : pl.accovacciato ? 'ACCOVACCIATO' : 'CAMMINATA';
  }
  _lunghezza() { return this.pl.locale ? PASSI.LUNGHEZZA[this._stile()] : PASSI.LUNGHEZZA_IA; }

  // Stacco (salto) e atterraggio, in base alla velocità verticale
  _aria(delta) {
    const pl = this.pl;
    if (this._aTerra && !pl._aTerra && pl._velY > 0) this._passo('ACCOVACCIATO', 1.6); // stacco: fruscio
    if (!pl._aTerra) this._vyMin = Math.min(this._vyMin, pl._velY);
    if (!this._aTerra && pl._aTerra) {
      const v = -this._vyMin + SETTINGS.PLAYER.GRAVITA * delta; // l'ultimo frame azzera _velY
      if (v >= PASSI.ATTERRAGGIO_MIN) {
        const k = Math.min(1, v / PASSI.ATTERRAGGIO_MAX);
        this._passo('CORSA', 0.7 + k * 1.2, 0.8 - k * 0.3);
      }
    }
    if (pl._aTerra) this._vyMin = 0;
    this._aTerra = pl._aTerra;
  }

  // ---- Terreno ---------------------------------------------------

  _suolo() {
    const m = this.mappa, p = this.pl.camera.position;
    if (!m) return 'erba';
    if (m.inPozzanghera(p.x, p.z)) return 'pozza';
    const meta = SETTINGS.MAPPA.LARGHEZZA_SENTIERO / 2 + PASSI.LARGHEZZA_SENTIERO_EXTRA;
    return m.sentieri.distanza(p.x, p.z) < meta ? 'sentiero' : 'erba';
  }

  // ---- Sintesi di un passo ------------------------------------------

  /** @param {string} stile CAMMINATA|CORSA|ACCOVACCIATO · @param {number} forza moltiplicatore volume · @param {number} tono moltiplicatore frequenze */
  _passo(stile, forza, tono = 1) {
    if (this.pl.silenzioso || this.pl.nelGrano) return;   // potenziamento Passo silenzioso: nessun rumore
    this._destro = !this._destro;
    const piano = stile === 'ACCOVACCIATO';
    const k = casuale(0.88, 1.12) * tono * (piano ? 0.8 : 1);               // variazione di timbro
    const v = PASSI.VOLUME * PASSI.VOLUME_STILE[stile] * forza * casuale(0.85, 1.15)
            * (this.pl.locale ? 1 : PASSI.VOLUME_IA);
    const a = this.audio;
    const suolo = this._suolo();

    // Giocatore locale: pan stereo alternato. Avversario: sorgente 3D ai suoi piedi
    let c;
    if (this.pl.locale) c = { pan: this._destro ? 0.15 : -0.15 };
    else {
      const p = this.pl.camera.position;
      c = { pan: 0, posizione: { x: p.x, y: p.y - this.pl._altezza, z: p.z } };
      if (!a.udibile(c.posizione)) return; // troppo lontano: niente nodi
    }

    if (suolo === 'pozza') this._splash(a, k, v, c);
    else if (suolo === 'sentiero') this._terra(a, k, v, c);
    else this._erba(a, k, v, c);
  }

  // Muschio e foglie bagnate: fruscio morbido + peso + sibilo umido
  _erba(a, k, v, c) {
    a.impulso({ filtro: 'lowpass',  freq: 260 * k,  q: 0.7, durata: 0.07, attacco: 0.004, volume: 0.8 * v,  ...c, rumore: 'bruno' });
    a.impulso({ filtro: 'bandpass', freq: 1400 * k, q: 0.7, durata: 0.10, attacco: 0.008, volume: 0.5 * v,  ...c, rumore: 'rosa' });
    a.impulso({ filtro: 'highpass', freq: 4500 * k, q: 0.7, durata: 0.04, attacco: 0.003, volume: 0.12 * v, ...c });
  }

  // Terra battuta e fango: tonfo pieno + sassolini
  _terra(a, k, v, c) {
    a.impulso({ filtro: 'lowpass',  freq: 380 * k, q: 0.8, durata: 0.09, attacco: 0.003, volume: 0.95 * v, ...c, rumore: 'bruno' });
    a.impulso({ filtro: 'bandpass', freq: 900 * k, q: 1.0, durata: 0.06, attacco: 0.004, volume: 0.35 * v, ...c, rumore: 'rosa' });
    for (let i = 0; i < 2; i++) { // ghiaia: due scricchiolii ravvicinati
      a.impulso({ filtro: 'highpass', freq: 3200 * k, q: 0.8, durata: 0.03, attacco: 0.002,
                  volume: 0.18 * v, ...c, ritardo: i * casuale(0.02, 0.035) });
    }
  }

  // Pozza: spruzzo in apertura + tonfo d'acqua + gocce che rimbalzano
  _splash(a, k, v, c) {
    a.impulso({ filtro: 'bandpass', freq: 900 * k, freqFine: 2800 * k, q: 1.2, durata: 0.22, attacco: 0.01, volume: 0.6 * v, ...c });
    a.impulso({ filtro: 'lowpass',  freq: 300 * k, q: 0.8, durata: 0.10, attacco: 0.004, volume: 0.55 * v, ...c, rumore: 'bruno' });
    const gocce = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < gocce; i++) {
      const f = casuale(700, 1500) * k;
      // le gocce schizzano un po' attorno al piede
      const dove = c.posizione
        ? { posizione: { x: c.posizione.x + casuale(-0.5, 0.5), y: c.posizione.y, z: c.posizione.z + casuale(-0.5, 0.5) } }
        : { pan: c.pan + casuale(-0.3, 0.3) };
      a.tono({ freq: f, freqFine: f * 1.9, durata: 0.05, volume: 0.13 * v, ...dove, ritardo: casuale(0.03, 0.16) });
    }
  }
}
