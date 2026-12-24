// Un lecteur pour avancer image par image dans une vidéo du téléphone et y poser des repères.
import { h } from './dom.js';
import { nombre } from '../logique/nombres.js';
import { cadence } from '../logique/tests-filmes.js';

let adresse = null;
const liberer = () => { if (adresse) URL.revokeObjectURL(adresse); adresse = null; };
addEventListener('hashchange', liberer);

// reperes : [[id, nom du bouton]]. surChange reçoit { ips, temps: { id: secondes } }. surTouche reçoit la hauteur touchée dans l'image, de 0 à 1.
export function lecteurVideo(fichier, { reperes = [], surChange = () => {}, surTouche = null, surErreur }) {
  liberer();
  adresse = URL.createObjectURL(fichier);
  const etat = { ips: 30, temps: {} };
  let affichee = 0; // l'heure exacte de l'image montrée
  const video = h('video', { playsinline: true, preload: 'auto', src: adresse, 'aria-label': 'Ta vidéo' });
  video.muted = true;
  const suivi = () => video.requestVideoFrameCallback?.((_, m) => { affichee = m.mediaTime; suivi(); });
  suivi();
  const position = () => (video.requestVideoFrameCallback ? affichee : video.currentTime);
  const curseur = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Avancer dans la vidéo', oninput: () => { video.pause(); video.currentTime = (curseur.value / 1000) * (video.duration || 0); } });
  video.addEventListener('timeupdate', () => { if (video.duration) curseur.value = (1000 * video.currentTime) / video.duration; });
  video.addEventListener('error', () => surErreur('Cette vidéo ne s’ouvre pas ici. Essaie une vidéo filmée avec l’appareil photo du téléphone.'));
  const avancer = (n) => { video.pause(); video.currentTime = Math.max(0, Math.min((video.duration || 0) - 0.001, position() + (n + 0.5) / etat.ips)); };
  // On lit une demi-seconde pour connaître le vrai nombre d'images par seconde.
  video.addEventListener('loadeddata', async () => {
    const temps = [], noter = (_, m) => { temps.push(m.mediaTime); if (temps.length < 16) video.requestVideoFrameCallback(noter); };
    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback(noter);
      try { await video.play(); await new Promise((ok) => { setTimeout(ok, 700); }); } catch { /* lecture refusée : on garde 30 */ }
      video.pause();
    }
    etat.ips = cadence(temps) ?? 30;
    video.currentTime = 0;
    surChange(etat);
  }, { once: true });
  const pas = (n, nom, texte) => h('button', { type: 'button', class: 'bouton secondaire', 'aria-label': nom, onclick: () => avancer(n) }, texte);
  const boutons = reperes.map(([id, nom]) => { const b = h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { video.pause(); etat.temps[id] = position(); b.textContent = `${nom} : ${nombre(etat.temps[id], 2)} s`; b.setAttribute('aria-pressed', 'true'); surChange(etat); } }, nom); return b; });
  const cadre = h('div', { class: 'cadre-video' }, video);
  if (surTouche) cadre.addEventListener('click', (e) => { const r = video.getBoundingClientRect(); video.pause(); surTouche((e.clientY - r.top) / r.height, cadre); });
  return h('div', { class: 'lecteur' }, cadre, curseur,
    h('div', { class: 'pas-video' }, pas(-10, 'Reculer de 10 images', '−10'), pas(-1, 'Image d’avant', '−1'), h('button', { type: 'button', class: 'bouton secondaire', onclick: () => (video.paused ? video.play() : video.pause()) }, 'Lire'), pas(1, 'Image d’après', '+1'), pas(10, 'Avancer de 10 images', '+10')),
    boutons.length > 0 && h('div', { class: 'deux-boutons' }, boutons));
}
