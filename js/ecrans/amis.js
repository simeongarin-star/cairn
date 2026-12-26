import { h } from '../interface/dom.js';
import { champ, montrerErreurs } from '../interface/champs.js';
import { icone } from '../interface/icones.js';
import { pastille } from '../interface/rang.js';
import { radar } from '../interface/radar.js';
import { essayer, message } from '../interface/message.js';
import { boutonEnvoi, boutonSur, occuper } from '../interface/boutons.js';
import { cartePublication, avatar } from '../interface/publication.js';
import { pluriel } from '../interface/textes.js';
import * as carte from '../interface/carte.js';
import { partagerTexte } from '../plateforme/fichiers.js';
import { fichePublique } from '../logique/partage.js';
import { SOURCES } from '../logique/fiabilite.js';
import { comptePartage, adresseConnexion } from '../plateforme/serveur.js';
import { etat } from '../donnees/magasin.js';
import { vuesAccueil } from './aujourdhui.js';
import { carteProposees } from './proposer.js';
import { confidentialite } from './compte.js';
import { reseau, amisPossibles, chercherServeur, rafraichirFil, suiteDuFil, amiParId, demanderAmi, accepterAmi, retirerAmi, bloquerAmi, debloquerAmi, publicationParId, lirePublication, modifierPublication } from '../donnees/amis.js';
import { TOUTES_STATS, RANGS } from '../config/seuils.js';
import { calculerProfil } from '../logique/profil.js';
import { jourLocal } from '../logique/dates.js';

const panne = () => reseau.erreur && h('section', { class: 'carte' }, h('p', {}, reseau.erreur), boutonEnvoi('Réessayer', async () => { if (!reseau.moi) await chercherServeur(); else await rafraichirFil('', { forcer: true }); }));

