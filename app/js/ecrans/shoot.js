// L'entraînement au shoot : les bases en dessins, les séances guidées, et la séance en cours où chaque tir se note d'un appui.
import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { barre } from '../interface/jauge.js';
import { courbe } from '../interface/courbe.js';
import { essayer, message } from '../interface/message.js';
import { terrain, legendeTirs } from '../interface/terrain.js';
import { cible, carteRates } from '../interface/cible.js';
import { dessinShoot, animerShoot, BOUGE } from '../interface/dessins-shoot.js';
import { pluriel, dateCourte } from '../interface/textes.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { BASES, NIVEAUX_SHOOT, SEANCES_SHOOT, SOURCES_SHOOT, SPOTS, TAILLES } from '../config/shoot.js';
import { avancement, endroit, etapesDe, fois, minutesTirs, passer, planFini, seanceShoot, totalTirs, tropDeTirs } from '../logique/shoot.js';
import { compter, zoneTir, ZONES } from '../logique/basket.js';
import { zonesDe, nomsZones } from '../logique/coach.js';
import { ZONES_CORPS } from '../config/coach.js';
import { jourLocal } from '../logique/dates.js';
import { nombre } from '../logique/nombres.js';
import { vibrer } from '../plateforme/voix.js';
import { nouvelleSeance, formulaireFin } from './fin-seance.js';
import { consignes, seancePrevue } from './consignes.js';
import { carteGuide } from './guide.js';
import { champsBasket, detailsBasket } from './terrains.js';
import { tableauZones } from './basket.js';

const pct = (c) => `${nombre(c.pct)} %`;
const vue = { etape: 0, jouer: true, taille: 1, serie: 10, ouverte: false };

// Les bases, une étape après l'autre. id : l'étape à ouvrir (à partir de 1).
export function ecranBases({ id, aller }) {
  const i = Math.min(BASES.length, Math.max(1, Number(id) || 1)) - 1, [dessin, titre, texte, essai] = BASES[i], image = dessinShoot(dessin, `${titre} : ${texte}`);
  if (vue.base !== i) { vue.base = i; setTimeout(() => { if (image.isConnected) animerShoot(image, dessin); }, 250); }
  const etape = (n) => aller(`#/shoot/bases/${n + 1}`);
  return { titre: 'Les bases du shoot', retour: '#/basket', contenu: [
    h('section', { class: 'carte pas-noeud' }, image,
      segments('Étape', BASES.map((_, n) => [n, String(n + 1)]), i, etape),
      h('h2', {}, titre), h('p', { class: 'consigne-noeud', 'aria-live': 'polite' }, texte),
      h('p', { class: 'essai-base' }, h('span', { class: 'fort' }, 'À essayer : '), essai),
      h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire', id: 'base-avant', disabled: i === 0, onclick: () => etape(i - 1) }, 'Avant'),
        h('button', { type: 'button', class: 'bouton', id: 'base-apres', onclick: () => (i < BASES.length - 1 ? etape(i + 1) : aller('#/shoot/seance/pres-du-panier')) }, i < BASES.length - 1 ? 'Étape suivante' : 'M’entraîner')),
      BOUGE.includes(dessin) && h('button', { type: 'button', class: 'lien', id: 'rejouer', onclick: () => animerShoot(image, dessin) }, icone('jouer'), 'Rejouer le geste')),
    h('section', { class: 'carte' }, h('h2', {}, 'Ce qui compte vraiment'), h('ul', { class: 'puces' }, [
      'Faire beaucoup de tirs, régulièrement. C’est ce qui fait le plus progresser.',
      'Faire toujours le même geste. Les bons tireurs lâchent le ballon presque à la même vitesse à chaque fois.',
      'Pas besoin d’un geste parfait : chacun a le sien. Ces bases servent à bien démarrer.',
      'Une seule chose à la fois. Penser à tout en même temps bloque le geste.'].map((t) => h('li', {}, t))),
      h('p', { class: 'discret' }, 'Dessiné pour tirer de la main droite. Tu tires de la gauche ? Inverse les côtés.'),
      h('p', { class: 'discret' }, 'Études lues : ', SOURCES_SHOOT.map(([nom, href], n) => [n > 0 && ', ', h('a', { class: 'lien-texte', href, target: '_blank', rel: 'noopener' }, nom)]), '.'))] };
}

