// ============================================================
// BigTree.js — Albero grande, indistruttibile
// Alto ~8-10u, tronco largo, sempre in piedi.
// ============================================================

export class BigTree {
  constructor(x, z, scala = 1) {
    this.gruppo = new THREE.Group();

    // Dimensioni (~4x albero piccolo in volume)
    const altTronco   = (4.0 + Math.random() * 1.5) * scala;
    const altChioma   = (5.5 + Math.random() * 1.5) * scala;
    const raggioTronco = (0.55 + Math.random() * 0.2) * scala;
    const raggioChioma = (2.8 + Math.random() * 0.6) * scala;

    this.altezzaTronco  = altTronco;
    this.altezzaChioma  = altChioma;
    this.raggioTronco   = raggioTronco;
    this.raggioChioma   = raggioChioma;
    this.baseChioma     = altTronco - 0.6;
    this.raggioCollisione = raggioTronco;

    // Tronco scuro e massiccio
    const matTronco = new THREE.MeshStandardMaterial({
      color: 0x3d2510, roughness: 1.0, flatShading: true,
    });
    const tronco = new THREE.Mesh(
      new THREE.CylinderGeometry(raggioTronco * 0.65, raggioTronco, altTronco, 8),
      matTronco,
    );
    tronco.position.y = altTronco / 2;
    tronco.castShadow = true;
    tronco.receiveShadow = true;

    // Chioma principale (cono grande)
    const matChioma = new THREE.MeshStandardMaterial({
      color: 0x1a4010, roughness: 0.9, flatShading: true,
    });
    const chioma = new THREE.Mesh(
      new THREE.ConeGeometry(raggioChioma, altChioma, 8),
      matChioma,
    );
    chioma.position.y = this.baseChioma + altChioma / 2;
    chioma.castShadow = true;

    // Secondo strato chioma (più scuro, sfalsato)
    const chioma2 = new THREE.Mesh(
      new THREE.ConeGeometry(raggioChioma * 0.7, altChioma * 0.65, 7),
      new THREE.MeshStandardMaterial({ color: 0x142e0a, roughness: 0.95, flatShading: true }),
    );
    chioma2.position.y = this.baseChioma + altChioma * 0.55;
    chioma2.castShadow = true;

    this.gruppo.add(tronco, chioma, chioma2);
    this.gruppo.position.set(x, 0, z);
    this.gruppo.rotation.y = Math.random() * Math.PI * 2;

    this.meshTronco = tronco;
    this.meshChioma = chioma;
    tronco.userData.albero = this;

    this.stato = 'in_piedi';   // sempre, non abbattibile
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

  // Non abbattibile: ignora colpi
  colpisci() { return false; }

  // Nessuna animazione: restituisce stato invariato
  aggiorna(_delta) { return this.stato; }
}
