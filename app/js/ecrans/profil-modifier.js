import { h } from '../interface/dom.js';
import { icone } from '../interface/icones.js';
import { champ, choix, saisieNombre, montrerErreurs } from '../interface/champs.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerProfil } from '../donnees/magasin.js';
import { reduirePhoto, demanderStockageDurable } from '../plateforme/fichiers.js';
import { lireNombre } from '../logique/nombres.js';
import { POSTES } from '../config/sports.js';
import { commencerVisite } from './accueil.js';

export function ecranProfilModifier({ aller }) {
  const p = etat.profil ?? {}, nouveau = !etat.profil;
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
    // « 1,80 » et « 180 » sont tous les deux acceptés.
    const cm = taille !== null && taille < 3 ? Math.round(taille * 100) : taille;
    if (cm !== null && !(cm >= 100 && cm <= 250)) erreurs.taille = 'Entre une taille entre 100 et 250 cm.';
    if (poids !== null && !(poids >= 25 && poids <= 250)) erreurs.poids = 'Entre un poids entre 25 et 250 kg.';
    if (montrerErreurs(formulaire, erreurs)) return;
    await essayer(async () => {
      await enregistrerProfil({ pseudo, taille: cm, poids, poste: v.poste, photo });
      demanderStockageDurable();
      if (nouveau) { commencerVisite(); aller('#/visite'); return; }
      aller('#/profil');
      message('Profil enregistré.');
    });
  } },
    nouveau && h('p', {}, 'Il faut juste un pseudo. Le reste rend tes rangs plus justes, et tu peux le remplir plus tard.'),
    !nouveau && apercu,
    champ('Pseudo', h('input', { type: 'text', value: p.pseudo ?? '', maxlength: 24, autocomplete: 'off' }), { id: 'pseudo' }),
    h('div', { class: 'deux' }, champ('Taille (cm)', saisieNombre(p.taille), { id: 'taille', aide: 'Facultatif' }),
      champ('Poids (kg)', saisieNombre(p.poids), { id: 'poids', aide: 'Facultatif, pour ton rang de force' })),
    champ('Poste au basket', choix([['', 'Non précisé'], ...POSTES.map((x) => [x, x])], p.poste), { id: 'poste' }),
    nouveau && apercu,
    h('button', { class: 'bouton' }, nouveau ? ['Continuer', icone('droite')] : 'Enregistrer'));
  return { titre: etat.profil ? 'Modifier mon profil' : 'Créer mon profil', retour: '#/profil', contenu: formulaire };
}
