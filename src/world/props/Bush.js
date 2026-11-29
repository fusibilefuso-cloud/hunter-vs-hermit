// ============================================================
// Bush.js — Cespuglio decorativo, nessuna collisione
// Tre varianti di forma, solo layer 0 (visibile a tutti).
// ============================================================

export class Bush {
  /**
   * @param {THREE.Scene} scena
   * @param {number} x
   * @param {number} z
   * @param {number} scala   0.6 .. 1.4
   * @param {number} tipo    0|1|2
   */
  constructor(scena, x, z, scala = 1, tipo = 0, y = 0) {
    const colori = [0x2a5c18, 0x1e4a10, 0x3a6e22, 0x28581c];
    const col = colori[Math.floor(Math.random() * colori.length)];

    const mat = new THREE.MeshStandardMaterial({
      color: col, roughness: 1.0, flatShading: true,
    });

    this.gruppo = new THREE.Group();

    if (tipo === 0) {
      // Globoso: sfera schiacciata
      const geo = new THREE.SphereGeometry(0.6 * scala, 6, 5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.scale.y = 0.6;
      mesh.position.y = 0.36 * scala;
      mesh.castShadow = true;
      this.gruppo.add(mesh);

    } else if (tipo === 1) {
      // Allargato: due sfere affiancate
      for (let i = -1; i <= 1; i += 2) {
        const geo = new THREE.SphereGeometry(0.42 * scala, 5, 4);
        const mesh = new THREE.Mesh(geo, mat.clone());
        mesh.scale.y = 0.65;
        mesh.position.set(i * 0.38 * scala, 0.3 * scala, 0);
        mesh.castShadow = true;
        this.gruppo.add(mesh);
      }

    } else {
      // Cespuglio con strati (cono basso)
      const geo = new THREE.ConeGeometry(0.7 * scala, 0.9 * scala, 7);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.45 * scala;
      mesh.castShadow = true;
      this.gruppo.add(mesh);

      const geo2 = new THREE.SphereGeometry(0.5 * scala, 6, 4);
      const mesh2 = new THREE.Mesh(geo2, mat.clone());
      mesh2.scale.y = 0.6;
      mesh2.position.y = 0.75 * scala;
      this.gruppo.add(mesh2);
    }

    this.gruppo.position.set(x, y, z);
    this.gruppo.rotation.y = Math.random() * Math.PI * 2;
    scena.add(this.gruppo);
  }

  distruggi(scena) {
    scena.remove(this.gruppo);
    this.gruppo.traverse(o => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
  }
}
