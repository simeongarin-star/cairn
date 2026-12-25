// Enregistrement d'une sortie et navigation.
import { h } from '../interface/dom.js';
import { choixSport, segments } from '../interface/champs.js';
import { bloquer, debloquer } from '../interface/verrou.js';
import { panneau } from '../interface/panneau.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { altitude } from '../interface/altitude.js';
import * as carte from '../interface/carte.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import * as gps from '../donnees/enregistreur.js';
import { SPORTS_TRAJET, PROFILS } from '../config/cartes.js';
import { sportParId } from '../config/sports.js';
import { resumer, vitesseActuelle, enSegments, pasAnnonce, texteAnnonce } from '../logique/gps.js';
import { preparer, situer, metresLisibles, pointDeReprise, demiTour } from '../logique/navigation.js';
import { texteIndication, angleIndication, raccorder, tempsEstime, vitessePerso } from '../logique/trajets.js';
import { boutonEnvoi } from '../interface/boutons.js';
import { vitesse, nombre, duree } from '../logique/nombres.js';
import { itineraire } from '../plateforme/reseau.js';
import { dire as parler, seTaire, vibrer } from '../plateforme/voix.js';
import { voixActive, activerVoix, cartesGardees } from '../plateforme/preferences.js';
import { formulaireFin } from './fin-seance.js';
import { tableauKm } from './sports.js';
import { choisirSport } from './carte.js';
import { projet } from './sortie-prete.js';
import { boutonSos } from './sos.js';
import { consignes, seancePrevue } from './consignes.js';
import { carteMeteoSortie } from './meteo-sortie.js';
import { avisCourse } from './charge.js';
import { eauProche, poserEaux } from './eau.js';
import { plafondCourse } from '../logique/charge.js';
import { jourLocal } from '../logique/dates.js';
import { dansUneMontee, grossesMontees, monteeAAnnoncer, texteMontee } from '../logique/cotes.js';
import { morceaux, situerMorceau, titreMorceau, texteMorceau, TOUT_FAIT, PLUS_COURT } from '../logique/morceaux.js';

// Les étapes à chronométrer : celles de la séance prévue, ou celles choisies au départ.
const etapesDuChrono = () => { const prevues = seancePrevue(projet.prevue)?.etapes; return projet.sport !== 'course' ? null : morceaux(prevues) ? prevues : { 5: PLUS_COURT, 8: TOUT_FAIT }[projet.chrono] ?? null; };

let actualiser = null; // redessine tout l'écran de la sortie
let ecran = null; // les morceaux de l'écran à mettre à jour, ou null si l'écran est fermé
let suivre = true, nav = null, situation = null;

const chrono = (ms) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60) % 60, hh = Math.floor(s / 3600); return `${hh ? `${hh}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };

// Appelé à chaque nouvelle position, même si un autre écran est ouvert.
gps.ecouter(() => {
  const b = etat.brouillons.gps, p = gps.direct.derniere;
  if (b?.trajet && b.repriseLe && p) guider(b, p);
  if (b?.repriseLe && p) { annoncer(b); prevenirMontee(b); prevenirDuree(b); }
  dessiner();
});
setInterval(() => { battreMorceaux(); if (ecran) ecrireChiffres(); }, 1000);

