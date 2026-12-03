// PlayerMovimento.js — rotazione, movimento e sincronizzazione del corpo del Player
// Mixin agganciato al prototype di Player
import { SETTINGS }      from '../settings.js';
import { SandboxSystem } from '../systems/SandboxSystem.js';
import { Energia }       from './Energia.js';
import { aggiornaVerticale } from './PlayerFisica.js';
import { immobilizza, brucia, rallenta, accieca, aggiornaStati } from './StatiPlayer.js';
import { Passi }         from '../systems/audio/Passi.js';

const { PLAYER } = SETTINGS;
const _PI_2 = Math.PI / 2;


export const PlayerMovimento = {
  _aggiornaRotazione() {
    const { dx, dy } = this.input.leggiMouseDelta();
    const k = PLAYER.SENSIBILITA_MOUSE * this.camera.fov / 75;   // con lo zoom il mirino si muove più piano
    this._yaw   -= dx * k;
    this._pitch -= dy * k;
    this._pitch  = Math.max(-_PI_2 + 0.01, Math.min(_PI_2 - 0.01, this._pitch));
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this._yaw;
    this.camera.rotation.x = this._pitch;
  },


  _aggiornaMovimento(delta) {
    const { x, z } = this.input.leggiDirezione();
    if ((x === 0 && z === 0) || this._immobile > 0) return;

    const vel = this.staCorrendo ? PLAYER.VELOCITA_CORSA
      : this.accovacciato && !this.silenzioso ? PLAYER.VELOCITA_ACCOVACCIATO : PLAYER.VELOCITA;
    // Pozzanghera: rallenta; correndo fa rumore (onda sonar sulla minimappa)
    const pozza = this.collisioni?.inPozzanghera(this.camera.position.x, this.camera.position.z);
    this._rumorePozza = Math.max(0, (this._rumorePozza ?? 0) - delta);
    if (pozza && this.staCorrendo && this._rumorePozza <= 0) {
      this._rumorePozza = SETTINGS.MAPPA.POZZANGHERE.RUMORE_INTERVALLO;
      this._minimap?.emetti(this.camera.position, 'pozzanghera');
    }
    this.camera.getWorldDirection(this._dir);
    this._dir.y = 0;
    this._dir.normalize();
    this._lat.crossVectors(this._dir, new THREE.Vector3(0, 1, 0));

    this._mov.set(0, 0, 0)
      .addScaledVector(this._dir, -z)
      .addScaledVector(this._lat,  x)
      .normalize()
      .multiplyScalar(vel * this.moltMovimento * (this._rallenta?.molt ?? 1) * delta * (pozza ? SETTINGS.MAPPA.POZZANGHERE.FATTORE_VELOCITA : 1));

    if (this.collisioni) {
      this.collisioni.muovi(this.camera.position, this._mov, PLAYER.RAGGIO_COLLISIONE);
    } else {
      this.camera.position.add(this._mov);
    }
    this._sincronizzaCorpo();
  },


  _sincronizzaCorpo() {
    this.corpo.position.x = this.camera.position.x;
    this.corpo.position.z = this.camera.position.z;
  },
};
