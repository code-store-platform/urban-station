# -*- coding: utf-8 -*-
"""Schéma de l'arborescence cible Urban Station (style code.store). Sortie : SVG + HTML de rendu."""
import sys, html

W, H = 1340, 884
PAPER, PAPER2, PAPER3 = "#f3f1ea", "#eceae1", "#e3dfd2"
INK, INK2, INK3, ACC = "#16130f", "#4a443c", "#8a8377", "#ff00b0"
SANS = "'Space Grotesk', 'Helvetica Neue', Arial, sans-serif"
MONO = "'JetBrains Mono', Menlo, monospace"

out = []
def esc(s): return html.escape(s, quote=True)
def add(s): out.append(s)

def text(x, y, s, size=12, fam=SANS, fill=INK, weight=400, anchor="start", ls=None):
    extra = ' letter-spacing="%s"' % ls if ls else ""
    add('<text x="%.1f" y="%.1f" font-family="%s" font-size="%s" font-weight="%s" fill="%s" text-anchor="%s"%s>%s</text>'
        % (x, y, fam, size, weight, fill, anchor, extra, esc(s)))

def lock(x, y, color):
    """Petit cadenas, coin haut-gauche (x, y), 9 x 11."""
    add('<path d="M%.1f %.1f v-2.2 a2.6 2.6 0 0 1 5.2 0 v2.2" fill="none" stroke="%s" stroke-width="1.3"/>' % (x + 1.9, y + 5, color))
    add('<rect x="%.1f" y="%.1f" width="9" height="6.4" rx="1" fill="%s"/>' % (x, y + 4.6, color))

nodes = {}
def node(key, x, y, w, title, url, kind="page", redirs=(), n=None, h=None, usize=10.3):
    """kind : page | gabarit | etape | connecte | connecte-gabarit | externe"""
    lines = 2 + len(redirs)
    hh = h or (12 + 15 + 13 + 12 * len(redirs))
    dark = kind.startswith("connecte")
    if kind in ("gabarit", "connecte-gabarit"):
        for d in (6, 3):
            add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1"/>'
                % (x + d, y + d, w, hh, INK if dark else "#fff", PAPER if dark else INK))
    if kind == "etape":
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="%.1f" fill="%s" stroke="%s" stroke-width="1"/>' % (x, y, w, hh, 9, PAPER3, INK))
    elif kind == "externe":
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" rx="9" fill="none" stroke="%s" stroke-width="1" stroke-dasharray="4 3"/>' % (x, y, w, hh, INK2))
    else:
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1"/>' % (x, y, w, hh, INK if dark else "#fff", INK))
    tx = x + 9
    fg = PAPER if dark else INK
    if dark:
        lock(x + w - 17, y + 5, ACC)
    text(tx, y + 18, title, 12.2, SANS, fg, 600)
    text(tx, y + 31.5, url, usize, MONO, "#cfcabd" if dark else INK2)
    for i, r in enumerate(redirs):
        text(tx, y + 44 + 12 * i, "← " + r, 9.6, MONO, ACC, 500)
    if n:
        bw = 8 + 6.2 * len(n)
        add('<rect x="%.1f" y="%.1f" width="%.1f" height="15" fill="%s"/>' % (x + w - bw - (18 if dark else 0), y - 7.5, bw, ACC))
        text(x + w - bw / 2 - (18 if dark else 0), y + 3.4, n, 9.6, MONO, "#fff", 700, "middle")
    nodes[key] = (x, y, w, hh)
    return y + hh

def line(pts, color=INK3, width=1, dash=None, arrow=False):
    d = "M" + " L".join("%.1f %.1f" % p for p in pts)
    add('<path d="%s" fill="none" stroke="%s" stroke-width="%s"%s%s/>' % (
        d, color, width, ' stroke-dasharray="%s"' % dash if dash else "", ' marker-end="url(#arr%s)"' % ("A" if color == ACC else "I") if arrow else ""))

