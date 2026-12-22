# -*- coding: utf-8 -*-
"""Chapitre 2 « Intégration avec Digifactory » du Google Doc, à partir de specs/integration-digifactory.md.

  make_digifactory_doc.py texte <index d'insertion> <dossier de sortie> [taille max d'un lot] [requêtes déjà appliquées]
      Requêtes documents.batchUpdate du chapitre : textes, tableaux, repères d'image [[IMG:clé]], sauts de section.
      L'index d'insertion est le début du titre « Annexes », qui doit suivre le schéma 1.4 dans la même section paysage.
      Le chapitre est écrit en portrait ; le schéma d'appel et le call flow ont leurs pages paysage, et les annexes restent en paysage.
  make_digifactory_doc.py images <lecture du doc.json> <lecture du doc de travail.json> <dossier de sortie>
      Requêtes qui remplacent les repères par les images, complètent le sommaire et la page de titre.
  make_digifactory_doc.py html <dossier des images> <fichier.html>
      Page importée dans Drive pour obtenir une adresse d'image que Google Docs accepte.
"""
import json, sys, os, re, base64
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import make_doc as M

u16, pt, col = M.u16, M.pt, M.col
SG, MONO = M.SG, M.MONO
INK, INK2, INK3, PAPER, WHITE, HAIR = M.INK, M.INK2, M.INK3, M.PAPER, M.WHITE, M.HAIR
H1T, H2T, H3T, BODYT = (M.Doc.KINDS[k][1] for k in ("h1", "h2", "h3", "body"))
MD = os.path.join(HERE, "..", "integration-digifactory.md")
WIDTH = 451                      # largeur utile d'une page portrait (A4, marges de 72 points), en points
# Le chapitre est en portrait ; seuls le schéma d'appel et le call flow sont sur des pages paysage, comme le schéma 1.4 et les annexes.
PORTRAIT = dict(flipPageOrientation=False, marginTop=72, marginBottom=72, marginLeft=72, marginRight=72)
LANDSCAPE = dict(flipPageOrientation=True, marginTop=30, marginBottom=30, marginLeft=36, marginRight=36)
CHAPTER = "2. Intégration avec Digifactory"
INTRO = ("Ce chapitre décrit, étape par étape, les appels à l'API Digifactory pour la réservation en ligne, les demandes et le compte client : "
         "paramètres, origine, retours utilisés, et ce qu'il reste à demander à Digifactory.")
REFS = [("(5.2)", "(2.5.2)"), ("chapitres 5 à 7", "sections 2.5 à 2.7"), ("(6.3)", "(2.6.3)"), ("(6.2)", "(2.6.2)"), ("(2.2)", "(2.2.2)"),
        ("voir 7.4", "voir 2.7.4"), ("(7.2)", "(2.7.2)"), ("parcours 5.6", "parcours 2.5.6")]
# clé : (fichier, largeur px, hauteur px, largeur dans le document en points)
IMAGES = {
    "schema": ("schema-appels.png", 1280, 760, 700), "cf1": ("call-flow-1.png", 1340, 882, 660), "cf2": ("call-flow-2.png", 1340, 742, 768),
    "cf3": ("call-flow-3.png", 1340, 842, 768), "01": ("captures/01-recherche.png", 1224, 1372, 357),
    "02": ("captures/02-fiche-espace-reservation.png", 1208, 1745, 298), "03": ("captures/03-creer-un-compte.png", 718, 705, 210),
    "04": ("captures/04-connexion.png", 622, 522, 210), "05": ("captures/05-demande-devis.png", 1224, 880, 450),
    "06": ("captures/06-contact.png", 704, 1475, 180), "07": ("captures/07-etre-rappele.png", 508, 681, 180),
    "08a": ("captures/08-rendez-vous.png", 662, 1020, 180), "08b": ("captures/08-rendez-vous.png", 662, 1409, 180),
}
ORDER = ["schema", "cf1", "cf2", "cf3", "01", "02", "03", "04", "05", "06", "07", "08a", "08b"]
BY_FILE = {"schema-appels.png": ["schema"], "call-flow.png": ["cf1", "cf2", "cf3"], "captures/01-recherche.png": ["01"],
           "captures/02-fiche-espace-reservation.png": ["02"], "captures/03-creer-un-compte.png": ["03"], "captures/04-connexion.png": ["04"],
           "captures/05-demande-devis.png": ["05"], "captures/06-contact.png": ["06"], "captures/07-etre-rappele.png": ["07"],
           "captures/08-rendez-vous.png": ["08a", "08b"]}
