// « Ce que le coach sait de toi » : sports, niveau, âge, anciennes blessures. Tout est facultatif et reste sur le téléphone.
import { h } from '../interface/dom.js';
import { silhouette } from '../interface/silhouette.js';
import { segments } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { essayer } from '../interface/message.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { AGES, BLESSURES, NIVEAUX, PREVENTION, ZONES_CORPS } from '../config/coach.js';
import { SPORTS } from '../config/sports.js';
import { debute, joursDeSautsMax, seanceCalme, seanceDuSport, zonesFragiles, zonesGueries } from '../logique/profil-coach.js';
import { SEANCES } from '../config/programme.js';
import { jourLocal } from '../logique/dates.js';

const moi = () => etat.profil?.coach ?? {};
const changer = (x) => essayer(() => enregistrerProfil({ coach: { ...moi(), ...x } }));
const blessures = () => moi().blessures ?? [];
const petit = (t) => t[0].toLowerCase() + t.slice(1);
// Le résumé, sur la page du coach.
export function lienProfilCoach() {
  const c = moi(), l = blessures(), dit = [NIVEAUX.find(([v]) => v === c.niveau)?.[1], l.length > 0 && `à ménager : ${l.map((b) => petit(ZONES_CORPS.find((z) => z.id === b.zone).nom)).join(', ')}`].filter(Boolean).join(' · ');
  return h('a', { class: 'carte identite', href: '#/coach/profil', id: 'profil-coach' }, icone('profil'), h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, 'Ce que le coach sait de toi'), h('span', { class: 'discret' }, dit || 'Tes sports, ton niveau, tes anciennes blessures')), icone('droite'));
}
export function ecranCoachProfil() {
  const c = moi(), sports = etat.profil?.sports ?? [], l = blessures();
  const basculerSport = (id) => essayer(() => enregistrerProfil({ sports: sports.includes(id) ? sports.filter((x) => x !== id) : [...sports, id] }));
  const basculerZone = (zone) => { const ici = blessures(); changer({ blessures: ici.some((b) => b.zone === zone) ? ici.filter((b) => b.zone !== zone) : [...ici, { zone, etat: 'fragile' }] }); };
  return { titre: 'Ce que le coach sait de toi', retour: '#/coach', contenu: [
    h('p', { class: 'discret' }, 'Tout est facultatif, et tout reste sur ton téléphone : tes amis ne le voient pas.'),
    h('section', { class: 'carte' }, h('h2', {}, 'Tes sports'), h('div', { class: 'visite-sports', role: 'group', 'aria-label': 'Tes sports' }, SPORTS.map((s) => h('button', { type: 'button', class: 'puce', id: `mon-sport-${s.id}`, 'data-sport': s.id, 'aria-pressed': String(sports.includes(s.id)), onclick: () => basculerSport(s.id) }, icone(s.id), s.nom))),
      h('p', { class: 'discret' }, 'Ils décident aussi de tes stats et de ton rang.')),
    h('section', { class: 'carte' }, h('h2', {}, 'Ton niveau'), h('div', { class: 'pile' }, segments('Ton niveau', NIVEAUX, c.niveau, (niveau) => changer({ niveau }))),
      h('h2', {}, 'Ton âge'), segments('Ton âge', AGES, c.age, (age) => changer({ age }))),
    h('section', { class: 'carte' }, h('h2', {}, 'Tes anciennes blessures'), h('p', { class: 'discret' }, 'Une entorse, une tendinite, une fracture… Touche l’endroit.'),
      silhouette(l.map((b) => b.zone), basculerZone, 'Où as-tu été blessé ?'),
      l.map((b) => { const z = ZONES_CORPS.find((x) => x.id === b.zone); return h('div', { class: 'champ' }, h('p', { class: 'fort' }, z.nom), segments(z.nom, BLESSURES, b.etat, (etatZone) => changer({ blessures: blessures().map((x) => (x.zone === b.zone ? { ...x, etat: etatZone } : x)) }))); }),
      h('p', { class: 'discret' }, 'Tu as mal en ce moment ? Dis-le plutôt dans les questions du jour. Tu reviens tout juste de blessure ? ', h('a', { href: '#/reprise' }, 'Prépare ta reprise'), '.')),
    consequences(c, sports)] };
}
// Dire franchement ce que ça change : pas de réponse demandée pour rien.
function consequences(c, sports) {
  const fragiles = zonesFragiles(c), gueries = zonesGueries(c), libre = seanceDuSport(sports, etat.activites), noms = (z) => z.map((x) => petit(x.nom)).join(', ');
  const suit = [libre && `Les jours libres, il te propose selon tes sports : aujourd’hui, « ${SEANCES[libre].titre} ».`,
    seanceCalme(sports) !== 'shoot' && 'Pour récupérer, il te propose une balade, pas des tirs au panier.',
    debute(c, etat.activites, jourLocal()) && 'Tu débutes : les séances dures sont allégées, jusqu’à ce que tu aies deux mois réguliers.',
    fragiles.some((z) => z.bas) && `Encore sensible (${noms(fragiles.filter((z) => z.bas))}) : pas de séance de sauts.`,
    fragiles.length > 0 && 'Une séance qui tire sur une zone sensible est allégée.',
    !fragiles.some((z) => z.bas) && gueries.some((z) => z.bas) && `Pas plus de ${joursDeSautsMax(c)} jours de sauts par semaine, matchs compris.`].filter(Boolean);
  const conseils = [...fragiles, ...gueries].map((z) => [z, PREVENTION[z.id]]);
  return [suit.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Ce que ça change'), h('ul', { class: 'puces' }, suit.map((t) => h('li', {}, t))), h('p', { class: 'discret' }, 'Ces réponses peuvent seulement alléger. Elles ne te font jamais en faire plus.')),
    conseils.length > 0 && h('section', { class: 'carte' }, h('h2', {}, 'Pour ne pas te reblesser'), h('ul', { class: 'puces' }, conseils.map(([z, t]) => h('li', {}, h('span', { class: 'fort' }, `${z.nom} : `), t))),
      h('p', { class: 'discret' }, 'Une minute pendant l’échauffement suffit, sans douleur. Un kiné te donnera mieux.'))];
}
