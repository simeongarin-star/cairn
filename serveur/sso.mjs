// La connexion avec un compte partagé entre plusieurs sites. Remplace les mots de passe : ici, il n'y en a plus aucun.
import { nouveauJeton, empreinte, memeTexte } from './secrets.mjs';
import { Refus, champs, pseudo as lirePseudo, clePseudo } from './validation.mjs';

const MIN = 60, JOUR = 86400;
export const DUREE = 14 * JOUR; // pas plus : au-delà, le service de comptes ne prévient plus des déconnexions
// « __Host- » : le navigateur refuse qu'un site voisin pose ce cookie à notre place.
const COOKIES = { connexion: '__Host-connexion', auto: '__Host-auto', relu: '__Host-relu', connu: '__Host-connu', manuel: '__Host-manuel', message: '__Host-message' };
export const biscuit = (nom, valeur, duree, regle = 'Lax') => `${nom}=${valeur}; Path=/; Max-Age=${duree}; HttpOnly; Secure; SameSite=${regle}`;
export function lireCookie(req, nom) {
  const l = (req.headers.cookie ?? '').split(';').map((x) => x.trim()).filter((x) => x.startsWith(`${nom}=`));
  return l.length === 1 ? l[0].slice(nom.length + 1) : ''; // en double : on ne sait pas lequel est vrai
}
const lire = (req, nom) => lireCookie(req, COOKIES[nom]);
const poser = (c, nom, valeur, duree) => c.biscuits.push(biscuit(COOKIES[nom], valeur, duree));
const retirer = (c, nom) => poser(c, nom, '', 0);

// Page de retour après la connexion : seulement une adresse de l'appli.
export function retourPropre(valeur, origine) {
  const mauvais = (v) => typeof v !== 'string' || v.length > 400 || !/^\/(?!\/)[^\p{Cc}\\]*$/u.test(v);
  if (mauvais(valeur)) return '/';
  let url;
  try { url = new URL(valeur, origine); } catch { return '/'; }
  const chemin = url.pathname + url.search + url.hash; // revérifié : « /.//site.com » devient « //site.com »
  return url.origin !== origine || mauvais(chemin) || /^\/api(\/|$)/i.test(url.pathname) ? '/' : chemin;
}
// Une vraie ouverture de page, pas un script, un cadre ou un préchargement. Quand elle passe par app/sw.js, la destination devient
// « empty » : seul le service worker de l'appli peut envoyer ça, et il ne transmet que les vraies pages.
const vraieNavigation = ({ method, headers: h }) => method === 'GET' && h['sec-fetch-mode'] === 'navigate' && (h['sec-fetch-dest'] === 'document' || (h['sec-fetch-dest'] === 'empty' && h['sec-fetch-site'] === 'same-origin')) && !h['sec-purpose'] && !h.purpose && !h['x-purpose'];
const motif = (e) => [e?.name, e?.code].filter(Boolean).join(' ') || 'erreur'; // jamais le détail : il pourrait contenir un jeton

