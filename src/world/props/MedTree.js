// ============================================================
// MedTree.js — Albero medio, indistruttibile
// Alto e stretto, circa 2x albero piccolo. Non abbattibile.
// ============================================================

export class MedTree {
  constructor(x, z, scala = 1) {
    this.gruppo = new THREE.Group();

    const altTronco    = (3.0 + Math.random() * 1.0) * scala;
    const altChioma    = (4.0 + Math.random() * 1.0) * scala;
    const raggioTronco = (0.28 + Math.random() * 0.1) * scala;
    const raggioChioma = (1.5 + Math.random() * 0.4) * scala;

    this.altezzaTronco   = altTronco;
    this.altezzaChioma   = altChioma;
    this.raggioTronco    = raggioTronco;
    this.raggioChioma    = raggioChioma;
    this.baseChioma      = altTronco - 0.4;
    this.raggioCollisione = raggioTronco;

    const matTronco = new THREE.MeshStandardMaterial({
      color: 0x4a2d14, roughness: 1.0, flatShading: true,
    });
    const tronco = new THREE.Mesh(
      new THREE.CylinderGeometry(raggioTronco * 0.7, raggioTronco, altTronco, 7),
      matTronco,
    );
    tronco.position.y = altTronco / 2;
    tronco.castShadow = true;

    // Chioma slanciata (cono stretto e alto)
    const matChioma = new THREE.MeshStandardMaterial({
      color: 0x245c18, roughness: 0.9, flatShading: true,
    });
    const chioma = new THREE.Mesh(
      new THREE.ConeGeometry(raggioChioma, altChioma, 7),
      matChioma,
    );
    chioma.position.y = this.baseChioma + altChioma / 2;
    chioma.castShadow = true;

    this.gruppo.add(tronco, chioma);
    this.gruppo.position.set(x, 0, z);
    this.gruppo.rotation.y = Math.random() * Math.PI * 2;

    this.meshTronco = tronco;
    this.meshChioma = chioma;
    tronco.userData.albero = this;

    this.stato = 'in_piedi';
  }

  get inPiedi() { return true; }

  aggiungiAScena(scena) { scena.add(this.gruppo); }

  // Vero se il punto (coordinate mondo) è dentro tronco o chioma (test frecce)
  contienePunto(x, y, z) {
    if (y < 0) return false;
    const p  = this.gruppo.position;
    const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (y <= this.altezzaTronco && d2 <= this.raggioTronco ** 2) return true;
    const h = y - this.baseChioma;
    if (h < 0 || h > this.altezzaChioma) return false;
    const r = this.raggioChioma * (1 - h / this.altezzaChioma);
    return d2 <= r * r;
  }

  colpisci() { return false; }

  aggiorna(_delta) { return this.stato; }
}