CF_CAPTIONS = {"cf1": "Call flow 1/3 : recherche, fiche espace, compte, création du panier", "cf2": "Call flow 2/3 : panier, coordonnées et paiement",
               "cf3": "Call flow 3/3 : demandes et compte client"}
marker = lambda k: "[[IMG:%s]]" % k


# ------------------------------------------------------------------ lecture du Markdown
def inline(s):
    """Texte sans balisage et plages (début, fin, 'b' gras ou 'c' code), en unités UTF-16."""
    out, runs, pos = [], [], 0
    for m in re.finditer(r"\*\*(.+?)\*\*|`([^`]+)`|([^*`]+|[*`])", s):
        t = m.group(1) or m.group(2) or m.group(3)
        if m.group(1) is not None or m.group(2) is not None:
            runs.append([pos, pos + u16(t), "b" if m.group(1) is not None else "c"])
        out.append(t); pos += u16(t)
    text = "".join(out)
    merged = []
    for r in runs:                                   # `a`, `b` : une seule plage de code
        if merged and merged[-1][2] == r[2] == "c":
            gap = text.encode("utf-16-le")[2 * merged[-1][1]:2 * r[0]].decode("utf-16-le")
            if re.fullmatch(r"[ ,]{1,2}", gap):
                merged[-1][1] = r[1]; continue
        merged.append(r)
    return text, merged


def parse():
    md = open(MD, encoding="utf-8").read()
    for a, b in REFS:
        assert a in md, a
        md = md.replace(a, b)
    lines, blocks, i = md.splitlines(), [], 0
    while i < len(lines):
        l = lines[i]
        if not l.strip():
            i += 1
        elif l.startswith("#"):
            n = len(l) - len(l.lstrip("#")); blocks.append(("h", n, l[n:].strip())); i += 1
        elif l.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip()[1:-1].split("|")]); i += 1
            blocks.append(("table", [r for k, r in enumerate(rows) if k != 1]))
        elif l.startswith("!["):
            m = re.match(r"!\[(.*?)\]\((.*?)\)", l); blocks.append(("img", m.group(1), m.group(2))); i += 1
        elif l.startswith("- "):
            items = []
            while i < len(lines) and lines[i].startswith("- "):
                items.append(lines[i][2:]); i += 1
            blocks.append(("ul", items))
        elif re.match(r"\d+\. ", l):
            items = []
            while i < len(lines) and re.match(r"\d+\. ", lines[i]):
                items.append(re.sub(r"^\d+\. ", "", lines[i])); i += 1
            blocks.append(("ol", items))
        else:
            blocks.append(("p", l)); i += 1
    return blocks


def h2title(t):
    m = re.match(r"(\d+)\. (.*)", t)
    return "2.%s %s" % (m.group(1), m.group(2))


def headings():
    """Titres de niveau 2 du chapitre, tels qu'écrits dans le document."""
    return [h2title(r[1]) for kind, *r in parse() if kind == "h" and r[0] == 2]


# ------------------------------------------------------------------ sections portrait et paysage
def tiny(i):
    """Paragraphe vide qu'un saut de section laisse en fin de section : texte courant, sans espace, corps 1."""
    return [{"updateParagraphStyle": {"range": {"startIndex": i, "endIndex": i + 1}, "paragraphStyle": {
                "namedStyleType": "NORMAL_TEXT", "alignment": "START", "lineSpacing": 100, "spaceAbove": pt(0), "spaceBelow": pt(0),
                "keepWithNext": False, "pageBreakBefore": False},
                "fields": "namedStyleType,alignment,lineSpacing,spaceAbove,spaceBelow,keepWithNext,pageBreakBefore"}},
            {"updateTextStyle": {"range": {"startIndex": i, "endIndex": i + 1}, "textStyle": {"fontSize": pt(1)}, "fields": "fontSize"}}]


