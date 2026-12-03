// audio.js — Audio (sintesi procedurale Web Audio, nessun file)
// (parte di SETTINGS, composta in src/settings.js)

export const AUDIO = {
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
};
