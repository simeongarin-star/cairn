// La carte (Leaflet). Une seule carte pour toute l'appli : elle passe d'un écran à l'autre sans se recharger.
import '../../vendor/leaflet/leaflet.js';
import { h } from './dom.js';
import { icone } from './icones.js';
import { FONDS, CREDIT_SENTIERS } from '../config/cartes.js';
import { DEPARTEMENTS, adresseCategorie, styleCategorie, CREDIT_CATEGORIES } from '../config/peche.js';
import { vueCarte, noterVueCarte, choixCarte, noterChoixCarte } from '../plateforme/preferences.js';

import { lireTuile } from '../plateforme/cartes-gardees.js';
import { ZOOMS } from '../logique/tuiles.js';

const L = globalThis.L;
// Le plan de l'IGN qui regarde d'abord dans le téléphone, puis sur internet.
const PlanGarde = L.TileLayer.extend({ createTile(coords, fini) {
  const img = document.createElement('img'), url = this.getTileUrl(coords);
  img.alt = '';
  lireTuile(url).then((image) => {
    const local = image && URL.createObjectURL(image), finir = (e) => { if (local) URL.revokeObjectURL(local); fini(e, img); };
    img.onload = () => finir(null); img.onerror = () => finir(new Error('carré absent'));
    img.src = local || url;
  });
  return img;
} });
let garde = null; // le zoom le plus précis gardé pour le trajet suivi, ou null
const toile = h('div', { class: 'toile' });
let map = null, fond = null, sentiers = null, surTap = null, surGlisse = null, surBouge = null, dernierCadre = null;
const groupes = new Map();

function ouvrir() {
  if (map) return;
  const v = vueCarte();
  map = L.map(toile, { zoomControl: false, minZoom: 3, maxZoom: 20, worldCopyJump: true }).setView([v.lat, v.lon], v.zoom);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);
  map.on('click', (e) => surTap?.([e.latlng.lat, e.latlng.wrap().lng]));
  map.on('dragstart', () => surGlisse?.());
  map.on('moveend', () => { const c = map.getCenter().wrap(); noterVueCarte({ lat: +c.lat.toFixed(5), lon: +c.lng.toFixed(5), zoom: map.getZoom() }); surBouge?.(); });
  globalThis.ResizeObserver && new ResizeObserver(() => map.invalidateSize({ animate: false })).observe(toile);
  appliquer();
}
function appliquer() {
  const c = choixCarte(), f = FONDS.find((x) => x.id === (garde ? 'ign' : c.fond)) ?? FONDS[0];
  fond?.remove();
  fond = garde ? new PlanGarde(f.url, { attribution: f.credit, maxNativeZoom: navigator.onLine === false ? garde : f.zoomMax, maxZoom: 20 }).addTo(map).bringToBack() : L.tileLayer(f.url, { attribution: f.credit, maxNativeZoom: f.zoomMax, maxZoom: 20, subdomains: 'abc' }).addTo(map).bringToBack();
  sentiers?.remove();
  sentiers = c.sentiers && !pourPecher ? L.tileLayer(`https://tile.waymarkedtrails.org/${c.sentiers}/{z}/{x}/{y}.png`, { attribution: CREDIT_SENTIERS, maxNativeZoom: 18, maxZoom: 20 }).addTo(map) : null;
}
// Pendant une sortie : prend la carte gardée du trajet, s'il y en a une.
export function prendreCarteGardee(zoom = null) { if (zoom === garde) return; garde = zoom && Math.min(zoom, ZOOMS.at(-1)); if (map) appliquer(); }
for (const e of ['online', 'offline']) addEventListener(e, () => { if (map && garde) appliquer(); });
export function changerFond(x) { noterChoixCarte({ ...choixCarte(), ...x }); if (map) appliquer(); }

// Passe du plan à la vue satellite, et retour.
export function boutonFond() {
  const satellite = () => choixCarte().fond === 'satellite';
  const b = h('button', { type: 'button', class: 'rond', 'aria-label': 'Vue satellite', 'aria-pressed': String(satellite()), onclick: () => { changerFond({ fond: satellite() ? 'plan' : 'satellite' }); b.setAttribute('aria-pressed', String(satellite())); } }, icone('calques'));
  return b;
}

// Les traits des catégories de pêche. Chaque département n'est demandé que si la carte le montre.
let categories = null;
// Sur la carte de pêche, pas de sentiers : leurs couleurs se confondraient avec celles des catégories.
let pourPecher = false;
function sansSentiers(oui) { if (oui !== pourPecher) { pourPecher = oui; appliquer(); } }
// Le serveur de l'État refuse trop de demandes à la fois : de grandes images, et jusqu'à quatre essais.
const reessayer = ({ tile }) => { const n = Number(tile.dataset.essai ?? 0) + 1; if (n < 5) { tile.dataset.essai = n; setTimeout(() => { tile.src = `${tile.src.replace(/&essai=\d$/, '')}&essai=${n}`; }, 300 + Math.random() * 900); } };
function montrerCategories(oui) {
  if (oui === Boolean(categories)) return; // déjà bon : on ne recharge pas les images
  categories?.remove();
  const css = getComputedStyle(document.documentElement), couleurs = ['course', 'basket'].map((x) => css.getPropertyValue(`--sport-${x}`).trim()); // 1re, 2e
  categories = oui ? L.layerGroup(DEPARTEMENTS.flatMap((d) => d.couches.map((c) => L.tileLayer.wms(adresseCategorie(c), { layers: c[2], SLD_BODY: styleCategorie(c, couleurs), format: 'image/png', transparent: true, version: '1.3.0', minZoom: 9, maxZoom: 20, bounds: [[d.boite[0], d.boite[1]], [d.boite[2], d.boite[3]]], attribution: CREDIT_CATEGORIES, tileSize: 512 }).on('tileerror', reessayer)))).addTo(map) : null;
}

