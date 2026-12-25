// La séance « par morceaux » : on relit les étapes écrites (« 8 fois : 1 min vite, 1 min en trottinant ») pour en faire un chrono.
export const TOUT_FAIT = ['10 min de footing facile', '8 fois : 1 min vite, 1 min en trottinant', '5 min de retour au calme'];
export const PLUS_COURT = ['10 min de footing facile', '5 fois : 1 min vite, 1 min en trottinant', '5 min de retour au calme'];

// Renvoie [{ nom, secondes, vite, n, sur }], ou null si la séance n'a pas de morceaux.
export function morceaux(etapes = []) {
  const liste = [];
  let repete = false;
  for (const t of etapes) {
    const fois = t.match(/^(\d+) fois : (\d+) min (.+?), (\d+) min (.+)$/), simple = t.match(/^(\d+) min (?:de )?(.+)$/);
    if (fois) {
      repete = true;
      for (let n = 1; n <= Number(fois[1]); n++) liste.push({ nom: fois[3], secondes: fois[2] * 60, vite: true, n, sur: Number(fois[1]) }, { nom: fois[5], secondes: fois[4] * 60, vite: false, n, sur: Number(fois[1]) });
    } else if (simple) liste.push({ nom: simple[2], secondes: simple[1] * 60, vite: false });
  }
  return repete ? liste : null;
}
// Où on en est après ms millisecondes : { i, morceau, reste (s), suivant }, ou { fini: true }.
export function situerMorceau(liste, ms) {
  let debut = 0;
  for (let i = 0; i < liste.length; i++) {
    const fin = debut + liste[i].secondes * 1000;
    if (ms < fin) return { i, morceau: liste[i], reste: Math.ceil((fin - ms) / 1000), suivant: liste[i + 1] ?? null };
    debut = fin;
  }
  return { fini: true };
}
const minutes = (s) => (s === 60 ? 'une minute' : `${s / 60} minutes`);
const majuscule = (t) => t[0].toUpperCase() + t.slice(1);
export const titreMorceau = (m) => (m.sur ? `${majuscule(m.nom)} · ${m.n} sur ${m.sur}` : majuscule(m.nom));
// Ce que dit la voix au début d'un morceau : court, pour ne pas manger sur le temps.
export const texteMorceau = (m) => (m.vite ? `${majuscule(m.nom)}, ${minutes(m.secondes)}. ${m.n} sur ${m.sur}.` : `${majuscule(m.nom)}, ${minutes(m.secondes)}.`);
