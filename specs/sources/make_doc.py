# -*- coding: utf-8 -*-
"""Construit les requêtes documents.batchUpdate du chapitre Arborescence.
Usage : make_doc.py <étape> <curseur> <dossier de sortie>
  étape : cover | tree | rest1 | rest2 | end
  curseur : index du paragraphe vide final où écrire."""
import json, sys, os
sys.path.insert(0, os.path.dirname(__file__))
import arbo_data as D

def rgb(h): return {"red": round(int(h[1:3], 16) / 255, 3), "green": round(int(h[3:5], 16) / 255, 3), "blue": round(int(h[5:7], 16) / 255, 3)}
INK, INK2, INK3 = rgb("#16130f"), rgb("#4a443c"), rgb("#8a8377")
PAPER, PAPER3, ACC, HAIR, WHITE = rgb("#f3f1ea"), rgb("#e3dfd2"), rgb("#ff00b0"), rgb("#d5d2ca"), rgb("#ffffff")
def col(c): return {"color": {"rgbColor": c}}
def pt(n): return {"magnitude": n, "unit": "PT"}
def font(f, w=400): return {"fontFamily": f, "weight": w}
SG, MONO, SERIF = "Space Grotesk", "JetBrains Mono", "Fraunces"
def u16(s): return len(s.encode("utf-16-le")) // 2

