// Trappola.js — una trappola piazzata (stato: tipo, mesh, posizione, rinforzo, miccia)

export class Trappola {
  constructor(tipo, mesh, posizione, albero = null) {
    this.tipo      = tipo;
    this.mesh      = mesh;
    this.posizione = posizione;
    this.albero    = albero;
    this.attiva    = true;
    this.rinforzata = false;
    this.miccia    = null;   // s alla detonazione a catena (null = nessuna)
  }

  aggiornaPostura() {
    if (!this.albero || !this.mesh.parent) return;
    this.mesh.getWorldPosition(this.posizione);
  }
}
