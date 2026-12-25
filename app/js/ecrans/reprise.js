// Reprendre le sport après une blessure, étape par étape. Rien ne quitte le téléphone.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { segments } from '../interface/champs.js';
import { silhouette } from '../interface/silhouette.js';
import { essayer, message } from '../interface/message.js';
import { barre } from '../interface/jauge.js';
import { dateCourte } from '../interface/textes.js';
import { etat, enregistrerProfil, enregistrerSeance, nouvelId } from '../donnees/magasin.js';
import { SIGNES, PENDANT, LENDEMAIN, REUSSIES } from '../config/reprise.js';
import { situer, etapesDe, zoneReprise, enReprise, etatDuJour, seanceReprise, noter } from '../logique/reprise.js';
import { ajouterJours, jourLocal } from '../logique/dates.js';
import { commencerGuidee, listeEtapes } from './consignes.js';

const HAS = 'https://www.has-sante.fr/jcms/p_3460983/fr/entorse-du-ligament-collateral-lateral-ligament-lateral-externe-de-cheville-diagnostic-reeducation-et-reprise-de-l-activite-physique-et-de-la-pratique-sportive';
const depart = { zone: null, signes: null, vu: null };
const actuelle = () => etat.profil?.reprise;
const garder = (reprise) => enregistrerProfil({ reprise });
const formeDuJour = (jour) => etat.profil?.forme?.find((f) => f.jour === jour);
const prudence = (texte) => h('p', { class: 'avertissement' }, texte);
const MEDECIN = 'Montre-la à un médecin ou un kiné avant de continuer, et parles-en à un parent.';

export function ecranReprise({ aller, rafraichir }) {
  const r = actuelle();
  return { titre: 'Reprise', retour: '#/coach', contenu: enReprise(r) ? enCours(r, aller) : [r && !r.arretee && situer(r).finie && finie(r), commencer(rafraichir)] };
}

function commencer(rafraichir) {
  const choisir = (x) => { Object.assign(depart, x); rafraichir(); }, stop = depart.signes === 'oui';
  return h('section', { class: 'carte' }, h('h2', {}, 'Revenir après une blessure'),
    h('p', {}, 'Quatre étapes, de la marche au match. Tu passes à la suite quand tu n’as mal ni pendant, ni le lendemain. Pas selon une date.'),
    h('h3', {}, 'Qu’est-ce qui était blessé ?'), silhouette(depart.zone ? [depart.zone] : [], (zone) => choisir({ zone: depart.zone === zone ? null : zone })),
    depart.zone && [h('h3', {}, 'As-tu un de ces signes ?'), h('ul', { class: 'puces' }, SIGNES.map((t) => h('li', {}, t))),
      segments('Signes', [['non', 'Aucun'], ['oui', 'Au moins un']], depart.signes, (signes) => choisir({ signes }))],
    depart.zone && stop && prudence('Va voir un médecin d’abord. Si tu ne peux pas poser le pied, si c’est déformé ou après un choc à la tête, c’est aujourd’hui : appelle le 15 en cas de doute.'),
    depart.zone && depart.signes === 'non' && [h('h3', {}, 'Un médecin ou un kiné t’a vu ?'),
      segments('Médecin', [['oui', 'Oui, il est d’accord'], ['non', 'Pas encore']], depart.vu, (vu) => choisir({ vu })),
      depart.vu === 'oui' && h('p', { class: 'discret' }, 'S’il t’a donné ses propres exercices, ce sont eux qui comptent. Suis-les, et sers-toi de Cairn pour noter.'),
      depart.vu === 'non' && prudence(depart.zone === 'cheville' ? 'Une cheville tordue se montre, idéalement dans les 24 heures : mal soignée, elle recommence souvent. Prends rendez-vous, et ne dépasse pas la marche avant.' : 'Pour une vraie blessure, il décide quand tu reprends. Sans avis, n’avance que si c’était léger et que ça va déjà mieux.'),
      depart.vu && h('button', { type: 'button', class: 'bouton', id: 'commencer-reprise', onclick: () => essayer(async () => {
        await garder({ zone: depart.zone, debut: jourLocal(), vu: depart.vu === 'oui', notes: [] });
        Object.assign(depart, { zone: null, signes: null, vu: null });
        message('C’est parti, doucement.');
      }) }, 'Commencer à l’étape 1')],
    h('p', { class: 'discret' }, 'Ça reste sur ton téléphone, tes amis ne le voient pas. Cairn ne remplace pas un médecin. Avancer selon ce que tu sais refaire, et pas selon une date, c’est ce que conseille la ', h('a', { class: 'lien-texte', href: HAS, target: '_blank', rel: 'noopener' }, 'Haute Autorité de santé'), '. Regarder la douleur jusqu’au lendemain vient d’un ', h('a', { class: 'lien-texte', href: 'https://pubmed.ncbi.nlm.nih.gov/34158354/', target: '_blank', rel: 'noopener' }, 'accord d’experts de la cheville'), '.'));
}

