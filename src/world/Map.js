// ============================================================
// Map.js — Mappa 160×160 con:
//   • Terreno heightmap procedurale (collinette, solo visivo)
//   • Zone bosco fitto (cluster impenetrabili)
//   • Distribuzione alberi: 30% BigTree / 25% MedTree / 45% Tree
//   • Cespugli e rocce decorative
//   • Atmosfera (Atmosfera.js): notte con FogExp2 e luna, oppure giorno senza fog
//   • Pioggia (Points particle system)
// ============================================================

import { SETTINGS } from '../settings.js';
import { Bush }     from './props/Bush.js';
import { ZoneOcculte } from './ZoneOcculte.js';
import { ZoneVisuali } from './ZoneVisuali.js';
import { Sentieri } from './Sentieri.js';
import { piantaAlberi } from './Foresta.js';
import { Pozzanghere } from './Pozzanghere.js';
import { Atmosfera } from './Atmosfera.js';
import { Sottobosco } from './Sottobosco.js';
import { Impostazioni } from '../systems/Impostazioni.js';
import { MapAiuti } from './MapAiuti.js';
import { MapCostruzione } from './MapCostruzione.js';

const { MAPPA } = SETTINGS;
const METÀ = MAPPA.LARGHEZZA / 2;

export class Map {
  constructor(scena) {
    this.scena    = scena;
    this.alberi   = [];
    this.cespugli = [];
    this._rocce   = [];
    this._pioggia = null;

    // Seed: casuale a ogni partita (mappa procedurale) oppure fisso
    this.seed = MAPPA.SEED_CASUALE ? (Math.random() * 4294967296) >>> 0 : MAPPA.SEED;
    this._seed = this.seed;
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Seed mappa: ${this.seed}`);

    // Heightmap: array 2D di altezze per campionare l'altezza a qualsiasi (x,z)
    this._hRes  = 128;   // risoluzione griglia heightmap
    this._hmapH = this._generaHeightmap(this._hRes);

    // Rete di sentieri (prima di terreno e alberi)
    this.sentieri = new Sentieri(this._rng(this._seed + 5));

    this._creaTerreno();
    this._creaVegetazione();
    this._creaRocce();
    this.pozzanghere = new Pozzanghere(this, this._rng(this._seed + 31));
    this.zone = new ZoneOcculte(MAPPA.LARGHEZZA, this._rng(this._seed + 77));
    this.zoneVisuali = new ZoneVisuali(scena, this, this.zone.zone, this._rng(this._seed + 78));
    this.sottobosco = new Sottobosco(scena, this, this._rng(this._seed + 55));
    this.atmosfera = new Atmosfera(scena, Impostazioni.giorno); // luci + fog (notte/giorno)
    this._creaPioggia();
    this._creaConfini();

    console.log(
      `${SETTINGS.DEBUG.LOG_PREFIX} Mappa 160×160 — ` +
      `${this.alberi.length} alberi, ${this.cespugli.length} cespugli, ` +
      `${this._rocce.length} rocce`
    );
  }

  // ---- Heightmap -----------------------------------------------

  /** Genera una griglia NxN di altezze con somme di sinusoidi (nessuna libreria). */
  _generaHeightmap(N) {
    const h    = new Float32Array(N * N);
    const max  = MAPPA.ALTEZZA_COLLINA_MAX;
    // Onde a frequenze diverse → colline organiche (frequenze e fasi dipendono dal seed)
    const r = this._rng(this._seed + 1);
    const onde = [
      { fx: 0.018, fz: 0.022, amp: 1.0  },
      { fx: 0.040, fz: 0.035, amp: 0.45 },
      { fx: 0.070, fz: 0.080, amp: 0.20 },
      { fx: 0.012, fz: 0.009, amp: 0.60 },
      { fx: 0.055, fz: 0.062, amp: 0.15 },
    ].map(o => ({
      fx: o.fx * (0.75 + r() * 0.5), fz: o.fz * (0.75 + r() * 0.5),
      amp: o.amp, ph: r() * Math.PI * 2,
    }));
    const L = MAPPA.LARGHEZZA;
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const wx = (ix / (N - 1)) * L - METÀ;
        const wz = (iz / (N - 1)) * L - METÀ;
        let val = 0;
        for (const o of onde)
          val += Math.sin(wx * o.fx + o.ph) * Math.cos(wz * o.fz + o.ph * 0.7) * o.amp;
        // Normalizza a 0..1 (val range ≈ -2.4..2.4)
        val = (val + 2.4) / 4.8;
        // Flatten zona centrale spawn (raggio ~10u)
        const d2 = wx * wx + wz * wz;
        const fade = Math.min(1, Math.max(0, (d2 - 60) / 140));
        h[iz * N + ix] = val * fade * max;
      }
    }
    return h;
  }

  /** Campiona l'altezza del terreno in coordinate mondo. */
  altezzaIn(wx, wz) {
    const N  = this._hRes;
    const L  = MAPPA.LARGHEZZA;
    const u  = Math.min(N - 2, Math.max(0, Math.floor(((wx + METÀ) / L) * (N - 1))));
    const v  = Math.min(N - 2, Math.max(0, Math.floor(((wz + METÀ) / L) * (N - 1))));
    const fu = ((wx + METÀ) / L) * (N - 1) - u;
    const fv = ((wz + METÀ) / L) * (N - 1) - v;
    const h  = this._hmapH;
    return (
      h[ v      * N + u     ] * (1 - fu) * (1 - fv) +
      h[ v      * N + u + 1 ] *      fu  * (1 - fv) +
      h[(v + 1) * N + u     ] * (1 - fu) *      fv  +
      h[(v + 1) * N + u + 1 ] *      fu  *      fv
    );
  }

  /** Flag {grano, nebbia, ombra} delle zone occulte su (x,z). */
  zoneIn(x, z) { return this.zone.in(x, z); }

  /** true se (x,z) è dentro una pozzanghera. */
  inPozzanghera(x, z) { return this.pozzanghere?.contiene(x, z) ?? false; }

  // ---- Aggiornamento frame -----------------------------------

  aggiorna(delta, cameraPosizione) {
    // Alberi: anima caduta, rimuovi spariti
    for (let i = this.alberi.length - 1; i >= 0; i--) {
      const a = this.alberi[i];
      if (a.aggiorna(delta) !== 'rimosso') continue;
      this.scena.remove(a.gruppo);
      a.gruppo.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      this.alberi.splice(i, 1);
    }

    this.zoneVisuali?.aggiorna(delta);

    // Stelle: seguono la camera (sembrano infinitamente lontane)
    if (cameraPosizione) this.atmosfera.aggiornaStelle(cameraPosizione);

    // Pioggia: fai cadere le gocce e segui la camera
    if (this._pioggia && cameraPosizione) {
      this._aggiornaPioggia(delta, cameraPosizione);
    }
  }

}

// Metodi spostati in MapAiuti.js (file sotto 200 righe)
Object.defineProperties(Map.prototype, Object.getOwnPropertyDescriptors(MapAiuti));

// Metodi spostati in MapCostruzione.js (file sotto 200 righe)
Object.defineProperties(Map.prototype, Object.getOwnPropertyDescriptors(MapCostruzione));
