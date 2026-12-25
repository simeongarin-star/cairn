import { h } from '../interface/dom.js';
import { champ, choix, saisieNombre, montrerErreurs, segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateLongue, jourCourt, nomPeriode, pluriel } from '../interface/textes.js';
import { etat, enregistrerSeance, supprimerSeance, changerSeances, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { OBJECTIFS, REGLES, ECHAUFFEMENT } from '../config/programme.js';
import { SPORTS } from '../config/sports.js';
import { creerProgramme, erreurProgramme, erreurCreneau, estFaite, numeroJour, seancesRatees, jourDeRattrapage, exercicesPrevus } from '../logique/programme.js';
import { periode, debutSemaine, jourLocal, ajouterJours, jourValide, dateHeureLocale } from '../logique/dates.js';
import { lireNombre, duree } from '../logique/nombres.js';
import { nouvelleSeance } from './fin-seance.js';
import { commencerGuidee, listeEtapes } from './consignes.js';
import { preparerSortie } from './gps.js';
import { vuesSuivi } from '../interface/vues.js';
import { raccourcis } from '../interface/bandeau.js';
import { creerCalendrier, RAPPELS } from '../logique/calendrier.js';
import { exporterFichier } from '../plateforme/fichiers.js';
import { rappelCalendrier, choisirRappelCalendrier } from '../plateforme/preferences.js';

const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const vue = { decalage: 0 };
const assistant = { objectif: 'detente', jours: [], semaines: 8, lieu: 'salle', douleur: false, debut: null };
const emploi = () => etat.profil?.emploi ?? [];
const vacances = () => etat.profil?.vacances ?? []; // lundis des semaines sans cours
const basculer = (lundi) => essayer(() => enregistrerProfil({ vacances: vacances().includes(lundi) ? vacances().filter((x) => x !== lundi) : [...vacances(), lundi].sort() }));
const hh = (t) => t.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '');
const parHeure = (a, b) => (a.heure ?? a.debut ?? '99').localeCompare(b.heure ?? b.debut ?? '99');

export function ecranPlanning({ rafraichir }) {
  const aujourdhui = jourLocal(), p = periode('semaine', aujourdhui, vue.decalage);
  const changer = (d) => { vue.decalage = d; rafraichir(); };
  const libre = vacances().includes(p.debut);
  const semaine = etat.seances.filter((s) => s.date >= p.debut && s.date <= p.fin), faites = semaine.filter((s) => estFaite(s, etat.activites)).length;
  return { titre: 'Suivi', action: { href: '#/prevue/nouvelle', nom: 'Ajouter une séance au planning', icone: 'plus' }, contenu: [
    vuesSuivi(),
    !etat.seances.some((s) => s.date >= aujourdhui) && h('section', { class: 'carte' }, h('h2', {}, 'Un programme à ta mesure'), h('p', { class: 'discret' }, 'Dis ton objectif et tes jours libres : l’appli place tes séances autour de tes cours, avec assez de repos.'),
      h('a', { class: 'bouton', href: '#/planning/programme' }, 'Créer mon programme')),
    etat.brouillons.guidee && h('a', { class: 'bouton', href: '#/guidee' }, 'Reprendre ma séance en cours'),
    vue.decalage === 0 && carteRatees(aujourdhui),
    h('section', { class: 'carte' },
      h('div', { class: 'periode' },
        h('button', { type: 'button', id: 'semaine-avant', class: 'rond', 'aria-label': 'Semaine précédente', onclick: () => changer(vue.decalage - 1) }, icone('gauche')),
        h('h2', { 'aria-live': 'polite' }, nomPeriode('semaine', p)),
        h('button', { type: 'button', id: 'semaine-apres', class: 'rond', 'aria-label': 'Semaine suivante', onclick: () => changer(vue.decalage + 1) }, icone('droite'))),
      h('p', { class: 'discret' }, semaine.length ? `${pluriel(faites, 'séance')} ${faites > 1 ? 'faites' : 'faite'} sur ${semaine.length}${semaine.some((s) => s.allegee) ? ' · semaine légère, c’est voulu' : ''}` : 'Rien de prévu cette semaine.'),
      etat.profil && emploi().length > 0 && h('button', { type: 'button', id: 'vacances', class: 'bascule', role: 'switch', 'aria-checked': String(libre), onclick: () => basculer(p.debut) }, h('span', {}, 'Semaine de vacances'), h('span', { class: 'fort' }, libre ? 'Oui' : 'Non')),
      (semaine.length > 0 || emploi().length > 0) && h('div', {}, JOURS.map((_, i) => {
        const date = ajouterJours(p.debut, i);
        const lignes = [...emploi().filter((c) => c.jour === i && !(libre && c.type === 'cours')).map((c) => ({ ...c, cours: true })), ...semaine.filter((s) => s.date === date)].sort(parHeure);
        return h('div', { class: `jour-prevu${date === aujourdhui ? ' aujourdhui' : ''}${lignes.length ? '' : ' repos'}` }, h('h3', {}, date === aujourdhui ? 'Aujourd’hui' : dateLongue(date)),
          !lignes.length && h('p', { class: 'discret' }, 'Repos'),
          lignes.map((s) => (s.cours ? h('p', { class: 'discret' }, `${hh(s.debut)} – ${hh(s.fin)} · ${s.nom}`)
            : h('a', { class: 'seance-prevue', href: `#/prevue/${encodeURIComponent(s.id)}` }, h('span', { class: 'jeton', 'data-sport': s.sport }, icone(s.sport)),
              h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, s.titre), h('span', { class: 'discret' }, [s.heure && hh(s.heure), duree(s.duree)].filter(Boolean).join(' · '))),
              estFaite(s, etat.activites) ? h('span', { class: 'fait' }, 'Fait') : icone('droite')))));
      }))),
    h('section', { class: 'carte serree' }, raccourcis([['coeur', 'muscu', 'Coach du jour', 'Trois questions pour savoir si tu forces ou pas', '#/coach'],
      ['planning', 'velo', 'Mon programme', 'Le créer, le changer ou l’arrêter', '#/planning/programme'], ['reglages', 'rando', 'Dans mon calendrier', 'Tes séances et un rappel dans le calendrier du téléphone', '#/planning/calendrier'], ['journal', 'autre', 'Mon emploi du temps', 'Tes cours et ton club, pour trouver les bons moments', '#/planning/emploi']]))] };
}

