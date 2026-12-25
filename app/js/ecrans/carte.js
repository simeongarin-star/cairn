import { h } from '../interface/dom.js';
import { segments, choix, choixSport } from '../interface/champs.js';
import { panneau as poserPanneau } from '../interface/panneau.js';
import { dessinTrace } from '../interface/dessin-trace.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { altitude } from '../interface/altitude.js';
import { pluriel, nomActivite, dateCourte } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, enregistrerTrajet, supprimerTrajet, nouvelId } from '../donnees/magasin.js';
import { FONDS, SENTIERS, SPORTS_TRAJET, PROFILS } from '../config/cartes.js';
import { sportParId } from '../config/sports.js';
import { itineraire, boucle, chercherLieu, sentiersIci, sentier, circuitsIgn, avecAltitudes } from '../plateforme/reseau.js';
import { positionActuelle } from '../plateforme/position.js';
import { exporterFichier, tropGros } from '../plateforme/fichiers.js';
import { choixCarte } from '../plateforme/preferences.js';
import { sportTrajet, tempsEstime } from '../logique/trajets.js';
import { fusionner, parLongueur, LONGUEURS } from '../logique/circuits.js';
import { montee, profilAltitude } from '../logique/geo.js';
import { filtrer } from '../logique/journal.js';
import { ecrireGpx, lireGpx } from '../logique/gpx.js';
import { jourLocal, ajouterJours } from '../logique/dates.js';
import { nombre, duree } from '../logique/nombres.js';
import { preparerSortie } from './gps.js';

// Gardé en mémoire tant que l'appli est ouverte.
const vue = { sport: 'velo', profil: 'trekking', genre: 'boucle', km: 20, depart: null, arrivee: null, cible: 'depart',
  options: [], index: 0, rotation: 0, occupe: '', circuits: null, essaye: false, vu: 0, typeCircuit: 'hiking', longueur: '', montres: 15, sorties: { sport: '', jours: '' }, lieu: null, moi: null };

export function choisirSport(id) {
  const s = sportTrajet(id);
  Object.assign(vue, { sport: s.id, profil: PROFILS[s.id][0][0], km: s.distance });
}
export function montrerTrajet(trajet) { Object.assign(vue, { options: [trajet], index: 0 }); }

const aller = (adresse) => { location.hash = adresse; };
const entetePanneau = (titre, retour) => h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: retour, 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, titre));

export function ecranCarte({ id: panneau = 'accueil', rafraichir }) {
  const PANNEAUX = { accueil, fonds, trajet: planifier, resultat, circuits, favoris, sorties };
  if (!PANNEAUX[panneau]) return null;
  if (panneau === 'resultat' && !vue.options.length) return null;
  const sur = () => location.hash.startsWith('#/carte'); // ne pas toucher à un autre écran pendant l'attente
  const patienter = async (texte, action) => { // une demande à la fois, avec l'erreur expliquée
    if (vue.occupe) return;
    vue.occupe = texte; rafraichir();
    try { await action(); } catch (e) { console.warn(e); message(e.message || 'Ça n’a pas marché. Réessaie.'); }
    vue.occupe = ''; if (sur()) rafraichir();
  };
  const outils = { rafraichir, patienter };
  const placer = panneau === 'trajet' ? (p) => {
    vue[vue.cible] = { point: p, nom: 'Point sur la carte' };
    if (vue.genre === 'aller') vue.cible = vue.arrivee ? vue.cible : 'arrivee';
    rafraichir();
  } : null;
  const chezSoi = panneau === 'accueil';
  const zone = carte.plan({ auTap: placer }, h('div', { class: 'carte-haut' }, recherche(rafraichir), chezSoi && h('nav', { class: 'puces-ligne glisse', 'aria-label': 'Sur la carte' },
    [['rando', 'Circuits', 'circuits'], ['boucle', 'Créer un trajet', 'trajet'], ['coeur', 'Mes trajets', 'favoris'], ['suivi', 'Mes sorties', 'sorties']].map(([dessin, texte, ou]) => h('a', { class: 'puce', href: `#/carte/${ou}` }, icone(dessin), texte)))),
    h('div', { class: `carte-boutons${chezSoi ? ' sous-puces' : ''}` },
      h('a', { class: 'rond', href: panneau === 'fonds' ? '#/carte' : '#/carte/fonds', 'aria-label': 'Changer de carte' }, icone('calques')),
      h('button', { type: 'button', class: 'rond', id: 'me-situer', 'aria-label': 'Ma position', onclick: () => patienter('Recherche de ta position…', async () => {
        vue.moi = await positionActuelle();
        carte.centrer([vue.moi.lat, vue.moi.lon], Math.max(15, carte.zoomActuel()));
      }) }, icone('position'))));
  carte.maPosition(vue.moi);
  const contenu = PANNEAUX[panneau](outils);
  if (vue.lieu) carte.repere('lieu', vue.lieu.point, { classe: 'arrivee', titre: vue.lieu.nom });
  const plus = [vue.occupe && h('p', { class: 'attente', role: 'status' }, vue.occupe), contenu].flat(Infinity).filter(Boolean);
  return { titre: 'Carte', plein: true, sansOnglets: !chezSoi, contenu: [zone, plus.length > 0 && poserPanneau('Options de la carte', plus)] };
}

