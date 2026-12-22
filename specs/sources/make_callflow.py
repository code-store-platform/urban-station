# -*- coding: utf-8 -*-
"""Schémas de l'intégration Digifactory (style code.store).
Sorties dans le dossier donné en argument : schema-appels.svg/.html et call-flow.svg/.html.
Usage : python3 make_callflow.py <dossier de sortie>
"""
import sys, html

PAPER, PAPER2, PAPER3 = "#f3f1ea", "#eceae1", "#e3dfd2"
INK, INK2, INK3, ACC = "#16130f", "#4a443c", "#8a8377", "#ff00b0"
SANS = "'Space Grotesk', 'Helvetica Neue', Arial, sans-serif"
MONO = "'JetBrains Mono', Menlo, monospace"
FONTS = ('<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700'
         '&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">')
DEFS = ('<defs>'
        '<marker id="aI" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="%s"/></marker>'
        '<marker id="aA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="%s"/></marker>'
        '<marker id="aG" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="%s"/></marker>'
        '</defs>') % (INK, ACC, INK3)


class Svg:
    def __init__(self, w, h):
        self.w, self.h, self.o = w, h, [DEFS, '<rect width="%d" height="%d" fill="%s"/>' % (w, h, PAPER)]

    def text(self, x, y, s, size=12, fam=SANS, fill=INK, weight=400, anchor="start", ls=None):
        extra = ' letter-spacing="%s"' % ls if ls else ""
        self.o.append('<text x="%.1f" y="%.1f" font-family="%s" font-size="%s" font-weight="%s" fill="%s" text-anchor="%s"%s>%s</text>'
                      % (x, y, fam, size, weight, fill, anchor, extra, html.escape(s)))

    def rect(self, x, y, w, h, fill="#fff", stroke=INK, sw=1, rx=0, dash=None):
        self.o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%s" fill="%s" stroke="%s" stroke-width="%s"%s/>'
                      % (x, y, w, h, rx, fill, stroke, sw, ' stroke-dasharray="%s"' % dash if dash else ""))

    def line(self, pts, color=INK, sw=1.2, dash=None, end=True, start=False):
        m = {INK: "aI", ACC: "aA"}.get(color, "aG")
        self.o.append('<path d="M%s" fill="none" stroke="%s" stroke-width="%s"%s%s%s/>' % (
            " L".join("%.1f %.1f" % p for p in pts), color, sw,
            ' stroke-dasharray="%s"' % dash if dash else "",
            ' marker-end="url(#%s)"' % m if end else "", ' marker-start="url(#%s)"' % m if start else ""))

    def tag(self, x, y, s, fill=ACC, fg="#fff"):
        w = 10 + 6.4 * len(s)
        self.rect(x, y, w, 16, fill, "none", 0)
        self.text(x + w / 2, y + 11.6, s, 10, MONO, fg, 700, "middle")
        return w

    def save(self, path):
        svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s</svg>' % (self.w, self.h, self.w, self.h, "".join(self.o))
        open(path + ".svg", "w", encoding="utf-8").write(svg)
        open(path + ".html", "w", encoding="utf-8").write(
            '<!doctype html><html><head><meta charset="utf-8">%s<style>html,body{margin:0;background:%s}svg{display:block}</style></head><body>%s</body></html>' % (FONTS, PAPER, svg))


