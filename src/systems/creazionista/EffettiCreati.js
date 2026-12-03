// ============================================================
// EffettiCreati.js — Comportamento delle trappole create (Creazionista)
//   pozza       — area: rallenta chi ci sta dentro, per DURATA secondi
//   spore       — al passaggio sprigiona una nube: dentro, il cacciatore non vede né sente
//   campanello  — silenzioso: al passaggio segna il cacciatore sulla minimappa per DURATA s
//   esca        — falso mucchio di hoken: scoppia (DANNO) a chi si avvicina
// Chiamata da TrapTrigger.verificaTrigger ogni frame per ogni trappola creata.
// Stato per trappola: t.eta (s dalla posa o dall'innesco), t.fase/ping
// ============================================================

import { SETTINGS } from '../../settings.js';
import { creaNuvola } from './MeshCreate.js';

const C = SETTINGS.POTENZIAMENTI.CREAZIONISTA;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

/** @returns {string} messaggio per l'Eremita (vuoto se non è successo nulla) */
export function aggiornaCreata(sys, i, hunter, dt) {
  const t = sys.trappole[i];
  t.eta = (t.eta ?? 0) + dt;
  const dentro = r => !!hunter?.vivo && d2(hunter.posizione, t.posizione) <= r * r;
  const via = () => sys._rimuoviTrappola(i);

  switch (t.tipo) {
    case 'pozza': {
      if (t.eta >= C.POZZA.DURATA) { via(); return ''; }
      if (!dentro(C.POZZA.RAGGIO)) return '';
      hunter.rallenta?.(C.POZZA.SLOW, C.POZZA.MOLT);
      if (t.toccata) return '';
      t.toccata = true;
      return 'Pozza di resina: cacciatore rallentato!';
    }
    case 'spore': {
      if (!t.nube) {
        if (!dentro(C.SPORE.RAGGIO_INNESCO)) return '';
        t.nube = creaNuvola();            // la trappola resta come nube
        t.mesh.add(t.nube);
        t.eta = 0;
        return 'Nube di spore!';
      }
      const f = Math.min(1, t.eta / C.SPORE.DURATA_NUBE);
      t.nube.scale.setScalar(C.SPORE.RAGGIO_NUBE * (0.3 + 0.7 * Math.min(1, f * 3)));
      t.nube.material.opacity = 0.4 * (1 - f);
      if (dentro(C.SPORE.RAGGIO_NUBE)) hunter.accieca?.(C.SPORE.ACCECA);
      if (f >= 1) { t.nube.material.dispose(); via(); }
      return '';
    }
    case 'campanello': {
      if (!t.suona) {
        if (!dentro(C.CAMPANELLO.RAGGIO)) return '';
        t.suona = true; t.eta = 0; t.ping = 0;
        return '🔔 Il campanello suona: il cacciatore è qui!';
      }
      t.ping -= dt;
      if (t.ping <= 0 && hunter?.vivo) {
        t.ping = C.CAMPANELLO.PING;
        sys._minimap?.emetti(hunter.posizione, 'trappola_scatta');   // segnala dove si trova ora
      }
      if (t.eta >= C.CAMPANELLO.DURATA) via();
      return '';
    }
    default: {   // esca
      if (!dentro(C.ESCA.RAGGIO)) return '';
      hunter.subiDanno(C.ESCA.DANNO, 'trappola');
      sys._minimap?.trappolaInnescata(t, t.posizione);
      via();
      return `Falso mucchio di hoken! (-${C.ESCA.DANNO})`;
    }
  }
}