function recherche(rafraichir) {
  const liste = h('ul', { class: 'resultats', id: 'resultats' });
  let minuterie;
  const choisir = (r) => { vue.lieu = r; liste.replaceChildren(); carte.centrer(r.point, 15); aller('#/carte'); rafraichir(); };
  const chercher = async () => {
    const texte = champ.value.trim();
    if (texte.length < 3) { liste.replaceChildren(); return; }
    try {
      const r = await chercherLieu(texte);
      if (champ.value.trim() !== texte) return;
      liste.replaceChildren(...(r.length ? r.map((x) => h('li', {}, h('button', { type: 'button', onclick: () => choisir(x) }, h('span', {}, x.nom), x.detail && h('span', { class: 'discret bloc' }, x.detail)))) : [h('li', { class: 'discret' }, 'Aucun lieu trouvé en France.')]));
    } catch (e) { message(e.message); }
  };
  const champ = h('input', { type: 'search', id: 'recherche', placeholder: 'Chercher un lieu', 'aria-label': 'Chercher un lieu', autocomplete: 'off', enterkeyhint: 'search', value: vue.lieu?.nom ?? '',
    oninput: () => { clearTimeout(minuterie); minuterie = setTimeout(chercher, 450); } });
  return h('form', { class: 'recherche', role: 'search', onsubmit: (e) => { e.preventDefault(); clearTimeout(minuterie); chercher(); } }, champ, liste);
}

function accueil({ rafraichir }) {
  const l = vue.lieu;
  return [
    l && h('div', { class: 'encadre' }, h('p', { class: 'fort' }, l.nom), l.detail && h('p', { class: 'discret' }, l.detail),
      h('div', { class: 'deux-boutons' },
        h('button', { type: 'button', class: 'bouton', onclick: () => { Object.assign(vue, { genre: 'aller', arrivee: l, cible: 'depart', lieu: null }); aller('#/carte/trajet'); } }, 'Y aller'),
        h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { Object.assign(vue, { genre: 'boucle', depart: l, cible: 'depart', lieu: null }); aller('#/carte/trajet'); } }, 'Partir d’ici')),
      h('button', { type: 'button', class: 'lien', onclick: () => { vue.lieu = null; rafraichir(); } }, 'Effacer')),
  ];
}

function fonds({ rafraichir }) {
  const c = choixCarte(), f = FONDS.find((x) => x.id === c.fond);
  return [entetePanneau('Carte affichée', '#/carte'),
    segments('Fond', FONDS.map((x) => [x.id, x.nom]), c.fond, (fond) => { carte.changerFond({ fond }); rafraichir(); }),
    f?.note && h('p', { class: 'discret' }, f.note),
    h('p', { class: 'fort' }, 'Chemins balisés par-dessus'),
    segments('Balisage', [['', 'Aucun'], ...SENTIERS.map((s) => [s.id, s.nom])], c.sentiers, (sentiers) => { carte.changerFond({ sentiers }); rafraichir(); })];
}

