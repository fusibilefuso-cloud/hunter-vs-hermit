// ============================================================
// ImpattoProiettile.js — Effetti dell'impatto di frecce e accetta lanciata
//   normale/pietra: danno · fuoco: danno + ustione, incendia gli alberi
//   rumore: richiamo per le IA · accetta: resta a terra, recuperabile (E)
// ============================================================

import { SETTINGS } from '../settings.js';

const { ARCO } = SETTINGS.HUNTER;

/**
 * Applica l'impatto `imp` del proiettile `f`.
 * @returns {boolean} true se il proiettile va rimosso dal mondo
 */
export function applicaImpatto(c, f, imp) {
  const t = f.tiratore;
  const tipoCfg = ARCO.TIPI[f.tipo];

  if (imp.tipo === 'giocatore') {
    const g = imp.giocatore;
    const danno = Math.round(f.danno * (imp.testa ? ARCO.TESTA_MOLT : 1));
    const morto = g.subiDanno(danno);
    if (f.tipo === 'fuoco' && !morto) g.brucia?.(SETTINGS.ALBERO.FUOCO.USTIONE);
    if (f.isAccetta && !morto && t.ha?.('macellaio')) c.sangue.applica(g);   // anche l'accetta lanciata fa sanguinare
    if (f.tipo === 'fuoco' && t.ha?.('giovanna')) c.zoneFuoco.crea(f.mesh.position, t);
    if (f.tipo === 'rumore') c.creaDistrazione(f.mesh.position.clone(), tipoCfg.RICHIAMO);
    t.notifica(morto ? '💀 Eliminato!' : `${imp.testa ? '🎯 Alla testa!' : 'Colpito!'} (-${danno})`);
    if (f.isAccetta) {   // l'accetta cade ai piedi del bersaglio
      const p = g.corpo.position;
      f.cadiAi(p.x, c.mappa?.altezzaIn?.(p.x, p.z) ?? 0, p.z);
      return false;
    }
    return true;
  }

  if (imp.tipo === 'albero' || imp.tipo === 'terreno') {
    f.conficca(imp.albero ?? null);
    if (f.tipo === 'fuoco' && t.ha?.('giovanna')) c.zoneFuoco.crea(f.mesh.getWorldPosition(new THREE.Vector3()), t);
    if (f.tipo === 'rumore') c.creaDistrazione(f.mesh.getWorldPosition(new THREE.Vector3()), tipoCfg.RICHIAMO);
    t.notifica(messaggioFermata(c, f, imp));
    return false;
  }

  // Fuori mappa o fuori tempo: persa
  f.stato = 'persa';
  t.notifica(f.isAccetta ? 'Accetta persa… ricompare in mano' : 'Freccia persa');
  if (f.isAccetta) t.accettaPersa?.();
  return true;
}

// Notifica e, per la freccia incendiaria, incendio dell'albero colpito
function messaggioFermata(c, f, imp) {
  if (f.tipo === 'fuoco') {
    const p = f.mesh.getWorldPosition(new THREE.Vector3());
    if (imp.tipo === 'albero') return c.fuoco.accendi(imp.albero) ? '🔥 Albero in fiamme!' : 'Albero bagnato';
    return c.collisioni.inPozzanghera?.(p.x, p.z) ? 'Fuoco spento nella pozza' : 'Mancato';
  }
  if (f.isAccetta) return 'Accetta piantata — E per recuperarla';
  return imp.tipo === 'albero' ? 'Freccia nel tronco' : 'Mancato';
}
