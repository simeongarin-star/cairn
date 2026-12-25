// Espèces proposées à la saisie. On peut aussi en écrire une autre.
export const ESPECES = ['Ablette', 'Anguille', 'Bar', 'Barbeau', 'Black-bass', 'Brème', 'Brochet', 'Carassin', 'Carpe', 'Chevesne', 'Daurade', 'Gardon', 'Goujon', 'Lieu', 'Maquereau', 'Ombre', 'Perche', 'Rotengle', 'Sandre', 'Silure', 'Tanche', 'Truite arc-en-ciel', 'Truite fario', 'Vandoise'];

export const EAUX = [['riviere', 'Rivière'], ['etang', 'Étang'], ['lac', 'Lac'], ['canal', 'Canal'], ['mer', 'Mer']];
export const ACCES = [['public', 'Avec la carte de pêche'], ['prive', 'Privé, accord du propriétaire'], ['interdit', 'Pêche interdite']];
export const CATEGORIES = [['1', '1re catégorie (truites)'], ['2', '2e catégorie']];

// Règles nationales, sans celles de chaque département. Sources : ecologie.gouv.fr et Code de l'environnement (R436-6 à R436-23).
export const REGLES = [
  'Heures : de 30 min avant le lever à 30 min après le coucher du soleil.',
  'Brochet : 50 cm minimum, souvent 60 cm selon le département.',
  '2e catégorie : 3 brochets, sandres et black-bass par jour en tout, dont 2 brochets au plus.',
];
// Combien on peut en garder par jour. Le département peut être plus strict (voir peche-locale.js).
export const LIMITES = [{ nom: 'Brochets, sandres et black-bass', especes: ['brochet', 'sandre', 'black-bass'], max: 3, dont: { nom: 'brochets', espece: 'brochet', max: 2 } }];
export const LIENS_PECHE = [
  ['Règlement de ton département', 'https://www.federationpeche.fr/'],
  ['Où pêcher (Géopêche)', 'https://www.geopeche.com/'],
  ['Prendre sa carte de pêche', 'https://www.cartedepeche.fr/'],
];

// Poissons visés, avec la température de l'eau où ils sont les plus actifs.
export const CIBLES = [
  { id: 'carnassier', nom: 'Carnassiers', min: 10, max: 22 },
  { id: 'truite', nom: 'Truite', min: 7, max: 16, tropChaud: 20 },
  { id: 'carpe', nom: 'Carpe, blancs', min: 14, max: 26 },
];
// Les poissons que l'on peut chercher sur la carte. codes : ceux de l'OFB. L'ordre compte : il est écrit dans app/donnees/poissons.json. Pour en ajouter un, le mettre à la fin (30 au plus), puis relancer outils/poissons.mjs.
export const RELEVES = [
  { id: 'truite', nom: 'Truite', codes: ['TRF'], cible: 'truite' }, { id: 'arc-en-ciel', nom: 'Truite arc-en-ciel', codes: ['TAC'], cible: 'truite' }, { id: 'ombre', nom: 'Ombre', codes: ['OBR'], cible: 'truite' },
  { id: 'brochet', nom: 'Brochet', codes: ['BRO', 'ESX', 'BRA'], cible: 'carnassier' }, { id: 'sandre', nom: 'Sandre', codes: ['SAN'], cible: 'carnassier' }, { id: 'perche', nom: 'Perche', codes: ['PER'], cible: 'carnassier' },
  { id: 'black-bass', nom: 'Black-bass', codes: ['BBG'], cible: 'carnassier' }, { id: 'silure', nom: 'Silure', codes: ['SIL'], cible: 'carnassier' },
  { id: 'carpe', nom: 'Carpe', codes: ['CCO', 'CMI', 'CCU'], cible: 'carpe' }, { id: 'tanche', nom: 'Tanche', codes: ['TAN'], cible: 'carpe' }, { id: 'gardon', nom: 'Gardon', codes: ['GAR'], cible: 'carpe' }, { id: 'rotengle', nom: 'Rotengle', codes: ['ROT'], cible: 'carpe' },
  { id: 'breme', nom: 'Brème', codes: ['BRE', 'BRB', 'BRX'], cible: 'carpe' }, { id: 'chevesne', nom: 'Chevesne', codes: ['CHE'], cible: 'carpe' }, { id: 'barbeau', nom: 'Barbeau', codes: ['BAF'], cible: 'carpe' }, { id: 'goujon', nom: 'Goujon', codes: ['GOU', 'GOX', 'GOL'], cible: 'carpe' },
  { id: 'ablette', nom: 'Ablette', codes: ['ABL'], cible: 'carpe' },
];
// Part de l'écart avec l'air que l'eau rattrape en un jour : une grande masse d'eau change lentement.
// Rivière : comparé à 9 séries de mesures publiques (Hub'Eau), environ 2 °C d'erreur en moyenne, plus de 5 °C au pire. Canal et étang : pas vérifié.
// Pas de lac ni de mer : trop profonds, le calcul donnait 3 °C pour le lac d'Annecy en décembre.
export const INERTIE = { riviere: 0.2, canal: 0.18, etang: 0.15 };