def child(parent, kid, xoff=10):
    """Lien hiérarchique en coude : descend du parent, entre à gauche de l'enfant."""
    px, py, pw, ph = nodes[parent]; kx, ky, kw, kh = nodes[kid]
    x = px + xoff
    line([(x, py + ph), (x, ky + kh / 2), (kx, ky + kh / 2)])

def zone(x, y, w, h, label, fill="none", stroke=INK3, lab_fill=INK2, dot=True, dx=0):
    x0 = x; x = x + dx
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1" stroke-dasharray="2 3"/>' % (x0, y, w, h, fill, stroke))
    lw = 7.05 * len(label) + (26 if dot else 14)
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="14" fill="%s"/>' % (x + 10, y - 7, lw, PAPER))
    if dot:
        add('<circle cx="%.1f" cy="%.1f" r="3" fill="%s"/>' % (x + 19, y, ACC))
    text(x + (28 if dot else 16), y + 3.6, label, 9.8, MONO, lab_fill, 600, ls="1.1")

# ------------------------------------------------------------------ fond
add('<rect width="%d" height="%d" fill="%s"/>' % (W, H, PAPER))
add('<defs>'
    '<marker id="arrA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="%s"/></marker>'
    '<marker id="arrI" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="%s"/></marker>'
    '</defs>' % (ACC, INK))

# ------------------------------------------------------------------ légende
ly = 14
text(20, ly + 12, "LÉGENDE", 9.8, MONO, INK3, 600, ls="1.6")
lx = 84
def leg_box(x, label, kind):
    if kind == "page":
        add('<rect x="%d" y="%d" width="26" height="16" fill="#fff" stroke="%s"/>' % (x, ly, INK))
    elif kind == "gabarit":
        add('<rect x="%d" y="%d" width="26" height="16" fill="#fff" stroke="%s"/>' % (x + 4, ly + 4, INK))
        add('<rect x="%d" y="%d" width="26" height="16" fill="#fff" stroke="%s"/>' % (x, ly, INK))
        add('<rect x="%d" y="%d" width="20" height="10" fill="%s"/>' % (x + 14, ly - 5, ACC))
        text(x + 24, ly + 3, "× N", 7.5, MONO, "#fff", 700, "middle")
    elif kind == "etape":
        add('<rect x="%d" y="%d" width="26" height="16" rx="6" fill="%s" stroke="%s"/>' % (x, ly, PAPER3, INK))
    elif kind == "connecte":
        add('<rect x="%d" y="%d" width="26" height="16" fill="%s" stroke="%s"/>' % (x, ly, INK, INK))
        lock(x + 8.5, ly + 2, ACC)
    elif kind == "externe":
        add('<rect x="%d" y="%d" width="26" height="16" rx="6" fill="none" stroke="%s" stroke-dasharray="4 3"/>' % (x, ly, INK2))
    elif kind == "lien":
        line([(x, ly + 8), (x + 26, ly + 8)])
    elif kind == "parcours":
        line([(x, ly + 8), (x + 25, ly + 8)], ACC, 1.3, "5 3", True)
    elif kind == "redir":
        text(x, ly + 12, "← /ancienne-url", 9.6, MONO, ACC, 500)
        return x + 96 + 7.0 * len(label) + 22
    dxl = 8 if kind == "gabarit" else 0
    text(x + 34 + dxl, ly + 12, label, 10.4, SANS, INK2, 500)
    return x + 34 + dxl + 5.75 * len(label) + 15
for lab, k in (("Page unique", "page"), ("Gabarit (N pages)", "gabarit"), ("Étape de tunnel", "etape"), ("Page connectée", "connecte"),
               ("Site externe", "externe"), ("Hiérarchie d'URL", "lien"), ("Parcours", "parcours")):
    lx = leg_box(lx, lab, k)
text(lx, ly + 12, "← /ancienne-url", 9.6, MONO, ACC, 500)
text(lx + 94, ly + 12, "Redirection 301 depuis le site actuel", 10.4, SANS, INK2, 500)
line([(20, 40), (W - 20, 40)], "#d5d1c6")

