// Petits réglages propres à cet appareil. La dernière zone de carte vue reste ici aussi, jamais envoyée.
const lire = (cle) => { try { return localStorage.getItem(`cairn.${cle}`); } catch { return null; } };
const ecrire = (cle, v) => { try { localStorage.setItem(`cairn.${cle}`, v); } catch { /* stockage bloqué */ } };

export const oublierReglages = () => { try { Object.keys(localStorage).filter((c) => /^(cairn|rang-s)\./.test(c)).forEach((c) => localStorage.removeItem(c)); } catch { /* stockage bloqué */ } };

export const themeChoisi = () => lire('theme') ?? 'auto';
export function choisirTheme(theme) {
  ecrire('theme', theme);
  window.appliquerTheme(); // défini dans theme.js, chargé avant l'affichage
}
export const dureeRepos = () => Number(lire('dureeRepos')) || 90;
export const choisirDureeRepos = (s) => ecrire('dureeRepos', String(s));
export const finRepos = () => Number(lire('finRepos')) || 0;
export const noterFinRepos = (t) => ecrire('finRepos', String(t));
export const derniereSauvegarde = () => Number(lire('derniereSauvegarde')) || null;
export const noterSauvegarde = () => ecrire('derniereSauvegarde', String(Date.now()));
// Le réglage de la sauvegarde automatique : quel compte, et la dernière version connue. Ni la clé ni le mot de passe ne sont ici.
export const sauvegardeAuto = () => lireJson('sauvegardeAuto', null);
export const noterSauvegardeAuto = (r) => ecrire('sauvegardeAuto', JSON.stringify(r));
const lireJson = (cle, defaut) => { try { return JSON.parse(lire(cle)) ?? defaut; } catch { return defaut; } };
export const vueCarte = () => lireJson('vueCarte', { lat: 46.6, lon: 2.4, zoom: 5 });
export const noterVueCarte = (v) => ecrire('vueCarte', JSON.stringify(v));
export const choixCarte = () => ({ fond: 'plan', sentiers: '', ...lireJson('choixCarte', {}) });
export const noterChoixCarte = (c) => ecrire('choixCarte', JSON.stringify(c));
// « Continuer sans installer » : on n'en reparle plus sur l'accueil.
export const installationRefusee = () => lire('installation') === 'non';
export const refuserInstallation = () => ecrire('installation', 'non');
export const premiersPasCaches = () => lire('premiersPas') === 'caches';
export const cacherPremiersPas = () => ecrire('premiersPas', 'caches');
export const montrerPremiersPas = () => ecrire('premiersPas', '');
// Le compte dont les stats sont tenues à jour depuis cet appareil (voir donnees/amis.js).
export const partageDepuisIci = () => lire('partage');
export const noterPartageIci = (id) => ecrire('partage', id ?? '');
// Le test des 6 semaines : « Plus tard » le repousse jusqu'à ce jour.
export const pointRepousse = () => lire('point') ?? '';
export const repousserPoint = (jour) => ecrire('point', jour);
export const objectifSemaine = () => Number(lire('objectif')) || 3;
export const choisirObjectif = (n) => ecrire('objectif', String(n));
// La demande de position à l'arrivée : 'oui', 'non' (refusée au téléphone), ou la date du dernier « Plus tard ».
export const reponsePosition = () => lire('position');
export const noterPosition = (x) => ecrire('position', x);
// Le département dont on vérifie les tailles de poissons, choisi à la dernière sortie pêche.
export const reglesPeche = () => lire('reglesPeche') ?? '';
export const choisirReglesPeche = (d) => ecrire('reglesPeche', d);
export const rappelCalendrier = () => lire('rappelCalendrier') ?? '30';
export const choisirRappelCalendrier = (x) => ecrire('rappelCalendrier', x);
// Ce qui a été envoyé au calendrier du téléphone, pour prévenir quand le planning change après.
export const calendrierEnvoye = () => lireJson('calendrierEnvoye', null);
export const noterCalendrierEnvoye = (e) => ecrire('calendrierEnvoye', JSON.stringify(e));
// Les trajets dont la carte est gardée sur ce téléphone.
export const cartesGardees = () => lireJson('cartesGardees', {});
export const noterCartesGardees = (c) => ecrire('cartesGardees', JSON.stringify(c));
export const voixActive = () => lire('voix') !== 'non';
export const activerVoix = (oui) => ecrire('voix', oui ? 'oui' : 'non');
export const voixPreferee = () => lire('voixChoisie');
export const choisirVoixPreferee = (x) => ecrire('voixChoisie', x);
export const ancienneBaseReprise = () => lire('ancienneBase') === 'reprise';
export const noterReprise = () => ecrire('ancienneBase', 'reprise');
