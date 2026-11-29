// ============================================================
// Tree.js — Albero low-poly (tronco + chioma), abbattibile
// Stati: 'in_piedi' → 'cade' → 'affonda' → 'rimosso'
// ============================================================

import { SETTINGS } from '../../settings.js';

const { ALBERO } = SETTINGS;
const _SU = new THREE.Vector3(0, 1, 0);

export class Tree {
  // opz: varianti (proporzioni, colori, colpi necessari, indistruttibile)
  constructor(x, z, scala = 1, opz = {}) {
    const o = {
      alt: 1, spess: 1, chioma: 1, altChioma: 1,
      coloreTronco: 0x5c3a1e, coloreChioma: 0x2d5e1e,
      colpi: ALBERO.COLPI_ABBATTIMENTO, indistruttibile: false, ...opz,
    };
    this.gruppo = new THREE.Group();
    this.colpiMax = o.colpi;
    this.indistruttibile = false; // per ora tutti gli alberi sono abbattibili

    this.altezzaTronco = 1.8 * scala * o.alt;
    this.altezzaChioma = 3.0 * scala * o.altChioma;
    this.raggioTronco  = 0.18 * scala * o.spess;
    this.raggioChioma  = 1.1 * scala * o.chioma;
    this.baseChioma    = this.altezzaTronco - 0.3;

    const tronco = new THREE.Mesh(
      new THREE.CylinderGeometry(this.raggioTronco * 0.7, this.raggioTronco, this.altezzaTronco, 7),
      new THREE.MeshStandardMaterial({ color: o.coloreTronco, roughness: 1.0, flatShading: true })
    );
    tronco.position.y = this.altezzaTronco / 2;
    tronco.castShadow = true;

    const chioma = new THREE.Mesh(
      new THREE.ConeGeometry(this.raggioChioma, this.altezzaChioma, 7),
      new THREE.MeshStandardMaterial({ color: o.coloreChioma, roughness: 0.9, flatShading: true })
    );
    chioma.position.y = this.baseChioma + this.altezzaChioma / 2;
    chioma.castShadow = true;

    this.gruppo.add(tronco, chioma);
    this.gruppo.position.set(x, 0, z);
    this.gruppo.rotation.y = Math.random() * Math.PI * 2;

    // Riferimenti usati da CollisionSystem e CombatSystem
    this.meshTronco = tronco;
    this.meshChioma = chioma;
    this.raggioCollisione = this.raggioTronco;
    tronco.userData.albero = this;

    this.stato   = 'in_piedi';
    this.colpi   = 0;
    this._t      = 0;
    this._tremito = 0;
    this._qBase  = this.gruppo.quaternion.clone();
    this._qCaduta = new THREE.Quaternion();
    this._asse   = new THREE.Vector3();
  }

  get inPiedi() { return this.stato === 'in_piedi'; }

  aggiungiAScena(scena) {
    scena.add(this.gruppo);
  }

  // Vero se il punto (coordinate mondo) è dentro tronco o chioma
  contienePunto(x, y, z) {
    if (!this.inPiedi || y < 0) return false;
    const p  = this.gruppo.position;
    const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
    if (y <= this.altezzaTronco && d2 <= this.raggioTronco ** 2) return true;
    const h = y - this.baseChioma;
    if (h < 0 || h > this.altezzaChioma) return false;
    const r = this.raggioChioma * (1 - h / this.altezzaChioma);
    return d2 <= r * r;
  }

  /**
   * Colpo d'accetta. Restituisce true se l'albero inizia a cadere.
   * @param {THREE.Vector3} direzione — verso cui cade (dal colpitore all'albero)
   */
  colpisci(direzione) {
    if (!this.inPiedi || this.indistruttibile) return false;
    this.colpi++;
    this._tremito = 0.25;
    if (this.colpi < this.colpiMax) return false;

    this.abbatti(direzione);
    return true;
  }

  // Fa cadere l'albero verso `direzione` (colpi, bombe, fuoco)
  abbatti(direzione) {
    if (!this.inPiedi) return false;
    this.stato = 'cade';
    this._t = 0;
    this._asse.set(direzione.z, 0, -direzione.x).normalize(); // SU × direzione
    this.dirCaduta = direzione.clone().setY(0).normalize();
    return true;
  }

  // Progresso della caduta 0..1 (0 se non sta cadendo)
  get avanzamentoCaduta() {
    return this.stato === 'cade' ? Math.min(1, this._t / ALBERO.DURATA_CADUTA) : 0;
  }

  // Lunghezza del fusto + chioma: quanto lontano arriva cadendo
  get lunghezzaCaduta() { return this.altezzaTronco + this.altezzaChioma * 0.8; }

  // Animazione: tremito, caduta e sprofondamento. Restituisce lo stato.
  aggiorna(delta) {
    if (this.stato === 'in_piedi') {
      if (this._tremito > 0) {
        this._tremito = Math.max(0, this._tremito - delta);
        const a = Math.sin(this._tremito * 60) * this._tremito * 0.08;
        this._qCaduta.setFromAxisAngle(_SU, a);
        this.gruppo.quaternion.copy(this._qBase).premultiply(this._qCaduta);
      }
      return this.stato;
    }

    this._t += delta;
    if (this.stato === 'cade') {
      const k = Math.min(1, this._t / ALBERO.DURATA_CADUTA);
      this._qCaduta.setFromAxisAngle(this._asse, (Math.PI / 2) * k * k); // accelera cadendo
      this.gruppo.quaternion.copy(this._qBase).premultiply(this._qCaduta);
      if (k >= 1) { this.stato = 'affonda'; this._t = 0; }
    } else if (this.stato === 'affonda') {
      const k = Math.min(1, this._t / ALBERO.DURATA_AFFONDA);
      this.gruppo.position.y = -this.raggioChioma * 1.2 * k;
      if (k >= 1) this.stato = 'rimosso';
    }
    return this.stato;
  }
}