export function creerSso({ oidc, base, origine, noter, freiner, connecter, lireTexte, lireCorps, verifierProvenance, maintenant, signalSecret = '', creationAuto = false, comptesMax }) {
  // Le pseudo vient du compte partagé. Déjà pris ou impossible à écrire : on ajoute un numéro.
  function pseudoPour(nom, moi = null) {
    const permis = (x) => { try { return lirePseudo(x); } catch { return null; } };
    const socle = permis(nom.normalize('NFKC').split('@')[0].replace(/[^\p{L}0-9_.-]+/gu, '-').replace(/^[^\p{L}0-9]+/u, '').slice(0, 20)) ?? 'sportif';
    for (let i = 1; ; i += 1) {
      const essai = i === 1 ? socle : `${socle.slice(0, 15)}-${i}`, pris = base.compteParPseudo(clePseudo(essai));
      if (!pris || pris.id === moi) return essai;
    }
  }
  const renommer = (compte, nom) => { const p = pseudoPour(nom, compte.id); if (p !== compte.pseudo) base.changerPseudo(compte.id, p, clePseudo(p)); };

  async function partir(c, mode, retour) {
    const d = await oidc.preparer({ silencieux: mode !== 'clic' }), jeton = nouveauJeton();
    base.ouvrirConnexion(empreinte(jeton), { ...d, retour, mode, compte: mode === 'relecture' ? c.moi.id : null }, 10 * MIN * 1000);
    poser(c, 'connexion', jeton, 10 * MIN);
    poser(c, 'auto', '1', 30 * MIN); // posé avant de partir : jamais de boucle
    if (mode === 'relecture') poser(c, 'relu', '1', 10 * MIN);
    return d.url;
  }

  // À l'ouverture d'une page. Renvoie l'adresse où aller, ou null pour afficher la page.
  async function ouverture(req, c) {
    if (!vraieNavigation(req)) return null;
    if (c.moi) { // relire le compte s'il a changé, ou une fois par jour
      if (lire(req, 'relu') || (c.moi.a_relire < c.moi.lu_le && maintenant() - c.moi.lu_le < JOUR * 1000)) return null;
      try { return await partir(c, 'relecture', retourPropre(req.url, origine)); } catch (e) { // service en panne : on ne bloque personne
        noter('relecture impossible', { motif: motif(e) });
        base.sessionRelue(empreinte(c.jeton));
        return null;
      }
    }
    // Reconnexion sans clic : seulement si ce navigateur s'est déjà connecté ici, et une fois par demi-heure.
    if (!lire(req, 'connu') || lire(req, 'auto') || lire(req, 'manuel')) return null;
    try {
      freiner(`auto:${c.ip}`, 30, 15 * MIN, { ip: c.ip });
      return await partir(c, 'auto', retourPropre(req.url, origine));
    } catch (e) {
      noter('reconnexion impossible', { motif: motif(e) });
      poser(c, 'auto', '1', 30 * MIN);
      return null;
    }
  }

  async function connexion(req, c, url) {
    const retour = retourPropre(url.searchParams.get('retour'), origine);
    retirer(c, 'manuel');
    try { return await partir(c, 'clic', retour); } catch (e) {
      noter('service de comptes injoignable', { motif: motif(e) });
      poser(c, 'message', 'indisponible', MIN);
      return retour;
    }
  }

  async function retourDuService(req, c, url) {
    const cx = base.prendreConnexion(empreinte(lire(req, 'connexion'))); // lue et effacée d'un coup : ne sert qu'une fois
    retirer(c, 'connexion');
    if (!cx) return '/';
    const clic = cx.mode === 'clic', memeCompte = cx.mode === 'relecture' && c.moi?.id === cx.compte, session = c.jeton && empreinte(c.jeton);
    const finir = (message) => { if (clic && message) poser(c, 'message', message, MIN); return cx.retour; }; // sans clic, aucun message
    if (url.searchParams.get('state') !== cx.state) return finir('echec');
    if (url.searchParams.has('error')) { // personne n'est connecté là-bas
      if (memeCompte) base.sessionRelue(session);
      return finir(url.searchParams.get('error') === 'access_denied' ? 'refuse' : 'echec');
    }
    let infos;
    try { infos = await oidc.terminer(url.search, cx); } catch (e) {
      noter('connexion refusée', { ip: c.ip, motif: motif(e) });
      if (memeCompte) base.sessionRelue(session);
      return finir('echec');
    }
    const compte = base.compteParSub(infos.sub);
    if (cx.mode === 'relecture') {
      if (!memeCompte || compte?.id !== cx.compte) { if (memeCompte) base.sessionRelue(session); return finir(); } // une autre personne : jamais de bascule
      if (!infos.emailVerifie || !infos.acces) { base.fermerToutes(compte.id); noter('accès retiré', { compte: compte.id }); return finir(); }
      renommer(compte, infos.nom);
      base.sessionRelue(session);
      return finir();
    }
    if (!infos.emailVerifie) return finir('email');
    if (!infos.acces || compte?.bloque) return finir('refuse');
    let id = compte?.id;
    if (compte) renommer(compte, infos.nom);
    else {
      if (!clic && !creationAuto) return finir(); // la première fois, il faut cliquer
      if (base.nombreComptes() >= comptesMax) return finir('plein');
      const p = pseudoPour(infos.nom);
      id = base.creerCompteSub({ sub: infos.sub, pseudo: p, cle: clePseudo(p) });
      noter('inscription', { compte: id });
    }
    connecter(c, id);
    poser(c, 'connu', '1', 400 * JOUR);
    noter('connexion', { compte: id });
    return finir('ok');
  }

  // Les deux appels du service de comptes : de serveur à serveur, sans cookie ni Origin.
  async function deconnexionAilleurs(req) {
    if (!/^application\/x-www-form-urlencoded(;|$)/i.test(req.headers['content-type'] ?? '')) throw new Refus(400, 'Demande incorrecte.');
    const jetons = new URLSearchParams(await lireTexte(req, 20000)).getAll('logout_token');
    let sub;
    try { sub = await oidc.verifierDeconnexion(jetons.length === 1 ? jetons[0] : null, base.jtiNouveau); } catch (e) {
      noter('déconnexion à distance refusée', { motif: motif(e) });
      throw new Refus(400, 'Demande incorrecte.');
    }
    const compte = base.compteParSub(sub);
    noter('déconnexion à distance', { fermees: compte ? base.fermerToutes(compte.id) : 0 });
    return 200;
  }
  async function compteModifie(req) {
    if (!signalSecret || !memeTexte(req.headers['x-thibaud-signal'] ?? '', signalSecret)) { noter('signal refusé'); throw new Refus(403, 'Demande refusée.', { fermer: true }); } // avant de lire le corps
    let corps = null;
    try { corps = JSON.parse(await lireTexte(req, 2000)); } catch (e) { if (e instanceof Refus) throw e; }
    if (corps?.type !== 'compte-modifie' || typeof corps.sub !== 'string' || !corps.sub || corps.sub.length > 255) throw new Refus(400, 'Demande incorrecte.');
    base.marquerARelire(corps.sub); // on ne croit rien du contenu : on note seulement « à relire »
    return 204; // même réponse si le compte n'existe pas
  }
  async function deconnexion(req, c) {
    verifierProvenance(req);
    champs(await lireCorps(req, 100), []);
    if (c.moi) base.fermerToutes(c.moi.id);
    c.effacer();
    poser(c, 'manuel', '1', 400 * JOUR); // sinon la page suivante reconnecterait
    return { redirection: await oidc.adresseDeconnexion().catch(() => '/') };
  }

  // [méthode, essais par quart d'heure, action]. Une action renvoie une adresse, un code ou un objet.
  const ROUTES = {
    login: ['GET', 20, connexion], callback: ['GET', 60, retourDuService], logout: ['POST', 30, deconnexion],
    'backchannel-logout': ['POST', 120, deconnexionAilleurs], 'compte-modifie': ['POST', 120, compteModifie],
  };
  async function traiter(req, c, url) {
    const nom = url.pathname.slice('/api/auth/'.length);
    if (!Object.hasOwn(ROUTES, nom)) throw new Refus(404, 'Introuvable.');
    const [methode, max, action] = ROUTES[nom];
    if (req.method !== methode) throw new Refus(405, 'Demande refusée.', { fermer: true });
    try { freiner(`${nom}:${c.ip}`, max, 15 * MIN, { ip: c.ip }); } catch (e) {
      if (methode !== 'GET') throw e;
      poser(c, 'message', 'trop', MIN);
      return '/';
    }
    return action(req, c, url);
  }
  // Le message de la dernière connexion, montré une seule fois.
  function message(req, c) {
    const m = lire(req, 'message');
    if (m) retirer(c, 'message');
    return /^[a-z]{2,20}$/.test(m) ? m : null;
  }
  const oublier = (c) => { c.effacer(); poser(c, 'manuel', '1', 400 * JOUR); retirer(c, 'connu'); };
  return { ouverture, traiter, message, oublier, adresseCompte: oidc.adresseCompte };
}
