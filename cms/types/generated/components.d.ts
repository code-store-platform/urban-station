import type { Schema, Struct } from '@strapi/strapi';

export interface AccesArretBus extends Struct.ComponentSchema {
  collectionName: 'components_acces_arrets_bus';
  info: {
    description: "Arr\u00EAt de bus proche d'un lieu et ses lignes. Donn\u00E9es \u00A9 les contributeurs d'OpenStreetMap (ODbL).";
    displayName: 'Arr\u00EAt de bus';
    icon: 'train';
  };
  attributes: {
    latitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 90;
          min: -90;
        },
        number
      >;
    lienGoogleMaps: Schema.Attribute.String;
    lignes: Schema.Attribute.String;
    longitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 180;
          min: -180;
        },
        number
      >;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    osm: Schema.Attribute.String;
  };
}

export interface AccesParking extends Struct.ComponentSchema {
  collectionName: 'components_acces_parkings';
  info: {
    description: "Parking proche d'un lieu, trouv\u00E9 dans OpenStreetMap ou saisi \u00E0 la main (nom et adresse : la position est calcul\u00E9e \u00E0 l'enregistrement).";
    displayName: 'Parking';
    icon: 'car';
  };
  attributes: {
    adresse: Schema.Attribute.String;
    exploitant: Schema.Attribute.String;
    latitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 90;
          min: -90;
        },
        number
      >;
    lienGoogleMaps: Schema.Attribute.String;
    longitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 180;
          min: -180;
        },
        number
      >;
    nom: Schema.Attribute.String & Schema.Attribute.Required;
    osm: Schema.Attribute.String;
  };
}

export interface AccesStationVelib extends Struct.ComponentSchema {
  collectionName: 'components_acces_stations_velib';
  info: {
    description: "Station V\u00E9lib' M\u00E9tropole proche d'un lieu. Le num\u00E9ro suffit : nom et position sont repris des donn\u00E9es ouvertes V\u00E9lib' M\u00E9tropole (Licence Ouverte).";
    displayName: "Station V\u00E9lib'";
    icon: 'pin';
  };
  attributes: {
    latitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 90;
          min: -90;
        },
        number
      >;
    lienGoogleMaps: Schema.Attribute.String;
    longitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 180;
          min: -180;
        },
        number
      >;
    nom: Schema.Attribute.String;
    numero: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 10;
      }>;
    osm: Schema.Attribute.String;
  };
}

export interface BlocsAppelALAction extends Struct.ComponentSchema {
  collectionName: 'components_blocs_appels_a_l_action';
  info: {
    description: 'Encart avec un titre, un texte court et un bouton.';
    displayName: "Appel \u00E0 l'action";
    icon: 'cursor';
  };
  attributes: {
    libelleBouton: Schema.Attribute.String & Schema.Attribute.Required;
    lien: Schema.Attribute.String & Schema.Attribute.Required;
    texte: Schema.Attribute.Text;
    titre: Schema.Attribute.String;
  };
}

export interface BlocsCitation extends Struct.ComponentSchema {
  collectionName: 'components_blocs_citations';
  info: {
    description: 'Citation mise en exergue, avec son auteur.';
    displayName: 'Citation';
    icon: 'quote';
  };
  attributes: {
    auteur: Schema.Attribute.String;
    fonction: Schema.Attribute.String;
    texte: Schema.Attribute.Text & Schema.Attribute.Required;
  };
}

export interface BlocsGalerie extends Struct.ComponentSchema {
  collectionName: 'components_blocs_galeries';
  info: {
    description: 'Plusieurs images ou vid\u00E9os pr\u00E9sent\u00E9es ensemble.';
    displayName: 'Galerie';
    icon: 'landscape';
  };
  attributes: {
    legende: Schema.Attribute.String;
    medias: Schema.Attribute.Media<'images' | 'videos', true> &
      Schema.Attribute.Required;
  };
}

export interface BlocsImage extends Struct.ComponentSchema {
  collectionName: 'components_blocs_images';
  info: {
    description: 'Une image avec sa l\u00E9gende. Le texte alternatif se renseigne dans la m\u00E9diath\u00E8que.';
    displayName: 'Image';
    icon: 'picture';
  };
  attributes: {
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    legende: Schema.Attribute.String;
  };
}

export interface BlocsTexteRiche extends Struct.ComponentSchema {
  collectionName: 'components_blocs_textes_riches';
  info: {
    description: "Paragraphes, intertitres, listes, liens et citations courtes, saisis dans l'\u00E9diteur visuel.";
    displayName: 'Texte riche';
    icon: 'feather';
  };
  attributes: {
    texte: Schema.Attribute.Blocks & Schema.Attribute.Required;
  };
}

