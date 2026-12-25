// Les nœuds, dessinés point par point. Un fil est une suite de points [x, y, z] ; z dit ce qui passe devant (positif) ou derrière.
// Tout est calculé ici, rien n'est copié d'un livre ou d'un site. L'écran ne fait que dessiner.
const TAU = Math.PI * 2;
// Un enroulement autour d'un fil horizontal posé en y = axe. phase et tours en nombres de tours ; sens -1 : passe d'abord derrière.
export function helice(axe, x0, x1, { tours, phase = 0, ry = 20, rz = 14, sens = 1 }) {
  const n = Math.round(tours * 12);
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = (phase + tours * t) * TAU; return [x0 + (x1 - x0) * t, axe + ry * Math.cos(a), sens * rz * Math.sin(a)]; });
}
const tourne = (pts) => pts.map(([x, y, z]) => [y, x, z]); // le même, autour d'un fil vertical
export const rond = (x, y, r) => Array.from({ length: 25 }, (_, i) => [x + r * Math.cos((i / 24) * TAU), y + r * Math.sin((i / 24) * TAU), 0]);
const miroir = (pts, cx, cy) => pts.map(([x, y, z]) => [2 * cx - x, 2 * cy - y, z]);

// Une courbe douce qui passe par tous les points (Catmull-Rom). bornes[i] : où tombe le point i dans la courbe.
export function lisser(points, pas = 4) {
  const l = [], bornes = [];
  for (let i = 0; i < points.length; i += 1) {
    bornes.push(l.length);
    if (i === points.length - 1) { l.push(points[i]); break; }
    const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / pas));
    for (let k = 0; k < n; k += 1) { const t = k / n; l.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); }
  }
  return { courbe: l, bornes };
}
// Deux brins côte à côte, réunis au bout : un fil plié en deux.
export function doubler(courbe, ecart = 4.5) {
  const cote = (s) => courbe.map((p, i) => { const a = courbe[Math.max(0, i - 1)], b = courbe[Math.min(courbe.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (s * ecart * (b[1] - a[1])) / n, p[1] + (s * ecart * (b[0] - a[0])) / n, p[2]]; });
  const p = courbe.at(-1), q = courbe.at(-2) ?? p, sens = Math.atan2(p[1] - q[1], p[0] - q[0]);
  return [...cote(1), ...[1, 2, 3].map((k) => { const a = sens + (TAU / 4) * (1 - k / 2); return [p[0] + ecart * Math.cos(a), p[1] + ecart * Math.sin(a), p[2]]; }), ...cote(-1).reverse()]; // le bout est arrondi
}
// Un fil coupé en morceaux de même profondeur, du plus loin au plus près. ordre : à profondeur égale, le dernier fil passe devant.
export function morceaux(fils, epaisseur = 5) {
  const l = [];
  fils.forEach((f, ordre) => {
    const c = f.courbe;
    for (let i = 0; i < c.length - 1;) { const niveau = Math.round((c[i][2] + c[i + 1][2]) / 2 / epaisseur); let j = i + 1; while (j < c.length - 1 && Math.round((c[j][2] + c[j + 1][2]) / 2 / epaisseur) === niveau) j += 1; l.push({ fil: f, ordre, niveau, points: c.slice(i, j + 1) }); i = j; }
  });
  return l.sort((a, b) => a.niveau - b.niveau || a.ordre - b.ordre);
}
// Les croisements d'une scène, avec la différence de profondeur. Pour vérifier qu'aucun n'est ambigu.
export function croisements(fils) {
  const s = fils.flatMap((f, k) => f.courbe.slice(1).map((b, i) => ({ k, i, a: f.courbe[i], b }))), l = [];
  for (let u = 0; u < s.length; u += 1) for (let v = u + 1; v < s.length; v += 1) {
    const { a, b } = s[u], { a: c, b: d } = s[v];
    if (s[u].k === s[v].k && s[v].i - s[u].i < 8) continue; // un même brin qui tourne serré, pas un croisement
    const det = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(det) < 1e-9) continue;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / det, w = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / det;
    if (t >= 0 && t < 1 && w >= 0 && w < 1) l.push({ x: a[0] + t * (b[0] - a[0]), y: a[1] + t * (b[1] - a[1]), dz: a[2] + t * (b[2] - a[2]) - (c[2] + w * (d[2] - c[2])) });
  }
  return l;
}

// ---- LES DESSINS. Cadre : 360 × 230. Un fil « mobile » se trace petit à petit ; jusqua : le numéro du point où s'arrête chaque étape.
const METAL = 'metal', FIN = 'tresse', GROS = 'fluo';
const HAMECON = { c: METAL, points: [[80, 128, 0], [72, 150, 0], [58, 186, 0], [40, 212, 0], [18, 206, 0], [14, 186, 0]] };
const ANNEAU = { c: METAL, points: rond(80, 114, 15) };
const fil = (c, points, plus) => ({ c, points, ...plus });