function planifier({ rafraichir, patienter }) {
  const s = sportTrajet(vue.sport);
  if (vue.depart) carte.repere('trajet', vue.depart.point, { classe: 'depart', titre: 'Départ' });
  if (vue.genre === 'aller' && vue.arrivee) carte.repere('trajet', vue.arrivee.point, { classe: 'arrivee', titre: 'Arrivée' });
  const etiquette = h('span', { class: 'fort' }, `${vue.km} km`);
  const pointChoisi = (cle, nom) => h('button', { type: 'button', id: `point-${cle}`, class: 'choix-point', 'aria-pressed': String(vue.cible === cle), onclick: () => { vue.cible = cle; rafraichir(); } },
    h('span', { class: 'discret' }, nom), h('span', { class: 'fort' }, vue[cle]?.nom ?? (cle === 'depart' ? 'Ma position' : 'À choisir')));
  const lancer = () => patienter(vue.genre === 'boucle' ? 'Je cherche 3 boucles…' : 'Je cherche le chemin…', async () => {
    if (vue.genre === 'aller' && !vue.arrivee) throw new Error('Touche la carte pour placer l’arrivée.');
    let depart = vue.depart?.point;
    if (!depart) { vue.moi = await positionActuelle().catch((e) => { throw new Error(`${e.message} Tu peux aussi toucher la carte pour placer le départ.`); }); depart = [vue.moi.lat, vue.moi.lon]; }
    await chercherTrajets(depart, rafraichir);
  });
  return [entetePanneau('Créer un trajet', '#/carte'),
    choixSport(SPORTS_TRAJET.map((x) => [x.id, x.nom]), vue.sport, (id) => { choisirSport(id); rafraichir(); }),
    PROFILS[vue.sport].length > 1 && segments('Chemins', PROFILS[vue.sport], vue.profil, (profil) => { vue.profil = profil; rafraichir(); }),
    segments('Forme', [['boucle', 'Boucle'], ['aller', 'Aller vers un lieu']], vue.genre, (genre) => { Object.assign(vue, { genre, cible: genre === 'boucle' ? 'depart' : 'arrivee' }); rafraichir(); }),
    vue.genre === 'boucle' && h('div', {}, h('label', { for: 'km', class: 'entre' }, h('span', {}, 'Distance'), etiquette),
      h('input', { type: 'range', id: 'km', min: s.min, max: s.max, value: vue.km, oninput: (e) => { vue.km = Number(e.target.value); etiquette.textContent = `${vue.km} km`; } })),
    h('div', { class: vue.genre === 'aller' ? 'deux-boutons' : '' }, pointChoisi('depart', 'Départ'), vue.genre === 'aller' && pointChoisi('arrivee', 'Arrivée')),
    h('p', { class: 'discret' }, `Touche la carte pour placer ${vue.cible === 'depart' ? 'le départ' : 'l’arrivée'}.`,
      vue.depart && h('button', { type: 'button', class: 'lien', onclick: () => { vue.depart = null; rafraichir(); } }, 'Partir de ma position')),
    h('button', { type: 'button', class: 'bouton colle', id: 'proposer', disabled: Boolean(vue.occupe), onclick: lancer }, vue.genre === 'boucle' ? 'Proposer 3 boucles' : 'Trouver le chemin')];
}
// Montre chaque proposition dès qu'elle arrive, sans attendre les autres.
async function chercherTrajets(depart, rafraichir) {
  const nomSport = sportTrajet(vue.sport).nom, base = { sport: vue.sport };
  const trouves = [];
  let erreur = null;
  const voulus = vue.genre === 'boucle' ? 3 : 2, directions = vue.genre === 'boucle' ? [0, 120, 240, 60, 180, 300] : [0, 1];
  for (const d of directions) {
    if (trouves.length >= voulus) break;
    try {
      const t = vue.genre === 'boucle' ? await boucle(depart, vue.profil, vue.km, (d + vue.rotation) % 360) : await itineraire([depart, vue.arrivee.point], vue.profil, d);
      const pareil = trouves.some((x) => Math.abs(x.distance - t.distance) < 0.05 && x.points.length === t.points.length);
      if (pareil) continue;
      trouves.push({ ...base, ...t, nom: vue.genre === 'boucle' ? `Boucle ${nomSport.toLowerCase()} de ${nombre(t.distance)} km` : vue.arrivee.nom === 'Point sur la carte' ? `Trajet ${nomSport.toLowerCase()} de ${nombre(t.distance)} km` : `Vers ${vue.arrivee.nom}` });
      if (!location.hash.startsWith('#/carte')) return;
      if (trouves.length === 1) { Object.assign(vue, { options: trouves, index: 0, demande: { depart, genre: vue.genre } }); if (location.hash !== '#/carte/resultat') aller('#/carte/resultat'); }
      if (vue.options !== trouves) return; // un autre trajet a été ouvert entre-temps
      vue.occupe = trouves.length < voulus ? `J’en cherche encore ${voulus - trouves.length}…` : '';
      rafraichir();
    } catch (e) { erreur = e; if (!(e instanceof Error) || /réseau|connexion|Trop/.test(e.message)) break; }
  }
  if (!trouves.length) throw erreur ?? new Error('Aucun trajet trouvé ici.');
}

