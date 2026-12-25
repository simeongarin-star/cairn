// Est-ce que c'est bon pour pêcher, et à quelle heure ?
import { h } from '../interface/dom.js';
import { champ, choix, segments } from '../interface/champs.js';
import { dateLongue, dateCourte } from '../interface/textes.js';
import { etat } from '../donnees/magasin.js';
import { CIBLES, EAUX, INERTIE } from '../config/peche.js';
import { ouverture } from '../logique/peche.js';
import { eauEstimee, heuresPeche, meilleursCreneaux, niveauNote, tendancePression } from '../logique/meteo-peche.js';
import { jourLocal, ajouterJours, dateHeureLocale } from '../logique/dates.js';
import { nombre } from '../logique/nombres.js';
import { positionActuelle } from '../plateforme/position.js';
import { meteoPeche } from '../plateforme/reseau.js';

const vue = { lieu: null, meteo: null, charge: false, erreur: '', cible: 'carnassier', eau: 'etang', jour: null }; // jour : null = aujourd'hui, ou demain s'il est trop tard
const heure = (t) => `${Number(t.slice(11, 13))} h ${t.slice(14, 16)}`;
const phrase = (raisons) => { const t = raisons.join(', '); return t && `${t[0].toUpperCase()}${t.slice(1)}.`; };

export function ecranMeteoPeche({ id, aller, rafraichir }) {
  const spot = etat.spots.find((s) => s.id === id);
  if (id && !spot) return null;
  const charger = async (trouver) => {
    if (vue.charge) return;
    const lieu = id ?? 'moi';
    Object.assign(vue, { lieu, charge: true, erreur: '', meteo: null });
    try { const p = await trouver(); vue.meteo = await meteoPeche([p.lat, p.lon]); } catch (e) { vue.erreur = e.message; }
    vue.charge = false;
    if (location.hash.startsWith('#/peche/meteo')) rafraichir();
  };
  if (vue.lieu !== (id ?? 'moi') && !vue.charge) { Object.assign(vue, { lieu: id ?? 'moi', meteo: null, erreur: '' }); if (spot) charger(() => spot); }
  const maintenant = dateHeureLocale(), eau = spot?.eau ?? vue.eau, m = vue.lieu === (id ?? 'moi') ? vue.meteo : null;
  const contenu = [
    etat.spots.length > 0 && champ('Où', choix([['', 'Ma position'], ...etat.spots.map((s) => [s.id, s.nom])], id ?? '', { onchange: (e) => aller(e.target.value ? `#/peche/meteo/${encodeURIComponent(e.target.value)}` : '#/peche/meteo') }), { id: 'meteo-lieu' }),
    segments('Poisson', CIBLES.map((c) => [c.id, c.nom]), vue.cible, (cible) => { vue.cible = cible; rafraichir(); }),
    !spot?.eau && champ('Type d’eau', choix(EAUX, eau, { onchange: (e) => { vue.eau = e.target.value; rafraichir(); } }), { id: 'meteo-eau' }),
    vue.charge && h('p', { class: 'attente', role: 'status' }, 'Je cherche la météo…'),
    vue.erreur && h('p', { class: 'avertissement' }, vue.erreur),
    !m && !vue.charge && h('button', { type: 'button', class: 'bouton', onclick: () => { charger(spot ? () => spot : positionActuelle); rafraichir(); } }, spot ? 'Réessayer' : 'Voir la météo à ma position')];
  if (m) contenu.push(...resultats(m, { maintenant, eau, rafraichir, spot }));
  contenu.push(h('p', { class: 'discret' }, 'Météo : ', h('a', { class: 'lien-texte', href: 'https://open-meteo.com', target: '_blank', rel: 'noopener' }, 'Open-Meteo'), '. L’endroit est arrondi à environ 10 km avant d’être envoyé.'));
  return { titre: 'Météo de pêche', retour: spot ? `#/spot/${encodeURIComponent(id)}` : '#/peche', contenu };
}

// Une heure = une colonne : plus elle est haute, meilleur est le moment.
function colonneHeure(x, creneaux) {
  const h1 = Number(x.quand.slice(11, 13)), barre = h('span', {}), niveau = x.danger ? 'Orage' : niveauNote(x.note);
  barre.style.height = `${x.danger ? 0 : x.note}%`;
  const top = !x.danger && creneaux.some((c) => h1 >= c.de && h1 < c.a);
  return h('li', { class: top ? 'top' : null }, h('span', {}, `${h1} h`), h('span', { class: 'colonne', 'aria-hidden': 'true' }, barre), h('span', {}, niveau), h('span', { class: 'discret' }, `${nombre(x.air)} °C`), x.pluie > 0 && h('span', { class: 'discret' }, 'Pluie'));
}