// Les séances ratées de la semaine : à déplacer si c'est possible sans danger, sinon à laisser.
function carteRatees(aujourdhui) {
  const ratees = seancesRatees(etat.seances, etat.activites, aujourdhui);
  if (!ratees.length) return null;
  const garder = (s, x, texte) => essayer(async () => { await enregistrerSeance({ ...s, ...x }); message(texte, 'Annuler', () => enregistrerSeance(s)); });
  const nomJour = (d) => JOURS[numeroJour(d)].toLowerCase();
  const liste = ratees.map((s) => [s, jourDeRattrapage(s, { seances: etat.seances, activites: etat.activites, emploi: emploi(), vacances: vacances() }, aujourdhui, dateHeureLocale().slice(11, 16))]);
  const perdues = liste.filter(([, jour]) => !jour).map(([s]) => s);
  return h('section', { class: 'carte' }, h('h2', {}, ratees.length > 1 ? 'Séances ratées' : 'Séance ratée'),
    h('ul', { class: 'liste' }, liste.filter(([, jour]) => jour).map(([s, jour]) => {
      const quand = `${jour.date === aujourdhui ? 'aujourd’hui' : nomJour(jour.date)}, ${hh(jour.heure)}`;
      return h('li', { class: 'ratee' }, h('a', { class: 'ligne', href: `#/prevue/${encodeURIComponent(s.id)}` }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, s.titre), h('span', { class: 'discret' }, `Prévue ${dateLongue(s.date).toLowerCase()}`)), icone('droite')),
        h('button', { type: 'button', class: 'bouton secondaire', onclick: () => garder(s, jour, `${s.titre} : ${quand}.`) }, `Déplacer à ${quand}`),
        h('button', { type: 'button', class: 'lien', onclick: () => garder(s, { laissee: true }, 'Séance laissée de côté.') }, 'Laisser tomber'));
    })),
    perdues.length > 0 && [h('p', {}, h('span', { class: 'fort' }, `${perdues.map((s) => `${s.titre} (${nomJour(s.date)})`).join(', ')}. `), 'Pas de bon jour pour rattraper sans trop en faire : laisse tomber, le programme continue.'),
      h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(async () => { const annuler = await changerSeances(perdues, perdues.map((s) => ({ ...s, laissee: true }))); message('Laissé de côté.', 'Annuler', annuler); }) }, 'OK, je laisse')]);
}

