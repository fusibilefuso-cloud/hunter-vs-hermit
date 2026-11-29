// ============================================================
// Map.js — Mappa 160×160 con:
//   • Terreno heightmap procedurale (collinette, solo visivo)
//   • Zone bosco fitto (cluster impenetrabili)
//   • Distribuzione alberi: 30% BigTree / 25% MedTree / 45% Tree
//   • Cespugli e rocce decorative
//   • Atmosfera notturna: FogExp2 nera, luci fredde ridotte
//   • Pioggia (Points particle system)
// ============================================================

import { SETTINGS } from '../settings.js';
import { Bush }     from './props/Bush.js';
import { Sentieri } from './Sentieri.js';
import { piantaAlberi } from './Foresta.js';
import { Pozzanghere } from './Pozzanghere.js';

const { MAPPA } = SETTINGS;
const METÀ = MAPPA.LARGHEZZA / 2;

export class Map {
  constructor(scena) {
    this.scena    = scena;
    this.alberi   = [];
    this.cespugli = [];
    this._rocce   = [];
    this._pioggia = null;

    // Heightmap: array 2D di altezze per campionare l'altezza a qualsiasi (x,z)
    this._hRes  = 128;   // risoluzione griglia heightmap
    this._hmapH = this._generaHeightmap(this._hRes);

    // Rete di sentieri (prima di terreno e alberi)
    this.sentieri = new Sentieri(this._rng(MAPPA.SEED + 5));

    this._creaTerreno();
    this._creaVegetazione();
    this._creaRocce();
    this.pozzanghere = new Pozzanghere(this, this._rng(MAPPA.SEED + 31));
    this._creaLuci();
    this._creaFog();
    this._creaPioggia();
    this._creaConfini();

    console.log(
      `${SETTINGS.DEBUG.LOG_PREFIX} Mappa 160×160 — ` +
      `${this.alberi.length} alberi, ${this.cespugli.length} cespugli, ` +
      `${this._rocce.length} rocce`
    );
  }

  // ---- Heightmap -----------------------------------------------

