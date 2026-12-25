// Fin commune aux séances en direct (shoot, muscu) : durée, notes, enregistrer ou abandonner.
import { h } from '../interface/dom.js';
import { champ, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { arreterRepos } from '../interface/repos.js';
import { etat, modifierBrouillon, abandonnerBrouillon, terminerBrouillon, supprimerSeance, nouvelId } from '../donnees/magasin.js';
import { calculerProfil } from '../logique/profil.js';
import { dateHeureLocale, jourLocal } from '../logique/dates.js';
import { lireNombre } from '../logique/nombres.js';
import { noterBilan } from './bilan-seance.js';
import { choixEffort } from './charge.js';

// cle : futur identifiant de l'activité, fixé dès le début. Un double appui n'enregistre qu'une fois.
export const nouvelleSeance = (id, plus) => modifierBrouillon(id, { cle: nouvelId(), debut: dateHeureLocale(), depart: Date.now(), dernier: Date.now(), ...plus });

// Rouvre une séance déjà enregistrée pour la corriger.
export async function rouvrir(id, activite, plus, aller, adresse) {
  if (etat.brouillons[id]) { message('Termine ou abandonne d’abord ta séance en cours.'); return; }
  await modifierBrouillon(id, { debut: activite.debut, duree: String(activite.duree), notes: activite.notes ?? '', effort: activite.effort ?? null, original: activite, ...plus });
  aller(adresse);
}

export function formulaireFin(b, { details, retour, aller, plus = null, effort = true }) {
  const minutes = b.duree ?? String(Math.max(1, Math.round((b.dernier - b.depart) / 60000)));
  const garder = (cle) => (e) => modifierBrouillon(b.id, { [cle]: e.target.value }, { silencieux: true });
  const formulaire = h('form', { class: 'carte', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire));
    const duree = lireNombre(v['fin-duree']);
    const contenu = details();
    const erreurs = {};
    if (!(duree >= 1 && duree <= 1440)) erreurs['fin-duree'] = 'Indique une durée entre 1 et 1 440 minutes.';
    if (montrerErreurs(formulaire, erreurs)) return;
    if (contenu.erreur) { message(contenu.erreur); return; }
    await essayer(async () => {
      const avant = calculerProfil(etat, jourLocal());
      const faite = await terminerBrouillon(b.id, { id: b.cle, ...b.original, ...contenu, ...(b.prevue && { prevue: b.prevue }), debut: b.debut, duree, notes: v['fin-notes'].trim(), ...(effort && { effort: Number(v.effort) || undefined }) });
      const apres = calculerProfil(etat, jourLocal());
      arreterRepos();
      if (b.original) { aller(retour); message('Séance modifiée.'); return; }
      noterBilan(faite, avant, apres, retour);
      aller(`#/activite/${encodeURIComponent(faite.id)}`);
    });
  } },
    h('h2', {}, 'Terminer'),
    champ('Durée (min)', saisieNombre(minutes, { onchange: garder('duree') }), { id: 'fin-duree' }),
    effort && choixEffort(b.effort, (x) => modifierBrouillon(b.id, { effort: x }, { silencieux: true })),
    plus,
    champ('Notes', h('textarea', { rows: 2, maxlength: 1000, value: b.notes ?? '', onchange: garder('notes') }), { id: 'fin-notes', aide: 'Facultatif' }),
    !b.original && h('p', { class: 'discret' }, 'Elle ira dans ton journal, te donnera de l’XP et mettra tes records à jour.'),
    h('button', { class: 'bouton' }, 'Enregistrer la séance'),
    h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => {
      const libre = etat.seances.find((s) => s.id === b.prevue && s.libre); // lancée sur un coup de tête : elle ne reste pas au planning
      const remettre = libre && await supprimerSeance(libre.id), rouvrir = await abandonnerBrouillon(b.id), annuler = async () => { await remettre?.(); await rouvrir(); };
      arreterRepos();
      aller(retour);
      message(b.original ? 'Modifications abandonnées.' : 'Séance abandonnée.', 'Annuler', annuler);
    }) }, b.original ? 'Abandonner les modifications' : 'Abandonner la séance'));
  return formulaire;
}
