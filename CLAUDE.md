# Hunter vs Hermit — CLAUDE.md

## Progetto
Videogioco 1v1 asimmetrico in prima persona (FPS).
Due ruoli: Hunter (combattimento diretto) vs Hermit (trappole).
Vince chi uccide l'altro per primo.
Prototipo browser-based con Three.js.

## Stack
- Three.js r165 (via CDN jsDelivr, modulo ES tramite import map; `src/three-global.js` lo espone come `window.THREE`) — rendering 3D
- JavaScript ES6+ vanilla — nessun framework
- PointerLock API — controllo mouse FPS
- Server locale: `npm run dev` → localhost:8080

## Comandi
```bash
npm run dev        # avvia server locale su porta 8080
npm run dev:py     # alternativa con Python
```

## Struttura cartelle
```
hunter-hermit/
├── CLAUDE.md
├── .claude/settings.json
├── .gitignore
├── package.json
├── index.html
└── src/
    ├── game.js              # init Three.js, loop principale
    ├── settings.js          # costanti globali
    ├── three-global.js      # espone window.THREE dal CDN (primo import di game.js)
    ├── entities/
    │   ├── Player.js        # classe base (movimento FPS, vita)
    │   ├── Energia.js       # energia di corsa (usata da Player)
    │   ├── PlayerFisica.js  # gravità, salto, altezza occhi, aderenza al terreno
    │   ├── Hunter.js        # estende Player, arco o accetta
    │   ├── Arrow.js         # proiettile: freccia (4 tipi) o accetta lanciata, volo balistico, conficcata
    │   ├── ProiettiliMesh.js # mesh frecce per tipo + accetta lanciata
    │   ├── HunterArco.js    # tiro carico, tipi di freccia (R)
    │   ├── HunterAccetta.js # colpo carico, parata (tasto dx), lancio (G)
    │   ├── StatiPlayer.js   # stati: immobilizzato (tagliola), ustione
    │   ├── Hermit.js        # estende Player, gestisce trappole
    │   └── weapons/
    │       ├── WeaponModels.js  # modelli low-poly arco e accetta
    │       └── WeaponView.js    # arma in prima persona + animazioni
    ├── systems/
    │   ├── InputSystem.js   # WASD + PointerLock
    │   ├── CombatSystem.js  # frecce, colpi ravvicinati, abbattimento alberi
    │   ├── SandboxSystem.js # comandi comuni Hunter/Hermit: E raccogli, Q lancia, F usa, Tab seleziona
    │   ├── InventorySystem.js # inventario 3 slot (condiviso via Player.inventario)
    │   ├── TrapSystem.js    # selezione/posizionamento trappole, rinforzo (Z)
    │   ├── TrapTrigger.js   # innesco, effetti, reazione a catena
    │   ├── ImpattoProiettile.js # effetti d'impatto per tipo di proiettile
    │   ├── FuocoSystem.js   # alberi in fiamme (propagazione, ustione)
    │   ├── AlberiSystem.js  # alberi che cadono: drop, collisioni, schiacciamento
    │   └── CollisionSystem.js
    ├── world/
    │   ├── Map.js           # genera mappa bosco
    │   └── props/
    │       └── Tree.js
    └── ui/
        ├── HUD.js
        ├── Menu.js
        └── PauseMenu.js     # pausa (ESC) e fine partita → ritorno a selezione ruolo
```

## Convenzioni
- Classi ES6 PascalCase, un file per entità/sistema
- Costanti globali solo in src/settings.js
- Commenti in italiano
- File sotto 200 righe; spezza in moduli se supera
- Debug: console.log prefissato con [HH]

## Costanti chiave (src/settings.js)

### MAPPA
- `LARGHEZZA/PROFONDITA: 60` — 60×60 unità
- `NUM_ALBERI: 40`, `SEED: 42` — PRNG deterministico mulberry32

### PLAYER
- `VITA_MAX: 100`, `ALTEZZA: 1.8`, `RAGGIO_COLLISIONE: 0.4`
- `VELOCITA: 8`, `VELOCITA_CORSA: 14`, `SENSIBILITA_MOUSE: 0.002`

