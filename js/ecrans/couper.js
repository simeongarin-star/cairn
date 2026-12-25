// Couper le début ou la fin d'une sortie, en voyant le résultat sur la carte avant d'enregistrer.
import { h } from '../interface/dom.js';
import { essayer, message } from '../interface/message.js';
import { chiffre } from '../interface/seance.js';
import * as carte from '../interface/carte.js';
import { etat, enregistrerActivite } from '../donnees/magasin.js';
import { publicationDe } from '../donnees/amis.js';
import { coupable, couper, coupeProposee, boutsCoupes, tempsTrace, PAS, RESTE_MIN } from '../logique/couper.js';
import { chronoCourt } from '../logique/kilometres.js';
import { nombre, vitesse } from '../logique/nombres.js';

let projet = null;
export const lienCouper = (a) => coupable(a) && h('a', { class: 'lien au-bord', href: `#/couper/${encodeURIComponent(a.id)}` }, 'Couper le début ou la fin');

export function ecranCouper({ id, aller }) {
  const a = etat.activites.find((x) => x.id === id);
  if (!a || !coupable(a)) return null;
  const total = tempsTrace(a.trace), adresse = `#/activite/${encodeURIComponent(id)}`, proposee = coupeProposee(a);
  if (projet?.id !== id || projet.total !== total) projet = { id, total, ...proposee };
  const p = projet, zone = carte.plan({ classe: 'plan-moyen plan-bord' }), chiffres = h('dl', { class: 'chiffres', role: 'status' });
  carte.cadrer(a.trace.flat(), `couper|${id}`);
  const bouton = h('button', { type: 'button', class: 'bouton', onclick: () => essayer(async () => {
    const coupee = couper(a, p.debut, p.fin);
    if (!coupee) return;
    projet = null;
    await enregistrerActivite(coupee);
    aller(adresse);
    message('Sortie coupée : distance, temps et records sont recalculés.', 'Annuler', () => enregistrerActivite(a), 15);
  }) }, 'Enregistrer');
  const curseurs = ['debut', 'fin'].map((cote) => {
    const valeur = h('span', { class: 'fort' }), max = Math.floor((total - RESTE_MIN) / PAS) * PAS;
    const input = h('input', { type: 'range', id: `couper-${cote}`, min: 0, max, step: PAS, value: p[cote], oninput: () => {
      const autre = cote === 'debut' ? p.fin : p.debut;
      p[cote] = Math.min(Number(input.value), Math.max(0, max - autre)); // il reste toujours au moins une minute
      dessiner();
    } });
    return { cote, input, valeur, bloc: h('div', {}, h('label', { for: `couper-${cote}`, class: 'entre' }, h('span', {}, cote === 'debut' ? 'Enlever au début' : 'Enlever à la fin'), valeur), input) };
  });
  function dessiner() {
    const reste = couper(a, p.debut, p.fin) ?? a, change = p.debut + p.fin > 0;
    carte.effacer('couper');
    const bouts = boutsCoupes(a, p.debut, p.fin);
    if (bouts.length) carte.tracer('couper', bouts, { classe: 'autre' });
    carte.tracer('couper', reste.trace, { classe: `sport-${a.sport}` });
    carte.repere('couper', reste.trace.at(-1).at(-1), { classe: 'arrivee', titre: 'Arrivée' });
    carte.repere('couper', reste.trace[0][0], { classe: 'depart', titre: 'Départ' });
    for (const c of curseurs) { c.valeur.textContent = p[c.cote] ? chronoCourt(p[c.cote]) : 'Rien'; c.input.value = p[c.cote]; c.input.setAttribute('aria-valuetext', c.valeur.textContent); }
    chiffres.replaceChildren(chiffre('Distance', `${nombre(reste.distance, 2)} km`), chiffre('Temps', chronoCourt(reste.secondes ?? total)), chiffre('Moyenne', vitesse(reste.distance / ((reste.secondes ?? total) / 3600), a.sport)));
    bouton.disabled = !change;
  }
  dessiner();
  return { titre: 'Couper la sortie', retour: adresse, sport: a.sport, contenu: h('section', { class: 'carte' }, zone,
    proposee.debut + proposee.fin > 0 && h('p', { class: 'encadre' }, `${proposee.debut && proposee.fin ? 'Le début et la fin vont' : proposee.debut ? 'Le début va' : 'La fin va'} trop vite pour ce sport : sans doute un trajet en voiture. J’ai déjà réglé la coupe, vérifie-la.`),
    curseurs.map((c) => c.bloc), chiffres,
    h('p', { class: 'discret' }, `Ce qui est en gris sera effacé pour de bon.${publicationDe(id) ? ' Ta publication, elle, ne change pas : supprime-la et publie à nouveau si besoin.' : ''}`),
    bouton) };
}
