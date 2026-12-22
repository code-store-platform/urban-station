# -*- coding: utf-8 -*-
"""Source unique de l'arborescence Urban Station : cible, correspondances, contrôles."""
import csv, json, re, os

SITE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "site")
CMS_BLOG = "/Users/maxime-topolov/Claude/Projets/Urban Station/cms/data/blog/correspondance-urls.csv"

RE = "/reserver-une-salle-organiser-evenement"

# (ref, titre, url, type, acces, lot, source, role)
# type : Page | Gabarit × N | Étape | Externe ; source : Arbo | Backlog | Demande
CIBLE = [
    ("Accueil", [
        ("A1", "Accueil", "/", "Page", "Public", "P1", "Arbo", "Moteur de réservation, entrées par activité."),
    ]),
    ("Réunions et événements", [
        ("R1", "Réserver une salle, organiser un événement", RE, "Page", "Public", "P1", "Arbo", "Landing de la verticale, moteur de recherche."),
        ("R2", "Notre offre événements", RE + "/offre-evenements", "Page", "Public", "P1", "Arbo", "Landing de l'offre événementielle, blocs de réservation."),
        ("R3", "Nos lieux pour vos réunions", RE + "/nos-lieux", "Page", "Public", "P1", "Arbo", "Liste des lieux et résultats de recherche (filtres en paramètres, non indexés)."),
        ("R4", "Réserver votre réunion à [lieu]", RE + "/nos-lieux/[lieu]", "Gabarit × 4", "Public", "P1", "Arbo", "Fiche lieu, liste des espaces réservables."),
        ("R5", "Réserver [espace]", RE + "/nos-lieux/[lieu]/[espace]", "Gabarit × 21", "Public", "P1", "Arbo", "Fiche espace, début du parcours de réservation."),
        ("R6", "Kit d'accès de [lieu]", RE + "/nos-lieux/[lieu]/acces", "Gabarit × 4", "Public", "P1", "Backlog", "Accès pratique, version imprimable, lié depuis la confirmation. Non indexé."),
        ("R7", "Votre événement : [type d'événement]", RE + "/[type-evenement]", "Gabarit × 8", "Public", "P1", "Arbo", "Lieux compatibles, jauges, prix d'appel."),
        ("R8", "[type d'événement] à [lieu]", RE + "/[type-evenement]/[lieu]", "Gabarit × N", "Public", "P1", "Backlog", "Page lieu × typologie : configurations, capacité, atouts."),
        ("R9", "Votre événement avec [service]", RE + "/[service]", "Gabarit × N", "Public", "P2", "Arbo", "Landing SEO / GEO par service."),
        ("R10", "Espace réunion [quartier]", RE + "/espace-reunion-[quartier]", "Gabarit × N", "Public", "P2", "Arbo", "Landing SEO / GEO, FAQ, bloc de réservation avec lieu présélectionné."),
        ("R11", "Espace réunion pour [X] personnes", RE + "/espace-reunion-pour-[x]-personnes", "Gabarit × N", "Public", "P2", "Arbo", "Landing SEO / GEO par capacité, même construction."),
    ]),
    ("Bureaux et espaces partagés", [
        ("B1", "Bureaux à louer, privatifs ou coworking", "/bureaux", "Page", "Public", "P1", "Arbo", "Landing bureaux, configurateur, offres par lieu."),
        ("B2", "Louer un bureau à [quartier]", "/bureaux/louer-un-bureau-[quartier]", "Gabarit × 8", "Public", "P1", "Arbo", "Fiche d'un lieu de bureaux et de ses offres."),
        ("B3", "[offre] à [quartier]", "/bureaux/louer-un-bureau-[quartier]/[offre]", "Gabarit × N", "Public", "P1", "Backlog", "Fiche offre, bureau opéré ou au mois : postes, prix, inclus."),
        ("B4", "Bureaux à louer pour [X] personnes", "/bureaux/louer-un-bureau-pour-[x]-personnes", "Gabarit × N", "Public", "P3", "Arbo", "Landing SEO / GEO par palier d'effectif."),
    ]),
    ("Gestion de lieux", [
        ("G1", "Confiez-nous la gestion de votre lieu", "/gestion-de-lieux", "Page", "Public", "P1", "Arbo", "Page pilier hospitality management, formulaire propriétaire."),
    ]),
    ("Ressources", [
        ("E1", "Guides et ressources", "/ressources", "Page", "Public", "P2", "Arbo", "Liste de tous les articles et guides."),
        ("E2", "[titre de l'article]", "/[rubrique]/[article]", "Gabarit × 32", "Public", "P2", "Arbo", "Article rattaché à l'une des 3 verticales : [rubrique] vaut reserver-une-salle-organiser-evenement, bureaux ou gestion-de-lieux."),
    ]),
    ("Institutionnel", [
        ("I1", "Qui sommes-nous ?", "/qui-sommes-nous", "Page", "Public", "P1", "Arbo", "Présentation et FAQ."),
        ("I2", "Nos valeurs", "/qui-sommes-nous/nos-valeurs", "Page", "Public", "P1", "Arbo", "Engagements et certifications."),
        ("I3", "Votre équipe", "/qui-sommes-nous/team", "Page", "Public", "P1", "Arbo", "Équipe et interlocuteurs."),
        ("I4", "Contactez-nous", "/contact-us", "Page", "Public", "P1", "Arbo", "Formulaire, téléphone, bouton « être rappelé »."),
        ("I5", "Plan du site", "/plan-du-site", "Page", "Public", "P1", "Arbo", "Plan du site public."),
        ("I6", "Page libre", "/[page]", "Gabarit × N", "Public", "P1", "Backlog", "Page composée dans le page builder (route générique)."),
    ]),
    ("Légal", [
        ("L1", "Conditions générales de vente", "/conditions-generales-de-vente", "Page", "Public", "P1", "Arbo", "URL inchangée."),
        ("L2", "Mentions légales", "/mentions-legales", "Page", "Public", "P1", "Arbo", "URL inchangée."),
        ("L3", "Politique des données personnelles", "/politique-des-donnees-personnelles", "Page", "Public", "P1", "Arbo", "URL inchangée."),
        ("L4", "Conditions d'annulation et de modification", "/conditions-annulation-modification", "Page", "Public", "P1", "Backlog", "Liée depuis la fiche espace et le tunnel."),
        ("L5", "Déclaration d'accessibilité", "/accessibilite", "Page", "Public", "P1", "Backlog", "Obligation RGAA."),
    ]),
    ("Réservation et demandes (tunnels, non indexés)", [
        ("T1", "Réservation : créneau", "/reservation/[ref]/creneau", "Étape", "Public", "P1", "Demande", "Agenda, demi-journée, journée ou soirée, prix ferme."),
        ("T2", "Réservation : services et options", "/reservation/[ref]/services", "Étape", "Public", "P1", "Demande", "Traiteur, technique, personnel, total recalculé."),
        ("T3", "Réservation : coordonnées", "/reservation/[ref]/coordonnees", "Étape", "Public", "P1", "Demande", "Compte créé à la validation, connexion proposée, société et facturation."),
        ("T4", "Réservation : paiement", "/reservation/[ref]/paiement", "Étape", "Connecté", "P1", "Demande", "Carte, virement ou compte ; échec et reprise."),
        ("T5", "Page de paiement du prestataire", "domaine du prestataire de paiement", "Externe", "Connecté", "P1", "Demande", "Redirection, aucune donnée de carte sur le site."),
        ("T6", "Réservation : confirmation", "/reservation/[ref]/confirmation", "Étape", "Connecté", "P1", "Demande", "Récapitulatif, facture, kit d'accès, ajout à l'agenda."),
        ("T7", "Brief événement", "/brief-evenement/[etape]", "Étape × 5", "Public", "P1", "Backlog", "Format et jauge, dates, lieux, services, coordonnées."),
        ("T8", "Confirmation du brief", "/brief-evenement/confirmation/[ref]", "Page", "Lien signé", "P1", "Backlog", "Référence, délai d'engagement, interlocuteur."),
        ("T9", "Accusé de réception d'une demande", "/demande/[ref]", "Page", "Lien signé", "P1", "Backlog", "Écran unique pour devis, rappel, visite, contact."),
        ("T10", "Dossier partagé", "/dossier/[jeton]", "Gabarit × N", "Lien signé", "P1", "Backlog", "Lieux comparés, chiffrage, déroulé, export PDF."),
    ]),
    ("Compte client", [
        ("C1", "Connexion", "/connexion", "Page", "Public", "P1", "Demande", "Non indexée."),
        ("C2", "Création de compte", "/inscription", "Page", "Public", "P1", "Demande", "Non indexée."),
        ("C3", "Mot de passe oublié", "/mot-de-passe-oublie", "Page", "Public", "P1", "Demande", "Non indexée."),
        ("C4", "Nouveau mot de passe", "/mot-de-passe-oublie/[jeton]", "Page", "Lien signé", "P1", "Demande", "Lien reçu par e-mail."),
        ("C5", "Vérification de l'e-mail", "/verification-email/[jeton]", "Page", "Lien signé", "P1", "Demande", "Lien reçu par e-mail."),
        ("M1", "Mon compte", "/mon-compte", "Page", "Connecté", "P1", "Demande", "Tableau de bord : réservations, demandes, devis, échéances."),
        ("M2", "Mes réservations", "/mon-compte/mes-reservations", "Page", "Connecté", "P1", "Demande", "Liste et statuts, re-réservation en un clic."),
        ("M3", "Réservation [ref]", "/mon-compte/mes-reservations/[ref]", "Gabarit × N", "Connecté", "P1", "Demande", "Détail, documents, kit d'accès, demande d'annulation."),
        ("M4", "Mes devis", "/mon-compte/mes-devis", "Page", "Connecté", "P1", "Demande", "Demandes et devis, statuts."),
        ("M5", "Devis [ref]", "/mon-compte/mes-devis/[ref]", "Gabarit × N", "Connecté", "P1", "Demande", "Détail, document en vigueur, réponse à l'interlocuteur."),
        ("M6", "Mes factures", "/mon-compte/mes-factures", "Page", "Connecté", "P1", "Demande", "Factures et paiements, téléchargement, état."),
        ("M7", "Mon profil", "/mon-compte/profil", "Page", "Connecté", "P1", "Backlog", "Coordonnées, société, facturation, préférences de contact."),
        ("M8", "Mes données personnelles", "/mon-compte/donnees-personnelles", "Page", "Connecté", "P1", "Backlog", "Export, suppression du compte, consentements."),
    ]),
    ("Pages système", [
        ("S1", "Page introuvable (404)", "toute URL inconnue", "Page", "Public", "P3", "Backlog", "Avec rebonds vers les activités."),
        ("S2", "Erreur et maintenance (500, 503)", "sans URL propre", "Page", "Public", "P3", "Backlog", "Porte de repli « être rappelé »."),
        ("S3", "Plans de site et robots", "/sitemap.xml, /robots.txt", "Fichier", "Public", "P1", "Backlog", "Sitemaps segmentés par gabarit."),
    ]),
]