export function ecranProgramme({ aller, rafraichir }) {
  const a = assistant;
  a.debut ??= jourLocal();
  const choisir = (x) => { Object.assign(a, x); rafraichir(); };
  const erreur = erreurProgramme(a, jourLocal()), p = erreur ? null : creerProgramme({ ...a, vacances: vacances() }, emploi());
  const futures = etat.seances.filter((s) => s.programme && s.date >= jourLocal() && !estFaite(s, etat.activites));
  const semaineType = p?.seances.filter((s) => s.semaine === 3) ?? [];
  return { titre: 'Mon programme', retour: '#/planning', contenu: [
    h('section', { class: 'carte' },
      h('h2', {}, 'Ton objectif'), segments('Objectif', OBJECTIFS.map((o) => [o.id, o.nom]), a.objectif, (objectif) => choisir({ objectif })),
      h('h2', {}, 'Tes jours libres'),
      h('div', { class: 'jours-choix', role: 'group', 'aria-label': 'Jours libres' }, JOURS.map((nom, i) => h('button', { type: 'button', id: `jour-${i}`, 'aria-label': nom, 'aria-pressed': String(a.jours.includes(i)),
        onclick: () => choisir({ jours: a.jours.includes(i) ? a.jours.filter((x) => x !== i) : [...a.jours, i] }) }, nom[0]))),
      h('h2', {}, 'Durée'), segments('Durée', REGLES.semaines.map((n) => [n, `${n} semaines`]), a.semaines, (semaines) => choisir({ semaines })),
      h('h2', {}, 'Matériel'), segments('Matériel', [['salle', 'Salle de muscu'], ['maison', 'À la maison']], a.lieu, (lieu) => choisir({ lieu })),
      emploi().length > 0 && [h('h2', {}, 'Tes semaines de vacances'), h('div', { class: 'jours-choix quatre', role: 'group', 'aria-label': 'Semaines de vacances' }, Array.from({ length: a.semaines }, (_, i) => ajouterJours(debutSemaine(a.debut), 7 * i)).map((l) =>
        h('button', { type: 'button', id: `vac-${l}`, 'aria-pressed': String(vacances().includes(l)), 'aria-label': `Semaine du ${dateLongue(l)}`, onclick: () => basculer(l) }, jourCourt(l)))),
      h('p', { class: 'discret' }, 'Ces semaines-là, tes séances passent en journée.')],
      h('h2', {}, 'As-tu mal à un genou, un tendon ou au dos ?'), segments('Douleur', [[false, 'Non'], [true, 'Oui']], a.douleur, (douleur) => choisir({ douleur })),
      champ('Je commence le', h('input', { type: 'date', value: a.debut, min: jourLocal(), onchange: (e) => { if (jourValide(e.target.value)) choisir({ debut: e.target.value }); } }), { id: 'debut-programme' })),
    a.douleur && h('section', { class: 'carte avis' }, h('p', { class: 'fort' }, 'Parles-en à un parent et à un médecin ou un kiné.'), h('p', {}, 'En attendant, le programme enlève les sauts, la course et les jambes chargées.')),
    erreur ? h('p', { class: 'discret', role: 'status' }, erreur) : h('section', { class: 'carte' }, h('h2', {}, 'Ta semaine type'),
      h('ul', { class: 'liste' }, semaineType.map((s) => h('li', { class: 'ligne' }, h('span', { class: 'jeton', 'data-sport': s.sport }, icone(s.sport)),
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, `${JOURS[numeroJour(s.date)]} : ${s.titre}`), h('span', { class: 'discret' }, [s.heure ? hh(s.heure) : 'heure à choisir', duree(s.duree)].join(' · ')))))),
      p.sansPlace.length > 0 && h('p', { class: 'discret' }, `Pas de créneau libre trouvé : ${p.sansPlace.map((j) => JOURS[j].toLowerCase()).join(', ')}. Choisis l’heure toi-même.`),
      h('p', { class: 'discret' }, 'Les 2 premières semaines sont légères, puis une semaine sur 4.'),
      a.objectif === 'detente' && !a.douleur && h('p', { class: 'discret' }, 'À quoi t’attendre : dans les études, environ 2 à 5 cm de détente en plus après 8 semaines ou plus. Méfie-toi des promesses de +30 cm.'),
      !a.douleur && a.lieu === 'salle' && h('p', { class: 'discret' }, 'Fais vérifier tes gestes au squat et au soulevé par un adulte formé. Pas de maximum à tester.'),
      h('p', { class: 'discret' }, 'Si une douleur apparaît, arrête la séance et relance l’assistant.'),
      h('button', { type: 'button', class: 'bouton', id: 'poser-programme', onclick: () => essayer(async () => {
        const annuler = await changerSeances(futures, p.seances);
        vue.decalage = 0; aller('#/planning');
        message(`${pluriel(p.seances.length, 'séance')} au planning.`, 'Annuler', annuler, 12);
      }) }, futures.length ? 'Remplacer mon programme' : 'Mettre au planning')),
    futures.length > 0 && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => {
      const annuler = await changerSeances(futures, []);
      aller('#/planning'); message('Programme retiré du planning.', 'Annuler', annuler, 12);
    }) }, 'Retirer mon programme actuel')] };
}

