// Trois questions, puis un conseil pour aujourd'hui.
import { h } from '../interface/dom.js';
import { segments } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerProfil, enregistrerSeance, supprimerSeance, nouvelId } from '../donnees/magasin.js';
import { QUESTIONS, LIMITES, BIEN_SAUTER } from '../config/coach.js';
import { conseil, aDesSauts, nombreDeSauts } from '../logique/coach.js';
import { estFaite } from '../logique/programme.js';
import { jourLocal } from '../logique/dates.js';
import { listeEtapes } from './consignes.js';

let brouillon = { jour: null };
const formes = () => etat.profil?.forme ?? [];
export function ecranCoach({ aller, rafraichir }) {
  const jour = jourLocal(), notee = formes().find((f) => f.jour === jour);
  if (brouillon.jour !== jour) brouillon = { jour, ...notee };
  const complete = QUESTIONS.every((q) => brouillon[q.id] !== undefined);
  const repondre = (id) => (v) => { brouillon = { ...brouillon, [id]: v };
    if (QUESTIONS.every((q) => brouillon[q.id] !== undefined)) essayer(() => enregistrerProfil({ forme: [...formes().filter((f) => f.jour !== jour), brouillon].slice(-LIMITES.gardes) })); else rafraichir(); };
  return { titre: 'Coach du jour', retour: '#/planning', contenu: [
    h('section', { class: 'carte' }, QUESTIONS.map((q) => h('div', { class: 'question' }, h('h2', {}, q.nom), segments(q.nom, q.choix, brouillon[q.id], repondre(q.id)))),
      h('p', { class: 'discret' }, 'Tes réponses restent sur ton téléphone.')),
    complete && avis(jour, aller)] };
}
function avis(jour, aller) {
  const seance = etat.seances.find((s) => s.date === jour && !s.laissee && !estFaite(s, etat.activites));
  const c = conseil({ forme: brouillon, formes: formes(), seance, activites: etat.activites, seances: etat.seances, emploi: etat.profil?.emploi ?? [] }, jour);
  const montree = c.nouvelle ?? seance, sauts = montree && nombreDeSauts(montree), ouvrir = (id) => aller(`#/prevue/${encodeURIComponent(id)}`);
  const poser = () => essayer(async () => {
    const id = seance?.id ?? nouvelId();
    await enregistrerSeance({ date: jour, ...seance, ...c.nouvelle, id });
    ouvrir(id); message(seance ? 'Séance adaptée.' : 'Séance ajoutée à aujourd’hui.', 'Annuler', () => (seance ? enregistrerSeance(seance) : supprimerSeance(id)));
  });
  const raisons = c.raisons.join(', ');
  return [
    c.medecin && h('section', { class: 'carte avis' }, h('p', { class: 'fort' }, 'Parles-en à un parent et à un médecin ou un kiné.'), h('p', {}, 'Une douleur qui revient ne passe pas en s’entraînant dessus.')),
    h('section', { class: 'carte' }, h('h2', {}, c.titre), h('p', {}, `${raisons[0].toUpperCase()}${raisons.slice(1)}.`),
      montree && !(c.repos && !c.nouvelle) && [h('h3', {}, `${c.repos ? 'Si tu veux bouger : ' : ''}${montree.titre}`), montree.etapes?.length > 0 && listeEtapes(montree),
        sauts > 0 && h('p', { class: 'fort' }, `Environ ${sauts} sauts en tout, pas plus.`)],
      c.nouvelle && h('button', { type: 'button', class: `bouton${c.repos ? ' secondaire' : ''}`, onclick: poser }, seance ? 'Adapter ma séance' : 'Ajouter à aujourd’hui'),
      !c.nouvelle && !c.repos && seance && h('button', { type: 'button', class: 'bouton', onclick: () => ouvrir(seance.id) }, 'Ouvrir ma séance'),
      c.repos && seance && h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => { await enregistrerSeance({ ...seance, laissee: true }); aller('#/planning'); message('Repos. La séance est laissée de côté.', 'Annuler', () => enregistrerSeance(seance)); }) }, 'Je me repose')),
    montree && aDesSauts(montree) && h('section', { class: 'carte' }, h('h2', {}, 'Bien sauter'), h('ul', { class: 'puces' }, BIEN_SAUTER.map((t) => h('li', {}, t)))),
    h('p', { class: 'discret' }, 'Le coach suit des règles simples, il ne remplace pas un médecin ni un entraîneur.')];
}
