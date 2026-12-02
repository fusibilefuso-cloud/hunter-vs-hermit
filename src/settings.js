// ============================================================
// settings.js — Costanti globali del gioco
// ============================================================

export const SETTINGS = {
  MAPPA: {
    LARGHEZZA: 160,
    PROFONDITA: 160,
    NUM_ALBERI: 1150,         // alberi interni (bosco molto fitto)
    NUM_CESPUGLI: 850,
    LARGHEZZA_SENTIERO: 4.6,  // larghezza sentieri liberi da alberi
    SPESSORE_BORDO: 3,        // distanza dal bordo della fila di alberi invalicabili
    SEED: 42,                 // usato solo se SEED_CASUALE è false
    SEED_CASUALE: true,       // mappa procedurale: nuovo seed a ogni partita
    SOTTOBOSCO: { CIUFFI: 9000, FOGLIE: 7000, MUSCHIO: 1200 }, // fogliame sul pavimento
    STELLE: { NUM: 900, RAGGIO: 150 },                         // cielo notturno
    COLORE_TERRENO: 0x101b0b,
    COLORE_CIELO: 0x03070a,   // notte scura, solo la luna illumina
    ALTEZZA_COLLINA_MAX: 3.5, // max y delle collinette (solo visivo)
    NUM_CLUSTER_BOSCO: 7,     // zone fitte impenetrabili
    DISTANZA_ALBERI: 1.0,     // distanza minima tra tronchi (bosco fitto)
    LUNA: { COLORE: 0x7f94d0, INTENSITA: 0.85, AMBIENTE: 0.13, EMISFERO: 0.11, FOG: 0.042 },
    // Modalità giorno (impostazione): niente fog, cielo azzurro, luce piena
    GIORNO: { COLORE_CIELO: 0x8ec3e8, COLORE_SOLE: 0xfff0d0, INTENSITA: 1.5, AMBIENTE: 0.85, EMISFERO: 0.9 },
    POZZANGHERE: {
      NUM: 38,
      RAGGIO_MIN: 1.2,
      RAGGIO_MAX: 2.8,
      FATTORE_VELOCITA: 0.5,    // moltiplicatore velocità dentro la pozza
      RUMORE_INTERVALLO: 0.45,  // s tra due onde sonar mentre si corre nella pozza
    },
    PIOGGIA: { GOCCE: 3500, AREA: 60, ALTEZZA: 20, VELOCITA: 16 }, // pioggia continua attorno al giocatore
    LOOT: { FOGLIE: 14, PIETRE: 9, LEGNO: 7 }, // oggetti sparsi (pochi)
  },
  PLAYER: {
    VITA_MAX: 100,
    ALTEZZA: 1.8,
    VELOCITA: 8,
    VELOCITA_CORSA: 14,
    SENSIBILITA_MOUSE: 0.002,
    RAGGIO_COLLISIONE: 0.4,
    VELOCITA_SALTO: 7,    // impulso verticale (u/s)
    GRAVITA: 22,          // u/s²
    PASSO_DISCESA: 0.35,  // dislivello max seguito a terra senza cadere
    ENERGIA_MAX: 100,
    ENERGIA_CONSUMO: 25,      // al secondo mentre corre
    ENERGIA_RIGENERA: 15,     // al secondo a riposo
    ENERGIA_ATTESA: 1,        // secondi di pausa prima di rigenerare
    ENERGIA_RIPRESA: 20,      // soglia per poter correre di nuovo dopo l'esaurimento
    ALTEZZA_ACCOVACCIATO: 1.0,
    VELOCITA_ACCOVACCIATO: 4,
    VELOCITA_ALZATA: 6,       // u/s con cui la camera sale/scende
    VISIBILITA_ACCOVACCIATO: 0.45, // moltiplicatore raggio vista/udito dell'IA
  },
  // Interazioni comuni a Hunter e Hermit (SandboxSystem)
  SANDBOX: {
    DANNO_LANCIO: { pietra: 8, legno: 3, foglia: 0 }, // danno oggetto lanciato
    CADENZA_LANCIO: 0.8,        // secondi tra due lanci
    GITTATA_LANCIO: 25,         // raggio d'impatto
    DISTANZA_ATTERRAGGIO: 7,    // dove cade un oggetto che manca il bersaglio
    AFFILATURA_PIETRA: 40,      // quanto affila una pietra (su 100)
    DISTRAZIONE: { DURATA: 8, RAGGIO: 30, DISTANZA: 10 }, // richiamo per le IA
    RICHIAMO_PIETRA: { DURATA: 4 },  // una pietra che cade a terra fa rumore (esca)
    SOGLIA_FERITO: 0.5,         // sotto questa frazione di vita lo schermo arrossisce
  },
  COLLISIONI: {
    MARGINE_TRONCO: 0.05,
    MARGINE_CONFINE: 0.6,
    ITERAZIONI: 3,
    PASSO_MAX: 0.5,
  },
  HUNTER: {
    ARCO: {
      DANNO: 35,
      CADENZA: 0.9,
      FRECCE_MAX: 8,
      VELOCITA: 45,
      GRAVITA: 9.8,
      DURATA_VOLO_MAX: 10,
      DISTANZA_RECUPERO: 1.6,
      ALTEZZA_RECUPERO: 2.6,
      // Tiro carico: tieni il click, rilascia per scoccare
      CARICA_TEMPO: 0.8,        // s per la carica completa
      POTENZA_MIN: 0.45,        // frazione di danno a carica zero
      VELOCITA_MIN: 0.6,        // frazione di velocità a carica zero
      TESTA_MOLT: 1.5,          // moltiplicatore danno alla testa
      TESTA_QUOTA: 0.8,         // sopra questa frazione d'altezza = testa
      // Tipi di freccia (R cambia): il costo è una risorsa dell'inventario
      TIPI: {
        normale: { nome: 'Normale',         moltDanno: 1 },
        pietra:  { nome: 'Punta di pietra', costo: 'pietra', moltDanno: 1.3 },
        fuoco:   { nome: 'Incendiaria',     costo: 'legno',  moltDanno: 0.8 },
        rumore:  { nome: 'Rumorosa',        costo: 'foglia', moltDanno: 0.6, RICHIAMO: 6 },
      },
    },
    ACCETTA: {
      DANNO: 50,
      CADENZA: 0.7,
      DISTANZA_MAX: 2.0,
      AFFILATURA_MAX: 100,
      USURA_GIOCATORE: 5,
      USURA_ALBERO: 5,
      CARICA_TEMPO: 0.6,        // tieni il click: fendente potenziato
      CARICA_DANNO: 1.6,
      CARICA_USURA: 2,          // moltiplicatore usura del colpo carico
      PARATA: { RIDUZIONE: 0.7, USURA: 8 },   // tasto destro: riduce il danno subito
      LANCIO: { DANNO: 60, VELOCITA: 30, GRAVITA: 9.8 }, // G
    },
  },
  ALBERO: {
    COLPI_ABBATTIMENTO: 4,
    COLPI_ALBERO_BIANCO: 8,   // albero bianco e spesso: più duro del normale
    DURATA_CADUTA: 1.2,
    DURATA_AFFONDA: 1.5,
    DANNO_CADUTA: 45,         // chi è sotto un albero che cade
    FUOCO: { DURATA: 7, RAGGIO: 2.6, USTIONE: 3 }, // albero in fiamme (ustione a chi è vicino)
  },
  // Stati alterati sui giocatori
  STATI: { USTIONE_DANNO: 3, USTIONE_INTERVALLO: 0.5 },
  HERMIT: {
    MAX_TRAPPOLE: 3,
    RAGGIO_INTERAZIONE: 2.2,
    DISTANZA_PIAZZAMENTO: 1.8,
    RAGGIO_PIAZZAMENTO: 4,    // distanza max a cui guardare il terreno per la mina
    TEMPO_INNESCO: 2,         // s di click tenuto per piazzare
    TEMPO_DISINNESCO: 3,      // s di E tenuto per disinnescare
    TIPI_SBLOCCATI: 3,        // trappole 1..N selezionabili
    LAYER_TRAPPOLE: 1,
    MINA: {
      DANNO: 60,
      RAGGIO_ESPLOSIONE: 1.8,
      RAGGIO_MESH: 0.35,
      ALTEZZA: 0.06,
    },
    BOMBA_ALBERO: {
      DANNO: 80,
      RAGGIO_ESPLOSIONE: 3.0,
      RAGGIO_TRIGGER: 2.5,
      OFFSET_Y: 0.9,
    },
    TAGLIOLA: { DANNO: 25, RAGGIO_TRIGGER: 0.9, IMMOBILE: 3, RAGGIO_MESH: 0.4 },
    RINFORZO: { MOLT_DANNO: 1.35, MOLT_RAGGIO: 1.3, COSTO: 'pietra' }, // Z arma il prossimo piazzamento
    CATENA: { RAGGIO: 5, RITARDO: 0.35 },   // un'esplosione innesca le trappole vicine
  },
  // ---- Parametri AI Hunter ------------------------------------
  AI_HUNTER: {
    VELOCITA_PATTUGLIA:    3.5,
    VELOCITA_INSEGUIMENTO: 6.0,
    VELOCITA_ROTAZIONE:    2.5,
    RAGGIO_VISIONE:        28,
    RAGGIO_SPARO:          14,
    COS_FOV:               0.08,
    CADENZA_SPARO:         1.4,
    ERRORE_MIRA:           0.07,
    WAYPOINT_TIMEOUT:      18,
  },
  // ---- Parametri AI Hermit ------------------------------------
  AI_HERMIT: {
    VELOCITA_VAGA:         3.0,
    VELOCITA_ROTAZIONE:    2.0,
    INTERVALLO_TRAPPOLA:   8,
    DISTANZA_MIN_TRAPPOLE: 5,
    WAYPOINT_TIMEOUT:      15,
  },
  // ---- Loop di gioco: hoken / haken (vedi docs/LOOP.md; valori [T] da tarare) ----
  LOOP: {
    CHIAVE_STORAGE: 'hh-loop',
    STASH_INIZIALE: 3,          // hoken di un nuovo salvataggio
    PORTA_MAX: 5,               // massimo di hoken portabili in partita
    SOGLIE_FASCIA: [1, 3],      // fasce di taglia: 0 | 1-2 | 3+
    BONUS_FASCIA: 0.25,         // vincita extra per fascia di chi vince
    DURATA_MIN_DROP: 60,        // s: sotto questa durata la morte non lascia il drop minimo
    TEMPO_LOOT: 120,            // s per cercare/raccogliere dopo l'uccisione
    PEDAGGIO: 1,                // hoken bruciato all'uscita dell'Eremita (se ha raccolto hoken)
    PENALE_TIMEOUT: 1,          // hoken bruciati dall'Hunter a timer scaduto
    CONVERSIONE: 15,            // haken per hoken (a tasso pieno)
    CONVERSIONE_ECCESSO: 5,     // haken per hoken oltre il tetto giornaliero
    TETTO_GIORNO: 20,           // hoken convertibili al giorno a tasso pieno
    NON_TROVATI: { SVANISCE: 0.90, PROPRIETARIO: 0.05 }, // il resto va all'avversario
    RAGGIO_RACCOLTA: 2.4,
    // Solo per provare la slice: l'IA porta e rilascia hoken (nel design finale non lo fa)
    IA_RILASCIA: true,
    IA_TAGLIA: 2,
  },
  // ---- Impostazioni utente (persistite in localStorage) --------
  IMPOSTAZIONI: {
    CHIAVE_STORAGE: 'hh-impostazioni',
    DEFAULT: { audioDisattivo: false, volume: 0.5, giorno: false }, // volume 0..1 (× AUDIO.VOLUME_MASTER)
  },
  // ---- Audio (sintesi procedurale Web Audio, nessun file) -----
  AUDIO: {
    VOLUME_MASTER: 0.8,
    // Suoni 3D (passi dell'avversario): attenuazione 'inverse' + filtro che attutisce da lontano
    POSIZIONALE: {
      DIST_RIF: 2.5,          // sotto questa distanza volume pieno
      ROLLOFF: 1.2,           // più alto = il volume cala più in fretta
      DIST_MAX: 35,           // oltre non si sente (e non si creano nodi audio)
      FILTRO_MAX: 16000,      // taglio alti a distanza zero
      FILTRO_MIN: 1800,
      FILTRO_PER_UNITA: 0.15, // freq = FILTRO_MAX / (1 + distanza × questo)
    },
    PIOGGIA: {
      VOLUME: 0.5,
      GOCCE_FOGLIE: 14,     // tic di gocce sulle foglie al secondo
      GOCCE_CHIOMA: 1.2,    // "plink" più grossi che cadono dalla chioma al secondo
    },
    PASSI: {
      VOLUME: 0.9,
      // Lunghezza di un passo in unità di gioco (determina cadenza e fase del bob)
      LUNGHEZZA: { CAMMINATA: 3.6, CORSA: 4.7, ACCOVACCIATO: 2.5 },
      VOLUME_STILE: { CAMMINATA: 0.55, CORSA: 1.0, ACCOVACCIATO: 0.2 },
      LUNGHEZZA_IA: 2.2,       // lunghezza passo delle IA (vanno a 3–6 u/s)
      VELOCITA_CORSA_IA: 5,    // sopra questa velocità l'IA "corre" (passo più forte)
      VOLUME_IA: 1.3,          // le IA sono lontane: compensa un po' l'attenuazione
      LARGHEZZA_SENTIERO_EXTRA: 0.3, // tolleranza oltre il bordo del sentiero
      ATTERRAGGIO_MIN: 2.5,   // velocità verticale minima (u/s) per sentire l'atterraggio
      ATTERRAGGIO_MAX: 14,    // velocità a cui l'atterraggio è al massimo volume
    },
  },
  DEBUG: {
    MOSTRA_HITBOX: false,
    MOSTRA_FPS: true,
    LOG_PREFIX: '[HH]',
  },
};