# ------------------------------------------------------------------ colonnes
XA1, WA1 = 20, 236      # réunions, sous-colonne 1
XA2, WA2 = 270, 196     # réunions, sous-colonne 2
XB, WB = 486, 236       # bureaux
XC, WC = 742, 154       # gestion
XD, WD = 914, 166       # ressources
XE, WE = 1104, 216      # institutionnel
Y0, YBUS, Y1 = 50, 100, 116
G = 9
RAIL = XE - 9

# Accueil
hx = 527
node("home", hx, Y0, 180, "Accueil", "/", "page", h=38)
line([(hx + 90, Y0 + 38), (hx + 90, YBUS)])
line([(XA1 + 120, YBUS), (RAIL, YBUS)])

# --- Réunions et événements
RE = "/reserver-une-salle-organiser-evenement"
y = node("R1", XA1, Y1, XA2 + WA2 - XA1, "Réserver une salle, organiser un événement", RE, "page")
line([(XA1 + 120, YBUS), (XA1 + 120, Y1)])
ya = y + G + 6
ya = node("R2", XA1 + 14, ya, WA1 - 14, "Notre offre événements", "/offre-evenements", "page", ["/offre-event"]) + G
ya = node("R7", XA1 + 14, ya + 4, WA1 - 14, "Votre événement : [type]", "/[type-evenement]", "gabarit", n="× 8") + G + 5
ya = node("R8", XA1 + 34, ya + 4, WA1 - 34, "[type] à [lieu]", "/[type-evenement]/[lieu]", "gabarit", n="× N") + G + 5
ya = node("R9", XA1 + 14, ya + 4, WA1 - 14, "Votre événement avec [service]", "/[service]", "gabarit", n="× N") + G + 5
ya = node("R10", XA1 + 14, ya + 4, WA1 - 14, "Espace réunion [quartier]", "/espace-reunion-[quartier]", "gabarit", n="× N") + G + 5
ya = node("R11", XA1 + 14, ya + 4, WA1 - 14, "Espace réunion pour [X] personnes", "/espace-reunion-pour-[x]-personnes", "gabarit", n="× N", usize=9.9)
for k in ("R2", "R7", "R9", "R10", "R11"): child("R1", k, 6)
child("R7", "R8", 8)
yb = y + G + 6
yb = node("R3", XA2 + 14, yb, WA2 - 14, "Nos lieux", "/nos-lieux", "page", ["/emplacement/event", "/emplacement/salle"]) + G
yb = node("R4", XA2 + 30, yb + 4, WA2 - 30, "Lieu", "/nos-lieux/[lieu]", "gabarit", ["/emplacements/[lieu]"], n="× 4") + G + 5
yb = node("R5", XA2 + 46, yb + 4, WA2 - 46, "Espace", "/[lieu]/[espace]", "gabarit", ["/room/[salle]", "/salle/[salle]"], n="× 21") + G + 5
yb = node("R6", XA2 + 46, yb + 4, WA2 - 46, "Kit d'accès", "/[lieu]/acces", "gabarit", n="× 4")
x3 = XA2 + 4
line([(x3, nodes["R1"][1] + nodes["R1"][3]), (x3, nodes["R3"][1] + 20), (XA2 + 14, nodes["R3"][1] + 20)])
child("R3", "R4", 8); child("R4", "R5", 8); child("R4", "R6", 8)

# --- Bureaux
y = node("B1", XB, Y1, WB, "Bureaux à louer", "/bureaux", "page", ["/emplacement/bureaux", "/offre-bureaux"])
line([(XB + 60, YBUS), (XB + 60, Y1)])
yc = node("B2", XB + 14, y + G + 10, WB - 14, "Louer un bureau à [quartier]", "/louer-un-bureau-[quartier]", "gabarit", ["/emplacements/[lieu]"], n="× 8") + G + 5
yc = node("B3", XB + 30, yc + 4, WB - 30, "Offre de bureaux", "/[quartier]/[offre]", "gabarit", n="× N") + G + 5
yc = node("B4", XB + 14, yc + 4, WB - 14, "Bureaux pour [X] personnes", "/louer-un-bureau-pour-[x]-personnes", "gabarit", n="× N", usize=9.8)
child("B1", "B2", 6); child("B1", "B4", 6); child("B2", "B3", 8)

