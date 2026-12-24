// Tous les services extérieurs sont ici. Aucun ne demande de compte, de clé ou de paiement.
// Un nouveau serveur doit aussi être autorisé dans la ligne « Content-Security-Policy » de index.html.
const OSM = '© contributeurs <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const ign = (couche, format) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal&TILEMATRIXSET=PM&LAYER=${couche}&FORMAT=image/${format}&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}`;

export const FONDS = [
  { id: 'plan', nom: 'Plan', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', zoomMax: 19, credit: OSM },
  { id: 'satellite', nom: 'Satellite', url: ign('ORTHOIMAGERY.ORTHOPHOTOS', 'jpeg'), zoomMax: 19, credit: '© <a href="https://www.ign.fr" target="_blank" rel="noopener">IGN</a>', note: 'Photos aériennes de la France.' },
  { id: 'rando', nom: 'Relief', url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', zoomMax: 17, credit: `${OSM}, SRTM · © <a href="https://opentopomap.org" target="_blank" rel="noopener">OpenTopoMap</a> (CC-BY-SA)`, note: 'Courbes de niveau et sentiers.' },
  { id: 'ign', nom: 'IGN', url: ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'png'), zoomMax: 19, credit: '© <a href="https://www.ign.fr" target="_blank" rel="noopener">IGN</a>', note: 'Plan détaillé de la France.' },
];
export const CREDIT_SENTIERS = '© <a href="https://waymarkedtrails.org" target="_blank" rel="noopener">Waymarked Trails</a> (CC-BY-SA)';
export const SENTIERS = [
  { id: 'hiking', nom: 'Rando', sport: 'rando' },
  { id: 'cycling', nom: 'Vélo', sport: 'velo' },
  { id: 'mtb', nom: 'VTT', sport: 'velo' },
];
// profil : réglage de BRouter. effortParMetre : km de plat qui fatiguent autant qu'un mètre de montée.
export const SPORTS_TRAJET = [
  { id: 'velo', nom: 'Vélo', vitesse: 18, effortParMetre: 0.02, distance: 20, min: 3, max: 120 },
  { id: 'course', nom: 'Course', vitesse: 9, effortParMetre: 0.01, distance: 6, min: 1, max: 42 },
  { id: 'rando', nom: 'Rando', vitesse: 4.5, effortParMetre: 0.01, distance: 10, min: 2, max: 40 },
  { id: 'marche', nom: 'Marche', vitesse: 4.8, effortParMetre: 0.01, distance: 4, min: 1, max: 25 },
];
export const PROFILS = {
  velo: [['trekking', 'Tranquille'], ['fastbike', 'Route'], ['gravel', 'Gravel'], ['mtb', 'VTT']],
  course: [['hiking-mountain', 'Chemins']], rando: [['hiking-mountain', 'Chemins']], marche: [['hiking-mountain', 'Chemins']],
};
