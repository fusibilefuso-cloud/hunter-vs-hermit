// ============================================================
// WeaponView.js — Arma in prima persona agganciata alla camera
// Animazioni: oscillazione camminando, tiro dell'arco (corda,
// rinculo, nuova freccia), fendente dell'accetta, usura del filo.
// ============================================================

import { creaArco, creaAccetta } from './WeaponModels.js';

const TIRO_DURATA     = 0.18;  // scatto della corda dopo il rilascio
const FENDENTE_DURATA = 0.4;
const TENSIONE_PRONTO = 0.16;  // arretramento della corda con freccia incoccata
const COLORE_AFFILATO = new THREE.Color(0xe8eef2);
const COLORE_SMUSSATO = new THREE.Color(0x4a4440);
const COLORE_ROTTO    = new THREE.Color(0x6b2a1a);

// Colore e bagliore della punta per tipo di freccia
const PUNTA_TIPO = {
  normale: [0x9aa0a6, 0x000000], pietra: [0x55585c, 0x000000],
  fuoco: [0xff5a10, 0xff4400], rumore: [0x6fb4ff, 0x3377cc],
};
const lerp = (a, b, t) => a + (b - a) * t;

export class WeaponView {
  constructor(camera, tipo) {
    this.camera = camera;
    this.tipo   = tipo;
    this._t       = 0;     // tempo per l'oscillazione
    this._passo   = 0;     // intensità oscillazione (0 fermo, 1 in corsa)
    this._anim    = -1;    // tempo dall'ultimo attacco (-1 = nessuna animazione)
    this._tensione = TENSIONE_PRONTO;
    this._parata   = 0;      // 0..1 posa di guardia (accetta)
    this._tipoFreccia = '';

    if (tipo === 'arco') {
      this.m = creaArco();
      this._base = new THREE.Vector3(0.2, -0.2, -0.32);
      this._rotBase = new THREE.Euler(0.04, 0.08, 0.32);
      this.m.gruppo.scale.setScalar(0.72);
    } else {
      this.m = creaAccetta();
      this._base = new THREE.Vector3(0.3, -0.42, -0.42);
      this._rotBase = new THREE.Euler(-0.35, 0.25, -0.15);
    }
    this.m.gruppo.position.copy(this._base);
    this.m.gruppo.rotation.copy(this._rotBase);
    this._preparaRender();
    camera.add(this.m.gruppo);
  }

  // Disegna l'arma sopra il mondo (niente compenetrazione con i tronchi),
  // ma solo quando si guarda dalla camera del proprietario
  _preparaRender() {
    this.m.gruppo.traverse(o => {
      if (!o.isMesh && !o.isLine) return;
      o.renderOrder = 999;
      o.castShadow = false;
      o.frustumCulled = false;
    });
    this.m.impugnatura.renderOrder = 998; // disegnata per prima: pulisce la profondità
    this.m.impugnatura.onBeforeRender = (renderer, scena, camera) => {
      if (camera === this.camera) renderer.clearDepth();
    };
  }

  // Chiamare al tiro (arco) o al fendente (accetta)
  attacca() {
    this._anim = 0;
  }

  /**
   * @param {Object} s
   * @param {boolean} s.inMovimento, s.inCorsa
   * @param {boolean} s.frecciaPronta — arco: freccia incoccata visibile
   * @param {number}  s.affilatura    — accetta: 0..1
   * @param {number}  s.carica        — 0..1 carica del tiro / del fendente
   * @param {boolean} s.parando       — accetta: posa di parata
   * @param {string}  s.tipoFreccia   — arco: tipo della freccia incoccata
   */
  aggiorna(delta, s) {
    this._t += delta;
    const obiettivo = s.inMovimento ? (s.inCorsa ? 1 : 0.6) : 0;
    this._passo = lerp(this._passo, obiettivo, Math.min(1, delta * 8));
    if (this._anim >= 0) this._anim += delta;

    const g = this.m.gruppo;
    // fase dei passi se c'è l'audio (|cos| minimo = piede a terra), altrimenti a tempo
    const f = s.fase ?? this._t * (s.inCorsa ? 13 : 9);
    g.position.set(
      this._base.x + Math.sin(f) * 0.012 * this._passo,
      this._base.y + Math.abs(Math.cos(f)) * 0.014 * this._passo,
      this._base.z,
    );
    g.rotation.copy(this._rotBase);

    if (this.tipo === 'arco') this._animaArco(delta, s);
    else this._animaAccetta(s);
  }

