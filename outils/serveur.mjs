// Petit serveur pour essayer l'appli sur le PC : npm start, puis http://localhost:8123
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const APP = new URL('../app/', import.meta.url);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const port = Number(process.env.PORT) || 8123;
createServer(async (req, res) => {
  try {
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? '')) throw new Error('un autre site essaie de passer par ici');
    const chemin = new URL(req.url, 'http://x').pathname;
    const url = new URL(`.${chemin.endsWith('/') ? `${chemin}index.html` : chemin}`, APP);
    if (!url.href.startsWith(APP.href) || /%2f|%5c/i.test(chemin)) throw new Error('hors du dossier');
    const contenu = await readFile(url);
    res.writeHead(200, { 'Content-Type': `${TYPES[extname(url.pathname)] ?? 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(contenu);
  } catch { res.writeHead(404).end('Introuvable'); }
}).listen(port, '127.0.0.1', () => console.log(`Cairn : http://localhost:${port}`));