class Doc:
    def __init__(self, cur):
        self.cur = cur; self.reqs = []
    def add(self, r): self.reqs.append(r)
    def ts(self, a, b, **st):
        if b <= a: return
        style = {}; fields = []
        if "f" in st: style["weightedFontFamily"] = font(*st["f"]); fields.append("weightedFontFamily")
        if "size" in st: style["fontSize"] = pt(st["size"]); fields.append("fontSize")
        if "color" in st: style["foregroundColor"] = col(st["color"]); fields.append("foregroundColor")
        if "bold" in st: style["bold"] = st["bold"]; fields.append("bold")
        self.add({"updateTextStyle": {"range": {"startIndex": a, "endIndex": b}, "textStyle": style, "fields": ",".join(fields)}})
    def ps(self, a, b, **st):
        style = {}; fields = []
        for k, v in st.items():
            style[k] = pt(v) if k in ("spaceAbove", "spaceBelow") else v
            fields.append(k)
        self.add({"updateParagraphStyle": {"range": {"startIndex": a, "endIndex": b}, "paragraphStyle": style, "fields": ",".join(fields)}})

    KINDS = {
        "eyebrow": (dict(namedStyleType="NORMAL_TEXT", spaceBelow=10), dict(f=(MONO, 500), size=8, color=INK3)),
        "title": (dict(namedStyleType="TITLE"), dict(f=(SERIF, 600), size=34, color=INK)),
        "subtitle": (dict(namedStyleType="SUBTITLE"), dict(f=(SG, 400), size=14, color=INK2)),
        "meta": (dict(namedStyleType="NORMAL_TEXT", spaceBelow=14), dict(f=(MONO, 400), size=8, color=INK3)),
        "h1": (dict(namedStyleType="HEADING_1", spaceAbove=0), dict(f=(SERIF, 600), size=26, color=INK)),
        "h2": (dict(namedStyleType="HEADING_2"), dict(f=(SG, 600), size=15, color=INK)),
        "h3": (dict(namedStyleType="HEADING_3"), dict(f=(SG, 600), size=11, color=INK2)),
        "body": (dict(namedStyleType="NORMAL_TEXT", spaceBelow=6), dict(f=(SG, 400), size=10, color=INK2)),
        "lead": (dict(namedStyleType="NORMAL_TEXT", spaceBelow=6, keepWithNext=True), dict(f=(SG, 400), size=10, color=INK2)),
    }
    def style_par(self, a, L, kind, **extra):
        p, t = self.KINDS[kind]
        p = dict(p); p.update(extra)
        self.ps(a, a + L + 1, **p)
        self.ts(a, a + L + 1, **t)

    def para(self, text, kind="body", **extra):
        a = self.cur; L = u16(text)
        self.add({"insertText": {"location": {"index": a}, "text": text + "\n"}})
        self.style_par(a, L, kind, **extra)
        self.cur = a + L + 1
        return a

    def bullets(self, items):
        a = self.cur
        for it in items:
            s = self.para(it, "body", spaceBelow=3)
            if " : " in it:
                self.ts(s, s + u16(it.split(" : ")[0]), f=(SG, 600), color=INK)
        self.add({"createParagraphBullets": {"range": {"startIndex": a, "endIndex": self.cur - 1}, "bulletPreset": "BULLET_DISC_CIRCLE_SQUARE"}})

    def section_break(self):
        i = self.cur
        self.add({"insertSectionBreak": {"location": {"index": i}, "sectionType": "NEXT_PAGE"}})
        self.cur = i + 2
        self.add({"updateSectionStyle": {"range": {"startIndex": self.cur, "endIndex": self.cur + 1}, "sectionStyle": {
            "flipPageOrientation": True, "marginTop": pt(30), "marginBottom": pt(30), "marginLeft": pt(36), "marginRight": pt(36)},
            "fields": "flipPageOrientation,marginTop,marginBottom,marginLeft,marginRight"}})

    def table(self, pre, pre_kind, rows, widths, mono_cols=(), whole_mono=False, sections=(), accent=(), dark=(), size=8, **extra):
        """pre : paragraphe placé juste avant le tableau. rows[0] : en-tête."""
        a = self.cur; L0 = u16(pre)
        self.add({"insertText": {"location": {"index": a}, "text": pre}})
        i = a + L0
        R, C = len(rows), len(rows[0])
        self.add({"insertTable": {"rows": R, "columns": C, "location": {"index": i}}})
        base = lambda r, c: i + 4 + r * (2 * C + 1) + 2 * c
        for r in range(R - 1, -1, -1):
            for c in range(C - 1, -1, -1):
                if rows[r][c]:
                    self.add({"insertText": {"location": {"index": base(r, c)}, "text": rows[r][c]}})
        start = {}; acc = 0
        for r in range(R):
            for c in range(C):
                start[(r, c)] = base(r, c) + acc
                acc += u16(rows[r][c])
        end = i + 3 + R * (2 * C + 1) + acc      # paragraphe vide après le tableau
        T = {"index": i + 1}
        self.style_par(a, L0, pre_kind, **extra)
        hair = {"color": col(HAIR), "width": pt(0.5), "dashStyle": "SOLID"}
        none = {"color": col(WHITE), "width": pt(0), "dashStyle": "SOLID"}
        self.add({"updateTableCellStyle": {"tableStartLocation": T, "tableCellStyle": {
            "backgroundColor": col(WHITE), "borderTop": hair, "borderBottom": hair, "borderLeft": none, "borderRight": none,
            "paddingTop": pt(3), "paddingBottom": pt(3), "paddingLeft": pt(4), "paddingRight": pt(4)},
            "fields": "backgroundColor,borderTop,borderBottom,borderLeft,borderRight,paddingTop,paddingBottom,paddingLeft,paddingRight"}})
        def row_bg(r, c0, n, color, span=1):
            self.add({"updateTableCellStyle": {"tableRange": {"tableCellLocation": {"tableStartLocation": T, "rowIndex": r, "columnIndex": c0},
                      "rowSpan": span, "columnSpan": n}, "tableCellStyle": {"backgroundColor": col(color)}, "fields": "backgroundColor"}})
        row_bg(0, 0, C, INK)
        for r in sections: row_bg(r, 0, C, PAPER3)
        for (r0, r1, c) in dark: row_bg(r0, c, 1, INK, r1 - r0 + 1)
        groups = {}
        for c, w in enumerate(widths): groups.setdefault(w, []).append(c)
        for w, cs in groups.items():
            self.add({"updateTableColumnProperties": {"tableStartLocation": T, "columnIndices": cs,
                      "tableColumnProperties": {"widthType": "FIXED_WIDTH", "width": pt(w)}, "fields": "width,widthType"}})
        self.add({"pinTableHeaderRows": {"tableStartLocation": T, "pinnedHeaderRowsCount": 1}})
        self.add({"updateTableRowStyle": {"tableStartLocation": T, "tableRowStyle": {"preventOverflow": True}, "fields": "preventOverflow"}})
        # texte
        self.add({"updateParagraphStyle": {"range": {"startIndex": i + 4, "endIndex": end - 1}, "paragraphStyle": {
            "namedStyleType": "NORMAL_TEXT", "spaceAbove": pt(0), "spaceBelow": pt(0), "lineSpacing": 105, "keepWithNext": False},
            "fields": "namedStyleType,spaceAbove,spaceBelow,lineSpacing,keepWithNext"}})
        self.ts(i + 4, end - 1, f=(MONO, 400) if whole_mono else (SG, 400), size=7.5 if whole_mono else size, color=INK)
        self.ts(start[(0, 0)], start[(0, C - 1)] + u16(rows[0][C - 1]), f=(MONO, 700), size=7, color=PAPER)
        for r in range(1, R):
            if r in sections:
                self.ts(start[(r, 0)], start[(r, C - 1)] + u16(rows[r][C - 1]), f=(MONO, 700))
                continue
            for c in mono_cols:
                self.ts(start[(r, c)], start[(r, c)] + u16(rows[r][c]), f=(MONO, 400))
        for (r, c) in accent:
            self.ts(start[(r, c)], start[(r, c)] + u16(rows[r][c]), bold=True, color=ACC)
        for (r0, r1, c) in dark:
            for r in range(r0, r1 + 1):
                self.ts(start[(r, c)], start[(r, c)] + u16(rows[r][c]), bold=True, color=PAPER)
        self.cur = end