// Clinch : la ligne passe dans l'anneau, 5 tours, retour dans la petite boucle, puis dans la grande.
const tours = helice(100, 132, 250, { tours: 5.5, ry: 21 });
const clinchAvant = [[355, 100, 0], [250, 100, 0], [140, 100, 0], [112, 100, 0], [94, 104, 11], [80, 113, 0], [94, 124, -11], [112, 124, -4]];
const CLINCH = [...clinchAvant, ...tours, [266, 62, 0], [250, 40, 0], [215, 34, 0], [130, 34, 0], [104, 46, 6], [100, 74, 14], [103, 100, 13], [112, 112, 0], [122, 100, -13], [128, 70, 0], [136, 34, 13], [150, 12, 6]];
const nClinch = clinchAvant.length;
const CLINCH_SERRE = [[355, 114, 0], [160, 114, 0], [112, 114, 0], [94, 110, 11], [80, 113, 0], [94, 122, -11], ...helice(114, 104, 152, { tours: 6, phase: 0, ry: 10, rz: 10 }), [150, 98, 12], [134, 96, 14], [120, 92, 14], [122, 78, 4]];

// Nœud simple avec un fil plié en deux : n tours dans la boucle. Un tour et l'anneau au milieu : le palomar. Deux tours : la boucle de chirurgien.
const simple = (n, anneau) => {
  const avant = anneau ? [[355, 66, 0], [230, 66, 0], [150, 70, 0], [112, 88, 2], [95, 106, 12], [80, 116, 0], [94, 126, -12], [120, 150, 0]] : [[355, 66, 0], [230, 66, 0], [130, 68, 0], [88, 84, 0], [76, 112, 0], [90, 142, 0], [120, 156, 0]];
  const monte = [[190, 158, 0], [242, 140, 0], [262, 110, 2]], entour = helice(66, 268, n === 1 ? 180 : 168, { tours: n, phase: 0.06, ry: 26, rz: 14 }), fin = [[n === 1 ? 166 : 152, 112, 4], [n === 1 ? 160 : 144, 156, 13], [n === 1 ? 160 : 142, 196, 8]];
  return { points: [...avant, ...monte, ...entour, ...fin], a: avant.length - 1, b: avant.length + monte.length - 1, c: avant.length + monte.length + entour.length + fin.length - 1 };
};
const PAL = simple(1, true), CHIR = simple(2, false);
// Le palomar, quand la boucle passe autour de l'hameçon.
const passe = () => {
  const d = doubler(lisser([...PAL.points.slice(0, -2), [163, 128, 6], [158, 160, 13]]).courbe), m = (d.length - 1) / 2, a = d[m - 2], b = d[m + 2]; // a et b : les deux brins, au bout du fil doublé
  const boucle = [a, [148, 174, 11], [124, 180, 0], [92, 166, -8], [60, 146, -13], [34, 146, -8], [24, 168, 0], [44, 200, 13], [84, 220, 13], [130, 214, 12], [158, 186, 13], b];
  return [...d.slice(0, m - 2), ...lisser(boucle).courbe, ...d.slice(m + 3)];
};
const PALOMAR_SERRE = [
  fil(FIN, [[355, 109, 0], [170, 109, 0], [118, 109, 0], [95, 107, 12], [80, 115, 0], [95, 124, -12], [108, 124, 0], ...helice(114, 112, 134, { tours: 2.5, ry: 15, rz: 14 }), [146, 92, 10], [160, 78, 6]]), fil(FIN, [[355, 119, 0], [170, 119, 0], [118, 119, 0]]),
];

// Double uni : chaque fil s'enroule autour des deux, dans sa propre boucle.
const uni = [[5, 96, 0], [120, 96, 0], [262, 96, 0], [296, 90, 0], [306, 66, 0], [286, 44, 0], [230, 42, 0], [160, 42, 0], [130, 56, 0], ...helice(103, 142, 262, { tours: 4, phase: 0.5, ry: 34, rz: 16 }), [276, 60, 14], [288, 26, 13], [304, 16, 6]];
const nUni = 9, nUniTours = nUni + 48, barillet = (x0, x1, y) => helice(y, x0, x1, { tours: 5, ry: 13, rz: 12 });
// Serré : le fil longe l'autre, puis revient en tours serrés autour des deux. x : là où il fait demi-tour.
const uniSerre = (x, bout = true) => [[5, 105, 0], [120, 105, 0], [x - 12, 105, 0], [x + 4, 113, 9], ...barillet(x, x - 44, 111), ...(bout ? [[x - 50, 92, 10], [x - 62, 82, 6]] : [])];