def section_style(i, landscape):
    st = LANDSCAPE if landscape else PORTRAIT
    conv = {k: (v if k == "flipPageOrientation" else pt(v)) for k, v in st.items()}
    return {"updateSectionStyle": {"range": {"startIndex": i, "endIndex": i + 1}, "sectionStyle": conv, "fields": ",".join(conv)}}


def section_at(i, landscape):
    """Saut de section (page suivante) au début du paragraphe d'index i : ce paragraphe ouvre la nouvelle section, à i + 2."""
    return [{"insertSectionBreak": {"location": {"index": i}, "sectionType": "NEXT_PAGE"}}] + tiny(i) + [section_style(i + 2, landscape)]


def section_after_anchor(a, landscape):
    """Saut de section entre le paragraphe vide d'index a et le paragraphe qui le suit ; il ne reste qu'un paragraphe vide, à a."""
    return [{"insertSectionBreak": {"location": {"index": a + 1}, "sectionType": "NEXT_PAGE"}},
            {"deleteContentRange": {"range": {"startIndex": a, "endIndex": a + 1}}}] + tiny(a) + [section_style(a + 2, landscape),
            {"updateParagraphStyle": {"range": {"startIndex": a + 2, "endIndex": a + 3}, "paragraphStyle": {"pageBreakBefore": False}, "fields": "pageBreakBefore"}}]


