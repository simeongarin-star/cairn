// Fabrique l'APK de Cairn avec les outils officiels d'Android, sans Gradle ni bibliothèque extérieure.
// node outils/android/fabriquer.mjs          → l'APK à donner, qui ouvre l'appli en ligne
// node outils/android/fabriquer.mjs publier  → la même sans aucune adresse, rangée dans app/apk : les téléphones déjà équipés se mettent à jour avec
// node outils/android/fabriquer.mjs essai    → une version pour tester l'appli du PC sur un faux téléphone (essai 9 : en lui donnant le numéro 9)
// Les outils et la clé de signature sont dans C:\Cairn-Android (ou CAIRN_ANDROID), jamais dans le dépôt.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { SPORTS } from '../../app/js/config/sports.js';

const VERSION = { nom: '1.4', numero: 5 }; // à augmenter à chaque nouvelle APK
const essai = process.argv[2] === 'essai', publier = process.argv[2] === 'publier';
if (essai && process.argv[3]) Object.assign(VERSION, { nom: `essai ${process.argv[3]}`, numero: Number(process.argv[3]) });

const ICI = fileURLToPath(new URL('.', import.meta.url));
const BASE = process.env.CAIRN_ANDROID ?? 'C:/Cairn-Android';
const OUTILS = join(BASE, 'sdk/build-tools/36.0.0'), ANDROID = join(BASE, 'sdk/platforms/android-36/android.jar');
const JDK = process.env.JAVA_HOME;
if (!JDK || !existsSync(ANDROID)) throw new Error('Il manque JAVA_HOME ou les outils Android.');