# ---------------------------------------------------------------- 1. Vue d'ensemble
def overview(path):
    W, H = 1280, 760
    g = Svg(W, H)
    g.text(32, 44, "Intégration Digifactory : qui appelle quoi", 22, SANS, INK, 700)
    g.text(32, 66, "Le navigateur ne parle qu'au site. Le site lit le contenu dans Strapi et tout le reste dans Digifactory.", 12.5, SANS, INK2)

    def box(x, y, w, h, title, sub=None, dark=False, dash=None):
        g.rect(x, y, w, h, INK if dark else "#fff", INK, 1.2, 0, dash)
        g.text(x + 14, y + 26, title, 15, SANS, PAPER if dark else INK, 700)
        if sub:
            g.text(x + 14, y + 43, sub, 10.5, MONO, "#cfcabd" if dark else INK2)

    def items(x, y, rows, size=11.2, fam=SANS, fill=INK, dy=17):
        for i, r in enumerate(rows):
            g.text(x, y + dy * i, r, size, fam, fill)

    # Navigateur
    box(32, 110, 190, 250, "Navigateur", "visiteur ou client connecté")
    items(46, 182, ["Recherche et filtres", "Fiche espace", "Tunnel de réservation", "Demandes : contact, devis", "Mon compte"])
    g.text(46, 300, "Ne voit jamais la clé", 10.5, SANS, INK2)
    g.text(46, 315, "ni les numéros Digifactory", 10.5, SANS, INK2)

    # Site
    box(300, 110, 290, 420, "Serveur du site", "seul à appeler Strapi et Digifactory", dark=True)
    y = 184
    for t, rows in [("Session", ["sélection : espace, date, plage, pax", "opportunityNr, quotationNr, orderNr"]),
                    ("Compte", ["digifactoryContactNr", "digifactoryCompanyNr"]),
                    ("Clé d'API", ["en-tête X_DIGI_TOKEN"]),
                    ("Cache", ["disponibilités : 30 s au plus", "catalogue des offres : quelques minutes"]),
                    ("Calculs", ["intervalles libres → plages", "total estimé avant « Réserver »"])]:
        g.text(314, y, t.upper(), 9.6, MONO, ACC, 700, ls="0.08em")
        for i, r in enumerate(rows):
            g.text(314, y + 16 + 15 * i, r, 11, SANS, PAPER)
        y += 28 + 15 * len(rows)

    # Strapi
    box(690, 110, 558, 132, "Strapi", "contenu, filtres, correspondances, réglages")
    items(704, 178, ["Lieux, espaces, dispositions, plages, services, typologies", "Filtres : capacité, services, typologie, lieu", "Prix « à partir de »", "Réglages Digifactory : natures, sources, commerciaux"], 11.2)
    items(1040, 178, ["digifactoryVenueNr", "digifactoryConfigNr", "digifactoryProductNr"], 10.4, MONO, INK2)

    # Digifactory
    box(690, 270, 558, 356, "API Digifactory", "disponibilité, offre, prix, devis, commande, facture")
    fam = [("1 · Disponibilité", ["GET /api/venue/availabilities", "GET /api/venue/{venueId}/availabilities"]),
           ("2 · Offre et services", ["GET /api/spec/venue/{venueNr}/options", "GET …/product/option/{optionNr}/services"]),
           ("3 · Contact et société", ["POST /api/contact/double, /api/contact", "POST /api/company"]),
           ("4 · Demandes : contact et devis", ["POST /api/opportunity", "GET /api/contact/{nr}/opportunities"]),
           ("5 · Panier = devis", ["POST /api/quotation, …/session, …/lines", "GET /api/quotation/{nr}"]),
           ("6 · Commande, facture, paiement", ["POST …/transform, /api/pay/{ordernr}/call", "GET /api/order/{nr}, …/bills"])]
    for i, (t, rows) in enumerate(fam):
        x = 704 + (i % 2) * 272
        yy = 336 + (i // 2) * 96
        g.rect(x, yy, 258, 82, PAPER, INK3, 1)
        g.text(x + 10, yy + 20, t, 11.6, SANS, INK, 700)
        for k, r in enumerate(rows):
            g.text(x + 10, yy + 40 + 15 * k, r, 9.2, MONO, INK2)

    # Paiement et commercial
    g.rect(690, 656, 262, 72, "none", INK2, 1.2, 9, "4 3")
    g.text(704, 682, "Prestataire de paiement", 13, SANS, INK, 700)
    g.text(704, 700, "page de paiement par carte", 10.5, SANS, INK2)
    g.rect(986, 656, 262, 72, "none", INK2, 1.2, 9, "4 3")
    g.text(1000, 682, "Commercial Urban Station", 13, SANS, INK, 700)
    g.text(1000, 700, "traite demandes et devis dans Digifactory", 10.5, SANS, INK2)

    # Flèches
    g.line([(222, 200), (300, 200)], INK, 1.4, None, True, True)
    g.text(261, 190, "HTTPS", 9.6, MONO, INK2, 500, "middle")
    g.line([(590, 176), (690, 176)], INK, 1.4)
    g.text(640, 166, "contenu", 9.6, MONO, INK2, 500, "middle")
    g.text(640, 192, "filtres", 9.6, MONO, INK2, 500, "middle")
    g.line([(590, 400), (690, 400)], INK, 1.4)
    g.text(640, 390, "appels 1 à 6", 9.6, MONO, INK2, 500, "middle")
    g.line([(690, 470), (590, 470)], ACC, 1.4, "5 4")
    g.text(640, 488, "notifications", 9.6, MONO, ACC, 600, "middle")
    g.text(640, 501, "manque M6", 9.6, MONO, ACC, 600, "middle")
    g.line([(790, 626), (790, 656)], INK, 1.4, None, True, True)
    g.text(800, 645, "appel et retour du paiement (manque M5)", 9.6, MONO, ACC, 600)
    g.line([(1117, 656), (1117, 626)], INK, 1.4)
    g.line([(127, 360), (127, 692), (690, 692)], INK3, 1.2, "3 3")
    g.text(140, 684, "redirection vers la page de paiement, puis retour sur le site", 10, SANS, INK2)

    # Légende
    g.text(32, 742, "Trait magenta : échange absent ou non documenté chez Digifactory.", 10.5, SANS, INK2)
    g.save(path)
    return W, H


# ---------------------------------------------------------------- 2. Call flow
LANES = [("C", "Client", "navigateur", 86), ("S", "Site", "serveur", 356), ("T", "Strapi", "contenu", 536),
         ("D", "Digifactory", "API", 950), ("P", "Paiement", "prestataire", 1250)]
X = {k: x for k, _, _, x in LANES}

# (de, vers, libellé, note, style) ; style : "" appel, "r" réponse, "m" manque
FLOW = [
    ("A", "Recherche"),
    ("C", "S", "recherche : date, plage, effectif, filtres", "", ""),
    ("S", "T", "espaces filtrés", "→ digifactoryVenueNr, prix « à partir de »", ""),
    ("S", "D", "GET /api/venue/availabilities", "→ rangesOfTime[] par espace", ""),
    ("S", "C", "liste des espaces, disponibles ou non", "", "r"),
    ("B", "Fiche espace"),
    ("C", "S", "fiche espace : date, plage, participants", "", ""),
    ("S", "D", "GET /api/venue/{venueId}/availabilities", "→ plages libres du mois", ""),
    ("S", "D", "GET /api/spec/venue/{venueNr}/options", "→ offre : nr, sellingprice", ""),
    ("S", "D", "GET /api/spec/product/option/{optionNr}/services", "→ services de l'offre", ""),
    ("S", "C", "plages, offre, services, total estimé HT", "", "r"),
    ("C", "Compte (une fois, e-mail vérifié)"),
    ("C", "S", "création du compte ou connexion", "", ""),
    ("S", "D", "POST /api/contact/double", "→ contact déjà connu ?", ""),
    ("S", "D", "POST /api/contact", "→ digifactoryContactNr", ""),
    ("D", "Clic « Réserver » : création du panier"),
    ("C", "S", "Réserver", "", ""),
    ("S", "D", "GET /api/venue/{venueId}/availabilities", "→ plage encore libre", ""),
    ("S", "D", "POST /api/opportunity", "→ opportunityNr", ""),
    ("S", "D", "POST /api/quotation", "→ quotationNr", ""),
    ("S", "D", "POST /api/quotation/{nr}/session/{venueNr}", "→ créneau réservé, ligne de l'offre", ""),
    ("S", "D", "POST /api/quotation/{nr}/lines", "→ lignes des services", ""),
    ("S", "D", "GET /api/quotation/{nr}?withBasketProducts=true", "→ totaux HT, TVA, TTC", ""),
    ("S", "C", "panier au prix exact", "", "r"),
    ("E", "Panier mis à jour en continu"),
    ("C", "S", "quantité, service ajouté ou retiré, code", "", ""),
    ("S", "D", "PUT | POST | DELETE /api/quotation/{nr}/line…", "→ ligne modifiée", ""),
    ("S", "D", "GET /api/quotation/{nr}?withBasketProducts=true", "→ nouveaux totaux", ""),
    ("S", "C", "panier à jour", "", "r"),
    ("F", "Coordonnées et paiement"),
    ("C", "S", "société et adresse de facturation", "", ""),
    ("S", "D", "POST /api/company, POST /api/contact/{nr}/company/{companyNr}", "→ digifactoryCompanyNr", ""),
    ("S", "D", "PUT /api/opportunity/{nr}, PUT /api/quotation/{nr}/address/bill", "→ société et adresse sur le dossier", ""),
    ("C", "S", "Payer", "", ""),
    ("S", "D", "POST /api/quotation/{nr}/transform", "→ orderNr", ""),
    ("S", "D", "POST /api/pay/{ordernr}/call", "→ adresse de paiement (M5)", "m"),
    ("S", "C", "redirection vers la page de paiement", "", "r"),
    ("C", "P", "paiement par carte", "", ""),
    ("P", "D", "POST /api/pay/{module}/{profilenr}/webhooks", "", ""),
    ("D", "S", "notification de paiement", "manque M6", "m"),
    ("C", "S", "retour sur le site", "", ""),
    ("S", "D", "GET /api/order/{nr}", "→ paymentstate = 2 (payé)", ""),
    ("S", "D", "GET /api/order/{nr}/bills", "→ facture", ""),
    ("S", "C", "confirmation, facture, bon de commande", "", "r"),
    ("G", "Demande de contact : rappel, contact général, visite de bureaux"),
    ("C", "S", "formulaire : coordonnées, sujet, message", "", ""),
    ("S", "D", "POST /api/contact/double, POST /api/contact", "→ contactNr", ""),
    ("S", "D", "POST /api/opportunity", "→ demande classée par sujet", ""),
    ("S", "D", "POST /api/contact/{nr}/email-sender/{emailSenderCode}", "→ accusé de réception", ""),
    ("S", "C", "confirmation, délai de rappel", "", "r"),
    ("H", "Demande de devis : réunion, événement"),
    ("C", "S", "formulaire : coordonnées, sélection", "", ""),
    ("S", "D", "POST /api/contact/double, POST /api/contact", "→ contactNr (sauté si connecté)", ""),
    ("S", "D", "POST /api/opportunity", "→ demande avec la sélection", ""),
    ("S", "D", "POST /api/contact/{nr}/email-sender/{emailSenderCode}", "→ accusé de réception", ""),
    ("S", "C", "confirmation, référence de la demande", "", "r"),
    ("I", "Mon compte"),
    ("C", "S", "mes demandes, devis, réservations, factures", "", ""),
    ("S", "D", "GET /api/contact/{nr}/opportunities", "→ demandes", ""),
    ("S", "D", "GET /api/opportunity/{nr}/quotations", "→ devis de chaque demande", ""),
    ("S", "D", "GET /api/contact/{nr}/sales", "→ commandes = réservations", ""),
    ("S", "D", "GET /api/order/{nr}/bills", "→ factures de chaque commande", ""),
    ("S", "C", "listes et états", "", "r"),
    ("C", "S", "télécharger un devis ou une facture", "", ""),
    ("S", "D", "GET /api/spec/quotation/{quotationNr}/download/doc", "→ devis en PDF", ""),
    ("S", "D", "POST /api/bill/{nr}/document, GET /api/bill/{nr}/document/{docnr}", "→ facture en PDF", ""),
    ("S", "C", "fichier PDF", "", "r"),
]


def callflow(path, phases=None, title="Call flow complet : de la recherche au compte client"):
    """phases : lettres des blocs à dessiner (tous par défaut). La numérotation reste celle du flux entier."""
    W = 1340
    ROW, BAND, TOP = 30, 40, 118
    flow, n0, keep, first = [], 0, True, None
    for f in FLOW:
        if len(f) == 2:
            keep = phases is None or f[0] in phases
        elif not keep:
            n0 += first is None          # appels sautés avant le premier bloc gardé
        if keep:
            first = True
            flow.append(f)
    off = 0 if phases is None else -66          # une partie n'a pas de titre : il est dans le document
    TOP += off
    h = TOP + sum(BAND if len(f) == 2 else ROW for f in flow) + 70
    g = Svg(W, h)
    if phases is None:
        g.text(32, 42, title, 22, SANS, INK, 700)
        g.text(32, 63, "Chaque numéro renvoie au tableau des appels de la spécification.", 12.5, SANS, INK2)
    # En-têtes et lignes de vie
    for k, name, sub, x in LANES:
        dark = k == "S"
        g.rect(x - 70, 80 + off, 140, 30, INK if dark else "#fff", INK, 1.2, 0, "4 3" if k == "P" else None)
        g.text(x, 96 + off, name, 12.5, SANS, PAPER if dark else INK, 700, "middle")
        g.text(x, 106.5 + off, sub, 8.6, MONO, "#cfcabd" if dark else INK2, 400, "middle")
        g.line([(x, 110 + off), (x, h - 52)], INK3, 1, "2 4", False)
    y = TOP
    n = n0
    for f in flow:
        if len(f) == 2:
            g.rect(16, y + 10, W - 32, 22, PAPER3, "none", 0)
            g.tag(16, y + 13, f[0])
            g.text(42, y + 25.5, f[1], 12, SANS, INK, 700)
            y += BAND
            continue
        a, b, lab, note, st = f
        n += 1
        xa, xb = X[a], X[b]
        yy = y + 20
        col = ACC if st == "m" else INK
        dash = "5 4" if st in ("r", "m") else None
        d = 1 if xb > xa else -1
        g.line([(xa + 4 * d, yy), (xb - 3 * d, yy)], col, 1.3, dash)
        # numéro
        g.o.append('<circle cx="%.1f" cy="%.1f" r="8.2" fill="%s" stroke="%s" stroke-width="1"/>' % (xa, yy, col if st != "r" else "#fff", col))
        g.text(xa, yy + 3.4, str(n), 8.8, MONO, "#fff" if st != "r" else INK, 700, "middle")
        mono = lab.startswith(("GET", "POST", "PUT", "DELETE"))
        size = 10.2 if mono else 11
        wtxt = len(lab) * (6.15 if mono else 5.7)
        if a == "S" and b == "D":
            tx = X["D"] - 12 - wtxt          # calé à droite, entre Strapi et Digifactory
            tx = max(tx, X["S"] + 14)
        elif d > 0:
            tx = xa + 14
        else:
            tx = xa - 14 - wtxt
        g.rect(tx - 3, yy - 15.5, wtxt + 6, 12.5, PAPER, "none", 0)
        g.text(tx, yy - 5.5, lab, size, MONO if mono else SANS, col if st == "m" else INK, 500 if mono else 400)
        if note:
            nx = max(xa, xb) + 12
            g.rect(nx - 3, yy - 8, len(note) * 5.6 + 6, 13, PAPER, "none", 0)
            g.text(nx, yy + 3.2, note, 9.6, MONO, ACC if st == "m" else INK2)
        y += ROW
    # Légende
    ly = h - 30
    g.line([(32, ly), (82, ly)], INK, 1.3)
    g.text(90, ly + 4, "appel", 10.5, SANS, INK2)
    g.line([(150, ly), (200, ly)], INK, 1.3, "5 4")
    g.text(208, ly + 4, "réponse affichée au client", 10.5, SANS, INK2)
    g.line([(370, ly), (420, ly)], ACC, 1.3, "5 4")
    g.text(428, ly + 4, "appel absent ou non documenté chez Digifactory (manques M5, M6)", 10.5, SANS, INK2)
    g.save(path)
    return W, h, n


if __name__ == "__main__":
    out = sys.argv[1].rstrip("/")
    print("schema-appels", overview(out + "/schema-appels"))
    print("call-flow", callflow(out + "/call-flow"))
    # Pages du document de spécifications : trois parties au format paysage
    for k, (ph, t) in enumerate([("ABCD", "Call flow 1/3 : recherche, fiche espace, compte, création du panier"),
                                 ("EF", "Call flow 2/3 : panier, coordonnées et paiement"),
                                 ("GHI", "Call flow 3/3 : demandes et compte client")], 1):
        print("call-flow-%d" % k, callflow(out + "/call-flow-%d" % k, ph, t))