function resultat({ rafraichir, patienter }) {
  const t = vue.options[vue.index], temps = tempsEstime(t, etat.activites);
  carte.effacer('trajet');
  vue.options.forEach((o, i) => { if (i !== vue.index) carte.tracer('trajet', [o.points], { classe: 'autre', auClic: () => { vue.index = i; rafraichir(); } }); });
  carte.tracer('trajet', [t.points]);
  carte.repere('trajet', t.points.at(-1), { classe: 'arrivee', titre: 'Arrivée' });
  carte.repere('trajet', t.points[0], { classe: 'depart', titre: 'Départ' });
  carte.cadrer(t.points, `${t.nom}|${t.points.length}|${t.points[0]}`);
  const garde = etat.trajets.find((x) => x.id === t.id);
  const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));
  return [entetePanneau(t.nom, t.retour ?? (garde ? '#/carte/favoris' : '#/carte/trajet')),
    vue.options.length > 1 && segments('Proposition', vue.options.map((o, i) => [i, `${nombre(o.distance, 1)} km`]), vue.index, (i) => { vue.index = i; rafraichir(); }),
    h('dl', { class: 'chiffres' }, chiffre('Distance', `${nombre(t.distance, 1)} km`), t.denivele !== null && chiffre('Montée', `${nombre(t.denivele)} m`), chiffre('Temps', duree(temps.minutes))),
    h('button', { type: 'button', class: 'bouton haut', onclick: () => { preparerSortie(t.sport, t); aller('#/gps'); } }, icone('jouer'), 'Suivre ce trajet'),
    altitude([t.points]),
    h('div', { class: 'deux-boutons' },
      garde ? h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(async () => { const annuler = await supprimerTrajet(t.id); message('Trajet retiré.', 'Annuler', annuler); }) }, 'Retirer')
        : h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(async () => { t.id = nouvelId(); const { retour: _, ...propre } = t; await enregistrerTrajet(propre); message('Trajet gardé dans « Mes trajets ».'); }) }, 'Garder'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => exporterFichier(`${t.nom.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 50)}.gpx`, ecrireGpx(t.nom, [t.points]), 'application/gpx+xml')) }, 'Fichier GPX')),
    vue.demande?.genre === 'boucle' && !garde && !t.retour && h('button', { type: 'button', class: 'lien', disabled: Boolean(vue.occupe), onclick: () => patienter('Je cherche 3 autres boucles…', async () => { vue.rotation += 60; await chercherTrajets(vue.demande.depart, rafraichir); }) }, '3 autres idées'),
    h('p', { class: 'discret' }, `${temps.perso ? 'Temps calculé avec ta vitesse habituelle, montées comprises.' : 'Temps moyen. Il s’adaptera à ta vitesse après 2 sorties.'} Vérifie toujours sur place : un chemin peut être fermé, privé ou dangereux.`)];
}

