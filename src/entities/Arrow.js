// ============================================================
// Arrow.js — Proiettile: freccia (4 tipi) o accetta lanciata
// L'origine del gruppo è la PUNTA; l'asta si estende verso -Z.
// Stati: 'volo' → 'conficcata' (recuperabile) | 'persa'
// ============================================================

import { SETTINGS } from '../settings.js';
import { creaMeshProiettile } from './ProiettiliMesh.js';

const { ARCO, ACCETTA } = SETTINGS.HUNTER;
const PASSO_TEST = 0.1;   // distanza massima tra due test di impatto
const _AVANTI = new THREE.Vector3(0, 0, 1);

export class Arrow {
  /**
   * @param {THREE.Vector3} origine   — punto di partenza (mondo)
   * @param {THREE.Vector3} direzione — normalizzata
   * @param {Object} tiratore         — chi ha scoccato (riceve notifiche)
   * @param {Object} [opz]            — { tipo, potenza (0..1), danno }
   */
  constructor(scena, origine, direzione, tiratore, opz = {}) {
    this.tipo     = opz.tipo ?? 'normale';
    this.potenza  = opz.potenza ?? 1;
    this.danno    = opz.danno ?? ARCO.DANNO;
    this.isAccetta = this.tipo === 'accetta';

    const { gruppo, interno } = creaMeshProiettile(this.tipo);
    this.mesh = gruppo;
    this._interno = interno;
    this.mesh.position.copy(origine);
    scena.add(this.mesh);

    const vel = this.isAccetta
      ? ACCETTA.LANCIO.VELOCITA * (ACCETTA.LANCIO.VEL_MIN + (1 - ACCETTA.LANCIO.VEL_MIN) * this.potenza)
      : ARCO.VELOCITA * (ARCO.VELOCITA_MIN + (1 - ARCO.VELOCITA_MIN) * this.potenza);
    this.gravita   = this.isAccetta ? ACCETTA.LANCIO.GRAVITA : ARCO.GRAVITA;
    this.scena     = scena;
    this.tiratore  = tiratore;
    this.velocita  = direzione.clone().multiplyScalar(vel);
    this.stato     = 'volo';
    this.albero    = null;   // albero in cui è conficcata
    this._tempo    = 0;
    this._prev     = new THREE.Vector3();
    this._dir      = new THREE.Vector3();
    this._orienta();
  }

  /**
   * Avanza il volo e verifica gli impatti lungo il tratto percorso.
   * @param {Function} testImpatto — (x, y, z) => null | { tipo, ... }
   * @returns {null|Object} l'impatto avvenuto in questo frame
   */
  aggiorna(delta, testImpatto) {
    if (this.stato !== 'volo') return null;
    this._tempo += delta;
    if (this._tempo > ARCO.DURATA_VOLO_MAX) { this.stato = 'persa'; return { tipo: 'perso' }; }
    if (this.isAccetta) this._interno.rotation.x = this._tempo * 20; // rotazione in volo

    this._prev.copy(this.mesh.position);
    this.velocita.y -= this.gravita * delta;
    const spost = this.velocita.clone().multiplyScalar(delta);
    const n = Math.max(1, Math.ceil(spost.length() / PASSO_TEST));

    for (let i = 1; i <= n; i++) {
      const p = this._prev.clone().addScaledVector(spost, i / n);
      const impatto = testImpatto(p.x, p.y, p.z);
      if (impatto) {
        this.mesh.position.copy(p);
        this._orienta();
        return impatto;
      }
    }
    this.mesh.position.add(spost);
    this._orienta();
    return null;
  }

  // Punta orientata lungo la velocità
  _orienta() {
    this._dir.copy(this.velocita).normalize();
    this.mesh.quaternion.setFromUnitVectors(_AVANTI, this._dir);
  }

  // Conficca; se c'è un albero aggancia la mesh al suo gruppo (cade con lui)
  conficca(albero = null) {
    this.stato  = 'conficcata';
    this.albero = albero;
    this._interno.rotation.x = this.isAccetta ? Math.PI / 2 : 0; // accetta: manico all'indietro
    this.mesh.position.addScaledVector(this._dir, 0.06); // penetra un poco
    if (albero) albero.gruppo.attach(this.mesh);
  }

  // Si ferma ai piedi di un giocatore colpito (accetta lanciata)
  cadiAi(x, y, z) {
    this.stato = 'conficcata';
    this._interno.rotation.x = Math.PI / 2;
    this.mesh.position.set(x, y + 0.1, z);
    this.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
  }

  // Stacca dall'albero e appoggia a terra (albero abbattuto)
  cadiATerra() {
    const pos = new THREE.Vector3();
    this.mesh.getWorldPosition(pos);
    this.scena.attach(this.mesh);
    this.mesh.position.set(pos.x, 0.04, pos.z);
    this.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    this.albero = null;
  }

  rimuovi() {
    this.mesh.parent?.remove(this.mesh);
  }
}
