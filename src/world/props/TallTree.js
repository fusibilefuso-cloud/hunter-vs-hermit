// ============================================================
// TallTree.js — Albero altissimo marrone, indistruttibile
// ============================================================

import { Tree } from './Tree.js';

export class TallTree extends Tree {
  constructor(x, z, scala = 1) {
    super(x, z, scala, {
      alt: 4.5, spess: 1.5, chioma: 0.9, altChioma: 2.0,
      coloreTronco: 0x4a2c14, coloreChioma: 0x6b4a2a,
      indistruttibile: true,
    });
  }
}