const RESEAUX = { INT: 'International', NAT: 'National', REG: 'Régional', LOC: 'Local' };
const detailCircuit = (c) => (c.distance ? [`${nombre(c.distance, 1)} km`, c.boucle && 'boucle', c.trous > 0 && 'tracé incomplet'] : ['Balisé', RESEAUX[c.groupe], c.ref]).filter(Boolean).join(' · ');
function circuits({ rafraichir, patienter }) {
  const ouvrir = (c) => patienter('J’ouvre le circuit…', async () => {
    const d = c.points ? { nom: c.nom, points: await avecAltitudes(c.points), distance: c.distance } : await sentier(vue.typeCircuit, c.id);
    const alts = d.points.map((p) => p[2]);
    Object.assign(vue, { options: [{ nom: d.nom, sport: SENTIERS.find((s) => s.id === vue.typeCircuit).sport, points: d.points, distance: d.distance, denivele: alts.some(Number.isFinite) ? Math.round(montee(profilAltitude([d.points], Math.max(20, Math.round(d.distance * 10))).map((x) => x.alt), 10)) : null, indications: [], retour: '#/carte/circuits' }], index: 0, demande: null });
    aller('#/carte/resultat');
    if (c.trous) message('Ce tracé a des morceaux manquants : une ligne droite les remplace. Fie-toi au balisage.');
  });
  const chercher = (zone) => patienter('Je cherche les circuits…', async () => {
    const limites = await zone();
    // Deux sources à la fois ; si l'une ne répond pas, l'autre suffit.
    const [ign, balises] = await Promise.allSettled([circuitsIgn(vue.typeCircuit, ...limites), sentiersIci(vue.typeCircuit, ...limites)]);
    if (ign.status === 'rejected' && balises.status === 'rejected') throw balises.reason;
    vue.circuits = fusionner(ign.value ?? [], balises.value ?? []);
    Object.assign(vue, { montres: 15, vu: 0 });
    carte.changerFond({ sentiers: vue.typeCircuit });
  });
  const ici = () => chercher(async () => {
    if (carte.zoomActuel() < 11) throw new Error('Zoome un peu plus : la zone est trop grande.');
    return carte.limites();
  });
  const autourDeMoi = () => chercher(async () => {
    vue.moi = await positionActuelle();
    const { lat, lon } = vue.moi;
    carte.centrer([lat, lon], 12);
    return [[lat - 0.09, lon - 0.12], [lat + 0.09, lon + 0.12]];
  });
  const liste = parLongueur(vue.circuits ?? [], vue.longueur), montres = liste.slice(0, vue.montres);
  carte.effacer('trajet');
  montres.forEach((c, i) => { if (c.points) carte.tracer('trajet', [c.points], { classe: 'autre', bord: false, auClic: () => { surligner(i); rail.children[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } }); });
  // La fiche au milieu de la rangée est celle dont le tracé est en couleur sur la carte.
  const surligner = (i, cadrer = false) => {
    vue.vu = i;
    carte.effacer('choix');
    const c = montres[i];
    if (c?.points) { carte.tracer('choix', [c.points]); if (cadrer) carte.cadrer(c.points, `circuit|${c.nom}|${i}`); }
  };
  let attente;
  const rail = h('ul', { class: 'rail glisse', onscroll: () => { clearTimeout(attente); attente = setTimeout(() => {
    const milieu = rail.scrollLeft + rail.clientWidth / 2, i = [...rail.children].findIndex((x) => x.offsetLeft - rail.offsetLeft + x.offsetWidth > milieu);
    if (rail.isConnected && i >= 0 && i !== vue.vu && i < montres.length) surligner(i, true);
  }, 140); } }, montres.map((c) => h('li', {}, h('button', { type: 'button', class: 'fiche', onclick: () => ouvrir(c) },
    c.points ? dessinTrace([c.points], SENTIERS.find((s) => s.id === vue.typeCircuit).sport) : h('span', { class: 'fiche-vide' }, icone('rando')),
    h('span', { class: 'fort' }, c.nom), h('span', { class: 'discret' }, detailCircuit(c))))),
  liste.length > vue.montres && h('li', {}, h('button', { type: 'button', class: 'fiche fiche-plus', onclick: () => { vue.montres += 15; rafraichir(); } }, 'En voir plus')));
  if (montres.length) { surligner(Math.min(vue.vu, montres.length - 1)); requestAnimationFrame(() => { const f = rail.children[vue.vu]; if (f && vue.vu) rail.scrollLeft = f.offsetLeft - rail.offsetLeft - 16; }); }
  // En arrivant, on cherche tout seul si la carte est assez près. Sinon, il faut d'abord choisir un coin.
  if (!vue.circuits && !vue.essaye && !vue.occupe) { vue.essaye = true; if (carte.zoomActuel() >= 11) setTimeout(ici); }
  return [entetePanneau('Circuits', '#/carte'),
    segments('Type', SENTIERS.map((s) => [s.id, s.nom]), vue.typeCircuit, (typeCircuit) => { Object.assign(vue, { typeCircuit, circuits: null, essaye: false }); rafraichir(); }),
    vue.circuits?.some((c) => c.distance) && segments('Longueur', LONGUEURS, vue.longueur, (longueur) => { Object.assign(vue, { longueur, montres: 15, vu: 0 }); rafraichir(); }),
    vue.circuits && h('p', { class: 'discret' }, liste.length ? `${pluriel(liste.length, 'circuit')} : fais défiler, puis touche celui qui te plaît.` : 'Aucun circuit ici. Déplace la carte ou change la longueur.'),
    liste.length > 0 && rail,
    h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: `bouton${vue.circuits ? ' secondaire' : ''}`, id: 'chercher-circuits', disabled: Boolean(vue.occupe), onclick: ici }, vue.circuits ? 'Chercher ici' : 'Sur cette carte'),
      h('button', { type: 'button', class: 'bouton secondaire', id: 'circuits-moi', disabled: Boolean(vue.occupe), onclick: autourDeMoi }, 'Autour de moi')),
    !vue.circuits && h('p', { class: 'discret' }, 'Cherche une ville en haut ou déplace la carte, puis lance la recherche.'),
    vue.circuits?.length > 0 && h('p', { class: 'discret' }, 'Sources : IGN (BD TOPO) et Waymarked Trails. Vérifie toujours le balisage sur place.')];
}

