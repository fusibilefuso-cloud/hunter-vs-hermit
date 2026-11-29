// ============================================================
// DropManager.js — Gestisce tutti i ResourceDrop in scena
// Usato da CombatSystem per spawnare drop e da Hunter per raccoglierli
// ============================================================

import { ResourceDrop } from '../world/ResourceDrop.js';
import { SETTINGS } from '../settings.js';

const { LOOT } = SETTINGS.MAPPA;

export class DropManager {
  constructor(scena, mappa = null) {
    this.scena = scena;
    this.mappa = mappa;
    this._drops = [];
  }

  /** Sparge foglie e pietre sparse per l'ambiente (deterministico) */
  spargiAmbiente(nFoglie = LOOT.FOGLIE, nPietre = LOOT.PIETRE, nLegno = LOOT.LEGNO) {
    if (!this.mappa) return;
    const L = (this.mappa.larghezza ?? 160) / 2 - 12;
    const P = (this.mappa.profondita ?? 160) / 2 - 12;
    let s = 1234;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const piazza = (tipo, n) => {
      for (let i = 0; i < n; i++) {
        const x = (rnd() * 2 - 1) * L, z = (rnd() * 2 - 1) * P;
        this._spawn(tipo, { x, y: 0, z });
      }
    };
    piazza('foglia', nFoglie);
    piazza('pietra', nPietre);
    piazza('legno', nLegno);   // pezzi d'albero, rari
  }

  /** Spawna drop quando un albero viene abbattuto */
  spawnDaAlbero(posizioneAlbero) {
    // Legno — sempre 1
    this._spawn('legno', posizioneAlbero, { ox: 0, oz: 0 });

    // Foglie — 1 o 2 (casuale)
    const nFoglie = Math.random() < 0.5 ? 2 : 1;
    for (let i = 0; i < nFoglie; i++) {
      this._spawn('foglia', posizioneAlbero, {
        ox: (Math.random() - 0.5) * 2.5,
        oz: (Math.random() - 0.5) * 2.5,
      });
    }

    // Pietra — 30% di probabilità
    if (Math.random() < 0.3) {
      this._spawn('pietra', posizioneAlbero, {
        ox: (Math.random() - 0.5) * 3,
        oz: (Math.random() - 0.5) * 3,
      });
    }
  }

  /** Lancia drop di tipo singolo (es: pietra lanciata che cade) */
  spawnSingolo(tipo, posizione) {
    this._spawn(tipo, posizione, { ox: 0, oz: 0 });
  }

  _spawn(tipo, pos, { ox = 0, oz = 0 } = {}) {
    const p = pos.clone ? pos.clone() : new THREE.Vector3(pos.x, pos.y, pos.z);
    p.x += ox; p.z += oz;
    p.y = this.mappa?.altezzaIn ? this.mappa.altezzaIn(p.x, p.z) : 0; // segue le colline
    const drop = new ResourceDrop(this.scena, tipo, p);
    this._drops.push(drop);
    return drop;
  }

  /** Drop non ancora raccolto più vicino a pos, entro RAGGIO_RACCOLTA */
  dropVicino(pos) {
    let migliore = null;
    let dMin = ResourceDrop.RAGGIO_RACCOLTA;
    for (const d of this._drops) {
      if (d.raccolta) continue;
      const dist = d.distanzaDa(pos);
      if (dist < dMin) { dMin = dist; migliore = d; }
    }
    return migliore;
  }

  /** Rimuove drop dalla scena (raccolta) */
  raccogli(drop) {
    if (!drop || drop.raccolta) return;
    drop.rimuovi();
    const i = this._drops.indexOf(drop);
    if (i >= 0) this._drops.splice(i, 1);
  }

  /** Aggiorna animazioni float+rotate di tutti i drop attivi */
  aggiorna(delta) {
    for (const d of this._drops) {
      if (!d.raccolta) d.aggiorna(delta);
    }
  }

  /** Rimuove tutti i drop dalla scena */
  distruggi() {
    for (const d of this._drops) {
      if (!d.raccolta) d.rimuovi();
    }
    this._drops = [];
  }

  get count() { return this._drops.filter(d => !d.raccolta).length; }
}