# Écrans sans URL propre : (écran, ouvert depuis, lot)
SANS_URL = [
    ("Modale « Être rappelé »", "Toutes les pages (bouton flottant), contact", "P1"),
    ("Modale « Programmer une visite »", "Fiches lieu et offre bureaux", "P1"),
    ("Formulaire court de devis ou de contact", "Fiche espace et chaque étape du tunnel de réservation", "P1"),
    ("Formulaire de demande de location au mois", "Fiche offre bureaux", "P1"),
    ("Assistant conversationnel", "Toutes les pages", "P1"),
    ("Bandeau de consentement et centre de préférences cookies", "Toutes les pages, pied de page", "P1"),
    ("En-tête (navigation par activité, connexion) et pied de page (newsletter, liens légaux)", "Toutes les pages", "P1"),
    ("Modale « Demander un devis » bureaux", "Landing et fiches bureaux", "P2"),
    ("Bandeau et modale de reprise d'une réservation interrompue", "Toutes les pages", "P2"),
]

# Pages prévues après le lancement : (page, rattachement, lot)
EXTENSIONS = [
    ("Pose d'option sur une date", "Fiche lieu, confirmation du brief", "P2"),
    ("Index des lieux avec carte interactive", "Nos lieux (R3)", "P2"),
    ("Pages « près de la station »", "Landings réunions (R10)", "P2"),
    ("Landings coworking et bureau au mois par quartier", "Bureaux (B1)", "P2"),
    ("Calculateur de dimensionnement", "Bureaux (B1)", "P2"),
    ("Comparateur bail 3/6/9 contre bureau opéré", "Bureaux (B1)", "P2"),
    ("Cas clients hospitality", "Gestion de lieux (G1)", "P2"),
    ("Version anglaise des gabarits structurants", "Préfixe /en", "P2"),
    ("Fichier llms.txt", "Racine du site", "P2"),
    ("Préférences de notifications, parrainage, ajout de services après réservation", "Mon compte (M1)", "P2"),
    ("Page rendez-vous de découverte", "Bureaux (B1)", "P3"),
    ("Espace brokers, partie publique et partie connectée", "Bureaux (B1), compte", "P3"),
    ("Références et cas clients, services et équipements, FAQ par activité", "Institutionnel", "P3"),
    ("Recherche globale du site", "En-tête", "P3"),
    ("Page de satisfaction après l'événement (QR code)", "Réservation", "P3"),
    ("Bénéficiaires, compte entreprise multi-utilisateurs, espace résident", "Mon compte (M1)", "P3"),
    ("Page « contenu supprimé » (410)", "Pages système", "P3"),
]

