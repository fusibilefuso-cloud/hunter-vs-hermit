// ============================================================
// ZoneVisuali.js — Grafica delle zone occulte (grano, banchi di nebbia, zone d'ombra)
// ============================================================

import { SETTINGS } from '../settings.js';

const Z = SETTINGS.MAPPA.ZONE;

function tela(dim, disegna) {
  const c = document.createElement('canvas');
  c.width = c.height = dim;
  disegna(c.getContext('2d'), dim);
  return new THREE.CanvasTexture(c);
}

// Texture di un ciuffo di spighe (alpha)
function texGrano() {
  return tela(128, (g, d) => {
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.5) / 9 * d + (Math.sin(i * 7) * 3);
      g.strokeStyle = '#a8883a'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, d); g.lineTo(x + Math.sin(i * 3) * 6, d * 0.2); g.stroke();
      g.fillStyle = '#d9b64e';
      for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + Math.sin(i * 3) * 6, d * (0.08 + k * 0.05), 3, 5, 0, 0, 7); g.fill(); }
    }
  });
}

function texNebbia() {
  return tela(128, (g, d) => {
    const r = g.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    r.addColorStop(0, 'rgba(190,205,220,0.9)'); r.addColorStop(1, 'rgba(190,205,220,0)');
    g.fillStyle = r; g.fillRect(0, 0, d, d);
  });
}

export class ZoneVisuali {
  constructor(scena, mappa, zone, rng) {
    this.scena = scena; this._t = 0; this._sprites = []; this._oggetti = [];
    for (const o of zone) {
      const y = mappa.altezzaIn(o.x, o.z);
      if (o.tipo === 'grano') this._grano(mappa, o, rng);
      else if (o.tipo === 'nebbia') this._nebbia(o, y, rng);
      else this._ombra(o, y);
    }
  }

  _grano(mappa, o, rng) {
    const n = Math.round(Math.PI * o.r * o.r * Z.GRANO.DENSITA);
    const mat = new THREE.MeshBasicMaterial({ map: texGrano(), alphaTest: 0.5, side: THREE.DoubleSide, color: 0xb8a070 });
    const geo = new THREE.PlaneGeometry(1.1, Z.GRANO.ALTEZZA);
    const im = new THREE.InstancedMesh(geo, mat, n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * o.r, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d;
      if (this._vicinoAlbero(mappa, x, z)) continue;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI);
      p.set(x, mappa.altezzaIn(x, z) + Z.GRANO.ALTEZZA / 2, z);
      s.set(0.8 + rng() * 0.5, 0.85 + rng() * 0.3, 1);
      im.setMatrixAt(k++, m.compose(p, q, s));
    }
    im.count = k; im.frustumCulled = false;
    this.scena.add(im); this._oggetti.push(im);
  }

  _vicinoAlbero(mappa, x, z) {
    for (const a of mappa.alberi) { const g = a.gruppo.position; if ((g.x - x) ** 2 + (g.z - z) ** 2 < 0.8) return true; }
    return false;
  }

  _nebbia(o, y, rng) {
    const mat = new THREE.SpriteMaterial({ map: this._texN ??= texNebbia(), transparent: true, opacity: Z.NEBBIA.OPACITA, depthWrite: false });
    const n = Math.round(o.r * 2.2);
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(mat), a = rng() * 7, d = Math.sqrt(rng()) * o.r * 0.8;
      sp.userData = { bx: o.x + Math.cos(a) * d, bz: o.z + Math.sin(a) * d, f: rng() * 7 };
      sp.scale.setScalar(o.r * (0.9 + rng() * 0.8));
      sp.position.set(sp.userData.bx, y + 1.2 + rng() * 1.2, sp.userData.bz);
      this.scena.add(sp); this._sprites.push(sp); this._oggetti.push(sp);
    }
  }

  _ombra(o, y) {
    for (let i = 0; i < 3; i++) {
      const r = o.r * (1 - i * 0.22);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 7, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: Z.OMBRA.OPACITA, side: THREE.DoubleSide, depthWrite: false }));
      c.position.set(o.x, y + 3, o.z);
      this.scena.add(c); this._oggetti.push(c);
    }
    const disco = new THREE.Mesh(new THREE.CircleGeometry(o.r, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
    disco.rotation.x = -Math.PI / 2; disco.position.set(o.x, y + 0.15, o.z);
    this.scena.add(disco); this._oggetti.push(disco);
  }

  /** Deriva lenta dei banchi di nebbia. */
  aggiorna(delta) {
    this._t += delta;
    for (const sp of this._sprites) {
      const u = sp.userData;
      sp.position.x = u.bx + Math.sin(this._t * 0.15 + u.f) * 1.2;
      sp.position.z = u.bz + Math.cos(this._t * 0.12 + u.f) * 1.2;
    }
  }

  distruggi() {
    for (const o of this._oggetti) { this.scena.remove(o); o.geometry?.dispose(); o.material?.dispose(); }
    this._oggetti = []; this._sprites = [];
  }
}
