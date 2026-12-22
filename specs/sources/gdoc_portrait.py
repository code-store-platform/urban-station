# -*- coding: utf-8 -*-
"""Passe sur place le chapitre 2 du Google Doc du paysage au portrait (demande du 19 décembre 2026).
Seuls restent en paysage : le schéma 1.4, le schéma d'appel, le call flow et les annexes.

Usage : gdoc_portrait.py <lecture du doc.json> <dossier de sortie>
Écrit deux lots de requêtes documents.batchUpdate :
  port_01.json  rien ne se décale : largeurs de colonnes, sauts de page devenus inutiles ;
  port_02.json  du bas du document vers le haut : sauts de section, captures redimensionnées ou déplacées.
Les adresses d'image viennent de la lecture elle-même : elles ne valent qu'une trentaine de minutes."""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_digifactory_doc as G

pt, u16 = G.pt, G.u16
path, outdir = sys.argv[1], sys.argv[2]
c, tab = G.body_of(path)
body, io = tab["body"]["content"], tab["inlineObjects"]
text = lambda el: "".join(e.get("textRun", {}).get("content", "") for e in el["paragraph"]["elements"])


def images(content):
    for el in G.walk(content):
        for e in el["paragraph"]["elements"]:
            if "inlineObjectElement" in e:
                o = io[e["inlineObjectElement"]["inlineObjectId"]]["inlineObjectProperties"]["embeddedObject"]
                yield e["startIndex"], o["imageProperties"]["contentUri"], o["size"]["width"]["magnitude"], o["size"]["height"]["magnitude"]


def start_of(title, style):
    found = [el["startIndex"] for el in body if "paragraph" in el and text(el).strip() == title
             and el["paragraph"]["paragraphStyle"].get("namedStyleType") == style]
    assert len(found) == 1, (title, found)
    return found[0]


i_ch, i_ann = start_of(G.CHAPTER, "HEADING_1"), start_of("Annexes", "HEADING_1")
i_22, i_24, i_25 = (start_of(t, "HEADING_2") for t in ("2.2 Correspondances", "2.4 Call flow complet", "2.5 Réservation en ligne"))
chapter = [el for el in body if i_ch <= el.get("startIndex", 0) < i_ann]
anchor = chapter[-1]
assert "paragraph" in anchor and text(anchor) == "\n" and anchor["endIndex"] == i_ann, "paragraphe vide attendu devant Annexes"
assert not any("sectionBreak" in el for el in chapter), "le chapitre contient déjà des sauts de section"

# images du chapitre, dans l'ordre du document
ORDER = ["schema", "cf1", "cf2", "cf3", "01", "02", "03", "04", "06", "07", "08a", "08b", "05"]
imgs = list(images(chapter))
assert len(imgs) == len(ORDER), len(imgs)
img = dict(zip(ORDER, imgs))
for k, (i, uri, w, h) in img.items():
    f, pw, ph, _ = G.IMAGES[k]
    assert abs(w / h - pw / ph) < 0.02, ("proportions inattendues", k, w, h)
    assert len(uri) <= 2000, ("adresse trop longue", k, len(uri))
size = lambda k, w=None: {"width": pt(w or G.IMAGES[k][3]), "height": pt(round((w or G.IMAGES[k][3]) * G.IMAGES[k][2] / G.IMAGES[k][1], 1))}

# tableaux du chapitre : de données (largeurs recalculées) ou d'images
tables = [el for el in chapter if "table" in el]
data = [el for el in tables if not list(images([el]))]
pict = [el for el in tables if list(images([el]))]
md = [r[1] for r in G.parse() if r[0] == "table"]
assert len(data) == len(md) and len(pict) == 2, (len(data), len(md), len(pict))
T = lambda el: {"index": el["startIndex"]}

A = []                                                                     # lot 1 : aucun index ne bouge
for el, rows in zip(data, md):
    cells = [[G.inline(x) for x in r] for r in rows]
    cells[0] = [(t.upper(), []) for t, _ in cells[0]]
    head = [text(cell["content"][0]).strip() for cell in el["table"]["tableRows"][0]["tableCells"]]
    assert head == [t for t, _ in cells[0]], (head, cells[0])
    groups = {}
    for col, w in enumerate(G.widths(cells)): groups.setdefault(w, []).append(col)
    for w, cs in groups.items():
        A.append({"updateTableColumnProperties": {"tableStartLocation": T(el), "columnIndices": cs,
                  "tableColumnProperties": {"widthType": "FIXED_WIDTH", "width": pt(w)}, "fields": "width,widthType"}})
half = {"updateTableColumnProperties": {"tableStartLocation": None, "tableColumnProperties": {"widthType": "FIXED_WIDTH", "width": pt(round(G.WIDTH / 2, 1))},
        "fields": "width,widthType"}}