export function ecranSeancesShoot() {
  return { titre: 'Séances de shoot', retour: '#/basket', contenu: [
    h('p', { class: 'discret' }, 'Cairn te dit où te mettre, tu notes chaque tir d’un appui. Commence par la première si tu n’en as jamais fait.'),
    NIVEAUX_SHOOT.map((nom, niveau) => h('section', { class: 'carte' }, h('h2', {}, nom), h('ul', { class: 'liste' }, SEANCES_SHOOT.filter((s) => s.niveau === niveau).map((s) => {
      const etapes = etapesDe(s), faites = fois(etat.activites, s.id), mieux = Math.max(...faites.map((f) => f.pct));
      return h('li', {}, h('a', { class: 'ligne ligne-noeud', href: `#/shoot/seance/${s.id}` }, h('span', { class: 'mini-terrain', 'aria-hidden': 'true' }, terrain([], { spots: s.etapes.map(endroit) })),
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, s.nom), h('span', { class: 'discret bloc' }, s.pour), h('span', { class: 'discret bloc' }, `${totalTirs(etapes)} tirs, environ ${minutesTirs(etapes)} min${faites.length ? ` · record ${nombre(mieux)} %` : ''}`)), icone('droite'))); }))))] };
}

const malAuTir = () => { const f = etat.profil?.forme?.find((x) => x.jour === jourLocal()); return f && { zones: zonesDe(f).filter((z) => ZONES_CORPS.find((x) => x.id === z.id)?.seances.includes('shoot')), malade: f.malade > 0 }; };
const regrouper = (etapes) => etapes.reduce((l, e) => { const d = l.at(-1); if (d?.spot === e.spot) d.n += e.n; else l.push({ ...e }); return l; }, []);
export function ecranSeanceShoot({ id, aller, rafraichir }) {
  const s = seanceShoot(id);
  if (!s) return null;
  const etapes = etapesDe(s, vue.taille), total = totalTirs(etapes), trop = tropDeTirs(total, etat.activites, jourLocal()), mal = malAuTir(), faites = fois(etat.activites, id), b = etat.brouillons.shoot;
  const commencer = () => essayer(async () => {
    if (b?.original) { message('Termine d’abord la séance que tu corriges.'); aller('#/shoot'); return; }
    const plan = { id, depart: b?.tirs.length ?? 0, etapes };
    await (b ? modifierBrouillon('shoot', { plan, position: null }) : nouvelleSeance('shoot', { tirs: [], position: null, plan }));
    aller('#/shoot');
  });
  return { titre: s.nom, retour: '#/shoot/seances', contenu: [
    h('section', { class: 'carte' }, terrain([], { spots: s.etapes.map(endroit), bas: 9.8 }), h('p', { class: 'fort' }, s.pour), h('p', {}, s.consigne),
      !s.test && segments('Longueur', TAILLES, vue.taille, (t) => { vue.taille = t; rafraichir(); }),
      h('p', {}, h('span', { class: 'fort' }, `${s.etapes.some((e) => e.but || e.suite) ? 'Jusqu’à ' : ''}${total} tirs`), h('span', { class: 'discret' }, ` · environ ${minutesTirs(etapes)} min, plus 5 min d’échauffement`)),
      mal?.zones.length > 0 && h('p', { class: 'avertissement' }, `Tu as noté une douleur ${nomsZones(mal.zones)} aujourd’hui. Laisse les tirs pour une autre fois.`),
      mal?.malade && h('p', { class: 'avertissement' }, 'Tu as noté que tu es malade. Repose-toi d’abord, les paniers attendront.'),
      trop && h('p', { class: 'avertissement' }, trop.plus ? `C’est nettement plus que ta plus grosse séance du mois (${pluriel(trop.plus, 'tir')}). Augmente petit à petit pour ton coude et ton épaule${s.test || vue.taille === 0.5 ? '' : ' : prends une séance plus courte'}.` : `Pour une première séance notée, c’est beaucoup. Commence ${s.test || vue.taille === 0.5 ? 'tranquillement, et arrête si ça tire dans le bras' : 'par la version courte'}.`),
      h('button', { type: 'button', class: 'bouton haut', id: 'commencer-shoot', onclick: commencer }, icone('jouer'), b && !b.original ? 'Ajouter à ma séance en cours' : 'Commencer'),
      h('p', { class: 'discret' }, 'Mal au coude, à l’épaule ou au poignet ? Tu arrêtes, même s’il reste des tirs.')),
    faites.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Mes résultats'), faites.length > 1 ? courbe(faites.map((f) => ({ date: f.date, valeur: f.pct })), '%', 0) : h('p', {}, h('span', { class: 'fort' }, `${faites[0].marques} sur ${faites[0].tentes}`), h('span', { class: 'discret' }, `, le ${dateCourte(faites[0].date)}. Refais-la pour voir ta courbe.`))),
    h('section', { class: 'carte' }, h('h2', {}, 'Dans l’ordre'), s.un ? h('p', {}, 'Un tir par endroit, dans le désordre exprès. Cairn te montre le suivant sur le terrain.')
      : h('ol', { class: 'etapes' }, regrouper(etapes).map((e) => h('li', {}, `${SPOTS[e.spot].nom} : ${e.but ? `jusqu’à ${pluriel(e.but, 'panier')}, ${e.n} tirs au plus` : e.suite ? `${e.suite} d’affilée, ${e.n} tirs au plus` : etapes[0].n === 2 ? `${e.n} tirs, deux par deux` : pluriel(e.n, 'tir')}`))))] };
}