function favoris({ rafraichir }) {
  const fichier = h('input', { type: 'file', accept: '.gpx,application/gpx+xml', id: 'import-trajet', class: 'invisible', onchange: () => essayer(async () => {
    const f = fichier.files[0];
    if (!f) return;
    if (tropGros(f, 25)) { message('Ce fichier est trop gros.'); return; }
    const g = lireGpx(await f.text());
    if (g.erreur) { message(g.erreur); return; }
    const points = g.segments.flat().map((p) => p.slice(0, 3)), t = trajetDepuis(points, g.nom || f.name.replace(/\.gpx$/i, ''), vue.sport);
    await enregistrerTrajet(t);
    montrerTrajet(t); aller('#/carte/resultat'); rafraichir();
  }) });
  return [entetePanneau('Mes trajets', '#/carte'),
    !etat.trajets.length && h('p', { class: 'discret' }, 'Garde un trajet proposé ou importe un fichier GPX : il apparaîtra ici.'),
    h('ul', { class: 'liste' }, [...etat.trajets].sort((a, b) => b.modifieLe - a.modifieLe).map((t) => h('li', {}, h('button', { type: 'button', class: 'ligne', onclick: () => { montrerTrajet(t); aller('#/carte/resultat'); } },
      h('span', { class: 'jeton', 'data-sport': t.sport }, icone(t.sport)), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, t.nom),
        h('span', { class: 'discret' }, [`${nombre(t.distance, 1)} km`, t.denivele !== null && `${nombre(t.denivele)} m D+`].filter(Boolean).join(' · '))), icone('droite'))))),
    fichier, h('label', { class: 'bouton secondaire', for: 'import-trajet' }, 'Importer un fichier GPX')];
}
export function trajetDepuis(points, nom, sport) {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot((points[i][0] - points[i - 1][0]) * 111.2, (points[i][1] - points[i - 1][1]) * 111.2 * Math.cos((points[i][0] * Math.PI) / 180));
  const alts = points.map((p) => p[2]);
  return { id: nouvelId(), nom: nom.slice(0, 80) || 'Trajet', sport, points, distance: Math.round(d * 100) / 100, denivele: alts.some(Number.isFinite) ? Math.round(montee(alts)) : null, indications: [] };
}

function sorties({ rafraichir }) {
  const f = vue.sorties, avec = etat.activites.filter((a) => a.trace?.length);
  const montrees = filtrer(avec, { sport: f.sport, debut: f.jours ? ajouterJours(jourLocal(), 1 - Number(f.jours)) : '' });
  const presents = [...new Set(avec.map((a) => a.sport))];
  montrees.forEach((a) => carte.tracer('sorties', a.trace, { classe: `sport-${a.sport}`, titre: `${nomActivite(a)}, ${dateCourte(a.debut)}`, auClic: () => aller(`#/activite/${encodeURIComponent(a.id)}`) }));
  carte.cadrer(montrees.flatMap((a) => a.trace.flat()), `sorties|${f.sport}|${f.jours}|${montrees.length}`);
  return [entetePanneau('Mes sorties', '#/carte'),
    !avec.length ? h('p', { class: 'discret' }, 'Enregistre une sortie avec le GPS : tous tes tracés s’afficheront ici.') : [
      h('div', { class: 'filtres' },
        choix([['', 'Tous les sports'], ...presents.map((s) => [s, sportParId(s).nom])], f.sport, { id: 'sorties-sport', 'aria-label': 'Sport', onchange: (e) => { f.sport = e.target.value; rafraichir(); } }),
        choix([['', 'Depuis le début'], ['7', '7 derniers jours'], ['30', '30 derniers jours'], ['365', '12 derniers mois']], f.jours, { id: 'sorties-jours', 'aria-label': 'Période', onchange: (e) => { f.jours = e.target.value; rafraichir(); } })),
      h('p', { class: 'legende' }, presents.map((s) => h('span', {}, h('i', { class: `pastille-sport sport-${s}` }), sportParId(s).nom))),
      h('p', { class: 'discret' }, `${pluriel(montrees.length, 'sortie')} · ${nombre(montrees.reduce((t, a) => t + (a.distance || 0), 0), 1)} km. Touche un tracé pour l’ouvrir.`)]];
}
