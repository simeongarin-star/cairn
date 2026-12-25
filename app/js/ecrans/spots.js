// Les spots de pêche : la fiche, le formulaire et la carte de pêche. Un spot ne quitte jamais le téléphone.
import { h } from '../interface/dom.js';
import { champ, choix, montrerErreurs } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { occuper } from '../interface/boutons.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte, pluriel } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, enregistrerSpot, supprimerSpot, nouvelId } from '../donnees/magasin.js';
import { EAUX, ACCES, CATEGORIES, REGLES, LIENS_PECHE } from '../config/peche.js';
import { bilanSpot, ouverture } from '../logique/peche.js';
import { jourLocal } from '../logique/dates.js';
import { positionActuelle } from '../plateforme/position.js';
import { eauIci } from '../plateforme/reseau.js';
import { galerie } from './carnet.js';
import { blocMateriel } from './materiel.js';

const nomDe = (liste, id) => liste.find(([x]) => x === id)?.[1];
const adresseSpot = (id) => `#/spot/${encodeURIComponent(id)}`;
let propose = null; // ce que la carte de pêche a trouvé, pour remplir un nouveau spot
export const proposerSpot = (x) => { propose = x; };

// Chaque spot sur la carte, avec la photo de sa plus belle prise s'il y en a une.
export function poserSpots(aller) {
  for (const s of etat.spots) {
    const belle = bilanSpot(etat.activites, s.id).belles.find((p) => p.photo);
    carte.repere('spots', [s.lat, s.lon], { classe: belle ? 'spot avec-photo' : 'spot', photo: belle?.photo, titre: s.nom, auClic: () => aller(adresseSpot(s.id)) });
  }
}
export function textesOuverture(categorie) {
  const o = ouverture(categorie, jourLocal()), f = o.fermetureBrochet;
  return [
    categorie === '1' ? (o.ouvert ? `Ouverte jusqu’au ${dateCourte(o.prochaine.fin)}.` : `Fermée. Ouverture le ${dateCourte(o.prochaine.debut)}.`) : 'Ouverte toute l’année.',
    o.brochet ? (categorie === '2' && `Brochet : fermé du ${dateCourte(f.debut)} au ${dateCourte(f.fin)}.`) : `Brochet : fermé jusqu’au ${dateCourte(f.fin)}.`,
  ].filter(Boolean);
}
export const liens = () => h('ul', { class: 'liste' }, LIENS_PECHE.map(([nom, url]) => h('li', {}, h('a', { class: 'ligne', href: url, target: '_blank', rel: 'noopener' }, h('span', { class: 'pousse' }, nom), icone('droite')))));

export function ecranRegles() {
  return { titre: 'Règles de pêche', retour: '#/peche', contenu: [
    ...CATEGORIES.map(([id, nom]) => h('section', { class: 'carte' }, h('h2', {}, nom), blocMateriel(id), textesOuverture(id).slice(1).map((t) => h('p', { class: 'discret' }, t)))),
    h('section', { class: 'carte' }, h('h2', {}, 'Partout en eau douce'), h('ul', { class: 'puces' }, REGLES.map((r) => h('li', {}, r)))),
    h('section', { class: 'carte' }, h('h2', {}, 'Vérifie chez toi'), h('p', {}, 'Ces règles sont nationales. Ton département peut être plus strict, et c’est lui qui a raison.'), liens())] };
}

export function ecranSpot({ id, aller }) {
  const s = etat.spots.find((x) => x.id === id);
  if (!s) return null;
  const b = bilanSpot(etat.activites, id), zone = carte.plan({ classe: 'plan-moyen' }, h('div', { class: 'carte-boutons bas' }, carte.boutonFond()));
  poserSpots(aller);
  carte.centrer([s.lat, s.lon], 15);
  const infos = [nomDe(EAUX, s.eau), nomDe(CATEGORIES, s.categorie), nomDe(ACCES, s.acces)].filter(Boolean);
  return { titre: s.nom, retour: '#/peche', contenu: [zone,
    h('a', { class: 'bouton', href: `#/peche/meteo/${encodeURIComponent(id)}` }, 'C’est bon pour pêcher ?'),
    (infos.length > 0 || s.notes) && h('section', { class: 'carte' }, infos.length > 0 && h('p', { class: 'fort' }, infos.join(' · ')), s.notes && h('p', { class: 'texte-libre' }, s.notes),
      s.acces === 'prive' ? h('p', { class: 'discret' }, 'Dans un étang privé, demande les règles au propriétaire.') : s.categorie && s.acces !== 'interdit' && [blocMateriel(s.categorie, s.eau === 'etang'), h('a', { class: 'lien', href: '#/peche/regles' }, 'Dates nationales : voir les règles')]),
    h('section', { class: 'carte' }, h('h2', {}, 'Plus belles prises ici'), h('p', { class: 'discret' }, b.sorties ? `${pluriel(b.sorties, 'sortie')} · ${pluriel(b.prises, 'prise')}` : 'Aucune sortie notée ici. Choisis ce spot dans ta prochaine sortie.'),
      b.belles.length > 0 && galerie(b.belles)),
    h('a', { class: 'bouton secondaire', href: `${adresseSpot(id)}/modifier` }, 'Modifier le spot')] };
}

