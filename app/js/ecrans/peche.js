import { h } from '../interface/dom.js';
import { champ, choix, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte, pluriel } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { ESPECES } from '../config/peche.js';
import { REGLES_LOCALES } from '../config/peche-locale.js';
import { reglesPeche, choisirReglesPeche } from '../plateforme/preferences.js';
import { records, erreursPrise, carnet, ouverture, avisTaille } from '../logique/peche.js';
import { trierRecentes } from '../logique/journal.js';
import { jourLocal, dateHeureLocale, dateHeureValide } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';
import { photoAPublier, tropGros } from '../plateforme/fichiers.js';
import { positionActuelle } from '../plateforme/position.js';
import { meteoIci } from '../plateforme/reseau.js';
import { bandeau, raccourcis } from '../interface/bandeau.js';
import { nouvelleSeance, formulaireFin, rouvrir } from './fin-seance.js';
import { galerie } from './carnet.js';
import { poserSpots } from './spots.js';

const nomSpot = (id) => etat.spots.find((s) => s.id === id)?.nom;
const textePrise = (p) => [p.heure?.replace(/^0/, '').replace(':', ' h '), p.taille && `${nombre(p.taille, 1)} cm`, p.poids && `${nombre(p.poids, 2)} kg`, p.leurre].filter(Boolean).join(' · ');
const listePrises = (prises, surRetrait, prevenir = null) => h('ul', { class: 'liste' }, prises.map((p, i) => h('li', { class: 'ligne' },
  p.photo && h('img', { class: 'photo-prise', src: p.photo, alt: `Photo : ${p.espece}` }),
  h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, p.espece), h('span', { class: 'discret' }, textePrise(p)), prevenir?.(p) && h('span', { class: 'bloc avertissement' }, prevenir(p))),
  surRetrait && h('button', { type: 'button', class: 'lien', 'aria-label': `Retirer ${p.espece}`, onclick: () => surRetrait(i) }, 'Retirer'))));

export function ecranPeche({ aller }) {
  const sorties = trierRecentes(etat.activites.filter((a) => a.peche)), r = records(sorties), b = etat.brouillons.peche, prises = carnet(sorties);
  let zone = null;
  if (etat.spots.length) {
    zone = carte.plan({ classe: 'plan-moyen' }, h('div', { class: 'carte-boutons bas' }, carte.boutonFond()));
    poserSpots(aller);
    carte.cadrer(etat.spots.map((s) => [s.lat, s.lon]));
  }
  return { titre: 'Pêche', retour: '#/sports', bandeau: true, contenu: [
    bandeau('peche', 'Note tes prises, garde tes spots secrets et trouve les bonnes heures.', h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => { if (!b) await nouvelleSeance('peche', { prises: [] }); aller('#/peche/sortie'); }) }, b ? `Reprendre ma sortie (${pluriel(b.prises.length, 'prise')})` : 'Commencer une sortie')),
    h('section', { class: 'carte' }, h('h2', {}, 'Avant de partir'), raccourcis([
      ['planning', 'velo', 'Météo de pêche', 'Les meilleures heures, selon le poisson visé', '#/peche/meteo'],
      ['carte', 'rando', 'Carte de pêche', 'Rivières et étangs : ce que tu as le droit d’utiliser', '#/peche/carte'],
      ['journal', 'basket', 'Matériel et règles', `1re catégorie : ${ouverture('1', jourLocal()).ouvert ? 'ouverte' : 'fermée'}. Brochet : ${ouverture('2', jourLocal()).brochet ? 'ouvert' : 'fermé'}`, '#/peche/regles']])),
    !sorties.length && !b && h('section', { class: 'carte' }, h('h2', {}, 'Comment ça marche'), h('ol', { class: 'etapes' }, [
      'Appuie sur « Commencer une sortie » en arrivant au bord de l’eau.', 'À chaque poisson, note l’espèce. La taille, le poids et la photo sont facultatifs.', 'Enregistre à la fin : tes prises vont dans ton carnet, et l’appli trouve tes records, tes meilleures heures et tes meilleurs leurres.',
    ].map((x) => h('li', {}, x)))),
    prises.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Carnet de prises'), galerie(prises.slice(0, 6)), h('a', { class: 'bouton secondaire', href: '#/peche/carnet' }, `Voir le carnet (${pluriel(prises.length, 'prise')})`)),
    r.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Records par espèce'), h('ul', { class: 'liste' }, r.map((x) => h('li', { class: 'ligne' },
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, x.espece), h('span', { class: 'discret' }, pluriel(x.nombre, 'prise'))),
      h('span', { class: 'valeur' }, [x.taille && `${nombre(x.taille.valeur, 1)} cm`, x.poids && `${nombre(x.poids.valeur, 2)} kg`].filter(Boolean).join(' · ') || '–'))))),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes spots secrets'), zone,
      !etat.spots.length && h('p', { class: 'discret' }, 'Ils restent sur ton téléphone. Ils partent seulement dans ton fichier de sauvegarde.'),
      h('ul', { class: 'liste' }, etat.spots.map((s) => h('li', {}, h('a', { class: 'ligne', href: `#/spot/${encodeURIComponent(s.id)}` }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, s.nom), s.notes && h('span', { class: 'discret bloc note' }, s.notes)), icone('droite'))))),
      h('a', { class: 'bouton secondaire', href: '#/spot/nouveau' }, 'Ajouter un spot')),
    sorties.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Dernières sorties'), h('ul', { class: 'liste' }, sorties.slice(0, 10).map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/activite/${encodeURIComponent(a.id)}` },
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, nomSpot(a.peche.spot) ?? (a.peche.lieu || dateCourte(a.debut))), h('span', { class: 'discret' }, `${dateCourte(a.debut)} · ${a.peche.prises.length ? pluriel(a.peche.prises.length, 'prise') : 'aucune prise'}`)), icone('droite')))))),
  ] };
}

