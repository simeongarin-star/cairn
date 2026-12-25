import { h } from '../interface/dom.js';
import { champ, choix, saisieNombre, montrerErreurs, segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { lancerRepos } from '../interface/repos.js';
import { courbe } from '../interface/courbe.js';
import { dateCourte, resumeActivite, pluriel } from '../interface/textes.js';
import { etat, modifierBrouillon, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { EXERCICES, REPOS } from '../config/exercices.js';
import { exerciceParId, historiqueExercice, bilanExercice, meilleureSerie, valeurSerie, texteSerie, texteSeries, erreursSerie, prochaineSerie } from '../logique/muscu.js';
import { trierRecentes } from '../logique/journal.js';
import { lireNombre, nombre } from '../logique/nombres.js';
import { dureeRepos, choisirDureeRepos } from '../plateforme/preferences.js';
import { consigneExercice } from '../logique/programme.js';
import { jourLocal } from '../logique/dates.js';
import { bandeau } from '../interface/bandeau.js';
import { nouvelleSeance, formulaireFin } from './fin-seance.js';
import { consignes, seancePrevue } from './consignes.js';
import { carteGuide } from './guide.js';
import { GESTES } from '../config/coach.js';
import { toucheMal, zonesDe, nomsZones } from '../logique/coach.js';
import { carteFavorites, boutonRefaire } from './favorites.js';

const perso = () => etat.profil?.exercices ?? [];
const exercice = (id) => exerciceParId(id, perso());
const uniteDe = (exo) => ({ corps: 'rép.', temps: 's' }[exo.type] ?? 'kg');
const prevu = (b, exo) => { const c = consigneExercice(seancePrevue(b.prevue)?.etapes, exo.nom); return c && `Prévu : ${c}`; };
const DEPART = [['developpe-couche', 'Donne ton rang de force'], ['squat', 'La base pour les jambes et la détente'], ['tractions', 'Le dos, sans matériel'], ['pompes', 'Partout, sans rien'], ['gainage', 'Le tronc, au chrono']];
let creation = false;

export function ecranMuscu({ aller }) {
  const seances = trierRecentes(etat.activites.filter((a) => a.muscu));
  const faits = [...new Set(seances.flatMap((a) => a.muscu.exercices.map((e) => e.exo)))];
  const b = etat.brouillons.muscu;
  const demarrer = (exo) => essayer(async () => { await nouvelleSeance('muscu', { exercices: [{ exo, series: [] }], actif: 0 }); aller('#/seance'); });
  return { titre: 'Muscu', retour: '#/sports', bandeau: true, contenu: [
    bandeau('muscu', 'Note tes séries. L’appli compte le repos et garde tes records.', h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => {
      if (!etat.brouillons.muscu) await nouvelleSeance('muscu', { exercices: [], actif: -1 });
      aller('#/seance');
    }) }, b ? `Reprendre ma séance (${pluriel(b.exercices.length, 'exercice')})` : 'Commencer une séance')),
    !faits.length && !b && h('section', { class: 'carte' }, h('h2', {}, 'Par quoi commencer ?'),
      h('p', { class: 'discret' }, 'Touche un exercice, la séance démarre avec lui.'),
      h('ul', { class: 'liste' }, DEPART.map(([id, pourquoi]) => h('li', {}, h('button', { type: 'button', class: 'ligne', onclick: () => demarrer(id) },
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, exercice(id).nom), h('span', { class: 'discret' }, pourquoi)), icone('droite')))))),
    carteFavorites(aller),
    faits.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Mes exercices'),
      h('ul', { class: 'liste' }, faits.map((id) => {
        const exo = exercice(id), bilan = bilanExercice(exo, historiqueExercice(etat.activites, id));
        return h('li', {}, h('a', { class: 'ligne', href: `#/exercice/${encodeURIComponent(id)}` },
          h('span', { class: 'pousse' }, h('span', { class: 'fort' }, exo.nom),
            h('span', { class: 'discret bloc' }, `Dernière fois : ${texteSeries(exo, bilan.derniere.series)}`),
            bilan.record && h('span', { class: 'discret bloc' }, `Record : ${texteSerie(exo, bilan.record.mieux.serie)}`)), icone('droite')));
      }))),
    seances.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières séances'),
      h('ul', { class: 'liste' }, seances.slice(0, 5).map((a) => h('li', { class: 'ligne' }, h('a', { class: 'pousse', href: `#/activite/${encodeURIComponent(a.id)}` },
        h('span', { class: 'fort' }, dateCourte(a.debut)), h('span', { class: 'discret bloc' }, resumeActivite(a))), boutonRefaire(a, aller, 'lien au-bord'))))),
  ] };
}

