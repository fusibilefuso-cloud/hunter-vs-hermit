// ============================================================
// WeaponModels.js — Modelli low-poly di arco e accetta (vista FPS)
// Solo geometrie built-in. Assi locali: -Z avanti, +Y su.
// ============================================================

// Materiale con leggera emissione: la scena notturna è molto scura
function materiale(colore, opz = {}) {
  return new THREE.MeshStandardMaterial({
    color: colore, roughness: 0.8, flatShading: true,
    emissive: colore, emissiveIntensity: 0.22, ...opz,
  });
}

/**
 * Arco: flettenti ad arco sul piano YZ, corda dietro, freccia incoccata.
 * L'origine del gruppo è il centro del cerchio dei flettenti.
 * @returns {{ gruppo, corda, freccia, punte:[Vector3,Vector3], zCorda, impugnatura }}
 */
export function creaArco() {
  const gruppo = new THREE.Group();
  const R = 0.5, ARCO = 2.0; // raggio e ampiezza (rad) dei flettenti

  const legno = materiale(0x7a4a24);
  const flettenti = new THREE.Mesh(
    new THREE.TorusGeometry(R, 0.016, 5, 24, ARCO).rotateZ(-ARCO / 2).rotateY(Math.PI / 2),
    legno,
  );
  const impugnatura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.14, 6),
    materiale(0x3a2414),
  );
  impugnatura.position.set(0, 0, -R);
  gruppo.add(impugnatura, flettenti);

  // Punte dei flettenti: (0, ±R sin a, -R cos a)
  const a = ARCO / 2;
  const punte = [
    new THREE.Vector3(0,  R * Math.sin(a), -R * Math.cos(a)),
    new THREE.Vector3(0, -R * Math.sin(a), -R * Math.cos(a)),
  ];
  const zCorda = punte[0].z;

  // Corda: linea a 3 punti (punta alta, cocca, punta bassa), aggiornata in animazione
  const geoCorda = new THREE.BufferGeometry().setFromPoints([punte[0], new THREE.Vector3(0, 0, zCorda), punte[1]]);
  const corda = new THREE.Line(geoCorda, new THREE.LineBasicMaterial({ color: 0xd8d0b8 }));
  gruppo.add(corda);

  // Freccia incoccata: origine sulla cocca, punta verso -Z
  const freccia = new THREE.Group();
  const asta = new THREE.Mesh(
    new THREE.CylinderGeometry(0.008, 0.008, 0.75, 5).rotateX(Math.PI / 2).translate(0, 0, -0.375),
    materiale(0xb08850),
  );
  const punta = new THREE.Mesh(
    new THREE.ConeGeometry(0.02, 0.08, 5).rotateX(-Math.PI / 2).translate(0, 0, -0.79),
    materiale(0x9aa0a6, { metalness: 0.6, roughness: 0.4 }),
  );
  const penna = new THREE.Mesh(
    new THREE.PlaneGeometry(0.05, 0.1).rotateX(Math.PI / 2).translate(0, 0, -0.07),
    materiale(0xd8d0c0, { side: THREE.DoubleSide }),
  );
  const penna2 = penna.clone();
  penna2.rotation.z = Math.PI / 2;
  freccia.add(asta, punta, penna, penna2);
  freccia.position.set(0.012, 0, zCorda); // appoggiata a lato dell'impugnatura
  gruppo.add(freccia);

  return { gruppo, corda, freccia, punte, zCorda, impugnatura };
}

/**
 * Accetta: manico lungo +Y con origine nella mano, testa in alto.
 * Il filo (lama) è una mesh separata per poterne cambiare il colore.
 * @returns {{ gruppo, filo, impugnatura }}
 */
export function creaAccetta() {
  const gruppo = new THREE.Group();
  const L = 0.55;

  const impugnatura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.022, L, 6).translate(0, L / 2, 0),
    materiale(0x6b4423),
  );
  gruppo.add(impugnatura);

  // Testa: profilo estruso (occhio attorno al manico + lama che si allarga in avanti)
  const s = new THREE.Shape();
  s.moveTo(0.03, 0.035);
  s.lineTo(-0.03, 0.03);
  s.lineTo(-0.03, -0.03);
  s.lineTo(0.03, -0.035);
  s.lineTo(0.13, -0.075);
  s.quadraticCurveTo(0.16, 0, 0.13, 0.075);
  s.lineTo(0.03, 0.035);
  const geoTesta = new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false })
    .translate(0, 0, -0.0125)
    .rotateY(Math.PI / 2); // la lama punta verso -Z (avanti)
  const testa = new THREE.Mesh(geoTesta, materiale(0x50555a, { metalness: 0.5, roughness: 0.5 }));
  testa.position.y = L - 0.06;
  gruppo.add(testa);

  // Filo: sottile striscia lucida sul bordo della lama
  const filo = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.14, 0.012),
    materiale(0xe8eef2, { metalness: 0.8, roughness: 0.2, emissiveIntensity: 0.35 }),
  );
  filo.position.set(0, L - 0.06, -0.15);
  gruppo.add(filo);

  return { gruppo, filo, impugnatura };
}
