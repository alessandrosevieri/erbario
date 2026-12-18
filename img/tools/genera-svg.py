#!/usr/bin/env python3
"""
Genera le illustrazioni SVG segnaposto dell'erbario:
  - img/piante/<id>.svg          → tavola botanica stilizzata per ogni pianta
  - img/preparazioni/<tipo>.svg  → aspetto del risultato (infusi, oleoliti, impacchi...)

Uso:  python3 tools/genera-svg.py   (dalla cartella principale del progetto)
Le immagini sono pensate per essere sostituite con foto reali: basta cambiare
il percorso "immagine" in data/plants.json.
"""
import math, os

BASE = os.path.join(os.path.dirname(__file__), "..", "img")
CARTA, BOSCO, TERRA, INCHIOSTRO = "#FAF8F5", "#2D4A3E", "#B86B4B", "#2B2B2B"


def cornice(contenuto, titolo, latino, w=400, h=400):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img" aria-label="{titolo}">
  <defs>
    <radialGradient id="carta" cx="50%" cy="45%" r="70%">
      <stop offset="0" stop-color="#FFFDF9"/><stop offset="1" stop-color="#EFE8DC"/>
    </radialGradient>
  </defs>
  <rect width="{w}" height="{h}" fill="url(#carta)"/>
  <rect x="12" y="12" width="{w-24}" height="{h-24}" fill="none" stroke="{BOSCO}" stroke-opacity=".35" stroke-width="1.5"/>
  <rect x="18" y="18" width="{w-36}" height="{h-36}" fill="none" stroke="{BOSCO}" stroke-opacity=".18"/>
  {contenuto}
  <text x="{w/2}" y="{h-44}" text-anchor="middle" font-family="Georgia, serif" font-size="20" fill="{BOSCO}">{titolo}</text>
  <text x="{w/2}" y="{h-24}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="13" fill="{TERRA}">{latino}</text>