export function ecranExercice({ id }) {
  const exo = exercice(id), historique = historiqueExercice(etat.activites, id);
  if (!historique.length) return null;
  const b = bilanExercice(exo, historique);
  const force = exo.type === 'charge';
  return { titre: exo.nom, retour: '#/muscu', contenu: [
    GESTES[id] && h('section', { class: 'carte' }, h('h2', {}, 'Le geste'), h('p', {}, GESTES[id].split(' : ').slice(1).join(' : ').replace(/^./, (x) => x.toUpperCase()))),
    b.record && h('section', { class: 'carte' }, h('h2', {}, 'Mon record'),
      h('p', { class: 'fort' }, texteSerie(exo, b.record.mieux.serie)),
      h('p', { class: 'discret' }, [dateCourte(b.record.date), force && `max estimé ${nombre(b.record.mieux.valeur, 1)} kg`].filter(Boolean).join(' · ')),
      force && h('p', { class: 'discret' }, 'Le max est calculé à partir de tes séries normales. Tu n’as pas besoin de le tester.')),
    b.progression.length > 0 && h('section', { class: 'carte' }, h('h2', {}, force ? 'Max estimé (kg)' : `Meilleure série (${exo.type === 'temps' ? 'secondes' : 'répétitions'})`),
      b.progression.length > 1 ? courbe(b.progression, uniteDe(exo)) : h('p', { class: 'discret' }, 'La courbe apparaît à partir de 2 séances.')),
    h('section', { class: 'carte' }, h('h2', {}, 'Historique'),
      h('ul', { class: 'liste' }, historique.map((s) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(s.id)}` },
        h('span', { class: 'pousse' }, h('span', { class: 'fort' }, dateCourte(s.date)), h('span', { class: 'discret bloc' }, texteSeries(exo, s.series))), icone('droite')))))),
  ] };
}

export function ecranSeance({ aller, rafraichir }) {
  const b = etat.brouillons.muscu;
  if (!b) return null;
  const changer = (x) => essayer(() => modifierBrouillon('muscu', x));
  return { titre: b.original ? 'Modifier la séance' : 'Séance de muscu', retour: '#/muscu', contenu: [
    (b.guide || !b.exercices.some((e) => e.series.length)) && carteGuide('muscu', seancePrevue(b.prevue)?.etapes ?? ['Échauffement 5 min']),
    consignes(b.prevue, { ouvert: !b.exercices.some((e) => e.series.length) }),
    b.exercices.map((e, i) => (i === b.actif ? carteActive(e, i) : h('section', { class: 'carte' },
      h('button', { type: 'button', class: 'ligne exercice-ferme', onclick: () => changer({ actif: i }) },
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, exercice(e.exo).nom),
          h('span', { class: 'discret' }, e.series.length ? texteSeries(exercice(e.exo), e.series) : prevu(b, exercice(e.exo)) ?? 'Aucune série')), icone('droite'))))),
    h('section', { class: 'carte' }, h('h2', {}, b.exercices.length ? 'Exercice suivant' : 'Premier exercice'),
      creation ? formulaireCreation(rafraichir) : listeExercices((exo) => {
        const actuel = etat.brouillons.muscu;
        const deja = actuel.exercices.findIndex((e) => e.exo === exo);
        return changer(deja >= 0 ? { actif: deja } : { exercices: [...actuel.exercices, { exo, series: [] }], actif: actuel.exercices.length });
      }, () => { creation = true; rafraichir(); })),
    h('section', { class: 'carte' }, h('h2', {}, 'Repos entre les séries'),
      segments('Repos', REPOS.map((s) => [s, s < 120 ? `${s} s` : `${s / 60} min`]), dureeRepos(), (s) => { choisirDureeRepos(s); rafraichir(); })),
    formulaireFin(b, { retour: '#/muscu', aller, details: () => {
      const exercices = etat.brouillons.muscu.exercices.filter((e) => e.series.length);
      if (!exercices.length) return { erreur: 'Valide au moins une série avant d’enregistrer.' };
      // Le poids du moment est gardé : ton rang de force passé ne change pas si ton poids change.
      return { sport: 'muscu', muscu: { poidsCorps: b.original?.muscu?.poidsCorps ?? etat.profil?.poids ?? null, exercices } };
    } }),
  ] };
}

function listeExercices(ajouter, creer) {
  const groupes = [...new Set(EXERCICES.map((e) => e.groupe))].map((g) => [g, EXERCICES.filter((e) => e.groupe === g)]);
  if (perso().length) groupes.unshift(['Mes exercices', perso()]);
  return h('select', { id: 'ajout-exercice', 'aria-label': 'Choisir un exercice', onchange: (e) => (e.target.value === '+' ? creer() : ajouter(e.target.value)) },
    h('option', { value: '' }, 'Choisir un exercice'),
    groupes.map(([nom, liste]) => h('optgroup', { label: nom }, liste.map((e) => h('option', { value: e.id }, e.nom)))),
    h('option', { value: '+' }, 'Créer un exercice…'));
}

function formulaireCreation(rafraichir) {
  const formulaire = h('form', { novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), nom = v['exo-nom'].trim();
    if (montrerErreurs(formulaire, nom ? {} : { 'exo-nom': 'Donne un nom à ton exercice.' })) return;
    await essayer(async () => {
      const exo = { id: nouvelId(), nom, type: v['exo-type'] };
      await enregistrerProfil({ exercices: [...perso(), exo] });
      creation = false;
      const b = etat.brouillons.muscu;
      await modifierBrouillon('muscu', { exercices: [...b.exercices, { exo: exo.id, series: [] }], actif: b.exercices.length });
    });
  } },
    h('div', {},
      champ('Nom', h('input', { type: 'text', maxlength: 40, autocomplete: 'off' }), { id: 'exo-nom' }),
      champ('Type', choix([['charge', 'Avec un poids'], ['corps', 'Au poids du corps'], ['temps', 'À tenir (secondes)']], 'charge'), { id: 'exo-type' }),
      h('button', { class: 'bouton' }, 'Ajouter'),
      h('button', { type: 'button', class: 'lien', onclick: () => { creation = false; rafraichir(); } }, 'Annuler')));
  return formulaire;
}

function carteActive(e, i) {
  const b = etat.brouillons.muscu, exo = exercice(e.exo);
  const bilan = bilanExercice(exo, historiqueExercice(etat.activites, e.exo, b.original?.id));
  const jour = b.debut?.slice(0, 10) ?? jourLocal(), forme = etat.profil?.forme?.find((f) => f.jour === jour), seance = seancePrevue(b.prevue);
  const mal = !b.original && toucheMal(forme, exo.id);
  const doux = Boolean(seance?.allegee || forme && (toucheMal(forme, exo.id) || forme.fatigue === 2 || forme.sommeil === 2));
  const propose = b.original ? null : prochaineSerie(exo, bilan.derniere, { consigne: consigneExercice(seance?.etapes, exo.nom), doux, jour });
  const modele = e.series.at(-1) ?? propose?.serie ?? bilan.derniere?.series[0]; // la série déjà faite aujourd'hui passe avant la proposition
  const ecrire = (series) => {
    const exercices = etat.brouillons.muscu.exercices.map((x, n) => (n === i ? { ...x, series } : x));
    return modifierBrouillon('muscu', { exercices, dernier: Date.now() });
  };
  const formulaire = h('form', { novalidate: true, onsubmit: async (ev) => {
    ev.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire));
    const serie = exo.type === 'temps' ? { poids: 0, secondes: lireNombre(v.secondes) } : { poids: lireNombre(v.poids) ?? (exo.type === 'corps' ? 0 : null), reps: lireNombre(v.reps) };
    if (montrerErreurs(formulaire, erreursSerie(exo, serie))) return;
    const series = etat.brouillons.muscu.exercices[i].series;
    const valeur = valeurSerie(exo, serie);
    const avant = Math.max(bilan.record?.mieux.valeur ?? Infinity, meilleureSerie(exo, series)?.valeur ?? 0);
    if (!b.original) lancerRepos(dureeRepos());
    await essayer(() => ecrire([...series, serie]));
    if (valeur > avant && (exo.type === 'temps' || serie.reps >= 3)) message(`Nouveau record : ${texteSerie(exo, serie)}`);
  } },
    h('div', {},
      exo.type === 'temps' ? champ('Durée (secondes)', saisieNombre(modele?.secondes, { inputmode: 'numeric', placeholder: '30' }), { id: 'secondes' }) : h('div', { class: 'deux' },
        champ(exo.type === 'corps' ? 'Lest (kg)' : 'Poids (kg)', saisieNombre(exo.type === 'corps' && !modele?.poids ? null : modele?.poids, exo.type === 'corps' ? { placeholder: '0' } : {}), { id: 'poids' }),
        champ('Répétitions', saisieNombre(modele?.reps, { inputmode: 'numeric' }), { id: 'reps' })),
      h('button', { class: 'bouton', id: 'valider-serie' }, 'Valider la série')));

  return h('section', { class: 'carte' }, h('h2', {}, exo.nom), mal === 'oui' && h('p', { class: 'encadre' }, `Tu as noté une gêne ${nomsZones(zonesDe(forme))} : cet exercice tire dessus. Passe-le aujourd’hui.`),
    h('div', {},
      prevu(b, exo) && h('p', { class: 'fort' }, prevu(b, exo)),
      propose && h('div', { class: 'encadre serre' }, h('p', { class: 'fort' }, `Aujourd’hui : ${texteSerie(exo, propose.serie)}`), h('p', { class: 'discret' }, `${propose.raison}${exo.type === 'charge' ? ' Garde 2 répétitions de réserve.' : ''}`)),
      h('p', { class: 'discret' }, bilan.derniere ? `Dernière fois (${dateCourte(bilan.derniere.date)}) : ${texteSeries(exo, bilan.derniere.series)}` : 'Première fois : commence léger et soigne le geste.'),
      GESTES[exo.id] && h('p', { class: 'geste' }, h('span', { class: 'fort' }, 'Le geste : '), GESTES[exo.id].split(' : ').slice(1).join(' : ')),
      bilan.record && h('p', { class: 'discret' }, `Record : ${texteSerie(exo, bilan.record.mieux.serie)}${exo.type === 'charge' ? ` (max estimé ${nombre(bilan.record.mieux.valeur, 1)} kg)` : ''}`)),
    e.series.length > 0 && h('ol', { class: 'liste series' }, e.series.map((s, n) => h('li', {},
      h('span', { class: 'discret' }, `Série ${n + 1}`), h('span', { class: 'fort' }, texteSerie(exo, s)),
      h('button', { type: 'button', class: 'lien', 'aria-label': `Supprimer la série ${n + 1}`, onclick: () => essayer(async () => {
        const avant = etat.brouillons.muscu.exercices[i].series;
        await ecrire(avant.filter((_, k) => k !== n));
        message('Série supprimée.', 'Annuler', () => ecrire(avant));
      }) }, 'Supprimer')))),
    formulaire,
    !e.series.length && h('button', { type: 'button', class: 'lien', onclick: () => essayer(() => modifierBrouillon('muscu', { exercices: etat.brouillons.muscu.exercices.filter((_, n) => n !== i), actif: -1 })) }, 'Retirer cet exercice'));
}