  /** Genera una griglia NxN di altezze con somme di sinusoidi (nessuna libreria). */
  _generaHeightmap(N) {
    const h    = new Float32Array(N * N);
    const max  = MAPPA.ALTEZZA_COLLINA_MAX;
    // Onde a frequenze diverse → colline organiche
    const onde = [
      { fx: 0.018, fz: 0.022, amp: 1.0,  ph: 0.3  },
      { fx: 0.040, fz: 0.035, amp: 0.45, ph: 1.1  },
      { fx: 0.070, fz: 0.080, amp: 0.20, ph: 2.3  },
      { fx: 0.012, fz: 0.009, amp: 0.60, ph: 0.7  },
      { fx: 0.055, fz: 0.062, amp: 0.15, ph: 3.5  },
    ];
    const L = MAPPA.LARGHEZZA;
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const wx = (ix / (N - 1)) * L - METÀ;
        const wz = (iz / (N - 1)) * L - METÀ;
        let val = 0;
        for (const o of onde)
          val += Math.sin(wx * o.fx + o.ph) * Math.cos(wz * o.fz + o.ph * 0.7) * o.amp;
        // Normalizza a 0..1 (val range ≈ -2.4..2.4)
        val = (val + 2.4) / 4.8;
        // Flatten zona centrale spawn (raggio ~10u)
        const d2 = wx * wx + wz * wz;
        const fade = Math.min(1, Math.max(0, (d2 - 60) / 140));
        h[iz * N + ix] = val * fade * max;
      }
    }
    return h;
  }

  /** Campiona l'altezza del terreno in coordinate mondo. */
  altezzaIn(wx, wz) {
    const N  = this._hRes;
    const L  = MAPPA.LARGHEZZA;
    const u  = Math.min(N - 2, Math.max(0, Math.floor(((wx + METÀ) / L) * (N - 1))));
    const v  = Math.min(N - 2, Math.max(0, Math.floor(((wz + METÀ) / L) * (N - 1))));
    const fu = ((wx + METÀ) / L) * (N - 1) - u;
    const fv = ((wz + METÀ) / L) * (N - 1) - v;
    const h  = this._hmapH;
    return (
      h[ v      * N + u     ] * (1 - fu) * (1 - fv) +
      h[ v      * N + u + 1 ] *      fu  * (1 - fv) +
      h[(v + 1) * N + u     ] * (1 - fu) *      fv  +
      h[(v + 1) * N + u + 1 ] *      fu  *      fv
    );
  }

  /** true se (x,z) è dentro una pozzanghera. */
  inPozzanghera(x, z) { return this.pozzanghere?.contiene(x, z) ?? false; }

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
  }

  // ---- Vegetazione --------------------------------------------

  _creaVegetazione() {
    const rng = this._rng(MAPPA.SEED);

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
  }

  // ---- Rocce decorative --------------------------------------

  _creaRocce() {
    const rng      = this._rng(MAPPA.SEED + 999);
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
  }

  // ---- Luci notturne -----------------------------------------

  _creaLuci() {
    // Luce ambientale quasi nulla — notte profonda
    this.scena.add(new THREE.AmbientLight(0x2a3a4a, MAPPA.LUNA.AMBIENTE));

    // Luna fredda/blu, angolo basso
    const luna = new THREE.DirectionalLight(MAPPA.LUNA.COLORE, MAPPA.LUNA.INTENSITA);
    luna.position.set(-20, 30, -15);
    luna.castShadow = true;
    luna.shadow.mapSize.set(2048, 2048);
    Object.assign(luna.shadow.camera, {
      near: 0.5, far: 200, left: -90, right: 90, bottom: -90, top: 90,
    });
    luna.shadow.bias = -0.0005;
    this.scena.add(luna);

    // Luce supplementare verde-nera da terra (bioluminescenza muschio)
    const bioLuce = new THREE.HemisphereLight(0x3a4f6a, 0x0c140c, MAPPA.LUNA.EMISFERO);
    this.scena.add(bioLuce);
  }

  // ---- Fog notturna ------------------------------------------

  _creaFog() {
    // FogExp2 → decadimento esponenziale, più realistico di notte
    // density 0.045 → visibilità ~20-25u
    this.scena.background = new THREE.Color(MAPPA.COLORE_CIELO);
    this.scena.fog = new THREE.FogExp2(MAPPA.COLORE_CIELO, MAPPA.LUNA.FOG);
  }

  // ---- Pioggia (particle system) -----------------------------

  _creaPioggia() {
    const { GOCCE: N, AREA, ALTEZZA: H } = MAPPA.PIOGGIA; // box attorno alla camera che si muove con lei

    const pos = new Float32Array(N * 3);
    const rng = this._rng(MAPPA.SEED + 77);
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
  }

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
  }

  // ---- Aggiornamento frame -----------------------------------

  aggiorna(delta, cameraPosizione) {
    // Alberi: anima caduta, rimuovi spariti
    for (let i = this.alberi.length - 1; i >= 0; i--) {
      const a = this.alberi[i];
      if (a.aggiorna(delta) !== 'rimosso') continue;
      this.scena.remove(a.gruppo);
      a.gruppo.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      this.alberi.splice(i, 1);
    }

    // Pioggia: fai cadere le gocce e segui la camera
    if (this._pioggia && cameraPosizione) {
      this._aggiornaPioggia(delta, cameraPosizione);
    }
  }

  _aggiornaPioggia(delta, cam) {
    const pos   = this._pioggiaPosArr;
    const N     = this._pioggiaN;
    const { VELOCITA: SPEED, AREA, ALTEZZA: H } = MAPPA.PIOGGIA;

    // Aggiorna posizioni Y
    for (let i = 0; i < N; i++) {
      pos[i * 3 + 1] -= SPEED * delta;
      if (pos[i * 3 + 1] < 0) {
        // reset in cima a posizione casuale
        pos[i * 3    ] = (Math.random() - 0.5) * AREA;   // coordinate locali: il gruppo segue già la camera
        pos[i * 3 + 1] = H + Math.random() * 4;
        pos[i * 3 + 2] = (Math.random() - 0.5) * AREA;
      }
    }
    this._pioggia.geometry.attributes.position.needsUpdate = true;

    // Sposta il gruppo pioggia con la camera (solo X/Z)
    this._pioggia.position.set(cam.x, cam.y - 1.8, cam.z);
  }

  // ---- Helpers -----------------------------------------------

  _troppoVicino(x, z, dMin) {
    return this.alberi.some(a => {
      const p  = a.gruppo.position;
      const dx = p.x - x, dz = p.z - z;
      const r  = a.raggioCollisione ?? 0.5;
      return Math.sqrt(dx * dx + dz * dz) < dMin + r;
    });
  }

  _troppoVicinoCespuglio(x, z, dMin) {
    return this.cespugli.some(c => {
      const p  = c.gruppo.position;
      const dx = p.x - x, dz = p.z - z;
      return Math.sqrt(dx * dx + dz * dz) < dMin;
    });
  }

  // PRNG mulberry32 con seed
  _rng(seed) {
    let s = seed;
    return () => {
      s |= 0; s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
}
