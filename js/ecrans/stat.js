import { h } from '../interface/dom.js';
import { champ, saisieNombre, montrerErreurs, segments } from '../interface/champs.js';
import { pastille } from '../interface/rang.js';
import { feterRang } from '../interface/montee.js';
import { essayer, message } from '../interface/message.js';
import { etat, ajouterMesure, supprimerMesure, nouvelId } from '../donnees/magasin.js';
import { courbe } from '../interface/courbe.js';
import { cartePauses } from './pauses.js';
import { carteBut } from './buts.js';
import { calculerProfil, phraseManque, phraseCalcul, afficherValeur } from '../logique/profil.js';
import { METHODES, mesurer, avecErreur, resumeMesure } from '../logique/mesures.js';
import { rang } from '../logique/rangs.js';
import { source, saisieEtonnante, commentConfirmer } from '../logique/fiabilite.js';
import { jourLocal, jourValide } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';
import { dateCourte } from '../interface/textes.js';
import { RANGS } from '../config/seuils.js';
import { raccourcis } from '../interface/bandeau.js';
import { lienTuto } from './tutos-tests.js';

const methodeChoisie = {};

export function ecranStat({ id, rafraichir }) {
  const calcul = calculerProfil(etat, jourLocal());
  const s = calcul.toutes.find((x) => x.stat.id === id), compte = calcul.stats.some((x) => x.stat.id === id);
  if (!s) return null;
  const { stat } = s;
  const paire = { detente: 'elan', elan: 'detente' }[id], autre = paire && calcul.toutes.find((x) => x.stat.id === paire);
  const limite = (r) => stat.sens === 'bas' ? `${nombre(stat.seuils[r], 2)} ou moins` : `${nombre(stat.seuils[r], 2)} et plus`;

  return { titre: stat.nom, retour: '#/profil', contenu: [
    h('section', { class: 'carte' },
      h('div', { class: 'rang-global' }, pastille(s.rang, true),
        h('div', { class: 'pousse' },
          h('p', { class: 'fort' }, s.valeur === null ? 'Pas encore de valeur' : avecErreur(afficherValeur(stat, s.valeur), s.historique.find((m) => m.valeur === s.valeur)?.details?.marge)),
          h('p', { class: 'discret' }, s.coef > 0 || !compte ? phraseManque(s, etat.profil?.poids) : 'Laissée de côté : elle ne compte pas dans ton rang.'),
          phraseCalcul(s) && h('p', { class: 'discret' }, phraseCalcul(s)),
          s.record !== null && h('p', { class: 'discret' }, `Record : ${afficherValeur(stat, s.record)}`))),
      source(s, etat.activites, jourLocal()) === 'confirmer' && h('p', { class: 'discret' }, `À prouver. ${s.rang === 'S' ? commentConfirmer(stat) : 'Ce progrès est très rapide : refais le test pour en être sûr.'}`),
      h('p', { class: 'discret' }, stat.aide),
      !compte && stat.id !== 'elan' && h('p', { class: 'discret' }, 'Elle est à part : ton rang global vient des stats de tes sports.')),
    autre && h('a', { class: 'carte avis', href: `#/stat/${paire}` }, autre.valeur === null ? `Mesure aussi ta ${paire === 'elan' ? 'détente avec élan' : 'détente sans élan'}` : `${paire === 'elan' ? 'Avec élan' : 'Sans élan'} : ${afficherValeur(autre.stat, autre.valeur)}`),
    lienTuto(stat.id),
    stat.filme && h('a', { class: 'bouton', href: `#/test/${stat.id}` }, 'Faire le test avec la caméra'),
    paire && h('section', { class: 'carte serree' }, raccourcis([['chrono', 'rando', 'Coordination pour sauter', 'Élan, appuis et réception, 5 minutes guidées', '#/coordination/detente']])),
    s.historique.length > 1 && h('section', { class: 'carte' }, h('h2', {}, 'Ma progression'),
      courbe(s.historique.map(({ date, valeur }) => ({ date, valeur })).reverse(), stat.unite, stat.decimales),
      stat.sens === 'bas' && h('p', { class: 'discret' }, 'Plus la courbe descend, plus tu es rapide.')),
    carteBut(s),
    s.historique.length === 1 && h('p', { class: 'discret' }, 'Ta courbe de progression apparaîtra à la 2e mesure.'),
    stat.id === 'regularite' && cartePauses(),
    stat.methodes.length > 0 && formulaireMesure(s, rafraichir),
    h('section', { class: 'carte' }, h('h2', {}, `Seuils (${stat.unite})`),
      h('table', {}, h('tbody', {}, [...RANGS].reverse().map((r) => h('tr', { class: r === s.rang ? 'actuel' : null },
        h('th', { scope: 'row' }, r), h('td', {}, r === 'E' ? 'en dessous du rang D' : limite(r)), h('td', {}, r === s.rang ? 'ton rang' : '')))))),
    s.historique.length > 0 && h('section', { class: 'carte' }, h('h2', {}, stat.champ ? 'Mes sorties' : 'Mes mesures'),
      h('ul', { class: 'liste' }, s.historique.slice(0, 40).map((m) => h('li', { class: 'ligne' },
        pastille(rang(stat, m.valeur)),
        h('span', { class: 'pousse' }, h('span', { class: 'fort' }, avecErreur(afficherValeur(stat, m.valeur), m.details?.marge)),
          h('span', { class: 'discret bloc' }, [dateCourte(m.date), resumeMesure(m)].filter(Boolean).join(' · '))),
        m.activite ? h('a', { class: 'lien', href: `#/activite/${encodeURIComponent(m.activite)}` }, 'Voir la séance') : h('button', { type: 'button', class: 'lien', 'aria-label': `Supprimer la mesure du ${dateCourte(m.date)}`, onclick: () => essayer(async () => {
          const annuler = await supprimerMesure(m.id);
          message('Mesure supprimée.', 'Annuler', annuler);
        }) }, 'Supprimer'))))),
  ] };
}

