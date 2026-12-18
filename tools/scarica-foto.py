#!/usr/bin/env python3
"""
Scarica foto reali delle piante da Wikimedia Commons e le collega al database.

Per ogni pianta:
  1. cerca i file nella categoria di Commons del nome scientifico (es. "Category:Malva sylvestris"),
     che è più affidabile di una ricerca libera; se non trova nulla usa la ricerca testuale;
  2. scarta i file che non sono foto (JPEG/PNG) o con licenza non libera;
  3. scarica una miniatura larga 900 px e la salva leggera in img/foto/<id>.webp
     (circa 60–120 KB; se Pillow non è installato la salva in .jpg);
  4. aggiorna data/plants.json: "immagine" punta alla foto, "immagine_credito" riporta
     autore e licenza (obbligatori per le licenze Creative Commons), "immagine_fonte" il link
     alla pagina del file; l'illustrazione SVG resta in "illustrazione" come riserva;
  5. crea tools/anteprima-foto.html per controllare a colpo d'occhio che ogni foto
     ritragga davvero la pianta giusta.

USO (dalla cartella principale del progetto, con la connessione attiva):
    python3 tools/scarica-foto.py                  # tutte le piante senza foto
    python3 tools/scarica-foto.py --pianta malva   # solo una pianta
    python3 tools/scarica-foto.py --pianta malva --alternativa 2   # foto diversa (2ª, 3ª…)
    python3 tools/scarica-foto.py --tutte          # riscarica anche quelle che hanno già una foto
    python3 tools/scarica-foto.py --ripristina malva   # torna all'illustrazione SVG

Facoltativo, per file più leggeri:  pip install pillow
Dopo l'uso: aumenta VERSIONE in sw.js e carica su GitHub img/foto/ e data/plants.json.
"""
import argparse, html, io, json, os, re, sys, time, urllib.parse, urllib.request

RADICE = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DB = os.path.join(RADICE, "data", "plants.json")
CARTELLA_FOTO = os.path.join(RADICE, "img", "foto")
API = "https://commons.wikimedia.org/w/api.php"
# Wikimedia chiede un User-Agent che identifichi lo strumento
UA = "ErbarioPopolareItaliano/1.3 (strumento personale; https://commons.wikimedia.org)"
LICENZE_OK = re.compile(r"^(cc0|cc[ -]by|public domain|pd|attribution|gfdl|free art)", re.I)

try:
    from PIL import Image  # facoltativo
except ImportError:
    Image = None


def api(**parametri):
    parametri.update({"format": "json", "formatversion": "2"})
    url = f"{API}?{urllib.parse.urlencode(parametri)}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def scarica(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def testo(html_str):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", html_str or ""))).strip()


def nomi_da_cercare(p):
    base = p.get("nome_scientifico_ricerca") or p["nome_scientifico"]
    parole = base.replace("(", " ").split()
    # "Citrus × limon (L.) Osbeck" → ["Citrus × limon", "Citrus limon"]
    if len(parole) >= 3 and parole[1] == "×":
        return [f"{parole[0]} × {parole[2]}", f"{parole[0]} {parole[2]}"]
    return [f"{parole[0]} {parole[1]}"]


INFO = dict(prop="imageinfo", iiprop="url|mime|size|extmetadata", iiurlwidth="900",
            iiextmetadatafilter="Artist|LicenseShortName|LicenseUrl")


