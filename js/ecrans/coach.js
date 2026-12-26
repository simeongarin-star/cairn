// Quatre questions, puis un conseil pour aujourd'hui.
import { h } from '../interface/dom.js';
import { silhouette } from '../interface/silhouette.js';
import { dateCourte, pluriel } from '../interface/textes.js';
import { segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerProfil, enregistrerSeance, supprimerSeance, nouvelId } from '../donnees/magasin.js';
import { QUESTIONS, LIMITES, BIEN_SAUTER, URGENCES } from '../config/coach.js';
import { aDesSauts, conseil, nombreDeSauts, suiviZones } from '../logique/coach.js';
import { estFaite } from '../logique/programme.js';
import { jourLocal } from '../logique/dates.js';
import { aQuiMontrer } from '../logique/profil-coach.js';
import { lienProfilCoach } from './coach-profil.js';
import { listeEtapes } from './consignes.js';
import { lienReprise } from './reprise.js';
import { carteCharge, monde, phrase } from './charge.js';

let brouillon = { jour: null };
const formes = () => etat.profil?.forme ?? [];
export function ecranCoach({ aller, rafraichir }) {
  const jour = jourLocal(), notee = formes().find((f) => f.jour === jour);
  if (brouillon.jour !== jour) brouillon = { jour, ...(notee && { malade: 0, ...notee }) };
  const zones = brouillon.zones ?? [], fini = () => QUESTIONS.every((q) => brouillon[q.id] !== undefined), complete = fini();
  const garder = () => {
    if (fini()) essayer(() => enregistrerProfil({ forme: [...formes().filter((f) => f.jour !== jour), brouillon].slice(-LIMITES.gardes) })); else rafraichir();
  };
  const repondre = (id) => (v) => { const { zones: z, ...reste } = brouillon; brouillon = { ...reste, [id]: v, ...(z && (id !== 'douleur' || v > 0) && { zones: z }) }; garder(); };
  const basculer = (id) => { const l = brouillon.zones ?? []; brouillon = { ...brouillon, zones: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] }; garder(); }; // relu à chaque appui : deux appuis rapides comptent tous les deux
  return { titre: 'Coach du jour', retour: '#/planning', contenu: [
    h('section', { class: 'carte' }, QUESTIONS.map((q) => h('div', { class: 'question' }, h('h2', {}, q.nom), segments(q.nom, q.choix, brouillon[q.id], repondre(q.id)),
      q.id === 'douleur' && brouillon.douleur > 0 && [h('p', { class: 'fort' }, 'Où ça ?'), silhouette(zones, basculer),
        h('p', { class: 'discret' }, zones.length ? 'Le coach change seulement ce qui tire dessus.' : 'Touche la zone : le coach changera seulement les exercices concernés.'), h('p', { class: 'avertissement' }, URGENCES)])),
      brouillon.malade === 2 && h('p', { class: 'avertissement' }, 'Avec de la fièvre, le sport peut abîmer le cœur. Attends 8 jours avant de forcer à nouveau. Essoufflé au repos, mal à la poitrine ou malaise : appelle le 15.'),
      h('p', { class: 'discret' }, 'Tes réponses restent sur ton téléphone.')),
    lienReprise(), complete && avis(jour, aller), lienProfilCoach(), carteCharge(), suivi(jour)] };
}
// Est-ce que ça passe, ou est-ce que ça dure ?
function suivi(jour) {
  const l = suiviZones(formes(), jour);
  if (!l.length) return null;
  const mot = ['rien', 'une gêne', 'mal'];
  return h('section', { class: 'carte' }, h('h2', {}, 'Mes douleurs, 14 derniers jours'), l.map(({ zone, jours, notes, fois }) => h('div', { class: 'pile' },
    h('p', { class: 'entre' }, h('span', { class: 'fort' }, zone.nom), h('span', { class: 'discret' }, pluriel(fois, 'jour'))),
    h('div', { class: 'suivi-mal', role: 'img', 'aria-label': `${zone.nom} : ${notes.map((n, i) => n > 0 && `${mot[n]} le ${dateCourte(jours[i])}`).filter(Boolean).join(', ')}` }, notes.map((n) => h('span', { class: [null, 'gene', 'fort-mal'][n ?? 0] }))))),
    h('p', { class: 'discret' }, 'Rouge clair : une gêne. Rouge : mal. Si une zone revient plus de 3 jours, montre-la à un médecin ou un kiné.'));
}
function avis(jour, aller) {
  const seance = etat.seances.find((s) => s.date === jour && !s.laissee && s.genre !== 'souplesse' && !estFaite(s, etat.activites));
  const c = conseil({ ...monde(), forme: brouillon, seance }, jour);
  const montree = c.nouvelle ?? seance, sauts = montree && nombreDeSauts(montree), ouvrir = (id) => aller(`#/prevue/${encodeURIComponent(id)}`);
  const poser = () => essayer(async () => {
    const id = seance?.id ?? nouvelId();
    await enregistrerSeance({ date: jour, ...seance, ...c.nouvelle, id });
    ouvrir(id); message(seance ? 'Séance adaptée.' : 'Séance ajoutée à aujourd’hui.', 'Annuler', () => (seance ? enregistrerSeance(seance) : supprimerSeance(id)));
  });
  return [
    c.medecin && h('section', { class: 'carte avis' }, h('p', { class: 'fort' }, aQuiMontrer(etat.profil?.coach)), h('p', {}, 'Une douleur qui revient ne passe pas en s’entraînant dessus.')),
    h('section', { class: 'carte' }, h('h2', {}, c.titre), h('p', {}, phrase(c.raisons)),
      montree && !(c.repos && !c.nouvelle) && [h('h3', {}, `${c.repos ? 'Si tu veux bouger : ' : ''}${montree.titre}`), montree.etapes?.length > 0 && listeEtapes(montree),
        sauts > 0 && h('p', { class: 'fort' }, `Environ ${sauts} sauts en tout, pas plus.`)],
      c.repos && !c.nouvelle && !c.malade && !(brouillon.douleur > 0) && h('a', { class: 'lien au-bord', href: '#/souplesse' }, 'Envie de bouger un peu ? 5 min de souplesse'),
      c.nouvelle && h('button', { type: 'button', class: `bouton${c.repos ? ' secondaire' : ''}`, onclick: poser }, seance ? 'Adapter ma séance' : 'Ajouter à aujourd’hui'),
      !c.nouvelle && !c.repos && seance && h('button', { type: 'button', class: 'bouton', onclick: () => ouvrir(seance.id) }, 'Ouvrir ma séance'),
      c.repos && seance && h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => { await enregistrerSeance({ ...seance, laissee: true }); aller('#/planning'); message('Repos. La séance est laissée de côté.', 'Annuler', () => enregistrerSeance(seance)); }) }, 'Je me repose')),
    montree && aDesSauts(montree) && h('section', { class: 'carte' }, h('h2', {}, 'Bien sauter'), h('ul', { class: 'puces' }, BIEN_SAUTER.map((t) => h('li', {}, t)))),
    h('p', { class: 'discret' }, 'Le coach ne remplace ni un médecin ni un entraîneur.')];
}
