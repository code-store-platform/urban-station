# Intégration Digifactory : réservation, demandes et compte client

Version 0.3 · 19 décembre 2026 · brouillon à relire

## 1. Principes

- **Strapi** porte le contenu, les filtres (capacité, services, typologie, lieu), le prix « à partir de » et les réglages de l'intégration.
- **Digifactory** porte la disponibilité réelle, l'offre, le prix exact, le devis, la commande, la facture et les demandes commerciales.
- Le navigateur n'appelle jamais Digifactory : un serveur du site fait les appels avec la clé d'API (en-tête `X_DIGI_TOKEN`).
- **Compte obligatoire avant « Réserver »** (décision du 19 décembre 2026). Les formulaires de demande restent ouverts sans compte.
- Le **panier est le devis Digifactory**, rattaché au contact du compte par une opportunité. Avant le clic « Réserver », le prix affiché est une estimation.
- Trois formulaires de demande sur le site, **deux parcours** côté Digifactory : demande de contact et demande de devis. Chacun crée une opportunité.
- Une recherche et une réservation portent sur **une seule date**.
- Tout objet Digifactory est identifié par son champ `nr`.

![Schéma d'appel](schema-appels.png)

Origine des paramètres : **[S]** Strapi (contenu, correspondances, réglages) · **[C]** compte de l'utilisateur connecté · **[V]** saisie ou choix de l'utilisateur pendant la visite · **[D]** réponse Digifactory précédente, gardée en session.

## 2. Correspondances

### 2.1 Lieux, espaces, plages et services

Chaque objet du site porte dans Strapi le numéro de son équivalent Digifactory, saisi à la main.

| Objet du site | Objet Digifactory | Dans Strapi |
|---|---|---|
| Lieu | Venue parent | `lieu.digifactoryVenueNr` |
| Espace | Venue enfant (`parentnr` = venue du lieu) | `espace.digifactoryVenueNr` |
| Disposition (board, théâtre, U…) | Configuration du venue (`configs[].confignr`, `maxpax`) | `espace.dispositions[].digifactoryConfigNr` |
| Plage horaire | « Temporalité » du produit Option | `plage` : code, début, fin |
| Service standard | Produit Service | `service.digifactoryProductNr` |
| Offre = espace × plage | Produit Option | rien : l'offre est résolue par appel (5.2) |

- Aide à la saisie : `POST /api/venues` renvoie tous les venues avec `nr`, `parentnr`, `name`, `type`, `configs[]`.
- Prix « à partir de » : champ `espace.prixAPartirDeHT`, saisi à la main ou recopié chaque nuit depuis `GET /api/venue/{nr}/products`.

### 2.2 Réglages Digifactory : classer ce que le site envoie

**Le contexte.** Digifactory range chaque demande et chaque contact à l'aide de ses propres listes : la nature de la demande, sa source, le commercial qui la suit, le modèle d'e-mail envoyé. L'API n'accepte pas un libellé (« Bureaux », « Site web ») : elle attend le numéro de la ligne dans la liste. Ces numéros sont propres au compte Urban Station chez Digifactory.

**Exemple.** Si la nature « Bureaux » porte le numéro 5 et le commercial des bureaux le numéro 12, une demande de visite de bureaux est créée avec `naturenr: 5` et `assignedusernr: 12`. Sans ces numéros, le site ne peut ni classer la demande ni l'attribuer.

**Où ils sont.** Ces numéros ne dépendent ni du visiteur ni de l'espace. Ils sont saisis une fois dans Strapi, dans un écran « Réglages Digifactory », et lus par le site à chaque envoi.

| Réglage dans Strapi | Sert à | Champ envoyé à Digifactory | D'où vient le numéro |
|---|---|---|---|
| Nature, pour chaque sujet : réunion, événement, bureaux, hospitality, général | ranger la demande par activité | `naturenr` de l'opportunité | liste à demander à Digifactory : aucun appel ne la donne |
| Source « site web » | reconnaître ce qui vient du site | `leadsource` de l'opportunité, `creationsourcenr` du contact | à demander à Digifactory : `GET /api/configuration/sources` ne renvoie que des libellés |
| Source « réservation en ligne » | séparer les paniers en ligne des demandes | `leadsource` de l'opportunité | idem |
| Commercial, pour chaque sujet | attribuer la demande | `assignedusernr` de l'opportunité | `GET /api/users` : `nr`, `firstname`, `lastname`, `email` |
| Modèle d'accusé de réception | e-mail envoyé au visiteur après une demande | `emailSenderCode`, dans l'adresse de l'appel | modèle à préparer dans Digifactory, vérifié par `GET /api/email-sender/{nrOrCode}` |

## 3. Plages horaires

Digifactory raisonne en dates et heures (`AAAA-MM-JJ HH:MM:SS`), le site en plages.

| Plage | Début | Fin | Durée |
|---|---|---|---|
| Matinée | 09:00 | 12:30 | 3,5 h |
| Après-midi | 14:00 | 18:00 | 4 h |
| Journée | 09:00 | 18:00 | 9 h |
| Soirée | 18:30 | 23:00 | 4,5 h |

Une plage est disponible si un intervalle libre renvoyé par Digifactory la couvre en entier. Une réservation porte sur un espace, une date et une plage.

## 4. Call flow complet

Les numéros du schéma sont repris dans les tableaux des chapitres 5 à 7.

![Call flow complet](call-flow.png)

## 5. Réservation en ligne

### 5.1 Recherche (appels 1 à 4)

![Recherche : filtres et liste des espaces](captures/01-recherche.png)

Champs du formulaire : date, créneau, effectif, lieu, équipements et services. Tout est filtré dans Strapi (appel 2), sauf la disponibilité. Sans date, aucun appel Digifactory. Le choix « Plusieurs dates » du prototype n'est pas repris.

Appel 3, un seul pour toute la liste : `GET /api/venue/availabilities`

| Paramètre | Valeur | Origine |
|---|---|---|
| `venueNrs[]` | `digifactoryVenueNr` de chaque espace de la liste | [S] |
| `rangeFrom` | date + début de la plage (09:00 sans plage choisie) | [V] + [S] |
| `rangeTo` | date + fin de la plage (23:00 sans plage choisie) | [V] + [S] |
| `durationInHours` | durée de la plage (3.5 sans plage choisie) | [S] |

Retour : `[{ venueNr, rangesOfTime[] }]`. Usage : marquer chaque espace « Libre » ou non, plage par plage. Cache de 30 secondes au plus.

Repli si le format de `rangesOfTime` n'est pas confirmé (méthode du prototype) : `GET /api/spec/venue/{venueNr}/rooms/bookings?from=&to=` une fois par lieu, croisé avec `GET /api/venue/{venueNr}/opening`.

### 5.2 Fiche espace (appels 5 à 9)

![Fiche espace : créneaux, disposition, services, récapitulatif](captures/02-fiche-espace-reservation.png)

| N° | Appel | Paramètres | Retour utilisé |
|---|---|---|---|
| 6 | `GET /api/venue/{venueId}/availabilities` | `venueId` [S], `rangeFrom` et `rangeTo` = bornes du mois affiché, `durationInHours` = 3.5 | `rangesOfTime[]` : état des 4 plages de chaque jour |
| 7 | `GET /api/spec/venue/{venueNr}/options` | `venueNr` [S], `from` et `to` = bornes de la plage [V] + [S] | Produit Option : `nr` = **identifiant de l'offre**, `sellingprice` (HT), `taxgroupnr`, `content.data.devis` (sur devis) |
| 8 | `GET /api/spec/product/option/{optionNr}/services` | `optionNr` [D] | Produits Service : `nr`, `name`, `sellingprice` (HT), `unit1` (par personne ou forfait), `saleminqtty` |

- Estimation = prix de l'offre + Σ (prix du service × quantité), en HT, calculée par le site. Elle ignore les remises.
- Texte et photo des services viennent de Strapi, par `digifactoryProductNr`.
- Aucune offre, offre sur devis ou service sur-mesure coché : demande de devis (6.3).

### 5.3 Compte (appels 10 à 12)

![Créer un compte](captures/03-creer-un-compte.png)

![Connexion](captures/04-connexion.png)

Champs du formulaire de création : prénom, nom, e-mail professionnel (obligatoire), téléphone, entreprise. Pas de mot de passe : le compte s'active par un lien reçu par e-mail.

Appels faits à l'activation, une fois l'e-mail vérifié :

| N° | Appel | Corps | Retour utilisé |
|---|---|---|---|
| 11 | `POST /api/contact/double` | `emails[0].email`, `firstname`, `lastname` [V] | contact déjà connu : son `nr` est repris, avec tout son historique |
| 12 | `POST /api/contact` (si aucun) | tableau ci-dessous | `nr` → `digifactoryContactNr`, gardé dans le compte |

| Champ envoyé (appel 12) | Valeur | Origine |
|---|---|---|
| `firstname`, `lastname` | prénom, nom | [V] |
| `emails[0].email`, `emails[0].type` | e-mail, 2 (professionnel) | [V] |
| `phone` | téléphone | [V] |
| `company` | entreprise, en texte libre | [V] |
| `languages` | `fr` | fixe |
| `creationsourcenr` | source « site web » (2.2) | [S] |
| `status`, `active` | 1, 1 | fixe |

- Connexion et mot de passe oublié : aucun appel Digifactory.
- Ne jamais reprendre un contact existant avant la vérification de l'e-mail : sinon un tiers verrait l'historique d'un client.

### 5.4 Clic « Réserver » : création du panier (appels 13 à 20)

| N° | Appel | Retour utilisé |
|---|---|---|
| 14 | `GET /api/venue/{venueId}/availabilities`, plage exacte, sans cache | plage encore libre, sinon arrêt |
| 15 | `POST /api/opportunity` | `nr` → `opportunityNr` |
| 16 | `POST /api/quotation` | `nr` → `quotationNr` |
| 17 | `POST /api/quotation/{nr}/session/{venueNr}` | `VenueAgendaItem.nr` (créneau réservé), `BasketProduct` (ligne de l'offre) |
| 18 | `POST /api/quotation/{nr}/lines` | lignes créées (`nr`) |
| 19 | `GET /api/quotation/{nr}?withBasketProducts=true` | `basket.totalprice` (TTC), `totaltax`, `discountprice`, `basketProducts[]` |

Champs envoyés :

| Appel | Champ | Valeur | Origine |
|---|---|---|---|
| 15 | `name` | « Réservation en ligne · {espace} · {date} » | [S] + [V] |
| 15 | `contactNr`, `companynr` | `digifactoryContactNr`, `digifactoryCompanyNr` s'il existe | [C] |
| 15 | `nbpax` | participants | [V] |
| 15 | `estimateddelivery`, `estimateddeliveryend` | début et fin de la plage | [V] + [S] |
| 15 | `naturenr`, `leadsource` | nature « réunion », source « réservation en ligne » (2.2) | [S] |
| 15 | `specData.Espace` | nom de l'espace | [S] |
| 16 | `opportunitynr` | `opportunityNr` | [D] |
| 16 | `quotation.title`, `basket.languageiso` | même intitulé que l'opportunité, `FR` | fixe |
| 17 | `venueNr` (chemin) | `espace.digifactoryVenueNr` | [S] |
| 17 | `productNr` | `nr` de l'offre (appel 7) | [D] |
| 17 | `venueConfigNr` | `digifactoryConfigNr` de la disposition choisie | [S] + [V] |
| 17 | `start`, `end` | date + début et fin de la plage | [V] + [S] |
| 17 | `nbpax`, `title` | participants, intitulé | [V] |
| 18 | `[{ productnr, qtty }]` | service choisi (appel 8), quantité | [D] + [V] |

- Le retour de l'appel 19 est le panier affiché : il remplace l'estimation.
- La session ne garde que `opportunityNr`, `quotationNr` et la sélection.

### 5.5 Panier mis à jour en continu (appels 21 à 24)

| Action | Appel |
|---|---|
| Changer une quantité | `PUT /api/quotation/{nr}/line/{linenr}` (`qtty`) |
| Ajouter un service | `POST /api/quotation/{nr}/line` (`productnr`, `qtty`) |
| Retirer un service | `DELETE /api/quotation/{nr}/line/{linenr}` |
| Code promotionnel | `POST /api/quotation/{nr}/deal` (`code`), `DELETE /api/quotation/{nr}/deal/{code}` |

Après chaque écriture : relire le devis (appel 23) et afficher le nouveau total. Changer de date ou de plage après l'appel 17 n'est pas couvert par l'API (manque M4).

### 5.6 Coordonnées et paiement (appels 25 à 38)

Champs du formulaire (écran connecté du prototype, non capturé) : raison sociale (obligatoire), SIRET, numéro de TVA, adresse (rue, complément, code postal, ville, pays), adresse de facturation distincte, référence de bon de commande. L'identité vient du compte. Paiement : case d'acceptation des conditions, puis redirection vers la page de paiement.

| N° | Appel | Champs envoyés | Retour utilisé |
|---|---|---|---|
| 26 | `POST /api/company` | `name` = raison sociale, `siret`, `vatno` [V] | `nr` → `digifactoryCompanyNr`, gardé dans le compte |
| 26 | `POST /api/contact/{nr}/company/{companyNr}` | aucun corps | contact rattaché à la société |
| 27 | `PUT /api/opportunity/{nr}` | `companynr` [D] | |
| 27 | `PUT /api/quotation/{nr}/address/bill` | `company`, `name` (prénom), `name2` (nom), `address`, `address2`, `zip`, `city`, `country`, `email` [V] + [C] | adresse de facturation du devis |
| 29 | `POST /api/quotation/{nr}/transform` | | devis avec `ordernr` → `orderNr` |
| 29 | `PUT /api/order/{nr}` | `bccref` = référence de bon de commande du client [V] | |
| 30 | `POST /api/pay/{ordernr}/call` | non documenté (manque M5) | adresse de la page de paiement |
| 36 | `GET /api/order/{nr}` | au retour du paiement | `paymentstate` (2 = payé), `amounttopay`, `bcref` |
| 37 | `GET /api/order/{nr}/bills` | | facture : `nr`, `ref`, `amount` |

Appels 26 et 27 (société) seulement si le compte n'a pas encore de société. Documents remis sur la page de confirmation : voir 7.4.

## 6. Demandes (appels 39 à 48)

### 6.1 Trois formulaires, deux parcours

| Formulaire du site | Où | Parcours Digifactory |
|---|---|---|
| Demande de devis, pour une réunion ou un événement | fiche espace, pages réunions et événements | **Demande de devis** (6.3) |
| Demande de rappel ou de contact : général, hospitality | bouton présent sur tout le site | **Demande de contact** (6.2) |
| Demande de visite ou de rappel pour des bureaux | pages bureaux | **Demande de contact** (6.2) |

Les deux parcours font les mêmes appels : retrouver ou créer le contact, créer une opportunité, envoyer un accusé de réception. Seul le contenu de l'opportunité change : un sujet et un message pour le contact, la sélection complète pour le devis.

- Aucun compte n'est demandé. Visiteur connecté : le contact vient du compte, les appels 40 et 45 sont sautés.
- Le site enregistre d'abord la demande, avec une clé unique par envoi. Si Digifactory ne répond pas, il la renvoie plus tard, sans doublon.
- Ni devis ni créneau réservé : un commercial reprend la demande dans Digifactory.

### 6.2 Demande de contact (appels 39 à 43)

Écrans du prototype dont les champs sont repris :

![Contact](captures/06-contact.png)

![Être rappelé](captures/07-etre-rappele.png)

![Visite ou rappel pour des bureaux](captures/08-rendez-vous.png)

- **Rappel ou contact** : sujet (général ou hospitality), prénom et téléphone (obligatoires), moment du rappel (tout de suite, dans 15 minutes, à une heure précise), nom, e-mail, entreprise, message.
- **Bureaux** : visite ou rappel, lieu visé, jour et heure souhaités, nombre de postes, prénom, nom, e-mail, téléphone (obligatoires), société, message.

| N° | Appel | Envoyé | Retour utilisé |
|---|---|---|---|
| 40 | `POST /api/contact/double` | `emails[0].email`, à défaut `phone` [V] | contact déjà connu → `nr` |
| 40 | `POST /api/contact` (si aucun) | `firstname`, `lastname`, `emails[0].email`, `phone`, `company` (texte libre) [V] ; `creationsourcenr` [S] | `nr` → `contactNr` |
| 41 | `POST /api/opportunity` | tableau ci-dessous | `nr`, `ref` → référence affichée au visiteur |
| 42 | `POST /api/contact/{nr}/email-sender/{emailSenderCode}` | modèle d'accusé de réception [S] | e-mail envoyé, si une adresse a été donnée |

Opportunité créée (appel 41) :

| Champ | Rappel ou contact | Bureaux |
|---|---|---|
| `name` | « Contact · {sujet} · {entreprise ou nom} » | « Bureaux · {visite ou rappel} · {société ou nom} » |
| `contactNr` | appel 40 [D] ou compte [C] | idem |
| `naturenr` | nature « général » ou « hospitality » [S] | nature « bureaux » [S] |
| `leadsource` | source « site web » [S] | idem |
| `assignedusernr` | commercial du sujet [S] | commercial des bureaux [S] |
| `request` | message | message |
| `nbpax` | | nombre de postes |
| `specData.Espace` | | lieu visé |
| `specData.Note` | moment du rappel, page d'origine | visite ou rappel, jour et heure souhaités, page d'origine |

### 6.3 Demande de devis (appels 44 à 48)

![Demande de devis](captures/05-demande-devis.png)

Ouverte depuis la fiche espace, elle reprend la sélection en cours : espace, date, plage, participants, disposition, services. Champs : prénom, nom (obligatoire), e-mail professionnel (obligatoire), téléphone, organisation (obligatoire), précisions, accord (obligatoire).

Appels 45 à 47 : les mêmes que 40 à 42. Opportunité créée (appel 46) :

| Champ | Valeur | Origine |
|---|---|---|
| `name` | « Devis · {espace ou type d'événement} · {date} » | [S] + [V] |
| `contactNr` | appel 45 ou compte | [D] ou [C] |
| `naturenr` | nature « réunion » ou « événement » | [S] |
| `leadsource`, `assignedusernr` | source « site web », commercial de l'activité | [S] |
| `request` | précisions | [V] |
| `nbpax` | participants | [V] |
| `estimateddelivery`, `estimateddeliveryend` | début et fin de la plage | [V] + [S] |
| `specData.Espace` | espace demandé | [S] |
| `specData.Nature_event` | type d'événement, s'il est précisé | [V] |
| `specData.dates_format_evenement` | date et plage, en clair | [V] |
| `specData.Prestation_restauration_event` | services standards et quantités | [V] |
| `specData.autres_prestations_service` | services sur-mesure cochés | [V] |
| `specData.Note` | disposition, page d'origine | [V] |

Suite : le commercial établit le devis dans Digifactory. Le client le retrouve dans son compte (7.2).

## 7. Mon compte (appels 49 à 58)

Tout part de `digifactoryContactNr`. Les demandes faites sans compte avec le même e-mail y apparaissent aussi, puisque l'appel 11 reprend le contact existant.

### 7.1 Rubriques

| Rubrique | Contenu | Appels | Champs affichés |
|---|---|---|---|
| Mes demandes | demandes de devis et de contact | 50 `GET /api/contact/{nr}/opportunities` | `ref`, `name`, `request`, `nbpax`, `salestage` |
| Mes devis | devis établis par un commercial | 51 `GET /api/opportunity/{nr}/quotations`, pour chaque demande à `salestage` ≥ 10 | `ref`, `title`, `totalprice`, `sentdate`, `specData.quote_fin_validity` |
| Mes réservations | commandes : réservations en ligne et devis acceptés | 52 `GET /api/contact/{nr}/sales` ; détail : `GET /api/order/{nr}?withBasketProducts=true`, `GET /api/order/{nr}/sessions` | `bcref`, `title`, `delivery`, `deliveryend`, `nbpax`, `state`, `paymentstate`, `amounttopay`, lignes ; espace retrouvé dans Strapi par `venuenr` |
| Mes factures | factures et avoirs de chaque commande | 53 `GET /api/order/{nr}/bills` | `ref`, `date`, `termdate`, `amount` (TTC), `ht`, `nature` (facture ou avoir), `paid`, `totalpaid` |
| Mon profil | identité, coordonnées | `GET /api/contact/{nr}`, `PUT /api/contact/{nr}` | |
| Ma société | raison sociale, SIRET, TVA, adresses | `GET /api/contact/{nr}/companies`, `PUT /api/company/{nr}`, `GET /api/company/{nr}/addresses` | |

### 7.2 Parcours d'une demande de devis dans le compte

1. Demande envoyée : opportunité à `salestage` 0, visible dans Mes demandes (« Demande reçue »).
2. Le commercial prépare le devis : `salestage` 10 (« Devis en préparation »).
3. Devis envoyé : `salestage` 40. Le devis apparaît dans Mes devis, avec son PDF.
4. Le client accepte et paie en ligne : reprise du parcours 5.6 à l'appel 29. `salestage` passe à 60.
5. La commande apparaît dans Mes réservations, sa facture dans Mes factures.

### 7.3 États affichés

| Objet | Champ | Valeur → libellé |
|---|---|---|
| Demande | `salestage` | 0 Demande reçue · 10 Devis en préparation · 20 Devis validé · 40 Devis envoyé · 60 Confirmée · 90 Annulée · 99 Sans suite |
| Réservation | `state` | −1, 0 En préparation · 10 En attente · 20 Confirmée · 99 Annulée |
| Réservation | `paymentstate` | 0 À régler · 1 Payée en partie · 2 Payée · 5 Remboursée en partie · 6 Remboursée |
| Facture | `billstate`, `paid` | 10 Émise (0 brouillon : masquée) · 99 Annulée · `paid` Réglée |

### 7.4 Documents et actions

| Action | Appels |
|---|---|
| Télécharger un devis | 56 `GET /api/spec/quotation/{quotationNr}/download/doc` |
| Télécharger un bon de commande | `GET /api/spec/quotation/{quotationNr}/download/bcdoc` |
| Télécharger une facture | 57 `POST /api/bill/{nr}/document` (`findExistingFirst`, `pdfOutput`) → `nr` du document, puis `GET /api/bill/{nr}/document/{docnr}` |
| Accepter un devis et payer | appels 29 à 38 |
| Refuser un devis | `PUT /api/quotation/{nr}/state/{state}` : valeur à préciser (manque M9) |
| Annuler ou modifier une réservation | pas d'appel sûr : demande de contact (6.2) citant la commande, traitée par un commercial |
| Modifier profil ou société | `PUT /api/contact/{nr}`, `PUT /api/company/{nr}` |

### 7.5 Règles

- **Propriété** : la clé d'API voit tous les clients. Le site n'affiche qu'un objet atteint depuis `digifactoryContactNr` : commande de la liste 52, devis d'une demande de la liste 50, facture d'une de ces commandes. Aucun numéro reçu du navigateur n'est cru sur parole.
- **Paniers abandonnés** : une opportunité de source « réservation en ligne » sans commande est masquée.
- **Cache** : 60 secondes par compte. Chaque rubrique charge ses listes à l'ouverture.
- **Société** : `GET /api/company/{nr}/sales` permettrait plus tard de montrer les réservations des collègues.

## 8. Manques : à développer ou à documenter par Digifactory

« Listé, non implémenté » : opération marquée `deprecated` dans le swagger de Digifactory (158 sur 505). Le PDF ne les distingue pas : liste à faire confirmer.

| # | Besoin | Existant | Demande |
|---|---|---|---|
| M1 | Disponibilité par plage pour une liste d'espaces | `GET /api/venue/availabilities` : contenu de `rangesOfTime[]` non documenté. `GET /api/venue/{nr}/availability/check` : listé, non implémenté | Documenter `rangesOfTime[]` et `bookings[]`. Idéal : `POST /api/spec/venues/availability`, entrée `{ venueNrs[], dates[], slots[{code, start, end}] }`, sortie `[{ venueNr, date, code, available }]`, horaires d'ouverture et venues liés (parent, enfant, cloison) pris en compte |
| M2 | Prix exact avant « Réserver » | Aucun calcul de prix : `/api/product/{nr}/prices` et `/yield` listés, non implémentés. Le prix remisé n'existe que dans un devis | `POST /api/spec/pricing/simulate`, entrée `{ contactNr, venueNr, productNr, start, end, nbpax, lines[{productnr, qtty}], dealCodes[] }`, sortie `{ lines[{productnr, qtty, price, discountamount, tax}], totalHT, totalTax, totalTTC }`, sans rien enregistrer |
| M3 | Verrou temporaire du créneau | L'appel 17 réserve l'agenda tout de suite, sans expiration | Champ `ttlMinutes` sur l'appel 17 : créneau libéré seul si le devis n'est pas transformé à temps |
| M4 | Libérer ou déplacer un créneau | Aucun appel sur une session de devis. `DELETE /api/opportunity/{nr}/agenda/{agendaItemNr}` : listé, non implémenté | `PUT` et `DELETE /api/quotation/{nr}/session/{agendaItemNr}`. Préciser si `DELETE /api/quotation/{nr}` libère l'agenda |
| M5 | Paiement en ligne | `POST /api/pay/{ordernr}/call` : aucun schéma | Entrée `{ amount, returnUrl, cancelUrl }`, sortie `{ paymentUrl, transactionNr }` |
| M6 | Être prévenu d'un changement | Aucune notification sortante | Webhook vers le site : paiement reçu ou refusé, commande annulée, devis envoyé ou validé, réservation créée hors site |
| M7 | Écritures sûres | Erreurs 400 en texte libre (`errors[]`) ; aucune protection contre le double envoi | Code d'erreur stable pour « créneau indisponible » ; clé d'idempotence sur les appels 15 à 18, 29, 41 et 46 |
| M8 | Listes du compte en un appel | Ni devis ni factures par contact : un appel par demande (51) et par commande (53). `GET /api/contact/{nr}/bookings` et `POST /api/bills` : listés, non implémentés | `GET /api/contact/{nr}/quotations` et `GET /api/contact/{nr}/bills`, filtrables par date et par état |
| M9 | Devis consultable et acceptable en ligne | États du devis et champ `published` non documentés. `POST /api/quotation/{nr}/send` : listé, non implémenté | Documenter les états. Deux états posés par l'API : « accepté par le client », « refusé par le client » |
| M10 | Rappel immédiat | Aucune alerte du commercial à la création d'une opportunité | Alerte (e-mail, SMS ou notification) sur les demandes de rappel, ou adresse d'équipe que le site prévient lui-même |

## 9. Questions à poser à Digifactory

- `durationInHours` accepte-t-il 3.5 et 4.5 ? Quel fuseau horaire pour les dates ?
- Quelle règle relie `from` / `to` à l'offre renvoyée par l'appel 7 ? Quelles valeurs prend `content.data.temporalit_` ?
- Remises du jour (`venueExtranetDayDiscount_1` à `_7`), remise du contact (`globaldiscount`), jours interdits (`venueExtranetDayRestrictions`), fenêtre de réservation (`venueExtranetAvailabilityWindow`) : appliquées par l'API dans le devis ?
- Réserver un venue parent bloque-t-il ses enfants, et inversement ?
- Un devis peut-il exister sans opportunité ? Le bloc `reservation` de `POST /api/opportunity` fait-il double emploi avec l'appel 17 ? Quels champs de `options` et `basket` sont requis à la création d'un devis ?
- `transform` : le corps (`businessNr`, `businessDatas`) est-il requis ? Crée-t-il bien la commande ? À quoi sert `DELETE /api/spec/quotation/{quotationNr}/order` ?
- `POST /api/contact/double` : la recherche porte-t-elle sur l'e-mail, sur le téléphone ? `lastname` est-il obligatoire à la création d'un contact (rappel) ?
- Listes et numéros des natures (`naturenr`) et des sources (`leadsource`, `creationsourcenr`) ; modèles d'e-mail utilisables (`emailSenderCode`).
- Une demande de contact est-elle bien une opportunité, ou une simple note sur le contact ?
- Dates de l'événement sur l'opportunité : `estimateddelivery` et `estimateddeliveryend`, ou `specData.dates_format_evenement` ?
- Quel état, ou le champ `published`, rend un devis visible du client ?
- Annulation par le client : `PUT /api/order/{nr}/state/99` libère-t-il le créneau ? Que deviennent la facture et le paiement ?
- Limite de débit de la clé d'API.