let derniereVoix = 0, annonce = null;
const dire = (texte) => { derniereVoix = Date.now(); parler(texte); };
// Le chrono par morceaux. Il suit le temps de la sortie : une pause l'arrête aussi.
let morceauDit = null;
const ouEnEstOn = (b) => { const l = b?.etapes && morceaux(b.etapes); return l ? { liste: l, ...situerMorceau(l, gps.tempsActif(b) + (b.avance ?? 0)) } : null; };
function battreMorceaux() {
  const b = etat.brouillons.gps, s = b?.repriseLe && ouEnEstOn(b);
  if (!s) return;
  const cle = `${b.cle}|${s.fini ? 'fin' : s.i}`;
  if (morceauDit !== cle) { morceauDit = cle; dire(s.fini ? 'Séance terminée. Bravo.' : texteMorceau(s.morceau)); vibrer(s.morceau?.vite); return; }
  if (!s.fini && s.reste === 5 && s.suivant?.vite) dire('Prépare-toi.');
}
const passerMorceau = () => essayer(() => {
  const b = etat.brouillons.gps, s = ouEnEstOn(b);
  return s && !s.fini && modifierBrouillon('gps', { avance: (b.avance ?? 0) + s.liste.slice(0, s.i + 1).reduce((t, m) => t + m.secondes, 0) * 1000 - gps.tempsActif(b) - (b.avance ?? 0) });
});
function ecrireMorceau(b) {
  const s = ouEnEstOn(b), z = ecran.morceau;
  if (!s || !z) return;
  z.bloc.classList.toggle('vite', Boolean(s.morceau?.vite));
  z.nom.textContent = s.fini ? 'Séance terminée' : titreMorceau(s.morceau);
  z.reste.textContent = s.fini ? 'Bravo' : chrono(s.reste * 1000);
  z.suite.textContent = s.fini ? 'Marche un peu, puis touche Terminer.' : s.suivant ? `Ensuite : ${s.suivant.nom}` : 'Dernier morceau';
  z.passer.hidden = Boolean(s.fini);
}
// Tous les kilomètres, la voix dit où tu en es. Une direction passe toujours avant : l'annonce attend son tour.
function annoncer(b) {
  const palier = Math.floor(resumer(gps.direct.points).distance / 1000 / pasAnnonce(b.sport)) * pasAnnonce(b.sport);
  if (annonce?.cle !== b.cle) annonce = { cle: b.cle, palier }; // nouvelle sortie, ou appli rouverte en route
  if (palier <= annonce.palier || Date.now() - derniereVoix < 8000 || (b.trajet && situation?.prochaine?.dans < 100)) return;
  annonce.palier = palier;
  dire(texteAnnonce(palier, gps.tempsActif(b), b.sport));
}

// « Grosse montée dans 300 mètres » : une seule fois, et jamais par-dessus un virage tout proche.
function prevenirMontee(b) {
  if (!b.trajet || nav?.trajet !== b.trajet || !nav.rejoint || nav.fini || !situation || situation.hors || situation.prochaine?.dans < 100 || Date.now() - derniereVoix < 6000) return;
  const m = monteeAAnnoncer(nav.montees, situation.fait, nav.grimpees);
  if (m) { nav.grimpees.add(m.n); dire(texteMontee(m.montee, m.dans)); }
}
// À la course, une seule fois : tu viens de dépasser ce que tes jambes connaissent.
let limiteDite = null;
function prevenirDuree(b) {
  if (b.sport !== 'course' || b.prevue || limiteDite === b.cle || Date.now() - derniereVoix < 8000) return;
  const p = plafondCourse(etat.activites, jourLocal()), minutes = gps.tempsActif(b) / 60000;
  if (minutes < p.minutes) return;
  limiteDite = b.cle;
  if (minutes < p.minutes + 5) dire(`${p.minutes} minutes de course. ${p.longue ? 'C’est déjà plus que ta plus longue du mois' : 'Tu n’as pas couru depuis un mois'} : pense à rentrer, ou marche.`); // appli rouverte bien après : on se tait
}
function guider(b, p) {
  if (nav?.trajet !== b.trajet) { nav = { trajet: b.trajet, prep: preparer(b.trajet), montees: grossesMontees(b.trajet, b.sport), grimpees: new Set(), i: 0, rejoint: enRoute, dit: new Set(), horsDepuis: 0, echecs: 0, prochainEssai: enRoute ? Date.now() + ENTRE_DEUX : 0, fini: false }; enRoute = false; }
  if (p.precision > 60) return;
  const s = situation = situer(nav.prep, [p.lat, p.lon], nav.i, p.precision);
  nav.i = s.i;
  if (!s.hors && !nav.rejoint) { nav.rejoint = true; dire('C’est parti.'); }
  if (nav.fini) return;
  if (s.arrive) { nav.fini = true; dire('Tu es arrivé.'); return; }
  if (!s.hors) { nav.horsDepuis = 0; nav.echecs = 0; } else if (nav.rejoint) corriger(b, p);
  if (!s.hors && s.prochaine && s.prochaine.code !== 1) {
    const [loin, pres] = b.sport === 'velo' ? [150, 40] : [60, 15];
    const cle = `${s.prochaine.i}`;
    if (s.prochaine.dans <= pres && !nav.dit.has(`${cle}p`)) { nav.dit.add(`${cle}p`).add(cle); dire(texteIndication(s.prochaine)); }
    else if (s.prochaine.dans <= loin && !nav.dit.has(cle)) { nav.dit.add(cle); dire(`Dans ${metresLisibles(s.prochaine.dans).replace(' m', ' mètres')}, ${texteIndication(s.prochaine).toLowerCase()}`); }
  }
}