function accueilCompte() {
  if (!reseau.pret) return [panne() || h('p', { class: 'discret' }, 'Connexion au serveur…')];
  return [h('section', { class: 'carte vide' }, h('h2', {}, 'Partage avec tes amis'),
    h('p', {}, 'Partage tes sorties et tes prises en photo avec tes amis.'),
    h('p', { class: 'discret' }, 'Facultatif. Seuls tes amis voient ce que tu publies. Tes spots, tes notes et ton poids ne partent jamais.'),
    comptePartage() ? [h('a', { class: 'bouton', href: adresseConnexion() }, 'Se connecter'),
      h('p', { class: 'discret' }, `Tu passes par ${new URL(reseau.adresseCompte).host} : un seul compte pour plusieurs sites. Cairn ne voit jamais ton mot de passe.`), confidentialite()] : [reseau.inscriptions && h('a', { class: 'bouton', href: '#/compte/creer' }, 'Créer un compte'),
    h('a', { class: `bouton${reseau.inscriptions ? ' secondaire' : ''}`, href: '#/compte/connexion' }, 'J’ai déjà un compte')])];
}
function ajouterAmi() {
  const bouton = h('button', { class: 'bouton secondaire' }, 'Envoyer la demande');
  const f = h('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const code = new FormData(f).get('code-ami').trim();
    if (montrerErreurs(f, code ? {} : { 'code-ami': 'Entre le code de ton ami.' })) return;
    occuper(bouton, async () => {
      document.activeElement?.blur();
      const { resultat } = await demanderAmi(code);
      message({ envoyee: 'Demande envoyée. Ton ami doit l’accepter.', amis: 'Vous êtes amis !', deja: 'Vous êtes déjà amis.' }[resultat]);
    });
  } }, h('div', {}, champ('Code de ton ami', h('input', { type: 'text', maxlength: 20, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' }), { id: 'code-ami' }), bouton));
  return f;
}
const listePublications = (auteur, f, rien) => [
  f?.publications.map((p) => cartePublication(p)),
  !f?.publications.length && (f && !f.charge ? !reseau.erreur && rien : h('p', { class: 'discret' }, 'Chargement…')),
  f?.suite && boutonEnvoi('Voir plus', () => suiteDuFil(auteur))];

export function ecranAmis() {
  if (!amisPossibles()) return null;
  if (!reseau.moi) return { titre: 'Mes amis', contenu: [vuesAccueil(), accueilCompte()] };
  rafraichirFil();
  const m = reseau.moi, f = reseau.fils.get('');
  return { titre: 'Mes amis', action: { href: '#/compte', nom: 'Mon compte', icone: 'reglages' }, contenu: [
    vuesAccueil(), panne(),
    reseau.recues.length > 0 && h('section', { class: 'carte avis' }, h('h2', {}, 'Demandes reçues'), h('ul', { class: 'liste' }, reseau.recues.map((a) => h('li', { class: 'ligne' }, avatar(a.pseudo), h('span', { class: 'pousse fort' }, a.pseudo),
      boutonSur('Refuser', 'Sûr ?', () => retirerAmi(a.id)), boutonEnvoi('Accepter', async () => { await accepterAmi(a.id); message(`Toi et ${a.pseudo}, vous êtes amis.`); }, 'lien'))))),
    reseau.amis.length > 0 && carteProposees(),
    h('section', { class: 'carte' }, h('h2', {}, reseau.amis.length ? pluriel(reseau.amis.length, 'ami') : 'Ajoute tes amis'),
      h('ul', { class: 'liste' }, reseau.amis.map((a) => h('li', {}, h('a', { class: 'ligne', href: `#/ami/${encodeURIComponent(a.id)}` }, a.fiche ? pastille(a.fiche.rang) : avatar(a.pseudo),
        h('span', { class: 'pousse' }, h('span', { class: 'fort bloc' }, a.pseudo), h('span', { class: 'discret' }, a.fiche ? `Niveau ${a.fiche.niveau}` : 'Ne partage pas ses stats')), icone('droite'))))),
      h('details', { open: !reseau.amis.length }, h('summary', { class: 'lien' }, 'Ajouter un ami'), h('div', { class: 'encadre' },
        h('p', { class: 'discret' }, 'Ton code ami, à donner à tes amis :'), h('p', { class: 'code' }, m.codeAmi.replace(/(.{5})/, '$1 ')),
        boutonEnvoi('Partager mon code', async () => { try { if (await partagerTexte(`Ajoute-moi sur Cairn avec mon code ami : ${m.codeAmi}\n${location.origin}`) === 'copie') message('Message copié. Colle-le où tu veux.'); } catch { message('Appuie longtemps sur le code pour le copier.'); } }), ajouterAmi())),
      reseau.envoyees.length > 0 && h('div', {}, h('p', { class: 'discret' }, 'En attente de réponse'), h('ul', { class: 'liste' }, reseau.envoyees.map((a) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, a.pseudo), boutonEnvoi('Annuler', () => retirerAmi(a.id), 'lien'))))),
      reseau.bloques.length > 0 && h('details', {}, h('summary', { class: 'lien' }, `Personnes bloquées (${reseau.bloques.length})`), h('ul', { class: 'liste' }, reseau.bloques.map((a) => h('li', { class: 'ligne' }, h('span', { class: 'pousse' }, a.pseudo), boutonEnvoi('Débloquer', () => debloquerAmi(a.id), 'lien')))))),
    h('div', { class: 'entre titre-liste' }, h('h2', {}, 'Leurs séances'), h('a', { class: 'lien au-bord', href: '#/publier/choisir' }, 'Publier la mienne')),
    listePublications('', f, h('section', { class: 'carte vide' }, h('p', {}, 'Rien de publié pour l’instant. Commence : publie ta dernière sortie.'))),
  ] };
}

export function ecranAmi({ id, aller }) {
  if (!amisPossibles() || !reseau.moi) return null;
  const a = amiParId(id);
  if (!a) return reseau.lu ? null : { titre: 'Ami', retour: '#/amis', contenu: h('p', { class: 'discret' }, 'Chargement…') };
  rafraichirFil(id);
  const calcul = calculerProfil(etat, jourLocal()), maFiche = fichePublique(calcul, etat.activites, jourLocal());
  // Les stats de mes sports, et celles des siens : on ne montre pas une ligne vide des deux côtés.
  const miennes = new Set(calcul.stats.map((s) => s.stat.id)), aussi = (s) => miennes.has(s.stat.id) || (s.stat.id !== 'elan' && (a.fiche?.scores[s.stat.id] ?? null) !== null);
  const moi = calcul.toutes.filter(aussi), lui = a.fiche && moi.map((s) => a.fiche.scores[s.stat.id] ?? null);
  const montrees = TOUTES_STATS.filter((s) => miennes.has(s.id) || (maFiche.scores[s.id] ?? a.fiche?.scores[s.id] ?? null) !== null);
  const lettre = (v) => (v === null ? '–' : RANGS[Math.min(5, Math.floor(v))]);
  const cellule = (f, s) => h('td', {}, lettre(f.scores[s.id] ?? null), f.sources?.[s.id] && h('span', { class: 'discret bloc' }, SOURCES[f.sources[s.id]]));
  return { titre: a.pseudo, retour: '#/amis', contenu: [
    h('section', { class: 'carte' },
      h('div', { class: 'rang-global' }, a.fiche ? pastille(a.fiche.rang, true) : avatar(a.pseudo), h('div', { class: 'pousse' }, h('p', { class: 'fort titre-rang' }, a.fiche?.rang ? `Rang global ${a.fiche.rang}` : a.pseudo),
        h('p', { class: 'discret' }, a.fiche ? `Niveau ${a.fiche.niveau} · ${pluriel(a.fiche.semaine, 'séance')} cette semaine` : 'Ne partage pas ses stats.'))),
      lui && [radar(moi, { nom: a.pseudo, scores: lui }),
        h('p', { class: 'legende' }, h('span', {}, h('svg', { viewBox: '0 0 10 10', class: 'moi', 'aria-hidden': 'true' }, h('circle', { cx: 5, cy: 5, r: 4 })), 'Toi'), h('span', {}, h('svg', { viewBox: '0 0 10 10', class: 'lui', 'aria-hidden': 'true' }, h('rect', { x: 1, y: 1, width: 8, height: 8 })), a.pseudo)),
        h('table', { class: 'comparees' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Stat'), h('th', { scope: 'col' }, 'Toi'), h('th', { scope: 'col' }, a.pseudo))),
          h('tbody', {}, montrees.map((s) => h('tr', {}, h('th', { scope: 'row' }, s.nom), cellule(maFiche, s), cellule(a.fiche, s))))),
        h('p', { class: 'discret' }, 'Mesuré : filmé, ou suivi au GPS. Déclaré : tapé à la main. À prouver : un rang S sans preuve, affiché A, ou un progrès très rapide.')]),
    listePublications(id, reseau.fils.get(id), h('p', { class: 'discret' }, `${a.pseudo} n’a rien publié pour l’instant.`)),
    h('section', { class: 'carte' }, boutonSur('Retirer de mes amis', 'Appuie encore pour retirer', async () => { await retirerAmi(id); aller('#/amis'); message(`${a.pseudo} n’est plus dans tes amis.`); }, 'bouton secondaire'),
      boutonSur('Bloquer', 'Appuie encore pour bloquer', async () => { await bloquerAmi(id); aller('#/amis'); message(`${a.pseudo} ne peut plus te demander en ami.`); }, 'bouton danger')),
  ] };
}

function modifier(p) {
  const bouton = h('button', { class: 'bouton' }, 'Enregistrer');
  const f = h('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(f)), titre = v['modifier-titre'].trim();
    if (montrerErreurs(f, titre ? {} : { 'modifier-titre': 'Donne un titre.' })) return;
    occuper(bouton, async () => { await modifierPublication(p.id, { titre, texte: v['modifier-texte'].trim() }); message('Publication modifiée.'); });
  } }, h('div', {}, champ('Titre', h('input', { type: 'text', maxlength: 60, value: p.titre }), { id: 'modifier-titre' }),
    champ('Texte', h('textarea', { rows: 3, maxlength: 500, value: p.texte }), { id: 'modifier-texte', aide: 'Facultatif' }), bouton,
    p.trace && boutonSur('Retirer le trajet', 'Tu ne pourras pas le remettre : appuie encore', async () => { await modifierPublication(p.id, { titre: p.titre, texte: p.texte, sansTrajet: true }); message('Trajet retiré.'); }, 'bouton secondaire')));
  return h('section', { class: 'carte' }, h('details', {}, h('summary', { class: 'lien' }, 'Modifier la publication'), h('div', { class: 'encadre' }, f)));
}
let demandee = null;
export function ecranPublication({ id, aller }) {
  if (!amisPossibles() || !reseau.moi) return reseau.pret || !amisPossibles() ? null : { titre: 'Publication', retour: '#/amis', contenu: h('p', { class: 'discret' }, 'Chargement…') };
  const p = publicationParId(id);
  if (!p) {
    if (demandee !== id) { demandee = id; essayer(async () => { try { await lirePublication(id); } catch (e) { aller('#/amis'); throw e; } finally { demandee = null; } }); }
    return { titre: 'Publication', retour: '#/amis', contenu: h('p', { class: 'discret' }, 'Chargement…') };
  }
  let zone = null;
  if (p.trace) {
    zone = carte.plan({ classe: 'plan-moyen' });
    carte.tracer('sorties', p.trace, { classe: `sport-${p.sport}` });
    carte.cadrer(p.trace.flat());
  }
  return { titre: 'Publication', retour: '#/amis', contenu: [cartePublication(p, { carte: zone, detail: true, aller }), p.trace && h('p', { class: 'discret' }, 'Le début et la fin du trajet sont cachés.'), p.aMoi && modifier(p)] };
}