# Lieux événementiels : slug cible -> (nom, ancienne URL)
LIEUX_EVENT = [
    ("gare-de-lyon", "Gare de Lyon (Business Center)", "/emplacements/event-business-center"),
    ("bastille", "Bastille", "/emplacements/espace-bastille"),
    ("auteuil", "Auteuil", "/emplacements/espace-auteuil"),
    ("cite", "Cité", "/emplacements/espace-cite"),
]
# Lieux de bureaux : ancien slug -> (nom, slug de quartier proposé)
LIEUX_BUREAUX = [
    ("daumesnil", "Daumesnil", "daumesnil"),
    ("maison-de-la-ratp", "Maison de la RATP", "gare-de-lyon"),
    ("nation-philidor", "Nation-Philidor", "nation"),
    ("reaumur-120", "Réaumur 120", "reaumur"),
    ("petites-ecuries", "Petites Écuries", "petites-ecuries"),
    ("val-bienvenue", "Val Bienvenüe", "val-de-fontenay"),
    ("esterel", "Esterel", "fontenay-sous-bois"),
    ("shamrock", "Shamrock", "noisy-le-grand"),
]
# Espaces : ancien slug /room -> (nom, lieu, slug cible)
ESPACES = [
    ("espace-centenaire", "Espace Centenaire", "gare-de-lyon", "espace-centenaire"),
    ("espace-rapee", "Espace Rapée", "gare-de-lyon", "espace-rapee"),
    ("espace-van-gogh", "Espace Van Gogh", "gare-de-lyon", "espace-van-gogh"),
    ("event-business-center-grande-tisanerie", "La Grande Tisanerie", "gare-de-lyon", "grande-tisanerie"),
] + [
    ("event-business-center-station-%s" % c, "Station %s" % c.upper(), "gare-de-lyon", "station-%s" % c) for c in "abcdefghijk"
] + [
    ("bastille-plateau", "Espace Rooftop", "bastille", "espace-rooftop"),
    ("bastille-station-opera", "Station Opéra", "bastille", "station-opera"),
    ("station-cerisaie-bastille", "Station Cerisaie", "bastille", "station-cerisaie"),
    ("station-chemin-vert-bastille", "Station Chemin Vert", "bastille", "station-chemin-vert"),
    ("auteuil", "Auteuil", "auteuil", "espace-auteuil"),
    ("cite", "Espace Cité", "cite", "espace-cite"),
]
# Doublons /emplacements/event-espace-* (exclus par robots.txt) -> fiche espace
EMPL_ESPACES = [("event-espace-centenaire", "espace-centenaire"), ("event-espace-rapee", "espace-rapee"), ("event-espace-van-gogh", "espace-van-gogh")]