function ecrireChiffres() {
  const b = etat.brouillons.gps;
  if (!ecran || !b) return;
  ecrireMorceau(b);
  const r = resumer(gps.direct.points), ms = gps.tempsActif(b);
  const v = { temps: chrono(ms), distance: `${nombre(r.distance / 1000, 2)} km`, vitesse: b.repriseLe ? vitesse(vitesseActuelle(gps.direct.points, Date.now()), b.sport) : '–',
    moyenne: ms > 10000 ? vitesse(r.distance / 1000 / (ms / 3600000), b.sport) : '–', max: vitesse(r.vitesseMax, b.sport), montee: `${nombre(r.denivele)} m` };
  for (const [cle, texte] of Object.entries(v)) ecran.chiffres[cle].textContent = texte;
  const p = gps.direct.derniere;
  ecran.signal.textContent = gps.direct.erreur ?? (!p ? 'Recherche du GPS… Va dehors pour un meilleur signal.' : p.precision > 30 ? `Signal faible (à ${Math.round(p.precision)} m près) : j’attends une position plus sûre.` : !b.repriseLe ? 'En pause' : `GPS à ${Math.max(1, Math.round(p.precision))} m près`);
  ecran.signal.classList.toggle('erreur', Boolean(gps.direct.erreur));
}

function dessiner() {
  if (!ecran) return;
  const b = etat.brouillons.gps, p = gps.direct.derniere;
  ecrireChiffres();
  if (!b) return;
  carte.maPosition(p);
  carte.effacer('direct');
  const segs = enSegments(gps.direct.points).filter((s) => s.length > 1).map((s) => s.map((x) => [x.lat, x.lon]));
  if (segs.length) carte.tracer('direct', segs, { classe: 'direct' });
  if (p && suivre) carte.centrer([p.lat, p.lon], ecran.premier ? 16 : null);
  if (p) ecran.premier = false;
  if (b.trajet) ecrireGuide(b, p);
}

