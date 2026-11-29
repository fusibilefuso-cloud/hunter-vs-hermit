// ============================================================
// ProiettiliMesh.js — Mesh dei proiettili: frecce (4 tipi) e accetta lanciata
// L'origine del gruppo è la PUNTA/testa; l'asta si estende verso -Z.
// ============================================================

const LUNGHEZZA = 0.75;

let _r = null;
function risorse() {
  if (_r) return _r;
  const asta  = new THREE.CylinderGeometry(0.012, 0.012, LUNGHEZZA, 5).rotateX(Math.PI / 2);
  asta.translate(0, 0, -LUNGHEZZA / 2 - 0.05);
  const punta = new THREE.ConeGeometry(0.03, 0.1, 5).rotateX(Math.PI / 2);
  punta.translate(0, 0, -0.05);
  const penna = new THREE.PlaneGeometry(0.06, 0.12).rotateX(Math.PI / 2);
  penna.translate(0, 0, -LUNGHEZZA);
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
  _r = {
    asta, punta, penna,
    legno: mat(0xb08850),
    piume: mat(0xd8d0c0, { side: THREE.DoubleSide }),
    // Materiale della punta per ogni tipo di freccia
    punte: {
      normale: mat(0x9aa0a6, { metalness: 0.6, roughness: 0.4 }),
      pietra:  mat(0x55585c, { roughness: 1 }),
      fuoco:   mat(0xff5a10, { emissive: 0xff4400, emissiveIntensity: 1.2 }),
      rumore:  mat(0x6fb4ff, { emissive: 0x3377cc, emissiveIntensity: 0.8 }),
    },
    fiamma: new THREE.SphereGeometry(0.07, 6, 5),
    matFiamma: mat(0xffa030, { emissive: 0xff7a10, emissiveIntensity: 1.5 }),
    // Accetta lanciata
    manico: new THREE.CylinderGeometry(0.025, 0.02, 0.55, 6).translate(0, -0.275, 0),
    testa:  new THREE.BoxGeometry(0.03, 0.2, 0.14).translate(0, -0.02, -0.06),
    matManico: mat(0x6b4423),
    matTesta:  mat(0x8a9096, { metalness: 0.6, roughness: 0.4 }),
  };
  return _r;
}

/**
 * @param {string} tipo — 'normale' | 'pietra' | 'fuoco' | 'rumore' | 'accetta'
 * @returns {{ gruppo: THREE.Group, interno: THREE.Group }} interno = parte che ruota (accetta)
 */
export function creaMeshProiettile(tipo) {
  const r = risorse();
  const gruppo = new THREE.Group();
  const interno = new THREE.Group();
  gruppo.add(interno);

  if (tipo === 'accetta') {
    interno.add(new THREE.Mesh(r.manico, r.matManico), new THREE.Mesh(r.testa, r.matTesta));
    return { gruppo, interno };
  }
  const penna2 = new THREE.Mesh(r.penna, r.piume);
  penna2.rotation.z = Math.PI / 2;
  interno.add(
    new THREE.Mesh(r.asta, r.legno),
    new THREE.Mesh(r.punta, r.punte[tipo] ?? r.punte.normale),
    new THREE.Mesh(r.penna, r.piume),
    penna2,
  );
  if (tipo === 'fuoco') {
    const f = new THREE.Mesh(r.fiamma, r.matFiamma);
    f.position.z = -0.08;
    interno.add(f);
  }
  return { gruppo, interno };
}