# ------------------------------------------------------------------ requêtes du texte
class Builder:
    def __init__(self, cur):
        self.cur, self.R, self.pend, self.after_table = cur, [], [], False

    def ts(self, a, b, **st):
        d = M.Doc(0); d.ts(a, b, **st); self.R.extend(d.reqs)

    def ps(self, a, b, **style):
        conv = {k: (pt(v) if k in ("spaceAbove", "spaceBelow", "indentStart", "indentFirstLine") else v) for k, v in style.items()}
        self.R.append({"updateParagraphStyle": {"range": {"startIndex": a, "endIndex": b}, "paragraphStyle": conv, "fields": ",".join(conv)}})

    def p(self, text, kind="body", **extra):
        t, runs = inline(text)
        if self.after_table and kind in ("body", "lead", "bullet", "num", "img"):
            extra.setdefault("spaceAbove", 10)
        self.after_table = False
        self.pend.append((t, kind, runs, extra))

    def section(self, landscape):
        """La suite du chapitre s'écrit dans une nouvelle section, paysage ou portrait."""
        self.flush()
        self.R += section_at(self.cur, landscape)
        self.cur += 2; self.after_table = False

    def runs(self, a, runs, table=False):
        for s, e, k in runs:
            if k == "b": self.ts(a + s, a + e, f=(SG, 600), color=INK)
            else: self.ts(a + s, a + e, f=(MONO, 400))

    def flush(self, table=None, image_table=False):
        paras = self.pend or ([("", "gap", [], {})] if table else [])
        self.pend = []
        if not paras: return
        text = "\n".join(p[0] for p in paras) + ("" if table else "\n")
        a0 = self.cur
        if text: self.R.append({"insertText": {"location": {"index": a0}, "text": text}})
        pos, c = [], a0
        for t, kind, runs, extra in paras:
            pos.append((c, c + u16(t) + 1)); c += u16(t) + 1
        end_par = c
        if table: end_tab, style_table = self.table(end_par - 1, table, image_table)
        self.ts(a0, end_par, bold=False, **BODYT)
        k = 0
        while k < len(paras):                                   # styles de paragraphe, par suites du même genre
            kind, extra = paras[k][1], paras[k][3]
            j = k
            while j + 1 < len(paras) and paras[j + 1][1] == kind and paras[j + 1][3] == extra and kind in ("bullet", "num", "body"): j += 1
            a, b = pos[k][0], pos[j][1]
            st = {"h1": dict(namedStyleType="HEADING_1", pageBreakBefore=False, spaceAbove=0, spaceBelow=6, keepWithNext=True),
                  "h2": dict(namedStyleType="HEADING_2", spaceAbove=18, spaceBelow=6, keepWithNext=True),
                  "h3": dict(namedStyleType="HEADING_3", spaceAbove=12, spaceBelow=4, keepWithNext=True),
                  "lead": dict(keepWithNext=True), "bullet": dict(spaceBelow=3), "num": dict(spaceBelow=3), "body": {},
                  "img": dict(alignment="CENTER", spaceAbove=6, spaceBelow=2, keepWithNext=True),
                  "cap": dict(alignment="CENTER", spaceBelow=10), "gap": dict(spaceBelow=0)}[kind]
            st = dict(st); st.update(extra)
            if st: self.ps(a, b, **st)
            if kind in ("h1", "h2", "h3"): self.ts(a, b, **{"h1": H1T, "h2": H2T, "h3": H3T}[kind])
            if kind == "cap": self.ts(a, b, f=(MONO, 400), size=7.5, color=INK3)
            if kind in ("gap", "img"): self.ts(a, b, size=4 if kind == "gap" else 6)
            if kind in ("bullet", "num"):
                self.R.append({"createParagraphBullets": {"range": {"startIndex": a, "endIndex": b - 1},
                               "bulletPreset": "BULLET_DISC_CIRCLE_SQUARE" if kind == "bullet" else "NUMBERED_DECIMAL_ALPHA_ROMAN"}})
            k = j + 1
        for (a, b), (t, kind, runs, extra) in zip(pos, paras):
            if kind in ("body", "lead", "bullet", "num"): self.runs(a, runs)
        if table:
            style_table(); self.cur = end_tab; self.after_table = True
        else:
            self.cur = end_par

    def table(self, i, rows, image_table):
        """Insère le tableau à l'index i (fin du paragraphe qui précède). Renvoie l'index qui suit et la mise en forme, à appliquer après."""
        R, C = len(rows), len(rows[0])
        assert all(len(r) == C for r in rows), rows[0]
        cells = [[inline(x) for x in r] for r in rows]
        if not image_table:
            cells[0] = [(t.upper(), []) for t, _ in cells[0]]
        self.R.append({"insertTable": {"rows": R, "columns": C, "location": {"index": i}}})
        base = lambda r, c: i + 4 + r * (2 * C + 1) + 2 * c
        for r in range(R - 1, -1, -1):
            for c in range(C - 1, -1, -1):
                if cells[r][c][0]:
                    self.R.append({"insertText": {"location": {"index": base(r, c)}, "text": cells[r][c][0]}})
        start, acc = {}, 0
        for r in range(R):
            for c in range(C):
                start[(r, c)] = base(r, c) + acc; acc += u16(cells[r][c][0])
        end = i + 3 + R * (2 * C + 1) + acc
        T = {"index": i + 1}

        def style():
            if image_table:
                none = {"color": col(PAPER), "width": pt(0), "dashStyle": "SOLID"}
                self.R.append({"updateTableCellStyle": {"tableStartLocation": T, "tableCellStyle": {
                    "borderTop": none, "borderBottom": none, "borderLeft": none, "borderRight": none, "contentAlignment": "TOP",
                    "paddingTop": pt(2), "paddingBottom": pt(2), "paddingLeft": pt(4), "paddingRight": pt(4)},
                    "fields": "borderTop,borderBottom,borderLeft,borderRight,contentAlignment,paddingTop,paddingBottom,paddingLeft,paddingRight"}})
                self.R.append({"updateTableColumnProperties": {"tableStartLocation": T, "tableColumnProperties": {
                    "widthType": "FIXED_WIDTH", "width": pt(round(WIDTH / C, 1))}, "fields": "width,widthType"}})
                self.ps(i + 4, end - 1, namedStyleType="NORMAL_TEXT", alignment="CENTER", spaceAbove=0, spaceBelow=2, keepWithNext=False)
                self.ts(i + 4, end - 1, bold=False, f=(MONO, 400), size=7.5, color=INK3)
                return
            hair = {"color": col(HAIR), "width": pt(0.5), "dashStyle": "SOLID"}
            none = {"color": col(WHITE), "width": pt(0), "dashStyle": "SOLID"}
            self.R.append({"updateTableCellStyle": {"tableStartLocation": T, "tableCellStyle": {
                "backgroundColor": col(WHITE), "borderTop": hair, "borderBottom": hair, "borderLeft": none, "borderRight": none,
                "paddingTop": pt(3), "paddingBottom": pt(3), "paddingLeft": pt(4), "paddingRight": pt(4)},
                "fields": "backgroundColor,borderTop,borderBottom,borderLeft,borderRight,paddingTop,paddingBottom,paddingLeft,paddingRight"}})
            self.R.append({"updateTableCellStyle": {"tableRange": {"tableCellLocation": {"tableStartLocation": T, "rowIndex": 0, "columnIndex": 0},
                           "rowSpan": 1, "columnSpan": C}, "tableCellStyle": {"backgroundColor": col(INK)}, "fields": "backgroundColor"}})
            groups = {}
            for c, w in enumerate(widths(cells)): groups.setdefault(w, []).append(c)
            for w, cs in groups.items():
                self.R.append({"updateTableColumnProperties": {"tableStartLocation": T, "columnIndices": cs,
                               "tableColumnProperties": {"widthType": "FIXED_WIDTH", "width": pt(w)}, "fields": "width,widthType"}})
            self.R.append({"pinTableHeaderRows": {"tableStartLocation": T, "pinnedHeaderRowsCount": 1}})
            self.R.append({"updateTableRowStyle": {"tableStartLocation": T, "tableRowStyle": {"preventOverflow": True}, "fields": "preventOverflow"}})
            self.R.append({"updateParagraphStyle": {"range": {"startIndex": i + 4, "endIndex": end - 1}, "paragraphStyle": {
                "namedStyleType": "NORMAL_TEXT", "alignment": "START", "spaceAbove": pt(0), "spaceBelow": pt(0), "lineSpacing": 105, "keepWithNext": False},
                "fields": "namedStyleType,alignment,spaceAbove,spaceBelow,lineSpacing,keepWithNext"}})
            self.ts(i + 4, end - 1, bold=False, f=(SG, 400), size=8, color=INK)
            self.ts(start[(0, 0)], start[(0, C - 1)] + u16(cells[0][C - 1][0]), f=(MONO, 700), size=7, color=PAPER)
            for r in range(1, R):
                for c in range(C):
                    self.runs(start[(r, c)], cells[r][c][1], table=True)
        return end, style