function ecrireGuide(b, p) {
  const zone = ecran.guide, s = situation;
  if (!p || !s || nav?.trajet !== b.trajet) { zone.replaceChildren(h('p', {}, 'J’attends ta position pour te guider.')); return; }
  const kmh = vitessePerso(etat.activites, b.sport).vitesse;
  const reste = `Reste ${nombre(s.reste / 1000, 1)} km, environ ${duree(Math.max(1, (s.reste / 1000 / kmh) * 60))}`;
  if (nav.fini) zone.replaceChildren(h('p', { class: 'fort' }, 'Tu es arrivé.'));
  else if (s.hors) {
    zone.replaceChildren(h('div', { class: 'pousse' }, h('p', { class: 'fort' }, nav.rejoint ? 'Tu n’es plus sur le trajet' : `Le trajet est à ${metresLisibles(s.ecart)}`), h('p', {}, reste)),
      h('button', { type: 'button', class: 'bouton', onclick: () => recalculer(b, p) }, nav.rejoint ? 'Recalculer' : 'M’y guider'));
  } else {
    const x = s.prochaine, cote = dansUneMontee(nav.montees, s.fait), fleche = h('span', { class: 'fleche' }, icone('fleche'));
    if (x) fleche.style.transform = `rotate(${angleIndication(x)}deg)`;
    zone.replaceChildren(fleche, h('div', { class: 'pousse' }, h('p', { class: 'fort' }, x ? `${metresLisibles(x.dans)} : ${texteIndication(x).toLowerCase()}` : 'Suis le tracé jusqu’au bout'), cote && h('p', {}, `Encore ${cote.reste} m à grimper, sur ${metresLisibles(cote.distance)}`), h('p', {}, reste)));
  }
}
// Tu t'es trompé de chemin : après quelques secondes hors du trajet, un nouveau chemin arrive tout seul.
const ATTENTE = 10000, ENTRE_DEUX = 40000; // ms : un écart très court ne compte pas, et on ne redemande pas sans arrêt
function corriger(b, p) {
  const t = Date.now();
  nav.horsDepuis ||= t;
  if (t - nav.horsDepuis < ATTENTE || t < (nav.prochainEssai ?? 0) || calcul) return;
  nav.prochainEssai = t + ENTRE_DEUX * (1 + (nav.echecs ?? 0)); // sans réseau, on essaie de moins en moins souvent
  if (!nav.echecs) dire('Tu n’es plus sur le trajet. Je cherche un autre chemin.');
  recalculer(b, p, true);
}
let enRoute = false; // le chemin vient de changer pendant la sortie : pas besoin de redire « C'est parti »
let calcul = false;
async function recalculer(b, p, seul = false) {
  if (calcul) return;
  calcul = true;
  const avant = nav;
  message('Je calcule le chemin pour rejoindre le trajet…');
  try {
    const ici = [p.lat, p.lon], i = pointDeReprise(nav.prep, ici, nav.i);
    const pts = b.trajet.points, detour = await itineraire([ici, pts[i]], PROFILS[b.sport]?.[0][0] ?? 'trekking');
    if (etat.brouillons.gps?.trajet !== b.trajet || (seul && avant === nav && !situation?.hors)) { calcul = false; return; } // trajet changé, ou déjà retrouvé tout seul
    await gps.changerTrajet(raccorder(detour, b.trajet, i));
    nav = null; situation = null; enRoute = true;
    dire('Nouveau chemin.');
    guider(etat.brouillons.gps, gps.direct.derniere);
    if (ecran) { poserTrajet(etat.brouillons.gps.trajet); dessiner(); }
    message('Nouveau chemin prêt.');
  } catch (e) {
    if (nav) { nav.echecs = (nav.echecs ?? 0) + 1; if (seul && nav.echecs === 1) dire('Je n’ai pas trouvé d’autre chemin. Reviens sur tes pas.'); }
    message(e.message);
  }
  calcul = false;
}
// « Ramène-moi au départ » : par le plus court (il faut du réseau), ou par où tu es venu.
let retourOuvert = false;
async function ramener(court) {
  const b = etat.brouillons.gps, p = gps.direct.derniere, segs = enSegments(gps.direct.points).map((s) => s.map((x) => [x.lat, x.lon, x.alt])), depart = segs[0]?.[0];
  if (!depart || !p) { message('J’attends ta position. Réessaie dans un instant.'); return; }
  const avant = b.trajet;
  let t = null;
  if (court) try { message('Je cherche le chemin du retour…'); t = { ...await itineraire([[p.lat, p.lon], depart], PROFILS[b.sport]?.[0][0] ?? 'trekking'), nom: 'Retour au départ', sport: b.sport }; } catch (e) { console.warn(e); }
  const secours = !t;
  t ??= demiTour([...segs, [[p.lat, p.lon, p.alt]]], b.sport);
  if (!t) { message('Tu es encore au départ.'); return; }
  if (!etat.brouillons.gps) return; // sortie terminée pendant le calcul
  const poser = async (x) => { await gps.changerTrajet(x); nav = null; situation = null; enRoute = true; if (ecran) carte.effacer('trajet'); actualiser?.(); };
  retourOuvert = false;
  await poser(t);
  dire(`${court && secours ? 'Pas de réseau. ' : ''}Je te ramène au départ, à ${String(Math.round(t.distance * 10) / 10).replace('.', ',')} kilomètres.`);
  message(court && secours ? 'Pas de réponse : je te ramène par où tu es venu.' : 'Retour au départ lancé.', 'Annuler', () => poser(avant), 10);
}
function poserTrajet(t) {
  carte.effacer('trajet');
  carte.tracer('trajet', [t.points], { classe: 'choisi' });
  carte.repere('trajet', t.points.at(-1), { classe: 'arrivee', titre: 'Arrivée' });
  poserEaux(t);
}
// « Eau la plus proche » : un détour, puis on retrouve le trajet d'avant d'un seul bouton.
let eauOuverte = false;
async function allerBoire(x) {
  const b = etat.brouillons.gps, p = gps.direct.derniere;
  if (!b || !p) return;
  const poser = async (trajet, avant) => { await gps.changerTrajet(trajet); await modifierBrouillon('gps', { avant }); nav = null; situation = null; enRoute = true; if (ecran) { carte.effacer('trajet'); carte.effacer('eaux'); } actualiser?.(); };
  let t = null;
  try { message('Je cherche le chemin…'); t = { ...await itineraire([[p.lat, p.lon], [x.lat, x.lon]], PROFILS[b.sport]?.[0][0] ?? 'trekking'), nom: 'Vers l’eau', sport: b.sport, versEau: true }; } catch (e) { message(`${e.message} Sur la carte, la goutte te montre où aller.`); return; }
  if (!etat.brouillons.gps) return; // sortie terminée pendant le calcul
  const avant = (b.trajet?.versEau ? b.avant : b.trajet) ?? null; // une 2e fontaine ne remplace pas ton vrai trajet
  eauOuverte = false;
  await poser(t, avant);
  dire(`Je te guide vers l’eau, à ${metresLisibles(t.distance * 1000).replace(' km', ' kilomètres').replace(' m', ' mètres')}.`);
}
const reprendreTrajet = () => essayer(async () => { const avant = etat.brouillons.gps.avant ?? null; await gps.changerTrajet(avant); await modifierBrouillon('gps', { avant: null }); nav = null; situation = null; enRoute = false; carte.effacer('trajet'); actualiser?.(); message(avant ? 'Tu as retrouvé ton trajet.' : 'Guidage arrêté. Ta sortie continue.'); });