VERTICALE = {"bureaux-a-paris": "/bureaux", "evenements-entreprise-paris": RE, "salle-de-reunion-paris": RE, "gestion-hospitality-lieux": "/gestion-de-lieux"}

def articles():
    """[(ancienne URL, nouvelle URL, rubrique CMS)] d'après l'import du blog dans le CMS."""
    out = []
    for row in csv.DictReader(open(CMS_BLOG, encoding="utf-8"), delimiter=";"):
        rub, slug = row["nouvelle_url"].strip("/").split("/", 1)
        out.append((row["ancienne_url"], VERTICALE[rub] + "/" + slug, rub))
    return out

# URL de la feuille « Ancienne arborescence » (chemins), dans l'ordre de la feuille
FEUILLE = """/ /emplacement/login-check /forgotten-password /offre-bureaux /offre-event /emplacement/bureaux /emplacement/event
/emplacement/event/salle-de-reunions /emplacement/salle /emplacements/daumesnil /emplacements/event-business-center
/emplacements/maison-de-la-ratp /emplacements/nation-philidor /emplacements/reaumur-120 /emplacements/val-bienvenue /room/auteuil
/room/bastille-station-opera /room/cite /room/espace-centenaire /room/espace-rapee /room/espace-van-gogh /room/station-cerisaie-bastille
/room/station-chemin-vert-bastille /emplacements/event-espace-rapee /room/bastille-plateau /room/event-business-center-station-a
/room/event-business-center-station-b /room/event-business-center-station-c /room/event-business-center-station-d
/room/event-business-center-station-e /room/event-business-center-station-f /room/event-business-center-station-g
/room/event-business-center-station-h /room/event-business-center-station-i /room/event-business-center-station-j
/room/event-business-center-station-k /room/event-business-center-grande-tisanerie /emplacements/petites-ecuries /emplacements/esterel
/emplacements/espace-bastille /emplacements/shamrock /contact-us /contact-us/bureaux /contact-us/event /contact-us/bureaux/nation-philidor
/contact-us/room/event-business-center-station-a /salle/event-business-center-station-a /contact-us/room/event-business-center-station-b
/salle/event-business-center-station-b /contact-us/room/event-business-center-station-c /salle/event-business-center-station-c
/contact-us/room/event-business-center-station-d /salle/event-business-center-station-d /blog/pages
/blog/page/integrer-la-rse-dans-son-evenement--comment-organiser-un-evenement-responsable-
/blog/page/conferences-de-presse-et-lancements-de-produit--pourquoi-louest-parisien-seduit-les-marques-
/blog/page/quels-criteres-rse-pour-choisir-ses-bureaux
/blog/page/comment-choisir-un-espace-de-coworking-ou-des-bureaux-a-paris--les-8-criteres-essentiels
/blog/page/pourquoi-choisir-un-lieu-evenementiel-tout-en-un-a-paris-pour-votre-prochain-seminaire-
/blog/page/les-meilleures-salles-de-reunion-a-proximite-des-lignes-1-5-6-8-et-14-a-paris
/blog/page/recherche-bureaux-nation-bon-plan-20e-allier-confort-budget-maitrise /blog/page/comment-adapter-ses-bureaux-a-levolution-de-lentreprise-
/blog/page/comment-organiser-son-evenement /blog/page/pourquoi-installer-bureaux-paris-12 /blog/page/cout-bureaux-cles-en-main
/blog/page/top-3-lieux-transformer-reunion-moment-marquant /blog/page/organiser-seminaire-paris-checklist-indispensable
/blog/page/bureaux-operes-espaces-evenementiels-nouveaux-paris /blog/page/evenements-paris-effet-waouh-lieu-atypique
/blog/page/flexibilite-services-serenite-trio-gagnant-bureaux-premium /blog/page/tendances-evenementielles-paris
/blog/page/amenager-son-espace-de-travail /blog/page/choisir-un-lieu-evenementiel-paris
/blog/page/bien-etre-performance-travail-solutions-cles-en-main
/blog/page/integrer-la-rse-dans-son-evenement--comment-organiser-un-evenement-responsable-
/blog/page/top-3-lieux-transformer-reunion-moment-marquant
/blog/page/pourquoi-installer-votre-entreprise-dans-un-bureau-opere-du-2-arrondissement-de-paris-
/blog/page/sous-station-bastille-lieu-historique-transformation /blog/page/gare-de-lyon--un-quartier-tres-convoite-par-les-entreprises
/blog/page/catalogue-animations /conditions-generales-de-vente /mentions-legales /politique-des-donnees-personnelles /c-est-quoi
/plan-du-site /nos-valeurs /team /solutions""".split()