// L'adresse de l'appli et ses pages de connexion : dans adresse.json, à côté des outils. Sans ce fichier, c'est l'appli de GitHub.
// { "adresse": "https://exemple.fr/", "connexion": ["https://comptes.exemple.fr/application/o/"] }
const GITHUB = 'https://simeongarin-star.github.io/cairn/', fichier = join(BASE, essai ? 'adresse-essai.json' : 'adresse.json');
const { adresse, connexion = [], ancienne = '' } = { adresse: GITHUB, ...(!publier && existsSync(fichier) ? JSON.parse(readFileSync(fichier, 'utf8')) : {}) };
for (const x of [adresse, ...connexion, ...(ancienne ? [ancienne] : [])]) {
  const u = new URL(x);
  if ((u.protocol !== 'https:' && !(essai && u.hostname === 'localhost')) || !u.pathname.endsWith('/') || u.href !== x || /["\\]/.test(x)) throw new Error(`Adresse refusée : ${x}`);
}
const windows = process.platform === 'win32';
const lancer = (programme, ...args) => execFileSync(programme, args, { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, JAVA_TOOL_OPTIONS: '' } });
const java = (nom) => join(JDK, 'bin', windows ? `${nom}.exe` : nom);
const outil = (nom) => join(OUTILS, windows ? `${nom}.exe` : nom);

const T = join(BASE, essai ? 'fabrication-essai' : 'fabrication');
rmSync(T, { recursive: true, force: true });
mkdirSync(join(T, 'java'), { recursive: true });
mkdirSync(join(T, 'classes'));
if (publier) mkdirSync(join(ICI, '../../app/apk'), { recursive: true });
for (const x of ['drawable', 'values', 'xml']) mkdirSync(join(T, 'res', x), { recursive: true });

// L'essai lit l'appli du PC en http : c'est permis dans cette version seulement.
const manifeste = readFileSync(join(ICI, 'AndroidManifest.xml'), 'utf8');
writeFileSync(join(T, 'AndroidManifest.xml'), essai ? manifeste.replace('usesCleartextTraffic="false"', 'usesCleartextTraffic="true"').replace('label="Cairn"', 'label="Cairn essai"').replace('cairn.partage"', 'cairn.essai.partage"').replace('</application>', '<receiver android:name=".Apercus" android:exported="true" /></application>') : manifeste);
const java_ = (nom, corps) => writeFileSync(join(T, `java/${nom}.java`), `package io.github.simeongarinstar.cairn;\nfinal class ${nom} {\n${corps}\n}\n`);
java_('Reglages', `  static String ADRESSE = "${adresse}";
  static final String ANCIENNE = "${ancienne}";
  static String[] CONNEXION = { ${connexion.map((x) => `"${x}"`).join(', ')} };
  static final boolean ESSAI = ${essai}, PUBLIQUE = ${publier || (essai && process.argv[4] === 'publique')};`);
for (const f of readdirSync(join(ICI, 'java'))) copyFileSync(join(ICI, 'java', f), join(T, 'java', f));
cpSync(join(ICI, 'res'), join(T, 'res'), { recursive: true }); // l'outil de Google n'aime pas les accents dans le chemin du projet
// Pour essayer la connexion en vrai https sur le PC : un certificat jetable, accepté par la version d'essai seulement.
if (essai && existsSync(join(BASE, 'essai-certificat.pem'))) {
  mkdirSync(join(T, 'res/raw'), { recursive: true });
  copyFileSync(join(BASE, 'essai-certificat.pem'), join(T, 'res/raw/essai.pem'));
  writeFileSync(join(T, 'res/xml/essai.xml'), '<network-security-config><base-config cleartextTrafficPermitted="true"><trust-anchors><certificates src="system" /><certificates src="@raw/essai" /></trust-anchors></base-config></network-security-config>');
  writeFileSync(join(T, 'AndroidManifest.xml'), readFileSync(join(T, 'AndroidManifest.xml'), 'utf8').replace('<application', '<application android:networkSecurityConfig="@xml/essai"'));
}
if (essai) for (const f of readdirSync(join(ICI, 'java-essai'))) copyFileSync(join(ICI, 'java-essai', f), join(T, 'java', f));

// Les widgets reprennent les couleurs et les icônes de l'appli : on les change à un seul endroit.
const appli = (f) => readFileSync(join(ICI, '../../app', f), 'utf8');
const [claires, sombres] = appli('style/variables.css').split('[data-theme="sombre"] {');
const couleurs = (css) => [...css.split('\n}')[0].matchAll(/--([\w-]+): #([0-9a-f]{6});/g)].map(([, nom, x]) => `      case "${nom}": return 0xFF${x.toUpperCase()};`);
java_('Couleurs', `  static int de(String nom, boolean sombre) {
    if (sombre) switch (nom) {\n${couleurs(sombres).join('\n')}\n    }
    switch (nom) {\n${couleurs(claires).join('\n')}\n      default: return 0xFF888888;\n    }\n  }`);
const icones = Object.fromEntries([...appli('js/interface/icones.js').matchAll(/(\w+): '([Mm][^']+)'/g)].map((m) => [m[1], m[2]]));
for (const { id } of SPORTS) writeFileSync(join(T, `res/drawable/i_${id}.xml`), `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24"><path android:pathData="${icones[id]}" android:strokeColor="#ffffff" android:strokeWidth="2" android:strokeLineCap="round" android:strokeLineJoin="round" /></vector>`);
// [nom, titre, description, large au départ, heures entre deux dessins]
const WIDGETS = [
  ['Demarrer', 'Démarrer', 'Lance une séance en un appui.', true, 12],
  ['Semaine', 'Ma semaine', 'Une pierre par jour où tu bouges.', false, 3],
  ['Seance', 'Prochaine séance', 'Ce qui t’attend dans ton planning.', true, 3],
  ['Rang', 'Mon rang', 'Ton rang et tes six stats.', true, 12],
  ['Detente', 'Ma détente', 'Tes derniers sauts et ton prochain rang.', false, 12],
  ['Peche', 'Pêche', 'Les bonnes heures pour pêcher près de toi.', true, 1],
];
writeFileSync(join(T, 'res/values/textes.xml'), `<resources>${WIDGETS.map(([n, titre, dit]) => `<string name="t_${n.toLowerCase()}">${titre}</string><string name="d_${n.toLowerCase()}">${dit}</string>`).join('')}</resources>`);
for (const [n, , , large, heures] of WIDGETS) {
  const x = n.toLowerCase(), apercu = existsSync(join(T, `res/drawable-nodpi/apercu_${x}.png`));
  writeFileSync(join(T, `res/xml/w_${x}.xml`), `<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android" android:minWidth="${large ? 250 : 110}dp" android:minHeight="110dp" android:targetCellWidth="${large ? 4 : 2}" android:targetCellHeight="2" android:minResizeWidth="110dp" android:minResizeHeight="100dp" android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen" android:updatePeriodMillis="${heures * 3600000}" android:initialLayout="@layout/widget" android:description="@string/d_${x}" android:configure="io.github.simeongarinstar.cairn.Style" android:widgetFeatures="reconfigurable|configuration_optional"${apercu ? ` android:previewImage="@drawable/apercu_${x}"` : ''} />`);
}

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
const sortie = publier ? join(ICI, '../../app/apk/Cairn.apk') : join(BASE, essai ? 'cairn-essai.apk' : `Cairn-${VERSION.nom}.apk`);
const signer = (...a) => lancer(java('java'), '-jar', join(OUTILS, 'lib/apksigner.jar'), ...a);
signer('sign', '--ks', cle, '--ks-key-alias', 'cairn', '--ks-pass', `file:${motDePasse}`, '--out', sortie, join(T, 'aligne.apk'));
signer('verify', '--print-certs', '-v', sortie);
rmSync(`${sortie}.idsig`, { force: true });
if (publier) writeFileSync(join(ICI, '../../app/apk/version.json'), `${JSON.stringify({ numero: VERSION.numero, nom: VERSION.nom, empreinte: createHash('sha256').update(readFileSync(sortie)).digest('hex') })}\n`);
console.log(`APK prête : ${sortie}`);
