// La carte de pêche : touche l'eau pour savoir ce que c'est et avec quoi tu peux y pêcher. Les étangs proches s'affichent tout seuls.
import { h } from '../interface/dom.js';
import { panneau } from '../interface/panneau.js';
import { segments } from '../interface/champs.js';
import { recherche } from '../interface/recherche.js';
import { icone } from '../interface/icones.js';
import { pluriel } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { DEPARTEMENTS, EAUX, CATEGORIES } from '../config/peche.js';
import { REGLES_LOCALES } from '../config/peche-locale.js';
import { siteFederation } from '../config/federations.js';
import { reglesIci } from '../logique/peche.js';
import { eauIci, communeIci, poissonsIci, sitesPeche } from '../plateforme/reseau.js';
import { blocMateriel } from './materiel.js';
import { boutonPosition, liens, poserSpots, proposerSpot } from './spots.js';

const nomDe = (liste, id) => liste.find(([x]) => x === id)?.[1];
// poissons : null = pas demandé, 'cherche', 'rien', ou la liste. sites : null = pas encore cherché.
const vue = { point: null, eau: null, site: null, etat: '', poissons: null, essai: null, sites: null, cherche: false, montres: 8, lieu: '' };
const ici = () => location.hash === '#/peche/carte';

function blocPoissons() {
  const p = vue.poissons;
  if (p === 'cherche') return h('p', { class: 'attente', role: 'status' }, 'Je cherche les poissons recensés…');
  if (!p || p === 'rien') return p && h('p', { class: 'discret' }, 'Aucun inventaire de poissons à moins de 10 km.');
  return h('details', { class: 'consignes' }, h('summary', {}, `Poissons du coin (${p.especes.length})`),
    h('p', {}, `${p.especes.slice(0, 12).join(', ')}${p.especes.length > 12 ? ` et ${p.especes.length - 12} autres` : ''}.`),
    h('p', { class: 'discret' }, `Inventaires de l’État dans les cours d’eau à moins de 10 km (${p.de === p.a ? p.a : `${p.de} à ${p.a}`}, Hub’Eau). Pas forcément pile ici, et certaines espèces sont protégées.`));
}
const endroits = (titre, liste, ouvert = false) => liste.length > 0 && h('details', { class: 'consignes', open: ouvert }, h('summary', {}, titre),
  h('ul', { class: 'puces' }, liste.map(([ou, quoi]) => h('li', {}, ou, quoi && h('span', { class: 'discret bloc' }, quoi)))));

