// Proposer une séance à ses amis : « Basket samedi à 15 h, qui vient ? »
import { h } from '../interface/dom.js';
import { champ, choixSport, montrerErreurs } from '../interface/champs.js';
import { occuper, boutonEnvoi, boutonSur } from '../interface/boutons.js';
import { icone } from '../interface/icones.js';
import { message } from '../interface/message.js';
import { dateLongue, pluriel } from '../interface/textes.js';
import { SPORTS, sportParId } from '../config/sports.js';
import { LIEU_MAX, PROPOSITION_JOURS } from '../config/social.js';
import { etat, enregistrerSeance } from '../donnees/magasin.js';
import { reseau, amisPossibles, proposerSeance, direSiJeViens, retirerProposition } from '../donnees/amis.js';
import { jourLocal, ajouterJours, dateHeureLocale, dateHeureValide } from '../logique/dates.js';

const heure = (t) => t.replace(/^0/, '').replace(':', ' h ').replace(/ 00$/, '');
const quand = (p) => { const jour = p.quand.slice(0, 10), a = jourLocal(); return `${jour === a ? 'Aujourd’hui' : jour === ajouterJours(a, 1) ? 'Demain' : dateLongue(jour)}, ${heure(p.quand.slice(11))}`; };
let sport = 'basket';

export function ecranProposer({ aller }) {
  if (!amisPossibles() || !reseau.moi) return null;
  const demain = ajouterJours(jourLocal(), 1), b = h('button', { class: 'bouton' }, 'Proposer à mes amis');
  const f = h('form', { class: 'carte', novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f)), t = `${v['prop-date']}T${v['prop-heure']}`;
    if (montrerErreurs(f, { ...(!v['prop-date'] || v['prop-date'] > ajouterJours(jourLocal(), PROPOSITION_JOURS) ? { 'prop-date': `Choisis un jour, dans les ${PROPOSITION_JOURS} prochains.` } : !dateHeureValide(t) ? { 'prop-heure': 'Choisis une heure.' } : t < dateHeureLocale() && { 'prop-heure': 'C’est déjà passé.' }) })) return;
    occuper(b, async () => { await proposerSeance({ sport, quand: t, lieu: v['prop-lieu'].trim() }); aller('#/amis'); message('Proposé à tes amis.'); });
  } }, choixSport(SPORTS.map((s) => [s.id, s.nom]), sport, (x) => { sport = x; }, 'prop-sport'),
    h('div', { class: 'deux' }, champ('Jour', h('input', { type: 'date', value: demain, min: jourLocal(), max: ajouterJours(jourLocal(), PROPOSITION_JOURS) }), { id: 'prop-date' }), champ('Heure', h('input', { type: 'time', value: '15:00' }), { id: 'prop-heure' })),
    champ('Lieu', h('input', { type: 'text', maxlength: LIEU_MAX, autocomplete: 'off' }), { id: 'prop-lieu', aide: 'Facultatif. Tous tes amis Cairn le verront : évite ton adresse.' }), b,
    h('p', { class: 'discret' }, 'Tes amis répondent oui ou non. La proposition s’efface toute seule après.'));
  return { titre: 'Proposer une séance', retour: '#/amis', contenu: [!reseau.amis.length && h('p', { class: 'avertissement' }, 'Tu n’as pas encore d’ami sur Cairn : personne ne la verra pour l’instant.'), f] };
}

// Au planning, une seule fois : la proposition garde le même nom que la séance créée.
const auPlanning = (p) => etat.seances.some((s) => s.id === `prop-${p.id}`);
const ajouter = (p) => enregistrerSeance({ id: `prop-${p.id}`, sport: p.sport, titre: `${sportParId(p.sport).nom}${p.aMoi ? ' entre amis' : ` avec ${p.auteur.pseudo}`}`.slice(0, 60), date: p.quand.slice(0, 10), heure: p.quand.slice(11), duree: 90 });
function carte(p) {
  const qui = [p.moi && 'Toi', ...p.noms].filter(Boolean), reste = p.oui - qui.length;
  const noms = [...qui, reste > 0 && pluriel(reste, qui.length ? 'autre' : 'personne')].filter(Boolean).join(', ');
  const viennent = !p.oui ? 'Personne n’a encore dit oui' : p.oui > 1 ? `Viennent : ${noms.replace(/^Toi/, 'toi')}` : p.moi ? 'Tu viens' : `${noms} vient`;
  const repondre = (vient) => async () => { await direSiJeViens(p.id, vient); if (vient && !auPlanning(p)) message('C’est noté.', 'Ajouter à mon planning', () => ajouter(p), 12); };
  return h('li', { class: 'proposee' },
    h('div', { class: 'identite' }, h('span', { class: 'jeton', 'data-sport': p.sport }, icone(p.sport)), h('div', { class: 'pousse' },
      h('span', { class: 'fort bloc' }, `${sportParId(p.sport).nom} · ${quand(p)}`), h('span', { class: 'discret bloc' }, [p.aMoi ? 'Ta proposition' : `Proposé par ${p.auteur.pseudo}`, p.lieu].filter(Boolean).join(' · ')), h('span', { class: 'discret bloc' }, viennent),
      p.non?.length > 0 && h('span', { class: 'discret bloc' }, `Ne ${p.non.length > 1 ? 'viennent' : 'vient'} pas : ${p.non.join(', ')}`))),
    p.aMoi ? h('div', { class: 'entre' }, auPlanning(p) ? h('span', { class: 'discret' }, 'Dans ton planning') : boutonEnvoi('Ajouter à mon planning', async () => { await ajouter(p); message('Ajoutée à ton planning.'); }, 'lien'), boutonSur('Annuler', 'Tes amis ne la verront plus', async () => { await retirerProposition(p.id); message('Proposition retirée.'); }))
      : h('div', { class: 'segments', role: 'group', 'aria-label': `Tu viens ? ${sportParId(p.sport).nom}, ${quand(p)}` }, [[true, 'Je viens'], [false, 'Pas cette fois']].map(([v, t]) => { const x = boutonEnvoi(t, repondre(v), null); x.setAttribute('aria-pressed', String(p.moi === v)); return x; })));
}
export const carteProposees = () => h('section', { class: 'carte' }, h('div', { class: 'entre' }, h('h2', {}, 'Qui vient ?'), h('a', { class: 'lien au-bord', href: '#/proposer' }, 'Proposer')),
  reseau.propositions.length ? h('ul', { class: 'liste' }, reseau.propositions.map(carte)) : h('p', { class: 'discret' }, 'Propose un basket, une rando, une pêche… Tes amis disent s’ils viennent.'));
