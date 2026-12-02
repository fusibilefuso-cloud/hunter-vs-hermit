// ============================================================
// HokenDrop.js — Mucchio di hoken a terra (unico e indivisibile)
// Gemma dorata che ruota + raggio di luce.
// attraversa: il raggio si vede anche dietro gli alberi (l'Eremita "lo vede sempre")
// nascosto:   invisibile all'Hunter (hoken nascosti dall'Eremita)
// ============================================================

export class HokenDrop {
  constructor(scena, mappa, pos, quantita, { nascosto = false, attraversa = false } = {}) {
    this.scena = scena;
    this.quantita = quantita;
    this.nascosto = nascosto;
    this.daUccisione = false;   // true se viene dal cadavere dell'avversario
    const y = mappa?.altezzaIn ? mappa.altezzaIn(pos.x, pos.z) : 0;
    this.pos = { x: pos.x, y, z: pos.z };
    this._t = Math.random() * Math.PI * 2;

    const oro = new THREE.MeshStandardMaterial({
      color: 0xffc830, emissive: 0xffa000, emissiveIntensity: 0.9,
      roughness: 0.4, metalness: 0.6, depthTest: !attraversa,
    });
    this.gemma = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), oro);
    this.gemma.scale.setScalar(1.6 + Math.min(quantita, 8) * 0.12);
    this.gemma.position.y = 0.9;

    const luce = new THREE.MeshBasicMaterial({
      color: 0xffd24a, transparent: true, opacity: 0.4, depthTest: !attraversa, fog: false,
    });
    this.raggio = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 18, 6, 1, true), luce);
    this.raggio.position.y = 9;
    if (attraversa) { this.gemma.renderOrder = 10; this.raggio.renderOrder = 10; }

    this.gruppo = new THREE.Group();
    this.gruppo.add(this.gemma);
    this.gruppo.add(this.raggio);
    this.gruppo.position.set(this.pos.x, this.pos.y, this.pos.z);
    scena.add(this.gruppo);
  }

  /** Visibile al giocatore con il ruolo dato? (l'Hunter non vede i nascosti) */
  visibilePer(ruolo) { return !(this.nascosto && ruolo === 'hunter'); }

  aggiorna(delta) {
    this._t += delta;
    this.gemma.rotation.y += delta * 1.5;
    this.gemma.position.y = 0.9 + Math.sin(this._t * 2) * 0.1;
  }

  /** Distanza XZ dal punto dato */
  distanzaDa(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }

  rimuovi() {
    this.scena.remove(this.gruppo);
    for (const m of [this.gemma, this.raggio]) { m.geometry.dispose(); m.material.dispose(); }
  }
}