export const boutonPosition = (zoom = 17) => h('button', { type: 'button', class: 'rond', 'aria-label': 'Aller à ma position', onclick: async () => {
  try { const p = await positionActuelle(); carte.maPosition(p); carte.centrer([p.lat, p.lon], zoom); } catch (e) { message(e.message); }
} }, icone('position'));

export function ecranSpotModifier({ id, aller }) {
  const nouveau = id === 'nouveau', s = nouveau ? { nom: '', ...propose } : etat.spots.find((x) => x.id === id);
  if (!s) return null;
  const idFinal = s.id ?? nouvelId(), retour = nouveau ? '#/peche' : adresseSpot(id);
  const zone = carte.plan({}, h('span', { class: 'viseur', 'aria-hidden': 'true' }), h('div', { class: 'carte-boutons bas' }, carte.boutonFond(), boutonPosition()));
  if (s.lat !== undefined) carte.centrer([s.lat, s.lon], Math.max(15, carte.zoomActuel()));
  const nom = h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: s.nom });
  let trouve = {}; // le département et le nom de l'eau : ils servent à vérifier la taille des poissons
  const eau = choix([['', 'Je ne sais pas'], ...EAUX], s.eau), acces = choix([['', 'Je ne sais pas'], ...ACCES], s.acces), categorie = choix([['', 'Je ne sais pas'], ...CATEGORIES], s.categorie);
  const reconnaitre = h('button', { type: 'button', class: 'bouton secondaire', onclick: () => occuper(reconnaitre, async () => {
    try {
      const r = await eauIci(carte.centre());
      if (!r) { message('Pas d’eau connue ici. Mets le cercle pile sur l’eau.'); return; }
      eau.value = r.eau;
      trouve = { departement: r.departement ?? undefined, cours: r.nom ?? undefined };
      if (r.categorie) categorie.value = r.categorie;
      if (!nom.value.trim() && r.nom) nom.value = r.nom;
      message(`${r.nom ?? nomDe(EAUX, r.eau)}${r.categorie ? `, ${nomDe(CATEGORIES, r.categorie)}` : ' : catégorie pas publiée ici'}.`);
    } catch (e) { message(e.message); }
  }) }, 'Reconnaître l’eau sous le cercle');
  const formulaire = h('form', { class: 'panneau', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), nomFinal = v['spot-nom'].trim();
    if (montrerErreurs(formulaire, nomFinal ? {} : { 'spot-nom': 'Donne un nom à ce spot.' })) return;
    const [lat, lon] = carte.centre().map((x) => Math.round(x * 1e5) / 1e5), { eau: _e, acces: _a, categorie: _c, ...reste } = s;
    await essayer(async () => {
      await enregistrerSpot({ ...reste, ...trouve, id: idFinal, nom: nomFinal, notes: v['spot-notes'].trim(), lat, lon, ...(v['spot-eau'] && { eau: v['spot-eau'] }), ...(v['spot-acces'] && { acces: v['spot-acces'] }), ...(v['spot-categorie'] && v['spot-eau'] !== 'mer' && { categorie: v['spot-categorie'] }) });
      propose = null;
      aller(adresseSpot(idFinal)); message('Spot enregistré sur ton téléphone.');
    });
  } }, h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: retour, 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, nouveau ? 'Nouveau spot' : s.nom)),
    h('p', { class: 'discret' }, 'Déplace la carte pour mettre le cercle sur ton spot.'),
    reconnaitre, h('p', { class: 'discret' }, 'Ce bouton envoie l’endroit du cercle à l’IGN et aux services de l’État, sans ton nom.'),
    champ('Nom', nom, { id: 'spot-nom' }), champ('Type d’eau', eau, { id: 'spot-eau' }), champ('Accès', acces, { id: 'spot-acces' }), champ('Catégorie', categorie, { id: 'spot-categorie' }),
    champ('Notes', h('textarea', { rows: 2, maxlength: 500, value: s.notes ?? '' }), { id: 'spot-notes', aide: 'Facultatif. Le règlement du lieu, par exemple.' }),
    h('button', { class: 'bouton' }, 'Enregistrer'),
    !nouveau && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => { const annuler = await supprimerSpot(s.id); aller('#/peche'); message('Spot supprimé.', 'Annuler', annuler); }) }, 'Supprimer'));
  return { titre: nouveau ? 'Nouveau spot' : s.nom, plein: true, sansOnglets: true, contenu: [zone, formulaire] };
}
