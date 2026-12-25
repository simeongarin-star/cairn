// « Quel jour sortir ? » : les 7 jours à venir comparés, avec la meilleure heure de chacun.
import { h } from '../interface/dom.js';
import { choixSport, segments } from '../interface/champs.js';
import { boutonEnvoi } from '../interface/boutons.js';
import { recherche } from '../interface/recherche.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateLongue } from '../interface/textes.js';
import { etat, enregistrerSeance, supprimerSeance, nouvelId } from '../donnees/magasin.js';
import { SPORTS, sportParId } from '../config/sports.js';
import { comparerJours, meilleurJour } from '../logique/quand.js';
import { jourLocal, ajouterJours, dateHeureLocale } from '../logique/dates.js';
import { meteoSortie } from '../plateforme/reseau.js';
import { accordPosition, positionActuelle } from '../plateforme/position.js';
import { carteSac } from './sac.js';

const vue = { sport: 'velo', duree: 60, lieu: null, meteo: null, lue: 0, etat: '', demande: false, ouvert: null };
const DUREES = [[60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h'], [300, '5 h']], UNE_HEURE = 3600000;
const ici = () => location.hash === '#/quand';
export const choisirQuand = (sport, duree = 60) => Object.assign(vue, { sport, duree: DUREES.map(([n]) => n).reduce((m, n) => (Math.abs(n - duree) < Math.abs(m - duree) ? n : m)) });
export const hh = (t) => t.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '');
const nomJour = (date) => (date === jourLocal() ? 'Aujourd’hui' : date === ajouterJours(jourLocal(), 1) ? 'Demain' : dateLongue(date));
const resume = (j) => [j.heure ? `Pars vers ${hh(j.heure)}` : null, j.prevision?.resume, ...j.raisons].filter(Boolean).join(' · ');

export function ecranQuand({ aller, rafraichir }) {
  const redessiner = () => { if (ici()) rafraichir(); };
  const chercher = async (lieu) => {
    Object.assign(vue, { etat: 'cherche', demande: true }); redessiner();
    try {
      vue.lieu = lieu ?? await positionActuelle().then((p) => ({ nom: 'Autour de moi', point: [p.lat, p.lon] }));
      vue.meteo = await meteoSortie(vue.lieu.point, 7); vue.lue = Date.now(); vue.etat = ''; vue.ouvert = null;
    } catch (e) { vue.etat = e.message; }
    redessiner();
  };
  if (vue.meteo && Date.now() - vue.lue > UNE_HEURE) { vue.meteo = null; vue.demande = false; }
  // Le téléphone ne pose la question de la position que si tu touches le bouton.
  if (!vue.demande) { vue.demande = true; if (vue.lieu) chercher(vue.lieu); else accordPosition().then((a) => { if (a === 'granted' && ici() && !vue.meteo && vue.etat !== 'cherche') chercher(null); }); }
  const jours = vue.meteo ? comparerJours({ meteo: vue.meteo, duree: vue.duree, sport: vue.sport, emploi: etat.profil?.emploi ?? [], vacances: etat.profil?.vacances ?? [], seances: etat.seances }, jourLocal(), dateHeureLocale().slice(11, 16)) : [], top = meilleurJour(jours);
  const planifier = (j) => essayer(async () => {
    const s = { id: nouvelId(), date: j.date, heure: j.heure, titre: vue.sport === 'basket' ? 'Basket dehors' : vue.sport === 'peche' ? 'Pêche' : `Sortie ${sportParId(vue.sport).nom.toLowerCase()}`, sport: vue.sport, duree: vue.duree };
    await enregistrerSeance(s); message(`${nomJour(j.date)}, ${hh(j.heure)} : c’est au planning.`, 'Annuler', () => supprimerSeance(s.id));
  });
  const deja = (j) => etat.seances.some((s) => s.date === j.date && s.heure === j.heure && s.sport === vue.sport);
  const detail = (j) => [j.prevision.alertes.map((a) => h('div', { class: `alerte-temps${a.fort ? ' forte' : ''}` }, icone(a.genre), h('div', { class: 'pousse' }, h('p', { class: 'fort' }, a.titre), h('p', {}, a.conseil)))),
    !j.prevision.alertes.length && h('p', {}, 'Ni pluie, ni orage, ni gros vent annoncés.'),
    j.loin && h('p', { class: 'discret' }, 'C’est loin : la prévision peut encore beaucoup changer. Regarde de nouveau la veille.'),
    deja(j) ? h('p', { class: 'fait' }, 'C’est au planning') : h('button', { type: 'button', class: 'bouton secondaire', onclick: () => planifier(j) }, 'Mettre au planning')];
  return { titre: 'Quel jour sortir ?', retour: '#/planning', contenu: [
    h('section', { class: 'carte par-trois' }, choixSport([...['velo', 'course', 'rando', 'marche'].map((id) => [id, SPORTS.find((s) => s.id === id).nom]), ['basket', 'Basket'], ['peche', 'Pêche']], vue.sport, (sport) => { vue.sport = sport; vue.ouvert = null; rafraichir(); }),
      vue.sport === 'basket' && h('p', { class: 'discret' }, 'Pour jouer dehors : la pluie compte plus, le terrain glisse.'), vue.sport === 'peche' && h('p', { class: 'discret' }, 'Le matin tôt et le soir comptent plus : ce sont souvent les meilleures heures.'),
      segments('Combien de temps', DUREES, vue.duree, (duree) => { vue.duree = duree; vue.ouvert = null; rafraichir(); }),
      h('div', { class: 'chercher-lieu' }, recherche((r) => chercher(r), vue.lieu?.nom === 'Autour de moi' ? '' : vue.lieu?.nom, 'Une ville, ou ta position')),
      (!vue.lieu || vue.lieu.nom !== 'Autour de moi') && boutonEnvoi('Utiliser ma position', () => chercher(null), `bouton${vue.meteo ? ' secondaire' : ''}`)),
    vue.etat && h('p', { class: vue.etat === 'cherche' ? 'attente' : 'discret', role: 'status' }, vue.etat === 'cherche' ? 'Je regarde les 7 prochains jours…' : vue.etat),
    top && h('section', { class: 'carte meilleur-jour', id: 'meilleur-jour' }, h('p', { class: 'discret' }, top.note >= 35 ? 'Le mieux' : 'Le moins mauvais'), h('h2', {}, `${nomJour(top.date)}, vers ${hh(top.heure)}`),
      h('p', {}, [top.niveau.nom, top.prevision.resume, `retour vers ${top.prevision.retour}`, ...top.raisons].filter(Boolean).join(' · ')), detail(top)),
    vue.meteo && !top && h('p', { class: 'fort' }, 'Aucun moment libre assez long cette semaine. Essaie une sortie plus courte.'),
    jours.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Tous les jours'), h('ul', { class: 'liste' }, jours.filter((j) => j !== top).map((j) => h('li', {}, j.heure
      ? h('details', { class: 'consignes jour-meteo', id: `jour-${j.date}`, open: vue.ouvert === j.date, ontoggle: (e) => { if (e.target.open) vue.ouvert = j.date; else if (vue.ouvert === j.date) vue.ouvert = null; } },
        h('summary', {}, h('span', { class: `niveau-jour ${j.niveau.id}` }, j.niveau.nom), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nomJour(j.date)), h('span', { class: 'discret' }, resume(j)))), detail(j))
      : h('div', { class: 'ligne' }, h('span', { class: 'niveau-jour' }, '–'), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nomJour(j.date)), h('span', { class: 'discret' }, `${j.raisons[0][0].toUpperCase()}${j.raisons[0].slice(1)}`))))))),
    top && !['basket', 'peche'].includes(vue.sport) && carteSac(vue.sport, vue.duree, top.prevision, { ouvert: false }),
    h('p', { class: 'discret' }, 'Calculé sur ton téléphone avec la météo, le soleil, ton emploi du temps et ton planning. Prévisions : ', h('a', { class: 'lien-texte', href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener' }, 'Open-Meteo'), '. Ta position est arrondie à 10 km.'),
    vue.sport === 'peche' && h('a', { class: 'bouton secondaire', href: '#/peche/meteo' }, 'Les heures selon le poisson visé')] };
}
