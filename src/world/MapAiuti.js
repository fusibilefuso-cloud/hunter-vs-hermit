// MapAiuti.js — aggiornamento pioggia e helper (distanze, rng)
// Mixin agganciato al prototype di Map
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

const { MAPPA } = SETTINGS;
const METÀ = MAPPA.LARGHEZZA / 2;


export const MapAiuti = {
  _aggiornaPioggia(delta, cam) {
    const pos   = this._pioggiaPosArr;
    const N     = this._pioggiaN;
    const { VELOCITA: SPEED, AREA, ALTEZZA: H } = MAPPA.PIOGGIA;

    // Aggiorna posizioni Y
    for (let i = 0; i < N; i++) {
      pos[i * 3 + 1] -= SPEED * delta;
      if (pos[i * 3 + 1] < 0) {
        // reset in cima a posizione casuale
        pos[i * 3    ] = (Math.random() - 0.5) * AREA;   // coordinate locali: il gruppo segue già la camera
        pos[i * 3 + 1] = H + Math.random() * 4;
        pos[i * 3 + 2] = (Math.random() - 0.5) * AREA;
      }
    }
    this._pioggia.geometry.attributes.position.needsUpdate = true;

    // Sposta il gruppo pioggia con la camera (solo X/Z)
    this._pioggia.position.set(cam.x, cam.y - 1.8, cam.z);
  },


  // ---- Helpers -----------------------------------------------

  _troppoVicino(x, z, dMin) {
    return this.alberi.some(a => {
      const p  = a.gruppo.position;
      const dx = p.x - x, dz = p.z - z;
      const r  = a.raggioCollisione ?? 0.5;
      return Math.sqrt(dx * dx + dz * dz) < dMin + r;
    });
  },


  _troppoVicinoCespuglio(x, z, dMin) {
    return this.cespugli.some(c => {
      const p  = c.gruppo.position;
      const dx = p.x - x, dz = p.z - z;
      return Math.sqrt(dx * dx + dz * dz) < dMin;
    });
  },


  // PRNG mulberry32 con seed
  _rng(seed) {
    let s = seed;
    return () => {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
};
