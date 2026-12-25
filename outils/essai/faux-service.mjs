// Un faux service de comptes, pour les tests et les essais sur le PC. Jamais en ligne : il connecte tout le monde sans mot de passe.
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';

export async function fauxService({ clientId, clientSecret, port = 0, origine = '' }) {
  const { publicKey, privateKey } = await generateKeyPair('RS256'), autre = (await generateKeyPair('RS256')).privateKey;
  const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' };
  const codes = new Map(), acces = new Map(), etat = { compte: null, idToken: {}, autreCle: false, panne: false, decouverte: {} };
  let emetteur = '';
  const secondes = () => Math.floor(Date.now() / 1000);
  const signer = (charge, entete, mauvaiseCle) => new SignJWT(charge).setProtectedHeader({ alg: 'RS256', kid: 'k1', ...entete }).sign(mauvaiseCle ? autre : privateKey);
  const serveur = createServer(async (req, res) => {
    const url = new URL(req.url, emetteur), abs = (x) => new URL(x, emetteur).href;
    const json = (code, corps) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(corps));
    if (etat.panne) return json(503, {});
    if (url.pathname.endsWith('/.well-known/openid-configuration')) return json(200, { issuer: emetteur, authorization_endpoint: abs('/authorize'), token_endpoint: abs('/token'), userinfo_endpoint: abs('/userinfo'), jwks_uri: abs('/jwks'), end_session_endpoint: abs('/end-session'), response_types_supported: ['code'], id_token_signing_alg_values_supported: ['RS256'], code_challenge_methods_supported: ['S256'], ...etat.decouverte });
    if (url.pathname === '/jwks') return json(200, { keys: [jwk] });
    if (url.pathname === '/authorize') {
      const p = url.searchParams, retour = new URL(p.get('redirect_uri'));
      retour.searchParams.set('state', p.get('state'));
      if (!etat.compte && p.get('prompt') !== 'none' && etat.parDefaut) etat.compte = etat.parDefaut; // essai à la main : le clic suffit
      if (etat.compte) { const code = randomUUID(); codes.set(code, { compte: etat.compte, nonce: p.get('nonce'), defi: p.get('code_challenge') }); retour.searchParams.set('code', code); } else retour.searchParams.set('error', 'login_required');
      return res.writeHead(302, { Location: retour.href }).end();
    }
    if (url.pathname === '/token') {
      let corps = '';
      for await (const m of req) corps += m;
      const f = new URLSearchParams(corps), vu = codes.get(f.get('code'));
      codes.delete(f.get('code'));
      if (f.get('client_id') !== clientId || f.get('client_secret') !== clientSecret) return json(401, { error: 'invalid_client' });
      if (vu?.defi !== createHash('sha256').update(f.get('code_verifier') ?? '').digest('base64url')) return json(400, { error: 'invalid_grant' });
      const jeton = randomUUID(), s = secondes();
      acces.set(jeton, vu.compte);
      return json(200, { access_token: jeton, token_type: 'Bearer', expires_in: 300, id_token: await signer({ iss: emetteur, aud: clientId, sub: vu.compte.sub, nonce: vu.nonce, iat: s, exp: s + 300, ...etat.idToken }, {}, etat.autreCle) });
    }
    if (url.pathname === '/userinfo') { const c = acces.get((req.headers.authorization ?? '').replace('Bearer ', '')); return c ? json(200, c) : json(401, { error: 'invalid_token' }); }
    if (url.pathname === '/end-session') { etat.compte = null; return etat.apres ? res.writeHead(302, { Location: etat.apres }).end() : res.writeHead(200).end('ok'); }
    return json(404, {});
  });
  await new Promise((ok) => { serveur.listen(port, 'localhost', ok); });
  emetteur = `${origine || `http://localhost:${serveur.address().port}`}/application/o/cairn/`;
  // Le jeton envoyé quand quelqu'un se déconnecte ailleurs. « change » : les champs à fausser (undefined = retiré).
  function jetonDeconnexion(sub, change = {}, { entete = {}, mauvaiseCle = false, hs256 = false } = {}) {
    const s = secondes(), charge = JSON.parse(JSON.stringify({ iss: emetteur, aud: clientId, sub, iat: s, exp: s + 300, jti: randomUUID(), events: { 'http://schemas.openid.net/event/backchannel-logout': {} }, ...change }));
    if (hs256) return new SignJWT(charge).setProtectedHeader({ alg: 'HS256', typ: 'logout+jwt' }).sign(new TextEncoder().encode(clientSecret.padEnd(32, 'x')));
    return signer(charge, { typ: 'logout+jwt', ...entete }, mauvaiseCle);
  }
  return { emetteur, etat, jetonDeconnexion, fermer: () => { serveur.closeAllConnections(); serveur.close(); } };
}