export function ecranSortiePeche({ aller }) {
  const b = etat.brouillons.peche;
  if (!b) return null;
  const spot = etat.spots.find((s) => s.id === b.spot), departement = b.departement ?? (REGLES_LOCALES[spot?.departement] ? spot.departement : reglesPeche());
  const prevenir = (p) => avisTaille(REGLES_LOCALES[departement], p, spot ? { eau: spot.eau, categorie: spot.categorie, cours: spot.cours } : {}, b.debut.slice(0, 10));
  const garder = (x) => essayer(() => modifierBrouillon('peche', x)), noter = (cle) => (e) => essayer(() => modifierBrouillon('peche', { [cle]: e.target.value, dernier: Date.now() }, { silencieux: true }));
  const meteo = h('input', { type: 'text', maxlength: 120, value: b.meteo ?? '', placeholder: 'Nuageux, 12 °C, peu de vent', onchange: noter('meteo') });
  const infos = h('section', { class: 'carte' }, h('h2', {}, 'La sortie'),
    champ('Début', h('input', { type: 'datetime-local', value: b.debut, max: dateHeureLocale(), onchange: (e) => { const v = e.target.value.slice(0, 16); if (dateHeureValide(v) && v <= dateHeureLocale()) garder({ debut: v }); else { e.target.value = etat.brouillons.peche.debut; message('Cette date est vide ou dans le futur.'); } } }), { id: 'debut-peche' }),
    etat.spots.length > 0 && champ('Spot', choix([['', 'Aucun'], ...etat.spots.map((s) => [s.id, s.nom])], b.spot ?? '', { onchange: (e) => garder({ spot: e.target.value || undefined }) }), { id: 'spot' }),
    champ('Tailles à vérifier', choix([['', 'Aucune'], ...Object.entries(REGLES_LOCALES).map(([code, l]) => [code, `${l.nom} (${l.annee})`])], departement, { onchange: (e) => { choisirReglesPeche(e.target.value); garder({ departement: e.target.value }); } }), { id: 'regles-peche', aide: 'L’appli te prévient si un poisson est trop petit pour être gardé.' }),
    champ('Lieu', h('input', { type: 'text', maxlength: 80, value: b.lieu ?? '', onchange: noter('lieu') }), { id: 'lieu', aide: 'Facultatif' }),
    champ('Météo', meteo, { id: 'meteo', aide: 'Facultatif' }),
    h('button', { type: 'button', class: 'bouton secondaire', id: 'chercher-meteo', onclick: async () => {
      try {
        const s = etat.spots.find((x) => x.id === etat.brouillons.peche.spot), p = s ?? await positionActuelle();
        await modifierBrouillon('peche', { meteo: await meteoIci([p.lat, p.lon]) });
      } catch (e) { message(e.message); }
    } }, 'Météo de maintenant'),
    h('p', { class: 'discret' }, 'Météo : ', h('a', { class: 'lien-texte', href: 'https://open-meteo.com', target: '_blank', rel: 'noopener' }, 'Open-Meteo'), '. Ta position est arrondie à environ 10 km.'));
  let photo = null;
  const apercu = h('p', { class: 'discret' });
  const fichier = h('input', { type: 'file', accept: 'image/*', id: 'photo-prise', class: 'invisible', onchange: () => essayer(async () => {
    if (!fichier.files[0]) return;
    if (tropGros(fichier.files[0], 40)) { message('Cette photo est trop lourde.'); return; }
    try { photo = await photoAPublier(fichier.files[0], { cote: 1000, octets: 140000 }); apercu.textContent = 'Photo ajoutée.'; } catch { message('Cette photo ne s’ouvre pas. Essaie une autre image.'); }
  }) });
  const tropPetit = h('p', { class: 'avertissement fort', role: 'status' });
  const verifier = () => { const v = new FormData(prise); tropPetit.textContent = prevenir({ espece: v.get('espece'), taille: lireNombre(v.get('taille')) }) ?? ''; };
  const prise = h('form', { class: 'carte', novalidate: true, oninput: verifier, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(prise)), p = { espece: v.espece.trim(), taille: lireNombre(v.taille), poids: lireNombre(v['poids-prise']), leurre: v.leurre.trim() || null, heure: v['heure-prise'] || null, photo };
    if (montrerErreurs(prise, erreursPrise(p))) return;
    const propre = Object.fromEntries(Object.entries(p).filter(([, x]) => x !== null));
    await essayer(async () => { await modifierBrouillon('peche', { prises: [...etat.brouillons.peche.prises, propre], dernier: Date.now() }); message(`${propre.espece} : c’est noté.`); });
  } }, h('h2', {}, 'Ajouter une prise'),
    champ('Espèce', h('input', { type: 'text', list: 'especes', maxlength: 40, autocomplete: 'off' }), { id: 'espece' }), h('datalist', { id: 'especes' }, ESPECES.map((x) => h('option', { value: x }))),
    h('div', { class: 'deux' }, champ('Taille (cm)', saisieNombre(null), { id: 'taille', aide: 'Facultatif' }), champ('Poids (kg)', saisieNombre(null), { id: 'poids-prise', aide: 'Facultatif' })),
    tropPetit,
    champ('Heure', h('input', { type: 'time', value: b.original ? '' : dateHeureLocale().slice(11) }), { id: 'heure-prise', aide: 'Facultatif. Sert à trouver tes meilleures heures.' }),
    champ('Leurre ou appât', h('input', { type: 'text', maxlength: 60, value: b.prises.at(-1)?.leurre ?? '' }), { id: 'leurre', aide: 'Facultatif' }),
    fichier, h('label', { class: 'bouton secondaire', for: 'photo-prise' }, 'Ajouter une photo'), apercu,
    h('button', { class: 'bouton' }, 'Noter la prise'));
  return { titre: b.original ? 'Modifier la sortie' : 'Sortie pêche', retour: '#/peche', contenu: [
    b.prises.length > 0 && h('section', { class: 'carte' }, h('h2', {}, pluriel(b.prises.length, 'prise')), listePrises(b.prises, (i) => garder({ prises: b.prises.filter((_, n) => n !== i) }), prevenir)),
    prise, infos,
    formulaireFin(b, { retour: '#/peche', aller, details: () => { const x = etat.brouillons.peche; return { sport: 'peche', peche: { prises: x.prises, ...(x.spot && { spot: x.spot }), ...(x.lieu?.trim() && { lieu: x.lieu.trim() }), ...(x.meteo?.trim() && { meteo: x.meteo.trim() }) } }; } })] };
}

export function cartePeche(a, aller) {
  const p = a.peche;
  return h('section', { class: 'carte' }, h('h2', {}, nomSpot(p.spot) ?? p.lieu ?? 'Sortie pêche'), p.meteo && h('p', { class: 'discret' }, p.meteo),
    p.prises.length ? listePrises(p.prises) : h('p', {}, 'Aucune prise cette fois.'),
    h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => rouvrir('peche', a, { prises: p.prises, spot: p.spot, lieu: p.lieu, meteo: p.meteo }, aller, '#/peche/sortie')) }, 'Modifier les prises'));
}
