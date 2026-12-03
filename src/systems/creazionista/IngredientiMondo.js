// ============================================================
// IngredientiMondo.js — Ingredienti sparsi nella mappa (li vede solo l'Eremita creazionista)
// Si raccolgono con E entro RAGGIO_RACCOLTA e finiscono nella Borsa. Non ricompaiono.
// ============================================================

import { SETTINGS } from '../../settings.js';
import { INGREDIENTI } from './Ricette.js';
import { creaMeshIngrediente } from './MeshCreate.js';

const C = SETTINGS.POTENZIAMENTI.CREAZIONISTA;

export class IngredientiMondo {
  constructor(scena, mappa, collisioni, rng = Math.random) {
    this.scena = scena;
    this.items = [];   // { tipo, mesh, y0, t }
    const L = (mappa?.larghezza ?? SETTINGS.MAPPA.LARGHEZZA) / 2 - 8;
    const P = (mappa?.profondita ?? SETTINGS.MAPPA.PROFONDITA) / 2 - 8;
    for (const [tipo, n] of Object.entries(C.INGREDIENTI_MONDO)) {
      for (let i = 0; i < n; i++) {
        let x = 0, z = 0;
        for (let k = 0; k < 20; k++) {   // evita i tronchi
          x = (rng() * 2 - 1) * L; z = (rng() * 2 - 1) * P;
          if (!collisioni?.occupato?.(x, z, 0.8)) break;
        }
        const mesh = creaMeshIngrediente(tipo);
        const y0 = (mappa?.altezzaIn?.(x, z) ?? 0) + 0.45;
        mesh.position.set(x, y0, z);
        scena.add(mesh);
        this.items.push({ tipo, mesh, y0, t: rng() * 6 });
      }
    }
  }

  aggiorna(delta) {
    for (const it of this.items) {
      it.t += delta;
      it.mesh.rotation.y += delta * 1.5;
      it.mesh.position.y = it.y0 + Math.sin(it.t * 2) * 0.08;
    }
  }

  /** Ingrediente più vicino entro il raggio di raccolta (null se nessuno) */
  vicino(pos) {
    let best = null, dMin = C.RAGGIO_RACCOLTA ** 2;
    for (const it of this.items) {
      const d = (it.mesh.position.x - pos.x) ** 2 + (it.mesh.position.z - pos.z) ** 2;
      if (d < dMin) { dMin = d; best = it; }
    }
    return best;
  }

  /** E: raccoglie il più vicino. Ritorna il messaggio ('' se non c'è nulla) */
  raccogli(pos, borsa) {
    const it = this.vicino(pos);
    if (!it) return '';
    const nome = INGREDIENTI[it.tipo].nome;
    if (!borsa.aggiungi(it.tipo)) return `Borsa piena: ${nome}`;
    this.scena.remove(it.mesh);
    this.items.splice(this.items.indexOf(it), 1);
    return `+1 ${nome}`;
  }

  distruggi() {
    for (const it of this.items) this.scena.remove(it.mesh);
    this.items = [];
  }
}