export interface BlocsVideo extends Struct.ComponentSchema {
  collectionName: 'components_blocs_videos';
  info: {
    description: 'Vid\u00E9o h\u00E9berg\u00E9e ailleurs (lien YouTube, Vimeo\u2026) ou fichier de la m\u00E9diath\u00E8que.';
    displayName: 'Vid\u00E9o';
    icon: 'play';
  };
  attributes: {
    fichier: Schema.Attribute.Media<'videos'>;
    legende: Schema.Attribute.String;
    url: Schema.Attribute.String;
  };
}

export interface CommunAdresse extends Struct.ComponentSchema {
  collectionName: 'components_commun_adresses';
  info: {
    description: 'Adresse postale et coordonn\u00E9es GPS.';
    displayName: 'Adresse';
    icon: 'pinMap';
  };
  attributes: {
    codePostal: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 10;
      }>;
    complement: Schema.Attribute.String;
    latitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 90;
          min: -90;
        },
        number
      >;
    lienGoogleMaps: Schema.Attribute.String;
    longitude: Schema.Attribute.Float &
      Schema.Attribute.SetMinMax<
        {
          max: 180;
          min: -180;
        },
        number
      >;
    pays: Schema.Attribute.String & Schema.Attribute.DefaultTo<'France'>;
    rue: Schema.Attribute.String & Schema.Attribute.Required;
    ville: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'Paris'>;
  };
}