# --- Gestion de lieux
node("G1", XC, Y1, WC, "Gestion de lieux", "/gestion-de-lieux", "page", ["/solutions"])
line([(XC + 60, YBUS), (XC + 60, Y1)])

# --- Ressources
y = node("E1", XD, Y1, WD, "Guides et ressources", "/ressources", "page", ["/blog/pages"])
line([(XD + 60, YBUS), (XD + 60, Y1)])
ye = node("E2", XD + 14, y + G + 10, WD - 14, "Article", "/[rubrique]/[article]", "gabarit", ["/blog/page/[slug]"], n="× 32")
child("E1", "E2", 6)
for i, t in enumerate(("[rubrique] est l'une des", "3 verticales : réunions et", "événements, bureaux,", "gestion de lieux.")):
    text(XD + 14, ye + 24 + 13 * i, t, 9.8, SANS, INK2, 500 if i == 0 else 400)

# --- Institutionnel et légal (pages de premier niveau, reliées par un rail)
y = node("I1", XE, Y1, WE, "Qui sommes-nous ?", "/qui-sommes-nous", "page", ["/c-est-quoi"])
hw = (WE - 14 - 8) / 2
yi = y + G + 4
node("I2", XE + 14, yi, hw, "Nos valeurs", "/nos-valeurs", "page", ["/nos-valeurs"])
yi2 = node("I3", XE + 14 + hw + 8, yi, hw, "Votre équipe", "/team", "page", ["/team"])
for k in ("I2", "I3"):
    n_ = nodes[k]
    line([(n_[0] + 14, y), (n_[0] + 14, n_[1])])
yi = yi2 + G + 6
yi = node("I4", XE, yi, WE, "Contactez-nous", "/contact-us", "page", ["/contact-us/[contexte]", "/contactez-nous"]) + G + 2
yi = node("I5", XE, yi, WE, "Plan du site", "/plan-du-site", "page") + G + 2
yi = node("I6", XE, yi, WE, "Page libre", "/[page]", "gabarit", n="× N") + G + 8
lh = 20 + 5 * 12.5 + 8
add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#fff" stroke="%s"/>' % (XE, yi, WE, lh, INK))
text(XE + 9, yi + 17, "Pages légales", 12.2, SANS, INK, 600)
text(XE + WE - 8, yi + 17, "× 5 · pied de page", 9.4, MONO, INK3, 500, "end")
for i, u in enumerate(("/conditions-generales-de-vente", "/mentions-legales", "/politique-des-donnees-personnelles", "/conditions-annulation-modification", "/accessibilite")):
    text(XE + 9, yi + 31 + 12.5 * i, u, 9.6, MONO, INK2)
nodes["LEG"] = (XE, yi, WE, lh)
line([(RAIL, YBUS), (RAIL, yi + lh / 2), (XE, yi + lh / 2)])
for k in ("I1", "I4", "I5", "I6"):
    n_ = nodes[k]
    line([(RAIL, n_[1] + n_[3] / 2), (XE, n_[1] + n_[3] / 2)])

# ------------------------------------------------------------------ bande basse
YZ = 548
ZT_X, ZT_W = 20, 842
ZC_X, ZC_W = 880, 440
ZH = H - YZ - 12
zone(ZT_X, YZ, ZT_W, ZH, "TUNNELS · RÉSERVATION ET DEMANDES · NON INDEXÉS", dx=172)
zone(ZC_X, YZ, ZC_W, ZH, "COMPTE CLIENT")

# --- tunnel de réservation
ty = YZ + 46
text(ZT_X + 14, ty - 12, "/reservation/[ref]", 10.3, MONO, INK2, 500)
steps = [("T1", "1 · Créneau", "/creneau", "etape"), ("T2", "2 · Services", "/services", "etape"), ("T3", "3 · Coordonnées", "/coordonnees", "etape"),
         ("T4", "4 · Paiement", "/paiement", "connecte"), ("T5", "Prestataire", "paiement externe", "externe"), ("T6", "5 · Confirmation", "/confirmation", "connecte")]
