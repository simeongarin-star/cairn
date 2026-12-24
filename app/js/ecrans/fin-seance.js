// Fin commune aux séances en direct (shoot, muscu) : durée, notes, enregistrer ou abandonner.
import { h } from '../interface/dom.js';
import { champ, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { arreterRepos } from '../interface/repos.js';
import { etat, modifierBrouillon, abandonnerBrouillon, terminerBrouillon, nouvelId } from '../donnees/magasin.js';
import { calculerProfil } from '../logique/profil.js';
import { dateHeureLocale, jourLocal } from '../logique/dates.js';
import { lireNombre } from '../logique/nombres.js';
import { reseau } from '../donnees/amis.js';

// cle : futur identifiant de l'activité, fixé dès le début. Un double appui n'enregistre qu'une fois.
export const nouvelleSeance = (id, plus) => modifierBrouillon(id, { cle: nouvelId(), debut: dateHeureLocale(), depart: Date.now(), dernier: Date.now(), ...plus });

// Rouvre une séance déjà enregistrée pour la corriger.
export async function rouvrir(id, activite, plus, aller, adresse) {
  if (etat.brouillons[id]) { message('Termine ou abandonne d’abord ta séance en cours.'); return; }
  await modifierBrouillon(id, { debut: activite.debut, duree: String(activite.duree), notes: activite.notes ?? '', original: activite, ...plus });
  aller(adresse);
}

export function formulaireFin(b, { details, retour, aller, plus = null }) {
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
      const faite = await terminerBrouillon(b.id, { id: b.cle, ...b.original, ...contenu, ...(b.prevue && { prevue: b.prevue }), debut: b.debut, duree, notes: v['fin-notes'].trim() });
      const apres = calculerProfil(etat, jourLocal());
      arreterRepos();
      aller(retour);
      const montees = apres.stats.filter((s, i) => s.stat.id !== 'regularite' && s.coef > 0 && s.rang && s.rang !== avant.stats[i].rang).map((s) => `${s.stat.nom} : rang ${s.rang}`);
      message(['Séance enregistrée', apres.xp > avant.xp && `+${apres.xp - avant.xp} XP`, ...montees, apres.niveau > avant.niveau && `niveau ${apres.niveau}`].filter(Boolean).join(' · '), ...(reseau.moi && !b.original ? ['Publier', () => aller(`#/publier/${encodeURIComponent(faite.id)}`)] : []));
    });
  } },
    h('h2', {}, 'Terminer'),
    champ('Durée (min)', saisieNombre(minutes, { onchange: garder('duree') }), { id: 'fin-duree' }),
    plus,
    champ('Notes', h('textarea', { rows: 2, maxlength: 1000, value: b.notes ?? '', onchange: garder('notes') }), { id: 'fin-notes', aide: 'Facultatif' }),
    h('button', { class: 'bouton' }, 'Enregistrer la séance'),
    h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => {
      const annuler = await abandonnerBrouillon(b.id);
      arreterRepos();
      aller(retour);
      message(b.original ? 'Modifications abandonnées.' : 'Séance abandonnée.', 'Annuler', annuler);
    }) }, b.original ? 'Abandonner les modifications' : 'Abandonner la séance'));
  return formulaire;
}
