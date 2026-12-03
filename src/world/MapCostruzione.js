// MapCostruzione.js — costruzione di terreno, vegetazione, rocce, pioggia e confini
// Mixin agganciato al prototype di Map
import { SETTINGS } from '../settings.js';
import { Bush }     from './props/Bush.js';
import { ZoneOcculte } from './ZoneOcculte.js';
import { ZoneVisuali } from './ZoneVisuali.js';
import { Sentieri } from './Sentieri.js';
import { piantaAlberi } from './Foresta.js';
import { Pozzanghere } from './Pozzanghere.js';
import { Atmosfera } from './Atmosfera.js';
import { Sottobosco } from './Sottobosco.js';
import { Impostazioni } from '../systems/Impostazioni.js';
import { MapAiuti } from './MapAiuti.js';

const { MAPPA } = SETTINGS;
const METÀ = MAPPA.LARGHEZZA / 2;


export const MapCostruzione = {

  // ---- Terreno -------------------------------------------------

  _creaTerreno() {
    const N   = 160;  // segmenti → colline morbide e sentieri leggibili
    const L   = MAPPA.LARGHEZZA;
    const geo = new THREE.PlaneGeometry(L, L, N, N);
    geo.rotateX(-Math.PI / 2);

    // Deforma i vertici Y dalla heightmap
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i);
      pos.setY(i, this.altezzaIn(wx, wz));
    }
    geo.computeVertexNormals();

    // Colore per vertice: terra battuta lungo i sentieri
    const base = new THREE.Color(MAPPA.COLORE_TERRENO);
    const terra = new THREE.Color(0x3d2f1c);
    const col = new Float32Array(pos.count * 3);
    const tmp = new THREE.Color();
    const meta = MAPPA.LARGHEZZA_SENTIERO / 2;
    for (let i = 0; i < pos.count; i++) {
      const d = this.sentieri.distanza(pos.getX(i), pos.getZ(i));
      const k = Math.min(1, Math.max(0, (meta + 1.0 - d) / 1.5));
      tmp.copy(base).lerp(terra, k);
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1.0,
      metalness: 0.0,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scena.add(mesh);
    this._meshTerreno = mesh;
  },


  // ---- Vegetazione --------------------------------------------

  _creaVegetazione() {
    const rng = this._rng(this._seed);

    // Alberi: bordo invalicabile, foresta fitta, sentieri liberi
    piantaAlberi(this, rng);

    // ---- Cespugli -------------------------------------------
    const NUM_CESPUGLI = MAPPA.NUM_CESPUGLI;
    for (let i = 0; i < NUM_CESPUGLI; i++) {
      let x, z, tentativi = 0;
      do {
        x = rng() * MAPPA.LARGHEZZA - METÀ;
        z = rng() * MAPPA.PROFONDITA - METÀ;
        tentativi++;
      } while (
        (Math.abs(x) < 4 && Math.abs(z) < 4) ||
        (this._troppoVicinoCespuglio(x, z, 1.0) && tentativi < 20)
      );
      const sc   = 0.5 + rng() * 0.9;
      const tipo = Math.floor(rng() * 3);
      const y    = this.altezzaIn(x, z);
      const bush = new Bush(this.scena, x, z, sc, tipo, y);
      this.cespugli.push(bush);
    }
  },


  // ---- Rocce decorative --------------------------------------

  _creaRocce() {
    const rng      = this._rng(this._seed + 999);
    const NUM_ROCCE = 60;
    const matRoccia = new THREE.MeshStandardMaterial({
      color: 0x4a4a44, roughness: 0.95, metalness: 0.05,
    });

    for (let i = 0; i < NUM_ROCCE; i++) {
      let x, z, tentativi = 0;
      do {
        x = rng() * MAPPA.LARGHEZZA - METÀ;
        z = rng() * MAPPA.PROFONDITA - METÀ;
        tentativi++;
      } while (Math.abs(x) < 5 && Math.abs(z) < 5 && tentativi < 15);

      const sx = 0.4 + rng() * 1.0;
      const sy = 0.3 + rng() * 0.6;
      const sz = 0.4 + rng() * 0.9;
      const geo = new THREE.DodecahedronGeometry(sx * 0.7, 0);
      const mesh = new THREE.Mesh(geo, matRoccia);
      const y = this.altezzaIn(x, z);
      mesh.position.set(x, y + sy * 0.3, z);
      mesh.scale.set(sx, sy, sz);
      mesh.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.3);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scena.add(mesh);
      this._rocce.push(mesh);
    }
  },


  // ---- Pioggia (particle system) -----------------------------

  _creaPioggia() {
    const { GOCCE: N, AREA, ALTEZZA: H } = MAPPA.PIOGGIA; // box attorno alla camera che si muove con lei

    const pos = new Float32Array(N * 3);
    const rng = this._rng(this._seed + 77);
    for (let i = 0; i < N; i++) {
      pos[i * 3    ] = (rng() - 0.5) * AREA;
      pos[i * 3 + 1] = rng() * H;
      pos[i * 3 + 2] = (rng() - 0.5) * AREA;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));

    const mat = new THREE.PointsMaterial({
      color:       0x8899bb,
      size:        0.11,
      transparent: true,
      opacity:     0.6,
      depthWrite:  false,
      sizeAttenuation: true,
    });

    this._pioggia    = new THREE.Points(geo, mat);
    this._pioggia.frustumCulled = false;
    this._pioggiaPosArr = pos;
    this._pioggiaN   = N;
    this._pioggiaDeltaAccum = 0;
    this.scena.add(this._pioggia);
  },


  // ---- Confini invisibili ------------------------------------

  _creaConfini() {
    const m   = MAPPA.LARGHEZZA / 2;
    const L   = MAPPA.LARGHEZZA;
    const mat = new THREE.MeshBasicMaterial({ visible: false });

    [
      { pos: [0, 5,  m], size: [L, 10, 0.5] },
      { pos: [0, 5, -m], size: [L, 10, 0.5] },
      { pos: [ m, 5, 0], size: [0.5, 10, L] },
      { pos: [-m, 5, 0], size: [0.5, 10, L] },
    ].forEach(({ pos, size }) => {
      const muro = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
      muro.position.set(...pos);
      this.scena.add(muro);
    });
  },
};
