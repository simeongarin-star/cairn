// Compteurs d'essais, gardés en mémoire. Au-delà de la limite, il faut attendre.
export class Limites {
  #cases = new Map();
  constructor(maintenant = () => Date.now()) { this.maintenant = maintenant; }
  // Renvoie true si l'action est permise, et la compte.
  permettre(cle, maximum, secondes, poids = 1) {
    const t = this.maintenant();
    let c = this.#cases.get(cle);
    if (!c || c.fin <= t) { c = { n: 0, fin: t + secondes * 1000 }; this.#cases.delete(cle); this.#cases.set(cle, c); }
    if (this.#cases.size > 20000) this.#menage(t);
    if (c.n + poids > maximum) return false;
    c.n += poids;
    return true;
  }
  oublier(cle) { this.#cases.delete(cle); }
  #menage(t) {
    for (const [k, c] of this.#cases) if (c.fin <= t) this.#cases.delete(k);
    for (const k of this.#cases.keys()) { if (this.#cases.size <= 15000) break; this.#cases.delete(k); }
  }
}
