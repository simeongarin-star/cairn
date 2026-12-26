// Tout effacer de ce téléphone : données, réglages, cartes gardées, IA des poissons et clé de la sauvegarde automatique.
// Le compte et ce qui est sur le serveur ne bougent pas : ils s'effacent dans « Mon compte ».
import { toutEffacer as viderBase } from './base.js';
import { oublierSauvegarde } from './sauvegarde-auto.js';
import { arreterGarde } from '../plateforme/cartes-gardees.js';
import { noterReprise, oublierReglages } from '../plateforme/preferences.js';

const GARDES = /^(carte-gardee|ia-poissons-)/; // pas la copie de l'appli elle-même : elle sert sans réseau
export async function effacerTout() {
  arreterGarde();
  await oublierSauvegarde(); // d'abord : une base vide ne doit jamais partir comme sauvegarde
  await viderBase();
  for (const nom of await globalThis.caches?.keys().catch(() => []) ?? []) if (GARDES.test(nom)) await caches.delete(nom);
  oublierReglages();
  noterReprise(); // l'ancienne base ne revient pas au prochain démarrage
}
