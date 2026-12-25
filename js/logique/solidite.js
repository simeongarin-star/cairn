// Un mot de passe facile à deviner ? La même règle pour les comptes (serveur/secrets.mjs) et pour les sauvegardes fermées.
// Mots et suites de touches que tout le monde essaie en premier. Ils ne comptent pas dans la solidité d'un mot de passe.
const FACILES = ('motdepasse password azertyuiop qwertyuiop azerty qwerty qsdfghjklm asdfghjkl wxcvbn zxcvbnm abcdefghijklmnopqrstuvwxyz abcdef iloveyou jetaime bonjour soleil football basketball michaeljordan lebronjames '
  + 'princesse doudou loulou chouchou marseille paris saintgermain olympique pokemon minecraft fortnite administrateur admin cairn').split(' ').sort((a, b) => b.length - a.length);
const seRepete = (t) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].some((k) => k * 2 <= t.length && t === t.slice(0, k).repeat(Math.ceil(t.length / k)).slice(0, t.length));
export function tropFacile(mdp, pseudo) {
  const simple = mdp.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  let reste = simple.replace(/[^\p{L}]/gu, '');
  const lettres = reste;
  for (const mot of [pseudo?.normalize('NFKD').replace(/[^\p{L}]/gu, '').toLowerCase(), ...FACILES]) if (mot?.length > 2) reste = reste.replaceAll(mot, '');
  const varie = reste === lettres && new Set(simple).size >= 9 && !/0123|1234|9876/.test(simple); // tiré au hasard, avec surtout des chiffres
  return seRepete(simple) || new Set(simple).size < 5 || (new Set(reste).size < 4 && !varie);
}
