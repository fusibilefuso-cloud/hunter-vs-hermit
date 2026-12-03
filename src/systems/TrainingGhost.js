// TrainingGhost.js — ghost Hunter dell'allenamento Hermit
// Mixin agganciato al prototype di HermitTraining
import { SETTINGS } from '../settings.js';
import { Mannequin } from '../entities/Mannequin.js';
import { TrapSystem } from './TrapSystem.js';
import { PoligonoHunter } from './PoligonoHunter.js';


const LOG = SETTINGS.DEBUG.LOG_PREFIX;

const GHOST_VELOCITA = 3.0;
const GHOST_PERCORSO = [
  new THREE.Vector3(-8, 0,  0),
  new THREE.Vector3( 0, 0, -8),
  new THREE.Vector3( 8, 0,  0),
  new THREE.Vector3( 0, 0,  8),
];


export const TrainingGhost = {
  // ---- Ghost ----------------------------------------------------
  _creaGhost() {
    const startPos = GHOST_PERCORSO[0].clone();
    this.manichinoGhost = new Mannequin(this.scena, startPos);

    const geo = new THREE.CapsuleGeometry(0.4, 1.0, 6, 12);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x4488ff, transparent: true, opacity: 0.35,
      depthWrite: false, roughness: 0.5,
    });
    this._ghostMesh = new THREE.Mesh(geo, mat);
    this._ghostMesh.position.copy(startPos);
    this._ghostMesh.position.y = SETTINGS.PLAYER.ALTEZZA / 2;
    this.scena.add(this._ghostMesh);

    this._sincronizzaGhost(startPos);
    this._ghostAttivo = false;
  },


  _resetGhost() {
    this._ghostWaypoint  = 0;
    this._ghostProgresso = 0;
    this._ghostAttivo    = true;
    this.manichinoGhost.reset();

    const pos = GHOST_PERCORSO[0].clone();
    this._ghostMesh.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA / 2, pos.z);
    this._sincronizzaGhost(pos);
    console.log(`${LOG} Ghost Hunter spawnato`);
  },


  _muoviGhost(delta) {
    if (!this.manichinoGhost.vivo) {
      this._ghostAttivo = false;
      return;
    }

    const da  = GHOST_PERCORSO[this._ghostWaypoint];
    const a   = GHOST_PERCORSO[(this._ghostWaypoint + 1) % GHOST_PERCORSO.length];
    const seg = a.clone().sub(da);
    const len = seg.length();

    this._ghostProgresso += (GHOST_VELOCITA * (this.manichinoGhost._rallenta?.molt ?? 1) * delta) / len;   // pozza di resina
    if (this._ghostProgresso >= 1) {
      this._ghostProgresso -= 1;
      this._ghostWaypoint  = (this._ghostWaypoint + 1) % GHOST_PERCORSO.length;
    }

    const daNext = GHOST_PERCORSO[this._ghostWaypoint];
    const aNext  = GHOST_PERCORSO[(this._ghostWaypoint + 1) % GHOST_PERCORSO.length];
    const pos    = daNext.clone().lerp(aNext, this._ghostProgresso);

    this._ghostMesh.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA / 2, pos.z);
    this._sincronizzaGhost(pos);

    this.manichinoGhost._pos.set(pos.x, SETTINGS.PLAYER.ALTEZZA, pos.z);
    this.manichinoGhost.corpo.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA / 2, pos.z);
    this.manichinoGhost._testa.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA + 0.32, pos.z);
    this.manichinoGhost._barMesh.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA + 0.9, pos.z);
  },


  _sincronizzaGhost(pos) {
    this.cameraGhost.position.set(pos.x, SETTINGS.PLAYER.ALTEZZA, pos.z);
    const pross = GHOST_PERCORSO[(this._ghostWaypoint + 1) % GHOST_PERCORSO.length];
    this.cameraGhost.lookAt(pross.x, SETTINGS.PLAYER.ALTEZZA, pross.z);
  },


  _distruggiGhost() {
    if (this._ghostMesh) {
      this.scena.remove(this._ghostMesh);
      this._ghostMesh.geometry.dispose();
      this._ghostMesh.material.dispose();
    }
  },
};
