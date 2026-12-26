import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { champ, choix, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { reduirePhoto, demanderStockageDurable } from '../plateforme/fichiers.js';
import { lireNombre } from '../logique/nombres.js';
import { noterCorps, erreursCorps, enCm } from '../logique/corps.js';
import { POSTES } from '../config/sports.js';
import { commencerVisite } from './accueil.js';

export function ecranProfilModifier({ aller }) {
  const p = etat.profil ?? {}, nouveau = !etat.profil;
  // Le poste n'est jamais demandé à la création : la visite le propose à ceux qui choisissent le basket.
  const basket = !nouveau && (!p.sports?.length || p.sports.includes('basket') || Boolean(p.poste) || etat.activites.some((a) => a.sport === 'basket'));
  let photo = p.photo ?? null;
  const apercu = h('div', { class: 'identite' });
  const fichier = h('input', { type: 'file', accept: 'image/*', id: 'photo', class: 'invisible', onchange: async () => {
    if (!fichier.files[0]) return;
    try { photo = await reduirePhoto(fichier.files[0]); dessiner(); } catch { message('Cette image ne peut pas être lue. Essaie un JPEG ou un PNG.'); }
    fichier.value = '';
  } });
  function dessiner() {
    apercu.replaceChildren(...[
      photo ? h('img', { class: 'photo', src: photo, alt: 'Ta photo' }) : h('div', { class: 'photo' }, '?'),
      fichier, h('label', { class: 'bouton secondaire', for: 'photo' }, photo ? 'Changer la photo' : 'Ajouter une photo'),
      photo && h('button', { type: 'button', class: 'lien', onclick: () => { photo = null; dessiner(); } }, 'Retirer'),
    ].filter(Boolean));
  }
  dessiner();

  const formulaire = h('form', { class: 'carte', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(formulaire));
    const pseudo = v.pseudo.trim(), taille = lireNombre(v.taille), poids = lireNombre(v.poids);
    const erreurs = {};
    if (!pseudo) erreurs.pseudo = 'Choisis un pseudo.';
    const cm = enCm(taille);
    Object.assign(erreurs, erreursCorps({ taille: cm, poids }));
    if (montrerErreurs(formulaire, erreurs)) return;
    await essayer(async () => {
      await enregistrerProfil({ ...noterCorps(etat.profil, { taille: cm, poids }), pseudo, photo, ...('poste' in v && { poste: v.poste }) });
      demanderStockageDurable();
      if (nouveau) { commencerVisite(); aller('#/visite'); return; }
      aller('#/profil');
      message('Profil enregistré.');
    });
  } },
    nouveau && h('p', {}, 'Un pseudo suffit. Le reste peut attendre.'),
    !nouveau && apercu,
    champ('Pseudo', h('input', { type: 'text', value: p.pseudo ?? '', maxlength: 24, autocomplete: 'off' }), { id: 'pseudo' }),
    h('div', { class: 'deux' }, champ('Taille (cm)', saisieNombre(p.taille), { id: 'taille', aide: 'Facultatif' }),
      champ('Poids (kg)', saisieNombre(p.poids), { id: 'poids', aide: 'Facultatif, pour ton rang de force' })),
    basket && champ('Poste au basket', choix([['', 'Non précisé'], ...POSTES.map((x) => [x, x])], p.poste), { id: 'poste', aide: 'Facultatif' }),
    nouveau && apercu,
    h('button', { class: 'bouton' }, nouveau ? ['Continuer', icone('droite')] : 'Enregistrer'));
  return { titre: etat.profil ? 'Modifier mon profil' : 'Créer mon profil', retour: '#/profil', contenu: formulaire };
}
