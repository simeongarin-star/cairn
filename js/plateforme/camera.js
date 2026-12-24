// La caméra et le bip des tests filmés. Rien n'est enregistré ni envoyé.
let flux = null, son = null;
export function fermerCamera() { flux?.getTracks().forEach((t) => t.stop()); flux = null; }
export async function ouvrirCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('La caméra ne marche que sur l’appli en ligne (https). Tu peux choisir une vidéo à la place.');
  fermerCamera();
  let nouveau;
  try { nouveau = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } }); } catch (e) {
    throw new Error(e.name === 'NotAllowedError' ? 'La caméra est bloquée. Autorise-la dans les réglages du navigateur.' : 'Impossible d’ouvrir la caméra. Ferme les autres applis qui l’utilisent.');
  }
  if (!video.isConnected) { nouveau.getTracks().forEach((t) => t.stop()); return false; } // l'écran a été quitté pendant la demande
  flux = nouveau;
  video.srcObject = flux;
  await video.play();
  return true;
}
// Le milieu de l'image, en gris et tout petit : assez pour voir quelqu'un passer, et rapide à calculer.
const petite = document.createElement('canvas');
Object.assign(petite, { width: 12, height: 48 });
export function milieuGris(video) {
  const l = video.videoWidth, x = petite.getContext('2d', { willReadFrequently: true });
  if (!l) return null;
  x.drawImage(video, l * 0.47, 0, l * 0.06, video.videoHeight, 0, 0, 12, 48);
  const d = x.getImageData(0, 0, 12, 48).data, gris = new Uint8Array(576);
  for (let i = 0; i < 576; i++) gris[i] = (d[4 * i] * 3 + d[4 * i + 1] * 6 + d[4 * i + 2]) / 10;
  return gris;
}
// Appelle f(heure en ms) à chaque nouvelle image, jusqu'à ce que f renvoie false.
export function chaqueImage(video, f) {
  const suivre = (cb) => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback((t, m) => cb(m.captureTime ?? t)) : requestAnimationFrame(() => cb(performance.now())));
  const tour = (t) => { if (video.isConnected && f(t) !== false) suivre(tour); };
  suivre(tour);
}
export function preparerSon() { son ??= new AudioContext(); if (son.state === 'suspended') son.resume(); }
// Renvoie l'heure où le bip sort vraiment du téléphone, sur l'horloge de performance.now().
export function bip(aigu = false) {
  const retard = 0.02, o = son.createOscillator(), g = son.createGain(), t = son.currentTime + retard, d = aigu ? 0.5 : 0.12;
  o.type = 'square'; o.frequency.value = aigu ? 1400 : 800;
  g.gain.setValueAtTime(0.9, t); g.gain.setValueAtTime(0.9, t + d - 0.02); g.gain.linearRampToValueAtTime(0, t + d);
  o.connect(g).connect(son.destination); o.start(t); o.stop(t + d);
  return performance.now() + (retard + (son.outputLatency || son.baseLatency || 0)) * 1000;
}
