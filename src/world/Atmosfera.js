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
    this._creaStelle();
    this.applica(giorno);
  }

  /** Stelle: punti su una semisfera, di dimensione e luminosità variabili. */
  _creaStelle() {
    const { NUM, RAGGIO } = MAPPA.STELLE;
    const pos = new Float32Array(NUM * 3);
    const col = new Float32Array(NUM * 3);
    for (let i = 0; i < NUM; i++) {
      const th = Math.random() * Math.PI * 2;
      const y = 0.08 + Math.random() * 0.92;        // solo sopra l'orizzonte
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * r * RAGGIO, y * RAGGIO, Math.sin(th) * r * RAGGIO], i * 3);
      const b = 0.35 + Math.random() * 0.65;
      col.set([b, b, b * (0.9 + Math.random() * 0.1)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.stelle = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 1.6, sizeAttenuation: false, vertexColors: true,
      fog: false, depthWrite: false, transparent: true,
    }));
    this.stelle.frustumCulled = false;
    this.stelle.renderOrder = -1;
    this.scena.add(this.stelle);
  }

  /** Vista di falco: 0 = nebbia normale, 1 = nebbia ridotta a FOG_MOLT (solo di notte) */
  impostaVisione(f) {
    const molt = SETTINGS.POTENZIAMENTI.VISTA_FALCO.FOG_MOLT;
    this._fogNotte.density = MAPPA.LUNA.FOG * (1 - f * (1 - molt));
  }

  aggiornaStelle(cam) { this.stelle.position.set(cam.x, 0, cam.z); }

  /** Passa a giorno (true) o notte (false); utilizzabile anche a partita in corso. */
  applica(giorno) {
    const { LUNA, GIORNO } = MAPPA;
    this.scena.background = new THREE.Color(coloreCielo(giorno));
    this.scena.fog = giorno ? null : this._fogNotte;
    this.stelle.visible = !giorno;
    this.sole.color.setHex(giorno ? GIORNO.COLORE_SOLE : LUNA.COLORE);
    this.sole.intensity = giorno ? GIORNO.INTENSITA : LUNA.INTENSITA;
    this.ambiente.intensity = giorno ? GIORNO.AMBIENTE : LUNA.AMBIENTE;
    this.emisfero.intensity = giorno ? GIORNO.EMISFERO : LUNA.EMISFERO;
    this.emisfero.color.setHex(giorno ? 0xbfd8ff : 0x3a4f6a);
    this.emisfero.groundColor.setHex(giorno ? 0x4a5a30 : 0x0c140c);
    this.ambiente.color.setHex(giorno ? 0xffffff : 0x2a3a4a);
  }
}
