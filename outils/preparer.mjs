// Met à jour la liste des fichiers hors ligne et la version dans app/sw.js.
// La version est une empreinte du contenu : elle change dès qu'un fichier change.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const APP = new URL('../app/', import.meta.url);
export function calculer() {
  const fichiers = readdirSync(APP, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => pathToFileURL(`${f.parentPath}/${f.name}`).href.slice(APP.href.length))
    .filter((f) => f !== 'sw.js' && !f.startsWith('apk/') && !f.startsWith('ia/')).sort(); // ni l'APK ni l'IA des poissons (9 Mo) dans la copie hors ligne : prises seulement par ceux qui s'en servent
  const empreinte = createHash('sha256'), liste = { './': '', 'index.html': '' }; // la page peut être complétée par le serveur : toujours reprise
  for (const f of fichiers) {
    const brut = readFileSync(new URL(f, APP));
    // Windows et Linux ne terminent pas les lignes pareil : on ignore cette différence.
    const contenu = /\.(png|webp|woff2)$/.test(f) ? brut : brut.toString('utf8').replaceAll('\r\n', '\n');
    empreinte.update(f).update(contenu);
    liste[f] ??= createHash('sha256').update(contenu).digest('hex').slice(0, 10); // le service worker s'en sert pour ne reprendre que ce qui change
  }
  const actuel = readFileSync(new URL('sw.js', APP), 'utf8');
  const nouveau = actuel
    .replace(/^const VERSION = .*$/m, `const VERSION = '${empreinte.digest('hex').slice(0, 12)}';`)
    .replace(/^const FICHIERS = .*$/m, `const FICHIERS = ${JSON.stringify(liste)};`);
  return { actuel, nouveau };
}
// La version lisible (1.6.0) : si l'appli a changé depuis ce qui est en ligne et que personne n'a changé le numéro, on augmente le dernier chiffre.
const lire = (texte, nom) => texte?.match(new RegExp(`const ${nom} = '([^']+)'`))?.[1];
export function versionSuivante({ ici, enLigne, empreinteIci, empreinteEnLigne }) {
  if (!enLigne || ici !== enLigne || empreinteIci === empreinteEnLigne) return ici;
  const [a, b, c] = ici.split('.').map(Number);
  return `${a}.${b}.${c + 1}`;
}
function numeroter() {
  const publie = (f) => { try { return execFileSync('git', ['show', `origin/main:${f}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e7 }); } catch { return null; } }; // sans git, on ne touche à rien
  const fichier = new URL('js/config/version.js', APP), texte = readFileSync(fichier, 'utf8'), ici = lire(texte, 'VERSION');
  const suivante = versionSuivante({ ici, enLigne: lire(publie('app/js/config/version.js'), 'VERSION'), empreinteIci: lire(calculer().nouveau, 'VERSION'), empreinteEnLigne: lire(publie('app/sw.js'), 'VERSION') });
  if (suivante !== ici) writeFileSync(fichier, texte.replace(`VERSION = '${ici}'`, `VERSION = '${suivante}'`).replace(/DATE = '[^']+'/, `DATE = '${new Date().toLocaleDateString('sv')}'`));
  return suivante;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const version = numeroter();
  const { actuel, nouveau } = calculer();
  if (actuel !== nouveau) writeFileSync(new URL('sw.js', APP), nouveau);
  console.log(`${actuel === nouveau ? 'sw.js était déjà à jour.' : 'sw.js mis à jour.'} Version ${version}.`);
}
