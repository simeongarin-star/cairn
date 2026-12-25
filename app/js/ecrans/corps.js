// Taille et poids dans le temps. Ça reste sur le téléphone : les amis ne voient jamais ces chiffres.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { champ, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { courbe } from '../interface/courbe.js';
import { dateCourte } from '../interface/textes.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { noterCorps, erreursCorps, enCm, serieCorps, allongeVieille } from '../logique/corps.js';
import { lireNombre, nombre } from '../logique/nombres.js';

// « Tu as grandi » : la vieille allonge ferait croire à une meilleure détente.
export const avisAllonge = () => {
  const cm = allongeVieille(etat.profil);
  return cm > 0 && h('a', { class: 'carte avis identite', href: '#/test/detente' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Remesure ton allonge'),
    h('span', { class: 'discret' }, `Tu as pris ${nombre(cm, 1)} cm depuis la dernière fois. Avec l’ancienne, ta détente serait fausse.`)), icone('droite'));
};
export function ecranCorps() {
  const p = etat.profil, corps = p.corps ?? [];
  const bloc = (titre, cle, unite) => { const s = serieCorps(corps, cle); return s.length > 0 && h('section', { class: 'carte' }, h('h2', {}, titre),
    s.length > 1 ? courbe(s, unite, 1) : h('p', {}, h('span', { class: 'fort' }, `${nombre(s[0].valeur, 1)} ${unite}`), h('span', { class: 'discret' }, ` le ${dateCourte(s[0].date)}. La courbe apparaîtra au 2e relevé.`))); };
  const formulaire = h('form', { class: 'carte', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), x = { taille: enCm(lireNombre(v.taille)), poids: lireNombre(v.poids) };
    if (montrerErreurs(formulaire, erreursCorps(x))) return;
    essayer(async () => { await enregistrerProfil(noterCorps(etat.profil, x)); message('C’est noté.'); });
  } }, h('h2', {}, 'Aujourd’hui'),
    h('div', { class: 'deux' }, champ('Taille (cm)', saisieNombre(p.taille), { id: 'taille' }), champ('Poids (kg)', saisieNombre(p.poids), { id: 'poids' })),
    h('p', { class: 'discret' }, 'Ton poids sert à ton rang de force, ta taille à estimer ton allonge. Inutile de te peser souvent : une fois par mois suffit.'),
    h('button', { class: 'bouton' }, 'Enregistrer'));
  const retirer = (date) => essayer(async () => { const avant = etat.profil.corps; await enregistrerProfil({ corps: avant.filter((c) => c.date !== date) }); message('Relevé supprimé.', 'Annuler', () => enregistrerProfil({ corps: avant })); });
  return { titre: 'Taille et poids', retour: '#/profil', contenu: [avisAllonge(), formulaire, bloc('Ma taille', 'taille', 'cm'), bloc('Mon poids', 'poids', 'kg'),
    corps.length > 0 && h('details', { class: 'carte consignes' }, h('summary', {}, 'Mes relevés'), h('ul', { class: 'liste' }, [...corps].reverse().map((c) => h('li', { class: 'ligne' },
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, dateCourte(c.date)), h('span', { class: 'discret' }, [c.taille && `${nombre(c.taille, 1)} cm`, c.poids && `${nombre(c.poids, 1)} kg`].filter(Boolean).join(' · '))),
      h('button', { type: 'button', class: 'lien', 'aria-label': `Supprimer le relevé du ${dateCourte(c.date)}`, onclick: () => retirer(c.date) }, 'Supprimer'))))),
    h('p', { class: 'discret' }, 'Ces chiffres restent sur ton téléphone et dans ta sauvegarde. Tes amis ne les voient jamais.')] };
}