function fiche(r, { aller, rafraichir, chercher }) {
  const locales = r.eau === 'mer' ? null : reglesIci(REGLES_LOCALES[r.departement], r, vue.site), etang = r.eau === 'etang', nom = vue.site?.nom ?? r.nom ?? 'Sans nom connu';
  const connue = r.categorie ?? locales?.categorieEtang ?? null, categorie = connue ?? vue.essai ?? (etang ? '2' : null), federation = siteFederation(r.departement);
  return h('div', { class: 'fiche-eau' },
    h('div', {}, h('h3', { class: 'nom-eau' }, nom),
      h('p', { class: 'discret' }, [nomDe(EAUX, r.eau), r.temporaire && 'à sec une partie de l’année', connue && nomDe(CATEGORIES, connue), vue.site?.ville || r.commune].filter(Boolean).join(' · '))),
    vue.site && h('p', { class: 'discret' }, `Recensé comme site de pêche par le ministère des Sports${vue.site.libre ? ', accès libre' : ''}. Demande à l’association locale quelle carte il faut.`),
    locales?.etang && h('p', {}, locales.etang),
    etang && h('p', {}, 'Dans un étang, c’est le règlement du lieu qui décide : lis le panneau à l’entrée. S’il est privé, il faut l’accord du propriétaire.'),
    locales?.perimees && h('p', { class: 'encadre fort', role: 'status' }, `Attention : ces règles du département sont celles de ${locales.annee}. Elles ont pu changer. Vérifie sur le règlement officiel avant de pêcher.`),
    locales?.annonce && h('details', { class: 'consignes', open: true }, h('summary', {}, `Nouveau en ${locales.annonce.annee}`), h('ul', { class: 'puces' }, locales.annonce.points.map((x) => h('li', {}, x))),
      h('p', { class: 'discret' }, 'Source : ', h('a', { class: 'lien-texte', href: locales.annonce.site, target: '_blank', rel: 'noopener' }, `le guide ${locales.annonce.annee} de la fédération`), '. Les dates et les tailles y sont au dos de la carte papier.')),
    r.eau !== 'mer' && [
      !connue && [r.muet && h('button', { type: 'button', class: 'bouton secondaire', onclick: () => chercher(vue.point, vue.site) }, 'Redemander la catégorie'), h('p', {}, etang ? 'Voici les règles nationales, pour te repérer :' : r.muet ? 'Le service de l’État n’a pas répondu. Redemande, ou choisis la catégorie si tu la connais :' : 'L’État ne publie pas la catégorie de cette eau. Elle est sur le site de ton département. Choisis-la pour voir le matériel permis :'),
        segments('Catégorie', [['1', '1re (truites)'], ['2', '2e']], categorie, (x) => { vue.essai = x; rafraichir(); })],
      categorie && blocMateriel(categorie, etang),
      locales && [endroits(`Pêche interdite : ${pluriel(locales.reserves.length, 'endroit')}`, locales.reserves, true), endroits(`Parcours « sans tuer » : ${locales.sansTuer.length}`, locales.sansTuer), endroits('Bon à savoir', locales.aSavoir),
        h('details', { class: 'consignes' }, h('summary', {}, 'Tailles et nombre de poissons'), h('ul', { class: 'puces' }, [...locales.tailles, ...locales.quotas].map((x) => h('li', {}, x))), h('p', { class: 'discret' }, 'En dessous de la taille, tu remets le poisson à l’eau.')),
        h('p', { class: 'discret' }, `Règles ${locales.annee} du département (${locales.nom}). Elles changent chaque année.`)],
      blocPoissons(),
      federation && h('a', { class: 'bouton secondaire', href: locales?.site ?? federation, target: '_blank', rel: 'noopener' }, 'Voir le règlement officiel'),
      r.categorie && h('p', { class: 'discret' }, `Catégorie publiée par l’État (${r.source.nom}, ${r.source.annee}).`)],
    h('button', { type: 'button', class: 'bouton', onclick: () => { proposerSpot({ lat: vue.point[0], lon: vue.point[1], nom: vue.site?.nom ?? r.nom ?? '', eau: r.eau, ...(connue && { categorie: connue }), ...(r.departement && { departement: r.departement }), ...(r.nom && { cours: r.nom }) }); aller('#/spot/nouveau'); } }, 'Créer un spot ici'),
    h('button', { type: 'button', class: 'lien', onclick: () => { Object.assign(vue, { point: null, eau: null, site: null, etat: '' }); rafraichir(); } }, 'Fermer la fiche'));
}