# ---------------------------------------------------------------- contenus
def cover(d):
    a = d.para("● CODE.STORE × URBAN STATION", "eyebrow", spaceAbove=190)
    d.ts(a, a + 1, color=ACC)
    d.para("Spécifications générales", "title")
    d.para("Refonte du site urbanstation.fr", "subtitle")
    d.para("Version 0.1 · 19 décembre 2026 · Document de travail", "meta")
    d.para("Seul le chapitre Arborescence est rédigé à ce stade.", "body")
    d.section_break()
    d.add({"updateDocumentStyle": {"documentStyle": {"background": {"color": col(PAPER)}}, "fields": "background"}})

def tree(d):
    n = sum(len(r) for _, r in D.CIBLE)
    src = lambda s: sum(1 for _, rr in D.CIBLE for x in rr if x[6] == s)
    d.para("Arborescence", "h1")
    d.para("Ce chapitre fixe la liste des pages et des gabarits du futur site, leurs URL, leur accès et leur correspondance avec le site actuel. "
           "Il part de la feuille « Nouvelle Arborescence Site », complétée par les pages de réservation, de paiement et de compte, "
           "puis contrôlée contre l'ancienne arborescence, le site en ligne et le backlog.")
    vus, sitemap, feuille = D.inventaire()
    d.table("Sources et contrôles", "h2", [
        ["SOURCE", "PÉRIMÈTRE", "RÉSULTAT"],
        ["Nouvelle Arborescence Site, feuille de référence", "24 lignes : 15 pages et 9 gabarits", "Reprise en totalité. Base des URL de ce chapitre."],
        ["Ancienne Arborescence", "%d lignes, %d URL distinctes" % (len(D.FEUILLE), len(feuille)),
         "Les %d URL ont une cible. Les écarts de la feuille figurent aux points à arbitrer." % len(feuille)],
        ["Site en ligne urbanstation.fr, exploré le 19 décembre 2026",
         "%d URL relevées (sitemap, liens internes, routes de compte), dont %d pages servies" % (len(vus), sum(1 for s in vus.values() if s == 200)),
         "52 pages absentes de l'ancienne feuille, toutes rattachées à une cible : 36 formulaires de contact contextualisés, 8 articles, "
         "4 fiches emplacement, /contactez-nous, /login, le panier et la connexion au back-office."],
        ["Backlog, priorité 1", "Lignes FRONT et COMPTE",
         "%d lignes ajoutées (source Backlog). Les pages de la feuille que le backlog place en P2 ou P3 portent ce lot." % src("Backlog")],
        ["Pages demandées", "Réservation, paiement, mon compte, mes devis, mes factures, mes réservations", "%d lignes ajoutées (source Demande)." % src("Demande")],
    ], [190, 220, 359])
    d.para("Conventions de lecture", "h2")
    d.bullets([
        "Segment entre crochets : partie variable de l'URL, remplacée par le slug du contenu ou par une référence.",
        "Type : Page pour une page unique, Gabarit × N pour un modèle décliné en N pages (N à l'ouverture, quand il est connu), Étape pour un écran de tunnel.",
        "Accès : Public, Connecté (compte client requis) ou Lien signé (URL à jeton, non devinable).",
        "Lot : priorité du backlog, P1 pour l'ouverture de février 2027, P2 et P3 ensuite.",
        "Source : Arbo pour la feuille de référence, Backlog pour une page issue du backlog, Demande pour la réservation, le paiement et le compte.",
        "URL : minuscules, sans accent, mots séparés par des tirets, sans barre oblique finale. Une URL publiée ne change plus sans redirection 301.",
        "Indexation : les pages publiques sont indexables, sauf les tunnels, le kit d'accès, les pages de compte et les pages à lien signé.",
    ])
    d.para("Arborescence cible", "h2")
    rows = [["RÉF", "PAGE OU GABARIT", "URL CIBLE", "TYPE", "ACCÈS", "LOT", "SOURCE", "RÔLE"]]
    sections, accent, dark_rows = [], [], []
    for sec, rr in D.CIBLE:
        sections.append(len(rows)); rows.append(["", sec.upper(), "", "", "", "", "", ""])
        for x in rr:
            r = len(rows); rows.append(list(x))
            if x[3].startswith("Gabarit"): accent.append((r, 3))
            if x[4] == "Connecté": dark_rows.append(r)
    dark = []
    for r in dark_rows:
        if dark and dark[-1][1] == r - 1: dark[-1][1] = r
        else: dark.append([r, r, 4])
    d.table("%d lignes : %d de la feuille de référence, %d du backlog, %d pour la réservation, le paiement et le compte." % (n, src("Arbo"), src("Backlog"), src("Demande")),
            "lead", rows, [28, 150, 262, 62, 50, 26, 44, 147], mono_cols=(2,), sections=sections, accent=accent, dark=[tuple(x) for x in dark])

