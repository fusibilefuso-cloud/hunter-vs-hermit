// ============================================================
// AnteprimaTrappola.js — Segnaposto ("fantasma") della trappola in innesco
//
// Mentre l'Hermit tiene il click, mostra una mesh semitrasparente nel
// punto in cui la trappola verrà piazzata. L'opacità cresce con il
// progresso e sparisce a innesco finito/annullato.
// Visibile solo alla camera dell'Hermit (layer trappole).
// ============================================================

import { SETTINGS } from '../settings.js';
import { creaMeshMina, creaMeshBomba, creaMeshTagliola } from './TrapMeshes.js';
import { eCreata } from './creazionista/Ricette.js';
import { creaMeshCreata } from './creazionista/MeshCreate.js';

const H  = SETTINGS.HERMIT;
const LT = H.LAYER_TRAPPOLE;

export class AnteprimaTrappola {
  constructor(scena, quotaTerreno) {
    this.scena = scena;
    this._quota = quotaTerreno;          // (pos) => quota terreno
    this._mesh = {};                     // cache per tipo
    this._attuale = null;
    this._mat = new THREE.MeshBasicMaterial({
      color: 0xff7722, transparent: true, opacity: 0.3, depthWrite: false,
    });
  }

  _crea(tipo) {
    if (!this._mesh[tipo]) {
      const m = eCreata(tipo) ? creaMeshCreata(tipo)
        : tipo === 'tagliola' ? creaMeshTagliola()
        : tipo === 'bomba_albero' ? creaMeshBomba(0)
        : creaMeshMina();
      m.traverse(o => { o.layers.set(LT); if (o.isMesh) o.material = this._mat; });
      m.visible = false;
      this.scena.add(m);
      this._mesh[tipo] = m;
    }
    return this._mesh[tipo];
  }

  /** b: bersaglio di piazzamento ({punto} a terra o {albero}); f: progresso 0..1 */
  mostra(tipo, b, camera, f, rinforzo = false) {
    const m = this._crea(tipo);
    if (this._attuale && this._attuale !== m) this._attuale.visible = false;
    if (b.punto) {
      m.position.copy(b.punto);
    } else {
      // Lato del tronco rivolto verso l'Hermit (stessa logica di _piazzaBomba)
      const a = b.albero, tp = a.gruppo.position;
      const dir = new THREE.Vector3(camera.position.x - tp.x, 0, camera.position.z - tp.z);
      if (dir.lengthSq() < 1e-6) return;
      dir.normalize().multiplyScalar(a.raggioTronco + 0.08).add(tp);
      m.position.set(dir.x, Math.max(tp.y + H.BOMBA_ALBERO.OFFSET_Y,
        this._quota(tp) + H.BOMBA_ALBERO.OFFSET_Y), dir.z);
    }
    m.scale.setScalar(rinforzo ? H.RINFORZO.MOLT_RAGGIO : 1);
    this._mat.opacity = 0.25 + 0.35 * f + 0.1 * Math.sin(performance.now() / 80);
    m.visible = true;
    this._attuale = m;
  }

  nascondi() {
    if (this._attuale) this._attuale.visible = false;
  }

  distruggi() {
    for (const m of Object.values(this._mesh)) this.scena.remove(m);
    this._mesh = {}; this._attuale = null;
  }
}