// Renvoie la carte à placer dans l'écran, vidée des anciens dessins.
export function plan({ classe = '', auTap = null, auGlisse = null, auBouger = null, categories: avecCategories = false } = {}, ...dessus) {
  ouvrir();
  surTap = auTap; surGlisse = auGlisse; surBouge = auBouger;
  for (const g of groupes.values()) g.clearLayers();
  sansSentiers(avecCategories);
  montrerCategories(avecCategories);
  setTimeout(() => map.invalidateSize({ animate: false }));
  return h('div', { class: `plan ${classe}`, role: 'region', 'aria-label': 'Carte' }, toile, dessus);
}
function groupe(nom) {
  if (!groupes.has(nom)) groupes.set(nom, L.layerGroup().addTo(map));
  return groupes.get(nom);
}
export const effacer = (nom) => groupe(nom).clearLayers();

// segments : liste de listes de points. Un liseré clair rend le tracé lisible sur la photo satellite.
export function tracer(nom, segments, { classe = 'choisi', bord = true, auClic = null, titre = null } = {}) {
  const lignes = segments.map((s) => s.map((p) => [p[0], p[1]]));
  const g = groupe(nom);
  if (bord) L.polyline(lignes, { className: 'trace-bord', interactive: false }).addTo(g);
  const l = L.polyline(lignes, { className: `trace ${classe}`, interactive: Boolean(auClic) }).addTo(g);
  if (auClic) l.on('click', (e) => { L.DomEvent.stop(e); auClic(); });
  if (titre) l.bindTooltip(h('span', {}, titre)); // un élément, jamais du texte brut : Leaflet 1.9.4 le lirait comme du HTML
  return l;
}
export function repere(nom, point, { classe = '', texte = '', titre = '', photo = null, auClic = null } = {}) {
  const icon = L.divIcon({ className: `repere-carte ${classe}`, html: photo ? h('img', { src: photo, alt: '' }) : texte instanceof Element ? texte : String(texte).replace(/[<>&]/g, ''), iconSize: null });
  const m = L.marker([point[0], point[1]], { icon, title: titre, alt: titre, interactive: Boolean(auClic), keyboard: Boolean(auClic) }).addTo(groupe(nom));
  if (auClic) m.on('click', auClic);
  return m;
}
// Plusieurs endroits au même point : une bulle avec leur nombre, et autour la part de 1re et de 2e catégorie. La toucher rapproche la carte.
export function bulle(nom, g) {
  const rond = h('span', { class: 'bulle' }, h('span', {}, String(g.lieux.length)));
  rond.style.setProperty('--un', `${g.un * 100}%`); rond.style.setProperty('--deux', `${(g.un + g.deux) * 100}%`); rond.style.setProperty('--eau', `${(g.un + g.deux + g.eau) * 100}%`);
  const b = L.latLngBounds(g.lieux.map((l) => [l.lat, l.lon]));
  return repere(nom, [g.lat, g.lon], { classe: 'grappe', texte: rond, titre: `${g.lieux.length} endroits, touche pour zoomer`, auClic: () => { const z = map.getBoundsZoom(b, false, L.point(60, 60)); map.setView(b.getCenter(), Math.min(18, Math.max(z, map.getZoom() + 1)), { animate: false }); } });
}
export const enPixels = ({ lat, lon }) => { const p = map.project([lat, lon]); return [p.x, p.y]; };
export function maPosition(p) {
  const g = groupe('moi');
  g.clearLayers();
  if (!p) return;
  L.circle([p.lat, p.lon], { radius: p.precision, className: 'precision', interactive: false }).addTo(g);
  repere('moi', [p.lat, p.lon], { classe: 'moi', titre: 'Ma position' });
}
// cle : on ne recadre qu'une fois par trajet, pour ne pas déplacer la carte sous le doigt.
export function cadrer(points, cle = null) {
  if (!points.length || (cle && cle === dernierCadre)) return;
  dernierCadre = cle;
  const limites = L.latLngBounds(points.map((p) => [p[0], p[1]]));
  setTimeout(() => { map.invalidateSize({ animate: false }); map.fitBounds(limites, { paddingTopLeft: [28, map.getSize().y > 260 && toile.closest('.plein') ? 84 : 28], paddingBottomRight: [toile.closest('.plein') ? 64 : 28, 28], maxZoom: 16, animate: false }); });
}
export function centrer(point, zoom = null) {
  setTimeout(() => { map.invalidateSize({ animate: false }); map.setView([point[0], point[1]], zoom ?? map.getZoom(), { animate: false }); });
}
// Ramène un point dans la partie visible, si le panneau l'a recouvert.
export function montrer(point) { setTimeout(() => { map.invalidateSize({ animate: false }); map.panInside([point[0], point[1]], { paddingTopLeft: [40, 40], paddingBottomRight: [70, 80], animate: false }); }); }
export const metresParPixel = () => 40075017 * Math.cos((map.getCenter().lat * Math.PI) / 180) / 2 ** (map.getZoom() + 8);
export const zoomActuel = () => map.getZoom();
export const centre = () => { const c = map.getCenter().wrap(); return [c.lat, c.lng]; };
export const limites = () => { const b = map.getBounds(); return [[b.getSouth(), b.getWest()], [b.getNorth(), b.getEast()]]; };
