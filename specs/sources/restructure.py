# -*- coding: utf-8 -*-
"""Restructure le chapitre : sommaire et corps numéroté en portrait, schéma et annexes en paysage.
Usage : restructure.py <uri image> <dossier de sortie> [taille max d'un lot]
Les index sont ceux du document tel qu'écrit par make_doc.py puis complété par l'image du schéma
(révision gardée par requiredRevisionId). Les opérations vont du plus grand index au plus petit."""
import json, sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_doc as M
import arbo_data as D

uri, outdir = sys.argv[1], sys.argv[2]
limit = int(sys.argv[3]) if len(sys.argv) > 3 else 10 ** 9
u16, pt = M.u16, M.pt
SG, INK, INK2 = M.SG, M.INK, M.INK2
R = []
H2T = M.Doc.KINDS["h2"][1]
H1T = M.Doc.KINDS["h1"][1]
BODYT = M.Doc.KINDS["body"][1]
PTKEYS = ("spaceAbove", "spaceBelow", "indentStart", "indentFirstLine")

def ts(a, b, st):
    d = M.Doc(0); d.ts(a, b, **st); R.extend(d.reqs)

def ps(a, b, **style):
    conv = {k: (pt(v) if k in PTKEYS else v) for k, v in style.items()}
    R.append({"updateParagraphStyle": {"range": {"startIndex": a, "endIndex": b}, "paragraphStyle": conv, "fields": ",".join(conv)}})

def delete(a, b):
    R.append({"deleteContentRange": {"range": {"startIndex": a, "endIndex": b}}})

def settitle(at, old, new):
    delete(at, at + u16(old))
    R.append({"insertText": {"location": {"index": at}, "text": new}})

def h2(at, text, page_break):
    """Style de titre 2, réappliqué une fois le titre à sa place définitive."""
    ps(at, at + u16(text) + 1, namedStyleType="HEADING_2", pageBreakBefore=page_break)
    ts(at, at + u16(text) + 1, H2T)

ANNEXES = [
    "A. Pages et gabarits de l'arborescence cible",
    "B. Écrans sans URL propre",
    "C. Pages prévues après l'ouverture",
    "D. Redirections par famille d'URL",
    "E. Correspondance des lieux",
    "F. Correspondance des espaces",
    "G. Correspondance des articles",
    "H. Liste des points à arbitrer",
]
A_, B_, C_, D_, E_, F_, G_, H_ = ANNEXES
T1, T3 = "1.4 Schéma de l'arborescence", "Annexes"

# ---- partie paysage
settitle(24865, "Points à arbitrer", H_)
delete(24838, 24865)                                   # ancien titre du schéma et image
h2(24838, H_, True)
settitle(19809, "Articles", G_); h2(19809, G_, False)
settitle(17070, "Espaces", F_); h2(17070, F_, False)
settitle(15516, "Lieux", E_); h2(15516, E_, False)
settitle(12704, "Règles par famille d'URL", D_)
delete(12424, 12704)                                   # ancien titre Correspondance et son paragraphe
h2(12424, D_, True)
settitle(11260, "Pages prévues après l'ouverture", C_); h2(11260, C_, False)
settitle(10483, "Écrans sans URL propre", B_); h2(10483, B_, False)
settitle(2387, "Arborescence cible", A_)
delete(195, 2387)                                      # titre, introduction, Sources, Conventions
R.append({"insertText": {"location": {"index": 195}, "text": T1 + "\n\n" + T3 + "\n"}})
a1 = 195; a2 = a1 + u16(T1) + 1; a3 = a2 + 1; a4 = a3 + u16(T3) + 1
ps(a1, a2, namedStyleType="HEADING_2", spaceAbove=0, pageBreakBefore=False)
ts(a1, a2, H2T)
ps(a2, a3, namedStyleType="NORMAL_TEXT", alignment="CENTER", lineSpacing=100, spaceAbove=0, spaceBelow=0, keepWithNext=False, pageBreakBefore=False)
ts(a2, a3, dict(f=(SG, 400), size=6, color=INK2))
ps(a3, a4, namedStyleType="HEADING_1", spaceAbove=0, pageBreakBefore=True)
ts(a3, a4, H1T)
h2(a4, A_, False)
R.append({"insertInlineImage": {"location": {"index": a2}, "uri": uri,
          "objectSize": {"width": pt(728), "height": pt(480.4)}}})