function formulaireMesure({ stat, historique }, rafraichir) {
  const methode = methodeChoisie[stat.id] ?? stat.methodes[0];
  const champs = METHODES[methode].champs(stat);
  const idMesure = nouvelId(); // préparé d'avance : un double appui n'enregistre pas deux fois
  const avis = h('p', { class: 'avertissement', role: 'status', hidden: true }), bouton = h('button', { class: stat.filme ? 'bouton secondaire' : 'bouton' }, 'Enregistrer');
  let verifiee = null; // la saisie étonnante déjà signalée : le deuxième appui l'enregistre
  const formulaire = h('form', { class: 'carte', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire));
    const details = Object.fromEntries(champs.map((c) => [c.id, lireNombre(v[c.id])]));
    const resultat = mesurer(stat, methode, details, etat.profil ?? {});
    const erreurs = {};
    if (resultat.erreur) erreurs[champs.at(-1).id] = resultat.erreur;
    if (!jourValide(v.date) || v.date > jourLocal()) erreurs.date = 'Choisis une date, au plus tard aujourd’hui.';
    if (montrerErreurs(formulaire, erreurs)) return;
    const doute = saisieEtonnante(stat, resultat.valeur, v.date, historique), cle = `${resultat.valeur}|${v.date}`;
    avis.hidden = !doute || verifiee === cle;
    if (!avis.hidden) { verifiee = cle; avis.textContent = `${doute} Si c’est juste, appuie encore.`; bouton.textContent = 'Enregistrer quand même'; return; }
    await essayer(async () => {
      const avant = calculerProfil(etat, jourLocal());
      await ajouterMesure({ id: idMesure, stat: stat.id, date: v.date, valeur: resultat.valeur, methode, details });
      const apres = calculerProfil(etat, jourLocal());
      feterRang(avant, apres);
      const rangDe = (c) => c.toutes.find((x) => x.stat.id === stat.id).rang;
      message([rangDe(apres) !== rangDe(avant) ? `${stat.nom} : rang ${rangDe(apres)}` : 'Mesure enregistrée',
        apres.xp > avant.xp && `+${apres.xp - avant.xp} XP`, apres.niveau > avant.niveau && `niveau ${apres.niveau}`].filter(Boolean).join(' · '));
    });
  } },
    h('h2', {}, 'Ajouter une mesure'),
    stat.methodes.length > 1 && segments('Méthode', stat.methodes.map((m) => [m, METHODES[m].nom]), methode, (m) => { methodeChoisie[stat.id] = m; rafraichir(); }),
    METHODES[methode].aide && h('p', { class: 'discret' }, METHODES[methode].aide),
    champs.map((c) => champ(c.nom, saisieNombre(null), { id: c.id })),
    champ('Date', h('input', { type: 'date', value: jourLocal(), max: jourLocal() }), { id: 'date' }),
    avis, bouton);
  return formulaire;
}
