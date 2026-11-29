// ============================================================
// ResourceDrop.js — Risorsa raccoglibile a terra
//
// Tipi: 'legno' | 'pietra' | 'foglia'
// Raccoglibile premendo E entro RAGGIO_RACCOLTA unità
// Ruota lentamente su sé stesso e fluttua leggermente
// ============================================================

export class ResourceDrop {
  constructor(scena, tipo, posizione) {
    this.scena     = scena;
    this.tipo      = tipo;         // 'legno' | 'pietra' | 'foglia'
    this.posizione = posizione.clone();
    this.posizione.y = posizione.y + 0.35;
    this.raccolta  = false;
    this._t        = Math.random() * Math.PI * 2; // fase casuale per fluttuazione

    this._mesh = this._creaMesh();
    this._mesh.position.copy(this.posizione);
    scena.add(this._mesh);
  }

  static RAGGIO_RACCOLTA = 2.2;

  _creaMesh() {
    let geo, mat;
    switch (this.tipo) {
      case 'legno':
        geo = new THREE.CylinderGeometry(0.12, 0.14, 0.45, 6);
        mat = new THREE.MeshStandardMaterial({ color: 0x7a4a1e, roughness: 0.9 });
        break;
      case 'pietra':
        geo = new THREE.DodecahedronGeometry(0.18, 0);
        mat = new THREE.MeshStandardMaterial({ color: 0x8a8880, roughness: 0.95 });
        break;
      case 'foglia':
        geo = new THREE.TetrahedronGeometry(0.16, 0);
        mat = new THREE.MeshStandardMaterial({ color: 0x55c83a, roughness: 0.8 });
        break;
      default:
        geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
        mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    }
    // Visibili anche di notte: più grandi e autoilluminati
    mat.emissive = mat.color.clone();
    mat.emissiveIntensity = 0.45;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(2);
    mesh.castShadow = true;
    return mesh;
  }

  aggiorna(delta) {
    if (this.raccolta) return;
    this._t += delta;
    // Rotazione lenta
    this._mesh.rotation.y += delta * 1.2;
    // Fluttuazione verticale
    this._mesh.position.y = this.posizione.y + Math.sin(this._t * 2.0) * 0.08;
  }

  /** Distanza XZ dal punto dato */
  distanzaDa(pos) {
    const dx = pos.x - this._mesh.position.x;
    const dz = pos.z - this._mesh.position.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  rimuovi() {
    this.raccolta = true;
    this.scena.remove(this._mesh);
    this._mesh.geometry.dispose();
    this._mesh.material.dispose();
  }
}