function cartePlan(b, a) {
  const s = seanceShoot(b.plan.id), arreter = () => essayer(() => modifierBrouillon('shoot', { plan: null, position: null }));
  if (!s) return null;
  if (a.fini) return h('section', { class: 'carte avis', id: 'plan-fini' }, h('p', { class: 'fort' }, icone('coche'), ` ${s.nom} : c’est fait`), h('p', {}, a.tentes ? `${a.marques} sur ${a.tentes}, ${pct(a)}. Enregistre plus bas, ou continue librement.` : 'Aucun tir noté.'), h('button', { type: 'button', class: 'lien au-bord', onclick: arreter }, 'Continuer librement'));
  const { etape: e } = a, suite = a.suivante && SPOTS[a.suivante.spot].nom, but = e.but ? `${a.marques} sur ${e.but} paniers` : e.suite ? `${a.suite} d’affilée sur ${e.suite}` : e.n > 1 ? `Tir ${a.faits + 1} sur ${e.n}` : `Endroit ${a.i + 1} sur ${b.plan.etapes.length}`;
  return h('div', { class: 'plan-shoot', id: 'plan-shoot' },
    h('div', { class: 'entre' }, h('span', { class: 'discret' }, `${s.nom} · ${a.i + 1} sur ${b.plan.etapes.length}`), h('button', { type: 'button', class: 'lien au-bord', onclick: arreter }, 'Arrêter le guide')),
    h('h2', { 'aria-live': 'polite' }, SPOTS[e.spot].nom), barre((a.i + a.faits / e.n) / b.plan.etapes.length, 'Avancée de la séance'),
    h('p', {}, h('span', { class: 'fort' }, but), h('span', { class: 'discret' }, ` · ${suite ? `ensuite : ${suite}` : 'dernier endroit'}`)));
}

