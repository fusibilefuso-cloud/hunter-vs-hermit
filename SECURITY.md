# Sicurezza

Gioco browser statico (nessun backend, nessun dato utente, nessun account).

- Segnala vulnerabilità tramite GitHub → Security → "Report a vulnerability" (non aprire issue pubbliche).
- Three.js è incluso in `vendor/three/` (versione fissa r165): aggiornare con `npm i -E three@<ver>` e ricopiare `build/three.module.js`, poi ricalcolare l'hash CSP dell'import map in `index.html`.
- Se modifichi lo `<script type="importmap">` in `index.html`, devi aggiornare l'hash `sha256-…` nella CSP.