duo, quad = pict                                                           # compte (2 captures), demandes de contact (4 captures)
assert (duo["table"]["rows"], duo["table"]["columns"], quad["table"]["rows"], quad["table"]["columns"]) == (2, 2, 2, 4)
A.append(json.loads(json.dumps(half))); A[-1]["updateTableColumnProperties"]["tableStartLocation"] = T(duo)
for i in (i_ch, i_24, i_25):                                               # le saut de section ouvre déjà la page
    A.append({"updateParagraphStyle": {"range": {"startIndex": i, "endIndex": i + 1}, "paragraphStyle": {"pageBreakBefore": False}, "fields": "pageBreakBefore"}})

B = []                                                                     # lot 2 : du bas vers le haut
B += G.section_after_anchor(anchor["startIndex"], True)                    # annexes : paysage
i = img["05"][0]                                                           # demande de devis : à la largeur de la page
B += [{"deleteContentRange": {"range": {"startIndex": i, "endIndex": i + 1}}},
      {"insertInlineImage": {"location": {"index": i}, "uri": img["05"][1], "objectSize": size("05")}}]
# quatre captures côte à côte -> deux par ligne : deux lignes ajoutées, moitié droite déplacée dessous, colonnes 3 et 4 supprimées
E = quad["endIndex"]
caps = [text(cell["content"][0]).rstrip("\n") for cell in quad["table"]["tableRows"][1]["tableCells"]]
cell = lambda r, col: E - 1 + (r - 2) * 9 + 2 + 2 * col                    # paragraphe d'une cellule des lignes ajoutées (4 colonnes vides)
row = {"insertTableRow": {"tableCellLocation": {"tableStartLocation": T(quad), "rowIndex": 1, "columnIndex": 0}, "insertBelow": True}}
B += [row, row,
      {"insertText": {"location": {"index": cell(3, 1)}, "text": caps[3]}},
      {"insertText": {"location": {"index": cell(3, 0)}, "text": caps[2]}},
      {"insertInlineImage": {"location": {"index": cell(2, 1)}, "uri": img["08b"][1], "objectSize": size("08b")}},
      {"insertInlineImage": {"location": {"index": cell(2, 0)}, "uri": img["08a"][1], "objectSize": size("08a")}}]
a, b = cell(2, 0), E + 18 + 2 + u16(caps[2]) + u16(caps[3]) - 1
B.append({"updateParagraphStyle": {"range": {"startIndex": a, "endIndex": b}, "paragraphStyle": {
    "namedStyleType": "NORMAL_TEXT", "alignment": "CENTER", "spaceAbove": pt(0), "spaceBelow": pt(2), "keepWithNext": False},
    "fields": "namedStyleType,alignment,spaceAbove,spaceBelow,keepWithNext"}})
d = G.M.Doc(0); d.ts(a, b, bold=False, f=(G.MONO, 400), size=7.5, color=G.INK3); B += d.reqs
for col in (3, 2):
    B.append({"deleteTableColumn": {"tableCellLocation": {"tableStartLocation": T(quad), "rowIndex": 0, "columnIndex": col}}})
B.append(json.loads(json.dumps(half))); B[-1]["updateTableColumnProperties"]["tableStartLocation"] = T(quad)
for k in ("04", "03"):                                                     # création de compte et connexion : réduites pour tenir à deux
    i = img[k][0]
    B += [{"deleteContentRange": {"range": {"startIndex": i, "endIndex": i + 1}}},
          {"insertInlineImage": {"location": {"index": i}, "uri": img[k][1], "objectSize": size(k)}}]
for i, land in ((i_25, False), (i_24, True), (i_22, False), (img["schema"][0], True), (i_ch, False)):
    B += G.section_at(i, land)

os.makedirs(outdir, exist_ok=True)
for name, lot in (("port_01.json", A), ("port_02.json", B)):
    open(os.path.join(outdir, name), "w", encoding="utf-8").write(
        "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in lot) + "\n]\n")
    print(name, len(lot), "requêtes,", os.path.getsize(os.path.join(outdir, name)), "octets")
print("révision", c.get("revisionId"))
print("chapitre", i_ch, "| schéma", img["schema"][0], "| 2.2", i_22, "| 2.4", i_24, "| 2.5", i_25, "| ancre", anchor["startIndex"], "| Annexes", i_ann)
print("tableaux d'images", duo["startIndex"], quad["startIndex"], "fin", E, "| légendes déplacées", caps[2:], "| adresses", {k: len(v[1]) for k, v in img.items() if k in ("03", "04", "05", "08a", "08b")})