# Rubrique donnée par la feuille pour les articles qu'elle mappe (E = événements, B = bureaux)
FEUILLE_RUBRIQUE_E = """integrer-la-rse conferences-de-presse pourquoi-choisir-un-lieu les-meilleures-salles comment-organiser top-3
organiser-seminaire evenements-paris tendances choisir-un-lieu sous-station gare-de-lyon catalogue""".split()

def cible_de(path):
    """Nouvelle URL (ou None) et règle appliquée pour un chemin de l'ancien site."""
    art = {a: n for a, n, _ in articles()}
    esp = {a: (l, s) for a, _, l, s in ESPACES}
    bur = {a: q for a, _, q in LIEUX_BUREAUX}
    lev = {o: s for s, _, o in LIEUX_EVENT}
    p = path.split("?")[0]
    if p in ("/", "/contact-us", "/plan-du-site", "/conditions-generales-de-vente", "/mentions-legales", "/politique-des-donnees-personnelles"):
        return p, "identique"
    fixes = {"/offre-event": RE + "/offre-evenements", "/offre-bureaux": "/bureaux", "/emplacement/event": RE + "/nos-lieux",
             "/emplacement/bureaux": "/bureaux", "/emplacement/salle": RE + "/nos-lieux", "/salle": RE + "/nos-lieux",
             "/contactez-nous": "/contact-us", "/blog/pages": "/ressources", "/c-est-quoi": "/qui-sommes-nous",
             "/nos-valeurs": "/qui-sommes-nous/nos-valeurs", "/team": "/qui-sommes-nous/team", "/solutions": "/gestion-de-lieux",
             "/login": "/connexion", "/login-check": "/connexion", "/emplacement/login-check": "/connexion", "/register": "/inscription",
             "/forgotten-password": "/mot-de-passe-oublie"}
    if p in fixes: return fixes[p], "page"
    if p in art: return art[p], "article"
    m = re.match(r"^/(room|salle|contact-us/room)/(.+)$", p)
    if m and m.group(2) in esp:
        if m.group(1) == "contact-us/room": return "/contact-us", "contact"
        l, s = esp[m.group(2)]
        return "%s/nos-lieux/%s/%s" % (RE, l, s), "espace"
    m = re.match(r"^/emplacements/(.+)$", p)
    if m:
        s = m.group(1)
        if s in bur: return "/bureaux/louer-un-bureau-" + bur[s], "lieu bureaux"
        if p in lev: return "%s/nos-lieux/%s" % (RE, lev[p]), "lieu event"
        d = dict(EMPL_ESPACES)
        if s in d: return "%s/nos-lieux/gare-de-lyon/%s" % (RE, d[s]), "espace"
    if p.startswith("/contact-us/"): return "/contact-us", "contact"
    if p.startswith("/emplacement/event/"): return RE + "/nos-lieux", "listing"
    if p.startswith("/emplacement/bureaux/"): return "/bureaux", "listing"
    if p.startswith("/account"): return "/mon-compte", "compte"
    if p.startswith(("/cart", "/checkout", "/order/")): return RE + "/nos-lieux", "panier"
    return None, "aucune"

