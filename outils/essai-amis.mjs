// Essayer les comptes sur le PC : npm run essai, puis http://localhost:8124
// Avec « npm run essai -- partage » : la connexion par compte partagé, devant un faux service qui accepte tout le monde.
// Tout est faux et reste ici : la base est vidée à chaque démarrage. Code d'invitation : ESSAI-CAIRN
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { creerApplication } from '../serveur/application.mjs';
import { cacherMotDePasse, codeAuHasard, empreinte } from '../serveur/secrets.mjs';
import { publication, fiche } from '../serveur/validation.mjs';
import { jourLocal, ajouterJours } from '../app/js/logique/dates.js';

const dossier = new URL('../essai/', import.meta.url), port = Number(process.env.PORT) || 8124;
mkdirSync(dossier, { recursive: true });
for (const f of ['essai.db', 'essai.db-wal', 'essai.db-shm']) rmSync(new URL(f, dossier), { force: true });
const partage = process.argv.includes('partage'), origine = process.env.ORIGINE || `http://localhost:${port}`; // ORIGINE et ORIGINE_COMPTES : derrière un relais https
let oidc = null;
if (partage) {
  const { fauxService } = await import('./essai/faux-service.mjs'), { ouvrirOidc } = await import('../serveur/oidc.mjs');
  const faux = await fauxService({ clientId: 'essai', clientSecret: 'essai-seulement', port: Number(process.env.PORT_COMPTES) || 0, origine: process.env.ORIGINE_COMPTES });
  Object.assign(faux.etat, { parDefaut: { sub: 'a'.repeat(64), preferred_username: 'Testeur', email: 'test@example.com', email_verified: true }, apres: `${origine}/` });
  oidc = ouvrirOidc({ emetteur: faux.emetteur, clientId: 'essai', clientSecret: 'essai-seulement', origine });
}
const { serveur, base } = creerApplication({ oidc, contact: 'la personne qui t’héberge', donnees: decodeURIComponent(new URL('essai.db', dossier).pathname).replace(/^\/(?=[A-Z]:)/i, ''), origine, invitation: 'ESSAI-CAIRN' });

const photo = (nom) => readFileSync(new URL(`essai/${nom}.jpg`, import.meta.url)).toString('base64');
const auj = jourLocal();
const lina = base.creerCompte({ pseudo: 'Lina', cle: 'lina', motDePasse: await cacherMotDePasse(codeAuHasard(24)), secours: empreinte(codeAuHasard(16)), codeAmi: 'AAAAABBBBB' });
base.noterFiche(lina, JSON.stringify(fiche({ scores: { detente: 2.4, elan: 3.4, shoot: 1.6, force: 1.2, vitesse: 3.1, endurance: 3.8, regularite: 4.2 }, sources: { detente: 'mesure', elan: 'mesure', shoot: 'declare', force: 'declare', vitesse: 'mesure', endurance: 'confirmer', regularite: 'mesure' }, niveau: 7, semaine: 4 })));
const lac = Array.from({ length: 160 }, (_, i) => { const a = (i / 159) * Math.PI * 1.7; return [45.862 + 0.018 * Math.sin(a) + 0.002 * Math.sin(a * 7), 6.165 + 0.02 * Math.cos(a) + 0.002 * Math.cos(a * 5)]; });
for (const p of [
  { cle: 'essai-2', sport: 'peche', titre: 'Matin au lac', texte: 'Enfin une belle perche !', jour: ajouterJours(auj, -2), stats: { duree: 150, prises: [{ espece: 'Perche', taille: 31, poids: 0.45, leurre: 'Cuillère n°2' }, { espece: 'Gardon', taille: 18 }] }, photos: [photo('prise')] },
  { cle: 'essai-1', sport: 'rando', titre: 'Tour au-dessus du lac d’Annecy', texte: 'Superbe vue en haut.', jour: ajouterJours(auj, -1), stats: { duree: 190, secondes: 11400, distance: 11.4, denivele: 640 }, trace: [lac], photos: [photo('montagne')] },
]) { const x = publication(p, auj); base.publier(lina, x.p, x.photos); await new Promise((ok) => { setTimeout(ok, 5); }); }
// Lina accepte toutes les demandes, répond aux séances et vient à tout, pour pouvoir essayer seul.
const samedi = ajouterJours(auj, 2);
base.proposer(lina, { sport: 'basket', quand: `${samedi}T15:00`, lieu: 'Terrain du lac, Annecy', expire: Date.parse(`${samedi}T23:00Z`) });
setInterval(() => {
  for (const x of base.listeAmis(lina).recues) base.accepterAmi(lina, x.id);
  for (const p of base.fil(lina)) if (!p.aMoi && !p.reponses.some((r) => r.moi)) base.repondre(lina, p.id, 'costaud');
  for (const p of base.propositions(lina)) if (!p.aMoi && p.moi === null) base.venir(lina, p.id, true);
}, 1500);
serveur.listen(port, '127.0.0.1', () => console.log(`Cairn avec les comptes : http://localhost:${port}\n${partage ? 'Connexion : faux compte partagé' : 'Code d’invitation : ESSAI-CAIRN'}\nAmie fictive à ajouter : AAAAA BBBBB`));