# ---- partie portrait : un seul insertText dans le paragraphe vide qui précède le saut de section (index 193)
n = sum(len(r) for _, r in D.CIBLE)
src = lambda s: sum(1 for _, rr in D.CIBLE for x in rr if x[6] == s)

def refs(rr):
    groups = []
    for x in rr:
        letter = re.match(r"[A-Z]+", x[0]).group(0)
        if groups and groups[-1][0] == letter: groups[-1][2] = x[0]
        else: groups.append([letter, x[0], x[0]])
    out = []
    for _, a, b in groups:
        na, nb = int(a[len(_):]), int(b[len(_):])
        out.append(a if a == b else ("%s et %s" % (a, b) if nb == na + 1 else "%s à %s" % (a, b)))
    return ", ".join(out)

items = []
for sec, rr in D.CIBLE:
    gab = any(x[3].startswith("Gabarit") for x in rr)
    label = "page" if len(rr) == 1 else ("pages et gabarits" if gab else "pages")
    items.append("%s : %d %s (%s)" % (sec.split(" (")[0], len(rr), label, refs(rr)))

S1, S2, S3 = "1.1 Arborescence cible", "1.2 Correspondance avec le site actuel", "1.3 Points à arbitrer"
P = []            # (texte, genre)
P.append(("Sommaire", "toc0"))
P.append(("1. Arborescence", "toc1"))
for t in (S1, S2, S3, T1): P.append((t, "toc2"))
P.append(("Annexes", "toc1"))
for t in ANNEXES: P.append((t, "toc2"))
P.append(("1. Arborescence", "h1"))
P.append(("Ce chapitre fixe la liste des pages et des gabarits du futur site, leurs URL, leur accès et leur correspondance avec le site actuel. "
          "Il part de la feuille « Nouvelle Arborescence Site », complétée par les pages de réservation, de paiement et de compte, "
          "puis contrôlée contre l'ancienne arborescence, le site en ligne et le backlog. Les tableaux détaillés sont regroupés en annexe.", "body"))
P.append((S1, "h2"))
P.append(("L'arborescence cible compte %d pages et gabarits : %d viennent de la feuille de référence, %d du backlog et %d couvrent la réservation, "
          "le paiement et le compte. Elle se répartit en %d familles." % (n, src("Arbo"), src("Backlog"), src("Demande"), len(D.CIBLE)), "lead"))
for it in items: P.append((it, "bullet"))
P.append(("Le détail de chaque page (URL, type, accès, lot et rôle) est en annexe A. Les écrans sans URL propre sont en annexe B "
          "et les pages prévues après l'ouverture en annexe C.", "after"))
P.append((S2, "h2"))
P.append(("Chaque URL du site actuel reçoit une redirection 301 vers sa nouvelle page. Le site actuel répond 200 à toute URL inconnue placée sous /emplacement/ "
          "et y renvoie les autres URL inconnues. À l'ouverture, une URL sans correspondance répondra 404.", "body"))
P.append(("Les règles par famille d'URL sont en annexe D. Le détail par lieu, par espace et par article est en annexes E, F et G.", "body"))
P.append((S3, "h2"))
P.append(("14 points restent à arbitrer avant de figer les URL, dont le nombre de lieux de réunion, les slugs de quartier des bureaux "
          "et les URL des tunnels et du compte. Ils sont listés en annexe H, avec la proposition retenue dans ce chapitre.", "body"))
P.append(("Le schéma de la page suivante reprend l'ensemble : pages, gabarits, étapes de tunnel, pages connectées, parcours et anciennes URL redirigées.", "body"))

