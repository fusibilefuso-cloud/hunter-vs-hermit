// ============================================================
// MeshCreate.js — Mesh delle trappole create e degli ingredienti a terra
// Tutto sul layer delle trappole (SETTINGS.HERMIT.LAYER_TRAPPOLE): lo vede solo l'Eremita.
// ============================================================

import { SETTINGS } from '../../settings.js';
import { INGREDIENTI } from './Ricette.js';

const LT = SETTINGS.HERMIT.LAYER_TRAPPOLE;
const C = SETTINGS.POTENZIAMENTI.CREAZIONISTA;

const luminoso = (colore, extra = {}) => new THREE.MeshStandardMaterial({
  color: colore, emissive: colore, emissiveIntensity: 0.55, roughness: 0.6, ...extra,
});

const sulLayer = g => { g.traverse(o => o.layers.set(LT)); return g; };

/** Trappola creata, appoggiata a terra (origine ai piedi) */
export function creaMeshCreata(tipo) {
  const g = new THREE.Group();
  switch (tipo) {
    case 'pozza': {
      const d = new THREE.Mesh(new THREE.CircleGeometry(C.POZZA.RAGGIO, 20),
        luminoso(0xffa020, { transparent: true, opacity: 0.6 }));
      d.rotation.x = -Math.PI / 2;
      g.add(d);
      break;
    }
    case 'spore': {
      const gambo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 6), luminoso(0xe8d8ff));
      const cappello = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), luminoso(0xb060ff));
      cappello.position.y = 0.15;
      g.add(gambo, cappello);
      break;
    }
    case 'campanello': {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.26, 8), luminoso(0xe8e4d0));
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), luminoso(0xffffff));
      b.position.y = -0.14;
      g.add(c, b);
      break;
    }
    default: {   // esca: falso mucchio di hoken (gemma azzurra, come i veri)
      const gemma = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), luminoso(0x4ad0ff, { emissiveIntensity: 0.9 }));
      gemma.position.y = 0.3;
      g.add(gemma);
    }
  }
  return sulLayer(g);
}

/** Nube di spore (sfera semitrasparente, materiale proprio per sfumare) */
export function creaNuvola() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xb060ff, transparent: true, opacity: 0.4, depthWrite: false }));
  m.position.y = 0.6;
  m.layers.set(LT);
  return m;
}

/** Ingrediente raccoglibile a terra */
export function creaMeshIngrediente(tipo) {
  const col = INGREDIENTI[tipo].colore;
  const geo = tipo === 'resina' ? new THREE.SphereGeometry(0.2, 8, 6)
    : tipo === 'fungo' ? new THREE.ConeGeometry(0.2, 0.35, 6)
    : tipo === 'osso' ? new THREE.CylinderGeometry(0.07, 0.07, 0.45, 6).rotateZ(Math.PI / 2)
    : new THREE.IcosahedronGeometry(0.18, 0);
  const m = new THREE.Mesh(geo, luminoso(col, { emissiveIntensity: 0.8 }));
  m.scale.setScalar(1.6);
  m.layers.set(LT);
  return m;
}
