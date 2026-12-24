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

// Mots et suites de touches que tout le monde essaie en premier. Ils ne comptent pas dans la solidité d'un mot de passe.
const FACILES = ('motdepasse password azertyuiop qwertyuiop azerty qwerty qsdfghjklm asdfghjkl wxcvbn zxcvbnm abcdefghijklmnopqrstuvwxyz abcdef iloveyou jetaime bonjour soleil football basketball michaeljordan lebronjames '
  + 'princesse doudou loulou chouchou marseille paris saintgermain olympique pokemon minecraft fortnite administrateur admin cairn').split(' ').sort((a, b) => b.length - a.length);
export const LONGUEUR_MIN = 15; // règle du NIST (SP 800-63B-4) quand le mot de passe est la seule protection
const seRepete = (t) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some((k) => k * 2 <= t.length && t === t.slice(0, k).repeat(Math.ceil(t.length / k)).slice(0, t.length));
function tropFacile(mdp, pseudo) {
  const simple = mdp.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  let reste = simple.replace(/[^\p{L}]/gu, '');
  const lettres = reste;
  for (const mot of [pseudo?.normalize('NFKD').replace(/[^\p{L}]/gu, '').toLowerCase(), ...FACILES]) if (mot?.length > 2) reste = reste.replaceAll(mot, '');
  const varie = reste === lettres && new Set(simple).size >= 9 && !/0123|1234|9876/.test(simple); // tiré au hasard, avec surtout des chiffres
  return seRepete(simple) || new Set(simple).size < 5 || (new Set(reste).size < 4 && !varie);
}

export async function defautMotDePasse(mdp, pseudo, { verifierFuites = false } = {}) {
  const n = [...mdp].length;
  if (n < LONGUEUR_MIN) return `Ton mot de passe doit faire au moins ${LONGUEUR_MIN} caractères. Le plus simple : 3 ou 4 mots au hasard.`;
  if (n > 128) return 'Ton mot de passe est trop long (128 caractères au maximum).';
  if (tropFacile(mdp, pseudo)) return 'Ce mot de passe est trop facile à deviner. Essaie 3 ou 4 mots au hasard.';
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
