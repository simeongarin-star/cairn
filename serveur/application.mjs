// Le serveur de Cairn : l'appli et les comptes, à la même adresse. Aucune dépendance à installer.
import { createServer } from 'node:http';
import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { dirname, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isIP, isIPv6 } from 'node:net';
import { ouvrirBase, SESSION } from './base.mjs';
import { creerSso, biscuit, lireCookie, DUREE } from './sso.mjs';
import { Limites } from './limites.mjs';
import { cacherMotDePasse, verifierMotDePasse, defautMotDePasse, nouveauJeton, empreinte, memeTexte, codeAuHasard, nettoyerCode, Surcharge } from './secrets.mjs';
import { Refus, champs, texte, pseudo as lirePseudo, clePseudo, motDePasse as lireMotDePasse, identifiant, publication, modification, fiche, reponse, proposition, venue, coffre } from './validation.mjs';

const APP = new URL('../app/', import.meta.url);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.apk': 'application/vnd.android.package-archive' };
const COOKIE = '__Host-cairn';
const CORPS = 20000, CORPS_PUBLICATION = 4200000, CORPS_SAUVEGARDE = 6000000, ENVOIS_EN_MEME_TEMPS = 6, ENVOIS_PAR_COMPTE = 2;
// Réponses gardées en mémoire tant que le visiteur ne les a pas lues : en tout, et par compte. Le conteneur a 384 Mo.
const EN_ROUTE = 100e6, EN_ROUTE_PAR_COMPTE = 40e6;
const MIN = 60, HEURE = 3600, JOUR = 86400;

