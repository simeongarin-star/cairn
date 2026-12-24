import { h } from '../interface/dom.js';
import { champ, choix, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { terrain, legendeTirs } from '../interface/terrain.js';
import { etat, enregistrerActivite, supprimerActivite, nouvelId } from '../donnees/magasin.js';
import { erreursActivite } from '../logique/journal.js';
import { erreursMatch } from '../logique/basket.js';
import { exerciceParId, texteSeries } from '../logique/muscu.js';
import { calculerProfil } from '../logique/profil.js';
import { dateHeureLocale, jourLocal } from '../logique/dates.js';
import { lireNombre } from '../logique/nombres.js';
import { SPORTS, sportParId } from '../config/sports.js';
import { tableauZones } from './basket.js';
import { rouvrir } from './fin-seance.js';
import { noterBilan, carteBilan } from './bilan-seance.js';
import { carteTrace } from './sports.js';
import { cartePeche } from './peche.js';
import { boutonPublier } from './publier.js';
import { champsBasket, detailsBasket } from './terrains.js';

export function ecranActivite({ id, aller }) {
  const nouvelle = id.startsWith('nouvelle') || id === 'match';
  const a = nouvelle ? { sport: sportParId(id.split('-')[1] ?? 'basket').id, debut: dateHeureLocale(), ...(id === 'match' && { match: {} }) } : etat.activites.find((x) => x.id === id);
  if (!a) return null;
  const idFinal = a.id ?? nouvelId(); // préparé d'avance : un double appui n'enregistre pas deux fois
  const retour = id === 'match' ? '#/basket' : '#/journal';
  const fige = a.match || a.tirs || a.muscu || a.trace || a.peche; // le sport va avec les détails, on ne le change pas
  const sorties = h('div', {},
    champ('Distance (km)', saisieNombre(a.distance), { id: 'distance', aide: 'Facultatif' }),
    champ('Dénivelé positif (m)', saisieNombre(a.denivele), { id: 'denivele', aide: 'Facultatif' }));
  const sport = choix(SPORTS.map((s) => [s.id, s.nom]), a.sport, { onchange: () => { sorties.hidden = !sportParId(sport.value).distance; basket.hidden = sport.value !== 'basket'; } });
  const basket = champsBasket({ terrain: a.terrain, avec: a.avec?.join(', ') });
  sorties.hidden = !sportParId(a.sport).distance; basket.hidden = a.sport !== 'basket';

  const formulaire = h('form', { class: 'carte', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire));
    const avecDistance = sportParId(v.sport ?? a.sport).distance;
    const nouveau = { ...a, id: idFinal, sport: v.sport ?? a.sport, debut: v.debut.slice(0, 16),
      duree: (lireNombre(v.heures) ?? 0) * 60 + (lireNombre(v.duree) ?? 0),
      distance: fige ? a.distance ?? null : avecDistance ? lireNombre(v.distance) : null,
      denivele: fige ? a.denivele ?? null : avecDistance ? lireNombre(v.denivele) : null,
      notes: v.notes.trim() };
    if (nouveau.duree !== a.duree) delete nouveau.secondes; // la durée a été corrigée à la main
    Object.assign(nouveau, nouveau.sport === 'basket' ? detailsBasket(v['terrain-basket'], v['avec-qui']) : { terrain: undefined, avec: undefined });
    if (a.match) nouveau.match = { points: lireNombre(v.points), rebonds: lireNombre(v.rebonds), passes: lireNombre(v.passes) };
    if (montrerErreurs(formulaire, { ...erreursActivite(nouveau), ...(a.match && erreursMatch(nouveau.match)) })) return;
    await essayer(async () => {
      const avant = calculerProfil(etat, jourLocal());
      await enregistrerActivite(nouveau);
      const apres = calculerProfil(etat, jourLocal());
      if (!nouvelle) { aller(retour); message(a.match ? 'Match modifié.' : 'Activité modifiée.'); return; }
      noterBilan(nouveau, avant, apres, retour);
      aller(`#/activite/${encodeURIComponent(idFinal)}`);
    });
  } },
    !fige && champ('Sport', sport, { id: 'sport' }),
    champ('Début', h('input', { type: 'datetime-local', value: a.debut, max: dateHeureLocale() }), { id: 'debut' }),
    a.match && h('p', { class: 'fort' }, 'Temps de jeu'),
    h('div', { class: 'deux' },
      champ('Heures', saisieNombre(a.duree ? Math.floor(a.duree / 60) : null, { placeholder: '0' }), { id: 'heures' }),
      champ('Minutes', saisieNombre(a.duree ? a.duree % 60 : null, { placeholder: '0' }), { id: 'duree' })),
    a.match && [champ('Points', saisieNombre(a.match.points, { inputmode: 'numeric' }), { id: 'points' }),
      h('div', { class: 'deux' },
        champ('Rebonds', saisieNombre(a.match.rebonds, { inputmode: 'numeric' }), { id: 'rebonds' }),
        champ('Passes', saisieNombre(a.match.passes, { inputmode: 'numeric' }), { id: 'passes' }))],
    !fige && sorties, basket,
    champ('Notes', h('textarea', { rows: 3, maxlength: 1000, value: a.notes ?? '' }), { id: 'notes', aide: 'Facultatif' }),
    h('button', { class: 'bouton' }, 'Enregistrer'),
    !nouvelle && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => {
      const annuler = await supprimerActivite(a.id);
      aller('#/journal');
      message('Activité supprimée.', 'Annuler', annuler);
    }) }, 'Supprimer'));

  const titre = a.match ? (nouvelle ? 'Nouveau match' : 'Modifier le match') : nouvelle ? 'Nouvelle activité' : fige ? 'Séance' : 'Modifier l’activité';
  const fini = !nouvelle && carteBilan(a, aller); // juste après avoir enregistré : le résultat d'abord, la fiche plus tard
  if (fini) return { titre: 'C’est enregistré', retour, sport: a.sport, contenu: [fini, boutonPublier(a), a.trace && carteTrace(a)] };
  return { titre, retour, sport: a.sport, contenu: [
    !nouvelle && boutonPublier(a),
    a.trace && carteTrace(a),
    a.peche && cartePeche(a, aller),
    a.tirs && h('section', { class: 'carte' }, terrain(a.tirs), legendeTirs(), tableauZones(a.tirs),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => rouvrir('shoot', a, { tirs: a.tirs, position: null, terrain: a.terrain, avec: a.avec?.join(', ') }, aller, '#/shoot')) }, 'Modifier les tirs')),
    a.muscu && h('section', { class: 'carte' },
      h('ul', { class: 'liste' }, a.muscu.exercices.map((e) => { const exo = exerciceParId(e.exo, etat.profil?.exercices);
        return h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort' }, exo.nom), h('span', { class: 'discret bloc' }, texteSeries(exo, e.series)))); })),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => rouvrir('muscu', a, { exercices: a.muscu.exercices, actif: -1 }, aller, '#/seance')) }, 'Modifier les séries')),
    formulaire] };
}