// FG, debout : le fluo monte tout droit, les deux moitiés de la tresse tendue se croisent dessus.
const croise = (y0, y1, n, sens) => tourne(helice(180, y0, y1, { tours: n, phase: sens > 0 ? 0 : 0.5, ry: 15, rz: 12, sens: sens > 0 ? 1 : 1 }));
const FLUO = fil(GROS, [[180, 228, 0], [180, 120, 0], [180, 4, 0]]);
const tresseFG = (y, n) => [fil(FIN, [[8, 206, 0], [90, 206, 0], [150, 204, 0], ...croise(196, y, n, -1).slice(0)]), fil(FIN, [[352, 206, 0], [270, 206, 0], [210, 204, 0], ...croise(196, y, n, 1)])];
const demiCle = (y, ry = 22) => [[190, 110, 4], [196, 102, 4], [204, y + 18, 8], ...tourne(helice(180, y + 10, y - 6, { tours: 0.8, phase: 0.05, ry, rz: 16 })), [200, y + 4, 4], [222, y - 6, 0], [262, y - 22, 0]];
const manchon = [fil(GROS, [[180, 228, 0], [180, 120, 0], [180, 24, 0]]), fil(FIN, [[166, 210, 0], ...croise(206, 118, 5, -1), [172, 104, 6], [170, 60, 6], [170, 4, 6]]), fil(FIN, [[194, 210, 0], ...croise(206, 118, 5, 1), [190, 110, 4]])];

// Hameçon à palette : la hampe est couchée, le fil la longe, fait une boucle et s'enroule dedans.
const PALETTE = [fil(METAL, [[70, 100, 0], [200, 100, 0], [286, 100, 0], [326, 116, 0], [330, 148, 0], [304, 166, 0], [284, 152, 0]]), fil(METAL, [[70, 92, 0], [64, 100, 0], [70, 108, 0]])];
const snell = [[5, 84, 6], [60, 88, 9], [120, 90, 8], [210, 90, 8], [262, 98, 12], [268, 140, 0], [230, 172, 0], [150, 172, 0], [104, 150, 0], ...helice(96, 100, 214, { tours: 6.5, phase: 0, ry: 24, rz: 20 }), [232, 60, 6], [250, 44, 4]], nSnell = 9;
const SNELL_SERRE = [[5, 92, 6], [60, 92, 9], [90, 94, 8], ...helice(97, 84, 150, { tours: 7, phase: 0.5, ry: 14, rz: 14 }), [162, 80, 8], [178, 68, 4]];

// Moulinet : le fil fait le tour de la bobine, puis un nœud simple autour de lui-même.
const BOBINE = [fil(METAL, rond(92, 118, 62)), fil(METAL, rond(92, 118, 16))];
const arc = (a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / (n - 1)) * Math.PI) / 180; return [92 + 70 * Math.cos(a), 118 + 70 * Math.sin(a), 8]; });
const moulinet = [[355, 44, 0], [220, 46, 0], [130, 48, 4], ...arc(-80, -280, 9), [150, 176, 4], [200, 140, 0], [232, 92, 8], [240, 46, 14], [228, 20, 6], [208, 24, -8], [202, 48, -14], [206, 72, -8], [222, 80, -5], [246, 82, 0], [262, 84, 0]], bout = [[276, 74, 8], [272, 60, 10], [260, 66, 0], [262, 84, -10], [272, 96, -6], [292, 96, 0]];

