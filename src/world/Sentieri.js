// ============================================================
// Sentieri.js — Rete di sentieri che collega le zone della mappa.
// Nodo centrale (spawn) + due anelli di nodi, uniti da segmenti
// leggermente curvi. Gli alberi non vengono piantati sui sentieri.
// ============================================================

export class Sentieri {
  /** @param {() => number} rng — PRNG deterministico */
  constructor(rng) {
    this.segmenti = [];   // { ax, az, bx, bz }
    const nodi = [{ x: 0, z: 0 }];
    const anelli = [{ n: 6, r: 26 }, { n: 11, r: 54 }];
    const ids = [];

    for (const a of anelli) {
      const lista = [];
      const off = rng() * Math.PI * 2;
      for (let i = 0; i < a.n; i++) {
        const ang = off + (i / a.n) * Math.PI * 2 + (rng() - 0.5) * 0.3;
        const r = a.r * (0.85 + rng() * 0.3);
        nodi.push({ x: Math.cos(ang) * r, z: Math.sin(ang) * r });
        lista.push(nodi.length - 1);
      }
      ids.push(lista);
    }
    const [interno, esterno] = ids;
    const lega = (a, b) => this._collega(nodi[a], nodi[b], rng);

    interno.forEach((id, i) => {
      lega(0, id);                                    // spawn → anello interno
      lega(id, interno[(i + 1) % interno.length]);    // anello interno chiuso
    });
    esterno.forEach((id, i) => {
      lega(id, esterno[(i + 1) % esterno.length]);    // anello esterno chiuso
      // collega ai due nodi interni più vicini → molti incroci
      const vicini = [...interno].sort((p, q) => this._d2(nodi[id], nodi[p]) - this._d2(nodi[id], nodi[q]));
      lega(id, vicini[0]);
      if (i % 2 === 0) lega(id, vicini[1]);
    });
  }

  _d2(a, b) { return (a.x - b.x) ** 2 + (a.z - b.z) ** 2; }

  // Segmento con un punto intermedio spostato di lato → sentiero sinuoso
  _collega(a, b, rng) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const k = (rng() - 0.5) * len * 0.3;
    const mx = (a.x + b.x) / 2 - (dz / len) * k;
    const mz = (a.z + b.z) / 2 + (dx / len) * k;
    this.segmenti.push({ ax: a.x, az: a.z, bx: mx, bz: mz });
    this.segmenti.push({ ax: mx, az: mz, bx: b.x, bz: b.z });
  }

  /** Distanza dal centro del sentiero più vicino. */
  distanza(x, z) {
    let min = Infinity;
    for (const s of this.segmenti) {
      const vx = s.bx - s.ax, vz = s.bz - s.az;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / (vx * vx + vz * vz || 1)));
      const d = Math.hypot(x - (s.ax + vx * t), z - (s.az + vz * t));
      if (d < min) min = d;
    }
    return min;
  }
}
