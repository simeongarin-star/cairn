// Démarrage. Réglages : voir INSTALLER.md.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { creerApplication } from './application.mjs';

// En ligne, on refuse un Node trop ancien : la 24.24.0 (9 décembre 2026) corrige des failles graves.
const MINIMUM = [24, 24, 0], version = process.versions.node.split('.').map(Number);
const ancien = MINIMUM.map((x, i) => version[i] - x).find((x) => x !== 0) < 0;
if (ancien && (process.env.CAIRN_ORIGINE ?? '').startsWith('https:')) { console.error(`Node ${process.versions.node} est trop ancien pour être en ligne. Il faut ${MINIMUM.join('.')} ou plus récent.`); process.exit(1); }
if (ancien) console.warn('Ton Node est ancien. Sans danger sur ton PC seul, mais mets-le à jour.');

const e = process.env, donnees = resolve(e.CAIRN_DONNEES || './donnees/cairn.db');
process.umask(0o077); // la base n'est lisible que par le serveur
mkdirSync(dirname(donnees), { recursive: true });
const port = Number(e.PORT) || 8080, hote = e.CAIRN_HOTE || '127.0.0.1';
const { serveur, base } = creerApplication({
  donnees, origine: e.CAIRN_ORIGINE || `http://localhost:${port}`, invitation: e.CAIRN_INVITATION || '', enteteIp: e.CAIRN_ENTETE_IP || '',
  comptesMax: Number(e.CAIRN_COMPTES_MAX) || 100, placeMax: (Number(e.CAIRN_PLACE_MO) || 5000) * 1e6, verifierFuites: e.CAIRN_VERIFIER_FUITES !== 'non',
});
serveur.listen(port, hote, () => console.log(`Cairn écoute sur ${hote}:${port}`));
const arreter = () => { serveur.close(() => { base.fermer(); process.exit(0); }); serveur.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGTERM', arreter);
process.on('SIGINT', arreter);
