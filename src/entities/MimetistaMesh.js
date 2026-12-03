// ============================================================
// MimetistaMesh.js — Sagome del Mimetista (cespuglio, roccia, ceppo) + bagliore degli hoken
// Il "particolare che lo tradisce": con hoken in mano dalla sagoma trapela un bagliore blu
// pulsante (come le gemme degli hoken), più grande con più hoken. Senza hoken: nessun indizio.
// ============================================================

const BLU = 0x4ad0ff;

const mat = (colore, extra = {}) => new THREE.MeshStandardMaterial({ color: colore, roughness: 0.95, ...extra });

function corpo(tipo) {
  const g = new THREE.Group();
  if (tipo === 'roccia') {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), mat(0x6e6c66));
    r.scale.set(1, 0.75, 0.9); r.position.y = 0.4;
    g.add(r);
  } else if (tipo === 'ceppo') {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.8, 8), mat(0x4a3220));
    c.position.y = 0.4;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 8), mat(0x8a6a44));
    t.position.y = 0.81;
    g.add(c, t);
  } else {   // cespuglio
    const verde = [0x2f5a2a, 0x3a6a30, 0x284c24];
    [[0, 0.5, 0, 0.55], [0.4, 0.4, 0.2, 0.4], [-0.35, 0.38, -0.2, 0.42]].forEach(([x, y, z, r], i) => {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(verde[i]));
      b.position.set(x, y, z);
      g.add(b);
    });
  }
  return g;
}

/** Crea la sagoma nella scena (in piedi sul terreno, origine ai piedi) */
export function creaPropMimetico(scena, tipo) {
  const g = corpo(tipo);
  const nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: BLU }));
  nucleo.position.y = 0.55;
  const alone = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8),
    new THREE.MeshBasicMaterial({ color: BLU, transparent: true, opacity: 0.25, depthWrite: false }));
  alone.position.y = 0.55;
  g.add(nucleo, alone);
  g.userData = { nucleo, alone, tipo };
  scena.add(g);
  return g;
}

/** Posizione e bagliore (n = hoken in mano; 0 = nessun bagliore) */
export function aggiornaProp(g, x, y, z, hoken, t) {
  g.position.set(x, y, z);
  const { nucleo, alone } = g.userData;
  nucleo.visible = alone.visible = hoken > 0;
  if (hoken <= 0) return;
  nucleo.scale.setScalar(1 + 0.35 * Math.sin(t * 6));
  alone.scale.setScalar(0.45 + 0.15 * hoken + 0.08 * Math.sin(t * 6));
  alone.material.opacity = 0.18 + 0.1 * Math.sin(t * 6);
}

export function rimuoviProp(scena, g) {
  scena.remove(g);
  g.userData.nucleo?.material.dispose();
  g.userData.alone?.material.dispose();
}