def widths(cells, W=None):
    """Largeurs de colonnes pour une page portrait, somme = WIDTH.
    Chaque colonne reçoit au moins de quoi écrire sans coupure les mots de son en-tête et un mot de 26 caractères ;
    elle ne dépasse pas ce qu'il faut pour tenir sur une ligne ; le reste se partage selon le volume de texte."""
    W = W or WIDTH
    C = len(cells[0]); lo, hi, wt = [], [], []
    for c in range(C):
        col = [r[c] for r in cells[1:]] or [("", [])]
        n = sum(len(t) for t, _ in col) or 1
        code = sum(e - s for t, runs in col for s, e, k in runs if k == "c") / n
        cw = 4.9 if code > 0.5 else 4.2                                       # largeur moyenne d'un caractère en corps 8
        longest = max(len(t) for t, _ in col)
        word = max(len(x) for t, _ in col for x in t.split(" "))
        head = max(len(x) for x in cells[0][c][0].split(" "))
        lo.append(max(28, head * 4.4 + 10, min(word, 26) * cw + 9))
        hi.append(max(lo[-1], longest * cw + 10))
        wt.append((0.55 * longest + 0.45 * n / len(col)) * cw + 9)
    if sum(hi) <= W:                                                           # tout tient sur une ligne : colonnes au prorata
        out = [W * h / sum(hi) for h in hi]
    else:
        out, free, left = [0.0] * C, set(range(C)), float(W)
        while free:
            tot = sum(wt[c] for c in free)
            fixed = [c for c in free if left * wt[c] / tot < lo[c]] or [c for c in free if left * wt[c] / tot > hi[c]]
            if not fixed:
                for c in free: out[c] = left * wt[c] / tot
                break
            c = fixed[0]; out[c] = lo[c] if left * wt[c] / tot < lo[c] else hi[c]
            free.discard(c); left -= out[c]
    out = [int(round(x)) for x in out]
    k = out.index(max(out)); out[k] += W - sum(out)
    return out


