// L'échauffement et les sauts, un moment après l'autre, avec un chrono et la voix. L'avancée est gardée avec la séance en cours.
import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { barre } from '../interface/jauge.js';
import { essayer } from '../interface/message.js';
import { etat, modifierBrouillon } from '../donnees/magasin.js';
import { moments, regles, aGuider, phraseMoment, dureeGuidee } from '../logique/guidee.js';
import { dire, seTaire, vibrer } from '../plateforme/voix.js';
import { voixActive, activerVoix } from '../plateforme/preferences.js';
import { garderAllume } from '../plateforme/ecran.js';

const SEANCES = ['guidee', 'muscu', 'shoot'];
const lus = new Map(); // les moments déjà calculés, par liste d'étapes
const lire = (etapes) => { const cle = etapes.join('|'); if (!lus.has(cle)) lus.set(cle, moments(etapes)); return lus.get(cle); };
const enRoute = () => SEANCES.map((id) => etat.brouillons[id]).find((b) => b?.guide && !b.guide.fini);
const chrono = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const resteDe = (g) => Math.max(0, Math.ceil(((g.finA ?? 0) - Date.now()) / 1000));

function entrer(b, i) {
  const g = b.guide, liste = lire(g.etapes), m = liste[i];
  if (!m) { garderAllume(false); dire('C’est fini pour cette partie. Bien joué.'); return modifierBrouillon(b.id, { guide: { ...g, i, finA: null, reste: null, fini: true }, dernier: Date.now() }); }
  allume = true; garderAllume(true);
  vibrer(m.genre !== 'repos');
  dire(phraseMoment(m, liste[i + 1]));
  const roule = m.genre === 'chrono' || m.genre === 'repos';
  return modifierBrouillon(b.id, { guide: { ...g, i, finA: roule ? Date.now() + m.secondes * 1000 : null, reste: null, prevenu: false }, dernier: Date.now() });
}
let occupe = false, allume = false;
setInterval(() => {
  const b = enRoute(), g = b?.guide;
  if (allume && !b) { allume = false; garderAllume(false); } // séance enregistrée ou abandonnée
  if (!g?.finA || occupe) return;
  const reste = resteDe(g), zone = document.getElementById('guide-temps'), m = lire(g.etapes)[g.i];
  if (zone) zone.textContent = chrono(reste);
  if (reste > 0) { if (reste <= 5 && m.genre === 'repos' && !g.prevenu) { g.prevenu = true; dire('Prépare-toi.'); } return; }
  occupe = true;
  essayer(() => entrer(b, g.i + 1)).finally(() => { occupe = false; });
}, 250);

export async function commencerGuide(id, etapes) { await entrer({ ...etat.brouillons[id], guide: { etapes } }, 0); }

// id : la séance en cours. etapes : celles du planning. toutes : false quand le reste se note en direct.
export function carteGuide(id, etapes, { toutes = false } = {}) {
  const b = etat.brouillons[id], voulues = toutes ? etapes ?? [] : aGuider(etapes ?? []), g = b?.guide;
  if (!b || b.original || (!g && !lire(voulues).length)) return null;
  if (!g) return h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, toutes ? 'Séance guidée' : voulues.length > 1 ? 'Échauffement et sauts' : 'Échauffement'), h('span', { class: 'discret' }, `${dureeGuidee(lire(voulues))} min`)),
    h('p', { class: 'discret' }, 'Le chrono avance tout seul et la voix te dit quoi faire. Pose le téléphone et bouge.'),
    h('button', { type: 'button', class: 'bouton', id: 'guide-lancer', onclick: () => essayer(() => commencerGuide(id, voulues)) }, icone('jouer'), 'Me guider'));
  const liste = lire(g.etapes), m = liste[g.i], suivant = liste[g.i + 1], consigne = regles(etapes ?? []);
  const revenir = () => essayer(() => entrer(etat.brouillons[id], Math.max(0, g.i - 1)));
  if (g.fini) return h('section', { class: 'carte avis' }, h('div', { class: 'entre' }, h('p', { class: 'fort' }, icone('coche'), toutes ? ' Séance terminée' : ' Échauffement terminé'), h('button', { type: 'button', class: 'lien au-bord', onclick: () => essayer(() => modifierBrouillon(id, { guide: null })) }, 'Recommencer')),
    h('p', { class: 'discret' }, toutes ? 'Enregistre-la juste en dessous.' : 'Place à la suite, juste en dessous.'));
  const pause = () => essayer(() => { seTaire(); return modifierBrouillon(id, { guide: { ...g, reste: resteDe(g), finA: null } }); });
  const reprendre = () => essayer(() => { garderAllume(true); return modifierBrouillon(id, { guide: { ...g, finA: Date.now() + (g.reste ?? m.secondes) * 1000, reste: null } }); });
  const passer = () => essayer(() => entrer(etat.brouillons[id], g.i + 1));
  const temps = g.finA ? resteDe(g) : g.reste ?? m.secondes;
  return h('section', { class: 'carte guide-pas' },
    h('div', { class: 'entre' }, h('span', { class: 'discret' }, `${m.partie === m.titre || m.genre === 'repos' ? 'Étape' : `${m.partie}, étape`} ${g.i + 1} sur ${liste.length}`), h('button', { type: 'button', class: 'rond', 'aria-pressed': String(voixActive()), 'aria-label': voixActive() ? 'Couper la voix' : 'Activer la voix', onclick: () => { activerVoix(!voixActive()); seTaire(); essayer(() => modifierBrouillon(id, {})); } }, icone(voixActive() ? 'son' : 'muet'))),
    h('h2', { 'aria-live': 'polite' }, m.titre), m.detail && h('p', { class: 'fort' }, m.detail), m.conseil && h('p', { class: 'discret' }, m.conseil),
    m.secondes && h('p', { class: 'grand-chrono', id: 'guide-temps', role: 'timer' }, chrono(temps)),
    barre(g.i / liste.length, 'Avancée'),
    m.genre === 'faire' ? h('button', { type: 'button', class: 'bouton haut', id: 'guide-suite', onclick: passer }, 'C’est fait')
      : g.finA ? h('div', { class: 'deux-boutons' }, h('button', { type: 'button', class: 'bouton secondaire haut', id: 'guide-pause', onclick: pause }, 'Pause'), h('button', { type: 'button', class: 'bouton haut', id: 'guide-suite', onclick: passer }, 'Passer'))
        : h('button', { type: 'button', class: 'bouton haut', id: 'guide-suite', onclick: reprendre }, g.reste ? 'Reprendre' : 'C’est parti'),
    h('p', { class: 'discret' }, suivant ? `Ensuite : ${suivant.titre === m.titre ? suivant.detail : suivant.titre}` : 'Dernier moment'),
    consigne.map((t) => h('p', { class: 'avertissement' }, t)),
    h('div', { class: 'entre' }, h('button', { type: 'button', class: 'lien au-bord', hidden: g.i === 0, onclick: revenir }, 'Revenir en arrière'),
      h('button', { type: 'button', class: 'lien au-bord', onclick: () => essayer(() => { seTaire(); garderAllume(false); return modifierBrouillon(id, { guide: { ...g, finA: null, fini: true } }); }) }, 'Arrêter le guide')));
}