def candidati(p, quanti=12):
    pagine = []
    for nome in nomi_da_cercare(p):
        dati = api(action="query", generator="categorymembers", gcmtitle=f"Category:{nome}",
                   gcmtype="file", gcmlimit=str(quanti * 2), **INFO)
        pagine = dati.get("query", {}).get("pages", [])
        if pagine:
            break
    if not pagine:  # riserva: ricerca testuale
        nome = nomi_da_cercare(p)[-1]
        dati = api(action="query", generator="search", gsrsearch=f'"{nome}" filetype:bitmap',
                   gsrnamespace="6", gsrlimit=str(quanti * 2), **INFO)
        pagine = sorted(dati.get("query", {}).get("pages", []), key=lambda x: x.get("index", 0))
    risultati = []
    for pg in pagine:
        info = (pg.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        licenza = testo(meta.get("LicenseShortName", {}).get("value"))
        if info.get("mime") not in ("image/jpeg", "image/png"):
            continue
        if not LICENZE_OK.match(licenza or ""):
            continue
        if info.get("width", 0) < 600:
            continue
        titolo = pg["title"].lower()
        if any(x in titolo for x in ("herbarium", "erbario", "illustration", "drawing", "map", "distribution", "köhler", "kohler")):
            continue  # preferiamo foto dal vero, non tavole o mappe
        risultati.append({
            "miniatura": info.get("thumburl") or info["url"],
            "pagina": info.get("descriptionurl"),
            "autore": testo(meta.get("Artist", {}).get("value")) or "autore sconosciuto",
            "licenza": licenza,
            "titolo": pg["title"],
        })
        if len(risultati) >= quanti:
            break
    return risultati


def salva_immagine(dati, pid):
    os.makedirs(CARTELLA_FOTO, exist_ok=True)
    if Image:
        im = Image.open(io.BytesIO(dati)).convert("RGB")
        im.thumbnail((900, 900))
        percorso = os.path.join(CARTELLA_FOTO, f"{pid}.webp")
        im.save(percorso, "WEBP", quality=78, method=4)
    else:
        percorso = os.path.join(CARTELLA_FOTO, f"{pid}.jpg")
        with open(percorso, "wb") as f:
            f.write(dati)
    return os.path.relpath(percorso, RADICE).replace(os.sep, "/")


def anteprima(db):
    righe = []
    for p in db["piante"]:
        if p.get("immagine", "").startswith("img/foto/"):
            righe.append(f'<figure><img src="../{html.escape(p["immagine"])}"><figcaption><b>{html.escape(p["nome_comune"])}</b> '
                         f'<i>{html.escape(p["nome_scientifico"])}</i><br><small>{html.escape(p.get("immagine_credito", ""))}</small><br>'
                         f'<a href="{html.escape(p.get("immagine_fonte", ""))}" target="_blank">pagina del file</a> · '
                         f'<code>--pianta {p["id"]} --alternativa 2</code></figcaption></figure>')
    pagina = ("<!doctype html><meta charset=utf-8><title>Anteprima foto erbario</title><style>body{font-family:system-ui;background:#FAF8F5;margin:20px}"
              "main{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}figure{margin:0;background:#fff;border-radius:10px;overflow:hidden}"
              "img{width:100%;aspect-ratio:4/3;object-fit:cover}figcaption{padding:8px;font-size:13px}code{font-size:11px}</style>"
              "<h1>Controlla che ogni foto ritragga la pianta giusta</h1><p>Se una foto è sbagliata o brutta, esegui il comando indicato sotto di essa.</p>"
              f"<main>{''.join(righe)}</main>")
    with open(os.path.join(RADICE, "tools", "anteprima-foto.html"), "w", encoding="utf-8") as f:
        f.write(pagina)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pianta", help="id della pianta (es. malva)")
    ap.add_argument("--alternativa", type=int, default=1, help="quale candidata usare (1 = la prima)")
    ap.add_argument("--tutte", action="store_true", help="riscarica anche le piante che hanno già una foto")
    ap.add_argument("--ripristina", help="id della pianta da riportare all'illustrazione SVG")
    a = ap.parse_args()

    db = json.load(open(DB, encoding="utf-8"))
    if a.ripristina:
        for p in db["piante"]:
            if p["id"] == a.ripristina and p.get("illustrazione"):
                p["immagine"] = p.pop("illustrazione")
                p["immagine_credito"] = "Illustrazione segnaposto — sostituibile con foto reale"
                p.pop("immagine_fonte", None)
        json.dump(db, open(DB, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        anteprima(db)
        print("Ripristinata l'illustrazione.")
        return

    piante = [p for p in db["piante"] if (not a.pianta or p["id"] == a.pianta)]
    if a.pianta and not piante:
        sys.exit(f"Pianta '{a.pianta}' non trovata. Gli id sono quelli di plants.json (es. malva, iperico).")
    fatte, saltate = 0, []
    for p in piante:
        if not a.pianta and not a.tutte and p.get("immagine", "").startswith("img/foto/"):
            continue
        try:
            lista = candidati(p, max(12, a.alternativa))
            if len(lista) < a.alternativa:
                saltate.append(f"{p['id']} (trovate solo {len(lista)} foto adatte)")
                continue
            scelta = lista[a.alternativa - 1]
            percorso = salva_immagine(scarica(scelta["miniatura"]), p["id"])
        except Exception as e:  # rete, file corrotto…
            saltate.append(f"{p['id']} ({e})")
            continue
        if not p.get("immagine", "").startswith("img/foto/"):
            p["illustrazione"] = p.get("immagine")
        p["immagine"] = percorso
        p["immagine_credito"] = f"Foto: {scelta['autore']} — {scelta['licenza']}, via Wikimedia Commons"
        p["immagine_fonte"] = scelta["pagina"]
        fatte += 1
        print(f"✓ {p['nome_comune']:<22} {percorso}  ({scelta['licenza']})")
        time.sleep(0.5)  # gentilezza verso i server di Wikimedia
    json.dump(db, open(DB, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    anteprima(db)
    print(f"\nFoto salvate: {fatte}.")
    if saltate:
        print("Non riuscite:", *saltate, sep="\n  - ")
    print("Apri tools/anteprima-foto.html (con il server locale avviato: http://localhost:5173/tools/anteprima-foto.html) per controllarle.")
    if not Image:
        print("Suggerimento: 'pip install pillow' per salvare foto più leggere in WebP.")


if __name__ == "__main__":
    main()
