// ============================================================
// FuocoSystem.js — Alberi in fiamme (frecce incendiarie)
// L'albero brucia per FUOCO.DURATA secondi: chi gli sta vicino prende fuoco,
// le fiamme possono passare agli alberi adiacenti; alla fine l'albero cade.
// Alberi in pozzanghera non si incendiano.
// ============================================================

import { SETTINGS } from '../settings.js';

const F = SETTINGS.ALBERO.FUOCO;
const MAX_ATTIVI = 6;        // tetto di incendi contemporanei (prestazioni)
const RAGGIO_PROPAGAZIONE = 2.4;
const P_PROPAGAZIONE = 0.12; // probabilità al secondo per albero vicino

let _geo = null, _mat = null;
function creaFiamme(alt) {
  _geo ??= new THREE.ConeGeometry(0.5, 1.2, 6);
  _mat ??= new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85 });
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(_geo, _mat);
    m.position.set((i - 1) * 0.35, alt + i * 0.45, (i % 2 - 0.5) * 0.4);
    g.add(m);
  }
  return g;
}

export class FuocoSystem {
  constructor(combat) {
    this.c = combat;
    this.accesi = [];   // { albero, t, fiamme }
  }

  /** @returns {boolean} true se l'albero ha preso fuoco */
  accendi(albero) {
    if (!albero.inPiedi || this.accesi.some(f => f.albero === albero)) return false;
    const p = albero.gruppo.position;
    if (this.c.collisioni.inPozzanghera?.(p.x, p.z)) return false;
    if (this.accesi.length >= MAX_ATTIVI) return false;
    const fiamme = creaFiamme(albero.altezzaTronco * 0.6);
    albero.gruppo.add(fiamme);
    this.accesi.push({ albero, t: 0, fiamme });
    this.c._minimap?.emetti(p, 'freccia');   // il fuoco si vede da lontano
    return true;
  }

  aggiorna(delta) {
    for (let i = this.accesi.length - 1; i >= 0; i--) {
      const f = this.accesi[i], a = f.albero;
      f.t += delta;
      const s = 1 + Math.sin(f.t * 18 + i) * 0.18;
      f.fiamme.scale.set(s, 1 + Math.sin(f.t * 23) * 0.25, s);

      if (a.stato !== 'in_piedi' || f.t >= F.DURATA) {
        if (a.inPiedi) this._abbatti(a);
        a.gruppo.remove(f.fiamme);
        this.accesi.splice(i, 1);
        continue;
      }
      this._scottaVicini(a, delta);
    }
  }

  // Chi è vicino prende fuoco; il fuoco può passare ai tronchi adiacenti
  _scottaVicini(a, delta) {
    const p = a.gruppo.position;
    for (const g of this.c.giocatori) {
      if (!g.vivo) continue;
      const dx = g.posizione.x - p.x, dz = g.posizione.z - p.z;
      if (dx * dx + dz * dz <= F.RAGGIO * F.RAGGIO && !(g._ustione > 0)) g.brucia?.(F.USTIONE);
    }
    for (const b of this.c.mappa?.alberi ?? []) {
      if (b === a || !b.inPiedi) continue;
      const dx = b.gruppo.position.x - p.x, dz = b.gruppo.position.z - p.z;
      if (dx * dx + dz * dz < RAGGIO_PROPAGAZIONE ** 2 && Math.random() < P_PROPAGAZIONE * delta)
        this.accendi(b);
    }
  }

  // Bruciato: cade in una direzione casuale
  _abbatti(a) {
    const ang = Math.random() * Math.PI * 2;
    a.abbatti(new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)));
  }

  distruggi() {
    for (const f of this.accesi) f.albero.gruppo.remove(f.fiamme);
    this.accesi = [];
  }
}
