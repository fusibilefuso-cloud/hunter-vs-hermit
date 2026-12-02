// ============================================================
// CharBody.js — Mesh corpo umanoide per i personaggi AI
//
// Struttura (gruppo Three.js):
//   • Torso      BoxGeometry
//   • Testa      SphereGeometry  (sopra il torso)
//   • Braccio DX CapsuleGeometry (pivot alla spalla)
//   • Braccio SX CapsuleGeometry
//   • Coscia DX  CapsuleGeometry (pivot all'anca)
//   • Coscia SX  CapsuleGeometry
//   • Gamba DX   CapsuleGeometry (pivot al ginocchio)
//   • Gamba SX   CapsuleGeometry
//
// Il gruppo è centrato al suolo (y=0 = piedi).
// La mesh segue camera.position ogni frame.
// Animazione camminata: oscillazione sinusoidale su braccia e gambe.
// ============================================================

export class CharBody {
  /**
   * @param {THREE.Scene} scena
   * @param {object} palette  { pelle, vestiti, dettaglio }  (colori hex)
   */
  constructor(scena, palette) {
    this._scena = scena;
    this._t     = 0;   // tempo accumulato per animazione

    const { pelle, vestiti, dettaglio } = palette;

    // Materiali
    const mVestiti  = new THREE.MeshStandardMaterial({ color: vestiti,  roughness: 0.9 });
    const mPelle    = new THREE.MeshStandardMaterial({ color: pelle,    roughness: 0.8 });
    const mDettaglio= new THREE.MeshStandardMaterial({ color: dettaglio,roughness: 0.7 });

    // ---- Geometrie ----
    const gTorso  = new THREE.BoxGeometry(0.42, 0.55, 0.22);
    const gTesta  = new THREE.SphereGeometry(0.16, 8, 6);
    const gBraccio= new THREE.CapsuleGeometry(0.065, 0.32, 4, 6);
    const gCoscia = new THREE.CapsuleGeometry(0.075, 0.28, 4, 6);
    const gGamba  = new THREE.CapsuleGeometry(0.065, 0.28, 4, 6);

    // ---- Mesh ----
    this._torso = new THREE.Mesh(gTorso,   mVestiti);
    this._testa = new THREE.Mesh(gTesta,   mPelle);

    this._braccioR = new THREE.Mesh(gBraccio, mVestiti);
    this._braccioL = new THREE.Mesh(gBraccio, mVestiti);
    this._cosciaR  = new THREE.Mesh(gCoscia,  mVestiti);
    this._cosciaL  = new THREE.Mesh(gCoscia,  mVestiti);
    this._gambaR   = new THREE.Mesh(gGamba,   mDettaglio);
    this._gambaL   = new THREE.Mesh(gGamba,   mDettaglio);

    // ---- Pivot braccia (attaccati al torso) ----
    // I pivot permettono rotazione dalla spalla / anca
    this._pivotBrR = new THREE.Group();
    this._pivotBrR.position.set( 0.26, 0.20, 0);   // spalla destra
    this._pivotBrL = new THREE.Group();
    this._pivotBrL.position.set(-0.26, 0.20, 0);   // spalla sinistra

    // Il braccio pende dall'asse del pivot: centro capsula a -0.22 rispetto al pivot
    this._braccioR.position.set(0, -0.22, 0);
    this._braccioL.position.set(0, -0.22, 0);
    this._pivotBrR.add(this._braccioR);
    this._pivotBrL.add(this._braccioL);

    // ---- Pivot gambe (attaccati al gruppo principale) ----
    this._pivotCosciaR = new THREE.Group();
    this._pivotCosciaR.position.set( 0.11, 0.56, 0);  // anca destra
    this._pivotCosciaL = new THREE.Group();
    this._pivotCosciaL.position.set(-0.11, 0.56, 0);  // anca sinistra

    this._pivotGambaR = new THREE.Group();
    this._pivotGambaR.position.set(0, -0.28, 0);       // ginocchio: centro coscia
    this._pivotGambaL = new THREE.Group();
    this._pivotGambaL.position.set(0, -0.28, 0);

    this._gambaR.position.set(0, -0.22, 0);
    this._gambaL.position.set(0, -0.22, 0);

    this._cosciaR.position.set(0, -0.14, 0);
    this._cosciaL.position.set(0, -0.14, 0);

    this._pivotGambaR.add(this._gambaR);
    this._pivotGambaL.add(this._gambaL);

    this._pivotCosciaR.add(this._cosciaR);
    this._pivotCosciaL.add(this._cosciaL);
    this._pivotCosciaR.add(this._pivotGambaR);
    this._pivotCosciaL.add(this._pivotGambaL);

    // ---- Gruppo principale ----
    // y=0 → piedi, torso a ~0.9u
    this.gruppo = new THREE.Group();

    // Torso: centro a ~0.9u da terra
    this._torso.position.set(0, 0.90, 0);
    this._testa.position.set(0, 1.44, 0);   // sopra torso: 0.9 + 0.55/2 + 0.16

    this._torso.add(this._pivotBrR);
    this._torso.add(this._pivotBrL);

    this.gruppo.add(this._torso);
    this.gruppo.add(this._testa);
    this.gruppo.add(this._pivotCosciaR);
    this.gruppo.add(this._pivotCosciaL);

    // Ombre
    for (const m of [
      this._torso, this._testa,
      this._braccioR, this._braccioL,
      this._cosciaR, this._cosciaL,
      this._gambaR, this._gambaL,
    ]) {
      m.castShadow = true;
      m.receiveShadow = false;
    }

    scena.add(this.gruppo);
  }

