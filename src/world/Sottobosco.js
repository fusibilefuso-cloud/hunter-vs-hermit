// ============================================================
// Sottobosco.js — fogliame sul pavimento del bosco (solo visivo)
// Tre InstancedMesh: ciuffi d'erba/felci, foglie cadute, macchie di muschio.
// Meno fitto lungo i sentieri (terra battuta).
// ============================================================

import { SETTINGS } from '../settings.js';

const { MAPPA } = SETTINGS;
const METÀ = MAPPA.LARGHEZZA / 2;

const TAVOLOZZA_ERBA  = [0x1f3a14, 0x274a18, 0x1a3010, 0x32511c];
const TAVOLOZZA_FOGLIE = [0x5a3a14, 0x7a4a18, 0x4a2c10, 0x6b5a1c, 0x3d2a12];
const TAVOLOZZA_MUSCHIO = [0x1c3a1a, 0x254a22, 0x16301a];

export class Sottobosco {
  constructor(scena, mappa, rng) {
    const S = MAPPA.SOTTOBOSCO;
    this.mesh = [
      this._crea(scena, mappa, rng, this._geoCiuffo(), S.CIUFFI, TAVOLOZZA_ERBA, 0.7, 1.5, false),
      this._crea(scena, mappa, rng, new THREE.CircleGeometry(0.3, 5), S.FOGLIE, TAVOLOZZA_FOGLIE, 0.6, 1.4, true),
      this._crea(scena, mappa, rng, new THREE.CircleGeometry(1.0, 7), S.MUSCHIO, TAVOLOZZA_MUSCHIO, 0.8, 2.2, true),
    ];
  }

  /** Ciuffo: tre lame incrociate (coni stretti). */
  _geoCiuffo() {
    const geos = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.ConeGeometry(0.09, 0.55, 3);
      g.translate(0, 0.27, 0);
      g.rotateZ((i - 1) * 0.35);
      g.rotateY(i * 1.05);
      geos.push(g);
    }
    // unione manuale (niente BufferGeometryUtils)
    const pos = [], idx = [];
    let off = 0;
    for (const g of geos) {
      const p = g.attributes.position, ind = g.index;
      for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
      for (let i = 0; i < ind.count; i++) idx.push(ind.getX(i) + off);
      off += p.count;
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    m.setIndex(idx);
    m.computeVertexNormals();
    return m;
  }

  _crea(scena, mappa, rng, geo, num, tavolozza, scMin, scMax, piatto) {
    if (piatto) geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      roughness: 1, metalness: 0, side: THREE.DoubleSide,
    });
    const im = new THREE.InstancedMesh(geo, mat, num);
    const m = new THREE.Object3D();
    const c = new THREE.Color();
    let n = 0;
    const meta = MAPPA.LARGHEZZA_SENTIERO / 2;
    for (let i = 0; i < num; i++) {
      const x = (rng() - 0.5) * (MAPPA.LARGHEZZA - 2);
      const z = (rng() - 0.5) * (MAPPA.PROFONDITA - 2);
      // sui sentieri solo qualche foglia
      if (mappa.sentieri.distanza(x, z) < meta && rng() < 0.85) continue;
      const sc = scMin + rng() * (scMax - scMin);
      const y = mappa.altezzaIn(x, z) + (piatto ? 0.02 + rng() * 0.01 : 0);
      m.position.set(x, y, z);
      m.rotation.set(0, rng() * Math.PI * 2, 0);
      m.scale.set(sc, piatto ? 1 : sc * (0.8 + rng() * 0.6), sc);
      m.updateMatrix();
      im.setMatrixAt(n, m.matrix);
      c.setHex(tavolozza[Math.floor(rng() * tavolozza.length)]);
      im.setColorAt(n, c);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.receiveShadow = true;
    im.frustumCulled = false;
    scena.add(im);
    return im;
  }
}