// Catégories 1 et 2 publiées par les services de l'État, seulement dans ces départements (data.gouv.fr, Licence Ouverte 2.0).
// boite : sud, ouest, nord, est. couches : [dossier, fiche, couche]. Pour ajouter un département, il suffit d'une ligne.
export const DEPARTEMENTS = [
  { nom: 'Alpes-de-Haute-Provence', annee: 2021, boite: [43.66, 5.49, 44.69, 7.0], couches: [['org_37948', 'dfafca78-352d-494a-8195-06dfb09f9ffa', 'N_CAT_PISCICOLE_L_004'], ['org_37948', '124d3d74-d6af-4311-a059-78d1c0ea4137', 'N_CAT_PISCICOLE_S_004']] },
  { nom: 'Hautes-Alpes', annee: 2026, boite: [44.15, 5.42, 45.15, 7.1], couches: [['org_37950', 'c204cb85-b411-4f01-99e5-c1d2a849cee9', 'N_CAT_PISCICOLE_L_005', 'Categorie']] },
  { nom: 'Ardennes', annee: 2017, boite: [49.22, 4.02, 50.18, 5.4], couches: [['org_37956', 'b0d05c55-a828-4982-96b7-673b0252d48e', 'N_CAT_PISCICOLE_L_008'], ['org_37956', '4a0ddf5a-e276-484a-bdd4-e43d325408b2', 'N_CAT_PISCICOLE_S_008']] },
  { nom: 'Bouches-du-Rhône', annee: 2025, boite: [43.15, 4.23, 43.94, 5.82], couches: [['org_37966', '44fcf8d2-bf45-44a9-894a-39ac65db4afe', 'N_CAT_PISCICOLE_L_013']] },
  { nom: 'Cantal', annee: 2016, boite: [44.61, 2.05, 45.49, 3.38], couches: [['org_37970', 'ded55483-37e9-41b0-abee-93e4afe4b173', 'N_CAT_PISCICOLE_L_015'], ['org_37970', '868701f3-028c-49ba-bdf4-f42d6a9fab7f', 'N_CAT_PISCICOLE_S_015']] },
  { nom: 'Cher', annee: 2013, boite: [46.41, 1.77, 47.64, 3.09], couches: [['org_37976', '50cadbbf-730c-427b-aa78-a4b682b385ad', 'N_CAT_PISCICOLE_L_018']] },
  { nom: 'Côte-d’Or', annee: 2018, boite: [46.86, 4.04, 48.05, 5.57], couches: [['org_37980', 'ece48ade-08b8-4abc-a1be-59020cd0be3f', 'N_CAT_PISCICOLE_L_021_1991'], ['org_37980', '2640b8bb-39a6-488e-983c-6b7c6b940b04', 'N_CAT_PISCICOLE_S_021_1991']] },
  { nom: 'Ille-et-Vilaine', annee: 2024, boite: [47.61, -2.52, 48.73, -0.95], couches: [['org_38012', '6084c5f1-bfdf-4d66-98e9-39ca42f8ec30', 'L_CAT_PISCICOLE_L_035']] },
  { nom: 'Loir-et-Cher', annee: 2026, boite: [47.16, 0.52, 48.14, 2.29], couches: [['org_38024', '91a62eee-79c6-4ed0-9964-bb6a336243c4', 'N_CAT_PISCICOLE_L_041']] },
  { nom: 'Orne', annee: 2024, boite: [48.14, -0.9, 48.99, 0.99], couches: [['org_38064', 'c6eabbbd-2602-42c4-a597-8dbd56c21685', 'l_tronc_cours_deau_piscicoles_l_061_2024', 'cat_pisci']] },
  { nom: 'Puy-de-Dôme', annee: 2025, boite: [45.28, 2.37, 46.26, 4.01], couches: [['org_38068', '4ba906db-160c-4cd4-8ad7-c0dd0dac9f39', 'n_cat_piscicole_l_063']] },
  { nom: 'Hautes-Pyrénées', annee: 2024, boite: [42.67, -0.35, 43.64, 0.65], couches: [['org_38072', 'b6cfba6f-6485-4add-9586-00bfd16d2292', 'N_CAT_PISCICOLE_L_065'], ['org_38072', 'a597e1a9-7281-4ac1-9106-8b4be4123bf6', 'N_CAT_PISCICOLE_S_065']] },
  { nom: 'Bas-Rhin', annee: 2015, boite: [48.12, 6.94, 49.08, 8.24], couches: [['org_38076', 'edc40169-16db-4069-a143-5e00bda064be', 'N_CAT_PISCICOLE_L_067']] },
  { nom: 'Yonne', annee: 2020, boite: [47.31, 2.84, 48.4, 4.34], couches: [['org_38118', '14cb3ef1-ea10-46bb-a772-639d9d587eca', 'N_CAT_PISCICOLE_L_089']] },
];
export const adresseCategorie = ([dossier, fiche]) => `https://ogc.geo-ide.developpement-durable.gouv.fr/wxs?map=/opt/data/stack/mapfiles/1.4/${dossier}/${fiche}.internet.map`;
// Demande au serveur de l'État de tracer la 1re et la 2e catégorie chacune dans sa couleur (sinon, tout est gris).
export const styleCategorie = ([, , couche, champ = 'CATEGORIE'], couleurs) => `<StyledLayerDescriptor version="1.0.0" xmlns="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc"><NamedLayer><Name>${couche}</Name><UserStyle><FeatureTypeStyle>${
  couleurs.map((couleur, i) => `<Rule><ogc:Filter><ogc:PropertyIsEqualTo><ogc:PropertyName>${champ}</ogc:PropertyName><ogc:Literal>${i + 1}</ogc:Literal></ogc:PropertyIsEqualTo></ogc:Filter><LineSymbolizer><Stroke><CssParameter name="stroke">${couleur}</CssParameter><CssParameter name="stroke-width">4</CssParameter></Stroke></LineSymbolizer></Rule>`).join('')
}</FeatureTypeStyle></UserStyle></NamedLayer></StyledLayerDescriptor>`;
export const CREDIT_CATEGORIES = 'Catégories : <a href="https://www.data.gouv.fr/datasets?q=categorie%20piscicole" target="_blank" rel="noopener">DDT, data.gouv.fr</a>';
