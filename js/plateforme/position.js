// Le GPS du téléphone. Avec Capacitor : à remplacer par le plugin Geolocation, qui marche aussi écran éteint.
const PROBLEMES = { 1: 'Autorise la localisation pour cette appli dans les réglages du téléphone.', 2: 'Position introuvable. Va dehors, loin des murs.', 3: 'Le GPS met du temps à répondre. Attends un peu, dehors.' };
const lire = ({ coords: c, timestamp }) => ({ lat: c.latitude, lon: c.longitude, alt: c.altitude, precision: c.accuracy, cap: c.heading, t: timestamp });

export function suivrePosition(surPosition, surErreur) {
  if (!navigator.geolocation) { surErreur('Ce navigateur n’a pas de GPS.'); return () => {}; }
  const id = navigator.geolocation.watchPosition((p) => surPosition(lire(p)), (e) => surErreur(PROBLEMES[e.code] ?? PROBLEMES[2]), { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  return () => navigator.geolocation.clearWatch(id);
}
export const positionActuelle = () => new Promise((ok, echec) => {
  if (!navigator.geolocation) { echec(new Error('Ce navigateur n’a pas de GPS.')); return; }
  navigator.geolocation.getCurrentPosition((p) => ok(lire(p)), (e) => echec(new Error(PROBLEMES[e.code] ?? PROBLEMES[2])), { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
});
