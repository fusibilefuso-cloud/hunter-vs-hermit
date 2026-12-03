// ============================================================
// SangueSystem.js — Sanguinamento (potenziamento Macellaio) e gocce a terra
// Chi sanguina perde QUOTA della vita massima in DURATA secondi e lascia gocce
// sul terreno, visibili a tutti per GOCCIA_VITA secondi (pista da seguire).
// Lo stato vive sul player (`_sangue`); il tick lo chiama StatiPlayer.aggiornaStati.
// ============================================================

import { SETTINGS } from '../settings.js';

const S = SETTINGS.POTENZIAMENTI.MACELLAIO;
const TOTALE = Math.round(SETTINGS.PLAYER.VITA_MAX * S.QUOTA);   // danno totale di un sanguinamento
const SCALA_SPARIZIONE = 3;   // s finali in cui la goccia rimpicciolisce

let _geo = null, _mat = null;

export class SangueSystem {
  constructor(scena, mappa) {
    this.scena = scena;
    this.mappa = mappa;
    this.gocce = [];   // { mesh, t }
  }

  /** Il bersaglio inizia (o rinnova) il sanguinamento */
  applica(pl) {
    pl._sangue = { t: S.DURATA, acc: 0, goccia: 0, sys: this };
    pl.notifica?.('🩸 Stai sanguinando!');
  }

  /** Un frame di sanguinamento su `pl` (chiamato da aggiornaStati) */
  tick(pl, delta) {
    const s = pl._sangue;
    s.t -= delta;
    s.acc += TOTALE * delta / S.DURATA;
    const q = Math.floor(s.acc);
    if (q >= 1) { s.acc -= q; pl.subiDanno(q, 'sangue'); }   // fonte 'sangue': non parabile
    s.goccia -= delta;
    if (s.goccia <= 0) { s.goccia = S.GOCCIA_OGNI; this._goccia(pl.corpo.position.x, pl.corpo.position.z); }
    if (s.t <= 0) pl._sangue = null;
  }

  _goccia(x, z) {
    _geo ??= new THREE.CircleGeometry(0.2, 8);
    _mat ??= new THREE.MeshBasicMaterial({ color: 0x7a0a0a, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.Mesh(_geo, _mat);
    m.rotation.x = -Math.PI / 2;
    x += (Math.random() - 0.5) * 0.3; z += (Math.random() - 0.5) * 0.3;
    m.position.set(x, (this.mappa?.altezzaIn?.(x, z) ?? 0) + 0.04, z);
    m.scale.setScalar(0.6 + Math.random() * 0.7);
    this.scena.add(m);
    this.gocce.push({ mesh: m, t: 0, s0: m.scale.x });
    if (this.gocce.length > S.MAX_GOCCE) this._togli(0);
  }

  aggiorna(delta) {
    for (let i = this.gocce.length - 1; i >= 0; i--) {
      const g = this.gocce[i];
      g.t += delta;
      const resta = S.GOCCIA_VITA - g.t;
      if (resta <= 0) this._togli(i);
      else if (resta < SCALA_SPARIZIONE) g.mesh.scale.setScalar(g.s0 * resta / SCALA_SPARIZIONE);
    }
  }

  _togli(i) {
    this.scena.remove(this.gocce[i].mesh);
    this.gocce.splice(i, 1);
  }

  distruggi() {
    while (this.gocce.length) this._togli(0);
  }
}
