import { h } from '../interface/dom.js';
import { choix, segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { terrain, legendeTirs } from '../interface/terrain.js';
import { dateCourte, resumeActivite, pluriel } from '../interface/textes.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { progresTirs, parZone, compter, tirsDuJeu, moyennesMatchs, zoneTir } from '../logique/basket.js';
import { avantApres, compterRates, ratesParPlace } from '../logique/shoot.js';
import { carteRates } from '../interface/cible.js';
import { filtrer, trierRecentes } from '../logique/journal.js';
import { jourLocal, ajouterJours } from '../logique/dates.js';
import { nombre, duree } from '../logique/nombres.js';
import { bandeau, raccourcis } from '../interface/bandeau.js';
import { nouvelleSeance } from './fin-seance.js';
import { courbe } from '../interface/courbe.js';
import { habitudesDe } from './terrains.js';

const vue = { jours: '30', zone: 'jeu', montrer: 'tirs' };
// Une partie repliée, qui reste ouverte tant qu'on ne la referme pas.
const ouverts = new Set();
const pli = (cle, titre, contenu) => contenu && h('details', { class: 'carte consignes', id: `pli-${cle}`, open: ouverts.has(cle), ontoggle: (e) => { if (e.target.open) ouverts.add(cle); else ouverts.delete(cle); } }, h('summary', {}, titre), contenu);
// Une zone : sa petite courbe, sa réussite récente et ce qui a changé. La toucher l'affiche en grand.
function ligneZone(z, nom, seances, rafraichir) {
  const de = (l) => l.filter((t) => (z === 'jeu' ? !t.lf : zoneTir(t) === z)), points = progresTirs(seances, z), c = compter(de(seances.flatMap((a) => a.tirs))), m = avantApres(seances, jourLocal(), de), ecart = m && Math.round(m.apres.pct - m.avant.pct);
  const vals = points.map((p) => p.valeur), min = Math.min(...vals), max = Math.max(...vals), xy = vals.map((v, i) => `${(4 + (i * 62) / Math.max(1, vals.length - 1)).toFixed(1)},${(24 - (20 * (v - min)) / Math.max(1, max - min)).toFixed(1)}`);
  return h('button', { type: 'button', id: `progres-${z}`, class: 'zone-progres', 'aria-pressed': String(vue.zone === z), onclick: () => { vue.zone = z; rafraichir(); } },
    h('span', { class: 'fort' }, nom), h('svg', { viewBox: '0 0 70 28', 'aria-hidden': 'true' }, xy.length > 1 && h('polyline', { points: xy.join(' ') }), xy.length > 0 && h('circle', { cx: xy.at(-1).split(',')[0], cy: xy.at(-1).split(',')[1], r: 3 })),
    h('span', { class: 'zone-pct' }, h('span', { class: 'fort bloc' }, `${nombre((m?.apres ?? c).pct)} %`), h('span', { class: 'discret' }, m ? (ecart ? `${ecart > 0 ? '+' : '−'}${Math.abs(ecart)} en 4 sem.` : 'stable') : pluriel(c.tentes, 'tir'))));
}
// La réussite au fil des séances, dans tout le jeu ou dans une seule zone.
function carteProgres(basket, rafraichir) {
  const seances = trierRecentes(basket.filter((a) => a.tirs?.length)).reverse(), tous = seances.flatMap((a) => a.tirs);
  if (tous.length < 20) return null;
  const zones = [['jeu', 'Tout le jeu'], ...parZone(tous).filter((z) => z.tentes).map((z) => [z.zone.id, z.zone.nom])];
  if (!zones.some(([z]) => z === vue.zone)) vue.zone = 'jeu';
  const points = progresTirs(seances, vue.zone), ecart = points.length > 1 ? Math.round(points.at(-1).valeur - points[0].valeur) : 0;
  return h('div', { class: 'pile' },
    h('h3', {}, zones.find(([z]) => z === vue.zone)[1]),
    points.length > 1 ? [courbe(points, '%', 0), h('p', { class: 'discret' }, ecart > 0 ? `${pluriel(ecart, 'point')} de plus qu’au début.` : ecart < 0 ? `${pluriel(-ecart, 'point')} de moins qu’au début. Ça monte et ça descend : regarde sur plusieurs semaines.` : 'Stable depuis le début.')]
      : h('p', { class: 'discret' }, 'Pas encore assez de tirs dans cette zone pour une courbe.'),
    h('div', { class: 'zones-progres', role: 'group', 'aria-label': 'Choisir la zone' }, zones.map(([z, nom]) => ligneZone(z, nom, seances, rafraichir))),
    h('p', { class: 'discret' }, 'Touche une zone pour voir sa courbe.'));
}
const pct = (c) => (c.tentes ? `${nombre(c.pct)} %` : '–');

export const tableauZones = (tirs) => h('ul', { class: 'barres zones' }, parZone(tirs).map((z) => h('li', {},
  h('span', {}, z.zone.nom),
  h('span', { class: 'piste piste-pleine' }, h('span', { class: z.tentes ? 'barre' : null, largeur: `${z.pct ?? 0}%` })),
  h('span', { class: 'valeur' }, z.tentes ? `${z.marques}/${z.tentes} · ${pct(z)}` : '–'))));

export function ecranBasket({ rafraichir, aller }) {
  const basket = etat.activites.filter((a) => a.sport === 'basket');
  const debut = vue.jours ? ajouterJours(jourLocal(), 1 - Number(vue.jours)) : '';
  const tirs = trierRecentes(filtrer(basket, { debut }).filter((a) => a.tirs)).reverse().flatMap((a) => a.tirs);
  const matchs = trierRecentes(basket.filter((a) => a.match));
  const m = moyennesMatchs(matchs);
  const jeu = compter(tirsDuJeu(tirs)), ratesNotes = compterRates(tirs).total;
  const chiffre = (nom, valeur) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, valeur));

  return { titre: 'Basket', retour: '#/sports', bandeau: true, contenu: [
    bandeau('basket', 'Note tes tirs un par un et vois d’où tu marques le mieux.', h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => {
      if (!etat.brouillons.shoot) await nouvelleSeance('shoot', { tirs: [], position: null });
      aller('#/shoot');
    }) }, etat.brouillons.shoot ? `Reprendre ma séance de shoot (${pluriel(etat.brouillons.shoot.tirs.length, 'tir')})` : 'Commencer une séance de shoot'),
    h('div', { class: 'deux-boutons' },
      h('a', { class: 'bouton secondaire', href: '#/activite/match' }, 'Ajouter un match'),
      h('a', { class: 'bouton secondaire', href: '#/stat/detente' }, 'Test de détente'))),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes matchs'),
      !m && h('p', { class: 'discret' }, 'Aucun match pour l’instant.'),
      m && h('p', { class: 'discret' }, `Moyennes sur ${pluriel(m.nombre, 'match')}`),
      m && h('dl', { class: 'chiffres' }, chiffre('Points', nombre(m.points, 1)), chiffre('Rebonds', nombre(m.rebonds, 1)), chiffre('Passes', nombre(m.passes, 1)), m.minutes !== null && chiffre('Minutes jouées', duree(m.minutes)), m.dix !== null && chiffre('Pts pour 10 min', nombre(m.dix, 1)),
        m.interceptions !== null && chiffre('Interceptions', nombre(m.interceptions, 1)), m.contres !== null && chiffre('Contres', nombre(m.contres, 1))),
      m?.paniers.length > 0 && h('ul', { class: 'barres zones' }, m.paniers.map((p) => h('li', {}, h('span', {}, p.nom), h('span', { class: 'piste piste-pleine' }, h('span', { class: 'barre', largeur: `${p.pct}%` })), h('span', { class: 'valeur' }, `${p.marques}/${p.tentes} · ${nombre(p.pct)} %`)))),
      m?.resultats.some(Boolean) && h('p', { class: 'fort' }, [pluriel(m.resultats[0], 'victoire'), pluriel(m.resultats[1], 'défaite'), m.resultats[2] > 0 && `${m.resultats[2]} à égalité`].filter(Boolean).join(' · ')),
      m && h('ul', { class: 'liste' }, matchs.slice(0, 5).map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
        h('span', { class: 'pousse' }, h('span', { class: 'fort' }, dateCourte(a.debut)), h('span', { class: 'discret bloc' }, resumeActivite(a))), icone('droite')))))),
    h('section', { class: 'carte serree' }, raccourcis([['basket', 'basket', 'Séances de shoot guidées', 'Douze séances, l’endroit suivant s’affiche tout seul', '#/shoot/seances'], ['coche', 'rando', 'Les bases du shoot', 'Sept étapes en dessins', '#/shoot/bases'], ['chrono', 'basket', 'Coordination au ballon', 'Mains, regard et pieds, 5 minutes guidées', '#/coordination/basket'], ['chrono', 'rando', 'Coordination pour sauter', 'Rythme, équilibre, élan et réception', '#/coordination/detente'], ['chrono', 'peche', 'Souplesse et retour au calme', 'Chevilles, hanches et dos, après la séance', '#/souplesse']])),
    pli('terrains', 'Mes terrains', h('div', { class: 'pile' },
      etat.terrains.length ? h('ul', { class: 'liste' }, etat.terrains.map((t) => { const n = basket.filter((a) => a.terrain === t.id).length;
        return h('li', {}, h('a', { class: 'ligne', href: `#/terrain/${encodeURIComponent(t.id)}` }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, t.nom), h('span', { class: 'discret' }, n ? pluriel(n, 'séance') : 'Pas encore joué')), icone('droite'))); }))
        : h('p', { class: 'discret' }, 'Garde les terrains où tu joues pour voir tes jours, tes heures et avec qui.'),
      h('a', { class: 'bouton secondaire', href: '#/basket/terrains' }, 'Trouver un terrain'))),
    pli('habitudes', 'Quand et avec qui', habitudesDe(basket)),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes tirs'),
      choix([['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '3 derniers mois'], ['', 'Depuis le début']], vue.jours,
        { id: 'tirs-jours', 'aria-label': 'Période', onchange: (e) => { vue.jours = e.target.value; rafraichir(); } }),
      tirs.length ? [
        h('p', {}, h('span', { class: 'fort' }, `${pct(jeu)} dans le jeu`), h('span', { class: 'discret' }, ` · ${jeu.marques} sur ${jeu.tentes}`)),
        ratesNotes > 0 && segments('Montrer', [['tirs', 'Réussite'], ['rates', 'Où je rate']], vue.montrer, (x) => { vue.montrer = x; rafraichir(); }),
        ratesNotes > 0 && vue.montrer === 'rates' ? [terrain(tirs, { rates: ratesParPlace(tirs) }), h('p', { class: 'discret' }, 'La flèche montre où partent tes ratés. Un point : ça part partout.')] : [terrain(tirs), legendeTirs(), tableauZones(tirs)]]
        : h('p', { class: 'discret' }, 'Aucun tir sur cette période. Lance une séance et touche le terrain là où tu tires.')),
    vue.montrer === 'rates' && carteRates(tirs),
    pli('progres', 'Mes progrès, zone par zone', carteProgres(basket, rafraichir)),
  ] };
}
