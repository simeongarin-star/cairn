// Transforme les étapes écrites d'une séance (« Sauts sur place : 3 × 5, 2 min de repos ») en moments à suivre un par un.
import { ECHAUFFEMENTS } from '../config/programme.js';
import { estCoordination, momentsCoordination } from './coordination.js';
import { estSouplesse, momentsSouplesse } from './souplesse.js';

const REPOS = 90; // secondes, quand l'étape n'en parle pas
const minutes = (s) => (s < 60 ? `${s} secondes` : s === 60 ? 'une minute' : s % 60 ? `${Math.floor(s / 60)} minute${s >= 120 ? 's' : ''} ${s % 60}` : `${s / 60} minutes`);
const debut = (t) => t[0].toUpperCase() + t.slice(1);

// genre : 'chrono' (le temps coule tout seul), 'pose' (tu lances le chrono une fois en place), 'faire' (tu dis quand c'est fini), 'repos'.
export function moments(etapes = []) {
  const liste = [];
  for (const t of etapes) {
    const nom = t.split(' : ')[0], echauffement = t.match(/^Échauffement (\d+) min/), series = t.match(/ : (\d+) × (\d+)( s\b)?( par jambe)?/), essais = t.match(/ : (\d+) essais/), fois = t.match(/^(\d+) fois : (\d+) min (.+?), (\d+) min (.+)$/);
    const repos = Number(t.match(/(\d+) min de repos/)?.[1] ?? 0) * 60 || REPOS, temps = t.match(/(?:^| : )(\d+) min\b/);
    if (echauffement && ECHAUFFEMENTS[echauffement[1]]) {
      for (const [titre, secondes, conseil] of ECHAUFFEMENTS[echauffement[1]]) liste.push({ genre: 'chrono', titre, secondes, conseil, partie: 'Échauffement' });
    } else if (estCoordination(t)) { liste.push(...momentsCoordination(t));
    } else if (estSouplesse(t)) { liste.push(...momentsSouplesse(t));
    } else if (fois) {
      for (let n = 1; n <= Number(fois[1]); n++) for (const [min, quoi] of [[fois[2], fois[3]], [fois[4], fois[5]]]) liste.push({ genre: 'chrono', titre: debut(quoi), secondes: min * 60, detail: `${n} sur ${fois[1]}`, partie: 'Par morceaux' });
    } else if (series || essais) {
      const total = Number((series ?? essais)[1]);
      for (let n = 1; n <= total; n++) {
        const detail = essais ? `Essai ${n} sur ${total}` : `Série ${n} sur ${total} : ${series[2]}${series[3] ?? ''}${series[3] ? '' : ' répétitions'}${series[4] ?? ''}`;
        liste.push({ genre: series?.[3] ? 'pose' : 'faire', titre: nom, detail, partie: nom, ...(series?.[3] && { secondes: Number(series[2]) }) });
        if (n < total) liste.push({ genre: 'repos', titre: 'Repos', secondes: repos, partie: nom });
      }
      if (t !== etapes.at(-1)) liste.push({ genre: 'repos', titre: 'Repos', secondes: Math.min(repos, REPOS), partie: nom });
    } else if (temps) liste.push({ genre: 'chrono', titre: debut(t.replace(/^\d+ min (?:de |d’|à )?/, '').replace(/ : \d+ min.*$/, '')), secondes: Number(temps[1]) * 60, partie: nom });
    else if (/\d/.test(t)) liste.push({ genre: 'faire', titre: t, partie: nom });
  }
  while (liste.at(-1)?.genre === 'repos') liste.pop(); // rien après : inutile d'attendre
  return liste;
}
// Les phrases sans chiffre sont des règles pour toute la séance (« Arrête dès que tu sautes moins haut »).
export const regles = (etapes = []) => etapes.filter((t) => !/\d/.test(t));
const SAUTE = /saut|bond|patineur|pas chass|contrebas/i;
// Avec la muscu ou les tirs, le reste se note déjà en direct : on ne guide que l'échauffement et les sauts.
export const aGuider = (etapes = []) => etapes.filter((t) => /^Échauffement/.test(t) || estCoordination(t) || (/\d/.test(t) && SAUTE.test(t.split(' : ')[0])));
export const dureeGuidee = (liste) => Math.round(liste.reduce((t, m) => t + (m.secondes ?? 30), 0) / 60);

// Ce que dit la voix au début d'un moment.
export function phraseMoment(m, suivant = null) {
  if (m.genre === 'repos' && m.partie === 'Souplesse') return 'Relâche.';
  if (m.genre === 'repos') return `Repos, ${minutes(m.secondes)}.${suivant && suivant.partie !== m.partie ? ` Ensuite, ${suivant.titre.toLowerCase()}.` : ''}`;
  if (m.genre === 'chrono') return m.partie === 'Coordination' || m.partie === 'Souplesse' ? `${m.titre}${m.detail ? `, ${m.detail.toLowerCase()}` : ''}. ${m.conseil ?? ''}`.trim() : `${m.titre}, ${minutes(m.secondes)}.`;
  return `${m.titre}. ${m.detail ?? ''}`.trim();
}