  /**
   * Aggiorna posizione e animazione.
   * @param {THREE.Vector3} pos    — posizione camera AI
   * @param {number}        yaw    — rotazione Y (radianti)
   * @param {number}        delta  — secondi dall'ultimo frame
   * @param {boolean}       muove  — sta camminando?
   */
  aggiorna(pos, yaw, delta, muove) {
    this._t += delta;
    this._aggiornaTick();

    // Posizione: piedi sul suolo (pos.y da camera che è a h 1.6)
    this.gruppo.position.set(pos.x, pos.y - 1.6, pos.z);
    this.gruppo.rotation.y = yaw + Math.PI;  // volto nella direzione di marcia

    // Animazione camminata
    const freq  = muove ? 2.8 : 0.4;
    const amp   = muove ? 0.55 : 0.08;
    const phase = this._t * freq;

    // Braccia: oscillano controfase rispetto alle gambe
    this._pivotBrR.rotation.x =  Math.sin(phase)      * amp * 0.7;
    this._pivotBrL.rotation.x = -Math.sin(phase)      * amp * 0.7;

    // Cosce: oscillano avanti-indietro
    this._pivotCosciaR.rotation.x =  Math.sin(phase)  * amp;
    this._pivotCosciaL.rotation.x = -Math.sin(phase)  * amp;

    // Ginocchia: si piegano leggermente nella fase di spinta
    const piega = Math.max(0, -Math.sin(phase)) * amp * 0.6;
    this._pivotGambaR.rotation.x =  piega;
    this._pivotGambaL.rotation.x = -Math.max(0, Math.sin(phase)) * amp * 0.6;

    // Oscillazione torso lieve
    this._torso.rotation.z = Math.sin(phase * 0.5) * (muove ? 0.03 : 0.01);
  }

  /** Tick rosso su tutto il corpo: segnala che il bersaglio è stato colpito. */
  tickRosso() {
    this._tickFino = performance.now() + 180;
    this._mats ??= [...new Set([this._torso, this._testa, this._braccioR, this._gambaR].map(m => m.material))];
    for (const m of this._mats) { m.emissive.setHex(0xff1010); m.emissiveIntensity = 1.2; }
  }

  _aggiornaTick() {
    if (!this._tickFino) return;
    const resto = this._tickFino - performance.now();
    if (resto <= 0) {
      for (const m of this._mats) m.emissiveIntensity = 0;
      this._tickFino = 0;
    } else {
      for (const m of this._mats) m.emissiveIntensity = 1.2 * resto / 180;
    }
  }

  distruggi() {
    this._scena.remove(this.gruppo);
    this.gruppo.traverse(o => {
      o.geometry?.dispose();
      if (o.material) {
        (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
      }
    });
  }
}