def rest1(d):
    d.table("Écrans sans URL propre", "h2", [["ÉCRAN", "OUVERT DEPUIS", "LOT"]] + [list(x) for x in D.SANS_URL], [330, 379, 60])
    d.table("Pages prévues après l'ouverture", "h2", [["PAGE", "RATTACHEMENT", "LOT"]] + [list(x) for x in D.EXTENSIONS], [330, 379, 60])
    d.para("Correspondance avec le site actuel", "h2", pageBreakBefore=True)
    d.para("Chaque URL du site actuel reçoit une redirection 301 vers sa nouvelle page. Le site actuel répond 200 à toute URL inconnue placée sous /emplacement/ "
           "et y renvoie les autres URL inconnues. À l'ouverture, une URL sans correspondance répondra 404.")
    RE = D.RE
    vus, _, _ = D.inventaire()
    cnt = lambda p: sum(1 for u in vus if u.startswith(p))
    rules = [
        ["/", "1", "/", "Inchangée."],
        ["/offre-event", "1", RE + "/offre-evenements", ""],
        ["/offre-bureaux", "1", "/bureaux", "Sans cible dans l'ancienne feuille."],
        ["/emplacement/event, /emplacement/event/[filtre]", "2", RE + "/nos-lieux", "/emplacement/event/salle-de-reunions est mappée vers /bureaux dans l'ancienne feuille."],
        ["/emplacement/salle, /salle", "2", RE + "/nos-lieux", "Mappée vers /bureaux dans l'ancienne feuille."],
        ["/emplacement/bureaux, /emplacement/bureaux/[filtre]", "1", "/bureaux", ""],
        ["/emplacements/[lieu de bureaux]", str(len(D.LIEUX_BUREAUX)), "/bureaux/louer-un-bureau-[quartier]", "Détail au tableau Lieux."],
        ["/emplacements/[lieu événementiel]", str(len(D.LIEUX_EVENT)), RE + "/nos-lieux/[lieu]", "Détail au tableau Lieux."],
        ["/emplacements/event-espace-[espace]", str(len(D.EMPL_ESPACES)), RE + "/nos-lieux/gare-de-lyon/[espace]", "Doublons des fiches /room, exclus par robots.txt."],
        ["/room/[salle]", str(cnt("/room/")), RE + "/nos-lieux/[lieu]/[espace]", "Détail au tableau Espaces."],
        ["/salle/[salle]", str(cnt("/salle/")), RE + "/nos-lieux/[lieu]/[espace]", "Ancienne demande de devis. La fiche espace ouvre la réservation."],
        ["/contact-us", "1", "/contact-us", "Inchangée."],
        ["/contactez-nous", "1", "/contact-us", "Absente de l'ancienne feuille."],
        ["/contact-us/bureaux, /contact-us/event", "2", "/contact-us", ""],
        ["/contact-us/bureaux/[contexte], /contact-us/event/[contexte], /contact-us/room/[salle]", str(cnt("/contact-us/") - 2), "/contact-us",
         "Formulaires contextualisés. Le contexte est repris par les modales de devis et de rappel."],
        ["/blog/pages", "1", "/ressources", ""],
        ["/blog/page/[slug]", str(len(D.articles())), "/[rubrique]/[article]", "Détail au tableau Articles."],
        ["/c-est-quoi", "1", "/qui-sommes-nous", ""],
        ["/nos-valeurs", "1", "/qui-sommes-nous/nos-valeurs", ""],
        ["/team", "1", "/qui-sommes-nous/team", ""],
        ["/solutions", "1", "/gestion-de-lieux", ""],
        ["/plan-du-site, /conditions-generales-de-vente, /mentions-legales, /politique-des-donnees-personnelles", "4", "URL identiques", "Inchangées."],
        ["/login, /login-check, /emplacement/login-check", "3", "/connexion", "Sans cible dans l'ancienne feuille."],
        ["/register", "1", "/inscription", "Formulaire placé aujourd'hui dans le panneau latéral."],
        ["/forgotten-password", "1", "/mot-de-passe-oublie", "Sans cible dans l'ancienne feuille."],
        ["/account/[page]", "", "/mon-compte", "Routes de compte de l'ancien site : tableau de bord, commandes, profil."],
        ["/cart, /checkout/[étape], /order/thank-you", "", RE + "/nos-lieux", "Panier de l'ancien site."],
        ["/logout, /newsletter-subscribe, /admin/[page]", "", "Aucune", "Actions et back-office, sans page publique."],
        ["/sitemap/urban/sitemap.xml", "1", "/sitemap.xml", ""],
        ["/emplacement/[autre], toute autre URL", "", "404", "Le site actuel répond 200 et affiche le listing des bureaux."],
    ]
    d.table("Règles par famille d'URL", "h3", [["ANCIENNE URL", "NB", "NOUVELLE URL", "REMARQUE"]] + rules, [262, 30, 262, 215], whole_mono=True)
    lieux = [[n, o, "%s/nos-lieux/%s" % (RE, s)] for s, n, o in D.LIEUX_EVENT]
    noms = {a: n for a, n, _, _ in D.ESPACES}
    lieux += [[noms[s] + " (doublon)", "/emplacements/" + o, "%s/nos-lieux/gare-de-lyon/%s" % (RE, s)] for o, s in D.EMPL_ESPACES]
    lieux += [[n, "/emplacements/" + a, "/bureaux/louer-un-bureau-" + q] for a, n, q in D.LIEUX_BUREAUX]
    d.table("Lieux", "h3", [["LIEU", "ANCIENNE URL", "NOUVELLE URL"]] + lieux, [150, 250, 369], whole_mono=True)

