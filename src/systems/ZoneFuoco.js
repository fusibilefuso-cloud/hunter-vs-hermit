// ============================================================
// ZoneFuoco.js — Zone di fuoco a terra (potenziamento Giovanna d'Arco)
// La freccia incendiaria di Giovanna, all'impatto:
//   • lascia una zona di fuoco (RAGGIO, DURATA): chi ci sta dentro brucia (danno a tempo)
//   • fa esplodere le trappole dell'Hermit entro RAGGIO_TRAPPOLE (con reazione a catena)
//   • accende gli alberi nel raggio. Non si forma nelle pozzanghere.
// ============================================================

import { SETTINGS } from '../settings.js';
import { detona } from './TrapTrigger.js';

const G = SETTINGS.POTENZIAMENTI.GIOVANNA;
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

let _geoD = null, _geoF = null, _matD = null, _matF = null;
function creaMesh() {
  _geoD ??= new THREE.CircleGeometry(G.RAGGIO, 20);
  _geoF ??= new THREE.ConeGeometry(0.35, 1.0, 6);
  _matD ??= new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.35, depthWrite: false });
  _matF ??= new THREE.MeshBasicMaterial({ color: 0xff8a20, transparent: true, opacity: 0.85 });
  const g = new THREE.Group();
  const disco = new THREE.Mesh(_geoD, _matD);
  disco.rotation.x = -Math.PI / 2;
  g.add(disco);
  const fiamme = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, r = G.RAGGIO * 0.6 * (i % 2 ? 1 : 0.5);
    const f = new THREE.Mesh(_geoF, _matF);
    f.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r);
    g.add(f); fiamme.push(f);
  }
  return { gruppo: g, fiamme };
}

export class ZoneFuoco {
  constructor(combat) {
    this.c = combat;
    this.zone = [];   // { pos, t, gruppo, fiamme }
  }

  /** @returns {boolean} true se la zona si è formata */
  crea(punto, tiratore) {
    const c = this.c;
    if (c.collisioni?.inPozzanghera?.(punto.x, punto.z)) return false;
    if (this.zone.length >= G.MAX_ZONE) this._togli(0);
    const y = c.mappa?.altezzaIn?.(punto.x, punto.z) ?? 0;
    const { gruppo, fiamme } = creaMesh();
    gruppo.position.set(punto.x, y + 0.05, punto.z);
    c.scena.add(gruppo);
    this.zone.push({ pos: { x: punto.x, z: punto.z }, t: 0, gruppo, fiamme });
    c._minimap?.emetti(punto, 'freccia');

    for (const a of c.mappa?.alberi ?? [])
      if (a.inPiedi && dist2(a.gruppo.position, punto) <= G.RAGGIO ** 2) c.fuoco.accendi(a);
    const n = this._esplodiTrappole(punto, tiratore);
    if (n) tiratore?.notifica?.(`💥 ${n} trappol${n > 1 ? 'e' : 'a'} fatt${n > 1 ? 'e' : 'a'} esplodere!`);
    return true;
  }

  // Trappole di ogni Hermit registrato (e sistemi di prova dell'allenamento) entro il raggio
  _esplodiTrappole(punto, tiratore) {
    const sistemi = [...this.c.giocatori.map(g => g.trappole), ...this.c.sistemiTrappole].filter(Boolean);
    let n = 0;
    for (const sys of sistemi) {
      for (let i = sys.trappole.length - 1; i >= 0; i--) {
        if (i >= sys.trappole.length || dist2(sys.trappole[i].posizione, punto) > G.RAGGIO_TRAPPOLE ** 2) continue;
        detona(sys, i, tiratore, true);   // chi è nel raggio dell'esplosione si fa male (anche chi ha sparato)
        n++;
      }
    }
    return n;
  }

  aggiorna(delta) {
    const bersagli = [...this.c.giocatori, ...(this.c.bersagliAllenamento ?? [])];
    for (let i = this.zone.length - 1; i >= 0; i--) {
      const z = this.zone[i];
      z.t += delta;
      if (z.t >= G.DURATA) { this._togli(i); continue; }
      z.fiamme.forEach((f, k) => {
        const s = 0.8 + Math.sin(z.t * 14 + k * 1.7) * 0.3;
        f.scale.set(s, 0.8 + Math.sin(z.t * 19 + k) * 0.4, s);
      });
      for (const g of bersagli) {
        if (!g.vivo || dist2(g.corpo.position, z.pos) > G.RAGGIO ** 2) continue;
        if (!(g._ustione > G.USTIONE * 0.5)) g.brucia?.(G.USTIONE);   // rinnova finché resta dentro
      }
    }
  }

  _togli(i) {
    this.c.scena.remove(this.zone[i].gruppo);
    this.zone.splice(i, 1);
  }

  distruggi() {
    while (this.zone.length) this._togli(0);
  }
}