let enEdition = null; // le créneau qu'on modifie, ou null pour en ajouter
export function ecranEmploi({ rafraichir }) {
  const c0 = emploi().find((c) => c.id === enEdition) ?? null, choisis = new Set(c0 ? [c0.jour] : []);
  const ouvrir = (id) => { enEdition = id; rafraichir(); document.getElementById('forme-creneau')?.scrollIntoView({ block: 'start' }); };
  const formulaire = h('form', { class: 'carte', id: 'forme-creneau', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), c = { nom: v['c-nom'], debut: v['c-debut'], fin: v['c-fin'] };
    if (montrerErreurs(formulaire, { ...(!choisis.size && { 'c-jour': 'Choisis au moins un jour.' }), ...erreurCreneau(c) })) return;
    const jours = [...choisis].sort(), avant = emploi(), nouveaux = jours.map((jour, i) => ({ ...c, nom: c.nom.trim(), id: c0 && i === 0 ? c0.id : nouvelId(), jour, type: v['c-type'] }));
    enEdition = null;
    await essayer(async () => {
      await enregistrerProfil({ emploi: [...avant.filter((x) => x.id !== c0?.id), ...nouveaux] });
      message(c0 ? 'Créneau modifié.' : jours.length > 1 ? `Ajouté sur ${jours.length} jours.` : 'Créneau ajouté.', 'Annuler', () => enregistrerProfil({ emploi: avant }));
    });
  } }, h('h2', {}, c0 ? 'Modifier le créneau' : 'Ajouter un créneau'),
    champ('Type', choix([['cours', 'Cours'], ['club', 'Entraînement en club'], ['autre', 'Autre']], c0?.type ?? 'cours'), { id: 'c-type' }),
    champ('Nom', h('input', { type: 'text', maxlength: 40, autocomplete: 'off', value: c0?.nom ?? 'Cours' }), { id: 'c-nom' }),
    h('div', { class: 'champ' }, h('p', { class: 'fort', id: 'c-jour-titre' }, 'Jours'),
      h('div', { class: 'jours-choix', id: 'c-jour', tabindex: -1, role: 'group', 'aria-labelledby': 'c-jour-titre', 'aria-describedby': 'c-jour-info' }, JOURS.map((nom, i) => {
        const bouton = h('button', { type: 'button', id: `c-jour-${i}`, 'aria-label': nom, 'aria-pressed': String(choisis.has(i)), onclick: () => { if (!choisis.delete(i)) choisis.add(i); bouton.setAttribute('aria-pressed', String(choisis.has(i))); } }, nom[0]);
        return bouton;
      })), h('p', { class: 'champ-info', id: 'c-jour-info', 'data-aide': 'Plusieurs jours possibles, si les heures sont les mêmes.' }, 'Plusieurs jours possibles, si les heures sont les mêmes.')),
    h('div', { class: 'deux' }, champ('Début', h('input', { type: 'time', value: c0?.debut ?? '08:00' }), { id: 'c-debut' }), champ('Fin', h('input', { type: 'time', value: c0?.fin ?? '17:00' }), { id: 'c-fin' })),
    h('button', { class: 'bouton' }, c0 ? 'Enregistrer' : 'Ajouter'),
    c0 && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => { const avant = emploi(); enEdition = null; await enregistrerProfil({ emploi: avant.filter((x) => x.id !== c0.id) }); message('Créneau supprimé.', 'Annuler', () => enregistrerProfil({ emploi: avant })); }) }, 'Supprimer'),
    c0 && h('button', { type: 'button', class: 'lien', onclick: () => ouvrir(null) }, 'Ne rien changer'));
  return { titre: 'Emploi du temps', retour: '#/planning', contenu: [
    !etat.profil && h('p', { class: 'discret' }, 'Crée d’abord ton profil pour enregistrer ton emploi du temps.'),
    emploi().length > 0 && h('section', { class: 'carte' }, JOURS.map((nom, i) => { const l = emploi().filter((c) => c.jour === i).sort(parHeure); return l.length > 0 && h('div', {}, h('h3', {}, nom),
      h('ul', { class: 'liste' }, l.map((c) => h('li', {}, h('button', { type: 'button', class: 'ligne', 'aria-label': `Modifier ${c.nom}, ${nom}`, onclick: () => ouvrir(c.id) },
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, c.nom), h('span', { class: 'discret' }, `${hh(c.debut)} – ${hh(c.fin)}`)), icone('droite')))))); })),
    etat.profil && formulaire,
    h('p', { class: 'discret' }, 'L’assistant place tes séances autour de ces créneaux et évite les gros sauts les jours de club.')] };
}

