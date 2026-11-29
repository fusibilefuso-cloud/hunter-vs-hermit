// ============================================================
// TrapMeshes.js — Geometrie e mesh delle trappole (mina, bomba albero)
// ============================================================

import { SETTINGS } from '../settings.js';

const H  = SETTINGS.HERMIT;
const LT = H.LAYER_TRAPPOLE;

let _risorse = null;
function risorse() {
  if (_risorse) return _risorse;
  _risorse = {
    geoMina: new THREE.CylinderGeometry(H.MINA.RAGGIO_MESH, H.MINA.RAGGIO_MESH, H.MINA.ALTEZZA, 16),
    matMina: new THREE.MeshStandardMaterial({
      color: 0x2a2a2a, roughness: 0.6, metalness: 0.8, emissive: 0xff6600, emissiveIntensity: 0.18,
    }),
    geoBomba: new THREE.CylinderGeometry(0.14, 0.14, 0.28, 10),
    matBomba: new THREE.MeshStandardMaterial({
      color: 0x5c3a1e, roughness: 0.9, emissive: 0xff4400, emissiveIntensity: 0.6,
    }),
    geoFascia: new THREE.CylinderGeometry(0.155, 0.155, 0.06, 10),
    matFascia: new THREE.MeshStandardMaterial({
      color: 0xff5500, roughness: 0.5, emissive: 0xff5500, emissiveIntensity: 0.9,
    }),
    geoAnello: new THREE.TorusGeometry(H.TAGLIOLA.RAGGIO_MESH, 0.05, 6, 14).rotateX(Math.PI / 2),
    geoMorso:  new THREE.BoxGeometry(H.TAGLIOLA.RAGGIO_MESH * 2, 0.03, 0.06),
    matFerro: new THREE.MeshStandardMaterial({
      color: 0x8a8f96, roughness: 0.4, metalness: 0.9, emissive: 0x6677aa, emissiveIntensity: 0.25,
    }),
    // Trappola rinforzata (pietra): più grande e dorata
    matRinforzo: new THREE.MeshStandardMaterial({
      color: 0x6a5a20, roughness: 0.4, metalness: 0.8, emissive: 0xffc020, emissiveIntensity: 0.5,
    }),
  };
  return _risorse;
}

export function creaMeshMina() {
  const r = risorse();
  const mesh = new THREE.Mesh(r.geoMina, r.matMina);
  mesh.layers.set(LT);
  mesh.castShadow = false;
  return mesh;
}

export function creaMeshBomba(raggioTronco) {
  const r = risorse();
  const gruppo = new THREE.Group();
  const corpo = new THREE.Mesh(r.geoBomba, r.matBomba);
  corpo.layers.set(LT);
  const fascia = new THREE.Mesh(r.geoFascia, r.matFascia);
  fascia.layers.set(LT);
  fascia.position.y = 0.08;
  gruppo.add(corpo, fascia);
  gruppo.position.set(0, H.BOMBA_ALBERO.OFFSET_Y, raggioTronco + 0.08);
  gruppo.layers.set(LT);
  return gruppo;
}

export function creaMeshTagliola() {
  const r = risorse();
  const gruppo = new THREE.Group();
  const anello = new THREE.Mesh(r.geoAnello, r.matFerro);
  const morso1 = new THREE.Mesh(r.geoMorso, r.matFerro);
  const morso2 = new THREE.Mesh(r.geoMorso, r.matFerro);
  morso2.rotation.y = Math.PI / 2;
  gruppo.add(anello, morso1, morso2);
  gruppo.traverse(o => o.layers.set(LT));
  return gruppo;
}

// Aspetto "rinforzata": materiale dorato e dimensioni maggiori
export function rinforzaMesh(mesh) {
  const r = risorse();
  mesh.scale.setScalar(H.RINFORZO.MOLT_RAGGIO);
  mesh.traverse(o => { if (o.isMesh) o.material = r.matRinforzo; });
}
