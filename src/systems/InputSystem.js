// ============================================================
// InputSystem.js — Tastiera e mouse con PointerLock
// ============================================================

import { SETTINGS } from '../settings.js';

export class InputSystem {
  constructor() {
    this.tasti = {
      w: false, a: false, s: false, d: false,
      shift: false, e: false, r: false, f: false, spazio: false, salto: false,
      c: false, g: false, q: false,
      parata: false,   // tasto destro del mouse
    };
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.locked = false;
    this._nuovi = new Set(); // tasti premuti da poco (singola pressione)
    this._registraEventListener();
    this._gestisciPointerLock();
  }

  _registraEventListener() {
    document.addEventListener('keydown', e => this._onKeyDown(e));
    document.addEventListener('keyup',   e => this._onKeyUp(e));
    document.addEventListener('mousemove', e => this._onMouseMove(e));
    document.addEventListener('mousedown', e => {
      if (e.button === 0) this.tasti.spazio = true;
      if (e.button === 2) this.tasti.parata = true;
    });
    document.addEventListener('mouseup', e => {
      if (e.button === 0) this.tasti.spazio = false;
      if (e.button === 2) this.tasti.parata = false;
    });
    document.addEventListener('contextmenu', e => e.preventDefault());
  }

  _gestisciPointerLock() {
    const canvas  = document.getElementById('game-canvas');
    const overlay = document.getElementById('pointer-lock-msg');
    overlay.addEventListener('click', () => canvas.requestPointerLock());
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this._nuovi.clear();
      document.body.classList.toggle('game-active', this.locked);
      console.log(`${SETTINGS.DEBUG.LOG_PREFIX} PointerLock: ${this.locked}`);
    });
    document.addEventListener('pointerlockerror', () => {
      console.warn(`${SETTINGS.DEBUG.LOG_PREFIX} Errore PointerLock`);
    });
  }

  _onKeyDown(e) {
    if (!e.repeat) this._nuovi.add(e.code);
    switch (e.code) {
      case 'Tab': e.preventDefault(); break;
      case 'KeyW': this.tasti.w = true; break;
      case 'KeyA': this.tasti.a = true; break;
      case 'KeyS': this.tasti.s = true; break;
      case 'KeyD': this.tasti.d = true; break;
      case 'ShiftLeft': case 'ShiftRight': this.tasti.shift = true; break;
      case 'KeyE': this.tasti.e = true; break;
      case 'KeyR': this.tasti.r = true; break;
      case 'KeyF': this.tasti.f = true; break;
      case 'KeyM': this.tasti.m = true; break;
      case 'KeyV': this.tasti.v = true; break;
      case 'KeyT': this.tasti.t = true; break;
      case 'KeyB': this.tasti.b = true; break;
      case 'KeyC': this.tasti.c = true; break;
      case 'KeyX': this.tasti.x = true; break;
      case 'KeyG': this.tasti.g = true; break;
      case 'KeyQ': this.tasti.q = true; break;
      case 'Digit1': case 'Numpad1': this.tasti[1] = true; break;
      case 'Digit2': case 'Numpad2': this.tasti[2] = true; break;
      case 'Digit3': case 'Numpad3': this.tasti[3] = true; break;
      // Spazio = salto (tasti.spazio è usato per l'attacco col mouse sinistro)
      case 'Space': this.tasti.salto = true; e.preventDefault(); break;
      case 'Escape': document.exitPointerLock(); break;
    }
  }

  _onKeyUp(e) {
    switch (e.code) {
      case 'KeyW': this.tasti.w = false; break;
      case 'KeyA': this.tasti.a = false; break;
      case 'KeyS': this.tasti.s = false; break;
      case 'KeyD': this.tasti.d = false; break;
      case 'ShiftLeft': case 'ShiftRight': this.tasti.shift = false; break;
      case 'KeyE': this.tasti.e = false; break;
      case 'KeyR': this.tasti.r = false; break;
      case 'KeyF': this.tasti.f = false; break;
      case 'KeyM': this.tasti.m = false; break;
      case 'KeyV': this.tasti.v = false; break;
      case 'KeyT': this.tasti.t = false; break;
      case 'KeyB': this.tasti.b = false; break;
      case 'KeyC': this.tasti.c = false; break;
      case 'KeyX': this.tasti.x = false; break;
      case 'KeyG': this.tasti.g = false; break;
      case 'KeyQ': this.tasti.q = false; break;
      case 'Digit1': case 'Numpad1': this.tasti[1] = false; break;
      case 'Digit2': case 'Numpad2': this.tasti[2] = false; break;
      case 'Digit3': case 'Numpad3': this.tasti[3] = false; break;
      case 'Space': this.tasti.salto = false; break;
    }
  }

  _onMouseMove(e) {
    if (!this.locked) return;
    this.mouseDeltaX += e.movementX;
    this.mouseDeltaY += e.movementY;
  }

  // true una sola volta per pressione del tasto (es. premuto('KeyE'))
  premuto(codice) { return this._nuovi.delete(codice); }

  leggiMouseDelta() {
    const dx = this.mouseDeltaX;
    const dy = this.mouseDeltaY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { dx, dy };
  }

  leggiDirezione() {
    return {
      x: (this.tasti.d ? 1 : 0) - (this.tasti.a ? 1 : 0),
      z: (this.tasti.s ? 1 : 0) - (this.tasti.w ? 1 : 0),
    };
  }

  // Azzera tasti e mouse (usato in pausa e al cambio partita)
  reset() {
    Object.keys(this.tasti).forEach(k => { this.tasti[k] = false; });
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this._nuovi.clear();
  }

  get inCorsa() { return this.tasti.shift; }
}