export interface ElementsArgument extends Struct.ComponentSchema {
  collectionName: 'components_elements_arguments';
  info: {
    description: 'Un argument : ic\u00F4ne, titre et texte court.';
    displayName: 'Argument';
    icon: 'lightbulb';
  };
  attributes: {
    icone: Schema.Attribute.Media<'images'>;
    texte: Schema.Attribute.Text;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsCarte extends Struct.ComponentSchema {
  collectionName: 'components_elements_cartes';
  info: {
    description: 'Une carte : image, titre, texte et bouton.';
    displayName: 'Carte';
    icon: 'apps';
  };
  attributes: {
    image: Schema.Attribute.Media<'images'>;
    libelleBouton: Schema.Attribute.String;
    lien: Schema.Attribute.String;
    texte: Schema.Attribute.Text;
    titre: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsChiffre extends Struct.ComponentSchema {
  collectionName: 'components_elements_chiffres';
  info: {
    description: 'Un chiffre marquant : sa valeur, son unit\u00E9, son libell\u00E9 et sa source.';
    displayName: 'Chiffre';
    icon: 'hashtag';
  };
  attributes: {
    libelle: Schema.Attribute.String & Schema.Attribute.Required;
    source: Schema.Attribute.String & Schema.Attribute.Private;
    unite: Schema.Attribute.String;
    valeur: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface EspaceCapacite extends Struct.ComponentSchema {
  collectionName: 'components_espace_capacites';
  info: {
    description: 'Nombre de personnes accueillies dans une disposition de la salle.';
    displayName: 'Capacit\u00E9 par disposition';
    icon: 'user';
  };
  attributes: {
    capacite: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          min: 1;
        },
        number
      >;
    digifactoryConfigNr: Schema.Attribute.Integer;
    disposition: Schema.Attribute.Relation<
      'oneToOne',
      'api::disposition.disposition'
    > &
      Schema.Attribute.Required;
  };
}

export interface SectionsArguments extends Struct.ComponentSchema {
  collectionName: 'components_sections_arguments';
  info: {
    description: 'Deux \u00E0 huit arguments (ic\u00F4ne, titre, texte).';
    displayName: 'Arguments';
    icon: 'check';
  };
  attributes: {
    arguments: Schema.Attribute.Component<'elements.argument', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          max: 8;
          min: 2;
        },
        number
      >;
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsCartes extends Struct.ComponentSchema {
  collectionName: 'components_sections_cartes';
  info: {
    description: 'Deux \u00E0 huit cartes (image, titre, texte, bouton) sur deux \u00E0 quatre colonnes.';
    displayName: 'Cartes';
    icon: 'grid';
  };
  attributes: {
    cartes: Schema.Attribute.Component<'elements.carte', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          max: 8;
          min: 2;
        },
        number
      >;
    colonnes: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 4;
          min: 2;
        },
        number
      > &
      Schema.Attribute.DefaultTo<3>;
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsChiffresCles extends Struct.ComponentSchema {
  collectionName: 'components_sections_chiffres_cles';
  info: {
    description: 'Deux \u00E0 six chiffres marquants, avec leur unit\u00E9 et leur libell\u00E9.';
    displayName: 'Chiffres cl\u00E9s';
    icon: 'chartPie';
  };
  attributes: {
    chiffres: Schema.Attribute.Component<'elements.chiffre', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          max: 6;
          min: 2;
        },
        number
      >;
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsFormulaire extends Struct.ComponentSchema {
  collectionName: 'components_sections_formulaires';
  info: {
    description: 'Formulaire de contact affich\u00E9 par le site, avec un titre et un texte.';
    displayName: 'Formulaire';
    icon: 'envelop';
  };
  attributes: {
    texte: Schema.Attribute.Text;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsModule extends Struct.ComponentSchema {
  collectionName: 'components_sections_modules';
  info: {
    description: 'Emplacement d\u2019un module que le site sait afficher (moteur de r\u00E9servation, plan des lieux\u2026).';
    displayName: 'Module';
    icon: 'puzzle';
  };
  attributes: {
    chapo: Schema.Attribute.Text;
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    module: Schema.Attribute.Enumeration<
      [
        'moteurReservation',
        'rechercheEvenement',
        'catalogueBureaux',
        'planDesLieux',
      ]
    > &
      Schema.Attribute.Required;
    surtitre: Schema.Attribute.String;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsSelectionEspaces extends Struct.ComponentSchema {
  collectionName: 'components_sections_selections_espaces';
  info: {
    description: 'Espaces choisis \u00E0 la main, avec un bouton facultatif.';
    displayName: 'S\u00E9lection d\u2019espaces';
    icon: 'house';
  };
  attributes: {
    espaces: Schema.Attribute.Relation<'oneToMany', 'api::espace.espace'>;
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    libelleBouton: Schema.Attribute.String;
    lien: Schema.Attribute.String;
  };
}

export interface SectionsSelectionLieux extends Struct.ComponentSchema {
  collectionName: 'components_sections_selections_lieux';
  info: {
    description: 'Lieux choisis \u00E0 la main.';
    displayName: 'S\u00E9lection de lieux';
    icon: 'pinMap';
  };
  attributes: {
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    lieux: Schema.Attribute.Relation<'oneToMany', 'api::lieu.lieu'>;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsTemoignages extends Struct.ComponentSchema {
  collectionName: 'components_sections_temoignages';
  info: {
    description: 'T\u00E9moignages de clients choisis dans la collection T\u00E9moignages.';
    displayName: 'T\u00E9moignages';
    icon: 'discuss';
  };
  attributes: {
    fond: Schema.Attribute.Enumeration<['clair', 'gris', 'sombre', 'accent']> &
      Schema.Attribute.DefaultTo<'clair'>;
    temoignages: Schema.Attribute.Relation<
      'oneToMany',
      'api::temoignage.temoignage'
    >;
    titre: Schema.Attribute.String;
  };
}

export interface SectionsTexteImage extends Struct.ComponentSchema {
  collectionName: 'components_sections_textes_images';
  info: {
    description: 'Un texte riche avec une image, et un bouton facultatif.';
    displayName: 'Texte et image';
    icon: 'layout';
  };
  attributes: {
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
    libelleBouton: Schema.Attribute.String;
    lien: Schema.Attribute.String;
    texte: Schema.Attribute.Blocks & Schema.Attribute.Required;
  };
}

export interface SeoDonneesStructurees extends Struct.ComponentSchema {
  collectionName: 'components_seo_donnees_structurees';
  info: {
    description: "Donn\u00E9es structur\u00E9es schema.org (JSON-LD) que le site ins\u00E8re dans la page. G\u00E9n\u00E9r\u00E9es \u00E0 chaque enregistrement tant que l'option est activ\u00E9e ; modifi\u00E9es \u00E0 la main, elles sont conserv\u00E9es.";
    displayName: 'Donn\u00E9es structur\u00E9es';
    icon: 'code';
  };
  attributes: {
    auto: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<true>;
    empreintes: Schema.Attribute.JSON & Schema.Attribute.Private;
    jsonLd: Schema.Attribute.JSON;
  };
}

export interface SeoGeo extends Struct.ComponentSchema {
  collectionName: 'components_seo_geos';
  info: {
    description: 'Contenu visible sur la page, r\u00E9dig\u00E9 pour \u00EAtre repris par les IA : r\u00E9ponse courte, points cl\u00E9s, FAQ, sources et date de mise \u00E0 jour.';
    displayName: 'GEO (moteurs IA)';
    icon: 'magic';
  };
  attributes: {
    dateMiseAJour: Schema.Attribute.Date;
    faq: Schema.Attribute.Component<'seo.question-reponse', true> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    pointsCles: Schema.Attribute.Component<'seo.point-cle', true> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    resume: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 500;
      }>;
    sources: Schema.Attribute.Component<'seo.source', true> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
  };
}

export interface SeoGeoLieu extends Struct.ComponentSchema {
  collectionName: 'components_seo_geo_lieux';
  info: {
    description: "Faits sur le lieu, r\u00E9dig\u00E9s pour \u00EAtre repris tels quels par les IA et les moteurs : le lieu en bref, quartier, points forts, FAQ et fiches du lieu sur d'autres sites. Alimente aussi les donn\u00E9es structur\u00E9es.";
    displayName: 'GEO du lieu (moteurs IA)';
    icon: 'earth';
  };
  attributes: {
    dateMiseAJour: Schema.Attribute.Date;
    enBref: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 500;
      }>;
    faq: Schema.Attribute.Component<'seo.question-reponse', true> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    pointsForts: Schema.Attribute.Component<'seo.point-fort', true> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    profils: Schema.Attribute.Component<'seo.profil', true> &
      Schema.Attribute.SetPluginOptions<{
        'urban-station': {
          copieDepuisUneAutreEntree: false;
        };
      }>;
    quartier: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
  };
}

export interface SeoPointCle extends Struct.ComponentSchema {
  collectionName: 'components_seo_point_cles';
  info: {
    description: 'Fait ou enseignement \u00E0 retenir, formul\u00E9 en une phrase.';
    displayName: 'Point cl\u00E9';
    icon: 'bulletList';
  };
  attributes: {
    texte: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SeoPointFort extends Struct.ComponentSchema {
  collectionName: 'components_seo_points_forts';
  info: {
    description: 'Ce qui distingue le lieu, en un titre court et quelques phrases factuelles.';
    displayName: 'Point fort';
    icon: 'star';
  };
  attributes: {
    texte: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 400;
      }>;
    titre: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 80;
      }>;
  };
}

export interface SeoProfil extends Struct.ComponentSchema {
  collectionName: 'components_seo_profils';
  info: {
    description: 'Fiche du lieu sur un autre site (Google Business Profile, LinkedIn, Instagram, plateforme de r\u00E9servation). Reprise dans les donn\u00E9es structur\u00E9es (sameAs).';
    displayName: 'Fiche externe';
    icon: 'globe';
  };
  attributes: {
    site: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 60;
      }>;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SeoQuestionReponse extends Struct.ComponentSchema {
  collectionName: 'components_seo_question_reponses';
  info: {
    description: 'Entr\u00E9e de FAQ, exploitable en donn\u00E9es structur\u00E9es FAQPage.';
    displayName: 'Question / r\u00E9ponse';
    icon: 'question';
  };
  attributes: {
    question: Schema.Attribute.String & Schema.Attribute.Required;
    reponse: Schema.Attribute.Text & Schema.Attribute.Required;
  };
}

export interface SeoSeo extends Struct.ComponentSchema {
  collectionName: 'components_seo_seos';
  info: {
    description: 'Titre et description affich\u00E9s dans les moteurs de recherche, et image de partage.';
    displayName: 'SEO';
    icon: 'search';
  };
  attributes: {
    imageAuto: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<true>;
    imagePartage: Schema.Attribute.Media<'images'>;
    metaDescription: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 160;
      }>;
    metaTitre: Schema.Attribute.String;
    titreAuto: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<true>;
  };
}

export interface SeoSource extends Struct.ComponentSchema {
  collectionName: 'components_seo_sources';
  info: {
    description: 'R\u00E9f\u00E9rence cit\u00E9e dans le contenu : \u00E9tude, chiffre officiel, article.';
    displayName: 'Source';
    icon: 'link';
  };
  attributes: {
    titre: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'acces.arret-bus': AccesArretBus;
      'acces.parking': AccesParking;
      'acces.station-velib': AccesStationVelib;
      'blocs.appel-a-l-action': BlocsAppelALAction;
      'blocs.citation': BlocsCitation;
      'blocs.galerie': BlocsGalerie;
      'blocs.image': BlocsImage;
      'blocs.texte-riche': BlocsTexteRiche;
      'blocs.video': BlocsVideo;
      'commun.adresse': CommunAdresse;
      'elements.argument': ElementsArgument;
      'elements.carte': ElementsCarte;
      'elements.chiffre': ElementsChiffre;
      'espace.capacite': EspaceCapacite;
      'sections.arguments': SectionsArguments;
      'sections.cartes': SectionsCartes;
      'sections.chiffres-cles': SectionsChiffresCles;
      'sections.formulaire': SectionsFormulaire;
      'sections.module': SectionsModule;
      'sections.selection-espaces': SectionsSelectionEspaces;
      'sections.selection-lieux': SectionsSelectionLieux;
      'sections.temoignages': SectionsTemoignages;
      'sections.texte-image': SectionsTexteImage;
      'seo.donnees-structurees': SeoDonneesStructurees;
      'seo.geo': SeoGeo;
      'seo.geo-lieu': SeoGeoLieu;
      'seo.point-cle': SeoPointCle;
      'seo.point-fort': SeoPointFort;
      'seo.profil': SeoProfil;
      'seo.question-reponse': SeoQuestionReponse;
      'seo.seo': SeoSeo;
      'seo.source': SeoSource;
    }
  }
}