def inventaire():
    """Toutes les URL connues de l'ancien site : feuille, sitemap, crawl, sondes."""
    crawl = json.load(open(os.path.join(SITE, "crawl.json")))["pages"]
    sitemap = set(l.strip().replace("https://urbanstation.fr", "") or "/" for l in open(os.path.join(SITE, "seeds.txt")) if l.strip())
    vus = {}
    for pg in crawl:
        u = pg["url"].replace("https://urbanstation.fr", "") or "/"
        vus[u] = pg.get("status")
    for a, _, _ in articles(): vus.setdefault(a, 200)
    for u in ("/login", "/cart/", "/admin/login"): vus.setdefault(u, 200)
    for u in ("/register", "/account/dashboard", "/checkout/address", "/logout", "/login-check"): vus.setdefault(u, 302)
    return vus, sitemap, set(FEUILLE)

if __name__ == "__main__":
    vus, sitemap, feuille = inventaire()
    n = sum(len(r) for _, r in CIBLE)
    print("lignes cible:", n, "| sections:", len(CIBLE))
    print("feuille lignes:", len(FEUILLE), "distinctes:", len(feuille))
    print("sitemap:", len(sitemap), "| crawl+sondes:", len(vus), "| 200:", sum(1 for s in vus.values() if s == 200))
    print("articles:", len(articles()))
    tout = set(vus) | sitemap | feuille
    print("union:", len(tout))
    sans = sorted(u for u in tout if cible_de(u)[0] is None)
    print("SANS CIBLE:", sans)
    print("feuille absentes du site:", sorted(feuille - set(vus)))
    hors = sorted(u for u in vus if u not in feuille and vus[u] == 200)
    print("site (200) hors feuille:", len(hors))
    import collections
    fam = collections.Counter(re.sub(r"^(/[^/]+(?:/(?:bureaux|event|room|page))?)/.*$", r"\1/*", u) for u in hors)
    print(fam)
    print("articles hors feuille:", sorted(a for a, _, _ in articles() if a not in feuille))
    # écarts de rubrique feuille / CMS
    ec = []
    for a, nvl, rub in articles():
        if a in feuille:
            fe = any(a.startswith("/blog/page/" + k) for k in FEUILLE_RUBRIQUE_E)
            cms_e = nvl.startswith(RE)
            if fe != cms_e: ec.append((a, rub))
    print("écarts de rubrique feuille/CMS:", ec)
    print("contact variants:", collections.Counter(u.split("/")[2] for u in vus if u.startswith("/contact-us/")))
    print("salle/*:", sum(1 for u in vus if u.startswith("/salle/")), "room/*:", sum(1 for u in vus if u.startswith("/room/")), "emplacements/*:", sum(1 for u in vus if u.startswith("/emplacements/")))