export const DESSINS = {
  clinch: [
    { fixes: [HAMECON, ANNEAU], mobile: fil(FIN, CLINCH), jusqua: nClinch - 1 }, { fixes: [HAMECON, ANNEAU], mobile: fil(FIN, CLINCH), jusqua: nClinch + tours.length - 1 },
    { fixes: [HAMECON, ANNEAU], mobile: fil(FIN, CLINCH), jusqua: CLINCH.length - 5 }, { fixes: [HAMECON, ANNEAU], mobile: fil(FIN, CLINCH), jusqua: CLINCH.length - 1 }, { fixes: [HAMECON, ANNEAU, fil(FIN, CLINCH_SERRE)] },
  ],
  palomar: [
    { fixes: [HAMECON, ANNEAU], mobile: fil(FIN, PAL.points, { double: true }), jusqua: PAL.a }, { fixes: [HAMECON, ANNEAU], mobile: fil(FIN, PAL.points, { double: true }), jusqua: PAL.c },
    { fixes: [HAMECON, ANNEAU, { c: FIN, lisse: true, points: passe() }] }, { fixes: [HAMECON, ANNEAU, ...PALOMAR_SERRE] },
  ],
  'double-uni': [
    { fixes: [fil(GROS, [[355, 110, 0], [180, 110, 0], [60, 110, 0]])], mobile: fil(FIN, uni), jusqua: 2 }, { fixes: [fil(GROS, [[355, 110, 0], [180, 110, 0], [60, 110, 0]])], mobile: fil(FIN, uni), jusqua: nUni - 1 },
    { fixes: [fil(GROS, [[355, 110, 0], [180, 110, 0], [60, 110, 0]])], mobile: fil(FIN, uni), jusqua: uni.length - 1 },
    { fixes: [fil(GROS, miroir(uniSerre(272), 180, 111)), fil(FIN, uniSerre(272))] },
    { fixes: [fil(GROS, miroir(uniSerre(226, false), 180, 111)), fil(FIN, uniSerre(226, false))] },
  ],
  fg: [
    { fixes: [fil(FIN, [[8, 150, 0], [180, 150, 0], [352, 150, 0]])], mobile: fil(GROS, [[180, 228, 0], [180, 150, 12], [180, 40, 6]]), jusqua: 2 },
    { fixes: [FLUO, ...tresseFG(120, 2)] }, { fixes: manchon },
    { fixes: manchon, mobile: fil(FIN, demiCle(74)), jusqua: demiCle(74).length - 1 },
    { fixes: [fil(GROS, [[180, 228, 0], [180, 120, 0], [180, 98, 0]]), manchon[1], manchon[2], fil(FIN, [[190, 110, 4], ...tourne(helice(172, 104, 88, { tours: 1.5, ry: 18, rz: 14 })), ...tourne(helice(171, 82, 42, { tours: 5, phase: 0.5, ry: 11, rz: 14 }))])] },
  ],
  chirurgien: [
    { fixes: [], mobile: fil(FIN, CHIR.points, { double: true }), jusqua: 4 }, { fixes: [], mobile: fil(FIN, CHIR.points, { double: true }), jusqua: CHIR.b + 13 }, { fixes: [], mobile: fil(FIN, CHIR.points, { double: true }), jusqua: CHIR.c },
    { fixes: [fil(FIN, [[355, 106, 0], [230, 106, 0], [206, 106, 0], ...helice(112, 200, 158, { tours: 3, ry: 15, rz: 12 }), [150, 104, 0], [110, 84, 0], [60, 88, 0], [40, 112, 0], [60, 138, 0], [110, 140, 0], [150, 122, -9], [200, 118, -6]]), fil(FIN, [[200, 100, 0], [220, 92, 0], [240, 86, 0]])] },
  ],
  palette: [
    { fixes: PALETTE, mobile: fil(FIN, snell), jusqua: nSnell - 1 }, { fixes: PALETTE, mobile: fil(FIN, snell), jusqua: snell.length - 1 }, { fixes: [...PALETTE, fil(FIN, SNELL_SERRE)] }, { fixes: [...PALETTE, fil(FIN, SNELL_SERRE.slice(0, -1))] },
  ],
  moulinet: [
    { fixes: BOBINE, mobile: fil(FIN, moulinet), jusqua: 13 }, { fixes: BOBINE, mobile: fil(FIN, moulinet), jusqua: moulinet.length - 1 }, { fixes: BOBINE, mobile: fil(FIN, [...moulinet, ...bout]), jusqua: moulinet.length + bout.length - 1 },
    { fixes: [...BOBINE, fil(FIN, [[355, 48, 0], [240, 48, 0], [130, 48, 4], ...arc(-80, -350, 11), [160, 82, 8], [160, 58, 14], [164, 38, 6], [170, 44, -12], [166, 62, -8], [184, 66, 6]])] },
  ],
};
// Une scène prête à dessiner. part : où en est le fil mobile, de 0 (fin de l'étape d'avant) à 1.
export function scene(id, etape, part = 1) {
  const s = DESSINS[id][etape], avant = DESSINS[id][etape - 1], fixes = s.fixes.map((f) => ({ c: f.c, courbe: f.lisse ? f.points : lisser(f.points).courbe }));
  if (!s.mobile) return fixes;
  const { courbe, bornes } = lisser(s.mobile.points), de = avant?.mobile?.points === s.mobile.points ? bornes[avant.jusqua] : 1, a = bornes[s.jusqua], fin = Math.max(2, Math.round(de + (a - de) * part) + 1), coupe = courbe.slice(0, fin);
  return [...fixes, { c: s.mobile.c, courbe: s.mobile.double ? doubler(coupe) : coupe, mobile: true }];
}
