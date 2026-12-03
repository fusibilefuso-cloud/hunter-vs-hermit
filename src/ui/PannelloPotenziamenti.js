// ============================================================
// PannelloPotenziamenti.js — Riquadro "potenziamenti" della pre-lobby
// Disegna il ramo del ruolo scelto; l'acquisto passa da Salvataggio.
// ============================================================

import { Salvataggio } from '../systems/loop/Salvataggio.js';
import { RAMI, costoProssimo } from '../systems/potenziamenti/Catalogo.js';

export const STILE_POT = `
  #pl .pl-pot { display:flex; flex-direction:column; gap:6px; width:100%; }
  #pl .pl-p { display:flex; align-items:center; gap:10px; border:1px solid rgba(180,210,140,.15); padding:6px 10px; }
  #pl .pl-p.preso { border-color:rgba(255,210,74,.55); }
  #pl .pl-p.nopronto { opacity:.4; }
  #pl .pl-p-t { flex:1; font-size:.7rem; line-height:1.4; }
  #pl .pl-p-t b { font-size:.78rem; letter-spacing:.08em; }
  #pl .pl-p-t span { opacity:.6; }
  #pl .pl-p button { padding:4px 10px; font-size:.68rem; white-space:nowrap; }`;

export function htmlPotenziamenti(ramo, msg = '') {
  const r = RAMI[ramo], posseduti = Salvataggio.potenziamenti(ramo);
  const costo = costoProssimo(posseduti.length);
  const righe = r.pot.map(p => {
    const preso = posseduti.includes(p.id);
    const bott = preso ? `<span>✔ sbloccato</span><button data-az="rimuovi:${p.id}" title="Rimuovi e riprendi gli hoken pagati">✖ +${Salvataggio.costoPagato(ramo, p.id)}</button>`
      : !p.pronto ? '<span>in arrivo</span>'
      : costo === null ? '' : `<button data-az="pot:${p.id}" ${Salvataggio.hoken < costo ? 'disabled' : ''}>◈ ${costo}</button>`;
    return `<div class="pl-p ${preso ? 'preso' : ''} ${p.pronto ? '' : 'nopronto'}">
      <div class="pl-p-t"><b>${p.nome}</b><br><span>${p.desc}</span></div>${bott}</div>`;
  }).join('');
  return `<div class="pl-tit">Potenziamenti — ${r.nome} (${posseduti.length}/3)</div>
    <div class="pl-pot">${righe}</div>
    <div class="pl-nota">${msg || `Prossimo acquisto: ${costo === null ? 'ramo completo' : costo + ' hoken'} (1, poi 2, poi 3). Se muori li perdi. ✖ = rimuovi e riprendi gli hoken (solo prima di entrare).`}</div>`;
}

/** Gestisce il click "rimuovi:<id>": gli hoken pagati tornano in stash */
export function rimuoviDaClick(ramo, az) {
  const r = Salvataggio.rimuoviPotenziamento(ramo, az.slice(8));
  return r.ok ? `Rimosso: +${r.rimborso} hoken in stash` : r.motivo;
}

/** Gestisce il click "pot:<id>"; ritorna il messaggio da mostrare */
export function compraDaClick(ramo, az) {
  const r = Salvataggio.compraPotenziamento(ramo, az.slice(4));
  return r.ok ? `Sbloccato (−${r.costo} hoken)` : r.motivo;
}
