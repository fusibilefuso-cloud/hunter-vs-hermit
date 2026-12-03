// ============================================================
// HunterArco.js — Logica dell'arco: tiro carico e tipi di freccia
//   tieni il click per caricare, rilascia per scoccare
//   R cambia tipo: normale · pietra · fuoco · rumore (consumano una risorsa)
// Stato sull'Hunter: _carica (0..1), _caricando, tipoFreccia
// ============================================================

import { SETTINGS } from '../settings.js';

const { ARCO } = SETTINGS.HUNTER;
const TIPI = Object.keys(ARCO.TIPI);
const LOG = SETTINGS.DEBUG.LOG_PREFIX;

export function aggiornaArco(h, delta) {
  if (h.input.premuto('KeyR')) ciclaTipo(h);

  const premuto = h.input.tasti.spazio;
  if (premuto && h._cooldown <= 0) {
    if (h.frecce <= 0) { h.ultimaAzione = 'Nessuna freccia'; return; }
    h._caricando = true;
    h._carica = Math.min(1, h._carica + delta / ARCO.CARICA_TEMPO);
  } else if (!premuto && h._caricando) {
    scocca(h);
  }
  if (!premuto) { h._caricando = false; h._carica = 0; }
}

function ciclaTipo(h) {
  h.tipoFreccia = TIPI[(TIPI.indexOf(h.tipoFreccia) + 1) % TIPI.length];
  const c = ARCO.TIPI[h.tipoFreccia];
  const scorta = c.costo ? ` (${h.inventario.conta(c.costo)}× ${c.costo})` : '';
  h.ultimaAzione = `Freccia: ${h.nomeFreccia}${scorta}`;
}

function scocca(h) {
  let tipo = h.tipoFreccia;
  const cfg = ARCO.TIPI[tipo];
  // Il tipo speciale consuma una risorsa; se manca si usa la freccia normale
  if (cfg.costo && !h.inventario.rimuovi(cfg.costo)) {
    h.ultimaAzione = `Niente ${cfg.costo}: freccia normale`;
    tipo = 'normale';
  }
  const potenza = ARCO.POTENZA_MIN + (1 - ARCO.POTENZA_MIN) * h._carica;
  const danno = ARCO.DANNO * ARCO.TIPI[tipo].moltDanno * potenza;

  h.frecce--;
  h._cooldown = ARCO.CADENZA;
  h.camera.getWorldDirection(h._mira);
  const origine = h.camera.position.clone()
    .addScaledVector(h._mira, 0.6)
    .add(new THREE.Vector3(0, -0.08, 0));
  h.combattimento.scocca(origine, h._mira.clone(), h, { tipo, potenza, danno });
  h.vistaArma.attacca();
  if (tipo === h.tipoFreccia && !h.ultimaAzione.startsWith('Niente'))
    h.ultimaAzione = `Freccia ${ARCO.TIPI[tipo].nome.toLowerCase()} (${Math.round(potenza * 100)}%)`;
  console.log(`${LOG} Freccia ${tipo} potenza ${potenza.toFixed(2)} — rimaste: ${h.frecce}`);
}
