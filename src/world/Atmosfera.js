// ============================================================
// Atmosfera.js — Luci e fog della mappa, commutabili notte ⇄ giorno
// Notte: luna fredda + FogExp2. Giorno: sole, nessun fog, cielo azzurro.
// ============================================================

import { SETTINGS } from '../settings.js';

const { MAPPA } = SETTINGS;

export function coloreCielo(giorno) {
  return giorno ? MAPPA.GIORNO.COLORE_CIELO : MAPPA.COLORE_CIELO;
}

export class Atmosfera {
  constructor(scena, giorno) {
    this.scena = scena;

    this.ambiente = new THREE.AmbientLight(0x2a3a4a);
    this.sole = new THREE.DirectionalLight(MAPPA.LUNA.COLORE); // luna di notte
    this.sole.position.set(-20, 30, -15);
    this.sole.castShadow = true;
    this.sole.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sole.shadow.camera, {
      near: 0.5, far: 200, left: -90, right: 90, bottom: -90, top: 90,
    });
    this.sole.shadow.bias = -0.0005;
    this.emisfero = new THREE.HemisphereLight(0x3a4f6a, 0x0c140c);
    scena.add(this.ambiente, this.sole, this.emisfero);

    this._fogNotte = new THREE.FogExp2(MAPPA.COLORE_CIELO, MAPPA.LUNA.FOG);
    this.applica(giorno);
  }

  /** Passa a giorno (true) o notte (false); utilizzabile anche a partita in corso. */
  applica(giorno) {
    const { LUNA, GIORNO } = MAPPA;
    this.scena.background = new THREE.Color(coloreCielo(giorno));
    this.scena.fog = giorno ? null : this._fogNotte;
    this.sole.color.setHex(giorno ? GIORNO.COLORE_SOLE : LUNA.COLORE);
    this.sole.intensity = giorno ? GIORNO.INTENSITA : LUNA.INTENSITA;
    this.ambiente.intensity = giorno ? GIORNO.AMBIENTE : LUNA.AMBIENTE;
    this.emisfero.intensity = giorno ? GIORNO.EMISFERO : LUNA.EMISFERO;
    this.emisfero.color.setHex(giorno ? 0xbfd8ff : 0x3a4f6a);
    this.emisfero.groundColor.setHex(giorno ? 0x4a5a30 : 0x0c140c);
    this.ambiente.color.setHex(giorno ? 0xffffff : 0x2a3a4a);
  }
}
