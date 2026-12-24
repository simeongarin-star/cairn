// Le dialogue avec le service de comptes (OpenID Connect : code, PKCE, state et nonce).
// Toutes les vérifications de signature viennent d'openid-client et de jose, jamais d'une formule maison.
import * as client from 'openid-client';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const EVENEMENT = 'http://schemas.openid.net/event/backchannel-logout';
const AGE_MAX = 300, DECALAGE = 60; // secondes
const texte = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const court = (v) => typeof v === 'string' && v.length > 0 && v.length <= 255;

export function ouvrirOidc({ emetteur, clientId, clientSecret, origine, groupeAcces = '' }) {
  const service = new URL(emetteur), local = ['localhost', '127.0.0.1'].includes(service.hostname) && new URL(origine).protocol === 'http:';
  if (service.protocol !== 'https:' && !local) throw new Error('OIDC_ISSUER doit être en https.');
  if (!clientId || !clientSecret) throw new Error('Il faut OIDC_CLIENT_ID et OIDC_CLIENT_SECRET.');
  const RETOUR = `${origine}/api/auth/callback`; // déclarée au caractère près chez le service de comptes

  let promesse = null, cles = null;
  function configuration() {
    promesse ??= client.discovery(service, clientId, { id_token_signed_response_alg: 'RS256' }, client.ClientSecretPost(clientSecret), {
      timeout: 10, execute: [client.enableNonRepudiationChecks, ...(local ? [client.allowInsecureRequests] : [])], // vérifie aussi la signature du jeton
    }).then((conf) => {
      const m = conf.serverMetadata();
      if (m.issuer !== emetteur) throw new Error('émetteur différent de OIDC_ISSUER');
      for (const nom of ['authorization_endpoint', 'token_endpoint', 'userinfo_endpoint', 'jwks_uri', 'end_session_endpoint']) if (new URL(m[nom]).origin !== service.origin) throw new Error(`${nom} est sur un autre site`);
      return conf;
    }).catch((e) => { promesse = null; throw e; }); // on réessaiera à la prochaine demande
    return promesse;
  }

  return {
    adresseCompte: `${service.origin}/if/user/#/settings`,
    // Prépare le départ. « silencieux » : le service répond tout de suite, sans rien afficher.
    async preparer({ silencieux }) {
      if (silencieux) promesse = null; // sans clic, on vérifie d'abord que le service répond : sinon l'appli s'ouvrirait sur une page d'erreur
      const conf = await configuration(), state = client.randomState(), nonce = client.randomNonce(), verifier = client.randomPKCECodeVerifier();
      const url = client.buildAuthorizationUrl(conf, {
        response_type: 'code', redirect_uri: RETOUR, scope: 'openid email profile', state, nonce,
        code_challenge: await client.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256', ...(silencieux && { prompt: 'none' }),
      });
      return { url: url.href, state, nonce, verifier };
    },
    // Échange le code, vérifie le jeton (signature, émetteur, destinataire, date, nonce), lit le profil, puis oublie les jetons.
    async terminer(recherche, { state, nonce, verifier }) {
      const conf = await configuration(), retour = new URL(RETOUR);
      retour.search = recherche;
      const jetons = await client.authorizationCodeGrant(conf, retour, { expectedState: state, expectedNonce: nonce, pkceCodeVerifier: verifier, idTokenExpected: true });
      const { sub } = jetons.claims();
      if (!court(sub)) throw new Error('sub inattendu');
      const infos = await client.fetchUserInfo(conf, jetons.access_token, sub); // refusé si le profil parle de quelqu'un d'autre
      // L'e-mail sert seulement à savoir s'il est vérifié. Il n'est ni rendu, ni gardé.
      return { sub, nom: texte(infos.preferred_username, 80) || texte(infos.name, 80), emailVerifie: Boolean(texte(infos.email, 254)) && infos.email_verified === true, acces: !groupeAcces || (Array.isArray(infos.groups) && infos.groups.includes(groupeAcces)) };
    },
    async adresseDeconnexion() {
      const url = new URL((await configuration()).serverMetadata().end_session_endpoint);
      url.search = ''; url.hash = '';
      return url.href;
    },
    // Quelqu'un s'est déconnecté ailleurs : le service envoie un jeton signé. Renvoie le sub à déconnecter, ou une erreur.
    async verifierDeconnexion(jeton, jtiNouveau) {
      if (typeof jeton !== 'string' || !jeton || jeton.length > 16384) throw new Error('jeton absent');
      cles ??= createRemoteJWKSet(new URL((await configuration()).serverMetadata().jwks_uri), { timeoutDuration: 10000 });
      const { payload: p } = await jwtVerify(jeton, cles, { issuer: emetteur, audience: clientId, algorithms: ['RS256'], typ: 'logout+jwt', maxTokenAge: AGE_MAX, clockTolerance: DECALAGE, requiredClaims: ['iat', 'jti', 'events', 'sub'] });
      const evenement = p.events?.[EVENEMENT];
      if (!evenement || typeof evenement !== 'object') throw new Error('événement absent');
      if (p.nonce !== undefined) throw new Error('nonce interdit');
      if (!court(p.sub) || !court(p.jti)) throw new Error('jeton incomplet');
      if (!jtiNouveau(p.jti, (p.iat + AGE_MAX + DECALAGE) * 1000)) throw new Error('jeton déjà utilisé');
      return p.sub;
    },
  };
}
