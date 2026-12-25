// La carte de pêche : les rivières colorées par catégorie, les étangs, et les endroits où l'État a trouvé chaque poisson.
// Touche un point ou l'eau pour savoir ce que c'est, avec quoi tu peux y pêcher et si c'est le bon moment.
import { h } from '../interface/dom.js';
import { panneau } from '../interface/panneau.js';
import { segments } from '../interface/champs.js';
import { recherche } from '../interface/recherche.js';
import { icone } from '../interface/icones.js';
import * as carte from '../interface/carte.js';
import { DEPARTEMENTS, EAUX, CATEGORIES, RELEVES } from '../config/peche.js';
import { REGLES_LOCALES } from '../config/peche-locale.js';
import { siteFederation } from '../config/federations.js';
import { reglesIci, cleCours, ouverture } from '../logique/peche.js';
import { especesDe, dansZone, grouper, poissonsAutour, releveVoisin, reunirEtangs } from '../logique/releves.js';
import { ressemble, rivieresTrouvees, spotsTrouves } from '../logique/recherche-peche.js';
import { prochainMoment } from '../logique/meteo-peche.js';
import { distance } from '../logique/geo.js';
import { jourLocal, dateHeureLocale } from '../logique/dates.js';
import { pluriel } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { chercherEaux, chercherLieu, eauIci, communeIci, sitesPeche, plansEau, PLANS_MAX, relevesFrance, meteoPeche } from '../plateforme/reseau.js';
import { blocMateriel } from './materiel.js';
import { boutonPosition, liens, poserSpots, proposerSpot } from './spots.js';

const nomDe = (liste, id) => liste.find(([x]) => x === id)?.[1];
// sites : null = pas encore cherché.
// filtre : '1', '2' ou 'etang', pour ne voir que ça.
// site : l'étang ou le relevé touché. poisson : celui que l'on cherche (id de RELEVES). zone : le cadre où les étangs sont déjà chargés.
const vue = { point: null, eau: null, site: null, etat: '', essai: null, sites: null, cherche: false, coupe: false, montres: 8, lieu: '', poisson: null, filtre: null, releves: null, echec: false, zone: null, meteo: null, defile: 0 };
const ZOOM_ETANGS = 11;
const ici = () => location.hash === '#/peche/carte';

const pucesPoissons = (l) => h('ul', { class: 'puces-noms' }, l.map((x) => h('li', { class: `etiquette-poisson${x.id === vue.poisson ? ' voulu' : ''}` }, x.nom)));
// Est-ce que c'est le moment, aujourd'hui, pour ce poisson et cette eau ?
function blocMoment(eau, categorie) {
  if (eau === 'riviere' && !categorie) return null; // sans la catégorie, on ne sait pas si la pêche est ouverte
  const m = vue.meteo, cible = RELEVES.find((x) => x.id === vue.poisson)?.cible ?? (categorie === '1' ? 'truite' : 'carnassier'), jour = jourLocal();
  if (categorie === '1' && !ouverture('1', jour).ouvert) return null; // le bloc du matériel dit déjà que c'est fermé, et quand ça rouvre
  if (m === 'cherche') return h('p', { class: 'discret', role: 'status' }, 'Je regarde la météo du jour…');
  if (!m) return null;
  const p = prochainMoment(m, eau, cible, jour, dateHeureLocale()), pour = { truite: 'la truite', carnassier: 'les carnassiers', carpe: 'la carpe et les blancs' }[cible];
  if (!p) return null;
  const quand = p.jour === jour ? 'Aujourd’hui' : 'Demain';
  return h('div', { class: 'encadre moment' }, h('p', { class: 'fort' }, p.orage ? `${quand} : n’y va pas, orage annoncé` : `${quand} : ${p.niveau.toLowerCase()} pour ${pour}`),
    !p.orage && h('p', {}, `Meilleur moment : ${p.de} h à ${p.a} h${p.raisons[0] ? `, ${p.raisons[0]}` : ''}.`),
    h('p', { class: 'discret' }, 'Calculé avec la météo, pas une promesse.'));
}
function blocPoissons() {
  if (vue.site?.type === 'releve') {
    const l = especesDe(vue.site, RELEVES), depuis = Number(vue.releves?.date.slice(0, 4)) - 10;
    return h('div', { class: 'materiel' }, h('h3', {}, 'Poissons trouvés ici'), pucesPoissons(l),
      h('p', { class: 'discret' }, `Comptés sur place par les services de l’État depuis ${depuis}. Dernier passage : ${vue.site.an}. Les petites espèces et les espèces protégées ne sont pas montrées.`));
  }
  const p = vue.releves && poissonsAutour(vue.releves.lieux, vue.point, RELEVES, { distance });
  if (!p) return vue.releves && h('p', { class: 'discret' }, 'Aucun relevé de poissons à moins de 10 km.');
  return h('details', { class: 'consignes' }, h('summary', {}, `Poissons des rivières du coin (${p.especes.length})`), pucesPoissons(p.especes),
    h('p', { class: 'discret' }, `Trouvés par les services de l’État à moins de 10 km, depuis ${Number(vue.releves.date.slice(0, 4)) - 10} (${pluriel(p.releves, 'endroit')}). Pas forcément pile ici.`));
}
const endroits = (titre, liste, ouvert = false) => liste.length > 0 && h('details', { class: 'consignes', open: ouvert }, h('summary', {}, titre),
  h('ul', { class: 'puces' }, liste.map(([ou, quoi]) => h('li', {}, ou, quoi && h('span', { class: 'discret bloc' }, quoi)))));

