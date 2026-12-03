// ============================================================
// Neve.js — Neve che cade attorno alla camera (impostazione «Neve»)
// Fiocchi = Points in una scatola centrata sulla camera: cadono, ondeggiano e,
// uscendo dalla scatola, rientrano dal lato opposto (nessuna ricreazione).
// Sono soggetti alla nebbia, quindi in lontananza svaniscono.
// ============================================================

import { SETTINGS } from '../settings.js';

const N = SETTINGS.MAPPA.NEVE;

export class Neve {
  constructor(scena) {
    this.scena = scena;
    this._t = 0;
    this._pos = new Float32Array(N.NUM * 3);
    this._fase = new Float32Array(N.NUM);   // sfasamento dell'ondeggiamento di ogni fiocco
    for (let i = 0; i < N.NUM; i++) {
      this._pos[i * 3]     = (Math.random() - 0.5) * N.SCATOLA;
      this._pos[i * 3 + 1] = Math.random() * N.ALTEZZA;
      this._pos[i * 3 + 2] = (Math.random() - 0.5) * N.SCATOLA;
      this._fase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._pos, 3));
    this.punti = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffffff, size: N.DIMENSIONE, sizeAttenuation: true,
      transparent: true, opacity: 0.85, depthWrite: false,
    }));
    this.punti.frustumCulled = false;
    scena.add(this.punti);
  }

  /** @param {{x:number,y:number,z:number}} cam posizione della camera attiva */
  aggiorna(delta, cam) {
    this._t += delta;
    const p = this._pos, mezza = N.SCATOLA / 2;
    for (let i = 0; i < N.NUM; i++) {
      const k = i * 3, f = this._fase[i];
      p[k]     += Math.sin(this._t * 0.8 + f) * N.DERIVA * delta;
      p[k + 2] += Math.cos(this._t * 0.6 + f) * N.DERIVA * delta;
      p[k + 1] -= N.VELOCITA * (0.7 + 0.6 * ((f * 7) % 1)) * delta;
      // Rientro dal lato opposto relativo alla camera (scatola che la segue)
      p[k]     = cam.x + ((p[k] - cam.x + mezza) % N.SCATOLA + N.SCATOLA) % N.SCATOLA - mezza;
      p[k + 2] = cam.z + ((p[k + 2] - cam.z + mezza) % N.SCATOLA + N.SCATOLA) % N.SCATOLA - mezza;
      if (p[k + 1] < cam.y - 6) p[k + 1] += N.ALTEZZA;
      else if (p[k + 1] > cam.y - 6 + N.ALTEZZA) p[k + 1] -= N.ALTEZZA;
    }
    this.punti.geometry.attributes.position.needsUpdate = true;
  }

  distruggi() {
    this.scena.remove(this.punti);
    this.punti.geometry.dispose();
    this.punti.material.dispose();
  }
}