def chapter(cur):
    b = Builder(cur)
    # paragraphe d'ancrage, neutre, placé devant le titre « Annexes » : tout le chapitre s'écrit à son début
    b.R.append({"insertText": {"location": {"index": cur}, "text": "\n"}})
    b.ps(cur, cur + 1, namedStyleType="NORMAL_TEXT", alignment="START", spaceAbove=0, spaceBelow=6, indentStart=0, indentFirstLine=0,
         keepWithNext=False, pageBreakBefore=False)
    b.ts(cur, cur + 1, bold=False, **BODYT)
    b.R += section_at(cur, False); b.cur += 2                    # le chapitre s'ouvre sur une page portrait
    blocks = parse()
    k = 0
    while k < len(blocks):
        kind, *r = blocks[k]
        nxt = blocks[k + 1][0] if k + 1 < len(blocks) else None
        if kind == "h":
            n, t = r
            if n == 1:
                b.p(CHAPTER, "h1"); b.p(INTRO, "body")
            elif n == 2:
                if t.startswith("4."): b.section(True)           # call flow : pages paysage
                elif t.startswith(("2.", "5.")): b.section(False)   # retour au portrait après un grand schéma
                b.p(h2title(t), "h2")
            else:
                b.p("2." + t, "h3")
        elif kind == "p":
            if r[0].startswith("Version "): k += 1; continue
            b.p(r[0], "lead" if nxt in ("table", "ul", "ol") else "body")
        elif kind in ("ul", "ol"):
            for it in r[0]: b.p(it, "bullet" if kind == "ul" else "num")
        elif kind == "table":
            b.flush(table=r[0])
        elif kind == "img":
            group = [(r[0], r[1])]
            while k + 1 < len(blocks) and blocks[k + 1][0] == "img":
                k += 1; group.append((blocks[k][1], blocks[k][2]))
            keys = [(key, alt) for alt, f in group for key in BY_FILE[f]]
            if keys[0][0] == "cf1":                              # une partie du call flow par page
                for n, (key, _) in enumerate(keys):
                    b.p(marker(key), "img", **({"pageBreakBefore": True} if n else {}))
                    b.p(CF_CAPTIONS[key], "cap")
            elif len(keys) == 1:
                if keys[0][0] == "schema": b.section(True)       # schéma d'appel : page paysage
                b.p(marker(keys[0][0]), "img"); b.p(keys[0][1] + (" (écran du prototype)" if keys[0][0] != "schema" else ""), "cap")
            else:
                caps = [alt + (" (%d/2)" % (1 + key.endswith("b")) if key[-1] in "ab" else "") for key, alt in keys]
                rows = []                                        # deux captures par ligne, légendes dessous
                for n in range(0, len(keys), 2):
                    rows += [[marker(key) for key, _ in keys[n:n + 2]], caps[n:n + 2]]
                assert len(keys) % 2 == 0, keys
                b.flush(table=rows, image_table=True)
        k += 1
    b.flush()
    b.R += section_after_anchor(b.cur, True)                     # les annexes restent en paysage
    return b


def lots(reqs, outdir, prefix, limit):
    os.makedirs(outdir, exist_ok=True)
    for f in os.listdir(outdir):
        if f.startswith(prefix + "_"): os.remove(os.path.join(outdir, f))
    out, cur, size = [], [], 0
    for r in reqs:
        s = len(json.dumps(r, ensure_ascii=False, separators=(",", ":")))
        if cur and size + s > limit:
            out.append(cur); cur, size = [], 0
        cur.append(r); size += s + 1
    out.append(cur)
    for k, lot in enumerate(out):
        p = os.path.join(outdir, "%s_%02d.json" % (prefix, k + 1))
        # une requête par ligne : le fichier reste lisible ligne à ligne
        open(p, "w", encoding="utf-8").write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in lot) + "\n]\n")
    print("%d requêtes, %d lots, %d octets" % (len(reqs), len(out), sum(os.path.getsize(os.path.join(outdir, f)) for f in os.listdir(outdir) if f.startswith(prefix + "_"))))


# ------------------------------------------------------------------ images, sommaire, page de titre
def body_of(path):
    d = json.load(open(path, encoding="utf-8"))
    c = d.get("content", d)
    if isinstance(c, str): c = json.loads(c)
    return c, c["tabs"][0]["documentTab"]


def walk(content):
    for el in content:
        if "paragraph" in el: yield el
        elif "table" in el:
            for row in el["table"]["tableRows"]:
                for cell in row["tableCells"]: yield from walk(cell["content"])


