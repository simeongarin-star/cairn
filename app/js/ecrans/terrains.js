// Les terrains de basket : où je joue, quand et avec qui. Rien de tout ça ne quitte le téléphone.
import { h } from '../interface/dom.js';
import { panneau } from '../interface/panneau.js';
import { champ, choix, montrerErreurs } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { occuper } from '../interface/boutons.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte, pluriel, resumeActivite, nomActivite } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, enregistrerTerrain, supprimerTerrain, nouvelId } from '../donnees/magasin.js';
import { reseau } from '../donnees/amis.js';
import { parties, coequipiers, habitudes, resumeHabitudes, lireNoms } from '../logique/terrains.js';
import { trierRecentes } from '../logique/journal.js';
import { positionActuelle, accordPosition } from '../plateforme/position.js';
import { terrainsAutour } from '../plateforme/reseau.js';

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const adresse = (id) => `#/terrain/${encodeURIComponent(id)}`;
const pareil = (a, b) => a.toLocaleLowerCase('fr') === b.toLocaleLowerCase('fr');
export const nomTerrain = (id) => etat.terrains.find((t) => t.id === id)?.nom;

// Les deux champs « où » et « avec qui », communs aux matchs, aux séances de shoot et au basket noté à la main.
export function champsBasket({ terrain = '', avec = '' }, surChange = () => {}) {
  const ou = choix([['', 'Pas précisé'], ...etat.terrains.map((t) => [t.id, t.nom])], nomTerrain(terrain) ? terrain : '', { onchange: () => surChange({ terrain: ou.value }) });
  const texte = h('input', { type: 'text', maxlength: 400, autocomplete: 'off', value: avec, placeholder: 'Léo, Inès', oninput: () => marquer(), onchange: () => surChange({ avec: texte.value }) });
  const connus = lireNoms([...reseau.amis.map((a) => a.pseudo), ...coequipiers(etat.activites).map((x) => x.nom)].join(',')).slice(0, 12);
  const boutons = connus.map((nom) => h('button', { type: 'button', class: 'puce', onclick: () => {
    const noms = lireNoms(texte.value), deja = noms.some((n) => pareil(n, nom));
    texte.value = (deja ? noms.filter((n) => !pareil(n, nom)) : [...noms, nom]).join(', ');
    marquer(); surChange({ avec: texte.value });
  } }, nom));
  const marquer = () => { const noms = lireNoms(texte.value); boutons.forEach((b, i) => b.setAttribute('aria-pressed', String(noms.some((n) => pareil(n, connus[i]))))); };
  marquer();
  const bloc = h('div', {}), ajouter = h('button', { type: 'button', class: 'lien', id: 'ajouter-terrain', onclick: () => {
    ajouter.hidden = true;
    const fermer = () => { bloc.replaceChildren(); ajouter.hidden = false; };
    bloc.replaceChildren(terrainIci((t) => { ou.append(h('option', { value: t.id }, t.nom)); ou.value = t.id; surChange({ terrain: t.id }); fermer(); }, fermer));
  } }, 'Ajouter un terrain');
  return h('div', {}, champ('Terrain', ou, { id: 'terrain-basket' }), ajouter, bloc, champ('Avec qui', texte, { id: 'avec-qui', aide: 'Facultatif. Sépare les prénoms par une virgule.' }),
    boutons.length > 0 && h('div', { class: 'puces-noms', role: 'group', 'aria-label': 'Personnes déjà notées' }, boutons));
}
export const detailsBasket = (terrain, avec) => { const noms = lireNoms(avec); return { terrain: terrain || undefined, avec: noms.length ? noms : undefined }; };

const barres = (lignes) => { const max = Math.max(1, ...lignes.map(([, n]) => n)); return h('ul', { class: 'barres' }, lignes.map(([nom, n]) => h('li', {}, h('span', {}, nom), h('span', { class: 'piste-pleine' }, h('span', { class: n ? 'barre' : null, largeur: `${(100 * n) / max}%` })), h('span', { class: 'valeur' }, n)))); };
export const carteHabitudes = (liste) => liste.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Quand et avec qui'), habitudesDe(liste));
export function habitudesDe(liste) {
  if (!liste.length) return null;
  const x = habitudes(liste), gens = coequipiers(liste).slice(0, 8);
  return h('div', { class: 'pile' },
    h('p', { class: 'fort' }, resumeHabitudes(x, JOURS) ?? `${pluriel(x.nombre, 'séance')} : encore ${3 - x.nombre} pour voir tes habitudes`),
    barres(JOURS.map((j, i) => [j, x.jours[i]])),
    h('h3', {}, 'Heure d’arrivée'), barres(x.heures.map((c) => [c.nom, c.nombre]).filter(([, n]) => n)),
    gens.length > 0 && [h('h3', {}, 'Avec qui'), h('ul', { class: 'liste' }, gens.map((g) => {
      const ami = reseau.amis.find((a) => pareil(a.pseudo, g.nom)), corps = [h('span', { class: 'pousse fort' }, g.nom), h('span', { class: 'valeur' }, `${g.nombre} fois`)];
      return h('li', {}, ami ? h('a', { class: 'ligne', href: `#/ami/${encodeURIComponent(ami.id)}` }, corps, icone('droite')) : h('div', { class: 'ligne' }, corps));
    }))]);
}