const finie = (r) => h('section', { class: 'carte avis' }, h('h2', {}, 'Reprise terminée'), h('p', {}, `Les quatre étapes sont passées ${zoneReprise(r).de}. Tu peux refaire des matchs.`),
  h('p', { class: 'discret' }, 'Garde l’équilibre et les réceptions dans tes échauffements : c’est là que les rechutes s’évitent.'), h('a', { class: 'bouton secondaire', href: '#/coordination/detente' }, 'Voir la coordination'));

function enCours(r, aller) {
  const jour = jourLocal(), s = situer(r), l = etapesDe(r), e = l[s.etape], etatJour = etatDuJour(r, formeDuJour(jour), jour), seance = seanceReprise(r);
  const repondre = (note, texte) => essayer(async () => {
    const avant = actuelle(), apres = noter(avant, note), a = situer(avant), b = situer(apres);
    await garder(apres);
    message(b.finie ? 'Reprise terminée. Bravo pour la patience.' : b.etape > a.etape ? `Étape ${b.etape + 1} : ${l[b.etape].nom.toLowerCase()}.` : b.etape < a.etape ? 'On revient une étape en arrière.' : texte, 'Annuler', () => garder(avant));
  });
  const lancer = () => essayer(async () => {
    const deja = etat.seances.find((x) => x.date === jour && x.genre === 'reprise' && x.libre), x = { ...seance, id: deja?.id ?? nouvelId(), date: jour, libre: true };
    if (!etat.brouillons.guidee) await enregistrerSeance(x);
    const bonne = await commencerGuidee(x);
    aller('#/guidee');
    if (!bonne) message('Termine d’abord cette séance.');
  });
  const arreter = () => essayer(async () => { const avant = actuelle(); await garder({ ...avant, arretee: true }); message('Reprise arrêtée.', 'Annuler', () => garder(avant), 10); });
  const lendemain = s.attente?.jour < jour, faite = etatJour === 'demain';
  return [
    s.medecin && h('section', { class: 'carte avis' }, h('p', { class: 'fort' }, s.recul ? 'Tu as eu mal : on revient une étape en arrière.' : 'La douleur ne passe pas.'), h('p', {}, MEDECIN)),
    r.vu === false && s.etape > 0 && h('section', { class: 'carte avis' }, h('p', { class: 'fort' }, 'Un médecin ou un kiné t’a vu ?'), h('p', {}, 'La marche passe bien. Avant de courir ou de forcer, fais vérifier.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => garder({ ...actuelle(), vu: true })) }, 'Oui, il est d’accord')),
    lendemain && h('section', { class: 'carte' }, h('h2', {}, s.attente.jour === ajouterJours(jour, -1) ? 'Et depuis hier ?' : `Et après ta séance du ${dateCourte(s.attente.jour)} ?`),
      h('p', {}, `Mal ou gonflé ${zoneReprise(r).de}, le lendemain ?`), segments('Lendemain', LENDEMAIN, null, (apres) => repondre({ ...s.attente, apres }, apres ? 'On refait cette étape, sans se presser.' : 'C’est noté.'))),
    h('section', { class: 'carte' }, h('p', { class: 'discret' }, `Reprise ${zoneReprise(r).de}, étape ${s.etape + 1} sur ${l.length}`), h('h2', {}, e.nom), h('p', {}, e.but),
      barre(s.reussies / REUSSIES, 'Séances réussies'), h('p', { class: 'discret' }, `${s.reussies} séance${s.reussies > 1 ? 's' : ''} sans mal sur ${REUSSIES}`),
      !lendemain && !faite && [h('h3', {}, 'La séance du jour'), listeEtapes(seance),
        etatJour === 'mal' ? prudence('Tu as noté une douleur aujourd’hui : pas de séance de reprise. Repos, et on voit demain.')
          : etatJour === 'repos' ? prudence('Tu as eu vraiment mal à la dernière séance : laisse encore un jour ou deux de repos.')
          : h('button', { type: 'button', class: 'bouton', id: 'lancer-reprise', onclick: lancer }, 'Commencer, avec la voix')],
      etatJour === 'oui' && h('div', { class: 'question' }, h('h3', {}, 'Séance faite ? As-tu eu mal pendant ?'), segments('Pendant', PENDANT, null, (mal) => repondre({ jour, mal }, mal ? 'On refait cette étape, sans se presser.' : 'C’est noté. Demain, dis-moi comment ça va.'))),
      faite && [h('p', { class: 'fort' }, 'C’est fait pour aujourd’hui.'), h('p', {}, s.attente ? 'Reviens demain pour dire si ça a tiré ou gonflé : c’est cette réponse qui te fait avancer.' : 'Repos jusqu’à demain.')]),
    h('section', { class: 'carte' }, h('h2', {}, 'Le chemin'), h('ol', { class: 'pas' }, l.map((x, i) => h('li', { class: i < s.etape ? 'faite' : i === s.etape ? 'maintenant' : null },
      h('span', { class: 'numero' }, i < s.etape ? [icone('coche'), h('span', { class: 'invisible' }, 'Fait')] : i + 1), h('div', { class: 'pas-texte' }, h('p', { class: i === s.etape ? 'fort' : null }, x.nom), h('p', { class: 'discret' }, x.but))))),
      h('p', { class: 'discret' }, 'Une vraie douleur te ramène une étape avant. Une gêne te fait refaire la même.'),
      h('button', { type: 'button', class: 'lien', onclick: arreter }, 'Arrêter cette reprise'))];
}

// Le résumé montré par le coach et l'accueil. null : pas de reprise en cours.
export function resumeReprise() {
  const r = actuelle();
  if (!enReprise(r)) return null;
  const jour = jourLocal(), s = situer(r), e = etapesDe(r)[s.etape], quoi = etatDuJour(r, formeDuJour(jour), jour);
  return { quoi, titre: `Étape ${s.etape + 1} sur ${etapesDe(r).length} : ${e.nom.toLowerCase()}`, detail: { oui: e.but, demain: 'Séance faite. Reviens demain dire comment ça va.', repondre: 'Dis-moi si ça a tiré depuis ta dernière séance.', mal: 'Tu as mal aujourd’hui : repos.', repos: 'Encore un peu de repos.' }[quoi] };
}
export function lienReprise() {
  const x = resumeReprise();
  return h('a', { class: 'carte identite', href: '#/reprise', 'data-sport': 'muscu' }, h('span', { class: 'jeton' }, icone('coeur')),
    h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, x ? 'Ma reprise' : 'Je reviens de blessure'), h('span', { class: 'discret' }, x ? `${x.titre}. ${x.detail}` : 'Marcher, courir, sauter, jouer : on avance sans douleur')), icone('droite'));
}
