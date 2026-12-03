// ============================================================
// Catalogo.js — Potenziamenti acquistabili con gli hoken (dati + regole pure)
// 3 rami: arco · accetta (Hunter) · eremita. Ogni ramo ha 3 potenziamenti.
// Il N-esimo acquisto in un ramo costa N hoken, in qualsiasi ordine (1, 2, 3).
// `pronto: false` = non ancora implementato: visibile ma non acquistabile.
// ============================================================

export const RAMI = {
  arco: {
    nome: 'Arco', ruolo: 'hunter',
    pot: [
      { id: 'passoSilenzioso', nome: 'Passo silenzioso', pronto: true,
        desc: 'Accovacciato cammini veloce come in piedi e non fai alcun rumore.' },
      { id: 'vistaFalco', nome: 'Vista di falco', pronto: true,
        desc: 'Tieni il tasto destro: zoom e nebbia ridotta (4s, poi ricarica). Lento e senza corsa.' },
      { id: 'giovanna', nome: "Freccia di Giovanna d'Arco", pronto: true,
        desc: 'La freccia incendiaria lascia una zona di fuoco (5s) e fa esplodere le trappole vicine.' },
    ],
  },
  accetta: {
    nome: 'Accetta', ruolo: 'hunter',
    pot: [
      { id: 'affilatura', nome: 'Affilatura', pronto: true,
        desc: 'Tieni F con una pietra: accetta al 100% in 1s (base: +40% in 3s).' },
      { id: 'tiPrendo', nome: 'Ti prendo', pronto: true,
        desc: "Tieni G per caricare e lanciare l'accetta (recuperabile con E): più carica, più danno. Senza, niente lancio." },
      { id: 'macellaio', nome: 'Macellaio', pronto: true,
        desc: 'Chi colpisci sanguina: 25% della vita in 3s e gocce a terra per 20s (pista da seguire).' },
    ],
  },
  eremita: {
    nome: 'Eremita', ruolo: 'hermit',
    pot: [
      { id: 'tradizionale', nome: 'Tradizionale', pronto: true,
        desc: 'Fino a 5 trappole attive insieme (base: 3).' },
      { id: 'creazionista', nome: 'Creazionista', pronto: true,
        desc: "Vedi e raccogli ingredienti nascosti (E) e crei 4 trappole speciali: V le seleziona." },
      { id: 'mimetista', nome: 'Mimetista', pronto: true,
        desc: 'X: ti mimetizzi in cespuglio, roccia o ceppo (4/5/6). Invisibile all\'IA, ma con hoken in mano trapela un bagliore blu.' },
    ],
  },
};

export const PER_RAMO = 3;

/** Ramo del giocatore locale: l'Hunter dipende dall'arma scelta */
export function ramoDi(ruolo, opzione) {
  if (ruolo === 'hermit') return 'eremita';
  return opzione === 'accetta' ? 'accetta' : 'arco';
}

/** Costo del prossimo acquisto dato quanti ne possiede già (null = ramo completo) */
export function costoProssimo(posseduti) {
  return posseduti >= PER_RAMO ? null : posseduti + 1;
}

export function trova(ramo, id) {
  return RAMI[ramo]?.pot.find(p => p.id === id) ?? null;
}

/** Tutti i potenziamenti già implementati del ramo (allenamento: sbloccati gratis) */
export function tuttiPronti(ramo) {
  return (RAMI[ramo]?.pot ?? []).filter(p => p.pronto).map(p => p.id);
}