export function ecranShoot({ aller, rafraichir }) {
  const b = etat.brouillons.shoot;
  if (!b) return null;
  const a = b.plan && seanceShoot(b.plan.id) ? avancement(b.plan, b.tirs) : null, guide = a && !a.fini, position = guide ? endroit(a.etape) : b.position;
  const changer = (tirs, plus) => { // au changement d'endroit, le téléphone vibre
    if (guide) { const apres = avancement(b.plan, tirs); if (apres.i !== a.i && a.etape.n > 1) vibrer(apres.fini); }
    return modifierBrouillon('shoot', { tirs, ...plus, dernier: Date.now() });
  };
  const noter = (ok, sens) => essayer(() => {
    const actuel = etat.brouillons.shoot; // relu à chaque appui, pour ne perdre aucun tir
    if (actuel !== b && guide) return null; // l'endroit vient de changer : l'écran se redessine
    return changer([...actuel.tirs, { ...(guide ? position : actuel.position), ok, ...(sens && { r: sens }) }]);
  });
  const placer = (ou) => essayer(() => modifierBrouillon('shoot', { position: ou }));
  const noterSerie = (marques, tentes) => essayer(async () => {
    const actuel = etat.brouillons.shoot, lot = Array.from({ length: tentes }, (_, i) => ({ ...position, ok: i < marques }));
    await changer([...actuel.tirs, ...lot], { lots: [...(actuel.lots ?? []), [actuel.tirs.length, tentes]] });
    message(`${marques} sur ${tentes} noté.`);
  });
  // Une série notée d'un coup s'annule d'un coup.
  const lots = b.lots ?? [], lot = lots.at(-1), enLot = lot && lot[0] + lot[1] === b.tirs.length ? lot[1] : 1;
  const annuler = () => modifierBrouillon('shoot', { tirs: b.tirs.slice(0, -enLot), lots: enLot > 1 ? lots.slice(0, -1) : lots });
  const nomZone = position && ZONES.find((z) => z.id === zoneTir(position)).nom, total = compter(b.tirs);
  const seriePossible = position && !(guide && (a.etape.but || a.etape.suite || a.etape.n === 1)), tailles = guide ? [a.reste] : [5, 10, 15, 20], serie = tailles.includes(vue.serie) ? vue.serie : tailles[0];
  const details = () => {
    const c = etat.brouillons.shoot, plan = c.plan ? planFini(c.plan, c.tirs) : c.original && c.tirs === c.original.tirs ? c.original.plan : undefined;
    return c.tirs.length ? { sport: 'basket', tirs: c.tirs, plan, ...detailsBasket(c.terrain, c.avec) } : { erreur: 'Note au moins un tir avant d’enregistrer.' };
  };

  return { titre: b.original ? 'Modifier la séance' : 'Séance de shoot', retour: '#/basket', contenu: [
    b.prevue && carteGuide('shoot', seancePrevue(b.prevue)?.etapes),
    consignes(b.prevue, { ouvert: !b.tirs.length }),
    a?.fini && cartePlan(b, a),
    h('section', { class: 'carte', id: 'noter-tirs' },
      guide ? cartePlan(b, a) : h('p', {}, position ? [h('span', { class: 'fort' }, nomZone), h('span', { class: 'discret' }, ' · la position reste pour tes prochains tirs')] : 'Touche le terrain là où tu tires.'),
      terrain(guide ? b.tirs.slice(b.plan.depart) : b.tirs, { position, rayon: 0.6, ...(guide ? { suivant: a.suivante && endroit(a.suivante), bas: 9.8 } : { surTir: (x, y) => placer({ x, y }) }) }),
      cible(noter, !position),
      h('div', { class: 'deux-boutons' },
        h('button', { type: 'button', id: 'tir-rate', class: 'bouton secondaire', 'aria-label': 'Raté, sans dire où', disabled: !position, onclick: () => noter(false) }, 'Raté'),
        h('button', { type: 'button', id: 'tir-annuler', class: 'bouton secondaire', 'aria-label': enLot > 1 ? `Annuler les ${enLot} derniers tirs` : 'Annuler le dernier tir', disabled: !b.tirs.length, onclick: () => essayer(annuler) }, enLot > 1 ? `Annuler les ${enLot}` : 'Annuler')),
      guide ? h('button', { type: 'button', id: 'plan-passer', class: 'lien', onclick: () => essayer(() => modifierBrouillon('shoot', { plan: passer(b.plan, b.tirs) })) }, 'Passer à l’endroit suivant')
        : h('button', { type: 'button', id: 'tir-lf', class: 'bouton secondaire', 'aria-pressed': String(Boolean(position?.lf)), onclick: () => placer({ lf: true }) }, 'Lancer franc'),
      h('p', { class: 'discret' }, '« Raté » tout seul : quand tu n’as pas vu où il est parti.'),
      seriePossible && h('details', { class: 'encadre consignes', open: vue.ouverte, ontoggle: (e) => { vue.ouverte = e.target.open; } }, h('summary', {}, 'Noter une série d’un coup'),
        !guide && segments('Tirs tentés', tailles.map((n) => [n, String(n)]), serie, (n) => { vue.serie = n; vue.ouverte = true; rafraichir(); }),
        h('p', { class: 'discret', id: 'serie-aide' }, `Sur ${guide ? `les ${serie} qui restent ici` : `${serie} tirs`}, combien de marqués ?`),
        h('div', { class: 'grille-notes', role: 'group', 'aria-labelledby': 'serie-aide' }, Array.from({ length: serie + 1 }, (_, n) => h('button', { type: 'button', id: `serie-${n}`, 'aria-label': `${n} sur ${serie}`, onclick: () => noterSerie(n, serie) }, String(n)))))),
    !b.plan && !b.original && h('a', { class: 'carte avis identite lien-tuto', href: '#/shoot/seances' }, icone('basket'), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Pas d’idée ? Prends une séance guidée'), h('span', { class: 'discret' }, 'Tes tirs déjà notés restent')), icone('droite')),
    h('section', { class: 'carte' },
      h('p', {}, h('span', { class: 'fort' }, `${total.marques} sur ${total.tentes}`), h('span', { class: 'discret' }, total.tentes ? ` · ${pct(total)}` : '')),
      legendeTirs(), tableauZones(b.tirs)),
    carteRates(b.tirs, 'Mes ratés aujourd’hui'),
    formulaireFin(b, { retour: '#/basket', aller, plus: champsBasket(b, (x) => modifierBrouillon('shoot', x, { silencieux: true })), details }),
  ] };
}