// Le planning dans le calendrier du téléphone, qui sait rappeler même quand Cairn est fermé.
export const seancesAVenir = () => etat.seances.filter((s) => s.date >= jourLocal() && !s.laissee && !estFaite(s, etat.activites)).sort((a, b) => a.date.localeCompare(b.date) || parHeure(a, b));
export function ecranCalendrier({ rafraichir }) {
  const l = seancesAVenir();
  return { titre: 'Dans mon calendrier', retour: '#/planning', contenu: l.length ? [
    h('section', { class: 'carte' }, h('p', {}, `${pluriel(l.length, 'séance')} à venir. Le calendrier de ton téléphone te préviendra, même si Cairn est fermé.`),
      h('h2', {}, 'Me rappeler'), segments('Rappel', RAPPELS, rappelCalendrier(), (x) => { choisirRappelCalendrier(x); rafraichir(); }),
      l.some((s) => !s.heure) && h('p', { class: 'discret' }, 'Les séances sans heure sont notées sur toute la journée, avec un rappel à 9 h.'),
      h('button', { type: 'button', class: 'bouton', id: 'exporter-calendrier', onclick: () => essayer(async () => {
        if (await exporterFichier('cairn-planning.ics', creerCalendrier(l, { rappel: rappelCalendrier() }), 'text/calendar')) message('Fichier prêt. Ouvre-le avec ton calendrier.');
      }) }, 'Envoyer vers mon calendrier')),
    h('section', { class: 'carte' }, h('h2', {}, 'Comment faire'), h('ol', { class: 'etapes' }, ['Choisis Calendrier s’il est proposé. Sinon, enregistre le fichier, puis ouvre-le.', 'Range les séances dans un calendrier à part, nommé Cairn : tu pourras tout enlever d’un coup.',
      'Si ton programme change, supprime ce calendrier et recommence : il ne se met pas à jour tout seul.'].map((x) => h('li', {}, x))))]
    : h('section', { class: 'carte vide' }, h('p', {}, 'Aucune séance à venir. Crée ton programme ou ajoute une séance.'), h('a', { class: 'bouton', href: '#/planning/programme' }, 'Créer mon programme')) };
}

