// Un petit réseau de neurones calculé dans le téléphone, sans bibliothèque et sans internet.
// Le plan (json) liste les couches dans l'ordre ; les poids (bin) sont des entiers sur 8 bits, un multiplicateur par canal.
export function preparerModele(plan, octets) {
  return { ...plan, couches: plan.couches.map((c) => {
    if (c.op !== 'conv') return c;
    const entiers = new Int8Array(octets, c.poids, c.sortie * (c.entree / c.groupes) * c.k * c.k), echelles = new Float32Array(octets, c.echelles, c.sortie), par = entiers.length / c.sortie, w = new Float32Array(entiers.length);
    for (let o = 0; o < c.sortie; o += 1) for (let i = 0, e = echelles[o]; i < par; i += 1) w[o * par + i] = entiers[o * par + i] * e;
    return { ...c, w, b: new Float32Array(octets, c.biais, c.sortie) };
  }) };
}
function activer(t, acte) {
  if (acte === 'relu') for (let i = 0; i < t.length; i += 1) { if (t[i] < 0) t[i] = 0; }
  else if (acte === 'hswish') for (let i = 0; i < t.length; i += 1) { const v = t[i]; t[i] = v <= -3 ? 0 : v >= 3 ? v : v * (v + 3) / 6; }
  else if (acte === 'hsig') for (let i = 0; i < t.length; i += 1) { const v = t[i]; t[i] = v <= -3 ? 0 : v >= 3 ? 1 : (v + 3) / 6; }
}
// Convolution 1 × 1 : la plus lourde. On mélange quatre canaux à la fois, ça va bien plus vite.
function melanger({ entree, sortie, w, b }, { t: x, n }) {
  const y = new Float32Array(sortie * n), reste = entree - (entree % 4);
  for (let o = 0; o < sortie; o += 1) {
    const l = y.subarray(o * n, o * n + n), d = o * entree;
    l.fill(b[o]);
    let i = 0;
    for (; i < reste; i += 4) { const a = w[d + i], c = w[d + i + 1], e = w[d + i + 2], f = w[d + i + 3], p = i * n, q = p + n, r = q + n, s = r + n; for (let k = 0; k < n; k += 1) l[k] += a * x[p + k] + c * x[q + k] + e * x[r + k] + f * x[s + k]; }
    for (; i < entree; i += 1) { const a = w[d + i], p = i * n; for (let k = 0; k < n; k += 1) l[k] += a * x[p + k]; }
  }
  return y;
}
function convoluer(c, { t: x, l, n }) {
  const { k, pas, groupes, entree, sortie, w, b } = c, bord = (k - 1) >> 1, h = n / l, L = Math.floor((l + 2 * bord - k) / pas) + 1, H = Math.floor((h + 2 * bord - k) / pas) + 1, y = new Float32Array(sortie * L * H), parGroupe = entree / groupes;
  for (let o = 0; o < sortie; o += 1) {
    const base = o * L * H, g = Math.floor(o / (sortie / groupes)) * parGroupe;
    y.fill(b[o], base, base + L * H);
    for (let i = 0; i < parGroupe; i += 1) for (let ky = 0; ky < k; ky += 1) for (let kx = 0; kx < k; kx += 1) {
      const p = w[((o * parGroupe + i) * k + ky) * k + kx], canal = (g + i) * n;
      const x0 = Math.max(0, Math.ceil((bord - kx) / pas)), x1 = Math.min(L, Math.floor((l - 1 + bord - kx) / pas) + 1);
      for (let Y = 0; Y < H; Y += 1) {
        const sy = Y * pas + ky - bord;
        if (sy < 0 || sy >= h) continue;
        const src = canal + sy * l + kx - bord, dst = base + Y * L;
        for (let X = x0; X < x1; X += 1) y[dst + X] += p * x[src + X * pas];
      }
    }
  }
  return { t: y, l: L, n: L * H };
}
const moyennes = ({ t, n }, canaux) => { const y = new Float32Array(canaux); for (let c = 0; c < canaux; c += 1) { let s = 0; for (let k = 0; k < n; k += 1) s += t[c * n + k]; y[c] = s / n; } return y; };
// pixels : rouge, vert, bleu de 0 à 1, un canal après l'autre. Renvoie une probabilité par classe.
export function calculer(modele, pixels) {
  const { taille, couches } = modele, piles = [];
  const n = taille * taille, [moyenne, ecart] = modele.norme, x = new Float32Array(3 * n);
  for (let i = 0; i < 3; i += 1) for (let k = i * n; k < (i + 1) * n; k += 1) x[k] = (pixels[k] - moyenne[i]) / ecart[i];
  let v = { t: x, l: taille, n: taille * taille }, canaux = 3;
  for (const c of couches) {
    if (c.op === 'conv') { v = c.k === 1 && c.pas === 1 && c.groupes === 1 ? { t: melanger(c, v), l: v.l, n: v.n } : convoluer(c, v); canaux = c.sortie; activer(v.t, c.acte); }
    else if (c.op === 'garder') piles.push(v);
    else if (c.op === 'resumer') { piles.push(v); v = { t: moyennes(v, canaux), l: 1, n: 1 }; }
    else if (c.op === 'ajouter') { const a = piles.pop().t; for (let i = 0; i < a.length; i += 1) v.t[i] += a[i]; }
    else if (c.op === 'doser') { const p = piles.pop(), f = v.t; for (let o = 0; o < canaux; o += 1) for (let k = 0; k < p.n; k += 1) p.t[o * p.n + k] *= f[o]; v = p; }
    else if (c.op === 'moyenne') v = { t: moyennes(v, canaux), l: 1, n: 1 };
  }
  let max = -Infinity, somme = 0;
  for (const x of v.t) if (x > max) max = x;
  const p = Float32Array.from(v.t, (x) => Math.exp((x - max) / (modele.temperature ?? 1)));
  for (const x of p) somme += x;
  return p.map((x) => x / somme);
}
