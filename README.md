# Erbario Popolare Italiano — PWA

Archivio culturale ed etnobotanico delle erbe officinali nella tradizione popolare italiana.
Mobile-first, installabile come app, **funziona offline**, nessuna IA a runtime.

> I contenuti hanno scopo esclusivamente storico, culturale ed etnobotanico e non sostituiscono il parere di medico o farmacista.

## Avvio in locale

Non serve installare nulla né compilare: è HTML/CSS/JavaScript a moduli.
Serve però un piccolo server locale (aprendo `index.html` con doppio clic il browser blocca la lettura del JSON e il service worker).

```bash
cd erbario
python3 -m http.server 5173
# oppure:  npx serve -l 5173 .
```

Apri **http://localhost:5173**.
Per provarla sullo smartphone, collegalo alla stessa rete Wi-Fi e apri `http://<IP-del-computer>:5173`
(l'installazione come app e l'offline completo richiedono HTTPS, quindi servono una pubblicazione su un hosting statico come GitHub Pages, Netlify o Cloudflare Pages oppure `localhost`).

## Struttura

```
erbario/
├── index.html              involucro dell'app + modale disclaimer
├── manifest.webmanifest    manifest PWA (nome, icone, colori)
├── sw.js                   service worker: cache offline
├── css/style.css           stile "erbario botanico"
├── js/
│   ├── app.js              router (#/, #/pianta/<id>, #/metodi, #/erbario, #/info) e viste
│   ├── dati.js             caricamento plants.json, ricerca e filtri
│   ├── wikimedia.js        chiamata all'API di Wikimedia Commons
│   ├── timer.js            timer di preparazione (suono, vibrazione, notifica)
│   ├── storage.js          preferiti e disclaimer in localStorage
│   ├── metodi.js           testi della Guida ai metodi base
│   └── util.js             funzioni di supporto
├── data/plants.json        IL DATABASE (61 piante, 99 preparazioni)
├── img/piante/             immagini principali delle piante (SVG segnaposto)
├── img/preparazioni/       aspetto dei risultati (infusi, oleoliti, impacchi…)
├── img/icone/              icone dell'app
└── tools/genera-svg.py     rigenera le illustrazioni segnaposto
```

## Aggiungere una pianta

1. Apri `data/plants.json` e aggiungi un oggetto nell'array `"piante"` (copia una scheda esistente come modello).
2. Campi principali:

| Campo | Note |
|---|---|
| `id` | univoco, minuscolo, senza spazi (diventa l'indirizzo `#/pianta/<id>`) |
| `nome_comune`, `nome_scientifico`, `famiglia` | testo |
| `nome_scientifico_ricerca` | *facoltativo*: nome usato per Wikimedia (utile se il nome ufficiale è cambiato, es. rosmarino) |
| `nomi_dialettali` | `[{ "nome": "...", "area": "..." }]` |
| `immagine`, `immagine_credito` | percorso locale (es. `img/piante/achillea.jpg`) e autore/licenza |
| `parti_usate` | valori tra: `Fiori`, `Foglie`, `Sommità`, `Radici`, `Corteccia`, `Semi/Bacche`, `Frutti`, `Gemme`, `Bulbi/Tuberi`, `Altro` (resine, linfa, stigmi, gambi…) |
| `regioni` | liste libere; compaiono automaticamente nei filtri |
| `usi_tradizionali` | parole chiave per la ricerca |
| `habitat` | `dove`, `periodo_raccolta`, `riconoscimento` (array) |
| `contesto_culturale` | `testo`, `tradizioni_regionali` (`[{regione, testo}]`), `curiosita` (array) |
| `preparazioni` | vedi sotto |
| `avvertenze` | `tossicita`, `controindicazioni` (array), `confusioni` (array) |

Ogni **preparazione**:

```json
{
  "id": "achillea-infuso",
  "tipo": "Infuso",
  "titolo": "Infuso di sommità fiorite",
  "immagine": "img/preparazioni/infuso-dorato.svg",
  "parte": "Sommità fiorite",
  "stato": "Essiccate",
  "dose_popolare": "1 cucchiaino per tazza",
  "dose_standard": "2 g in 200 ml",
  "solvente": "Acqua",
  "temperatura": "Acqua appena bollita, a fuoco spento",
  "procedimento": [
    { "testo": "Versare l'acqua sulla pianta." },
    { "testo": "Coprire e lasciare in infusione.", "timer_min": 8, "timer_label": "Infusione" }
  ],
  "tempo_totale": "facoltativo, per macerazioni lunghe",
  "conservazione": "...",
  "note_sicurezza": "..."
}
```

- `tipo` deve essere uno di: `Infuso`, `Decotto`, `Macerato a freddo`, `Oleolito`, `Tintura/Alcolito`, `Impacco/Cataplasma`, `Miele/Enolito` (così funzionano i filtri).
- `usi`: elenco dei disturbi per cui la preparazione era usata (es. `["mal di testa", "sonno"]`). Collega la preparazione alla ricerca per disturbo e alla lista "Disturbo (uso tradizionale)".
- Ogni passo con `timer_min` mostra automaticamente il pulsante **"Avvia timer N min"**.
- Se ometti `immagine`, viene usata quella predefinita del tipo.

3. **Aumenta `VERSIONE` in `sw.js`** (es. `erbario-v1.0.1`): così i dispositivi che hanno già l'app scaricano i nuovi dati e le nuove immagini.
4. Verifica che il JSON sia valido: `python3 -m json.tool data/plants.json > /dev/null`.

## Ricerca per disturbo

La ricerca capisce frasi come «ho il mal di testa, come si preparava?». Il dizionario si trova in `js/ricerca.js`:
- `SINONIMI`: per ogni disturbo, le frasi che l'utente può scrivere (`frasi`) e le parole da cercare negli `usi` delle schede (`cerca`). Una voce compare nella lista dei filtri solo se almeno una preparazione la usa.
- `PAROLE_VUOTE`: parole di contorno ignorate ("ho", "come", "preparavano"…).

## Sostituire le immagini con foto reali

- Metti la foto in `img/piante/` o `img/preparazioni/` (JPG/WebP, circa 800–1200 px di lato, sotto i 200 KB).
- Aggiorna il percorso in `plants.json` e il campo `immagine_credito` (autore e licenza).
- Il service worker mette in cache **automaticamente** tutte le immagini `img/...` citate nel JSON: non devi elencarle a mano.
- Per rigenerare le illustrazioni segnaposto: `python3 tools/genera-svg.py`. Per una nuova pianta basta aggiungere una riga a `PIANTE_GENERICHE` (tipo di foglie, di fiori/frutti e colori).

## Foto online (Wikimedia Commons)

Il pulsante **"Cerca altre foto reali online"** chiama
`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch="<nome scientifico>" filetype:bitmap&gsrnamespace=6&prop=imageinfo...`
e mostra miniature, autore e licenza di ogni file (link alla pagina originale). Non serve alcuna chiave.
Con la connessione assente, l'app lo segnala; le miniature già viste restano in una cache separata (max 120).

## Note sui contenuti

Le schede sono un punto di partenza redatto a scopo divulgativo: nomi dialettali, dosi e attribuzioni regionali variano molto da paese a paese. Prima di una pubblicazione è consigliabile verificarli con fonti etnobotaniche (raccolte regionali, erbari storici, pubblicazioni universitarie) e aggiungere la bibliografia.