// Ce que l'écran bloqué montre en grand.
function chiffresBloques() {
  const b = etat.brouillons.gps, m = ouEnEstOn(b);
  if (!b) return [];
  const km = resumer(gps.direct.points).distance / 1000, ms = gps.tempsActif(b);
  return [m && !m.fini ? [titreMorceau(m.morceau), chrono(m.reste * 1000)] : ['Temps', chrono(ms)], ['Distance', `${nombre(km, 2)} km`],
    [b.sport === 'course' ? 'Allure moyenne' : 'Moyenne', ms > 10000 ? vitesse(km / (ms / 3600000), b.sport) : '–']];
}
export function fermerGps() { ecran = null; actualiser = null; carte.prendreCarteGardee(null); debloquer(); }

export function ecranGps({ aller, rafraichir }) {
  ecran = null; actualiser = rafraichir;
  const b = etat.brouillons.gps;
  if (b?.fini) return bilanSortie(b, aller);
  const zone = carte.plan({ auGlisse: () => { suivre = false; } }, h('div', { class: 'carte-boutons bas' }, h('button', { type: 'button', class: 'rond', id: 'recentrer', 'aria-label': 'Recentrer sur moi', onclick: () => { suivre = true; dessiner(); } }, icone('position'))));
  if (!b) {
    const t = projet.trajet;
    carte.prendreCarteGardee(cartesGardees()[t?.id]?.zoom);
    if (t) { poserTrajet(t); carte.cadrer(t.points, `sortie|${t.nom}|${t.points.length}`); }
    return { titre: 'Sortie', plein: true, sansOnglets: true, sport: projet.sport, contenu: [zone, panneau('Nouvelle sortie',
      h('div', { class: 'panneau-titre' }, h('a', { class: 'rond', href: t ? '#/carte/resultat' : '#/sports', 'aria-label': 'Retour' }, icone('gauche')), h('h2', {}, t ? t.nom : 'Prêt à partir ?')),
      choixSport(SPORTS_TRAJET.map((s) => [s.id, s.nom]), projet.sport, (sport) => { projet.sport = sport; projet.prevue = null; rafraichir(); }), // autre sport : ce n'est plus la séance prévue
      consignes(projet.prevue, { classe: 'encadre' }),
      projet.sport === 'course' && !projet.prevue && !t && h('div', { class: 'choix-guide' }, h('p', { class: 'fort' }, icone('chrono'), 'Courir par morceaux ?'),
        segments('Morceaux', [['', 'Non'], ['5', '5 fois'], ['8', '8 fois']], projet.chrono, (x) => { projet.chrono = x; rafraichir(); }),
        projet.chrono && h('p', { class: 'discret' }, `10 min tranquille, ${projet.chrono} fois 1 min vite puis 1 min en trottinant, 5 min calme. La voix te dit quand changer.`)),
      !t && h('div', { class: 'choix-guide' }, h('p', { class: 'fort' }, icone('son'), 'Tu veux que la voix te guide ?'),
        h('div', { class: 'deux-boutons' }, h('a', { class: 'bouton secondaire', href: '#/carte/circuits' }, 'Un circuit'), h('a', { class: 'bouton secondaire', href: '#/carte/trajet', onclick: () => choisirSport(projet.sport) }, 'Un trajet'))),
      projet.sport === 'course' && !projet.prevue && avisCourse(t ? tempsEstime({ ...t, sport: 'course' }, etat.activites).minutes : null),
      carteMeteoSortie(t, projet.sport, rafraichir),
      h('p', { class: 'discret' }, 'Garde l’appli ouverte et l’écran allumé pendant la sortie. Pour le mettre dans ta poche, touche le cadenas : l’écran devient noir et ne réagit plus. N’éteins pas le téléphone, le GPS s’arrêterait.'),
      h('button', { type: 'button', class: 'bouton haut depart-gps', id: 'demarrer', onclick: () => essayer(async () => { suivre = true; nav = null; situation = null; morceauDit = null; await gps.demarrer(projet.sport, t, projet.prevue, etapesDuChrono()); projet.prevue = null; projet.chrono = ''; battreMorceaux(); if (t) dire('J’attends ta position.'); }) }, icone('jouer'), 'C’est parti'),
      t && h('button', { type: 'button', class: 'lien', onclick: () => { projet.trajet = null; rafraichir(); } }, 'Partir sans trajet'))] };
  }
  const chiffres = Object.fromEntries(['temps', 'distance', 'vitesse', 'moyenne', 'max', 'montee'].map((c) => [c, h('dd', {}, '–')]));
  const guide = h('div', { class: 'guide' }), signal = h('p', { class: 'discret', role: 'status' });
  const [nomM, resteM, suiteM] = ['p', 'p', 'p'].map((x, i) => h(x, { class: ['fort', 'grand-chrono', 'discret'][i], role: i === 1 ? 'timer' : null })), passer = h('button', { type: 'button', class: 'lien', id: 'passer-morceau', onclick: passerMorceau }, 'Passer');
  const morceau = b.etapes && { bloc: h('section', { class: 'morceau' }, h('div', { class: 'pousse' }, nomM, suiteM), resteM, passer), nom: nomM, reste: resteM, suite: suiteM, passer };
  ecran = { chiffres, guide, signal, morceau, premier: true };
  if (b.carte === undefined && b.trajet) modifierBrouillon('gps', { carte: b.trajet.id ?? null }, { silencieux: true }).catch(console.error); // un nouveau chemin garde la même carte
  carte.prendreCarteGardee(cartesGardees()[b.carte ?? b.trajet?.id]?.zoom);
  if (b.trajet) poserTrajet(b.trajet);
  if (gps.direct.reprise) { gps.direct.reprise = false; message('L’appli s’était fermée : ta sortie continue, rien n’est perdu.'); }
  const ligne = (nom, cle) => h('div', {}, h('dt', { class: 'discret' }, nom), chiffres[cle]);
  setTimeout(dessiner);
  return { titre: 'Sortie en cours', plein: true, sansOnglets: true, sport: b.sport, contenu: [b.trajet && guide, zone, panneau('Ta sortie',
    h('div', { class: 'entre' }, h('h2', {}, `${sportParId(b.sport).nom}${b.repriseLe ? '' : ' en pause'}`),
      h('div', { class: 'boutons-ronds' }, boutonSos('lien sos'), h('button', { type: 'button', class: 'rond', id: 'bloquer', 'aria-label': 'Bloquer l’écran', onclick: () => bloquer(chiffresBloques, () => document.getElementById('bloquer')?.focus()) }, icone('cadenas')),
      h('button', { type: 'button', class: 'rond', id: 'voix', 'aria-pressed': String(voixActive()), 'aria-label': voixActive() ? 'Couper la voix' : 'Activer la voix', onclick: () => { activerVoix(!voixActive()); seTaire(); rafraichir(); } }, icone(voixActive() ? 'son' : 'muet')))),
    morceau && morceau.bloc,
    h('dl', { class: 'chiffres direct' }, ligne('Temps', 'temps'), ligne('Distance', 'distance'), ligne(b.sport === 'course' ? 'Allure' : 'Vitesse', 'vitesse'), ligne('Moyenne', 'moyenne'), ligne('Max', 'max'), ligne('Montée', 'montee')),
    signal,
    consignes(b.prevue, { ouvert: false, classe: 'encadre' }),
    h('div', { class: 'deux-boutons' },
      b.repriseLe ? h('button', { type: 'button', id: 'pause', class: 'bouton secondaire haut', onclick: () => essayer(gps.mettreEnPause) }, 'Pause')
        : h('button', { type: 'button', id: 'pause', class: 'bouton haut', onclick: () => essayer(gps.reprendre) }, 'Reprendre'),
      h('button', { type: 'button', id: 'terminer', class: `bouton haut${b.repriseLe ? '' : ' secondaire'}`, onclick: () => essayer(async () => { seTaire(); await gps.terminer(); }) }, 'Terminer')),
    retourOuvert ? h('div', { class: 'encadre' }, h('p', { class: 'fort' }, 'Revenir au départ'),
      h('div', { class: 'deux-boutons' }, boutonEnvoi('Le plus court', () => ramener(true), 'bouton'), boutonEnvoi('Par où je suis venu', () => ramener(false))),
      b.trajet && h('p', { class: 'discret' }, 'Ça remplace le trajet que tu suis.'),
      h('button', { type: 'button', class: 'lien', onclick: () => { retourOuvert = false; rafraichir(); } }, 'Fermer'))
      : h('button', { type: 'button', class: 'bouton secondaire', id: 'ramener', onclick: () => { retourOuvert = true; rafraichir(); } }, icone('accueil'), 'Ramène-moi au départ'),
    (b.avant || b.trajet?.versEau) && h('button', { type: 'button', class: 'bouton', id: 'reprendre-trajet', onclick: reprendreTrajet }, b.avant ? 'Reprendre mon trajet' : 'Arrêter de me guider'),
    eauOuverte ? h('div', { class: 'encadre' }, h('p', { class: 'fort' }, 'Eau la plus proche'), eauProche(gps.direct.derniere, allerBoire, rafraichir), h('button', { type: 'button', class: 'lien', onclick: () => { eauOuverte = false; rafraichir(); } }, 'Fermer'))
      : h('button', { type: 'button', class: 'bouton secondaire', id: 'eau-proche', onclick: () => { eauOuverte = true; rafraichir(); } }, icone('goutte'), 'Eau la plus proche'),
    h('a', { class: 'lien', href: '#/carte' }, 'Voir la carte sans arrêter'))] };
}

