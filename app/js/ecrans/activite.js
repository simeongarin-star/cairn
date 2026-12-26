import { h } from '../interface/dom.js';
import { champ, choixSport, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { terrain, legendeTirs } from '../interface/terrain.js';
import { etat, enregistrerActivite, supprimerActivite, nouvelId } from '../donnees/magasin.js';
import { erreursActivite } from '../logique/journal.js';
import { erreursMatch, lireMatch } from '../logique/basket.js';
import { champsMatch, feuilleMatch } from './match.js';
import { choixEffort } from './charge.js';
import { exerciceParId, texteSeries } from '../logique/muscu.js';
import { calculerProfil } from '../logique/profil.js';
import { dateHeureLocale, jourLocal } from '../logique/dates.js';
import { lireNombre, duree, vitesse } from '../logique/nombres.js';
import { SPORTS, aDistance, sportParId } from '../config/sports.js';
import { douteSortie, sortiePossible, vitesseMoyenne } from '../logique/humain.js';
import { tableauZones } from './basket.js';
import { carteRates } from '../interface/cible.js';
import { rouvrir } from './fin-seance.js';
import { noterBilan, carteBilan } from './bilan-seance.js';
import { resumeSeance } from './sports.js';
import { cartePeche } from './peche.js';
import { boutonStory } from './story.js';
import { cartePhotos } from './photos.js';
import { boutonPublier } from './publier.js';
import { champsBasket, detailsBasket } from './terrains.js';
import { boutonRefaire, garderFavorite } from './favorites.js';

export function ecranActivite({ id, aller, rafraichir }) {
  const nouvelle = id.startsWith('nouvelle') || id === 'match';
  const a = nouvelle ? { sport: sportParId(id.split('-')[1] ?? 'basket').id, debut: dateHeureLocale(), ...(id === 'match' && { match: {} }) } : etat.activites.find((x) => x.id === id);
  if (!a) return null;
  const idFinal = a.id ?? nouvelId(); // préparé d'avance : un double appui n'enregistre pas deux fois
  const retour = id === 'match' ? '#/basket' : '#/journal';
  const fige = a.match || a.tirs || a.muscu || a.trace || a.peche; // le sport va avec les détails, on ne le change pas
  const montee = champ('Dénivelé positif (m)', saisieNombre(a.denivele), { id: 'denivele', aide: 'Facultatif' });
  const sorties = h('div', {}, champ('Distance (km)', saisieNombre(a.distance), { id: 'distance', aide: 'Facultatif' }), montee);
  const dejaDits = [...new Set(etat.activites.filter((x) => x.sport === 'autre' && x.titre).map((x) => x.titre))].slice(0, 6);
  const nomme = h('div', { class: 'pile' }, champ('C’était quoi ?', h('input', { type: 'text', value: a.sport === 'autre' ? a.titre ?? '' : '', maxlength: 40, placeholder: 'Escalade, danse, ski…', autocomplete: 'off' }), { id: 'nom-sport', aide: 'Facultatif' }),
    dejaDits.length > 0 && h('div', { class: 'durees' }, dejaDits.map((x) => h('button', { type: 'button', class: 'puce', onclick: () => { nomme.querySelector('input').value = x; } }, x))));
  const montrer = (id) => { const s = sportParId(id); sorties.hidden = !aDistance(s); montee.hidden = !s.distance; basket.hidden = id !== 'basket'; nomme.hidden = id !== 'autre'; };
  const sport = choixSport(SPORTS.map((s) => [s.id, s.nom]), a.sport, (id) => { montrer(id); document.body.dataset.sport = id; });
  const remplir = (minutes) => { formulaire.querySelector('#heures').value = Math.floor(minutes / 60) || ''; formulaire.querySelector('#duree').value = minutes % 60 || ''; };
  const basket = champsBasket({ terrain: a.terrain, avec: a.avec?.join(', ') });
  montrer(a.sport);
  let verifiee = null; // la sortie étonnante que tu as confirmée
  const avis = h('p', { class: 'avertissement', role: 'alert', hidden: true }), enregistrer = h('button', { class: 'bouton haut' }, 'Enregistrer');

  const formulaire = h('form', { class: nouvelle ? 'carte' : 'pile', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire));
    const s = sportParId(v.sport ?? a.sport);
    const nouveau = { ...a, id: idFinal, sport: v.sport ?? a.sport, debut: v.debut.slice(0, 16),
      duree: (lireNombre(v.heures) ?? 0) * 60 + (lireNombre(v.duree) ?? 0),
      distance: fige ? a.distance ?? null : aDistance(s) ? lireNombre(v.distance) : null,
      denivele: fige ? a.denivele ?? null : s.distance ? lireNombre(v.denivele) : null,
      notes: v.notes.trim(), effort: Number(v.effort) || undefined };
    if (nouveau.duree !== a.duree) delete nouveau.secondes; // la durée a été corrigée à la main
    Object.assign(nouveau, nouveau.sport === 'basket' ? detailsBasket(v['terrain-basket'], v['avec-qui']) : { terrain: undefined, avec: undefined });
    if (!fige && s.id === 'autre') nouveau.titre = v['nom-sport'].trim() || undefined; else if (a.sport === 'autre' && s.id !== 'autre') delete nouveau.titre;
    if (a.match) nouveau.match = lireMatch(v);
    const erreurs = { ...erreursActivite(nouveau), ...(a.match && erreursMatch(nouveau.match, nouveau.duree)) }, plus = formulaire.querySelector('#match-plus');
    if (plus && Object.keys(erreurs).some((id) => plus.querySelector(`#${id}`))) plus.open = true; // l'erreur doit se voir
    if (montrerErreurs(formulaire, erreurs)) return;
    const doute = !a.trace && douteSortie(nouveau), cle = `${nouveau.sport}|${nouveau.duree}|${nouveau.distance}|${nouveau.denivele}`;
    if (doute && verifiee !== cle) {
      verifiee = cle; avis.hidden = false; enregistrer.textContent = 'Enregistrer quand même';
      avis.textContent = `${sortiePossible(nouveau) && doute === 'impossible' ? `${nouveau.denivele} m de montée en ${duree(nouveau.duree)}` : `${String(nouveau.distance).replace('.', ',')} km en ${duree(nouveau.duree)}, ça fait ${vitesse(vitesseMoyenne(nouveau), nouveau.sport)}`} : ${doute === 'impossible' ? 'ce n’est pas possible. Vérifie la distance et le temps. Tu peux garder la séance, mais elle ne comptera pas dans tes records.' : 'c’est très rapide. Vérifie la distance et le temps.'}`;
      avis.scrollIntoView({ block: 'center' }); return;
    }
    await essayer(async () => {
      const avant = calculerProfil(etat, jourLocal());
      await enregistrerActivite(nouveau);
      const apres = calculerProfil(etat, jourLocal());
      if (!nouvelle) { aller(retour); message(a.match ? 'Match modifié.' : 'Activité modifiée.'); return; }
      noterBilan(nouveau, avant, apres, retour);
      aller(`#/activite/${encodeURIComponent(idFinal)}`);
    });
  } },
    !fige && sport, !fige && nomme,
    h('h2', {}, a.match ? 'Le match, du début à la fin' : 'Combien de temps ?'),
    !a.match && h('div', { class: 'durees' }, [30, 45, 60, 90, 120].map((m) => h('button', { type: 'button', class: 'puce', onclick: () => remplir(m) }, duree(m)))),
    h('div', { class: 'deux' },
      champ('Heures', saisieNombre(a.duree ? Math.floor(a.duree / 60) : null, { placeholder: '0' }), { id: 'heures' }),
      champ('Minutes', saisieNombre(a.duree ? a.duree % 60 : null, { placeholder: '0' }), { id: 'duree' })),
    a.match && champsMatch(a.match),
    !a.douce && !a.peche && choixEffort(a.effort),
    champ('Début', h('input', { type: 'datetime-local', value: a.debut, max: dateHeureLocale() }), { id: 'debut' }),
    !fige && sorties, basket,
    h('details', { open: !nouvelle }, h('summary', { class: 'lien au-bord' }, 'Ajouter des détails'), h('div', { class: 'pile' },
      champ('Notes', h('textarea', { rows: 3, maxlength: 1000, value: a.notes ?? '' }), { id: 'notes', aide: 'Facultatif' }))),
    avis, enregistrer,
    !nouvelle && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => {
      const annuler = await supprimerActivite(a.id);
      aller('#/journal');
      message('Activité supprimée.', 'Annuler', annuler);
    }) }, 'Supprimer'));

  const titre = a.match && nouvelle ? 'Nouveau match' : nouvelle ? 'Noter une séance' : 'Séance';
  const fini = !nouvelle && carteBilan(a, aller); // juste après avoir enregistré : le résultat d'abord, la fiche plus tard
  if (fini) return { titre: 'C’est enregistré', retour, sport: a.sport, contenu: [fini, boutonPublier(a), boutonStory(a), cartePhotos(a, rafraichir), a.trace && resumeSeance(a)] };
  return { titre, retour, sport: a.sport, contenu: [
    !nouvelle && [resumeSeance(a), a.match && feuilleMatch(a)],
    a.peche && cartePeche(a, aller),
    a.tirs && h('section', { class: 'carte' }, terrain(a.tirs), legendeTirs(), tableauZones(a.tirs),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => rouvrir('shoot', a, { tirs: a.tirs, position: null, terrain: a.terrain, avec: a.avec?.join(', ') }, aller, '#/shoot')) }, 'Modifier les tirs')),
    a.tirs && carteRates(a.tirs, 'Où je rate'),
    a.muscu && h('section', { class: 'carte' },
      h('ul', { class: 'liste' }, a.muscu.exercices.map((e) => { const exo = exerciceParId(e.exo, etat.profil?.exercices);
        return h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort' }, exo.nom), h('span', { class: 'discret bloc' }, texteSeries(exo, e.series)))); })),
      boutonRefaire(a, aller),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => rouvrir('muscu', a, { exercices: a.muscu.exercices, actif: -1 }, aller, '#/seance')) }, 'Modifier les séries'),
      garderFavorite(a)),
    !nouvelle && [cartePhotos(a, rafraichir), boutonPublier(a), boutonStory(a)],
    nouvelle ? formulaire : h('details', { class: 'carte consignes' }, h('summary', {}, 'Modifier ou supprimer'), formulaire)] };
}