START = 193
R.append({"insertText": {"location": {"index": START}, "text": "".join(t + "\n" for t, _ in P)}})
pos, cur = [], START
for t, k in P:
    pos.append((cur, cur + u16(t) + 1, t, k)); cur += u16(t) + 1
END = cur
ps(START, END, namedStyleType="NORMAL_TEXT", spaceAbove=0, spaceBelow=6, indentStart=0, indentFirstLine=0, keepWithNext=False, pageBreakBefore=False)
ts(START, END, BODYT)

def runs(kind):
    """Plages contiguës de paragraphes du même genre."""
    out = []
    for a, b, t, k in pos:
        if k != kind: continue
        if out and out[-1][1] == a: out[-1][1] = b
        else: out.append([a, b])
    return out

for a, b in runs("toc0"):
    ps(a, b, pageBreakBefore=True, spaceBelow=16); ts(a, b, H1T)
for a, b in runs("toc1"):
    ps(a, b, spaceAbove=12, spaceBelow=4); ts(a, b, dict(f=(SG, 600), size=11, color=INK))
for a, b in runs("toc2"):
    ps(a, b, spaceBelow=4, indentStart=18, indentFirstLine=18)
for a, b in runs("h1"):
    ps(a, b, namedStyleType="HEADING_1", spaceAbove=0, pageBreakBefore=True); ts(a, b, H1T)
for a, b in runs("h2"):
    ps(a, b, namedStyleType="HEADING_2"); ts(a, b, H2T)
for a, b in runs("lead"):
    ps(a, b, keepWithNext=True)
for a, b in runs("after"):
    ps(a, b, spaceAbove=6)
for a, b in runs("bullet"):
    ps(a, b, spaceBelow=3)
    R.append({"createParagraphBullets": {"range": {"startIndex": a, "endIndex": b - 1}, "bulletPreset": "BULLET_DISC_CIRCLE_SQUARE"}})
for a, b, t, k in pos:
    if k == "bullet": ts(a, a + u16(t.split(" : ")[0]), dict(f=(SG, 600), color=INK))
toc = [(a, b - 1, t) for a, b, t, k in pos if k in ("toc1", "toc2")]

# ---- renvois internes des tableaux, désormais vers les annexes
for old, new in [
    ("Détail au tableau Lieux.", "Détail en annexe E."),
    ("Détail au tableau Espaces.", "Détail en annexe F."),
    ("Détail au tableau Articles.", "Détail en annexe G."),
    ("Cibles proposées dans les règles par famille d'URL.", "Cibles proposées en annexe D."),
    ("Slugs proposés au tableau Lieux, à valider.", "Slugs proposés en annexe E, à valider."),
    ("Segments proposés aux sections Réservation et Compte client, à valider.",
     "Segments proposés en annexe A (sections Réservation et Compte client), à valider."),
]:
    R.append({"replaceAllText": {"containsText": {"text": old, "matchCase": True}, "replaceText": new}})

os.makedirs(outdir, exist_ok=True)
for f in os.listdir(outdir):
    if f.startswith("restr_"): os.remove(os.path.join(outdir, f))
lots, cur_lot, size = [], [], 0
for r in R:
    s = len(json.dumps(r, ensure_ascii=False, separators=(",", ":")))
    if cur_lot and size + s > limit:
        lots.append(cur_lot); cur_lot, size = [], 0
    cur_lot.append(r); size += s + 1
lots.append(cur_lot)
for k, lot in enumerate(lots):
    p = os.path.join(outdir, "restr_%d.json" % (k + 1))
    open(p, "w", encoding="utf-8").write(json.dumps(lot, ensure_ascii=False, separators=(",", ":")))
    print(p, len(lot), "requêtes", os.path.getsize(p), "octets")
json.dump(toc, open(os.path.join(outdir, "toc.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("partie portrait:", START, "->", END, "| lignes du sommaire:", len(toc), "| requêtes:", len(R))
for it in items: print("  -", it)