sw, sg = 124, 14.8
for i, (k, t, u, kd) in enumerate(steps):
    node(k, ZT_X + 14 + i * (sw + sg), ty, sw, t, u, kd, h=42)
    if i:
        a = nodes[steps[i - 1][0]]; b = nodes[k]
        line([(a[0] + a[2], ty + 21), (b[0] - 1.5, ty + 21)], INK, 1.1, None, True)
text(nodes["T3"][0] + sw / 2, ty + 57, "compte créé à la validation", 9.6, SANS, INK2, 500, "middle")
text(nodes["T6"][0] + sw / 2, ty + 57, "suivi dans le compte", 9.6, SANS, ACC, 600, "middle")

# --- demandes
dy = ty + 112
text(ZT_X + 14, dy - 13, "Demandes sans paiement", 10.6, SANS, INK2, 600)
dw = 195
node("T7", ZT_X + 14, dy, dw, "Brief événement", "/brief-evenement/[etape]", "etape", n="× 5")
node("T8", ZT_X + 14 + dw + 22, dy, dw + 22, "Confirmation du brief", "/brief-evenement/confirmation/[ref]", "page", usize=9.8)
a = nodes["T7"]; b = nodes["T8"]
line([(a[0] + a[2], dy + 20), (b[0] - 1.5, dy + 20)], INK, 1.1, None, True)
node("T9", ZT_X + 14 + 2 * dw + 62, dy, 176, "Accusé de réception", "/demande/[ref]", "page")
node("T10", ZT_X + 14 + 2 * dw + 62 + 176 + 18, dy, 160, "Dossier partagé", "/dossier/[jeton]", "gabarit", n="× N")
text(ZT_X + 14, dy + 66, "Modales sans URL ouvertes depuis les fiches : être rappelé, programmer une visite, devis, location au mois.", 9.8, SANS, INK2)
text(ZT_X + 14, dy + 80, "Chacune aboutit à l'accusé de réception. Les anciens formulaires /contact-us/[contexte] sont redirigés vers /contact-us.", 9.8, SANS, INK2)
text(ZT_X + 14, dy + 104, "← /cart, /checkout/*", 9.6, MONO, ACC, 500)
text(ZT_X + 136, dy + 104, "Le panier de l'ancien site est redirigé vers « Nos lieux ».", 9.8, SANS, INK2)

# --- compte
cy = YZ + 30
cw = (ZC_W - 28 - 16) / 3
node("C1", ZC_X + 14, cy, 106, "Connexion", "/connexion", "page", ["/login"])
node("C2", ZC_X + 14 + 106 + 8, cy, 134, "Création de compte", "/inscription", "page", ["/register"])
node("C3", ZC_X + 14 + 106 + 134 + 16, cy, 156, "Mot de passe oublié", "/mot-de-passe-oublie", "page", ["/forgotten-password"])
py = cy + 52 + 18
ph = H - 12 - 10 - py
add('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s"/>' % (ZC_X + 14, py, ZC_W - 28, ph, PAPER3, INK))
lock(ZC_X + 24, py + 5, ACC)
text(ZC_X + 40, py + 16, "ESPACE CONNECTÉ", 9.8, MONO, INK, 700, ls="1.3")
text(ZC_X + ZC_W - 24, py + 16, "← /account/*", 9.6, MONO, ACC, 500, "end")
mx = ZC_X + 24; mw = ZC_W - 48
my = node("M1", mx, py + 24, mw, "Mon compte", "/mon-compte", "connecte", h=38) + 8
m2w = (mw - 8) / 2
node("M2", mx, my, m2w, "Mes réservations", "/mes-reservations", "connecte", h=38)
my2 = node("M3", mx + m2w + 8, my, m2w - 6, "Réservation [ref]", "/mes-reservations/[ref]", "connecte-gabarit", h=38) + 11
node("M4", mx, my2, m2w, "Mes devis", "/mes-devis", "connecte", h=38)
my3 = node("M5", mx + m2w + 8, my2, m2w - 6, "Devis [ref]", "/mes-devis/[ref]", "connecte-gabarit", h=38) + 11
m3w = (mw - 16) / 3
node("M6", mx, my3, m3w, "Mes factures", "/mes-factures", "connecte", h=38)
node("M7", mx + m3w + 8, my3, m3w, "Mon profil", "/profil", "connecte", h=38)
node("M8", mx + 2 * (m3w + 8), my3, m3w, "Mes données", "/donnees-personnelles", "connecte", h=38, usize=8.8)
c1 = nodes["C1"]
line([(c1[0] + c1[2] / 2, c1[1] + c1[3]), (c1[0] + c1[2] / 2, py - 1.5)], INK, 1.1, None, True)

