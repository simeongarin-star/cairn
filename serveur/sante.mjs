// Dit à Docker si le serveur répond.
import { get } from 'node:http';
const port = Number(process.env.PORT) || 8080;
get({ host: '127.0.0.1', port, path: '/api/etat', headers: { Host: new URL(process.env.CAIRN_ORIGINE || `http://localhost:${port}`).host }, timeout: 4000 }, (r) => process.exit(r.statusCode === 200 ? 0 : 1))
  .on('error', () => process.exit(1)).on('timeout', () => process.exit(1));