const boutonPosition = () => h('button', { type: 'button', class: 'rond', 'aria-label': 'Aller à ma position', onclick: async () => {
  try { const p = await positionActuelle(); carte.maPosition(p); carte.centrer([p.lat, p.lon], 14); } catch (e) { message(e.message); }
} }, icone('position'));
const viser = { auTap: (p) => carte.centrer(p) }, viseur = () => h('span', { class: 'viseur', 'aria-hidden': 'true' }); // toucher la carte suffit
const auCentre = () => { const [lat, lon] = carte.centre().map((x) => Math.round(x * 1e5) / 1e5); return { lat, lon }; };
// Ajoute un terrain sans quitter la séance qu'on est en train de noter.
function terrainIci(surAjout, fermer) {
  const nom = h('input', { type: 'text', maxlength: 60, autocomplete: 'off', onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); valider.click(); } } });
  const valider = h('button', { type: 'button', class: 'bouton', onclick: () => occuper(valider, async () => {
    if (montrerErreurs(bloc, nom.value.trim() ? {} : { 'nouveau-terrain': 'Donne un nom à ce terrain.' })) return;
    const t = { id: nouvelId(), nom: nom.value.trim(), notes: '', ...auCentre() };
    await enregistrerTerrain(t, { silencieux: true });
    surAjout(t);
    message('Terrain ajouté.');
  }) }, 'Ajouter ce terrain');
  const bloc = h('div', { class: 'encadre pile', id: 'bloc-terrain' }, champ('Nom du terrain', nom, { id: 'nouveau-terrain' }),
    h('p', { class: 'discret' }, 'Touche la carte là où il est. Si tu y es, touche le bouton de position.'),
    carte.plan({ classe: 'plan-moyen', ...viser }, viseur(), h('div', { class: 'carte-boutons bas' }, carte.boutonFond(), boutonPosition())),
    valider, h('button', { type: 'button', class: 'lien', onclick: fermer }, 'Annuler'));
  accordPosition().then(async (x) => { if (x !== 'granted') return; const p = await positionActuelle(); if (bloc.isConnected) { carte.maPosition(p); carte.centrer([p.lat, p.lon], 17); } }).catch(() => {}); // sans position, on place à la main
  return bloc;
}
const poserTerrains = (aller) => etat.terrains.forEach((t) => carte.repere('spots', [t.lat, t.lon], { classe: 'spot', titre: t.nom, auClic: () => aller(adresse(t.id)) }));

const vue = { trouves: null, choisi: null };
export function ecranTerrains({ aller, rafraichir }) {
  const zone = carte.plan({}, h('div', { class: 'carte-boutons bas' }, carte.boutonFond(), boutonPosition()));
  poserTerrains(aller);
  const garde = (x) => etat.terrains.find((t) => t.source === x.cle);
  const choisir = (x) => { vue.choisi = x.cle; carte.centrer([x.lat, x.lon], 16); rafraichir(); };
  for (const x of vue.trouves ?? []) if (!garde(x)) carte.repere('spots', [x.lat, x.lon], { classe: x.cle === vue.choisi ? 'arrivee' : '', titre: x.nom, auClic: () => choisir(x) });
  const chercher = h('button', { type: 'button', class: 'bouton', id: 'chercher-terrains', onclick: () => occuper(chercher, async () => {
    if (carte.zoomActuel() < 11) { message('Zoome un peu plus : la zone est trop grande.'); return; }
    chercher.textContent = 'Je cherche…';
    try { Object.assign(vue, { trouves: await terrainsAutour(...carte.limites()), choisi: null }); } catch (e) { message(e.message); } finally { chercher.textContent = 'Chercher dans cette zone'; }
    if (location.hash === '#/basket/terrains') rafraichir();
  }) }, 'Chercher dans cette zone');
  const infos = (x) => [x.ville, x.nombre > 1 && `${x.nombre} terrains`, x.sol, x.libre && 'accès libre', x.eclaire && 'éclairé', x.couvert && 'couvert'].filter(Boolean).join(' · ');
  const x = vue.trouves?.find((t) => t.cle === vue.choisi);
  return { titre: 'Terrains', plein: true, contenu: [zone, panneau('Terrains',
    h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: '#/basket', 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, 'Terrains de basket')),
    x && h('div', { class: 'encadre' }, h('p', { class: 'fort' }, x.nom), h('p', { class: 'discret' }, infos(x)),
      garde(x) ? h('a', { class: 'bouton secondaire', href: adresse(garde(x).id) }, 'Voir ma fiche')
        : h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => { await enregistrerTerrain({ nom: x.nom, lat: x.lat, lon: x.lon, notes: '', source: x.cle }); message('Terrain gardé.'); }) }, 'Garder ce terrain')),
    chercher,
    vue.trouves && !vue.trouves.length && h('p', { class: 'discret' }, 'Aucun terrain connu ici. Déplace la carte, ou ajoute-le toi-même.'),
    vue.trouves?.length > 0 && h('ul', { class: 'liste' }, vue.trouves.map((t) => h('li', {}, h('button', { type: 'button', class: 'ligne', onclick: () => choisir(t) }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, t.nom), h('span', { class: 'discret' }, infos(t))), icone('droite'))))),
    h('a', { class: 'bouton secondaire', href: '#/terrain/nouveau' }, 'Ajouter un terrain à la main'),
    h('p', { class: 'discret' }, 'Terrains : ', h('a', { class: 'lien-texte', href: 'https://equipements.sports.gouv.fr', target: '_blank', rel: 'noopener' }, 'ministère des Sports, Data ES'), '. La liste peut être incomplète. Vérifie sur place.'))] };
}

