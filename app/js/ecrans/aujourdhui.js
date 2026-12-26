// L'accueil : une seule chose à faire en haut, puis ta semaine, ton rang et tes dernières séances.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { panorama } from '../interface/scene.js';
import { barre } from '../interface/jauge.js';
import { pastille } from '../interface/rang.js';
import { vues } from '../interface/vues.js';
import { carteSeance } from '../interface/seance.js';
import { dateLongue, nomActivite, pluriel } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { amisPossibles, aRepondre } from '../donnees/amis.js';
import { aDistance, sportParId } from '../config/sports.js';
import { RANGS } from '../config/seuils.js';
import { calculerProfil, phraseManque } from '../logique/profil.js';
import { estFaite } from '../logique/programme.js';
import { objectifAtteint, trierRecentes } from '../logique/journal.js';
import { ajouterJours, debutSemaine, jourLocal } from '../logique/dates.js';
import { duree } from '../logique/nombres.js';
import { objectifSemaine, derniereSauvegarde, sauvegardeAuto, premiersPasCaches, cacherPremiersPas, installationRefusee } from '../plateforme/preferences.js';
import { aInstaller } from '../plateforme/installation.js';
import { enPause, pauses } from './pauses.js';
import { avisCalendrier } from './calendrier.js';
import { cartesButs } from './buts.js';
import { cartePoint } from './point.js';
import { cartesKm } from './objectif-km.js';
import { avecTests } from '../logique/profil-coach.js';
import { resumeReprise } from './reprise.js';
import { avisDuJour } from './charge.js';
import { enCours, toutesEnCours, carteReprise, rangeeSports } from './lancer.js';

export const vuesAccueil = () => amisPossibles() && vues('Accueil', [['#/accueil', 'Moi'], ['#/amis', 'Mes amis', aRepondre() > 0 && 'Un ami attend ta réponse']]);

// Une seule proposition à la fois, de la plus urgente à la plus tranquille : [au-dessus, titre, texte, bouton, adresse].
export function aFaire() {
  const jour = jourLocal(), reprise = enCours();
  if (reprise) return ['En cours', reprise.nom, 'Elle t’attend, rien n’est perdu.', 'Reprendre', reprise.href];
  const prevue = etat.seances.filter((s) => s.date === jour && !s.laissee && !estFaite(s, etat.activites)).sort((a, b) => (a.heure ?? '99').localeCompare(b.heure ?? '99'))[0];
  if (prevue) return [prevue.heure ? `Au programme à ${prevue.heure.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '')}` : 'Au programme', prevue.titre, `${duree(prevue.duree)}, et une pierre de plus dans ta semaine.`, 'C’est parti', `#/prevue/${encodeURIComponent(prevue.id)}`];
  const retour = resumeReprise();
  if (retour?.quoi === 'oui' || retour?.quoi === 'repondre') return ['Ta reprise', retour.titre, retour.detail, retour.quoi === 'oui' ? 'Voir la séance' : 'Répondre', '#/reprise'];
  if (!etat.activites.length) return ['Première séance', 'Pose ta première pierre', 'Choisis un sport juste en dessous, et lance-toi.', 'Choisir mon sport', '#/sports'];
  const faite = trierRecentes(etat.activites).find((a) => a.debut.slice(0, 10) === jour);
  if (faite) return ['C’est fait pour aujourd’hui', 'Bien joué', `${nomActivite(faite)}, ${duree(faite.duree)}. Le repos fait aussi progresser.`, 'Voir ma séance', `#/activite/${encodeURIComponent(faite.id)}`];
  const avis = avisDuJour();
  if (avis.repos) return ['Aujourd’hui', 'Jour de repos', `${avis.raisons[0][0].toUpperCase()}${avis.raisons[0].slice(1)}.`, 'Voir ma semaine', '#/planning'];
  return ['Rien de prévu', 'On bouge aujourd’hui ?', 'Quatre questions, et le coach te propose ta séance.', 'Demander au coach', '#/coach'];
}
// Le haut de l'écran : ton cairn devant les montagnes, sous le ciel de l'heure qu'il est.
function affiche(pierres, aller) {
  const [sur, titre, texte, bouton, href] = aFaire();
  return h('section', { class: 'bandeau bandeau-accueil' }, panorama(pierres),
    h('div', { class: 'affiche-texte' }, h('p', { class: 'fort' }, sur), h('h2', {}, titre), h('p', {}, texte)),
    h('a', { class: 'bouton haut', href }, /^Voir|coach$/.test(bouton) ? null : icone('jouer'), bouton),
    rangeeSports(aller));
}

