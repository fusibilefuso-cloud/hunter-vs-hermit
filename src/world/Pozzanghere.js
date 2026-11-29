// ============================================================
// Pozzanghere.js — Pozze d'acqua sul terreno
//   • dischi lucidi appoggiati al suolo (solo su terreno quasi piano)
//   • contiene(x,z): usato da Player per rallentare e far rumore
// ============================================================

import { SETTINGS } from '../settings.js';

const { MAPPA } = SETTINGS;
const CFG = MAPPA.POZZANGHERE;
const METÀ = MAPPA.LARGHEZZA / 2;

export class Pozzanghere {
  constructor(mappa, rng) {
    this.pozze = [];   // { x, z, r }
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0d1a26, roughness: 0.08, metalness: 0.6,
      transparent: true, opacity: 0.85,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });

    for (let i = 0, n = 0; i < CFG.NUM * 40 && n < CFG.NUM; i++) {
      const r = CFG.RAGGIO_MIN + rng() * (CFG.RAGGIO_MAX - CFG.RAGGIO_MIN);
      const lim = METÀ - MAPPA.SPESSORE_BORDO - 5;
      const x = (rng() * 2 - 1) * lim, z = (rng() * 2 - 1) * lim;
      if (Math.abs(x) < 6 && Math.abs(z) < 6) continue;            // zona spawn
      if (n % 2 === 0 && mappa.sentieri.distanza(x, z) > 2.5) continue; // metà sui sentieri
      if (mappa._troppoVicino(x, z, r + 0.2)) continue;             // niente sopra i tronchi
      // Solo terreno piano: il disco non deve affondare nella collina
      const h = [[r, 0], [-r, 0], [0, r], [0, -r]].map(([dx, dz]) => mappa.altezzaIn(x + dx, z + dz));
      const y = mappa.altezzaIn(x, z);
      if (Math.max(...h, y) - Math.min(...h, y) > 0.12) continue;
      if (this.pozze.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + 1)) continue;

      const geo = new THREE.CircleGeometry(r, 20);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, Math.max(...h, y) + 0.04, z);
      m.scale.set(1, 1, 0.75 + rng() * 0.25);   // forma ovale (solo visiva)
      m.receiveShadow = true;
      mappa.scena.add(m);
      this.pozze.push({ x, z, r });
      n++;
    }
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Pozzanghere: ${this.pozze.length}`);
  }

  contiene(x, z) {
    for (const p of this.pozze) {
      const dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < p.r * p.r) return true;
    }
    return false;
  }
}
