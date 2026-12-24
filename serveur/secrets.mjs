// Mots de passe et codes secrets. Tout vient de node:crypto : aucune formule maison.
import { argon2, randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const hacher = promisify(argon2);
const REGLAGE = { memory: 32768, passes: 3, parallelism: 1, tagLength: 32 }; // au-dessus du minimum conseillé par l'OWASP
const EN_MEME_TEMPS = 2, FILE_MAX = 30; // chaque calcul prend 32 Mo : on protège la mémoire du Raspberry
let actifs = 0;
const file = [];
export class Surcharge extends Error {}

async function aTour(action) {
  if (actifs >= EN_MEME_TEMPS) {
    if (file.length >= FILE_MAX) throw new Surcharge();
    await new Promise((ok) => { file.push(ok); });
  } else actifs += 1;
  try { return await action(); } finally { const suivant = file.shift(); if (suivant) suivant(); else actifs -= 1; }
}
const calculer = (texte, sel, r) => aTour(() => hacher('argon2id', { message: Buffer.from(texte.normalize('NFKC')), nonce: sel, memory: r.memory, passes: r.passes, parallelism: r.parallelism, tagLength: r.tagLength }));

export async function cacherMotDePasse(texte) {
  const sel = randomBytes(16);
  return ['argon2id', REGLAGE.memory, REGLAGE.passes, REGLAGE.parallelism, sel.toString('base64url'), (await calculer(texte, sel, REGLAGE)).toString('base64url')].join('$');
}
// Un faux mot de passe caché : quand le pseudo n'existe pas, on fait le même calcul pour ne pas le révéler par le temps de réponse.
const LEURRE = await cacherMotDePasse(randomBytes(32).toString('hex'));
export async function verifierMotDePasse(texte, cache) {
  const [, memory, passes, parallelism, sel, attendu] = (cache ?? LEURRE).split('$');
  const voulu = Buffer.from(attendu, 'base64url');
  const lu = await calculer(texte, Buffer.from(sel, 'base64url'), { memory: +memory, passes: +passes, parallelism: +parallelism, tagLength: voulu.length });
  return timingSafeEqual(lu, voulu) && cache !== null && cache !== undefined;
}

export const nouveauJeton = () => randomBytes(32).toString('base64url');
export const empreinte = (texte) => createHash('sha256').update(texte).digest('hex'); // suffisant pour des secrets tirés au hasard, jamais pour un mot de passe
export const memeTexte = (a, b) => timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());

const LETTRES = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'; // sans I, L, O, U, 0 et 1, qui se confondent
export const codeAuHasard = (longueur) => Array.from({ length: longueur }, () => LETTRES[randomInt(LETTRES.length)]).join('');
export const nettoyerCode = (x) => String(x).toUpperCase().replace(/[^A-Z0-9]/g, '');

const COURANTS = new Set(('1234567890 0123456789 9876543210 azertyuiop qwertyuiop motdepasse motdepasse1 motdepasse123 password12 password123 password1234 azerty1234 azerty12345 azerty123456 '
  + 'qwerty12345 qwerty123456 iloveyou12 jetaime123 bonjour123 bonjour1234 soleil1234 football123 basketball basketball1 basketball23 michaeljordan lebronjames princesse123 doudou1234 loulou1234 '
  + 'chouchou123 marseille13 parissaintgermain olympique13 pokemon1234 minecraft123 fortnite123 1q2w3e4r5t 1qaz2wsx3edc abcdefghij abcd123456 aaaaaaaaaa 1111111111 0000000000 123456789a a123456789 administrateur').split(' '));

export async function defautMotDePasse(mdp, pseudo, { verifierFuites = false } = {}) {
  const n = [...mdp].length, simple = mdp.toLowerCase();
  if (n < 10) return 'Ton mot de passe doit faire au moins 10 caractères.';
  if (n > 128) return 'Ton mot de passe est trop long (128 caractères au maximum).';
  if (COURANTS.has(simple) || new Set(simple).size < 4 || (pseudo && simple.includes(pseudo.toLowerCase()) && n < pseudo.length + 8) || simple.includes('cairn') && n < 13) return 'Ce mot de passe est trop facile à deviner. Essaie 3 ou 4 mots au hasard.';
  if (verifierFuites) {
    // Service gratuit Have I Been Pwned : on envoie 5 caractères d'une empreinte, jamais le mot de passe.
    try {
      const e = createHash('sha1').update(mdp).digest('hex').toUpperCase();
      const r = await fetch(`https://api.pwnedpasswords.com/range/${e.slice(0, 5)}`, { signal: AbortSignal.timeout(2500), headers: { 'Add-Padding': 'true' }, redirect: 'error' });
      if (r.ok && (await r.text()).split('\r\n').some((l) => l.startsWith(`${e.slice(5)}:`) && !l.endsWith(':0'))) return 'Ce mot de passe a déjà fuité sur Internet. Choisis-en un autre.';
    } catch { /* service indisponible : les autres règles suffisent */ }
  }
  return null;
}