// La semaine en sept pierres : pleine si tu as bougé, en pointillés si une séance t'attend.
function semaine() {
  const jour = jourLocal(), lundi = debutSemaine(jour), but = objectifSemaine(), { faits, serie } = objectifAtteint(etat.activites, jour, but, pauses());
  const jours = Array.from({ length: 7 }, (_, i) => {
    const date = ajouterJours(lundi, i), faites = etat.activites.filter((a) => a.debut.slice(0, 10) === date).sort((a, b) => b.duree - a.duree);
    const prevue = !faites.length && date >= jour && etat.seances.find((s) => s.date === date && !s.laissee);
    const sport = faites.length ? sportParId(faites[0].sport).id : prevue ? prevue.sport : null;
    return h('li', { class: date === jour ? 'aujourdhui' : null }, h('span', { 'aria-hidden': 'true' }, 'LMMJVSD'[i]),
      h('span', { class: `galet${faites.length ? ' fait' : prevue ? ' prevu' : ''}`, 'data-sport': sport, role: 'img', 'aria-label': `${dateLongue(date)} : ${faites.length ? faites.map(nomActivite).join(', ') : prevue ? `${prevue.titre}, prévu` : 'rien'}` }, sport && icone(sport)));
  });
  return h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, 'Ma semaine'), h('a', { class: 'lien au-bord', href: '#/planning' }, 'Planning')),
    h('ol', { class: 'semaine' }, jours),
    h('p', { class: 'discret' }, enPause(jour) ? 'Semaine de pause : ta série et ta régularité ne bougent pas.'
      : [faits >= but ? `Objectif atteint : ${pluriel(faits, 'jour')} sur ${but}` : `${pluriel(faits, 'jour')} sur ${but} pour ton objectif`, serie > 1 && `${serie} semaines d’affilée`].filter(Boolean).join(' · ')));
}

function rang(c) {
  const proche = c.stats.filter((s) => s.manque && s.coef > 0 && s.valeur !== null).sort((a, b) => (b.score % 1) - (a.score % 1))[0];
  if (!c.global) return null;
  return h('a', { class: 'carte carte-rang', href: '#/profil' }, pastille(c.global.rang, true), h('div', { class: 'pousse' },
    h('p', { class: 'entre' }, h('span', { class: 'fort titre-rang' }, `Rang ${c.global.rang}`), h('span', { class: 'discret' }, `Niveau ${c.niveau}`)),
    barre(c.global.suivant ? c.global.part : 1, c.global.suivant ? `Chemin vers le rang ${c.global.suivant}` : 'Rang maximum'),
    proche && h('p', { class: 'discret' }, `Le plus proche : ${proche.stat.nom.toLowerCase()}, ${phraseManque(proche, etat.profil.poids).replace(/\.$/, '')}`)), icone('droite'));
}

