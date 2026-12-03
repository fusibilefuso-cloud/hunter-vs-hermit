// ============================================================
// CollisionSystem.js — Collisioni 2D (piano XZ) giocatore/alberi
// I tronchi sono cerchi statici, il giocatore è un cerchio mobile.
// La risoluzione per spinta lungo la normale produce lo scivolamento
// naturale lungo i tronchi.
// ============================================================

import { SETTINGS } from '../settings.js';

const { COLLISIONI, MAPPA } = SETTINGS;

export class CollisionSystem {
  constructor(scena) {
    this.scena  = scena;
    this.cerchi = [];          // { x, z, r } ostacoli statici
    this._passo = new THREE.Vector3();
  }

  // Collega la mappa per leggere l'altezza del terreno
  impostaTerreno(mappa) { this._mappa = mappa; }

  // Pozzanghera sotto (x,z)? (rallenta e fa rumore se si corre)
  inPozzanghera(x, z) { return this._mappa?.inPozzanghera(x, z) ?? false; }

  // Zone occulte (grano/nebbia/ombra) su (x,z)
  zoneIn(x, z) { return this._mappa?.zoneIn?.(x, z) ?? { grano: false, nebbia: false, ombra: false }; }
  granoVicino(x, z, entro, escluse) { return this._mappa?.zone?.granoVicino(x, z, entro, escluse) ?? null; }

  altezzaTerreno(x, z) { return this._mappa ? this._mappa.altezzaIn(x, z) : 0; }

  // Registra i tronchi degli alberi come ostacoli circolari
  aggiungiAlberi(alberi) {
    alberi.forEach(a => {
      const p = a.gruppo.position;
      this.aggiungiCerchio(p.x, p.z, a.raggioCollisione + COLLISIONI.MARGINE_TRONCO, a);
    });
    console.log(`${SETTINGS.DEBUG.LOG_PREFIX} Collisioni: ${this.cerchi.length} ostacoli`);
  }

  // `ref` (opzionale) identifica l'oggetto, per poterlo rimuovere in seguito
  aggiungiCerchio(x, z, r, ref = null) {
    const c = { x, z, r, ref, debug: null };
    if (SETTINGS.DEBUG.MOSTRA_HITBOX) c.debug = this._creaDebug(x, z, r);
    this.cerchi.push(c);
  }

  // Rimuove gli ostacoli associati a `ref` (es. albero abbattuto)
  rimuovi(ref) {
    this.cerchi = this.cerchi.filter(c => {
      if (c.ref !== ref) return true;
      if (c.debug) this.scena.remove(c.debug);
      return false;
    });
  }

  /**
   * Sposta `pos` di `spostamento` evitando gli ostacoli.
   * Il moto è suddiviso in sottopassi per evitare il tunneling a frame lenti.
   * @param {THREE.Vector3} pos         — posizione (modificata sul posto)
   * @param {THREE.Vector3} spostamento — vettore di moto del frame
   * @param {number} raggio             — raggio del giocatore
   */
  muovi(pos, spostamento, raggio) {
    const lung = Math.hypot(spostamento.x, spostamento.z);
    const n = Math.max(1, Math.ceil(lung / (raggio * COLLISIONI.PASSO_MAX)));
    this._passo.set(spostamento.x / n, 0, spostamento.z / n);

    for (let i = 0; i < n; i++) {
      pos.x += this._passo.x;
      pos.z += this._passo.z;
      this.risolvi(pos, raggio);
    }
  }

  // Spinge `pos` fuori da ostacoli e confini mappa
  risolvi(pos, raggio) {
    for (let it = 0; it < COLLISIONI.ITERAZIONI; it++) {
      let corretto = false;
      for (const c of this.cerchi) {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const min = c.r + raggio;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;

        const d = Math.sqrt(d2);
        if (d < 1e-6) { pos.x += min; corretto = true; continue; } // centro coincidente
        const spinta = (min - d) / d;
        pos.x += dx * spinta;
        pos.z += dz * spinta;
        corretto = true;
      }
      if (!corretto) break;
    }
    this._limitaMappa(pos, raggio);
  }

  // Vero se il cerchio (x, z, raggio) tocca un ostacolo (utile per piazzare trappole/spawn)
  occupato(x, z, raggio = 0) {
    return this.cerchi.some(c => {
      const dx = x - c.x, dz = z - c.z, min = c.r + raggio;
      return dx * dx + dz * dz < min * min;
    });
  }

  _limitaMappa(pos, raggio) {
    const mx = MAPPA.LARGHEZZA / 2 - raggio - COLLISIONI.MARGINE_CONFINE;
    const mz = MAPPA.PROFONDITA / 2 - raggio - COLLISIONI.MARGINE_CONFINE;
    pos.x = Math.max(-mx, Math.min(mx, pos.x));
    pos.z = Math.max(-mz, Math.min(mz, pos.z));
  }

  _creaDebug(x, z, r) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, 2, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff3030, wireframe: true })
    );
    mesh.position.set(x, 1, z);
    this.scena.add(mesh);
    return mesh;
  }
}