### HUNTER.ARCO
- `DANNO: 35`, `CADENZA: 0.9s`, `FRECCE_MAX: 8`
- `VELOCITA: 45 u/s`, `GRAVITA: 9.8`, `DURATA_VOLO_MAX: 10s`
- `DISTANZA_RECUPERO: 1.6` (raggio XZ), `ALTEZZA_RECUPERO: 2.6`

### HUNTER.ARCO — potenziamenti
- Tiro carico: tieni click (`CARICA_TEMPO: 0.8`), rilascia. Potenza 45%→100% (danno e velocità). Barra sotto il mirino
- **R** cambia freccia: normale · pietra (costa 1 pietra, ×1.3) · incendiaria (1 legno, ×0.8, incendia alberi e brucia) · rumorosa (1 foglia, ×0.6, richiamo 6s per le IA). Senza risorsa → normale
- Headshot ×1.5 (`TESTA_QUOTA: 0.8` dell'altezza) per frecce, accetta e accetta lanciata

### HUNTER.ACCETTA — potenziamenti
- Click tenuto 0.6s → colpo carico (×1.6 danno, doppio su tronco, usura ×2)
- **Tasto destro** parata: −70% danno diretto, −8 affilatura per colpo (non para trappole/fuoco/alberi)
- **G** lancia l'accetta (60 danno × affilatura); si pianta e si recupera con **E**; se persa torna in mano

### HUNTER.ACCETTA
- `DANNO: 50`, `CADENZA: 0.7s`, `DISTANZA_MAX: 2.0`
- `AFFILATURA_MAX: 100`, `USURA_GIOCATORE: 20`, `USURA_ALBERO: 10`

### Ambiente e armi
- Fuoco (`ALBERO.FUOCO`): albero incendiato brucia 7s, ustione a chi è entro 2.6u (3 danni/0.5s per 3s), può propagarsi (max 6 incendi), poi cade. Alberi in pozzanghera non si accendono
- Alberi che cadono schiacciano chiunque sia sotto (qualsiasi causa: colpi, bomba, fuoco)
- Una pietra lanciata (Q) che cade a vuoto fa rumore: richiamo di 4s per l'AIHunter
- `CombatSystem.registra(giocatore)` — tutti i giocatori (anche IA) devono essere registrati (fuoco/alberi)
- `subiDanno(q, fonte)`: fonte `'trappola'|'fuoco'|'albero'` non parabile; hook `_modificaDanno` per i ruoli

### ALBERO
- `COLPI_ABBATTIMENTO: 4`, `DURATA_CADUTA: 1.2s`, `DURATA_AFFONDA: 1.5s`

### HERMIT.TAGLIOLA (trappola 3, sbloccata)
- `DANNO: 25`, `RAGGIO_TRIGGER: 0.9`, `IMMOBILE: 3s` — immobilizza (niente movimento/salto, anche IA)
- **Rinforzo (Z)**: costa 1 pietra, prossima trappola ×1.35 danno e ×1.3 raggio (mesh dorata). In allenamento è gratis
- **Reazione a catena**: mina/bomba che esplode innesca le esplosive entro 5u dopo 0.35s (`HERMIT.CATENA`)
- **Bomba albero**: l'albero cade verso il bersaglio e schiaccia (`ALBERO.DANNO_CADUTA: 45`)

### HERMIT.FILO
- `DANNO: 20`, `LUNGHEZZA_MAX: 6`, `MAX_ATTIVI: 2`

### HERMIT.FUMO
- `DURATA: 6s`, `RAGGIO: 4`, `MAX_ATTIVI: 2`

### HERMIT.SUONO_FITTIZIO
- `RAGGIO: 15`, `MAX_ATTIVI: 3`

### COLLISIONI
- `MARGINE_TRONCO: 0.05`, `MARGINE_CONFINE: 0.6`
- `ITERAZIONI: 3`, `PASSO_MAX: 0.5`

## Comandi uniformi (Hunter e Hermit — implementati UNA volta in Player + SandboxSystem)
- WASD muovi · Spazio salta · Shift corre · mouse sinistro attacco (Hunter) / tieni = innesca trappola (Hermit)
- **C** accovacciati (toggle, resta finché non si ripreme) · **E** raccogli oggetto (Hunter: anche frecce; Hermit: tieni E su trappola = disinnesca)
- **Q** lancia l'oggetto selezionato (pietra 8, legno 3, foglia 0 danno; se manca cade a terra e si raccoglie) · **Tab** cambia slot selezionato (3 slot sandbox)
- **F** usa oggetto selezionato: pietra+accetta = affila · pietra/foglia+arco = crea freccia (2 pietre + 1 foglia) · altrimenti distrazione (1 pietra + 1 foglia + 1 legno): richiamo a 10u davanti, l'AIHunter in pattuglia va a controllare
- Ferito: sotto 50% vita bordi rossi + schermo più scuro (`#hud-ferito` in HUD.js, soglia `SANDBOX.SOGLIA_FERITO`)
- `InputSystem.premuto('KeyX')` = true una sola volta per pressione. Per nuovi comandi comuni: modifica `SandboxSystem`/`Player`, non Hunter/Hermit. Ruoli personalizzano via hook `_raccogliExtra()` e `_usaOggetto(tipo, inv)`. Costanti in `SETTINGS.SANDBOX`

## Meccaniche

### Hunter
- WASD + mouse (PointerLock)
- Distanza: arco, 8 frecce con traiettoria balistica, nessuna ricarica. Le frecce si piantano in alberi/terreno e si recuperano con E (pressione singola, non tenuta)
- Ravvicinato: accetta, "munizione" = affilatura (100). Colpire un giocatore costa 20, un tronco 10; a 0 è rotta e non fa più danno. Abbatte gli alberi (4 colpi)
- `statoArma` getter → `{nome, testo, frazione, barra?}` per HUD
- `notifica(testo)` ← callback asincrona da CombatSystem
- `combattimento` impostato da game.js via `impostaCombattimento()`

### Hermit
- WASD + mouse (PointerLock)
- E (pressione singola) per piazzare la trappola attiva
- Ramo A — Fisico: tagliole (danno diretto), filo
- Ramo B — Ambientale: fumo (disorientamento), suono fittizio
- Vita: 100 HP

### Mappa
- Bosco stilizzato 60x60 unità, alberi evitano centro (abs(x)<4 && abs(z)<4) e distanza minima 2.0 tra loro
- AmbientLight (0x334433, 0.6) + DirectionalLight "luna" (0x8899aa, 0.8) con ombre
- Fog(COLORE_CIELO, 15, 45)

## Architettura sistemi chiave

### CollisionSystem
- Cerchi statici 2D (piano XZ) per tronchi, con sub-steps anti-tunneling
- `aggiungiAlberi(alberi)` — registra tronchi; `rimuovi(ref)` — rimuove albero abbattuto
- `muovi(pos, spostamento, raggio)` — sposta con sliding; `occupato(x, z, raggio)` — per spawn/trappole
- Debug: cilindri wireframe rossi se `DEBUG.MOSTRA_HITBOX: true`

### CombatSystem
- Frecce: `scocca()`, `aggiorna(delta, bersagli)`, `frecciaVicina(pos)`, `raccogli(freccia)`
- Melee: `colpoRavvicinato(camera, bersagli, distanzaMax)` — Raycaster su corpo giocatori + meshTronco
- `colpisciAlbero(albero, daPosizione)` — applica danno, chiama `collisioni.rimuovi()` se abbattuto
- Test impatto frecce: cilindro per giocatori, `a.contienePunto()` per alberi, y≤0 terreno

### Arrow (volo balistico)
- Gravità su `velocita.y`, sub-step a PASSO_TEST=0.1 u
- Stati: `'volo'` → `'conficcata'` | `'persa'`
- `conficca(albero)`: attacca mesh al gruppo albero se colpisce tronco
- `cadiATerra()`: si stacca dall'albero quando l'albero è `'affonda'`

### Tree (abbattimento)
- Stati: `'in_piedi'` → `'cade'` → `'affonda'` → `'rimosso'`
- `colpisci(direzione)` → tremito, al 4° colpo inizia caduta (rotazione con accelerazione quadratica)
- `contienePunto(x,y,z)` per test impatto frecce (tronco cilindrico + chioma conica)
- `raggioCollisione = raggioTronco` (senza margine; il margine è in CollisionSystem)
- `meshTronco.userData.albero = this` per riconoscimento nel Raycaster

### WeaponView (prima persona)
- `renderOrder = 999` + `clearDepth()` su `onBeforeRender` dell'impugnatura — disegna sopra il mondo
- Arco: tensione corda, recoil, visibilità freccia incoccata
- Accetta: swing 3-fasi, colore filo lerp tra AFFILATO→SMUSSATO→ROTTO basato su `affilatura`
- Bob locomotion via oscillazione sin/cos sull'accumulatore `_t`

## Stato implementazione
- [x] Struttura cartelle e file di configurazione
- [x] index.html + Three.js CDN
- [x] settings.js con tutte le costanti
- [x] three-global.js (espone window.THREE)
- [x] InputSystem.js (WASD + PointerLock)
- [x] Player.js (classe base FPS)
- [x] Hunter.js (arco + accetta con affilatura)
- [x] Arrow.js (volo balistico, conficcata, recupero)
- [x] WeaponModels.js (modelli low-poly arco e accetta)
- [x] WeaponView.js (prima persona, animazioni, clearDepth trick)
- [x] Hermit.js (trappole ramo A e B)
- [x] Map.js (terreno + alberi + luci + fog)
- [x] Tree.js (geometria low-poly, abbattibile: tremito→caduta→sprofondamento)
- [x] HUD.js (vita, munizioni, trappole, fps)
- [x] Menu.js (selezione ruolo e opzione)
- [x] game.js (loop principale)
- [x] PauseMenu.js (ESC → pausa con Riprendi / Torna alla selezione; reset completo scena)
- [x] CollisionSystem.js (tronchi come cerchi statici XZ, sliding, sub-steps, debug hitbox)
- [x] CombatSystem.js (frecce fisiche con gravità, impatti giocatori/alberi/terreno, recupero, accetta, abbattimento alberi)
- [x] Terreno con colline: i giocatori (anche AI) seguono `collisioni.altezzaTerreno(x,z)` (da `Map.altezzaIn`, collegata via `impostaTerreno(mappa)` in game.js); frecce e mine rispettano la quota del terreno
- [x] Salto con Spazio (`input.tasti.salto`; `tasti.spazio` resta l'attacco col mouse sinistro). Costanti in PLAYER: `VELOCITA_SALTO: 7`, `GRAVITA: 22`, `PASSO_DISCESA: 0.35`
- [x] MinimapSystem.js (`src/ui/`): punti cardinali N/E/S/O sul bordo (N rossa). Nord = -Z (yaw 0). Hunter: parte guardando a nord, minimappa piccola **circolare**, ruotante e centrata sul giocatore (`VISTA_RUOTANTE: 40` unità visibili), sguardo sempre in alto. Hermit: parte guardando a sud (`_yaw = π` in Hermit.js), minimappa quadrata fissa col nord in alto. Mappa grande (M): fissa, nord in alto, per entrambi
- [x] Foresta fitta con sentieri: `world/Sentieri.js` (rete di sentieri: spawn + 2 anelli, segmenti curvi, `distanza(x,z)`; terreno colorato lungo i sentieri) e `world/Foresta.js` (bordo mappa con fila di BigTree invalicabile + TallTree sullo sfondo; 520 alberi interni che evitano i sentieri). Costanti in MAPPA: `NUM_ALBERI: 520`, `NUM_CESPUGLI: 320`, `LARGHEZZA_SENTIERO: 4.6`, `SPESSORE_BORDO: 3`
- [x] Nuovi alberi (estendono `Tree`, che ora accetta `opz`: proporzioni, colori, `colpi`, `indistruttibile`): `WhiteTree` (bianco e spesso, abbattibile in 8 colpi, `ALBERO.COLPI_ALBERO_BIANCO`), `TallTree` (altissimo, marrone, indistruttibile), `VeinTree` (normale con vene bianche, indistruttibile). Colori dedicati in minimappa
- [x] Temporaneo: tutti gli alberi abbattibili (`Tree.indistruttibile` forzato a false); usura accetta 5 (giocatore e albero); ambiente più chiaro (luci, fog 0.028, cielo 0x142a1c)
- [x] Risorse: `DropManager.spargiAmbiente()` sparge 70 foglie + 45 pietre; drop sul terreno (`altezzaIn`), scala 2 ed emissivi; inventario max 3 tipi × 5 unità (`MAX_PER_TIPO`)
- [x] Hermit trappole: `1/2/3` cambia tipo (3 bloccata, `TIPI_SBLOCCATI: 2`); click sinistro TENUTO 2s innesca (mina: guarda il terreno entro `RAGGIO_PIAZZAMENTO`; bomba: mira un tronco); E TENUTO 3s su una trappola la disinnesca. Mesh in `systems/TrapMeshes.js`
- [x] AIHunter: scelta casuale arco/accetta rilanciata a ogni attacco; fix cono visivo (guardava all'indietro, quindi non sparava mai)
- [x] Energia corsa (barra gialla nell'HUD sotto la vita; consuma 25/s con Shift, pausa 1s, rigenera 15/s; esaurita → serve 20 per ricorrere) e accovacciamento con C (altezza 1.0, velocità 4, hitbox ridotta, l'AIHunter vede/sente a 0.45× la distanza). Craft frecce spostato da C a **X**. Costanti in PLAYER (`ENERGIA_*`, `ALTEZZA_ACCOVACCIATO`, ...)
- [x] Comandi uniformi Hunter/Hermit (vedi sezione sopra): inventario/raccolta/lancio/uso/Tab in Player+SandboxSystem; C toggle; overlay ferito; AIHunter reagisce alla distrazione (AIHermit no, da fare). Player.js spezzato (178 righe): energia di corsa in `entities/Energia.js` (HUD legge `player.energia`/`_esausto` via getter), fisica verticale in `entities/PlayerFisica.js` (`aggiornaVerticale(pl, delta)`, usata anche dalle IA)
- [x] Potenziamenti armi (sessione armi): tiro carico, 4 frecce (R), headshot, colpo carico, parata, lancio accetta (G), tagliola, rinforzo (Z), catena, bomba che abbatte, fuoco, schiacciamento, pietra-esca. Smoke test headless in Node eseguito; **da provare a mano nel browser** (feeling, bilanciamento)
- [x] Scritta obiettivo centrale all'avvio (HUD `#hud-obiettivo`, svanisce in 7s): Hunter «Trova e uccidi l'eremita», Hermit «Nasconditi dal cacciatore». Timer vsAI spostato sotto la minimappa, a destra (`game.js` `_creaTimer`)
- [x] Anteprima trappola (`systems/AnteprimaTrappola.js`): mentre si tiene il click per innescare, un fantasma semitrasparente (pulsante, più opaco col progresso) mostra dove finirà mina/bomba/tagliola; sparisce a fine innesco o se si smette di mirare. **Da provare nel browser**
- [ ] TrapSystem.js (≈300 righe, da spezzare ancora: piazzamento vs selezione)
- [ ] AI avversario base (per test single-player)
- [ ] Multiplayer locale (stesso schermo)

## Note per Claude
- Aggiorna "Stato implementazione" dopo ogni modifica
- Usa geometrie Three.js built-in, niente modelli .glb
- Se aggiungi una libreria, documentala in Stack
- Testa sempre PointerLock dopo modifiche a InputSystem.js
- **THREE è globale** (impostato da `src/three-global.js`, primo import di game.js) — NON importarlo negli altri moduli
- `this.combattimento` in Hunter è null finché game.js non chiama `impostaCombattimento()`
- Per alberi abbattuti: rimuovi da CollisionSystem (`collisioni.rimuovi(albero)`) e aggiorna le frecce conficcate (`f.cadiATerra()` quando `f.albero.stato === 'affonda'`)
- [x] Ambiente notturno + bosco fitto: notte più scura con la luna come luce principale (`MAPPA.LUNA`: colore, intensità, ambiente, emisfero, fog; `COLORE_CIELO 0x060c10`). `NUM_ALBERI: 1150`, `NUM_CESPUGLI: 850`, `DISTANZA_ALBERI: 1.0`. Loot ambiente ridotto (`MAPPA.LOOT`: 14 foglie, 9 pietre, 7 pezzi di legno)
- [x] Pozzanghere (`world/Pozzanghere.js`, `MAPPA.POZZANGHERE`): dischi sul terreno piano, metà sui sentieri; dentro velocità ×0.5 (`CollisionSystem.inPozzanghera` → `Map.inPozzanghera`); correndo emettono onda sonar blu `'pozzanghera'` sulla minimappa ogni 0.45s. L'IA non è rallentata/non le sente (da fare)