function fiche(r, { aller, rafraichir, chercher }) {
  const locales = r.eau === 'mer' ? null : reglesIci(REGLES_LOCALES[r.departement], r, vue.site), etang = r.eau === 'etang', nom = vue.site?.nom ?? r.nom ?? 'Sans nom connu';
  const releve = vue.site?.type === 'releve' ? vue.site : null, connue = r.categorie ?? locales?.categorieEtang ?? releve?.categorie ?? null, voisin = !connue && r.eau === 'riviere' && r.nom && vue.releves ? releveVoisin(vue.releves.lieux, r.nom, vue.point, { cle: cleCours, distance }) : null, categorie = connue ?? vue.essai ?? voisin?.categorie ?? (etang ? '2' : null), federation = siteFederation(r.departement);
  return h('div', { class: 'fiche-eau' },
    h('div', {}, h('h3', { class: 'nom-eau' }, nom),
      h('p', { class: 'discret' }, [nomDe(EAUX, r.eau), r.temporaire && 'à sec une partie de l’année', vue.site?.ville || r.commune].filter(Boolean).join(' · ')),
      connue && h('p', { class: 'categorie-eau fort' }, h('span', { class: `puce-cat cat-${connue}`, 'aria-hidden': 'true' }, connue), nomDe(CATEGORIES, connue))),
    r.eau !== 'mer' && blocMoment(r.eau, categorie),
    releve && blocPoissons(),
    vue.site?.type === 'plan' && h('p', { class: 'discret' }, 'Plan d’eau de la carte IGN. Rien ne dit qu’on a le droit d’y pêcher : vérifie sur place avant.'),
    vue.site?.type === 'site' && h('p', { class: 'discret' }, `Recensé comme site de pêche par le ministère des Sports${vue.site.libre ? ', accès libre' : ''}. Demande à l’association locale quelle carte il faut.`),
    locales?.etang && h('p', {}, locales.etang),
    etang && h('p', {}, 'Dans un étang, c’est le règlement du lieu qui décide : lis le panneau à l’entrée. S’il est privé, il faut l’accord du propriétaire.'),
    locales?.perimees && h('p', { class: 'encadre fort', role: 'status' }, `Attention : ces règles du département sont celles de ${locales.annee}. Elles ont pu changer. Vérifie sur le règlement officiel avant de pêcher.`),
    locales?.annonce && h('details', { class: 'consignes', open: true }, h('summary', {}, `Nouveau en ${locales.annonce.annee}`), h('ul', { class: 'puces' }, locales.annonce.points.map((x) => h('li', {}, x))),
      h('p', { class: 'discret' }, 'Source : ', h('a', { class: 'lien-texte', href: locales.annonce.site, target: '_blank', rel: 'noopener' }, `le guide ${locales.annonce.annee} de la fédération`), '. Les dates et les tailles y sont au dos de la carte papier.')),
    r.eau !== 'mer' && [
      !connue && [r.muet && h('button', { type: 'button', class: 'bouton secondaire', onclick: () => chercher(vue.point, vue.site) }, 'Redemander la catégorie'), h('p', {}, etang ? 'Voici les règles nationales, pour te repérer :' : r.muet ? 'Le service de l’État n’a pas répondu. Redemande, ou choisis la catégorie si tu la connais :' : 'L’État ne publie pas la catégorie de cette eau. Elle est sur le site de ton département. Choisis-la pour voir le matériel permis :'),
        voisin && h('p', {}, `Indice : au relevé le plus proche sur cette rivière (${voisin.metres < 1000 ? 'à moins de 1 km' : `à ${Math.round(voisin.metres / 1000)} km`}, ${voisin.an}), c’était de la ${voisin.categorie === '1' ? '1re' : '2e'} catégorie. Elle peut changer le long de la rivière.`),
        segments('Catégorie', [['1', '1re (truites)'], ['2', '2e']], categorie, (x) => { vue.essai = x; rafraichir(); })],
      categorie && blocMateriel(categorie, etang),
      locales && [endroits(`Pêche interdite : ${pluriel(locales.reserves.length, 'endroit')}`, locales.reserves, true), endroits(`Parcours « sans tuer » : ${locales.sansTuer.length}`, locales.sansTuer), endroits('Bon à savoir', locales.aSavoir),
        h('details', { class: 'consignes' }, h('summary', {}, 'Tailles et nombre de poissons'), h('ul', { class: 'puces' }, [...locales.tailles, ...locales.quotas].map((x) => h('li', {}, x))), h('p', { class: 'discret' }, 'En dessous de la taille, tu remets le poisson à l’eau.')),
        h('p', { class: 'discret' }, `Règles ${locales.annee} du département (${locales.nom}). Elles changent chaque année.`)],
      !releve && blocPoissons(),
      federation && h('a', { class: 'bouton secondaire', href: locales?.site ?? federation, target: '_blank', rel: 'noopener' }, 'Voir le règlement officiel'),
      r.categorie && h('p', { class: 'discret' }, `Catégorie publiée par l’État (${r.source.nom}, ${r.source.annee}).`),
      releve && !r.categorie && connue === releve.categorie && connue && h('p', { class: 'discret' }, `Catégorie notée par l’État pendant ses relevés de poissons (jusqu’en ${releve.an}).`)],
    h('button', { type: 'button', class: 'bouton', onclick: () => { proposerSpot({ lat: vue.point[0], lon: vue.point[1], nom: vue.site?.nom ?? r.nom ?? '', eau: r.eau, ...(connue && { categorie: connue }), ...(r.departement && { departement: r.departement }), ...(r.nom && { cours: r.nom }) }); aller('#/spot/nouveau'); } }, 'Créer un spot ici'),
    h('button', { type: 'button', class: 'lien', onclick: () => { Object.assign(vue, { point: null, eau: null, site: null, etat: '' }); rafraichir(); } }, 'Fermer la fiche'));
}