// « iPhone · Safari » : un nom simple choisi dans cette liste, jamais le texte envoyé par le navigateur.
export function nomAppareil(agent = '') {
  const premier = (liste) => liste.find(([motif]) => motif.test(agent))?.[1];
  return [premier([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/Windows/, 'Windows'], [/Macintosh/, 'Mac'], [/Linux/, 'Linux']]) ?? 'Appareil inconnu',
    premier([[/Edg/, 'Edge'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']])].filter(Boolean).join(' · ');
}

// Tous les fichiers de l'appli sont lus au démarrage : une adresse inventée ne peut pas sortir du dossier.
// L'APK à installer, qui connaît l'adresse de ce serveur : posée à côté de la base, jamais dans le dépôt public. Facultative.
function lireApk(donnees) {
  try {
    const contenu = readFileSync(join(dirname(donnees), 'Cairn.apk'));
    if (contenu.length < 5e6 && contenu.subarray(0, 4).toString('latin1') === 'PK\x03\x04') return contenu;
  } catch { /* pas d'APK : l'appli explique l'installation par le navigateur */ }
  return null;
}
function lireAppli(comptes, apk) {
  const fichiers = new Map();
  for (const f of readdirSync(APP, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !TYPES[extname(f.name)]) continue;
    const chemin = pathToFileURL(join(f.parentPath, f.name)).href.slice(APP.href.length);
    let contenu = readFileSync(new URL(chemin, APP));
    if (chemin === 'index.html') contenu = Buffer.from(contenu.toString('utf8').replace('<html lang="fr">', `<html lang="fr" data-comptes="${comptes}"${apk ? ' data-apk="oui"' : ''}>`));
    fichiers.set(`/${chemin}`, { contenu, type: TYPES[extname(f.name)], etag: `"${createHash('sha256').update(contenu).digest('base64url').slice(0, 22)}"`, gzip: /\.(png|webp|bin|apk)$/.test(f.name) ? null : gzipSync(contenu) });
  }
  if (apk) fichiers.set('/apk/Cairn-installer.apk', { contenu: apk, type: TYPES['.apk'], etag: `"${createHash('sha256').update(apk).digest('base64url').slice(0, 22)}"`, gzip: null });
  const page = fichiers.get('/index.html');
  fichiers.set('/', page);
  const csp = page.contenu.toString('utf8').match(/Content-Security-Policy" content="([^"]+)"/)[1];
  return { fichiers, csp: `${csp}; frame-ancestors 'none'` };
}

// « oidc » : la connexion partagée (oidc.mjs). Avec elle, les routes à mot de passe n'existent plus.
export function creerApplication({ oidc = null, signalSecret = '', creationAuto = false, contact = '', proxys = [], donnees, origine, invitation = '', enteteIp = '', comptesMax = 100, placeMax = 5e9, verifierFuites = false, dureeMax = 5 * MIN * 1000, maintenant = () => Date.now(), journal = (x) => console.log(JSON.stringify(x)) }) {
  const adresse = new URL(origine);
  if (adresse.origin !== origine || (adresse.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(adresse.hostname))) throw new Error('CAIRN_ORIGINE doit être une adresse https complète, sans / à la fin.');
  if (invitation && nettoyerCode(invitation).length < 8) throw new Error('CAIRN_INVITATION doit faire au moins 8 lettres ou chiffres.');
  if (signalSecret && signalSecret.length < 32) throw new Error('SIGNAL_SECRET doit faire au moins 32 caractères.');
  const duree = oidc ? { inactif: DUREE * 1000, total: DUREE * 1000 } : SESSION;
  const base = ouvrirBase(donnees, maintenant, duree), limites = new Limites(maintenant), limitesComptes = new Limites(maintenant), { fichiers, csp } = lireAppli(oidc ? 'partage' : 'oui', lireApk(donnees));
  let envois = 0;
  const envoisDe = new Map();
  let enRoute = 0;
  const enRouteDe = new Map();
  const reserver = (res, qui, n) => {
    const siens = enRouteDe.get(qui) ?? 0;
    if (enRoute + n > EN_ROUTE || siens + n > EN_ROUTE_PAR_COMPTE) throw new Refus(503, 'Le serveur est occupé. Réessaie dans un instant.');
    enRoute += n; enRouteDe.set(qui, siens + n);
    res.once('close', () => { enRoute -= n; const reste = enRouteDe.get(qui) - n; if (reste) enRouteDe.set(qui, reste); else enRouteDe.delete(qui); }); // lue en entier, ou coupée
  };

  const COMMUNS = {
    'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self), screen-wake-lock=(self), camera=(self), microphone=(), payment=(), usb=(), bluetooth=()', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
    ...(adresse.protocol === 'https:' && { 'Strict-Transport-Security': 'max-age=31536000' }),
  };
  const API = { ...COMMUNS, 'Content-Security-Policy': "default-src 'none'; sandbox; frame-ancestors 'none'", 'Cache-Control': 'no-store' };
  const noter = (evenement, plus = {}) => journal({ date: new Date(maintenant()).toISOString(), evenement, ...plus });
  const freinerDans = (compteurs, cle, max, secondes, qui) => {
    if (compteurs.permettre(cle, max, secondes)) return;
    if (compteurs.permettre(`note:${cle}`, 1, 15 * MIN)) noter('limite atteinte', { limite: cle.split(':')[0], ...qui }); // une seule ligne par quart d'heure
    throw new Refus(429, 'Trop d’essais. Attends un peu avant de recommencer.');
  };
  const freiner = (cle, max, secondes, qui) => freinerDans(limites, cle, max, secondes, qui);
  // Les compteurs des vrais comptes sont à part : des milliers de fausses adresses ne peuvent pas les effacer.
  const freinerCompte = (cle, max, secondes, qui) => freinerDans(limitesComptes, cle, max, secondes, qui);

  // « Lax » avec la connexion partagée : sinon on ne serait pas reconnu en revenant du service de comptes. Chaque action vérifie de toute façon l'origine.
  const biscuitSession = (jeton) => biscuit(COOKIE, jeton, jeton ? duree.total / 1000 : 0, oidc ? 'Lax' : 'Strict');
  const effacer = (c) => { c.biscuits.push(biscuitSession('')); c.entetes['Clear-Site-Data'] = '"cache"'; };
  const connecter = (c, id) => {
    if (c.jeton) base.fermerSession(empreinte(c.jeton)); // l'ancienne connexion ne survit pas : le jeton change à chaque fois
    const jeton = nouveauJeton();
    base.ouvrirSession(empreinte(jeton), id, c.appareil);
    c.biscuits.push(biscuitSession(jeton));
  };
  const moiPublic = (m) => ({ id: m.id, pseudo: m.pseudo, codeAmi: m.code_ami, fiche: m.fiche ? JSON.parse(m.fiche) : null });
  const exigerMotDePasse = async (c, v) => {
    freinerCompte(`mdp:${c.moi.id}`, 10, 15 * MIN, { compte: c.moi.id });
    const actuel = base.compte(c.moi.id)?.mot_de_passe;
    if (!await verifierMotDePasse(lireMotDePasse(v), actuel)) throw new Refus(403, 'Ce n’est pas ton mot de passe actuel.');
    return actuel;
  };
  // Vérifier un mot de passe prend du temps. S'il a changé entre-temps, l'ancien ne donne plus aucun droit.
  const change = () => { throw new Refus(409, 'Ton mot de passe vient de changer. Reconnecte-toi.'); };
  const bonMotDePasse = async (v, nom) => { const defaut = await defautMotDePasse(lireMotDePasse(v), nom, { verifierFuites }); if (defaut) throw new Refus(400, defaut, { champ: 'motDePasse' }); return v; };
  const existe = (x) => { if (!x) throw new Refus(404, 'Introuvable.'); return x; };

  // Liste complète des actions. Sans « libre », il faut être connecté : c'est la règle par défaut.
  const AVEC_MOT_DE_PASSE = [
    ['GET', /^\/api\/etat$/, (c) => ({ inscriptions: Boolean(invitation) && base.nombreComptes() < comptesMax, moi: c.moi && moiPublic(c.moi), contact }), { libre: true }],
    ['POST', /^\/api\/inscription$/, async (c) => {
      freiner(`inscription:${c.ip}`, 15, HEURE, { ip: c.ip });
      champs(c.corps, ['invitation', 'pseudo', 'motDePasse']);
      if (!invitation) throw new Refus(403, 'Les inscriptions sont fermées.');
      if (!memeTexte(nettoyerCode(texte(c.corps.invitation, 60)), nettoyerCode(invitation))) {
        freinerCompte('invitation', 100, HEURE); // toutes adresses confondues : on ne peut pas deviner le code en changeant d'adresse
        throw new Refus(403, 'Ce code d’invitation n’est pas le bon.', { champ: 'invitation' });
      }
      const nom = lirePseudo(c.corps.pseudo);
      if (base.compteParPseudo(clePseudo(nom))) throw new Refus(409, 'Ce pseudo est déjà pris.', { champ: 'pseudo' });
      const mdp = await bonMotDePasse(c.corps.motDePasse, nom), secours = codeAuHasard(16);
      const cache = await cacherMotDePasse(mdp);
      if (base.nombreComptes() >= comptesMax) throw new Refus(403, 'Il n’y a plus de place pour un nouveau compte.');
      const id = base.creerCompte({ pseudo: nom, cle: clePseudo(nom), motDePasse: cache, secours: empreinte(secours), codeAmi: codeAuHasard(10) });
      if (!id) throw new Refus(409, 'Ce pseudo est déjà pris.', { champ: 'pseudo' });
      connecter(c, id);
      noter('inscription', { compte: id });
      return { moi: moiPublic(base.compte(id)), secours };
    }, { libre: true }],
    ['POST', /^\/api\/connexion$/, async (c) => {
      champs(c.corps, ['pseudo', 'motDePasse']);
      const cle = clePseudo(texte(c.corps.pseudo, 80)), mdp = lireMotDePasse(c.corps.motDePasse);
      const compte = base.compteParPseudo(cle);
      freiner(`connexion:${c.ip}`, 40, 15 * MIN, { ip: c.ip });
      freiner(`connexion:${c.ip}:${cle}`, 10, 15 * MIN, { ip: c.ip });
      if (compte) freinerCompte(`connexion:${compte.id}`, 60, HEURE, { compte: compte.id }); // une attaque depuis beaucoup d'adresses
      else freiner(`connexion::${cle}`, 60, HEURE); // même réponse pour un pseudo qui n'existe pas
      if (!await verifierMotDePasse(mdp, compte?.mot_de_passe)) { noter('connexion refusée', { ip: c.ip }); throw new Refus(401, 'Pseudo ou mot de passe incorrect.'); }
      if (compte.bloque) throw new Refus(403, 'Ce compte n’a plus accès à Cairn.');
      if (base.compte(compte.id)?.mot_de_passe !== compte.mot_de_passe) throw new Refus(401, 'Pseudo ou mot de passe incorrect.'); // changé pendant le calcul
      limites.oublier(`connexion:${c.ip}:${cle}`);
      connecter(c, compte.id);
      noter('connexion', { compte: compte.id });
      return { moi: moiPublic(compte) };
    }, { libre: true }],
    ['POST', /^\/api\/secours$/, async (c) => {
      champs(c.corps, ['pseudo', 'code', 'motDePasse']);
      const cle = clePseudo(texte(c.corps.pseudo, 80));
      const vise = base.compteParPseudo(cle);
      freiner(`secours:${c.ip}`, 10, HEURE, { ip: c.ip });
      if (vise) freinerCompte(`secours:${vise.id}`, 20, HEURE, { compte: vise.id });
      else freiner(`secours::${cle}`, 20, HEURE);
      const mdp = await bonMotDePasse(c.corps.motDePasse, cle), cache = await cacherMotDePasse(mdp), compte = base.compteParPseudo(cle);
      if (!memeTexte(empreinte(nettoyerCode(texte(c.corps.code, 60))), compte?.secours ?? '') || !compte) { noter('secours refusé', { ip: c.ip }); throw new Refus(401, 'Pseudo ou code de secours incorrect.'); }
      const secours = codeAuHasard(16);
      base.changerMotDePasse(compte.id, cache, empreinte(secours));
      connecter(c, compte.id);
      noter('mot de passe changé avec le code de secours', { compte: compte.id });
      return { moi: moiPublic(compte), secours };
    }, { libre: true }],
    ['POST', /^\/api\/deconnexion$/, (c) => {
      if (c.jeton) base.fermerSession(empreinte(c.jeton));
      effacer(c);
      return {};
    }, { libre: true }],
    ['POST', /^\/api\/moi\/mot-de-passe$/, async (c) => {
      champs(c.corps, ['ancien', 'motDePasse']);
      const actuel = await exigerMotDePasse(c, c.corps.ancien);
      const cache = await cacherMotDePasse(await bonMotDePasse(c.corps.motDePasse, c.moi.pseudo));
      if (!base.changerMotDePasse(c.moi.id, cache, null, actuel)) change();
      connecter(c, c.moi.id);
      noter('mot de passe changé', { compte: c.moi.id });
      return {};
    }],
    ['POST', /^\/api\/moi\/supprimer$/, async (c) => {
      champs(c.corps, ['motDePasse']);
      if (await exigerMotDePasse(c, c.corps.motDePasse) !== base.compte(c.moi.id)?.mot_de_passe) change();
      base.supprimerCompte(c.moi.id);
      effacer(c);
      noter('compte supprimé', { compte: c.moi.id });
      return {};
    }],
  ];
  const AVEC_COMPTE_PARTAGE = [
    ['GET', /^\/api\/etat$/, (c) => ({ inscriptions: true, moi: c.moi && moiPublic(c.moi), contact, message: sso.message(c.req, c), adresseCompte: sso.adresseCompte }), { libre: true }],
    ['POST', /^\/api\/moi\/supprimer$/, (c) => {
      champs(c.corps, ['confirmation']);
      if (c.corps.confirmation !== 'SUPPRIMER') throw new Refus(400, 'Demande incorrecte.');
      base.supprimerCompte(c.moi.id);
      sso.oublier(c);
      noter('compte supprimé', { compte: c.moi.id });
      return {};
    }],
  ];
  const ROUTES = [...(oidc ? AVEC_COMPTE_PARTAGE : AVEC_MOT_DE_PASSE),
    ['GET', /^\/api\/moi\/appareils$/, (c) => ({ appareils: base.appareils(c.moi.id, empreinte(c.jeton)) })],
    ['POST', /^\/api\/moi\/appareils\/fermer$/, (c) => { champs(c.corps, []); return { fermes: base.fermerAutres(c.moi.id, empreinte(c.jeton)) }; }],
    ['POST', /^\/api\/moi\/code$/, (c) => { freinerCompte(`code:${c.moi.id}`, 10, HEURE, { compte: c.moi.id }); const codeAmi = codeAuHasard(10); base.changerCodeAmi(c.moi.id, codeAmi); return { codeAmi }; }],
    ['PUT', /^\/api\/moi\/fiche$/, (c) => { const f = fiche(c.corps); base.noterFiche(c.moi.id, JSON.stringify(f)); return { fiche: f }; }],
    ['DELETE', /^\/api\/moi\/fiche$/, (c) => { base.noterFiche(c.moi.id, null); return {}; }],
    ['GET', /^\/api\/amis$/, (c) => { const l = base.listeAmis(c.moi.id); return { ...l, amis: l.amis.map((a) => ({ ...a, fiche: a.fiche ? JSON.parse(a.fiche) : null })) }; }],
    ['POST', /^\/api\/amis$/, (c) => {
      champs(c.corps, ['code']);
      freinerCompte(`demande:${c.moi.id}`, 20, HEURE, { compte: c.moi.id });
      const r = base.demanderAmi(c.moi.id, nettoyerCode(texte(c.corps.code, 40)));
      if (r === 'inconnu') throw new Refus(404, 'Ce code ami n’existe pas. Vérifie-le avec ton ami.');
      if (r === 'moi') throw new Refus(400, 'C’est ton propre code. Donne-le à tes amis.');
      if (r === 'plein') throw new Refus(400, 'Tu as déjà 200 amis ou demandes.');
      return { resultat: r };
    }],
    ['POST', /^\/api\/amis\/([^/]+)\/accepter$/, (c) => { existe(base.accepterAmi(c.moi.id, identifiant(c.id))); return {}; }],
    ['POST', /^\/api\/amis\/([^/]+)\/bloquer$/, (c) => { existe(base.bloquer(c.moi.id, identifiant(c.id))); return {}; }],
    ['DELETE', /^\/api\/amis\/([^/]+)\/bloquer$/, (c) => { existe(base.debloquer(c.moi.id, identifiant(c.id))); return {}; }],
    ['DELETE', /^\/api\/amis\/([^/]+)$/, (c) => { existe(base.retirerAmi(c.moi.id, identifiant(c.id))); return {}; }],
    ['GET', /^\/api\/fil$/, (c) => {
      const noms = [...c.recherche.keys()];
      if (noms.some((n, i) => !['avant', 'auteur'].includes(n) || noms.indexOf(n) !== i)) throw new Refus(400, 'Demande incorrecte.'); // inconnu ou en double
      const avant = c.recherche.get('avant'), auteur = c.recherche.get('auteur');
      if (avant !== null && !/^\d{1,15}$/.test(avant)) throw new Refus(400, 'Demande incorrecte.');
      if (auteur !== null && auteur !== c.moi.id) existe(base.sontAmis(c.moi.id, identifiant(auteur)));
      const l = base.fil(c.moi.id, { ...(avant && { avant: Number(avant) }), auteur });
      return { publications: l, suite: l.length === 15 ? l.at(-1).date : null };
    }],
    ['POST', /^\/api\/publications$/, (c) => {
      freinerCompte(`publier:${c.moi.id}`, 40, JOUR, { compte: c.moi.id });
      const { p, photos } = publication(c.corps, new Date(maintenant()).toISOString().slice(0, 10));
      const r = base.publier(c.moi.id, p, photos, placeMax);
      if (r.trop) throw new Refus(413, 'Tu as trop de publications. Supprimes-en une ancienne.');
      if (r.serveurPlein) { noter('place du serveur remplie'); throw new Refus(507, 'Le serveur n’a plus de place. Préviens la personne qui l’héberge.'); }
      if (r.plein) throw new Refus(413, 'Tu as rempli ta place pour les photos (150 Mo). Supprime d’anciennes publications.');
      return { publication: base.fil(c.moi.id, { id: r.id, limite: 1 })[0], deja: Boolean(r.deja) };
    }, { corps: CORPS_PUBLICATION }],
    ['GET', /^\/api\/publications\/([^/]+)$/, (c) => ({ publication: existe(base.fil(c.moi.id, { id: identifiant(c.id), limite: 1 })[0]) })],
    ['PUT', /^\/api\/publications\/([^/]+)$/, (c) => { existe(base.modifierPublication(c.moi.id, identifiant(c.id), modification(c.corps))); return { publication: base.fil(c.moi.id, { id: c.id, limite: 1 })[0] }; }],
    ['DELETE', /^\/api\/publications\/([^/]+)$/, (c) => { existe(base.supprimerPublication(c.moi.id, identifiant(c.id))); return {}; }],
    ['PUT', /^\/api\/publications\/([^/]+)\/jaime$/, (c) => { existe(base.publicationVisible(c.moi.id, identifiant(c.id))); base.aimer(c.moi.id, c.id); return { jaimes: base.fil(c.moi.id, { id: c.id, limite: 1 })[0].jaimes }; }],
    ['DELETE', /^\/api\/publications\/([^/]+)\/jaime$/, (c) => { existe(base.publicationVisible(c.moi.id, identifiant(c.id))); base.nePlusAimer(c.moi.id, c.id); return { jaimes: base.fil(c.moi.id, { id: c.id, limite: 1 })[0].jaimes }; }],
    ['PUT', /^\/api\/publications\/([^/]+)\/reponse$/, (c) => {
      const mot = reponse(c.corps), p = existe(base.publicationVisible(c.moi.id, identifiant(c.id)));
      if (p.compte === c.moi.id) throw new Refus(400, 'C’est ta séance : ce sont tes amis qui répondent.');
      base.repondre(c.moi.id, c.id, mot);
      return { reponses: base.fil(c.moi.id, { id: c.id, limite: 1 })[0].reponses };
    }],
    ['DELETE', /^\/api\/publications\/([^/]+)\/reponse$/, (c) => { existe(base.publicationVisible(c.moi.id, identifiant(c.id))); base.nePlusRepondre(c.moi.id, c.id); return { reponses: base.fil(c.moi.id, { id: c.id, limite: 1 })[0].reponses }; }],
    ['GET', /^\/api\/propositions$/, (c) => ({ propositions: base.propositions(c.moi.id) })],
    ['POST', /^\/api\/propositions$/, (c) => {
      const p = proposition(c.corps, maintenant());
      freinerCompte(`proposer:${c.moi.id}`, 20, JOUR, { compte: c.moi.id });
      if (!base.proposer(c.moi.id, p)) throw new Refus(400, 'Tu as déjà 5 séances proposées. Retires-en une.');
      return { propositions: base.propositions(c.moi.id) };
    }],
    ['PUT', /^\/api\/propositions\/([^/]+)\/venir$/, (c) => { existe(base.venir(c.moi.id, identifiant(c.id), venue(c.corps))); return { propositions: base.propositions(c.moi.id) }; }],
    ['DELETE', /^\/api\/propositions\/([^/]+)$/, (c) => { existe(base.retirerProposition(c.moi.id, identifiant(c.id))); return { propositions: base.propositions(c.moi.id) }; }],
    // La sauvegarde automatique : un coffre fermé, rangé tel quel. Personne d'autre que son compte ne peut le reprendre.
    ['GET', /^\/api\/sauvegarde$/, (c) => ({ sauvegardes: base.sauvegardes(c.moi.id) })],
    ['PUT', /^\/api\/sauvegarde$/, (c) => {
      freinerCompte(`sauvegarde:${c.moi.id}`, 100, JOUR, { compte: c.moi.id });
      champs(c.corps, ['coffre', 'avant']);
      const r = base.garderCoffre(c.moi.id, JSON.stringify(coffre(c.corps.coffre)), c.corps.avant === null ? null : identifiant(c.corps.avant), placeMax);
      if (r.autre) throw new Refus(409, 'Un autre téléphone a sauvegardé entre-temps.');
      if (r.serveurPlein) { noter('place du serveur remplie'); throw new Refus(507, 'Le serveur n’a plus de place. Préviens la personne qui l’héberge.'); }
      return r;
    }, { corps: CORPS_SAUVEGARDE }],
    ['GET', /^\/api\/sauvegarde\/([^/]+)$/, (c) => { freinerCompte(`reprendre:${c.moi.id}`, 30, HEURE, { compte: c.moi.id }); return { coffre: JSON.parse(existe(base.sauvegarde(c.moi.id, identifiant(c.id)))) }; }],
    ['DELETE', /^\/api\/sauvegarde$/, (c) => { base.effacerSauvegardes(c.moi.id); return {}; }],
    ['GET', /^\/api\/photos\/([^/]+)$/, (c) => {
      const image = existe(base.photoVisible(c.moi.id, identifiant(c.id)));
      Object.assign(c.entetes, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-cache', ETag: `"${c.id}"`, 'Content-Disposition': 'inline; filename="photo.jpg"' });
      return Buffer.from(image);
    }],
  ];

  function adresseDe(req) {
    // Un proxy ajoute la vraie adresse à la fin de la liste. Le début, lui, est écrit par le visiteur : il peut mentir.
    const propre = (x) => String(x ?? '').split(',').at(-1).trim();
    const annoncee = enteteIp ? propre(req.headers[enteteIp.toLowerCase()]) : '';
    const ip = isIP(annoncee) ? annoncee : propre(req.socket.remoteAddress);
    if (!isIPv6(ip)) return ip;
    const simple = new URL(`http://[${ip.split('%')[0]}]`).hostname.slice(1, -1), v4 = simple.match(/^::ffff:([0-9a-f]+):([0-9a-f]+)$/);
    if (v4) return v4.slice(1).flatMap((x) => { const n = parseInt(x, 16); return [n >> 8, n & 255]; }).join('.'); // une IPv4 écrite en IPv6 reste la même adresse
    const [debut, fin] = simple.split('::').map((x) => (x ? x.split(':') : []));
    return [...debut, ...(fin ? Array(8 - debut.length - fin.length).fill('0') : []), ...(fin ?? [])].slice(0, 4).join(':'); // une box a tout un bloc IPv6 : on compte le bloc
  }
  async function lireTexte(req, max) {
    if (req.headers['content-encoding']) throw new Refus(415, 'Demande incorrecte.');
    if (Number(req.headers['content-length']) > max) throw new Refus(413, 'C’est trop lourd.', { fermer: true });
    const morceaux = [];
    let n = 0;
    for await (const m of req) { n += m.length; if (n > max) throw new Refus(413, 'C’est trop lourd.', { fermer: true }); morceaux.push(m); }
    try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(morceaux)); } catch { throw new Refus(400, 'Demande incorrecte.'); }
  }
  async function lireCorps(req, max) {
    const t = await lireTexte(req, max);
    try { return t ? JSON.parse(t) : {}; } catch { throw new Refus(400, 'Demande incorrecte.'); }
  }
  // Une action ne peut venir que de l'appli elle-même, jamais d'un autre site ouvert dans le navigateur.
  function verifierProvenance(req) {
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && !(req.method === 'GET' && site === 'none')) throw new Refus(403, 'Demande refusée.');
    if (req.method === 'GET') return;
    if (req.headers.origin !== origine) throw new Refus(403, 'Demande refusée.');
    if (!/^application\/json(;\s*charset=utf-8)?$/i.test(req.headers['content-type'] ?? '')) throw new Refus(415, 'Demande incorrecte.');
  }
  // Qui demande, et ce qu'on lui répondra en plus.
  function lireDemande(req, url) {
    const c = { req, ip: adresseDe(req), appareil: nomAppareil(req.headers['user-agent']), entetes: {}, biscuits: [], recherche: url.searchParams, jeton: null, moi: null, corps: null, id: null };
    c.effacer = () => effacer(c);
    freiner(`tout:${c.ip}`, 1500, 5 * MIN, { ip: c.ip });
    const jeton = lireCookie(req, COOKIE);
    if (/^[\w-]{43}$/.test(jeton)) { c.jeton = jeton; c.moi = base.compteDeSession(empreinte(jeton)); }
    return c;
  }
  const enPlus = (c) => ({ ...c.entetes, ...(c.biscuits.length && { 'Set-Cookie': c.biscuits }) });
  const sso = oidc && creerSso({ oidc, base, origine, noter, freiner, connecter, lireTexte, lireCorps, verifierProvenance, maintenant, signalSecret, creationAuto, comptesMax });
  async function repondreConnexion(req, res, url) {
    const c = lireDemande(req, url), r = await sso.traiter(req, c, url);
    if (typeof r === 'number') res.writeHead(r, API).end();
    else if (typeof r === 'string') res.writeHead(302, { ...API, ...enPlus(c), Location: r }).end();
    else res.writeHead(200, { ...API, 'Content-Type': 'application/json; charset=utf-8', ...enPlus(c) }).end(JSON.stringify(r));
  }
  async function repondreApi(req, res, url) {
    const c = lireDemande(req, url);
    verifierProvenance(req);
    const possibles = ROUTES.map((r) => [r, url.pathname.match(r[1])]).filter(([, m]) => m);
    if (!possibles.length) throw new Refus(404, 'Introuvable.');
    const [route, m] = possibles.find(([r]) => r[0] === req.method) ?? [];
    if (!route) throw new Refus(405, 'Demande refusée.', { fermer: true });
    const [, , action, { libre = false, corps = CORPS } = {}] = route;
    if (!libre && !c.moi) throw new Refus(401, 'Connecte-toi pour continuer.');
    if (c.moi) freinerCompte(`compte:${c.moi.id}:${req.method === 'GET'}`, req.method === 'GET' ? 900 : 200, 5 * MIN, { compte: c.moi.id });
    c.id = m[1] ?? null;
    if (req.method !== 'GET') {
      const gros = corps > CORPS;
      const qui = c.moi?.id, siens = envoisDe.get(qui) ?? 0;
      if (gros && (envois >= ENVOIS_EN_MEME_TEMPS || siens >= ENVOIS_PAR_COMPTE)) throw new Refus(503, 'Le serveur est occupé. Réessaie dans un instant.', { fermer: true });
      if (gros) { envois += 1; envoisDe.set(qui, siens + 1); }
      try { c.corps = await lireCorps(req, corps); } finally { if (gros) { envois -= 1; const n = envoisDe.get(qui) - 1; if (n) envoisDe.set(qui, n); else envoisDe.delete(qui); } }
      // La connexion a pu être fermée pendant l'envoi : on vérifie encore.
      if (c.moi) { c.moi = base.compteDeSession(empreinte(c.jeton)); if (!c.moi && !libre) throw new Refus(401, 'Connecte-toi pour continuer.'); }
    }
    const r = await action(c);
    const brut = Buffer.isBuffer(r);
    if (brut && req.headers['if-none-match'] === c.entetes.ETag) { res.writeHead(304, { ...API, ...enPlus(c) }).end(); return; } // l'accès vient d'être revérifié
    const contenu = brut ? r : Buffer.from(JSON.stringify(r));
    if (contenu.length > 100000) reserver(res, c.moi?.id, contenu.length);
    res.writeHead(200, { ...API, 'Content-Type': 'application/json; charset=utf-8', ...enPlus(c), 'Content-Length': contenu.length }).end(contenu);
  }
  async function servirFichier(req, res, url) {
    const f = fichiers.get(url.pathname);
    if (!['GET', 'HEAD'].includes(req.method)) throw new Refus(405, 'Demande refusée.', { fermer: true });
    if (!f) throw new Refus(404, 'Introuvable.');
    let plus = {};
    if (sso && f.type === TYPES['.html']) { // la reconnexion et la relecture du compte passent avant la page
      const c = lireDemande(req, url), ailleurs = await sso.ouverture(req, c);
      plus = enPlus(c);
      if (ailleurs) { res.writeHead(302, { ...COMMUNS, ...plus, 'Cache-Control': 'no-store', Location: ailleurs }).end(); return; }
    }
    const e = { ...COMMUNS, ...plus, 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, e).end(); return; }
    const compresse = f.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    const contenu = compresse ? f.gzip : f.contenu;
    res.writeHead(200, { ...e, 'Content-Length': contenu.length, ...(compresse && { 'Content-Encoding': 'gzip' }) }).end(req.method === 'HEAD' ? undefined : contenu);
  }
  const serveur = createServer({ maxHeaderSize: 8192, headersTimeout: 10000, requestTimeout: 60000, keepAliveTimeout: 5000, connectionsCheckingInterval: 5000 }, async (req, res) => {
    const fin = setTimeout(() => res.destroy(), dureeMax).unref(); // une réponse lue goutte à goutte ne garde pas sa place
    res.once('close', () => clearTimeout(fin));
    try {
      if (req.url === '/sante' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' }).end('ok'); return; } // pour Docker : ne dit rien de l'appli
      const machine = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, ''); // la vraie machine, pas un en-tête
      if (proxys.length && !proxys.includes(machine)) { if (limites.permettre(`note:reseau:${machine}`, 1, 15 * MIN)) noter('machine refusée', { ip: machine }); throw new Refus(403, 'Demande refusée.', { fermer: true }); }
      if (req.headers.host !== adresse.host || req.headersDistinct.host.length !== 1) throw new Refus(421, 'Adresse inconnue.', { fermer: true });
      const brut = req.url ?? '/';
      if (!brut.startsWith('/') || brut.startsWith('//') || brut.length > 500) throw new Refus(400, 'Demande incorrecte.');
      const url = new URL(origine + brut);
      if (sso && url.pathname.startsWith('/api/auth/')) await repondreConnexion(req, res, url);
      else if (url.pathname === '/api' || url.pathname.startsWith('/api/')) await repondreApi(req, res, url);
      else await servirFichier(req, res, url);
    } catch (e) {
      const refus = e instanceof Refus ? e : e instanceof Surcharge ? new Refus(503, 'Le serveur est occupé. Réessaie dans un instant.') : null;
      if (!refus && !req.destroyed) noter('erreur', { methode: req.method, message: e?.message, ou: e?.stack?.split('\n')[1]?.trim() });
      if (res.headersSent || res.destroyed) { res.destroy(); return; }
      const contenu = Buffer.from(JSON.stringify({ erreur: refus?.message ?? 'Le serveur a eu un problème. Réessaie.', ...(refus?.champ && { champ: refus.champ }) }));
      res.writeHead(refus?.code ?? 500, { ...API, 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': contenu.length, ...(refus?.code === 429 && { 'Retry-After': '60' }), ...((refus?.fermer || !req.complete) && { Connection: 'close' }) }).end(contenu);
    }
  });
  serveur.maxConnections = 300;
  serveur.setTimeout(Math.min(60000, dureeMax)); // plus rien ne passe depuis une minute : on coupe
  serveur.on('clientError', (e, s) => { if (s.writable) s.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); else s.destroy(); });
  return { serveur, base, limites, limitesComptes };
}