function resultats(m, { maintenant, eau, rafraichir, spot }) {
  const liste = (n) => { const x = ajouterJours(jourLocal(), n); return heuresPeche(m, x, eauEstimee(m.jours, x, eau), vue.cible, maintenant); };
  const choisi = vue.jour ?? (liste(0).length ? 0 : 1), jour = ajouterJours(jourLocal(), choisi), heures = liste(choisi);
  const ferme = spot?.acces === 'interdit' ? 'Tu as noté ce spot comme interdit à la pêche.' : spot?.categorie === '1' && spot.acces !== 'prive' && !ouverture('1', jour).ouvert
    ? `1re catégorie : pêche fermée jusqu’au ${dateCourte(ouverture('1', jour).prochaine.debut)} (date nationale).` : null;
  const ici = m.heures.find((x) => x.quand.slice(0, 13) === maintenant.slice(0, 13)), tEau = eauEstimee(m.jours, maintenant.slice(0, 10), eau);
  const now = heuresPeche(m, maintenant.slice(0, 10), tEau, vue.cible, maintenant)[0], ouvert = now?.quand.slice(0, 13) === maintenant.slice(0, 13);
  const creneaux = meilleursCreneaux(heures), j = m.jours.find((x) => x.jour === jour);
  const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v)), pression = tendancePression(m.heures, maintenant);
  return [
    ferme && h('p', { class: 'avertissement fort' }, ferme),
    ici && h('section', { class: 'carte' }, h('h2', {}, 'Maintenant'),
      h('p', { class: 'fort' }, !ouvert ? 'Il fait nuit : la pêche est fermée.' : now.danger ? 'N’y va pas : orage.' : `Moment ${niveauNote(now.note).toLowerCase()} pour pêcher`),
      ouvert && h('p', { class: 'discret' }, phrase(now.raisons)),
      h('dl', { class: 'chiffres' }, chiffre('Air', `${nombre(ici.air)} °C`), tEau !== null && chiffre('Eau (estimée)', `${tEau} °C`), chiffre('Vent', `${nombre(ici.vent)} km/h`), chiffre('Pluie', ici.pluie ? `${nombre(ici.pluie, 1)} mm` : 'Non'), pression && chiffre('Pression', pression[0].toUpperCase() + pression.slice(1)))),
    h('section', { class: 'carte' }, h('h2', {}, 'Meilleurs moments'),
      segments('Jour', [[0, 'Aujourd’hui'], [1, 'Demain'], [2, 'Après-demain']], choisi, (x) => { vue.jour = x; rafraichir(); }),
      h('p', { class: 'discret' }, [dateLongue(jour), j?.lever && `soleil de ${heure(j.lever)} à ${heure(j.coucher)}`].filter(Boolean).join(', ')),
      creneaux.length ? h('ul', { class: 'liste' }, creneaux.map((c) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, `${c.de} h à ${c.a} h`), h('span', { class: 'discret' }, phrase(c.raisons))), h('span', { class: 'valeur' }, c.niveau))))
        : h('p', {}, heures.length ? 'Aucun bon créneau ce jour-là.' : 'C’est fini pour aujourd’hui. Regarde demain.'),
      heures.length > 0 && h('ul', { class: 'bande-heures glisse' }, heures.map((x) => colonneHeure(x, creneaux)))),
    h('details', { class: 'consignes carte' }, h('summary', {}, 'Comment c’est calculé ?'),
      h('p', {}, 'La note regarde la lumière, les nuages, le vent, la pluie et la température de l’eau. C’est une aide pour choisir, pas une promesse.'),
      !INERTIE[eau] ? h('p', {}, 'La température de l’eau n’est pas affichée ici : un lac ou la mer sont trop profonds pour la calculer avec l’air.') : h('p', {}, `La température de l’eau est calculée avec l’air des 60 derniers jours, pas mesurée. En rivière, compte environ 2 °C d’erreur, parfois plus de 5.`),
      h('p', {}, 'La pression est affichée mais ne compte pas : son effet n’est pas prouvé.'))];
}
