import { h } from '../interface/dom.js';
import { choix, segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { terrain, legendeTirs } from '../interface/terrain.js';
import { dateCourte, resumeActivite, pluriel } from '../interface/textes.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { parZone, compter, tirsDuJeu, moyennesMatchs, zoneTir, ZONES } from '../logique/basket.js';
import { filtrer, trierRecentes } from '../logique/journal.js';
import { jourLocal, ajouterJours } from '../logique/dates.js';
import { nombre, duree } from '../logique/nombres.js';
import { bandeau } from '../interface/bandeau.js';
import { nouvelleSeance, formulaireFin } from './fin-seance.js';
import { consignes } from './consignes.js';
import { champsBasket, detailsBasket, carteHabitudes } from './terrains.js';

const vue = { jours: '30', serie: 10, ouverte: false };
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
  const jeu = compter(tirsDuJeu(tirs));
  const chiffre = (nom, valeur) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, valeur));

  return { titre: 'Basket', retour: '#/sports', bandeau: true, contenu: [
    bandeau('basket', 'Note tes tirs un par un et vois d’où tu marques le mieux.', h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => {
      if (!etat.brouillons.shoot) await nouvelleSeance('shoot', { tirs: [], position: null });
      aller('#/shoot');
    }) }, etat.brouillons.shoot ? `Reprendre ma séance de shoot (${pluriel(etat.brouillons.shoot.tirs.length, 'tir')})` : 'Commencer une séance de shoot'),
    h('div', { class: 'deux-boutons' },
      h('a', { class: 'bouton secondaire', href: '#/activite/match' }, 'Ajouter un match'),
      h('a', { class: 'bouton secondaire', href: '#/stat/detente' }, 'Test de détente'))),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes terrains'),
      etat.terrains.length ? h('ul', { class: 'liste' }, etat.terrains.map((t) => { const n = basket.filter((a) => a.terrain === t.id).length;
        return h('li', {}, h('a', { class: 'ligne', href: `#/terrain/${encodeURIComponent(t.id)}` }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, t.nom), h('span', { class: 'discret' }, n ? pluriel(n, 'séance') : 'Pas encore joué')), icone('droite'))); }))
        : h('p', { class: 'discret' }, 'Garde les terrains où tu joues pour voir tes jours, tes heures et avec qui.'),
      h('a', { class: 'bouton secondaire', href: '#/basket/terrains' }, 'Trouver un terrain')),
    carteHabitudes(basket),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes tirs'),
      choix([['7', '7 derniers jours'], ['30', '30 derniers jours'], ['90', '3 derniers mois'], ['', 'Depuis le début']], vue.jours,
        { id: 'tirs-jours', 'aria-label': 'Période', onchange: (e) => { vue.jours = e.target.value; rafraichir(); } }),
      tirs.length ? [
        h('p', {}, h('span', { class: 'fort' }, `${pct(jeu)} dans le jeu`), h('span', { class: 'discret' }, ` · ${jeu.marques} sur ${jeu.tentes}`)),
        terrain(tirs), legendeTirs(), tableauZones(tirs)]
        : h('p', { class: 'discret' }, 'Aucun tir sur cette période. Lance une séance et touche le terrain là où tu tires.')),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes matchs'),
      !m && h('p', { class: 'discret' }, 'Aucun match pour l’instant.'),
      m && h('p', { class: 'discret' }, `Moyennes sur ${pluriel(m.nombre, 'match')}`),
      m && h('dl', { class: 'chiffres' }, chiffre('Points', nombre(m.points, 1)), chiffre('Rebonds', nombre(m.rebonds, 1)), chiffre('Passes', nombre(m.passes, 1)), chiffre('Temps de jeu', duree(m.duree))),
      m && h('ul', { class: 'liste' }, matchs.slice(0, 5).map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
        h('span', { class: 'pousse' }, h('span', { class: 'fort' }, dateCourte(a.debut)), h('span', { class: 'discret bloc' }, resumeActivite(a))), icone('droite')))))),
  ] };
}

