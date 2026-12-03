// ============================================================
// ZoneOcculte.js — Zone che rendono più difficile trovare il nemico (LOGICA PURA, niente THREE)
//   grano  : spighe alte. Accovacciati dentro = invisibili e silenziosi (anche muovendosi)
//   nebbia : banco di nebbia, la visione dell'IA cala
//   ombra  : zona buia, la visione dell'IA cala
// Posizioni casuali dal seed della mappa; evita spawn e centro.
// ============================================================

import { SETTINGS } from '../settings.js';

const Z = SETTINGS.MAPPA.ZONE;
const TIPI = ['grano', 'nebbia', 'ombra'];
const LIBERI = [[-15, -15], [15, 15]];   // spawn Hunter / Hermit

export class ZoneOcculte {
  /** @param {number} lato larghezza mappa @param {() => number} rng */
  constructor(lato, rng) {
    this.zone = [];   // { tipo, x, z, r }
    const meta = lato / 2 - 12;
    for (const tipo of TIPI) {
      const c = Z[tipo.toUpperCase()];
      let tentativi = 0;
      for (let n = 0; n < c.NUM && tentativi < 400; tentativi++) {
        const r = c.RAGGIO_MIN + rng() * (c.RAGGIO_MAX - c.RAGGIO_MIN);
        const x = (rng() * 2 - 1) * meta, z = (rng() * 2 - 1) * meta;
        if (!this._libera(x, z, r)) continue;
        this.zone.push({ tipo, x, z, r });
        n++;
      }
    }
  }

  _libera(x, z, r) {
    for (const [sx, sz] of LIBERI) if (Math.hypot(x - sx, z - sz) < r + Z.DIST_SPAWN) return false;
    if (Math.hypot(x, z) < r + 6) return false;
    for (const o of this.zone) if (Math.hypot(x - o.x, z - o.z) < (o.r + r) * 0.6) return false;
    return true;
  }

  /** Flag delle zone che contengono (x,z). */
  in(x, z) {
    const f = { grano: false, nebbia: false, ombra: false };
    for (const o of this.zone) {
      if ((x - o.x) ** 2 + (z - o.z) ** 2 < o.r * o.r) f[o.tipo] = true;
    }
    return f;
  }

  /** Campo di grano più vicino entro `entro` unità (per la ricerca dell'IA), escluse le zone in `escluse`. */
  granoVicino(x, z, entro, escluse) {
    let mig = null, dm = entro;
    for (const o of this.zone) {
      if (o.tipo !== 'grano' || escluse?.has(o)) continue;
      const d = Math.hypot(x - o.x, z - o.z);
      if (d < dm) { dm = d; mig = o; }
    }
    return mig;
  }
}
