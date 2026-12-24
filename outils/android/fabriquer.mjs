// Fabrique l'APK de Cairn avec les outils officiels d'Android, sans Gradle ni bibliothèque extérieure.
// node outils/android/fabriquer.mjs          → l'APK à donner, qui ouvre l'appli en ligne
// node outils/android/fabriquer.mjs essai    → une version pour tester l'appli du PC sur un faux téléphone
// Les outils et la clé de signature sont dans C:\Cairn-Android (ou CAIRN_ANDROID), jamais dans le dépôt.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = { nom: '1.0', numero: 1 }; // à augmenter à chaque nouvelle APK
const essai = process.argv[2] === 'essai';
const adresse = essai ? 'http://localhost:8123/?sw=1' : 'https://simeongarin-star.github.io/cairn/';

const ICI = fileURLToPath(new URL('.', import.meta.url));
const BASE = process.env.CAIRN_ANDROID ?? 'C:/Cairn-Android';
const OUTILS = join(BASE, 'sdk/build-tools/36.0.0'), ANDROID = join(BASE, 'sdk/platforms/android-36/android.jar');
const JDK = process.env.JAVA_HOME;
if (!JDK || !existsSync(ANDROID)) throw new Error('Il manque JAVA_HOME ou les outils Android.');
const windows = process.platform === 'win32';
const lancer = (programme, ...args) => execFileSync(programme, args, { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, JAVA_TOOL_OPTIONS: '' } });
const java = (nom) => join(JDK, 'bin', windows ? `${nom}.exe` : nom);
const outil = (nom) => join(OUTILS, windows ? `${nom}.exe` : nom);

const T = join(BASE, essai ? 'fabrication-essai' : 'fabrication');
rmSync(T, { recursive: true, force: true });
mkdirSync(join(T, 'java'), { recursive: true });
mkdirSync(join(T, 'classes'));

// L'essai lit l'appli du PC en http : c'est permis dans cette version seulement.
const manifeste = readFileSync(join(ICI, 'AndroidManifest.xml'), 'utf8');
writeFileSync(join(T, 'AndroidManifest.xml'), essai ? manifeste.replace('usesCleartextTraffic="false"', 'usesCleartextTraffic="true"').replace('label="Cairn"', 'label="Cairn essai"') : manifeste);
writeFileSync(join(T, 'java/Reglages.java'), `package io.github.simeongarinstar.cairn;\nfinal class Reglages { static final String ADRESSE = "${adresse}"; static final boolean ESSAI = ${essai}; }\n`);
for (const f of readdirSync(join(ICI, 'java'))) copyFileSync(join(ICI, 'java', f), join(T, 'java', f));
cpSync(join(ICI, 'res'), join(T, 'res'), { recursive: true }); // l'outil de Google n'aime pas les accents dans le chemin du projet

lancer(outil('aapt2'), 'compile', '--dir', join(T, 'res'), '-o', join(T, 'res.zip'));
lancer(outil('aapt2'), 'link', '-I', ANDROID, '--manifest', join(T, 'AndroidManifest.xml'), '--java', join(T, 'java'), '-o', join(T, 'brut.apk'), join(T, 'res.zip'),
  '--min-sdk-version', '26', '--target-sdk-version', '36', '--version-code', String(VERSION.numero), '--version-name', VERSION.nom,
  ...(essai ? ['--rename-manifest-package', 'io.github.simeongarinstar.cairn.essai', '--debug-mode'] : []));
const sources = readdirSync(join(T, 'java'), { recursive: true }).filter((f) => f.endsWith('.java')).map((f) => join(T, 'java', f));
lancer(java('javac'), '-encoding', 'UTF-8', '--release', '17', '-Xlint:-options', '-classpath', ANDROID, '-d', join(T, 'classes'), ...sources);
const classes = readdirSync(join(T, 'classes'), { recursive: true }).filter((f) => f.endsWith('.class')).map((f) => join(T, 'classes', f));
lancer(java('java'), '-cp', join(OUTILS, 'lib/d8.jar'), 'com.android.tools.r8.D8', essai ? '--debug' : '--release', '--min-api', '26', '--lib', ANDROID, '--output', T, ...classes);
lancer(java('jar'), 'ufM', join(T, 'brut.apk'), '-C', T, 'classes.dex');
lancer(outil('zipalign'), '-f', '-p', '4', join(T, 'brut.apk'), join(T, 'aligne.apk'));

const cle = join(BASE, 'cle', essai ? 'essai.p12' : 'cairn.p12'), motDePasse = join(BASE, 'cle', essai ? 'essai.txt' : 'mot-de-passe.txt');
if (!existsSync(cle)) throw new Error(`Clé de signature introuvable : ${cle}`);
const sortie = join(BASE, essai ? 'cairn-essai.apk' : `Cairn-${VERSION.nom}.apk`);
const signer = (...a) => lancer(java('java'), '-jar', join(OUTILS, 'lib/apksigner.jar'), ...a);
signer('sign', '--ks', cle, '--ks-key-alias', 'cairn', '--ks-pass', `file:${motDePasse}`, '--out', sortie, join(T, 'aligne.apk'));
signer('verify', '--print-certs', '-v', sortie);
rmSync(`${sortie}.idsig`, { force: true });
console.log(`APK prête : ${sortie}`);