function bilanSortie(b, aller) {
  const a = gps.versActivite(), points = a.trace.flat();
  const zone = carte.plan({ classe: 'plan-moyen' });
  if (points.length > 1) { carte.tracer('sorties', a.trace, { classe: `sport-${a.sport}` }); carte.cadrer(points, `fin|${b.cle}|${points.length}`); }
  const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));
  return { titre: 'Sortie terminée', contenu: [
    h('section', { class: 'carte' }, zone,
      h('dl', { class: 'chiffres' }, chiffre('Distance', `${nombre(a.distance, 2)} km`), chiffre('Temps', chrono(b.actif)), chiffre('Montée', `${nombre(a.denivele)} m`),
        chiffre('Moyenne', b.actif > 10000 ? vitesse(a.distance / (b.actif / 3600000), a.sport) : '–'), chiffre('Max', vitesse(a.vitesseMax, a.sport))),
      altitude(a.trace), tableauKm(a),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(gps.reprendre) }, 'Continuer la sortie')),
    formulaireFin({ ...b, duree: b.duree ?? String(Math.max(1, Math.round(b.actif / 60000))) }, { retour: '#/journal', aller,
      details: () => (points.length > 1 ? a : { erreur: 'Pas assez de positions GPS pour enregistrer cette sortie. Tu peux l’ajouter à la main dans le journal.' }) })] };
}
