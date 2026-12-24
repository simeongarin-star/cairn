// Minuteur de repos. On retient l'heure de fin, pas un compte à rebours :
// il reste juste même si le téléphone met l'appli en pause.
import { h } from './dom.js';
import { message } from './message.js';
import { finRepos, noterFinRepos } from '../plateforme/preferences.js';
import { garderAllume } from '../plateforme/ecran.js';

let horloge = null, audio = null;
const zone = () => document.getElementById('repos');

function bip() {
  if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (const t of [0, 0.25, 0.5]) {
    const son = audio.createOscillator(), volume = audio.createGain();
    volume.gain.value = 0.2;
    son.frequency.value = 880;
    son.connect(volume).connect(audio.destination);
    son.start(audio.currentTime + t);
    son.stop(audio.currentTime + t + 0.12);
  }
}
export function arreterRepos() {
  clearInterval(horloge);
  horloge = null;
  noterFinRepos(0);
  zone().replaceChildren();
  garderAllume(false);
}
function battre() {
  const reste = Math.ceil((finRepos() - Date.now()) / 1000);
  if (reste <= 0) {
    arreterRepos();
    if (reste > -5) bip();
    message('Repos terminé.');
    return;
  }
  const temps = zone().querySelector('.temps');
  if (temps) temps.textContent = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}`;
}
export function reprendreRepos() {
  if (finRepos() <= Date.now()) { if (finRepos()) noterFinRepos(0); return; }
  clearInterval(horloge);
  zone().replaceChildren(h('span', {}, 'Repos'), h('span', { class: 'temps', role: 'timer' }),
    h('button', { type: 'button', onclick: () => { noterFinRepos(finRepos() + 15000); battre(); } }, '+15 s'),
    h('button', { type: 'button', onclick: arreterRepos }, 'Passer'));
  horloge = setInterval(battre, 250);
  garderAllume(true);
  battre();
}
// À appeler pendant un appui : les téléphones n'autorisent le son qu'à ce moment-là.
export function lancerRepos(secondes) {
  try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; }
  noterFinRepos(Date.now() + secondes * 1000);
  reprendreRepos();
}
