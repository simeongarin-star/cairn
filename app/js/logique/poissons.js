// Ce que Cairn dit après avoir regardé une photo. Mieux vaut avouer qu'il ne sait pas que donner un faux nom.
const SUR = 0.75, POSSIBLE = 0.12, MINIMUM = 0.4;
export function avisPhoto(scores) {
  const [premier, p] = scores[0], choix = scores.filter(([id, x]) => id !== 'autre' && x >= POSSIBLE).slice(0, 3);
  if (premier === 'autre' || p < MINIMUM) return { titre: 'Je ne suis pas sûr', conseil: 'Rapproche-toi, de côté, en pleine lumière.', choix: premier === 'autre' && p > 0.6 ? [] : choix.map(([id]) => ({ id, sur: 'Une idée, à vérifier' })) };
  return { titre: p >= SUR ? 'C’est sûrement' : 'Ça ressemble à', conseil: null, choix: choix.map(([id, x], i) => ({ id, sur: i === 0 && x >= SUR ? 'Vérifie quand même' : i === 0 ? 'Le plus probable' : 'Possible aussi' })) };
}