# ------------------------------------------------------------------ parcours (pointillés magenta)
def label(x, y, s, anchor="start"):
    wl = 5.6 * len(s) + 8
    x0 = x - (wl if anchor == "end" else wl / 2 if anchor == "middle" else 0)
    add('<rect x="%.1f" y="%.1f" width="%.1f" height="13" fill="%s"/>' % (x0, y - 9.5, wl, PAPER))
    text(x0 + 4, y, s, 9.6, SANS, ACC, 600)
def parcours(pts, arrow=True):
    line(pts, ACC, 1.3, "5 3", arrow)

t1 = nodes["T1"]; t7 = nodes["T7"]; r5 = nodes["R5"]; b3 = nodes["B3"]; r7 = nodes["R7"]; r2 = nodes["R2"]
t6 = nodes["T6"]; m2 = nodes["M2"]; m4 = nodes["M4"]; t3 = nodes["T3"]
YT = 528                  # tronc horizontal vers le tunnel
xin = t1[0] + 118         # entrée dans l'étape 1
GAB, GBC = 479, 735       # gouttières réunions/bureaux et bureaux/gestion
# Offre de bureaux -> créneau (premier mois)
parcours([(b3[0] + b3[2] + 7, b3[1] + b3[3] / 2), (GBC, b3[1] + b3[3] / 2), (GBC, YT), (xin, YT), (xin, t1[1] - 2)])
# Espace -> créneau
parcours([(r5[0] + r5[2] + 7, r5[1] + r5[3] / 2 + 8), (GAB, r5[1] + r5[3] / 2 + 8), (GAB, YT)], False)
label(GAB + 8, YT - 10, "Réserver")
label(GBC + 8, YT - 10, "Réserver le premier mois")
# Offre événements et type d'événement -> brief
LX = 10
parcours([(r7[0], r7[1] + 30), (LX, r7[1] + 30), (LX, t7[1] + 20), (t7[0] - 2, t7[1] + 20)])
parcours([(r2[0], r2[1] + 36), (LX, r2[1] + 36), (LX, r7[1] + 30)], False)
# coordonnées -> connexion
xc = t3[0] + t3[2] / 2 + 34
parcours([(xc, t3[1] - 1), (xc, YZ + 16), (c1[0] + 30, YZ + 16), (c1[0] + 30, c1[1] - 2)])
label(xc + 10, YZ + 19.5, "Déjà client : connexion")
# confirmation -> mes réservations, mes devis
XS = (ZT_X + ZT_W + ZC_X) / 2
parcours([(t6[0] + t6[2], t6[1] + 30), (XS, t6[1] + 30), (XS, m2[1] + 19), (m2[0] - 2, m2[1] + 19)])
parcours([(XS, m2[1] + 19), (XS, m4[1] + 19), (m4[0] - 2, m4[1] + 19)])

svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">%s</svg>' % (W, H, W, H, "".join(out))
dst = sys.argv[1]
open(dst + ".svg", "w", encoding="utf-8").write(svg)
open(dst + ".html", "w", encoding="utf-8").write(
    '<!doctype html><html><head><meta charset="utf-8">'
    '<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">'
    '<style>html,body{margin:0;background:%s}svg{display:block}</style></head><body>%s</body></html>' % (PAPER, svg))
print("ok", W, H)
