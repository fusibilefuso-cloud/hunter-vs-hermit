// ============================================================
// Mannequin.js — Manichino da allenamento
//
// Usato in modalità training sia da Hunter che da Hermit.
// Ha un sistema HP, reagisce visivamente ai danni, mostra
// numeri di danno flottanti e si resetta con il tasto R.
//
// API pubblica:
//   new Mannequin(scena, posizione)
//   .subiDanno(quantita, origine)  → bool (true se morto, come Player)
//   .reset()
//   .aggiorna(delta)               // per le animazioni floating
//   .distruggi()
//   .vivo          // bool
//   .vita          // number
//   .posizione     // Vector3 (camera-height, per trigger trappole)
//   .corpo         // Mesh (per trigger armi)
// ============================================================

import { SETTINGS } from '../settings.js';
import { brucia, rallenta, accieca, aggiornaStati } from './StatiPlayer.js';
import { MannequinVisuale } from './MannequinVisuale.js';

const VITA_MAX   = SETTINGS.PLAYER.VITA_MAX; // 100
const ALTEZZA    = SETTINGS.PLAYER.ALTEZZA;  // 1.8
const RAGGIO     = 0.4;

// Colori HP
const COL_OK     = 0x44aa44;  // verde
const COL_MEDIO  = 0xe89020;  // arancio
const COL_BASSO  = 0xc0392b;  // rosso
const COL_FLASH  = 0xff2020;  // rosso al colpo

export class Mannequin {
  constructor(scena, posizione) {
    this.scena = scena;
    this.vita  = VITA_MAX;
    this.vivo  = true;
    this._flashTimer = 0;
    this._labels = []; // numeri danno flottanti

    // ----- Mesh corpo -----
    const geo  = new THREE.CapsuleGeometry(RAGGIO, ALTEZZA - RAGGIO * 2, 6, 12);
    this._mat  = new THREE.MeshStandardMaterial({ color: COL_OK, roughness: 0.8 });
    this.corpo = new THREE.Mesh(geo, this._mat);
    this.corpo.position.set(posizione.x, ALTEZZA / 2, posizione.z);
    this.corpo.castShadow = true;
    scena.add(this.corpo);

    // Testa (sfera)
    const geoT = new THREE.SphereGeometry(RAGGIO * 0.8, 10, 8);
    this._testa = new THREE.Mesh(geoT, this._mat);
    this._testa.position.set(posizione.x, ALTEZZA + RAGGIO * 0.4, posizione.z);
    scena.add(this._testa);

    // ----- Barra HP (canvas texture su plane) -----
    this._hpCanvas  = document.createElement('canvas');
    this._hpCanvas.width  = 256;
    this._hpCanvas.height = 32;
    this._hpTex = new THREE.CanvasTexture(this._hpCanvas);
    const geoBar = new THREE.PlaneGeometry(1.2, 0.15);
    const matBar = new THREE.MeshBasicMaterial({
      map: this._hpTex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this._barMesh = new THREE.Mesh(geoBar, matBar);
    this._barMesh.position.set(posizione.x, ALTEZZA + RAGGIO * 2.0, posizione.z);
    scena.add(this._barMesh);

    // Posizione logica (camera height, usata da TrapSystem come bersaglio)
    this._pos = new THREE.Vector3(posizione.x, ALTEZZA, posizione.z);

    this._aggiornaColore();
    this._aggiornaBarraHP();
  }

  // Esposto come getter per compatibilità con TrapSystem / CombatSystem
  get posizione() { return this._pos; }

  // Stati alterati come i giocatori (ustione, sanguinamento): vedi StatiPlayer
  brucia(secondi) { brucia(this, secondi); }
  rallenta(s, m)  { rallenta(this, s, m); }
  accieca(s)      { accieca(this, s); this._flashTimer = 0.1; }

  // Sposta il manichino (corpo, testa, barra e posizione logica)
  sposta(x, z) {
    this.corpo.position.x = this._testa.position.x = this._barMesh.position.x = this._pos.x = x;
    this.corpo.position.z = this._testa.position.z = this._barMesh.position.z = this._pos.z = z;
  }

  // ---- API danno ------------------------------------------------
  subiDanno(quantita) {
    if (!this.vivo) return false;
    this.vita = Math.max(0, this.vita - quantita);

    this._mostraNumeroDanno(quantita);
    this._flashTimer = 0.12; // secondi di flash bianco

    if (this.vita <= 0) {
      this.vivo = false;
      this._aggiornaColore();
      this._aggiornaBarraHP();
      return true;
    }

    this._aggiornaColore();
    this._aggiornaBarraHP();
    return false;
  }

  reset() {
    this.vita  = VITA_MAX;
    this.vivo  = true;
    this._ustione = 0; this._sangue = null;
    this._flashTimer = 0;
    // Rimuovi numeri flottanti
    for (const l of this._labels) this.scena.remove(l.mesh);
    this._labels = [];
    this._aggiornaColore();
    this._aggiornaBarraHP();
  }

  // ---- Aggiornamento frame (animazione numeri flottanti) --------
  aggiorna(delta, camera) {
    aggiornaStati(this, delta);
    // Flash bianco
    if (this._flashTimer > 0) {
      this._flashTimer -= delta;
      this._mat.color.setHex(this._flashTimer > 0 ? COL_FLASH : this._coloreBase());
    }

    // Numeri danno: salgono e sbiadiscono
    for (let i = this._labels.length - 1; i >= 0; i--) {
      const l = this._labels[i];
      l.t += delta;
      l.mesh.position.y += delta * 1.2;
      const alpha = Math.max(0, 1 - l.t / 1.5);
      l.mesh.material.opacity = alpha;
      if (l.t >= 1.5) {
        this.scena.remove(l.mesh);
        this._labels.splice(i, 1);
      }
    }

    // La barra HP guarda sempre la camera (billboarding)
    if (camera) this._barMesh.lookAt(camera.position);
  }

  // ---- Pulizia --------------------------------------------------
  distruggi() {
    this.scena.remove(this.corpo);
    this.scena.remove(this._testa);
    this.scena.remove(this._barMesh);
    for (const l of this._labels) this.scena.remove(l.mesh);
    this._labels = [];
    this._hpTex.dispose();
    this._mat.dispose();
  }

}

// Metodi spostati in MannequinVisuale.js (file sotto 200 righe)
Object.defineProperties(Mannequin.prototype, Object.getOwnPropertyDescriptors(MannequinVisuale));