</svg>'''


def stelo(x0, y0, x1, y1, curva=20, col="#4F6B4A", w=3):
    mx, my = (x0 + x1) / 2 + curva, (y0 + y1) / 2
    return f'<path d="M{x0},{y0} Q{mx},{my} {x1},{y1}" stroke="{col}" stroke-width="{w}" fill="none" stroke-linecap="round"/>'


def foglia(cx, cy, ang, lung, larg, col="#5E7F58", vena=True):
    """Foglia ellittica appuntita ruotata di 'ang' gradi, con base in (cx,cy)."""
    d = (f"M0,0 C{larg},{-lung*0.25} {larg*0.8},{-lung*0.8} 0,{-lung} "
         f"C{-larg*0.8},{-lung*0.8} {-larg},{-lung*0.25} 0,0Z")
    v = f'<path d="M0,0 L0,{-lung*0.92}" stroke="#3E5A3A" stroke-width="1" opacity=".6"/>' if vena else ""
    return f'<g transform="translate({cx},{cy}) rotate({ang})"><path d="{d}" fill="{col}" stroke="#3E5A3A" stroke-width=".8"/>{v}</g>'


def fiore5(cx, cy, r, col, centro="#F2D16B", petalo_largo=0.62, bordo="#00000022"):
    p = []
    for i in range(5):
        a = i * 72
        p.append(f'<ellipse cx="0" cy="{-r*0.55}" rx="{r*petalo_largo*0.6}" ry="{r*0.55}" '
                 f'fill="{col}" stroke="{bordo}" transform="rotate({a})"/>')
    return f'<g transform="translate({cx},{cy})">{"".join(p)}<circle r="{r*0.22}" fill="{centro}"/></g>'


def margherita(cx, cy, r, ligule="#FFFFFF", centro="#F1B82D", n=16):
    p = "".join(
        f'<ellipse cx="0" cy="{-r*0.62}" rx="{r*0.13}" ry="{r*0.42}" fill="{ligule}" stroke="#00000018" transform="rotate({i*360/n})"/>'
        for i in range(n))
    return f'<g transform="translate({cx},{cy})">{p}<circle r="{r*0.34}" fill="{centro}"/></g>'


# ---------------------------------------------------------------- piante
def malva():
    c = stelo(200, 330, 190, 90, 30)
    for (x, y, a) in [(196, 270, -55), (192, 220, 50), (190, 170, -50)]:
        # foglia palmato-lobata: 5 lobi
        lobi = "".join(foglia(0, 0, k, 42, 20, "#6E8F5E", False) for k in (-70, -35, 0, 35, 70))
        c += stelo(x, y, x + (40 if a > 0 else -40), y - 25, 0, "#4F6B4A", 2)
        c += f'<g transform="translate({x + (40 if a > 0 else -40)},{y-25}) rotate({a})">{lobi}</g>'
    c += fiore5(190, 90, 46, "#B57EC2", "#F5EEF8")
    c += fiore5(245, 140, 30, "#C48FD0", "#F5EEF8")
    # venature petali
    c += "".join(f'<path d="M190,90 L{190+40*math.sin(math.radians(i*72+o))},{90-40*math.cos(math.radians(i*72+o))}" stroke="#6D3B7A" stroke-width=".8" opacity=".5"/>'
                 for i in range(5) for o in (-8, 0, 8))
    return c


def iperico():
    c = stelo(200, 330, 200, 110, 10)
    for i, y in enumerate(range(300, 150, -30)):
        c += foglia(200, y, -70, 34, 10, "#6B8A56") + foglia(200, y, 70, 34, 10, "#6B8A56")
    for (x, y, r) in [(200, 105, 30), (160, 135, 22), (240, 135, 22), (180, 90, 14), (225, 85, 14)]:
        c += stelo(200, 150, x, y, 0, "#4F6B4A", 2)
        c += fiore5(x, y, r, "#F2C230", "#E2A11C", 0.75)
        c += "".join(f'<line x1="{x}" y1="{y}" x2="{x+r*0.5*math.cos(t)}" y2="{y+r*0.5*math.sin(t)}" stroke="#C78A12" stroke-width=".8"/>'
                     for t in [k * 0.5 for k in range(13)])
        c += "".join(f'<circle cx="{x+r*0.95*math.cos(math.radians(k*72-90))}" cy="{y+r*0.95*math.sin(math.radians(k*72-90))}" r="1.4" fill="#222"/>'
                     for k in range(5))
    return c


def rosmarino():
    c = ""
    for (x0, x1, cur) in [(200, 170, -25), (200, 230, 25), (200, 200, 5)]:
        c += stelo(x0, 330, x1, 90, cur, "#6B5A3E", 3)
        for t in range(12):
            y = 315 - t * 19
            x = x0 + (x1 - x0) * (t / 12)
            c += f'<line x1="{x}" y1="{y}" x2="{x-22}" y2="{y-8}" stroke="#3E5E48" stroke-width="3.2" stroke-linecap="round"/>'
            c += f'<line x1="{x}" y1="{y}" x2="{x+22}" y2="{y-8}" stroke="#4C6E55" stroke-width="3.2" stroke-linecap="round"/>'
    for (x, y) in [(176, 130), (224, 150), (205, 110), (186, 180), (220, 200)]:
        c += f'<path d="M{x},{y} q8,-12 16,-2 q-6,4 -16,2z" fill="#8FA8D8"/><circle cx="{x+3}" cy="{y-2}" r="3" fill="#A9BCE6"/>'
    return c


def camomilla():
    c = ""
    for (x, y, cur) in [(160, 120, -20), (200, 95, 5), (245, 130, 20), (215, 165, 15), (180, 170, -10)]:
        c += stelo(200, 330, x, y, cur, "#5E7F58", 2)
    for (x, y) in [(195, 290), (185, 250), (215, 230), (205, 270)]:
        for k in range(-3, 4):
            c += f'<line x1="{x}" y1="{y}" x2="{x+k*9}" y2="{y-28}" stroke="#6E9460" stroke-width="1.6"/>'
    for (x, y, r) in [(160, 120, 28), (200, 95, 32), (245, 130, 26), (215, 165, 22), (180, 170, 20)]:
        c += margherita(x, y, r)
    return c


def tarassaco():
    c = ""
    for a in range(-80, 81, 32):
        # foglia runcinata (lobi a denti)
        pts = []
        for i in range(9):
            t = i / 8
            w = 18 * math.sin(math.pi * t) * (1.4 if i % 2 else 0.7)
            pts.append((w, -t * 130))
        dx = " ".join(f"L{p[0]:.1f},{p[1]:.1f}" for p in pts)
        sx = " ".join(f"L{-p[0]*0.8:.1f},{p[1]:.1f}" for p in reversed(pts))
        c += f'<g transform="translate(200,330) rotate({a})"><path d="M0,0 {dx} {sx}Z" fill="#6A9255" stroke="#3E5A3A" stroke-width=".8"/></g>'
    c += stelo(200, 330, 160, 110, -15, "#8AA86E", 3) + stelo(200, 330, 250, 95, 15, "#8AA86E", 3)
    c += margherita(160, 110, 34, "#F3C62A", "#E8A913", 30)
    # soffione
    c += '<g transform="translate(250,95)">' + "".join(
        f'<line x1="0" y1="0" x2="{30*math.cos(math.radians(k*12))}" y2="{30*math.sin(math.radians(k*12))}" stroke="#BDB6A6" stroke-width=".8"/>'
        f'<circle cx="{30*math.cos(math.radians(k*12))}" cy="{30*math.sin(math.radians(k*12))}" r="2.4" fill="#fff" stroke="#CFC8B8" stroke-width=".5"/>'
        for k in range(30)) + '<circle r="4" fill="#8C7A5A"/></g>'
    return c


def salvia():
    c = stelo(200, 330, 200, 90, 5, "#7A8A70", 3)
    for i, y in enumerate([300, 255, 210]):
        for s in (-1, 1):
            c += f'<g transform="translate(200,{y}) rotate({s*62})"><path d="M0,0 C22,-20 20,-80 0,-95 C-20,-80 -22,-20 0,0Z" fill="#93A592" stroke="#5D6F5B"/>' + \
                 "".join(f'<path d="M0,{-k*12} l{9},-8 M0,{-k*12} l-9,-8" stroke="#6F826D" stroke-width=".8"/>' for k in range(1, 7)) + "</g>"
    for k in range(7):
        y = 170 - k * 13
        for s in (-1, 1):
            c += f'<path d="M200,{y} q{s*10},-4 {s*16},4 q{-s*6},3 {-s*16},-4z" fill="#7E62B3"/>'
    return c


def ortica():
    c = stelo(200, 330, 200, 80, 8, "#4F6B4A", 3.5)
    for y in [295, 245, 195, 145]:
        for s in (-1, 1):
            pts = []
            for i in range(13):
                t = i / 12
                w = 26 * math.sin(math.pi * t ** 0.8) * (1.15 if i % 2 else 0.9)
                pts.append((w, -t * 70))
            dx = " ".join(f"L{p[0]:.1f},{p[1]:.1f}" for p in pts)
            sx = " ".join(f"L{-p[0]:.1f},{p[1]:.1f}" for p in reversed(pts))
            c += f'<g transform="translate(200,{y}) rotate({s*58})"><path d="M0,0 {dx} {sx}Z" fill="#4E7A45" stroke="#2F4A2B" stroke-width=".8"/><path d="M0,0 L0,-64" stroke="#2F4A2B" stroke-width=".8"/></g>'
        # infiorescenze pendenti
        for s in (-1, 1):
            c += f'<path d="M200,{y-6} q{s*25},10 {s*30},40" stroke="#8AA06A" stroke-width="3" fill="none" stroke-dasharray="2 2"/>'
    return c


def biancospino():
    c = stelo(200, 340, 190, 70, -40, "#6B4E3A", 4) + stelo(195, 230, 280, 150, 0, "#6B4E3A", 3)
    c += '<line x1="196" y1="260" x2="176" y2="250" stroke="#6B4E3A" stroke-width="2"/>'
    for (x, y, a) in [(193, 280, -50), (198, 200, 60), (250, 170, -20), (185, 150, -60)]:
        lobi = "".join(foglia(0, 0, k, 30, 12, "#5E8550", False) for k in (-45, -15, 15, 45))
        c += f'<g transform="translate({x},{y}) rotate({a})">{lobi}</g>'
    for (cx, cy) in [(190, 90), (150, 120)]:
        for k in range(6):
            x = cx + 22 * math.cos(k * 1.05)
            y = cy + 16 * math.sin(k * 1.05)
            c += fiore5(x, y, 13, "#FFFFFF", "#D88AA0", 0.8, "#CFC6B8")
    for k in range(6):
        x = 280 + 16 * math.cos(k * 1.05)
        y = 160 + 12 * math.sin(k * 1.05)
        c += f'<ellipse cx="{x}" cy="{y}" rx="7" ry="8.5" fill="#B5342C"/><circle cx="{x-2}" cy="{y-3}" r="1.8" fill="#fff" opacity=".5"/>'
    return c


PIANTE = {
    "malva": ("Malva selvatica", "Malva sylvestris", malva),
    "iperico": ("Iperico", "Hypericum perforatum", iperico),
    "rosmarino": ("Rosmarino", "Salvia rosmarinus", rosmarino),
    "camomilla": ("Camomilla", "Matricaria chamomilla", camomilla),
    "tarassaco": ("Tarassaco", "Taraxacum officinale", tarassaco),
    "salvia": ("Salvia", "Salvia officinalis", salvia),
    "ortica": ("Ortica", "Urtica dioica", ortica),
    "biancospino": ("Biancospino", "Crataegus monogyna", biancospino),
}

# ---------------------------------------------------------- preparazioni
def tazza(liquido, schiuma=None, fiori=None):
    s = f'''<ellipse cx="200" cy="300" rx="120" ry="22" fill="#E6DED0"/>
  <path d="M110,170 L120,280 Q200,305 280,280 L290,170Z" fill="#FFFFFF" stroke="#CFC6B8" stroke-width="2"/>
  <path d="M290,195 q45,5 35,45 q-8,30 -42,28" fill="none" stroke="#CFC6B8" stroke-width="9"/>
  <ellipse cx="200" cy="172" rx="88" ry="14" fill="{liquido}"/>
  <ellipse cx="185" cy="168" rx="40" ry="4" fill="#fff" opacity=".35"/>'''
    if fiori:
        s += "".join(f'<circle cx="{170+i*18}" cy="{171+(i%2)*3}" r="4" fill="{fiori}"/>' for i in range(4))
    s += "".join(f'<path d="M{170+i*30},150 q-12,-20 0,-40 q12,-20 0,-40" stroke="#B9B2A5" stroke-width="2.5" fill="none" opacity=".6"/>' for i in range(3))
    return s


def barattolo(liquido, contenuto="", etichetta=""):
    return f'''<ellipse cx="200" cy="315" rx="100" ry="14" fill="#E6DED0"/>
  <rect x="125" y="95" width="150" height="25" rx="5" fill="#9A7B4F"/>
  <path d="M120,125 h160 v175 q0,14 -14,14 h-132 q-14,0 -14,-14Z" fill="#FFFFFF" fill-opacity=".55" stroke="#B9B2A5" stroke-width="2"/>
  <path d="M124,150 h152 v148 q0,12 -12,12 h-128 q-12,0 -12,-12Z" fill="{liquido}" opacity=".9"/>
  {contenuto}
  <rect x="135" y="130" width="12" height="170" rx="6" fill="#fff" opacity=".35"/>
  {f'<rect x="155" y="215" width="90" height="40" rx="4" fill="{CARTA}" stroke="#B9B2A5"/><text x="200" y="240" text-anchor="middle" font-family="Georgia, serif" font-size="13" fill="{BOSCO}">{etichetta}</text>' if etichetta else ""}'''


def bottiglia(liquido, etichetta):
    return f'''<ellipse cx="200" cy="318" rx="70" ry="10" fill="#E6DED0"/>
  <rect x="186" y="70" width="28" height="24" rx="3" fill="#9A7B4F"/>
  <path d="M188,94 h24 v40 q48,20 48,70 v100 q0,10 -10,10 h-100 q-10,0 -10,-10 v-100 q0,-50 48,-70Z" fill="#FFFFFF" fill-opacity=".5" stroke="#B9B2A5" stroke-width="2"/>
  <path d="M143,190 q10,-30 57,-46 q47,16 57,46 v112 q0,8 -8,8 h-98 q-8,0 -8,-8Z" fill="{liquido}" opacity=".88"/>
  <rect x="160" y="225" width="80" height="45" rx="4" fill="{CARTA}" stroke="#B9B2A5"/>
  <text x="200" y="252" text-anchor="middle" font-family="Georgia, serif" font-size="13" fill="{BOSCO}">{etichetta}</text>'''


def rametti(col="#5E7F58", n=7):
    return "".join(foglia(150 + i * 17, 300 - (i % 3) * 30, (i * 37) % 60 - 30, 50, 10, col) for i in range(n))


def fiorellini(col, n=14):
    return "".join(fiore5(140 + (i * 47) % 120, 170 + (i * 31) % 120, 9, col, "#E0A400", 0.8) for i in range(n))


PREPARAZIONI = {
    "infuso-dorato": ("Infuso", "acqua calda a fuoco spento", tazza("#E2B04A", fiori="#F0D46A")),
    "infuso-verde": ("Infuso", "acqua calda a fuoco spento", tazza("#A9B76A", fiori="#6E8F5E")),
    "infuso-viola": ("Infuso di malva", "azzurro-violaceo", tazza("#7C79B8", fiori="#B57EC2")),
    "decotto": ("Decotto", "bollitura di radici e cortecce", '''<ellipse cx="200" cy="305" rx="130" ry="16" fill="#E6DED0"/>
  <path d="M95,170 h210 v115 q0,18 -18,18 h-174 q-18,0 -18,-18Z" fill="#8C8A84" stroke="#5E5C58" stroke-width="2"/>
  <rect x="60" y="180" width="38" height="10" rx="5" fill="#5E5C58"/><rect x="302" y="180" width="38" height="10" rx="5" fill="#5E5C58"/>
  <ellipse cx="200" cy="172" rx="104" ry="14" fill="#9C6A2E"/>''' + "".join(
        f'<rect x="{140+i*22}" y="{166+(i%2)*4}" width="16" height="4" rx="2" fill="#5C3D1E" transform="rotate({i*17} {148+i*22} 168)"/>' for i in range(6)) + "".join(
        f'<circle cx="{150+i*25}" cy="{160-(i%3)*8}" r="{3+(i%2)*2}" fill="none" stroke="#C9A97A"/>' for i in range(5)) + "".join(
        f'<path d="M{150+i*35},140 q-12,-20 0,-40 q12,-20 0,-40" stroke="#B9B2A5" stroke-width="2.5" fill="none" opacity=".6"/>' for i in range(3))),
    "macerato": ("Macerato a freddo", "acqua fredda, una notte", barattolo("#E9E3C9", fiorellini("#FFFFFF", 10), "")),
    "oleolito-rosso": ("Oleolito di iperico", "olio rosso rubino", barattolo("#A3201B", fiorellini("#F2C230", 8), "")),
    "oleolito-giallo": ("Oleolito", "olio dorato", barattolo("#D9B53B", fiorellini("#FFFFFF", 9), "")),
    "oleolito-verde": ("Oleolito", "olio verde-oro", barattolo("#9DA542", rametti("#3E5E48", 8), "")),
    "tintura": ("Tintura / Liquore", "alcol o grappa", bottiglia("#8E2A23", "Liquore")),
    "enolito": ("Enolito", "vino aromatizzato", bottiglia("#E4CF7A", "Vino")),
    "miele": ("Miele aromatizzato", "miele o sciroppo di fiori", barattolo("#E8A51F", "", "Miele")),
    "impacco": ("Impacco / Cataplasma", "foglie tiepide in garza", '''<ellipse cx="200" cy="290" rx="140" ry="22" fill="#E6DED0"/>
  <path d="M90,200 q110,-40 220,0 q10,50 -10,80 q-100,20 -200,0 q-20,-30 -10,-80Z" fill="#F4EFE6" stroke="#CFC6B8" stroke-width="2"/>''' + "".join(
        f'<line x1="{100+i*14}" y1="190" x2="{100+i*14}" y2="285" stroke="#E2DACC" stroke-width="1"/>' for i in range(15)) +
        "".join(foglia(130 + i * 28, 260 - (i % 2) * 20, -60 + i * 22, 55, 18, "#6E8F5E") for i in range(6))
        + '<path d="M100,215 q100,-30 200,0" stroke="#CFC6B8" fill="none" stroke-dasharray="4 3"/>'),
}


# ------------------------------------------------ generatore generico
# Per le nuove piante basta una riga in PIANTE_GENERICHE con: foglie, fiori e colori.
def _foglie(tipo, col, scala=1.0):
    out = ""
    ys = [300, 260, 220, 180, 145]
    for i, y in enumerate(ys):
        for s in (-1, 1):
            a = s * (60 - i * 4)
            if tipo == "lanceolate":
                out += foglia(200, y, a, 55 * scala, 9 * scala, col)
            elif tipo == "ovate":
                out += foglia(200, y, a, 46 * scala, 20 * scala, col)
            elif tipo == "cuore":
                out += f'<g transform="translate(200,{y}) rotate({a})"><path d="M0,0 C30,-5 34,-45 0,-60 C-34,-45 -30,-5 0,0Z" fill="{col}" stroke="#3E5A3A" stroke-width=".8"/><path d="M0,0 L0,-55" stroke="#3E5A3A" opacity=".5"/></g>'
            elif tipo == "aghi":
                out += f'<line x1="200" y1="{y}" x2="{200 + s*26}" y2="{y-10}" stroke="{col}" stroke-width="3" stroke-linecap="round"/>'
            elif tipo == "piume":
                out += "".join(f'<line x1="{200 + s*k*7}" y1="{y - k*3}" x2="{200 + s*k*7 + s*4}" y2="{y - k*3 - 9}" stroke="{col}" stroke-width="1.6"/>' for k in range(1, 6))
                out += f'<line x1="200" y1="{y}" x2="{200 + s*38}" y2="{y-15}" stroke="{col}" stroke-width="1.8"/>'
            elif tipo == "composte":
                out += f'<g transform="translate(200,{y}) rotate({a})"><line x1="0" y1="0" x2="0" y2="-62" stroke="#4F6B4A" stroke-width="1.5"/>' + \
                       "".join(foglia(0, -14 - k * 14, 55 * side, 18 * scala, 7 * scala, col) for k in range(3) for side in (-1, 1)) + \
                       foglia(0, -58, 0, 18 * scala, 7 * scala, col) + "</g>"
            elif tipo == "filiformi":
                out += "".join(f'<path d="M200,{y} q{s*(12+k*6)},-10 {s*(22+k*10)},{-28+k*4}" stroke="{col}" stroke-width="1.3" fill="none"/>' for k in range(4))
        if tipo == "rosetta" and i == 0:
            for a in range(-75, 76, 25):
                out += f'<g transform="translate(200,335) rotate({a})"><path d="M0,0 C16,-30 14,-90 0,-120 C-14,-90 -16,-30 0,0Z" fill="{col}" stroke="#3E5A3A" stroke-width=".8"/>' + \
                       "".join(f'<path d="M{k*3},-4 Q{k*5},-60 0,-115" stroke="#3E5A3A" stroke-width=".6" fill="none" opacity=".6"/>' for k in (-2, -1, 0, 1, 2)) + "</g>"
            break
    return out


def _fiori(tipo, col, centro="#F2D16B"):
    out = ""
    if tipo == "spiga":
        for k in range(10):
            y = 135 - k * 8
            out += f'<ellipse cx="{200 + (k%2)*6 - 3}" cy="{y}" rx="5.5" ry="4.5" fill="{col}"/>'
    elif tipo == "ombrella":
        for k in range(9):
            ang = math.radians(-160 + k * 17.5)
            x, y = 200 + 55 * math.cos(ang), 125 + 30 * math.sin(ang)
            out += f'<line x1="200" y1="135" x2="{x}" y2="{y}" stroke="#6E8F5E" stroke-width="1.2"/>'
            out += "".join(f'<circle cx="{x + 6*math.cos(j)}" cy="{y + 6*math.sin(j) - 3}" r="2.6" fill="{col}"/>' for j in range(0, 7))
    elif tipo == "corimbo":
        for k in range(22):
            x, y = 200 + 48 * math.cos(k * 2.4) * (k / 22) ** .5, 110 + 20 * math.sin(k * 2.4) * (k / 22) ** .5
            out += fiore5(x, y, 7, col, centro, 0.8, "#00000010")
    elif tipo == "cinque":
        for (x, y, r) in [(200, 105, 28), (160, 135, 20), (240, 130, 20)]:
            out += stelo(200, 150, x, y, 0, "#4F6B4A", 2) + fiore5(x, y, r, col, centro, 0.75)
    elif tipo == "margherita":
        for (x, y, r) in [(200, 100, 30), (158, 132, 22), (244, 128, 24)]:
            out += stelo(200, 160, x, y, 0, "#4F6B4A", 2) + margherita(x, y, r, col, centro, 18)
    elif tipo == "bacche":
        for k in range(9):
            x, y = 200 + 30 * math.cos(k * 0.7), 110 + 22 * math.sin(k * 0.7)
            out += f'<line x1="200" y1="140" x2="{x}" y2="{y}" stroke="#6B4E3A" stroke-width="1.2"/><ellipse cx="{x}" cy="{y}" rx="7" ry="8" fill="{col}"/><circle cx="{x-2}" cy="{y-3}" r="1.8" fill="#fff" opacity=".5"/>'
    elif tipo == "brattea":
        for (x, y, a) in [(170, 120, -30), (235, 115, 30)]:
            out += f'<g transform="translate({x},{y}) rotate({a})"><path d="M0,0 C8,-15 8,-45 0,-60 C-8,-45 -8,-15 0,0Z" fill="#CFD9A8" stroke="#9AAA6E"/></g>'
            out += "".join(fiore5(x + 14 * math.cos(j), y + 10 + 8 * math.sin(j), 7, col, "#C9A43A", 0.8) for j in range(4))
    elif tipo == "palchi":
        for y in (150, 120, 90):
            out += "".join(f'<path d="M200,{y} l{s*10},{-4} l{s*16},-14 l{-s*4},18z" fill="{col}"/>' for s in (-1, 1))
    elif tipo == "amenti":
        for (x, y) in [(170, 120), (232, 110), (200, 90)]:
            out += f'<rect x="{x-5}" y="{y-18}" width="10" height="36" rx="5" fill="{col}"/>' + \
                   "".join(f'<circle cx="{x + (k%2)*4 - 2}" cy="{y - 14 + k*4}" r="1.4" fill="#fff" opacity=".7"/>' for k in range(8))
    elif tipo == "frutti":
        for (x, y, r) in [(170, 125, 17), (228, 118, 19), (200, 92, 15)]:
            out += f'<line x1="200" y1="150" x2="{x}" y2="{y}" stroke="#6B4E3A" stroke-width="1.5"/><circle cx="{x}" cy="{y}" r="{r}" fill="{col}"/><ellipse cx="{x-r*.35}" cy="{y-r*.35}" rx="{r*.25}" ry="{r*.35}" fill="#fff" opacity=".35"/>'
    elif tipo == "agrumi":
        for (x, y) in [(172, 128), (230, 120)]:
            out += f'<ellipse cx="{x}" cy="{y}" rx="19" ry="23" fill="{col}"/><circle cx="{x}" cy="{y-24}" r="3" fill="{col}"/><ellipse cx="{x-6}" cy="{y-8}" rx="4" ry="7" fill="#fff" opacity=".35"/>'
        out += fiore5(200, 92, 11, "#FFFFFF", "#F2D16B", 0.8, "#D9D0BE")
    elif tipo == "coni":
        for (x, y) in [(172, 125), (230, 118), (200, 92)]:
            out += f'<line x1="200" y1="150" x2="{x}" y2="{y}" stroke="#6E8F5E" stroke-width="1.2"/>' + "".join(
                f'<ellipse cx="{x}" cy="{y - 9 + k*6}" rx="{9 - abs(k-1.5)*1.5}" ry="5" fill="{col}" stroke="#8C9A4A" stroke-width=".6"/>' for k in range(4))
    elif tipo == "ricci":
        for (x, y) in [(172, 125), (230, 118)]:
            out += f'<circle cx="{x}" cy="{y}" r="17" fill="{col}"/>' + "".join(
                f'<line x1="{x + 15*math.cos(j*0.42)}" y1="{y + 15*math.sin(j*0.42)}" x2="{x + 24*math.cos(j*0.42)}" y2="{y + 24*math.sin(j*0.42)}" stroke="{col}" stroke-width="1.3"/>' for j in range(15))
    elif tipo == "pannocchia":
        out += '<path d="M200,150 C176,120 180,70 200,55 C220,70 224,120 200,150Z" fill="#6F9A4E"/>'
        out += "".join(f'<circle cx="{192 + (k%3)*8}" cy="{80 + (k//3)*9}" r="3.6" fill="{col}"/>' for k in range(18))
        out += "".join(f'<path d="M200,58 q{-12+i*6},-22 {-18+i*9},-30" stroke="#D9B98A" stroke-width="1.2" fill="none"/>' for i in range(5))
    elif tipo == "baccelli":
        for (x, y, a) in [(175, 120, 15), (225, 118, -15), (200, 100, 0)]:
            out += f'<g transform="translate({x},{y}) rotate({a})"><rect x="-5" y="0" width="10" height="48" rx="5" fill="{col}"/></g>'
    elif tipo == "noci":
        for (x, y) in [(175, 120), (225, 115)]:
            out += f'<ellipse cx="{x}" cy="{y}" rx="20" ry="23" fill="{col}"/><ellipse cx="{x-6}" cy="{y-8}" rx="5" ry="7" fill="#fff" opacity=".25"/>'
    return out


def generica(foglie, col_foglie, fiori, col_fiori, centro="#F2D16B", fusto="#4F6B4A"):
    if foglie == "pale":  # fico d'India: pale ovali sovrapposte
        out = ""
        for (x, y, a, w, h) in [(200, 280, 0, 46, 62), (160, 205, -25, 36, 50), (240, 200, 25, 36, 50), (200, 160, 0, 30, 42)]:
            out += f'<ellipse cx="{x}" cy="{y}" rx="{w}" ry="{h}" transform="rotate({a} {x} {y})" fill="{col_foglie}" stroke="#4E6E3A"/>' + \
                   "".join(f'<circle cx="{x + w*0.6*math.cos(j*1.3)}" cy="{y + h*0.6*math.sin(j*1.3)}" r="1.3" fill="#F3E9C6"/>' for j in range(8))
        for (x, y) in [(170, 150), (232, 146), (200, 112)]:
            out += f'<ellipse cx="{x}" cy="{y}" rx="10" ry="14" fill="{col_fiori}"/>'
        return out
    out = stelo(200, 335, 200, 120, 6, fusto, 3) + _foglie(foglie, col_foglie) + _fiori(fiori, col_fiori, centro)
    if fiori == "tuberi":
        out += '<rect x="40" y="296" width="320" height="2" fill="#B59A74"/>' + "".join(
            f'<ellipse cx="{x}" cy="{y}" rx="18" ry="12" fill="#C9A26B" stroke="#9C7A48"/>' for (x, y) in [(165, 312), (238, 314), (200, 322)])
    if fiori == "bulbo":
        out = '<path d="M200,335 C160,330 165,280 200,262 C235,280 240,330 200,335Z" fill="' + col_fiori + '" stroke="#7A3B4E"/>' + \
              "".join(f'<path d="M200,262 q{-6+i*4},-60 {-10+i*6},-130" stroke="#5E8A4E" stroke-width="5" fill="none" stroke-linecap="round"/>' for i in range(4)) + \
              "".join(f'<circle cx="{200 + 18*math.cos(j*0.6)}" cy="{118 + 18*math.sin(j*0.6)}" r="3" fill="#F2EEE6"/>' for j in range(11))
    return out


PIANTE_GENERICHE = {
    "lavanda": ("Lavanda", "Lavandula angustifolia", ("aghi", "#8A9C8C", "spiga", "#8E72C2")),
    "menta": ("Menta piperita", "Mentha × piperita", ("ovate", "#4F8A4C", "spiga", "#C7A4D6")),
    "melissa": ("Melissa", "Melissa officinalis", ("cuore", "#7FAE55", "corimbo", "#F4F0E6", "#E8DCC2")),
    "finocchio": ("Finocchio selvatico", "Foeniculum vulgare", ("filiformi", "#7FA05A", "ombrella", "#E6C531")),
    "alloro": ("Alloro", "Laurus nobilis", ("lanceolate", "#3F6A3D", "bacche", "#1E1E28")),
    "sambuco": ("Sambuco", "Sambucus nigra", ("composte", "#5D8A4E", "corimbo", "#F6F0D8", "#E9DDAA")),
    "tiglio": ("Tiglio", "Tilia cordata", ("cuore", "#6A9A52", "brattea", "#EEDC8A")),
    "calendula": ("Calendula", "Calendula officinalis", ("lanceolate", "#7AA35E", "margherita", "#F08A1C", "#C25A12")),
    "timo": ("Timo", "Thymus vulgaris", ("aghi", "#6E8467", "corimbo", "#D6A3D0", "#B97FB4")),
    "achillea": ("Achillea", "Achillea millefolium", ("piume", "#5E8A4E", "corimbo", "#FFFFFF", "#E9E0C0")),
    "piantaggine": ("Piantaggine", "Plantago lanceolata", ("rosetta", "#6D9A57", "spiga", "#7B6A4C")),
    "altea": ("Altea", "Althaea officinalis", ("cuore", "#9FB39A", "cinque", "#F2CCD6", "#C98AA0")),
    "lino": ("Lino", "Linum usitatissimum", ("aghi", "#7FA36A", "cinque", "#7EA7E0", "#F2E7A8")),
    "genziana": ("Genziana maggiore", "Gentiana lutea", ("ovate", "#6F9A6A", "palchi", "#E7B21C")),
    "noce": ("Noce", "Juglans regia", ("composte", "#557F45", "noci", "#6E9A3E")),
    "salice": ("Salice bianco", "Salix alba", ("lanceolate", "#A9BBA6", "amenti", "#D9CF8A")),
    "liquirizia": ("Liquirizia", "Glycyrrhiza glabra", ("composte", "#6C9558", "spiga", "#8D7FC8")),
    "mirto": ("Mirto", "Myrtus communis", ("ovate", "#3F6B44", "bacche", "#2E2A55")),
    "rosa-canina": ("Rosa canina", "Rosa canina", ("composte", "#5E8A4E", "bacche", "#D2321F")),
    "limone": ("Limone", "Citrus × limon", ("ovate", "#3F7A3F", "agrumi", "#F2D33A")),
    "arancio-amaro": ("Arancio amaro", "Citrus × aurantium", ("ovate", "#3B6E3A", "agrumi", "#EE8A1E")),
    "mirtillo": ("Mirtillo nero", "Vaccinium myrtillus", ("ovate", "#6E9A4A", "bacche", "#2F3368")),
    "fico": ("Fico", "Ficus carica", ("cuore", "#6C8F48", "frutti", "#6B3D5C")),
    "melograno": ("Melograno", "Punica granatum", ("lanceolate", "#4E7E3E", "frutti", "#B3262A")),
    "castagno": ("Castagno", "Castanea sativa", ("lanceolate", "#557F3E", "ricci", "#8FA83C")),
    "ulivo": ("Ulivo", "Olea europaea", ("lanceolate", "#8FA28E", "bacche", "#4A5A2A")),
    "fico-india": ("Fico d'India", "Opuntia ficus-indica", ("pale", "#7FA35A", "", "#E8892A")),
    "ginepro": ("Ginepro", "Juniperus communis", ("aghi", "#557A5E", "bacche", "#3A4E78")),
    "carrubo": ("Carrubo", "Ceratonia siliqua", ("composte", "#3F6B3A", "baccelli", "#5A3A22")),
    "quercia": ("Quercia", "Quercus robur", ("ovate", "#4E7A3C", "frutti", "#9C7A3C")),
    "frassino-manna": ("Frassino da manna", "Fraxinus ornus", ("composte", "#5E8A4E", "corimbo", "#F6F2E2", "#E2D8B8")),
    "pino-mugo": ("Pino mugo", "Pinus mugo", ("aghi", "#2F5A3A", "coni", "#9C7A4A")),
    "ippocastano": ("Ippocastano", "Aesculus hippocastanum", ("ovate", "#5E8A4E", "ricci", "#9DB65A")),
    "equiseto": ("Equiseto", "Equisetum arvense", ("filiformi", "#6E9A4A", "", "#000")),
    "gramigna": ("Gramigna", "Elymus repens", ("lanceolate", "#8AAA6A", "spiga", "#B5B06A")),
    "mais": ("Mais (stigmi)", "Zea mays", ("lanceolate", "#6F9A4E", "pannocchia", "#F0C640")),
    "borragine": ("Borragine", "Borago officinalis", ("ovate", "#6E8F5E", "cinque", "#3F73D6", "#2A2A2A")),
    "cipolla": ("Cipolla", "Allium cepa", ("lanceolate", "#5E8A4E", "bulbo", "#A8405C")),
    "patata": ("Patata", "Solanum tuberosum", ("composte", "#5E8A4E", "tuberi", "#fff")),
    "cavolo": ("Cavolo", "Brassica oleracea", ("cuore", "#7FA0A0", "cinque", "#F0D23A", "#E0B020")),
    "elicriso": ("Elicriso", "Helichrysum italicum", ("aghi", "#A9B3A6", "corimbo", "#E8B92A", "#D19A1A")),
    "origano": ("Origano", "Origanum vulgare", ("ovate", "#5E8A4E", "corimbo", "#E2B0D2", "#B07AA8")),
    "viola": ("Viola mammola", "Viola odorata", ("rosetta", "#4E7E3E", "cinque", "#6A3FA8", "#F2D16B")),
    "bardana": ("Bardana", "Arctium lappa", ("cuore", "#6E8F5E", "ricci", "#8A5A9A")),
    "centaurea": ("Centaurea minore", "Centaurium erythraea", ("lanceolate", "#6E9A4A", "corimbo", "#E46A9A", "#F2D16B")),
    "vite": ("Vite", "Vitis vinifera", ("cuore", "#B0402E", "bacche", "#4A2A5A")),
    "valeriana": ("Valeriana", "Valeriana officinalis", ("composte", "#5E8A4E", "corimbo", "#F2C8D6", "#E8A8BE")),
    "luppolo": ("Luppolo", "Humulus lupulus", ("cuore", "#5E8A4E", "coni", "#C9D27A")),
    "arnica": ("Arnica", "Arnica montana", ("ovate", "#6E9A4A", "margherita", "#F2A61C", "#D98A12")),
    "cicoria": ("Cicoria selvatica", "Cichorium intybus", ("rosetta", "#6A9255", "margherita", "#7FA6E8", "#5A86D0")),
    "verbasco": ("Verbasco", "Verbascum thapsus", ("ovate", "#B5BFAE", "spiga", "#F2D23A")),
    "ciliegio": ("Ciliegio", "Prunus avium", ("ovate", "#5E8A4E", "frutti", "#B81E2A")),
    "peperoncino": ("Peperoncino", "Capsicum annuum", ("ovate", "#4E8A3E", "baccelli", "#D3261C")),
}

PREPARAZIONI_EXTRA = {
    "infuso-rosso": ("Tisana di bacche", "rosso rubino", lambda: tazza("#B33A2E", fiori="#D2321F")),
    "oleolito-arancio": ("Oleolito di calendula", "olio arancio dorato", lambda: barattolo("#E08A1E", fiorellini("#F5A21C", 9), "")),
    "sciroppo": ("Sciroppo di fiori", "acqua, zucchero e fiori", lambda: bottiglia("#EAD9A0", "Sciroppo")),
    "liquore-scuro": ("Nocino", "noci verdi in alcol", lambda: bottiglia("#2E1E12", "Nocino")),
    "liquore-mirto": ("Liquore di mirto", "bacche in alcol", lambda: bottiglia("#3A1830", "Mirto")),
    "enolito-rosso": ("Vino caldo", "vino rosso e spezie", lambda: bottiglia("#7A1E2A", "Vino")),
    "liquore-verde": ("Liquore di erbe", "fiori e semi in alcol", lambda: bottiglia("#B9C34A", "Liquore")),
}


def genera_extra():
    for pid, (nome, lat, cfg) in PIANTE_GENERICHE.items():
        with open(os.path.join(BASE, "piante", f"{pid}.svg"), "w") as f:
            f.write(cornice(generica(*cfg), nome, lat))
    for pid, (nome, sotto, fn) in PREPARAZIONI_EXTRA.items():
        with open(os.path.join(BASE, "preparazioni", f"{pid}.svg"), "w") as f:
            f.write(cornice(fn(), nome, sotto))


def main():
    os.makedirs(os.path.join(BASE, "piante"), exist_ok=True)
    os.makedirs(os.path.join(BASE, "preparazioni"), exist_ok=True)
    for pid, (nome, lat, fn) in PIANTE.items():
        with open(os.path.join(BASE, "piante", f"{pid}.svg"), "w") as f:
            f.write(cornice(fn(), nome, lat))
    for pid, (nome, sotto, corpo) in PREPARAZIONI.items():
        with open(os.path.join(BASE, "preparazioni", f"{pid}.svg"), "w") as f:
            f.write(cornice(corpo, nome, sotto))
    # placeholder generico per nuove piante senza immagine
    with open(os.path.join(BASE, "piante", "segnaposto.svg"), "w") as f:
        f.write(cornice(stelo(200, 330, 200, 110) + foglia(200, 280, -50, 70, 22) + foglia(200, 240, 50, 70, 22)
                        + foglia(200, 190, -40, 60, 18) + foglia(200, 140, 0, 50, 15), "Immagine in arrivo", "aggiungi una foto in img/piante/"))
    genera_extra()
    print("SVG generati.")


if __name__ == "__main__":
    main()