export function ecranSeancePrevue({ id, aller }) {
  const nouvelle = id === 'nouvelle', s = nouvelle ? { sport: 'basket', date: jourLocal(), duree: 60, titre: '' } : etat.seances.find((x) => x.id === id);
  if (!s) return null;
  const idFinal = s.id ?? nouvelId(), faite = !nouvelle && estFaite(s, etat.activites);
  const commencer = () => essayer(async () => {
    const exercices = exercicesPrevus(s);
    if (s.sport === 'muscu') {
      if (!etat.brouillons.muscu) await nouvelleSeance('muscu', { prevue: s.id, exercices: exercices.map((exo) => ({ exo, series: [] })), actif: exercices.length ? 0 : -1 });
      aller('#/seance');
    } else if (['course', 'velo', 'rando', 'marche'].includes(s.sport)) { preparerSortie(s.sport, null, s.id); aller('#/gps');
    } else if (s.genre === 'shoot' || (s.programme && s.titre === 'Tirs tranquilles')) {
      if (!etat.brouillons.shoot) await nouvelleSeance('shoot', { prevue: s.id, tirs: [], position: null });
      aller('#/shoot');
    } else if (s.etapes?.length) {
      const bonne = await commencerGuidee(s);
      aller('#/guidee');
      if (!bonne) message('Termine d’abord cette séance.');
    } else aller(s.sport === 'basket' ? '#/basket' : s.sport === 'peche' ? '#/peche' : '#/sport/autre');
  });
  const formulaire = h('form', { class: 'carte', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire)), d = lireNombre(v['p-duree']), sport = v['p-sport'];
    if (montrerErreurs(formulaire, { ...(!jourValide(v['p-date']) && { 'p-date': 'Choisis une date.' }), ...(!(d >= 5 && d <= 600) && { 'p-duree': 'Entre 5 et 600 minutes.' }) })) return;
    await essayer(async () => {
      const { heure: _, laissee: __, ...base } = s;
      await enregistrerSeance({ ...base, id: idFinal, sport, titre: v['p-titre'].trim() || SPORTS.find((x) => x.id === sport).nom, date: v['p-date'], duree: d, ...(v['p-heure'] && { heure: v['p-heure'] }) });
      aller('#/planning'); message(nouvelle ? 'Séance ajoutée au planning.' : 'Séance modifiée.');
    });
  } }, h('h2', {}, nouvelle ? 'Nouvelle séance' : 'Déplacer ou modifier'),
    champ('Sport', choix(SPORTS.map((x) => [x.id, x.nom]), s.sport), { id: 'p-sport' }),
    champ('Nom', h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: s.titre }), { id: 'p-titre', aide: 'Facultatif' }),
    h('div', { class: 'deux' }, champ('Date', h('input', { type: 'date', value: s.date }), { id: 'p-date' }), champ('Heure', h('input', { type: 'time', value: s.heure ?? '' }), { id: 'p-heure', aide: 'Facultatif' })),
    champ('Durée (min)', saisieNombre(s.duree, { inputmode: 'numeric' }), { id: 'p-duree' }),
    h('button', { class: `bouton${nouvelle ? '' : ' secondaire'}` }, nouvelle ? 'Mettre au planning' : 'Enregistrer'),
    !nouvelle && h('button', { type: 'button', class: 'bouton danger', onclick: () => essayer(async () => { const annuler = await supprimerSeance(s.id); aller('#/planning'); message('Séance supprimée.', 'Annuler', annuler); }) }, 'Supprimer'));
  return { titre: nouvelle ? 'Ajouter une séance' : s.titre, retour: '#/planning', contenu: [
    !nouvelle && h('section', { class: 'carte' }, h('p', { class: 'fort' }, [dateLongue(s.date), s.heure && hh(s.heure), duree(s.duree)].filter(Boolean).join(' · ')),
      s.allegee && h('p', { class: 'discret' }, 'Semaine légère : fais-en moins, c’est voulu.'),
      s.etapes?.length > 0 && listeEtapes(s),
      s.etapes?.includes(ECHAUFFEMENT) && h('p', { class: 'discret' }, 'Exemple d’échauffement en vidéo : ', h('a', { class: 'lien-texte', href: 'https://ucalgary.ca/shred-injuries/all-sports/basketball', target: '_blank', rel: 'noopener' }, 'SHRED Basketball'), ' (université de Calgary, en anglais).'),
      faite ? h('p', { class: 'fait' }, 'Séance faite') : [s.date === jourLocal() && s.programme && !etat.profil?.forme?.some((f) => f.jour === s.date) && h('a', { class: 'bouton secondaire', href: '#/coach' }, 'Vérifier ma forme d’abord'),h('button', { type: 'button', class: 'bouton', onclick: commencer }, s.sport === 'muscu' && etat.brouillons.muscu ? 'Reprendre ma séance en cours' : 'Commencer'),
        h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => enregistrerSeance({ ...s, fait: true })) }, 'Marquer comme faite')],
      s.fait && h('button', { type: 'button', class: 'lien', onclick: () => essayer(() => enregistrerSeance({ ...s, fait: false })) }, 'Pas faite finalement')),
    formulaire] };
}
