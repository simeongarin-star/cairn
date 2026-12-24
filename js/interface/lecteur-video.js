// Un lecteur pour avancer image par image dans une vidéo du téléphone et y poser des repères.
import { h } from './dom.js';
import { nombre } from '../logique/nombres.js';
import { cadence } from '../logique/tests-filmes.js';

let adresse = null;
const liberer = () => { if (adresse) URL.revokeObjectURL(adresse); adresse = null; };
addEventListener('hashchange', liberer);

// lent : le bouton Lire passe la vidéo 4 fois moins vite. reperes : [[id, nom du bouton]]. surChange reçoit { ips, temps: { id: secondes } }. surTouche reçoit la hauteur touchée dans l'image, de 0 à 1.
export function lecteurVideo(fichier, { reperes = [], surChange = () => {}, surTouche = null, surErreur, lent = false }) {
  liberer();
  adresse = URL.createObjectURL(fichier);
  const etat = { ips: 30, temps: {}, trous: {} };
  let affichee = 0; // l'heure exacte de l'image montrée
  const video = h('video', { playsinline: true, preload: 'auto', src: adresse, 'aria-label': 'Ta vidéo' });
  video.muted = true;
  const suivi = () => video.requestVideoFrameCallback?.((_, m) => { affichee = m.mediaTime; suivi(); });
  suivi();
  const position = () => (video.requestVideoFrameCallback ? affichee : video.currentTime);
  const curseur = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Avancer dans la vidéo', oninput: () => { ordre += 1; trou = 0; video.pause(); video.currentTime = (curseur.value / 1000) * (video.duration || 0); } });
  video.addEventListener('timeupdate', () => { if (video.duration) curseur.value = (1000 * video.currentTime) / video.duration; });
  video.addEventListener('error', () => surErreur('Cette vidéo ne s’ouvre pas ici. Essaie une vidéo filmée avec l’appareil photo du téléphone.'));
  const allerA = (t) => new Promise((ok) => {
    const fini = () => requestAnimationFrame(() => requestAnimationFrame(ok)); // le temps que l'image s'affiche
    video.addEventListener('seeked', fini, { once: true }); setTimeout(ok, 500);
    video.currentTime = Math.max(0, Math.min((video.duration || 0) - 0.001, t));
  });
  // Un téléphone rate parfois des images : si l'image n'a pas changé, on va un peu plus loin. trou : le temps entre les deux dernières images vues.
  let ordre = 0, trou = 0;
  const avancer = async (n) => {
    const moi = (ordre += 1), avant = position();
    video.pause();
    for (let essai = 0; essai < 20; essai++) {
      await allerA(avant + (n + 0.5 + (n > 0 ? essai : 0)) / etat.ips);
      if (moi !== ordre || n < 0 || position() !== avant || video.currentTime >= video.duration - 0.01) break;
    }
    if (moi === ordre) trou = Math.abs(n) === 1 ? Math.abs(position() - avant) : 0;
  };
  // On lit un petit bout, 4 fois moins vite pour ne sauter aucune image : ça donne le vrai nombre d'images par seconde.
  video.addEventListener('loadeddata', async () => {
    if (!Number.isFinite(video.duration)) { // une vidéo filmée ici ne connaît pas toujours sa durée : aller à la fin la calcule
      await new Promise((ok) => { video.addEventListener('durationchange', ok, { once: true }); setTimeout(ok, 1500); video.currentTime = 1e6; });
      video.currentTime = 0;
      await new Promise((ok) => { video.addEventListener('seeked', ok, { once: true }); setTimeout(ok, 800); });
    }
    const temps = [], noter = (_, m) => { temps.push(m.mediaTime); if (temps.length < 16) video.requestVideoFrameCallback(noter); };
    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback(noter);
      video.playbackRate = 0.25;
      try { await video.play(); await new Promise((ok) => { setTimeout(ok, 1100); }); } catch { /* lecture refusée : on garde 30 */ }
      video.pause();
    }
    video.playbackRate = lent ? 0.25 : 1;
    etat.ips = cadence(temps) ?? 30;
    video.currentTime = 0;
    surChange(etat);
  }, { once: true });
  const pas = (n, nom, texte) => h('button', { type: 'button', class: 'bouton secondaire', 'aria-label': nom, onclick: () => avancer(n) }, texte);
  const boutons = reperes.map(([id, nom]) => { const b = h('button', { type: 'button', class: 'bouton secondaire', onclick: () => { video.pause(); etat.temps[id] = position(); etat.trous[id] = trou; b.textContent = `${nom} : ${nombre(etat.temps[id], 2)} s`; b.setAttribute('aria-pressed', 'true'); surChange(etat); } }, nom); return b; });
  const cadre = h('div', { class: 'cadre-video' }, video);
  if (surTouche) cadre.addEventListener('click', (e) => { const r = video.getBoundingClientRect(); video.pause(); surTouche((e.clientY - r.top) / r.height, cadre); });
  return h('div', { class: 'lecteur' }, cadre, curseur,
    h('div', { class: 'pas-video' }, pas(-10, 'Reculer de 10 images', '−10'), pas(-1, 'Image d’avant', '−1'), h('button', { type: 'button', class: 'bouton secondaire', onclick: () => (video.paused ? video.play() : video.pause()) }, 'Lire'), pas(1, 'Image d’après', '+1'), pas(10, 'Avancer de 10 images', '+10')),
    boutons.length > 0 && h('div', { class: 'deux-boutons' }, boutons));
}
