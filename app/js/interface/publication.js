// Une publication, comme dans le fil : qui, quoi, les chiffres, le trajet, les photos, les « j'aime ».
import { h } from './dom.js';
import { icone } from './icones.js';
import { occuper, boutonSur } from './boutons.js';
import { message } from './message.js';
import { dessinTrace } from './dessin-trace.js';
import { dateCourte, pluriel } from './textes.js';
import { sportParId } from '../config/sports.js';
import { vitesse, nombre, duree } from '../logique/nombres.js';
import { adressePhoto } from '../plateforme/serveur.js';
import { REPONSES } from '../config/social.js';
import { aimer, repondre, supprimerPublication } from '../donnees/amis.js';

export const avatar = (pseudo) => h('span', { class: 'avatar', 'aria-hidden': 'true' }, [...pseudo][0].toUpperCase());
const chiffre = (nom, v) => h('div', {}, h('dt', { class: 'discret' }, nom), h('dd', {}, v));

export function chiffresPublies(s, combien = 9, sport = null) {
  const heures = (s.secondes ?? s.duree * 60) / 3600;
  return h('dl', { class: 'chiffres' }, [
    s.distance > 0 && chiffre('Distance', `${nombre(s.distance, 2)} km`), chiffre('Temps', duree(s.duree)),
    s.denivele > 0 && chiffre('Montée', `${nombre(s.denivele)} m`), s.distance > 0 && chiffre('Moyenne', vitesse(s.distance / heures, sport)), s.vitesseMax > 0 && chiffre('Max', vitesse(s.vitesseMax, sport)),
    s.match && [['Points', 'points'], ['Rebonds', 'rebonds'], ['Passes', 'passes']].map(([nom, c]) => s.match[c] !== undefined && chiffre(nom, nombre(s.match[c]))),
    s.tirs && chiffre('Tirs', `${s.tirs.marques} sur ${s.tirs.tentes}`), s.tirs && chiffre('Réussite', `${nombre((100 * s.tirs.marques) / s.tirs.tentes)} %`),
    s.prises && chiffre('Prises', nombre(s.prises.length))].flat().filter(Boolean).slice(0, combien));
}
// Absent des publications d'avant : on ne dit rien.
const origine = (s) => (typeof s.gps === 'boolean' ? h('p', { class: 'discret' }, s.gps ? 'Suivi au GPS' : 'Distance tapée à la main') : null);
export const detailsPublies = (s) => [
  s.muscu?.exercices.length > 0 && h('ul', { class: 'liste' }, s.muscu.exercices.map((e) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, e.nom),
    h('span', { class: 'discret' }, [pluriel(e.series, 'série'), e.reps && `meilleure : ${e.poids ? `${nombre(e.poids, 1)} kg × ` : ''}${e.reps}${e.poids ? '' : ' répétitions'}`, e.secondes && `meilleure : ${e.secondes} s`].filter(Boolean).join(' · ')))))),
  s.prises?.length > 0 && h('ul', { class: 'liste' }, s.prises.map((p) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, p.espece),
    h('span', { class: 'discret' }, [p.taille && `${nombre(p.taille, 1)} cm`, p.poids && `${nombre(p.poids, 2)} kg`, p.leurre].filter(Boolean).join(' · ')))))),
];
function quiAime({ nombre: n, moi, noms }) {
  if (!n) return 'Sois la première personne à aimer';
  const connus = [moi && 'Toi', ...noms].filter(Boolean), reste = n - connus.length;
  if (!connus.length) return pluriel(n, 'personne');
  const liste = [...connus, reste > 0 && pluriel(reste, 'autre')].filter(Boolean);
  return liste.length > 1 ? `${liste.slice(0, -1).join(', ')} et ${liste.at(-1)}` : liste[0];
}
function boutonJaime(p) {
  let j = p.jaimes;
  const compteur = h('span', { class: 'valeur' }), texte = h('span', { class: 'discret pousse' });
  const b = h('button', { type: 'button', class: 'jaime', onclick: () => occuper(b, async () => { j = await aimer(p.id, !j.moi); dessiner(); }) }, icone('coeur'), compteur);
  function dessiner() {
    b.setAttribute('aria-pressed', String(j.moi));
    b.setAttribute('aria-label', `J’aime, ${j.nombre}`);
    compteur.textContent = nombre(j.nombre);
    texte.textContent = p.aMoi && !j.nombre ? 'Pas encore de j’aime' : quiAime(j);
  }
  dessiner();
  return h('div', { class: 'pied' }, b, texte);
}
// Les réponses des amis, et la mienne : un appui la met, un autre la retire.
function reponses(p) {
  const zone = h('div', { class: 'reponses' });
  let l = p.reponses ?? [], ouvert = false;
  const nom = (mot) => REPONSES.find(([id]) => id === mot)?.[1];
  const dessiner = () => {
    const mienne = l.find((r) => r.moi)?.mot;
    const bouton = (mot, r) => { const b = h('button', { type: 'button', class: 'puce', 'aria-pressed': String(mot === mienne), onclick: () => occuper(b, async () => { l = await repondre(p.id, mot === mienne ? null : mot); ouvert = false; dessiner(); }) }, r?.nombre > 1 ? `${nom(mot)} · ${r.nombre}` : nom(mot)); return b; };
    zone.replaceChildren(...[
      ...l.filter((r) => nom(r.mot)).map((r) => { const qui = [r.moi && 'Toi', ...r.noms].filter(Boolean), reste = r.nombre - qui.length;
        return h('p', { class: 'discret' }, h('span', { class: 'fort' }, `${nom(r.mot)} : `), [...qui, reste > 0 && pluriel(reste, qui.length ? 'autre' : 'personne')].filter(Boolean).join(', ')); }),
      !p.aMoi && (ouvert ? h('div', { class: 'puces-noms' }, REPONSES.map(([mot]) => bouton(mot, l.find((r) => r.mot === mot)))) : h('button', { type: 'button', class: 'lien', onclick: () => { ouvert = true; dessiner(); } }, mienne ? 'Changer ma réponse' : 'Répondre')),
    ].filter(Boolean));
  };
  dessiner();
  return p.reponses ? zone : null;
}
export function cartePublication(p, { carte = null, detail = false, aller = null } = {}) {
  const lien = `#/publication/${encodeURIComponent(p.id)}`;
  return h('article', { class: 'carte' },
    h('div', { class: 'identite' }, avatar(p.auteur.pseudo), h('div', { class: 'pousse' },
      p.aMoi ? h('span', { class: 'fort bloc' }, `${p.auteur.pseudo} (toi)`) : h('a', { class: 'fort bloc', href: `#/ami/${encodeURIComponent(p.auteur.id)}` }, p.auteur.pseudo),
      h('span', { class: 'discret' }, `${sportParId(p.sport).nom} · ${dateCourte(p.jour)}`)), h('span', { class: 'jeton', 'data-sport': p.sport }, icone(p.sport))),
    detail ? h('h2', {}, p.titre) : h('h2', {}, h('a', { href: lien }, p.titre)),
    p.texte && h('p', { class: 'texte-libre' }, p.texte),
    chiffresPublies(p.stats, detail ? 9 : 3, p.sport), detail && origine(p.stats),
    p.photos.length > 0 && h('div', { class: 'photos', tabindex: p.photos.length > 1 ? 0 : null, role: p.photos.length > 1 ? 'group' : null, 'aria-label': p.photos.length > 1 ? 'Photos, à faire défiler' : null },
      p.photos.map((f, i) => h('img', { src: adressePhoto(f.id), width: f.largeur, height: f.hauteur, loading: detail ? null : 'lazy', alt: `Photo ${i + 1} de ${p.auteur.pseudo}` }))),
    carte ?? (p.trace && h('a', { href: lien, 'aria-label': 'Voir le trajet sur la carte' }, dessinTrace(p.trace, p.sport))),
    (detail || p.sport === 'peche') && detailsPublies(p.stats),
    !detail && p.stats.muscu && h('a', { class: 'lien', href: lien }, `Voir ${pluriel(p.stats.muscu.exercices.length, 'exercice')}`),
    boutonJaime(p), reponses(p),
    detail && p.aMoi && boutonSur('Supprimer la publication', 'Appuie encore pour supprimer', async () => { await supprimerPublication(p.id); aller?.('#/amis'); message('Publication supprimée. Ta séance reste dans ton journal.'); }, 'bouton danger'));
}