export function ecranCartePeche({ aller, rafraichir }) {
  const redessiner = () => { if (ici()) rafraichir(); };
  const chercher = async (point, site = null) => {
    Object.assign(vue, { point, site, eau: null, poissons: null, essai: null, etat: 'Je regarde quelle eau c’est…' });
    rafraichir();
    let r = null, texte = '';
    try {
      r = await eauIci(point, site ? 150 : Math.min(250, Math.max(60, carte.metresParPixel() * 18))); // la largeur d'un doigt
      if (site) r = r && r.eau !== 'riviere' ? r : { nom: site.nom, eau: 'etang', categorie: null, source: null, ...await communeIci(point) };
      if (!r) texte = 'Pas d’eau connue ici. Touche pile sur l’eau, en zoomant si besoin.';
    } catch (e) { texte = e.message; }
    if (vue.point !== point) return; // un autre endroit a été touché entre-temps
    Object.assign(vue, { eau: r, etat: texte });
    if (r && r.eau !== 'mer') vue.poissons = 'cherche';
    if (ici()) { rafraichir(); carte.montrer(point); }
    if (vue.poissons !== 'cherche') return;
    const poissons = await poissonsIci(point).catch(() => null);
    if (vue.point !== point) return;
    vue.poissons = poissons ?? 'rien';
    redessiner();
  };
  const chercherSites = async () => {
    if (vue.cherche) return;
    if (carte.zoomActuel() < 9) { Object.assign(vue, { sites: null, etat: 'Cherche une ville ou zoome pour voir les étangs.' }); redessiner(); return; }
    Object.assign(vue, { cherche: true, etat: '' }); redessiner();
    try { vue.sites = await sitesPeche(...carte.limites()); vue.montres = 8; } catch (e) { vue.etat = e.message; }
    vue.cherche = false;
    redessiner();
  };
  const zone = carte.plan({ auTap: (p) => chercher(p), categories: true },
    h('div', { class: 'carte-haut' }, recherche((x) => { Object.assign(vue, { lieu: x.nom, point: null, eau: null, site: null, etat: '' }); carte.centrer(x.point, 12); setTimeout(chercherSites, 80); }, vue.lieu, 'Une ville, un lac…')),
    h('div', { class: 'carte-boutons' }, carte.boutonFond(), boutonPosition(12)));
  poserSpots(aller);
  for (const s of vue.sites ?? []) carte.repere('spots', [s.lat, s.lon], { classe: 'etang', titre: s.nom, auClic: () => chercher([s.lat, s.lon], s) });
  if (vue.point) carte.repere('spots', vue.point, { classe: 'arrivee', titre: 'Endroit touché' });
  if (!vue.sites && !vue.cherche && !vue.etat) setTimeout(() => { if (ici() && carte.zoomActuel() >= 9) chercherSites(); }, 250);
  const sites = vue.sites ?? [];
  return { titre: 'Carte de pêche', plein: true, sansOnglets: true, contenu: [zone, panneau('Carte de pêche',
    h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: '#/peche', 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, 'Carte de pêche')),
    vue.etat && h('p', { class: 'attente', role: 'status' }, vue.etat),
    vue.eau ? fiche(vue.eau, { aller, rafraichir, chercher }) : [
      !vue.point && h('p', {}, 'Touche une rivière ou un étang : tu verras sa catégorie et le matériel autorisé.'),
      !vue.point && h('p', { class: 'discret legende' }, [['course', '1re catégorie (truites)'], ['basket', '2e catégorie']].map(([couleur, texte]) => h('span', {}, h('span', { class: `pastille-sport sport-${couleur}` }), texte))),
      h('button', { type: 'button', class: 'bouton secondaire', id: 'chercher-etangs', disabled: vue.cherche, onclick: chercherSites }, vue.cherche ? 'Je cherche…' : 'Étangs et lacs dans cette zone'),
      vue.sites && h('p', { class: 'discret' }, sites.length ? `${pluriel(sites.length, 'site')} de pêche recensé${sites.length > 1 ? 's' : ''} ici${sites.length >= 95 ? ', zoome pour les autres' : ''}.` : 'Aucun étang recensé dans cette zone. Tu peux quand même toucher l’eau.'),
      sites.length > 0 && h('ul', { class: 'liste' }, sites.slice(0, vue.montres).map((s) => h('li', {}, h('button', { type: 'button', class: 'ligne', onclick: () => { carte.centrer([s.lat, s.lon], 15); chercher([s.lat, s.lon], s); } },
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, s.nom), h('span', { class: 'discret' }, [s.ville, s.libre && 'accès libre', s.lancer && 'lancer possible'].filter(Boolean).join(' · '))), icone('droite'))))),
      sites.length > vue.montres && h('button', { type: 'button', class: 'lien', onclick: () => { vue.montres += 20; rafraichir(); } }, 'Voir plus')],
    h('details', { class: 'consignes' }, h('summary', {}, 'D’où viennent ces infos ?'),
      h('p', { class: 'discret' }, `Les traits de catégorie s’affichent là où l’État les publie : ${DEPARTEMENTS.map((d) => d.nom).join(', ')}. Ailleurs, tu choisis la catégorie toi-même.`),
      h('p', { class: 'discret' }, `Réserves, parcours et tailles : ${Object.values(REGLES_LOCALES).map((x) => x.nom).join(', ')} pour l’instant. Étangs : recensement du ministère des Sports, il en manque. En cas de doute, c’est l’arrêté du préfet qui a raison.`), liens()))] };
}