def finish(doc_json, work_json, outdir):
    c, tab = body_of(doc_json)
    _, wtab = body_of(work_json)
    uris = []
    for el in walk(wtab["body"]["content"]):
        for e in el["paragraph"]["elements"]:
            if "inlineObjectElement" in e:
                o = wtab["inlineObjects"][e["inlineObjectElement"]["inlineObjectId"]]
                uris.append(o["inlineObjectProperties"]["embeddedObject"]["imageProperties"]["contentUri"])
    assert len(uris) == len(ORDER), (len(uris), len(ORDER))
    uri = dict(zip(ORDER, uris))
    found, heads, toc_at = {}, {}, None
    for el in walk(tab["body"]["content"]):
        p = el["paragraph"]; s = el["startIndex"]
        text = "".join(e.get("textRun", {}).get("content", "") for e in p["elements"])
        m = re.search(r"\[\[IMG:(\w+)\]\]", text)
        if m: found[m.group(1)] = s + u16(text[:m.start()])
        hid = p.get("paragraphStyle", {}).get("headingId")
        if hid: heads[text.strip()] = hid
        if text.strip() == "Annexes" and not hid and toc_at is None: toc_at = s
    assert sorted(found) == sorted(ORDER), sorted(found)
    R = []
    for key in sorted(found, key=lambda k: -found[k]):                 # du plus grand index au plus petit
        f, w, h, wpt = IMAGES[key]; a = found[key]
        R.append({"deleteContentRange": {"range": {"startIndex": a, "endIndex": a + u16(marker(key))}}})
        R.append({"insertInlineImage": {"location": {"index": a}, "uri": uri[key],
                  "objectSize": {"width": pt(wpt), "height": pt(round(wpt * h / w, 1))}}})
    lines = [CHAPTER] + headings()
    assert all(t in heads for t in lines), [t for t in lines if t not in heads]
    b = Builder(toc_at)
    b.R.append({"insertText": {"location": {"index": toc_at}, "text": "".join(t + "\n" for t in lines)}})
    a = toc_at
    for n, t in enumerate(lines):
        e = a + u16(t)
        b.ps(a, e + 1, **(dict(spaceAbove=12, spaceBelow=4, indentStart=0, indentFirstLine=0) if n == 0 else dict(spaceAbove=0, spaceBelow=4, indentStart=18, indentFirstLine=18)))
        st = dict(f=(SG, 600), size=11, color=INK) if n == 0 else dict(f=(SG, 400), size=10, color=INK2)
        b.ts(a, e + 1, **st)
        b.R.append({"updateTextStyle": {"range": {"startIndex": a, "endIndex": e}, "textStyle": {"link": {"heading": {"id": heads[t], "tabId": "t.0"}},
                    "underline": False, "foregroundColor": col(st["color"])}, "fields": "link,underline,foregroundColor"}})
        a = e + 1
    R += b.R
    R.append({"replaceAllText": {"containsText": {"text": "Seul le chapitre Arborescence est rédigé à ce stade.", "matchCase": True},
              "replaceText": "Chapitres rédigés à ce stade : Arborescence, Intégration avec Digifactory."}})
    lots(R, outdir, "fin", 10 ** 9)
    print("images :", {k: found[k] for k in ORDER}, "| sommaire à", toc_at, "| révision", c.get("revisionId"))


def html(imgdir, out):
    parts = []
    for key in ORDER:
        f = [x for x in os.listdir(imgdir) if x.startswith(key + ".")][0]
        mime = "image/jpeg" if f.endswith(".jpg") else "image/png"
        parts.append('<p><img src="data:%s;base64,%s"></p>' % (mime, base64.b64encode(open(os.path.join(imgdir, f), "rb").read()).decode()))
    open(out, "w", encoding="utf-8").write('<!doctype html><html><head><meta charset="utf-8"><title>images</title></head><body>%s</body></html>' % "".join(parts))
    print(out, os.path.getsize(out), "octets")


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "texte":
        b = chapter(int(sys.argv[2]))
        skip = int(sys.argv[5]) if len(sys.argv) > 5 else 0          # reprise : nombre de requêtes déjà appliquées
        lots(b.R[skip:], sys.argv[3], "digi", int(sys.argv[4]) if len(sys.argv) > 4 else 10 ** 9)
        print("curseur final :", b.cur)
    elif cmd == "images":
        finish(sys.argv[2], sys.argv[3], sys.argv[4])
    elif cmd == "html":
        html(sys.argv[2], sys.argv[3])
