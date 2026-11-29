// ============================================================
// VeinTree.js — Albero normale ma indistruttibile, con vene bianche sul tronco
// ============================================================

import { Tree } from './Tree.js';

export class VeinTree extends Tree {
  constructor(x, z, scala = 1) {
    super(x, z, scala, { indistruttibile: true });

    const mat = new THREE.MeshStandardMaterial({
      color: 0xf2f2f2, emissive: 0x444444, roughness: 0.8, flatShading: true,
    });
    const H = this.altezzaTronco;
    const N = 7;
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * Math.PI * 2 + Math.random() * 0.5;
      const lung = H * (0.3 + Math.random() * 0.4);
      const y = H * 0.15 + lung / 2 + Math.random() * (H * 0.85 - lung);
      const r = this.raggioTronco * (1 - 0.3 * (y / H));   // il tronco si assottiglia
      const vena = new THREE.Mesh(new THREE.BoxGeometry(0.04 * scala, lung, 0.07 * scala), mat);
      vena.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      vena.rotation.y = -ang;   // faccia sottile rivolta verso l'esterno
      this.gruppo.add(vena);
    }
  }
}