export function ecranTerrain({ id, aller }) {
  const t = etat.terrains.find((x) => x.id === id);
  if (!t) return null;
  const liste = trierRecentes(parties(etat.activites, id)), zone = carte.plan({ classe: 'plan-moyen' }, h('div', { class: 'carte-boutons bas' }, carte.boutonFond()));
  poserTerrains(aller);
  carte.centrer([t.lat, t.lon], 16);
  return { titre: t.nom, retour: '#/basket', contenu: [zone,
    t.notes && h('section', { class: 'carte' }, h('p', { class: 'texte-libre' }, t.notes)),
    carteHabitudes(liste) || h('section', { class: 'carte' }, h('p', {}, 'Choisis ce terrain en notant un match : tes habitudes s’afficheront ici.')),
    liste.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières séances'), h('ul', { class: 'liste' }, liste.slice(0, 8).map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, `${dateCourte(a.debut)}, ${Number(a.debut.slice(11, 13))} h ${a.debut.slice(14, 16)}`), h('span', { class: 'discret' }, [nomActivite(a), a.avec?.join(', ') || resumeActivite(a)].join(' · '))), icone('droite')))))),
    h('a', { class: 'bouton secondaire', href: `${adresse(id)}/modifier` }, 'Modifier le terrain')] };
}

export function ecranTerrainModifier({ id, aller }) {
  const nouveau = id === 'nouveau', t = nouveau ? { nom: '' } : etat.terrains.find((x) => x.id === id);
  if (!t) return null;
  const idFinal = t.id ?? nouvelId();
  const zone = carte.plan(viser, viseur(), h('div', { class: 'carte-boutons bas' }, carte.boutonFond(), boutonPosition()));
  if (!nouveau) carte.centrer([t.lat, t.lon], 17);
  const formulaire = h('form', { class: 'panneau', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), nom = v['terrain-nom'].trim();
    if (montrerErreurs(formulaire, nom ? {} : { 'terrain-nom': 'Donne un nom à ce terrain.' })) return;
    await essayer(async () => { await enregistrerTerrain({ ...t, id: idFinal, nom, notes: v['terrain-notes'].trim(), ...auCentre() }); aller(adresse(idFinal)); message('Terrain enregistré.'); });
  } }, h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: nouveau ? '#/basket/terrains' : adresse(id), 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, nouveau ? 'Nouveau terrain' : t.nom)),
    h('p', { class: 'discret' }, 'Touche la carte là où est le terrain : le cercle s’y place.'),
    champ('Nom', h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: t.nom }), { id: 'terrain-nom' }),
    champ('Notes', h('textarea', { rows: 2, maxlength: 500, value: t.notes ?? '' }), { id: 'terrain-notes', aide: 'Facultatif. État des paniers, éclairage, jours où il y a du monde.' }),
    h('button', { class: 'bouton colle' }, 'Enregistrer'),
    !nouveau && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => { const annuler = await supprimerTerrain(t.id); aller('#/basket'); message('Terrain supprimé. Tes séances restent.', 'Annuler', annuler); }) }, 'Supprimer'));
  return { titre: nouveau ? 'Nouveau terrain' : t.nom, plein: true, sansOnglets: true, contenu: [zone, formulaire] };
}
