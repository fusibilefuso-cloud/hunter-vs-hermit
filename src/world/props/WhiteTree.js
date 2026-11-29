// ============================================================
// WhiteTree.js — Albero bianco e spesso (abbattibile, ma serve fatica)
// ============================================================

import { SETTINGS } from '../../settings.js';
import { Tree } from './Tree.js';

export class WhiteTree extends Tree {
  constructor(x, z, scala = 1) {
    super(x, z, scala, {
      alt: 0.9, spess: 2.6, chioma: 1.35, altChioma: 0.95,
      coloreTronco: 0xe8e8e0, coloreChioma: 0x1f3d22,
      colpi: SETTINGS.ALBERO.COLPI_ALBERO_BIANCO,
    });
    // Solo il tronco resta bianco anche di notte (leggero emissivo)
    this.meshTronco.material.emissive = new THREE.Color(0xffffff);
    this.meshTronco.material.emissiveIntensity = 0.12;
  }
}