export function ecranAujourdhui({ aller, rafraichir }) {
  const c = calculerProfil(etat, jourLocal()), recentes = trierRecentes(etat.activites).slice(0, 3), debute = !etat.activites.length && !premiersPasCaches();
  const aSauvegarder = etat.activites.length + etat.mesures.length >= 5 && Date.now() - Math.max(derniereSauvegarde() ?? 0, sauvegardeAuto()?.date ?? 0) > 14 * 86400000;
  return { titre: 'Aujourd’hui', bandeau: 'scene', contenu: [
    affiche(c.global ? RANGS.indexOf(c.global.rang) + 1 : 0, aller),
    toutesEnCours().slice(1).map(carteReprise),
    vuesAccueil(),
    aInstaller() && !installationRefusee() && h('a', { class: 'carte avis identite', href: '#/installer' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Installe Cairn sur ton téléphone'), h('span', { class: 'discret' }, 'Tu es encore sur le site. C’est gratuit, en une minute.')), icone('droite')),
    aSauvegarder && h('a', { class: 'carte avis identite', href: '#/reglages' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Sauvegarde tes données'), h('span', { class: 'discret' }, sauvegardeAuto() ? 'La sauvegarde automatique est en pause depuis 14 jours.' : 'Elles n’existent que sur ce téléphone.')), icone('droite')),
    avisCalendrier(),
    debute && premiersPas(rafraichir),
    semaine(),
    cartesButs(), cartesKm(),
    avecTests(etat.profil.sports) && cartePoint(rafraichir),
    rang(c),
    !debute && premiersPas(rafraichir),
    recentes.length > 0 && [h('div', { class: 'entre titre-liste' }, h('h2', {}, 'Dernières séances'), h('a', { class: 'lien au-bord', href: '#/journal' }, 'Tout voir')), recentes.map(carteSeance)],
  ] };
}

// Les premiers pas : la carte disparaît quand tout est fait, ou quand on la cache.
function premiersPas(rafraichir) {
  if (premiersPasCaches()) return null;
  // [titre, à quoi ça sert, adresse, texte du bouton, fait]
  const sports = etat.profil.sports ?? [], tests = avecTests(sports), basket = !sports.length || sports.includes('basket'), dehors = !sports.length || sports.some((s) => sportParId(s).distance), km = sports.find((s) => aDistance(sportParId(s)));
  const pas = [
    ['Note ta première séance', 'Choisis un sport, lance-toi, puis enregistre. Tu gagnes de l’XP et tu montes de niveau.', '#/sports', 'Choisir mon sport', etat.activites.length > 0],
    ['Présente-toi au coach', 'Ton niveau et tes anciennes blessures, comme une entorse : il s’adapte. Ça reste sur ton téléphone.', '#/coach/profil', 'Me présenter', Boolean(etat.profil.coach)],
    basket && ['Mesure ta détente', 'Contre un mur ou avec la caméra, en 2 minutes. C’est ta première stat avec un rang.', '#/stat/detente', 'Mesurer ma détente', etat.mesures.some((m) => m.stat === 'detente')],
    !tests && km && ['Donne-toi un objectif', 'Des kilomètres par mois, à ta mesure. Tu le vois avancer sur l’accueil.', `#/sport/${km}`, 'Choisir mon objectif', Object.keys(etat.profil.kmMois ?? {}).length > 0],
    (basket || sports.includes('course')) && ['Choisis tes idoles', `${basket ? 'Jordan, Curry, Wembanyama…' : 'Usain Bolt, Faith Kipyegon…'} Tu vois tes chiffres à côté des leurs.`, '#/modeles', 'Voir les idoles', etat.profil.modeles?.length > 0],
    dehors && ['Trouve un chemin', 'Des circuits balisés partout en France, avec le guidage par GPS.', '#/carte/circuits', 'Chercher un circuit', etat.trajets.length > 0 || etat.activites.some((a) => a.trace)],
  ].filter(Boolean), faits = pas.filter((x) => x[4]).length, prochain = pas.findIndex((x) => !x[4]);
  if (faits === pas.length) return null;
  return h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, 'Pour bien commencer'), h('span', { class: 'discret' }, `${faits} sur ${pas.length}`)),
    h('ol', { class: 'pas' }, pas.map(([titre, detail, href, texte, fait], i) => h('li', { class: fait ? 'faite' : i === prochain ? 'maintenant' : null },
      h('span', { class: 'numero' }, fait ? [icone('coche'), h('span', { class: 'invisible' }, 'Fait')] : i + 1),
      i === prochain ? h('div', { class: 'pas-texte' }, h('p', { class: 'fort' }, titre), h('p', { class: 'discret' }, detail), h('a', { class: 'bouton', href }, texte, icone('droite')))
        : h('a', { class: 'pas-texte', href }, h('span', { class: fait ? 'discret' : null }, titre), !fait && icone('droite'))))),
    h('button', { type: 'button', class: 'lien', onclick: () => { cacherPremiersPas(); rafraichir(); } }, 'Ne plus afficher'));
}