export function ecranCartePeche({ aller, rafraichir }) {
  const redessiner = () => { if (ici()) rafraichir(); };
  const chercher = async (point, site = null) => {
    const releve = site?.type === 'releve';
    Object.assign(vue, { point, site, eau: null, essai: null, meteo: 'cherche', etat: 'Je regarde quelle eau c’est…' });
    rafraichir();
    let r = null, texte = '';
    try {
      r = await eauIci(point, site ? 150 : Math.min(250, Math.max(60, carte.metresParPixel() * 18))); // la largeur d'un doigt
      if (releve) r = { categorie: null, source: null, ...(r ?? await communeIci(point)), nom: site.cours || r?.nom || null, eau: r?.eau === 'canal' ? 'canal' : 'riviere' };
      else if (site) r = r && r.eau !== 'riviere' ? r : { nom: site.nom, eau: 'etang', categorie: null, source: null, ...await communeIci(point) };
      if (!r) texte = 'Pas d’eau connue ici. Touche pile sur l’eau, en zoomant si besoin.';
    } catch (e) { if (releve) r = { nom: site.cours || null, eau: 'riviere', categorie: null, source: null, muet: false, commune: site.commune, departement: null }; else texte = e.message; }
    if (vue.point !== point) return; // un autre endroit a été touché entre-temps
    Object.assign(vue, { eau: r, etat: texte });
    if (r && r.eau !== 'mer') meteoPeche(point).catch(() => null).then((m) => { if (vue.point === point) { vue.meteo = m; redessiner(); } });
    if (ici()) { rafraichir(); carte.montrer(point); }
  };
  // Les étangs se chargent tout seuls quand la carte est assez proche, une seule fois par endroit.
  const chercherSites = async () => {
    if (vue.cherche || carte.zoomActuel() < ZOOM_ETANGS) return;
    const [[s, o], [n, e]] = carte.limites(), z = vue.zone;
    if (z && s >= z[0][0] && o >= z[0][1] && n <= z[1][0] && e <= z[1][1]) return;
    const m = [(n - s) * 0.25, (e - o) * 0.25], large = [[s - m[0], o - m[1]], [n + m[0], e + m[1]]];
    vue.cherche = true; vue.zone = large;
    const [sites, plans] = await Promise.all([sitesPeche(...large).catch(() => null), plansEau(...large).catch(() => null)]);
    vue.cherche = false;
    if (!sites && !plans) vue.zone = null; else { vue.sites = reunirEtangs(sites ?? [], plans ?? [], distance); vue.coupe = plans?.length >= PLANS_MAX * 0.9; vue.montres = 8; }
    redessiner();
  };
  const i = RELEVES.findIndex((x) => x.id === vue.poisson), voulu = RELEVES[i] ?? null;
  // Avec un poisson choisi, on ne montre que les endroits où il a été trouvé.
  const releves = (vue.releves?.lieux ?? []).filter((l) => (!voulu || l.especes & (1 << i)) && vue.filtre !== 'etang' && (!vue.filtre || l.categorie === vue.filtre)), lieux = () => [...releves, ...(voulu || ['1', '2'].includes(vue.filtre) || carte.zoomActuel() < ZOOM_ETANGS ? [] : vue.sites ?? [])];
  const resume = h('p', { class: 'fort', id: 'resume-carte', role: 'status' });
  const rien = (z) => (vue.filtre === 'etang' ? z < ZOOM_ETANGS ? 'Zoome pour voir les étangs, ou cherche-en un par son nom.' : vue.cherche ? 'Je cherche les étangs…' : 'Aucun étang recensé ici. Déplace la carte.'
    : vue.filtre ? `Aucun point en ${vue.filtre === '1' ? '1re' : '2e'} catégorie ici. Dézoome pour en voir.` : 'Rien de recensé ici. Déplace la carte ou dézoome.');
  const dessiner = () => {
    carte.effacer('lieux');
    const z = carte.zoomActuel(), cadre = carte.limites(), vus = lieux().filter((l) => dansZone(l, cadre)), n = vus.filter((l) => l.type === 'releve').length, e = vus.length - n;
    for (const g of grouper(vus, carte.enPixels, z < ZOOM_ETANGS ? 64 : 52)) {
      if (g.lieux.length > 1 && z < 18) { carte.bulle('lieux', g); continue; }
      for (const l of g.lieux) {
        const choisi = vue.site?.cle === l.cle ? ' choisi' : '', ouvrir = () => chercher([l.lat, l.lon], l);
        if (l.type === 'releve') carte.repere('lieux', [l.lat, l.lon], { classe: `releve${l.categorie ? ` cat-${l.categorie}` : ''}${choisi}`, texte: l.categorie ?? '?', titre: `${l.cours || 'Rivière'}, ${l.categorie === '1' ? '1re catégorie' : l.categorie === '2' ? '2e catégorie' : 'catégorie inconnue'}`, auClic: ouvrir });
        else carte.repere('lieux', [l.lat, l.lon], { classe: `etang${choisi}`, titre: l.nom, auClic: ouvrir });
      }
    }
    resume.textContent = !vue.releves ? vue.echec ? '' : 'Je charge les relevés de poissons…' : voulu ? (n ? `${voulu.nom} : trouvé à ${pluriel(n, 'endroit')} ici depuis ${Number(vue.releves.date.slice(0, 4)) - 10}` : `${voulu.nom} : aucun relevé ici. Dézoome pour en voir.`)
      : [n && pluriel(n, 'relevé') + ' de poissons', e && pluriel(e, 'étang') + ' ou lac' + (e > 1 ? 's' : '')].filter(Boolean).join(' · ') || rien(z);
  };
  // La liste sous la carte : les plus proches du centre d'abord. Elle suit la carte sans refaire tout l'écran.
  const suite = h('div', { class: 'materiel' });
  const remplir = () => {
    const c = carte.centre(), cadre = carte.limites(), liste = lieux().filter((l) => (voulu || vue.filtre || l.type !== 'releve') && dansZone(l, cadre)).map((l) => [distance(c, [l.lat, l.lon]), l]).sort((x, y) => x[0] - y[0]).map(([, l]) => l);
    const ligne = (l) => h('li', {}, h('button', { type: 'button', class: 'ligne', onclick: () => { carte.centrer([l.lat, l.lon], Math.max(14, carte.zoomActuel())); chercher([l.lat, l.lon], l); } },
      h('span', { class: `puce-cat ${l.type === 'releve' ? `cat-${l.categorie ?? 0}` : 'etang'}`, 'aria-hidden': 'true' }, l.type === 'releve' ? l.categorie ?? '?' : ''),
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, l.type === 'releve' ? l.cours || 'Rivière' : l.nom), h('span', { class: 'discret' }, (l.type === 'releve' ? [l.commune, `dernier passage : ${l.an}`] : [l.ville, l.type === 'plan' && 'droit de pêche à vérifier', l.libre && 'accès libre', l.lancer && 'lancer possible']).filter(Boolean).join(' · '))), icone('droite')));
    suite.replaceChildren(...[vue.coupe && !voulu && h('p', { class: 'discret' }, 'Il y a trop d’étangs ici pour tous les montrer : zoome.'),
      liste.length > 0 && h('ul', { class: 'liste' }, liste.slice(0, vue.montres).map(ligne)),
      liste.length > vue.montres && h('button', { type: 'button', class: 'lien', onclick: () => { vue.montres += 20; remplir(); } }, 'Voir plus')].filter(Boolean));
  };
  let attente = null;
  const bouger = () => { if (!ici()) return; dessiner(); clearTimeout(attente); attente = setTimeout(() => { if (ici()) { remplir(); chercherSites(); } }, 400); };
  const choixPoisson = h('div', { class: 'puces-ligne glisse', role: 'group', 'aria-label': 'Poisson cherché', onscroll: () => { vue.defile = choixPoisson.scrollLeft; } }, [{ id: null, nom: 'Tout' }, ...RELEVES].map((x) =>
    h('button', { type: 'button', class: 'puce', 'aria-pressed': String(vue.poisson === x.id), onclick: () => { Object.assign(vue, { poisson: x.id, montres: 8, ...(x.id && vue.filtre === 'etang' && { filtre: null }) }); rafraichir(); } }, x.nom)));
  requestAnimationFrame(() => { choixPoisson.scrollLeft = vue.defile; });
  // La recherche : d'abord tes spots et les rivières déjà dans l'appli, puis l'IGN.
  const sources = [
    (t) => [{ titre: 'Mes spots', liste: spotsTrouves(etat.spots, t) }, { titre: 'Rivières avec relevés de poissons', liste: rivieresTrouvees(vue.releves?.lieux ?? [], t, carte.centre(), distance) }],
    async (t) => { const r = await chercherEaux(t, carte.centre()), connues = new Set(rivieresTrouvees(vue.releves?.lieux ?? [], t, carte.centre(), distance).map((x) => cleCours(x.nom))); return [{ titre: 'Étangs et lacs', liste: r.plans.map((x) => ({ ...x, detail: x.ville, plan: true })) }, { titre: 'Autres rivières', liste: r.cours.filter((x) => ressemble(x.nom, t) && !connues.has(cleCours(x.nom))).slice(0, 3).map((x) => ({ ...x, detail: x.ville, cours: true })) }]; },
    async (t) => [{ titre: 'Villes et lieux', liste: (await chercherLieu(t)).filter((x) => !/hydrographie|epci/.test(x.detail)).slice(0, 4) }],
  ];
  const trouver = (x) => {
    if (x.spot) { aller(`#/spot/${encodeURIComponent(x.spot.id)}`); return; }
    Object.assign(vue, { lieu: x.nom, point: null, eau: null, site: null, etat: '', poisson: null, filtre: null });
    carte.centrer(x.point, x.lieu || x.plan || x.cours ? 14 : 12);
    if (x.lieu) chercher(x.point, x.lieu); else if (x.plan) chercher(x.point, { type: 'plan', cle: `n${x.point}`, nom: x.nom, ville: x.ville, lat: x.point[0], lon: x.point[1] }); else if (x.cours) chercher(x.point); else rafraichir();
  };
  const filtrer = (id, signe, classe, texte) => h('button', { type: 'button', class: 'puce', 'aria-pressed': String(vue.filtre === id), onclick: () => { Object.assign(vue, { filtre: vue.filtre === id ? null : id, montres: 8, ...(id === 'etang' && { poisson: null }) }); rafraichir(); } }, classe && h('span', { class: `puce-cat ${classe}`, 'aria-hidden': 'true' }, signe), texte);
  const zone = carte.plan({ auTap: (p) => chercher(p), auBouger: bouger, categories: true },
    h('div', { class: 'carte-haut' }, recherche(trouver, vue.lieu, 'Un étang, une rivière, un spot…', sources), choixPoisson),
    h('div', { class: 'carte-boutons sous-puces' }, carte.boutonFond(), boutonPosition(12)));
  dessiner(); remplir();
  poserSpots(aller);
  if (vue.point && !vue.site) carte.repere('spots', vue.point, { classe: 'arrivee', titre: 'Endroit touché' });
  if (!vue.releves && !vue.echec) relevesFrance().then((r) => { vue.releves = r; redessiner(); }, (e) => { Object.assign(vue, { echec: true, etat: e.message }); setTimeout(() => { vue.echec = false; }, 20000); redessiner(); });
  setTimeout(() => { if (ici()) { dessiner(); remplir(); chercherSites(); } }, 250);
  return { titre: 'Carte de pêche', plein: true, sansOnglets: true, contenu: [zone, panneau('Carte de pêche',
    h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: '#/peche', 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, 'Carte de pêche')),
    vue.etat && h('p', { class: 'attente', role: 'status' }, vue.etat),
    vue.eau ? fiche(vue.eau, { aller, rafraichir, chercher }) : [
      resume,
      h('div', { class: 'puces-ligne filtres-peche', role: 'group', 'aria-label': 'Montrer seulement' }, filtrer(null, '', null, 'Tout'), filtrer('1', '1', 'cat-1', '1re catégorie'), filtrer('2', '2', 'cat-2', '2e catégorie'), filtrer('etang', '', 'etang', 'Étangs et lacs')),
      h('p', { class: 'discret' }, 'La 1re catégorie, ce sont les eaux à truites. « ? » : catégorie inconnue. Touche un point, une rivière ou un étang ; les traits de couleur apparaissent en zoomant.'),
      suite],
    h('details', { class: 'consignes' }, h('summary', {}, 'D’où viennent ces infos ?'),
      h('p', { class: 'discret' }, `Les traits de catégorie s’affichent là où l’État les publie : ${DEPARTEMENTS.map((d) => d.nom).join(', ')}. Ailleurs, regarde les points 1 et 2.`),
      h('p', { class: 'discret' }, 'Poissons : relevés des services de l’État (OFB, Hub’Eau) dans les rivières, depuis 10 ans. Ils sont faits pour surveiller la nature, pas pour indiquer un bon coin, et un poisson absent de la liste peut être là quand même. Rien n’est compté dans les lacs et les étangs.'),
      h('p', { class: 'discret' }, 'Étangs et lacs : carte de l’IGN et recensement du ministère des Sports. Beaucoup d’étangs sont privés.'),
      h('p', { class: 'discret' }, `Réserves, parcours et tailles : ${Object.values(REGLES_LOCALES).map((x) => x.nom).join(', ')} pour l’instant. En cas de doute, c’est l’arrêté du préfet qui a raison.`), liens()))] };
}