export function ecranShoot({ aller, rafraichir }) {
  const b = etat.brouillons.shoot;
  if (!b) return null;
  const noter = (ok) => essayer(() => {
    const actuel = etat.brouillons.shoot; // relu à chaque appui, pour ne perdre aucun tir
    return modifierBrouillon('shoot', { tirs: [...actuel.tirs, { ...actuel.position, ok }], dernier: Date.now() });
  });
  const placer = (position) => essayer(() => modifierBrouillon('shoot', { position }));
  const noterSerie = (marques, tentes) => essayer(async () => {
    const actuel = etat.brouillons.shoot, lot = Array.from({ length: tentes }, (_, i) => ({ ...actuel.position, ok: i < marques }));
    await modifierBrouillon('shoot', { tirs: [...actuel.tirs, ...lot], lots: [...(actuel.lots ?? []), [actuel.tirs.length, tentes]], dernier: Date.now() });
    message(`${marques} sur ${tentes} noté.`);
  });
  // Une série notée d'un coup s'annule d'un coup.
  const lots = b.lots ?? [], lot = lots.at(-1), enLot = lot && lot[0] + lot[1] === b.tirs.length ? lot[1] : 1;
  const annuler = () => modifierBrouillon('shoot', { tirs: b.tirs.slice(0, -enLot), lots: enLot > 1 ? lots.slice(0, -1) : lots });
  const nomZone = b.position && ZONES.find((z) => z.id === zoneTir(b.position)).nom;
  const total = compter(b.tirs);

  return { titre: b.original ? 'Modifier la séance' : 'Séance de shoot', retour: '#/basket', contenu: [
    consignes(b.prevue, { ouvert: !b.tirs.length }),
    h('section', { class: 'carte' },
      h('p', {}, b.position ? [h('span', { class: 'fort' }, nomZone), h('span', { class: 'discret' }, ' · la position reste pour tes prochains tirs')] : 'Touche le terrain là où tu tires.'),
      terrain(b.tirs, { position: b.position, rayon: 0.6, surTir: (x, y) => placer({ x, y }) }),
      h('div', { class: 'deux-boutons' },
        h('button', { type: 'button', id: 'tir-rate', class: 'bouton secondaire haut', disabled: !b.position, onclick: () => noter(false) }, 'Raté'),
        h('button', { type: 'button', id: 'tir-ok', class: 'bouton haut', disabled: !b.position, onclick: () => noter(true) }, 'Marqué')),
      h('div', { class: 'deux-boutons' },
        h('button', { type: 'button', id: 'tir-lf', class: 'bouton secondaire', 'aria-pressed': String(Boolean(b.position?.lf)), onclick: () => placer({ lf: true }) }, 'Lancer franc'),
        h('button', { type: 'button', id: 'tir-annuler', class: 'bouton secondaire', disabled: !b.tirs.length, onclick: () => essayer(annuler) }, enLot > 1 ? `Annuler les ${enLot}` : 'Annuler le dernier')),
      b.position && h('details', { class: 'encadre consignes', open: vue.ouverte, ontoggle: (e) => { vue.ouverte = e.target.open; } }, h('summary', {}, 'Noter une série d’un coup'),
        segments('Tirs tentés', [5, 10, 15, 20].map((n) => [n, String(n)]), vue.serie, (n) => { vue.serie = n; vue.ouverte = true; rafraichir(); }),
        h('p', { class: 'discret', id: 'serie-aide' }, `Sur ${vue.serie} tirs, combien de marqués ?`),
        h('div', { class: 'grille-notes', role: 'group', 'aria-labelledby': 'serie-aide' }, Array.from({ length: vue.serie + 1 }, (_, n) => h('button', { type: 'button', id: `serie-${n}`, 'aria-label': `${n} sur ${vue.serie}`, onclick: () => noterSerie(n, vue.serie) }, String(n)))))),
    h('section', { class: 'carte' },
      h('p', {}, h('span', { class: 'fort' }, `${total.marques} sur ${total.tentes}`), h('span', { class: 'discret' }, total.tentes ? ` · ${pct(total)}` : '')),
      legendeTirs(), tableauZones(b.tirs)),
    formulaireFin(b, { retour: '#/basket', aller, plus: champsBasket(b, (x) => modifierBrouillon('shoot', x, { silencieux: true })), details: () => (etat.brouillons.shoot.tirs.length ? { sport: 'basket', tirs: etat.brouillons.shoot.tirs, ...detailsBasket(etat.brouillons.shoot.terrain, etat.brouillons.shoot.avec) } : { erreur: 'Note au moins un tir avant d’enregistrer.' }) }),
  ] };
}
