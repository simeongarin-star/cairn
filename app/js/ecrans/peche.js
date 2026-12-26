import { h } from '../interface/dom.js';
import { champ, choix, segments, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer, message } from '../interface/message.js';
import { dateCourte, pluriel } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { ESPECES, LIMITES } from '../config/peche.js';
import { REGLES_LOCALES } from '../config/peche-locale.js';
import { reglesPeche, choisirReglesPeche } from '../plateforme/preferences.js';
import { boutonSos } from './sos.js';
import { records, erreursPrise, carnet, ouverture, avisTaille, limitesDuJour, avisLimite, reglesPerimees } from '../logique/peche.js';
import { trierRecentes } from '../logique/journal.js';
import { jourLocal, dateHeureLocale, dateHeureValide } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';
import { photoAPublier, tropGros } from '../plateforme/fichiers.js';
import { positionActuelle } from '../plateforme/position.js';
import { meteoIci } from '../plateforme/reseau.js';
import { bandeau, raccourcis } from '../interface/bandeau.js';
import { nouvelleSeance, formulaireFin, rouvrir } from './fin-seance.js';
import { galerie } from './carnet.js';
import { lienReussites } from './reussites.js';
import { poserSpots } from './spots.js';

const nomSpot = (id) => etat.spots.find((s) => s.id === id)?.nom;
const textePrise = (p) => [p.gardee === true ? 'Gardé' : p.gardee === false && 'Relâché', p.heure?.replace(/^0/, '').replace(':', ' h '), p.taille && `${nombre(p.taille, 1)} cm`, p.poids && `${nombre(p.poids, 2)} kg`, p.leurre].filter(Boolean).join(' · ');
const listePrises = (prises, surRetrait, prevenir = null, surSort = null) => h('ul', { class: 'liste' }, prises.map((p, i) => h('li', { class: 'ligne prise' },
  p.photo && h('img', { class: 'photo-prise', src: p.photo, alt: `Photo : ${p.espece}` }),
  h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, p.espece), h('span', { class: 'discret' }, textePrise(p))),
  surSort && h('button', { type: 'button', class: 'lien', 'aria-label': `${p.espece} : noter ${p.gardee ? 'relâché' : 'gardé'}`, onclick: () => surSort(i) }, p.gardee ? 'Relâcher' : 'Garder'),
  surRetrait && h('button', { type: 'button', class: 'lien', 'aria-label': `Retirer ${p.espece}`, onclick: () => surRetrait(i) }, 'Retirer'), prevenir?.(p) && h('span', { class: 'avertissement' }, prevenir(p)))));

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
      ['carte', 'rando', 'Carte de pêche', 'Cherche un étang, une rivière ou une catégorie', '#/peche/carte'],
      ['peche', 'peche', 'Quel poisson ?', 'En photo, ou par ce que tu vois', '#/peche/poissons'],
      ['noeud', 'muscu', 'Nœuds et montages', 'Pas à pas', '#/peche/noeuds'],
      ['journal', 'basket', 'Matériel et règles', `1re catégorie : ${ouverture('1', jourLocal()).ouvert ? 'ouverte' : 'fermée'}. Brochet : ${ouverture('2', jourLocal()).brochet ? 'ouvert' : 'fermé'}`, '#/peche/regles']])),
    !sorties.length && !b && h('section', { class: 'carte' }, h('h2', {}, 'Comment ça marche'), h('ol', { class: 'etapes' }, [
      'Appuie sur « Commencer une sortie » en arrivant au bord de l’eau.', 'À chaque poisson, note l’espèce. La taille, le poids et la photo sont facultatifs.', 'Enregistre à la fin : tes prises vont dans ton carnet, et l’appli trouve tes records, tes meilleures heures et tes meilleurs leurres.',
    ].map((x) => h('li', {}, x)))),
    prises.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Carnet de prises'), galerie(prises.slice(0, 6)), h('a', { class: 'bouton secondaire', href: '#/peche/carnet' }, `Voir le carnet (${pluriel(prises.length, 'prise')})`)),
    prises.length > 0 && lienReussites(),
    r.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Records par espèce'), h('ul', { class: 'liste' }, r.map((x) => h('li', { class: 'ligne' },
      h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, x.espece), h('span', { class: 'discret' }, pluriel(x.nombre, 'prise'))),
      h('span', { class: 'valeur' }, [x.taille && `${nombre(x.taille.valeur, 1)} cm`, x.poids && `${nombre(x.poids.valeur, 2)} kg`].filter(Boolean).join(' · ') || '–'))))),
    h('section', { class: 'carte' }, h('h2', {}, 'Mes spots secrets'), zone,
      !etat.spots.length && h('p', { class: 'discret' }, 'Ils restent sur ton téléphone.'),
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
  const ouEau = spot?.eau, limites = ouEau === 'mer' ? [] : REGLES_LOCALES[departement]?.limites ?? LIMITES, jour = b.debut.slice(0, 10);
  // La limite vaut pour la journée entière : on compte aussi les autres sorties du jour.
  const duJour = () => [...etat.activites.filter((a) => a.peche && a.debut.startsWith(jour) && a.id !== b.original?.id).flatMap((a) => a.peche.prises), ...etat.brouillons.peche.prises];
  const prevenir = (p) => p.gardee !== false && avisTaille(REGLES_LOCALES[departement], p, spot ? { eau: spot.eau, categorie: spot.categorie, cours: spot.cours } : {}, b.debut.slice(0, 10));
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
  const verifier = () => { const v = new FormData(prise), espece = v.get('espece'); tropPetit.textContent = [avisTaille(REGLES_LOCALES[departement], { espece, taille: lireNombre(v.get('taille')) }, spot ? { eau: spot.eau, categorie: spot.categorie, cours: spot.cours } : {}, jour), gardee && avisLimite(limites, duJour(), espece)].filter(Boolean).join(' '); };
  let gardee = false; // remis à l'eau, sauf si tu dis le contraire
  const sort = h('div', {}), choisirSort = (v) => { gardee = v === 'oui'; sort.replaceChildren(segments('Ce poisson', [['non', 'Relâché'], ['oui', 'Gardé']], v, (x) => { choisirSort(x); sort.querySelector('[aria-pressed=true]').focus(); verifier(); })); };
  choisirSort('non');
  const prise = h('form', { class: 'carte', novalidate: true, oninput: verifier, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(prise)), p = { espece: v.espece.trim(), taille: lireNombre(v.taille), poids: lireNombre(v['poids-prise']), leurre: v.leurre.trim() || null, heure: v['heure-prise'] || null, photo, gardee };
    if (montrerErreurs(prise, erreursPrise(p))) return;
    const propre = Object.fromEntries(Object.entries(p).filter(([, x]) => x !== null));
    await essayer(async () => { await modifierBrouillon('peche', { prises: [...etat.brouillons.peche.prises, propre], espece: null, dernier: Date.now() }); message(`${propre.espece} : c’est noté.`); });
  } }, h('h2', {}, 'Ajouter une prise'),
    champ('Espèce', h('input', { type: 'text', list: 'especes', maxlength: 40, autocomplete: 'off', value: b.espece ?? '' }), { id: 'espece' }), h('a', { class: 'lien au-bord', href: '#/peche/poissons' }, 'C’est quoi ce poisson ?'), h('datalist', { id: 'especes' }, ESPECES.map((x) => h('option', { value: x }))),
    h('div', { class: 'deux' }, champ('Taille (cm)', saisieNombre(null), { id: 'taille', aide: 'Facultatif' }), champ('Poids (kg)', saisieNombre(null), { id: 'poids-prise', aide: 'Facultatif' })),
    h('p', { class: 'fort' }, 'Tu en fais quoi ?'), sort, tropPetit,
    champ('Heure', h('input', { type: 'time', value: b.original ? '' : dateHeureLocale().slice(11) }), { id: 'heure-prise', aide: 'Facultatif. Sert à trouver tes meilleures heures.' }),
    champ('Leurre ou appât', h('input', { type: 'text', maxlength: 60, value: b.prises.at(-1)?.leurre ?? '' }), { id: 'leurre', aide: 'Facultatif' }),
    fichier, h('label', { class: 'bouton secondaire', for: 'photo-prise' }, 'Ajouter une photo'), apercu,
    h('button', { class: 'bouton' }, 'Noter la prise'));
  const compte = limitesDuJour(limites, duJour()).filter((l) => l.gardes), locales = REGLES_LOCALES[departement];
  const carteLimites = compte.length > 0 && h('div', { class: 'encadre' }, h('p', { class: 'fort' }, 'Gardés aujourd’hui'),
    compte.map((l) => h('p', { class: l.gardes > l.max || l.dont.gardes > l.dont.max ? 'avertissement fort' : null }, `${l.nom} : ${l.gardes} sur ${l.max}${l.dont.gardes ? `, dont ${l.dont.nom} : ${l.dont.gardes} sur ${l.dont.max}` : ''}`)),
    h('p', { class: 'discret' }, [locales ? `Limites du ${locales.nom}, ${locales.annee}.` : 'Limite nationale en 2e catégorie. Ton département peut être plus strict.', locales && reglesPerimees(locales, jour) && 'Elles ont pu changer : vérifie.', ouEau === 'etang' && 'Dans un étang, c’est le panneau du lieu qui décide.'].filter(Boolean).join(' ')));
  return { titre: b.original ? 'Modifier la sortie' : 'Sortie pêche', retour: '#/peche', contenu: [
    b.prises.length > 0 && h('section', { class: 'carte' }, h('h2', {}, pluriel(b.prises.length, 'prise')), listePrises(b.prises, (i) => garder({ prises: b.prises.filter((_, n) => n !== i) }), prevenir, (i) => { const p = b.prises[i], avis = !p.gardee && avisLimite(limites, duJour(), p.espece); garder({ prises: b.prises.map((x, n) => (n === i ? { ...x, gardee: !x.gardee } : x)) }); if (avis) message(avis, null, null, 8); }),
      carteLimites),
    prise, infos, boutonSos('lien sos'),
    formulaireFin(b, { retour: '#/peche', aller, effort: false, details: () => { const x = etat.brouillons.peche; return { sport: 'peche', peche: { prises: x.prises, ...(x.spot && { spot: x.spot }), ...(x.lieu?.trim() && { lieu: x.lieu.trim() }), ...(x.meteo?.trim() && { meteo: x.meteo.trim() }) } }; } })] };
}

export function cartePeche(a, aller) {
  const p = a.peche;
  return h('section', { class: 'carte' }, h('h2', {}, nomSpot(p.spot) ?? p.lieu ?? 'Sortie pêche'), p.meteo && h('p', { class: 'discret' }, p.meteo),
    p.prises.length ? listePrises(p.prises) : h('p', {}, 'Aucune prise cette fois.'),
    h('button', { type: 'button', class: 'bouton secondaire', onclick: () => essayer(() => rouvrir('peche', a, { prises: p.prises, spot: p.spot, lieu: p.lieu, meteo: p.meteo }, aller, '#/peche/sortie')) }, 'Modifier les prises'));
}
