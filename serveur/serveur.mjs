// Démarrage. Réglages : voir INSTALLER.md.
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { creerApplication } from './application.mjs';

const e = process.env, donnees = resolve(e.CAIRN_DONNEES || './donnees/cairn.db');
process.umask(0o077); // la base n'est lisible que par le serveur
mkdirSync(dirname(donnees), { recursive: true });
const port = Number(e.PORT) || 8080, hote = e.CAIRN_HOTE || '127.0.0.1';
const { serveur, base } = creerApplication({
  donnees, origine: e.CAIRN_ORIGINE || `http://localhost:${port}`, invitation: e.CAIRN_INVITATION || '', enteteIp: e.CAIRN_ENTETE_IP || '',
  comptesMax: Number(e.CAIRN_COMPTES_MAX) || 100, verifierFuites: e.CAIRN_VERIFIER_FUITES !== 'non',
});
serveur.listen(port, hote, () => console.log(`Cairn écoute sur ${hote}:${port}`));
const arreter = () => { serveur.close(() => { base.fermer(); process.exit(0); }); serveur.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGTERM', arreter);
process.on('SIGINT', arreter);