def rest2(d):
    RE = D.RE
    esp = [[n, "/room/" + a, "%s/nos-lieux/%s/%s" % (RE, l, s)] for a, n, l, s in D.ESPACES]
    d.para("Espaces", "h3")
    d.table("Les URL /salle/[salle] suivent la même correspondance. Les slugs cibles sont dérivés du nom actuel de l'espace.", "lead",
            [["ESPACE", "ANCIENNE URL", "NOUVELLE URL"]] + esp, [150, 250, 369], whole_mono=True)
    d.para("Articles", "h3")
    d.table("Le slug cible est dérivé du titre de l'article, la rubrique est celle de l'import déjà réalisé dans le CMS, ramenée aux 3 verticales.", "lead",
            [["ANCIENNE URL", "NOUVELLE URL"]] + [[a, n] for a, n, _ in D.articles()], [384, 385], whole_mono=True)

def end(d):
    d.para("Schéma de l'arborescence", "h2", pageBreakBefore=True, spaceAbove=0)
    d.para("[Schéma à insérer : specs/arborescence-cible.png]", "body", alignment="CENTER")
    pts = [
        ["Nombre de lieux de réunion", "La feuille de référence annonce 2 pages lieu. Le site en ligne en compte 4 (Gare de Lyon, Bastille, Auteuil, Cité) pour 21 espaces.",
         "4 pages lieu. Auteuil et Cité n'ont qu'un espace chacun."],
        ["Fiches bureaux dirigées vers les lieux de réunion", "L'ancienne feuille envoie 5 lieux de bureaux (Daumesnil, Maison de la RATP, Nation-Philidor, Réaumur 120, Val Bienvenüe) "
         "vers une fiche espace de réunion.", "/bureaux/louer-un-bureau-[quartier], comme le prévoit la feuille de référence."],
        ["Listings de salles", "/emplacement/event/salle-de-reunions et /emplacement/salle sont mappées vers /bureaux.", "Redirection vers Nos lieux (R3)."],
        ["URL sans cible dans l'ancienne feuille", "/offre-bureaux (285 sessions en 2026), la connexion, le mot de passe oublié, 4 formulaires /contact-us/room et 4 demandes /salle marquées « NON ».",
         "Cibles proposées dans les règles par famille d'URL."],
        ["Articles", "32 articles sont en ligne, 24 figurent dans l'ancienne feuille. Deux cibles y sont erronées : l'article RSE pointe vers l'article sur les conférences de presse, "
         "et catalogue-animations porte un segment en double.", "Les 32 articles sont repris, avec un slug dérivé du titre."],
        ["Rubriques d'articles", "La feuille de référence prévoit 3 verticales. Le CMS porte 4 rubriques (bureaux-a-paris, evenements-entreprise-paris, salle-de-reunion-paris, "
         "gestion-hospitality-lieux) et classe l'article Gare de Lyon en bureaux, l'ancienne feuille en événements.",
         "3 rubriques alignées sur les URL des verticales. Les rubriques réunion et événement fusionnent."],
        ["Lot du hub éditorial", "Le backlog place le hub et le gabarit d'article en P2. Les 32 articles doivent pourtant garder une destination à l'ouverture.",
         "Ressources (E1) et Article (E2) livrés à l'ouverture, au moins dans une version simple."],
        ["Landings SEO", "Les gabarits par quartier, capacité, service et effectif de la feuille sont en P2 ou P3 au backlog.", "URL réservées dès maintenant, pages produites selon le lot."],
        ["URL partagées au même niveau", "Sous /reserver-une-salle-organiser-evenement cohabitent types d'événement, services, landings et articles. Sous /bureaux, lieux, landings et articles.",
         "Unicité des slugs garantie par le CMS et liste de segments réservés (nos-lieux, offre-evenements, acces)."],
        ["Slugs de quartier des bureaux", "Deux lieux sont à Fontenay-sous-Bois (Val Bienvenüe, Esterel). Gare de Lyon a une page côté réunions et une page côté bureaux.",
         "Slugs proposés au tableau Lieux, à valider."],
        ["Landing et offres de bureaux", "Le backlog décrit deux landings (louer au mois, installer votre équipe) et une fiche offre. La feuille prévoit une page /bureaux et une page par lieu.",
         "Une seule landing /bureaux. Fiche offre (B3) à confirmer : page dédiée ou bloc de la page du lieu."],
        ["URL des tunnels et du compte", "Aucune source ne fixe ces URL.", "Segments proposés aux sections Réservation et Compte client, à valider."],
        ["URL en anglais", "/contact-us et /qui-sommes-nous/team sont en anglais dans une arborescence en français.", "Conservées telles que dans la feuille de référence."],
        ["Erreurs 404", "Le site actuel n'en renvoie pas : toute URL inconnue affiche le listing des bureaux. La page 404 est en P3 au backlog.",
         "Vraie réponse 404 dès l'ouverture, page dédiée selon le lot."],
    ]
    d.table("Points à arbitrer", "h2", [["SUJET", "CONSTAT", "PROPOSITION RETENUE DANS CE CHAPITRE"]] + pts, [150, 340, 279], pageBreakBefore=True)

if __name__ == "__main__":
    step, cur, outdir = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    d = Doc(cur)
    globals()[step](d)
    os.makedirs(outdir, exist_ok=True)
    limit = int(sys.argv[4]) if len(sys.argv) > 4 else 10 ** 9
    # découpe en lots de taille bornée (les requêtes sont séquentielles : toute coupe est valide)
    lots, cur_lot, size = [], [], 0
    for r in d.reqs:
        s = len(json.dumps(r, ensure_ascii=False, separators=(",", ":")))
        if cur_lot and size + s > limit:
            lots.append(cur_lot); cur_lot, size = [], 0
        cur_lot.append(r); size += s + 1
    lots.append(cur_lot)
    for k, lot in enumerate(lots):
        p = os.path.join(outdir, "%s_%d.json" % (step, k + 1))
        open(p, "w", encoding="utf-8").write(json.dumps(lot, ensure_ascii=False, separators=(",", ":")))
        print(p, len(lot), "requêtes", os.path.getsize(p), "octets")
    print("curseur final:", d.cur, "| total requêtes:", len(d.reqs))
