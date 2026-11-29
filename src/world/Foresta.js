// ============================================================
// Foresta.js — Piantagione alberi:
//   • bordo mappa: fila fitta di alberi indistruttibili (invalicabile)
//   • foresta interna fitta, con sentieri liberi
//   • 6 tipi: Tree, MedTree, BigTree, WhiteTree, TallTree, VeinTree
// ============================================================

import { SETTINGS } from '../settings.js';
import { Tree }      from './props/Tree.js';
import { BigTree }   from './props/BigTree.js';
import { MedTree }   from './props/MedTree.js';
import { WhiteTree } from './props/WhiteTree.js';
import { TallTree }  from './props/TallTree.js';
import { VeinTree }  from './props/VeinTree.js';

const { MAPPA } = SETTINGS;
const METÀ = MAPPA.LARGHEZZA / 2;

function aggiungi(mappa, albero) {
  albero.aggiungiAScena(mappa.scena);
  mappa.alberi.push(albero);
}

// Fila lungo i 4 bordi: alberi grossi vicini → nessun varco
function piantaBordo(mappa, rng) {
  const d = METÀ - MAPPA.SPESSORE_BORDO;
  const passo = 2.0;
  for (let t = -METÀ + 1; t <= METÀ - 1; t += passo) {
    for (const [x, z] of [[t, d], [t, -d], [d, t], [-d, t]]) {
      const j = (rng() - 0.5) * 0.3;
      aggiungi(mappa, new BigTree(x + j, z + j, 1.5 + rng() * 0.4));
    }
  }
  // Sfondo più arretrato: alberi altissimi → orizzonte frastagliato
  const d2 = METÀ - MAPPA.SPESSORE_BORDO - 2.5;
  for (let t = -d2; t <= d2; t += 4.5) {
    for (const [x, z] of [[t, d2], [t, -d2], [d2, t], [-d2, t]])
      aggiungi(mappa, new TallTree(x + (rng() - 0.5), z + (rng() - 0.5), 1 + rng() * 0.3));
  }
}

function scegliTipo(r, x, z, sc) {
  if (r < 0.28) return new Tree(x, z, sc);
  if (r < 0.40) return new MedTree(x, z, sc);
  if (r < 0.52) return new BigTree(x, z, sc);
  if (r < 0.66) return new WhiteTree(x, z, sc * 0.9);
  if (r < 0.80) return new TallTree(x, z, sc);
  return new VeinTree(x, z, sc);
}

export function piantaAlberi(mappa, rng) {
  piantaBordo(mappa, rng);

  const libero = MAPPA.LARGHEZZA_SENTIERO / 2 + 1.0;
  const limite = METÀ - MAPPA.SPESSORE_BORDO - 4;   // dentro la cintura di bordo
  let piantati = 0;
  for (let i = 0; i < MAPPA.NUM_ALBERI * 6 && piantati < MAPPA.NUM_ALBERI; i++) {
    const x = (rng() * 2 - 1) * limite;
    const z = (rng() * 2 - 1) * limite;
    if (Math.abs(x) < 7 && Math.abs(z) < 7) continue;          // zona spawn
    if (mappa.sentieri.distanza(x, z) < libero) continue;        // sentiero libero
    if (mappa._troppoVicino(x, z, MAPPA.DISTANZA_ALBERI)) continue;
    aggiungi(mappa, scegliTipo(rng(), x, z, 0.8 + rng() * 0.6));
    piantati++;
  }
}
