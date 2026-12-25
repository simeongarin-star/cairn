// Les photos d'une séance : réduites, sans lieu caché dedans, et gardées seulement sur le téléphone.
import { h } from '../interface/dom.js';
import { essayer, message } from '../interface/message.js';
import { etat, enregistrerActivite } from '../donnees/magasin.js';
import { photoAPublier, tropGros } from '../plateforme/fichiers.js';

export const PHOTOS_MAX = 4;
const vue = { id: null, i: -1 }; // la photo ouverte en grand
export function cartePhotos(a, rafraichir) {
  if (vue.id !== a.id) Object.assign(vue, { id: a.id, i: -1 });
  const photos = a.photos ?? [], relire = () => etat.activites.find((x) => x.id === a.id) ?? a;
  const garder = (l) => enregistrerActivite({ ...relire(), photos: l });
  const fichier = h('input', { type: 'file', accept: 'image/*', multiple: true, id: 'photos-seance', class: 'invisible', onchange: () => essayer(async () => {
    const fichiers = [...fichier.files], nouvelles = [], place = PHOTOS_MAX - (relire().photos?.length ?? 0);
    fichier.value = '';
    for (const f of fichiers.slice(0, place)) {
      if (tropGros(f, 40)) { message('Cette photo est trop lourde.'); continue; }
      try { nouvelles.push(await photoAPublier(f, { cote: 1200, octets: 180000 })); } catch { message('Cette photo ne s’ouvre pas. Essaie une autre image.'); }
    }
    if (nouvelles.length) await garder([...(relire().photos ?? []), ...nouvelles].slice(0, PHOTOS_MAX));
    if (fichiers.length > place) message(`${PHOTOS_MAX} photos au maximum par séance.`);
  }) });
  const ouverte = photos[vue.i];
  return h('section', { class: 'carte' }, h('h2', {}, 'Photos'),
    photos.length > 0 && h('div', { class: 'vignettes' }, photos.map((x, i) => h('button', { type: 'button', id: `photo-${i}`, 'aria-expanded': String(i === vue.i), 'aria-label': `Photo ${i + 1}`, onclick: () => { vue.i = vue.i === i ? -1 : i; rafraichir(); } }, h('img', { src: x, alt: '' })))),
    ouverte && [h('img', { class: 'photo-grande', src: ouverte, alt: `Photo ${vue.i + 1} de la séance` }),
      h('button', { type: 'button', class: 'lien', onclick: () => essayer(async () => { const n = vue.i; vue.i = -1; await garder(photos.filter((_, i) => i !== n)); message('Photo supprimée.', 'Annuler', () => garder(photos)); }) }, 'Supprimer cette photo')],
    photos.length < PHOTOS_MAX && [fichier, h('label', { class: 'bouton secondaire', for: 'photos-seance' }, photos.length ? 'Ajouter une photo' : 'Ajouter des photos')],
    h('p', { class: 'discret' }, 'Elles restent sur ton téléphone et dans tes sauvegardes.'));
}