  _animaArco(delta, s) {
    const m = this.m;
    if (this._anim >= 0 && this._anim < TIRO_DURATA) {
      // Rilascio: corda che scatta in avanti, rinculo, freccia partita
      const k = this._anim / TIRO_DURATA;
      this._tensione = 0;
      m.gruppo.position.z += Math.sin(k * Math.PI) * 0.05;
      m.gruppo.rotation.x += Math.sin(k * Math.PI) * 0.08;
      m.freccia.visible = false;
    } else {
      // Freccia incoccata: la corda si tende gradualmente
      if (this._anim >= TIRO_DURATA) this._anim = -1;
      m.freccia.visible = s.frecciaPronta;
      const target = s.frecciaPronta ? TENSIONE_PRONTO + s.carica * 0.2 : 0;
      this._tensione = lerp(this._tensione, target, Math.min(1, delta * 6));
      // Carica piena: l'arco trema
      if (s.carica >= 1) m.gruppo.position.x += Math.sin(this._t * 70) * 0.004;
      m.gruppo.rotation.x += s.carica * 0.05;
    }
    this._coloraPunta(s.tipoFreccia);
    const zCocca = m.zCorda + this._tensione;
    const pos = m.corda.geometry.attributes.position;
    pos.setXYZ(1, 0, 0, zCocca);
    pos.needsUpdate = true;
    m.freccia.position.z = zCocca;
  }

  // Punta della freccia incoccata colorata secondo il tipo
  _coloraPunta(tipo) {
    if (!tipo || tipo === this._tipoFreccia) return;
    this._tipoFreccia = tipo;
    const [colore, glow] = PUNTA_TIPO[tipo] ?? PUNTA_TIPO.normale;
    const mat = this.m.freccia.children[1].material;
    mat.color.setHex(colore);
    mat.emissive.setHex(glow || colore);
    mat.emissiveIntensity = glow ? 1 : 0.22;
  }

  _animaAccetta(s) {
    const g = this.m.gruppo;
    // Posa di guardia (parata) e caricamento del colpo
    this._parata = lerp(this._parata, s.parando ? 1 : 0, 0.25);
    g.rotation.x += this._parata * 0.4 + s.carica * 0.9;
    g.rotation.z += this._parata * 0.9;
    g.position.x -= this._parata * 0.2;
    g.position.y += this._parata * 0.16 + s.carica * 0.05;
    if (this._anim >= 0) {
      const t = this._anim / FENDENTE_DURATA;
      let a;
      if (t < 0.25)     a = lerp(0, 0.7, t / 0.25);                 // caricamento
      else if (t < 0.5) a = lerp(0.7, -1.4, (t - 0.25) / 0.25);     // fendente
      else              a = lerp(-1.4, 0, Math.min(1, (t - 0.5) / 0.5)); // ritorno
      g.rotation.x += a;
      g.position.x -= Math.sin(Math.min(1, t) * Math.PI) * 0.08;    // verso il centro
      if (t >= 1) this._anim = -1;
    }

    // Colore del filo: lucido → opaco → ruggine (rotta)
    const mat = this.m.filo.material;
    if (s.affilatura <= 0) mat.color.copy(COLORE_ROTTO);
    else mat.color.copy(COLORE_SMUSSATO).lerp(COLORE_AFFILATO, s.affilatura);
    mat.emissive.copy(mat.color);
    this.m.filo.scale.y = s.affilatura <= 0 ? 0.6 : 1; // lama scheggiata
  }

  rimuovi() {
    this.camera.remove(this.m.gruppo);
  }
}
