// LE GUIDE DES NŒUDS. Tout se change ici. Les dessins sont dans logique/noeuds.js : une étape de texte = un dessin.
// Les gestes ont été vérifiés sur les pages citées ; les textes et les dessins sont à nous.
const NETKNOTS = (page, nom) => [`${nom}, NetKnots (en anglais)`, `https://www.netknots.com/fishing_knots/${page}`], PECHE = (n, nom) => [`${nom}, peche.com`, `https://www.peche.com/article/${n}`];
export const NOEUDS = [
  { id: 'clinch', nom: 'Clinch amélioré', pour: 'Attacher une cuillère, une agrafe ou un hameçon', fil: 'Nylon et fluoro. Pas pour la tresse : elle glisse.', niveau: 'Facile', minutes: 1,
    etapes: [
      'Passe le fil dans l’anneau et garde 15 cm de fil libre.',
      'Enroule le bout autour du fil principal : 5 tours, ou 4 si ton fluoro est gros.',
      'Reviens vers l’anneau et passe le bout dans la petite boucle, juste à côté de l’anneau.',
      'Repasse le bout dans la grande boucle que tu viens de former.',
      'Mouille le nœud, tire doucement sur le fil principal : les tours se rangent côte à côte. Coupe à 2 ou 3 mm.',
    ], sources: [NETKNOTS('improved-clinch-knot', 'Improved clinch')] },
  { id: 'palomar', nom: 'Palomar', pour: 'Attacher une agrafe, un émerillon ou un hameçon sur la tresse', fil: 'Le meilleur choix pour la tresse. Marche aussi avec le nylon et le fluoro.', niveau: 'Facile', minutes: 1,
    etapes: [
      'Plie 15 cm de fil en deux et passe cette boucle dans l’anneau.',
      'Avec le fil doublé, fais un nœud tout simple, sans le serrer. L’hameçon pend dessous.',
      'Passe l’hameçon entier, ou l’agrafe, dans la boucle du bout.',
      'Mouille et tire sur les deux brins en même temps. La boucle doit descendre contre l’anneau. Coupe à 2 ou 3 mm.',
    ], sources: [NETKNOTS('palomar-knot', 'Palomar'), PECHE(31886, 'Le nœud palomar')] },
  { id: 'double-uni', nom: 'Double uni', pour: 'Raccorder ta tresse et ton fluoro, version facile', fil: 'Tresse + fluoro ou nylon. Un peu épais dans les anneaux.', niveau: 'Moyen', minutes: 3,
    etapes: [
      'Pose les deux fils côte à côte, bouts opposés, sur 15 cm. En bleu la tresse, en orange le fluoro.',
      'Rabats le bout de la tresse vers l’arrière pour faire une boucle.',
      'Enroule ce bout autour des deux fils, dans la boucle : 6 à 8 tours avec la tresse. Serre à moitié.',
      'Fais pareil de l’autre côté avec le fluoro : 4 ou 5 tours suffisent.',
      'Mouille, puis tire sur les deux fils principaux : les deux nœuds glissent l’un contre l’autre. Coupe les bouts à ras.',
    ], sources: [NETKNOTS('double-uni-knot', 'Double uni')] },
  { id: 'fg', nom: 'Nœud FG', pour: 'Raccorder ta tresse et ton fluoro, version fine', fil: 'Tresse sur fluoro. Très fin : il passe tout seul dans les anneaux.', niveau: 'Difficile', minutes: 5,
    etapes: [
      'Tends bien la tresse (en bleu) entre tes deux mains. Pose le fluoro (en orange) en croix dessus.',
      'Passe le fluoro d’un côté puis de l’autre de la tresse, en tirant dessus après chaque tour. La tresse se croise autour de lui.',
      'Continue 20 fois de chaque côté. Tu dois voir une gaine serrée de 1,5 à 2 cm qui ne glisse plus.',
      'Avec le bout de la tresse, fais des demi-clés autour des deux fils : 3 au minimum. Serre très fort.',
      'Coupe le fluoro à ras, puis fais encore 4 demi-clés ou plus autour de la tresse seule. Coupe.',
    ], astuce: 'La tresse doit rester tendue du début à la fin, sinon tout glisse. Entraîne-toi chez toi : au bord de l’eau, le double uni est plus sûr.', sources: [NETKNOTS('fg-knot', 'FG'), PECHE(33417, 'Le nœud FG')] },
  { id: 'palette', nom: 'Hameçon à palette', pour: 'Attacher un hameçon qui n’a pas d’anneau', fil: 'Nylon et fluoro.', niveau: 'Moyen', minutes: 2,
    etapes: [
      'Pose le fil le long de l’hameçon, devant la palette, et fais une boucle dessous.',
      'Enroule le bout autour de la tige et du fil, dans la boucle : 7 à 10 tours bien collés.',
      'Mouille, tire sur le fil principal, puis fais glisser le nœud contre la palette.',
      'Le fil doit partir du côté de la pointe. Coupe le bout à 2 mm.',
    ], astuce: 'Si tout se défait quand tu tires, tu as enroulé dans le mauvais sens : recommence dans l’autre.', sources: [PECHE(32969, 'Monter un hameçon'), ['Snell, Animated Knots (en anglais)', 'https://www.animatedknots.com/snell-knot']] },
  { id: 'chirurgien', nom: 'Boucle de chirurgien', pour: 'Faire une boucle au bout d’un fil', fil: 'Nylon et fluoro. Pratique pour accrocher un bas de ligne.', niveau: 'Facile', minutes: 1,
    etapes: [
      'Plie le bout du fil en deux, sur 10 à 15 cm.',
      'Fais un nœud simple avec ce fil doublé, sans serrer.',
      'Repasse la boucle une deuxième fois dans le nœud.',
      'Mouille, tire sur la boucle et sur les deux brins en même temps, puis coupe le petit bout.',
    ], sources: [['Surgeon’s loop, Animated Knots (en anglais)', 'https://www.animatedknots.com/surgeons-loop-knot']] },
  { id: 'moulinet', nom: 'Fil sur le moulinet', pour: 'Attacher ton fil à la bobine', fil: 'Tous les fils.', niveau: 'Facile', minutes: 2,
    etapes: [
      'Ouvre l’anse du moulinet et fais le tour de la bobine avec le fil.',
      'Avec le bout, fais un nœud simple autour du fil principal.',
      'Fais un deuxième nœud simple sur le bout, 2 ou 3 cm plus loin.',
      'Tire sur le fil principal : le premier nœud glisse contre la bobine, et le deuxième le bloque.',
    ], astuce: 'La tresse glisse sur une bobine lisse : mets d’abord quelques mètres de nylon, ou un bout de ruban adhésif.', sources: [NETKNOTS('arbor-knot', 'Arbor')] },
];
// « Je veux… » : la réponse directe.
export const BESOINS = [
  ['Attacher une cuillère', '#/montage/cuillere'], ['Raccorder tresse et fluoro', '#/noeud/double-uni'], ['Attacher un hameçon', '#/noeud/clinch'], ['Mettre du fil sur mon moulinet', '#/noeud/moulinet'],
];
// Les montages, du moulinet vers l'eau. dessin : tresse, fluo, noeud, agrafe, cuillere, hamecon, plomb, flotteur, tete, texan, perle. noeud : la fiche à ouvrir.
const LIGNE = { dessin: 'tresse', nom: 'Ta tresse', detail: 'Ou du nylon : alors tu peux attacher l’agrafe directement au bout.' }, RACCORD = { dessin: 'noeud', nom: 'Le raccord', detail: 'Double uni, ou FG si tu le maîtrises.', noeud: 'double-uni' };
const BAS = (long) => ({ dessin: 'fluo', nom: `Bas de ligne en fluoro, ${long}`, detail: 'Plus discret que la tresse, et il résiste mieux aux cailloux.' });
export const MONTAGES = [
  { id: 'cuillere', nom: 'Cuillère', pour: 'Truite, perche, chevesne', parties: [LIGNE, RACCORD, BAS('80 cm à 1 m'),
    { dessin: 'noeud', nom: 'Le nœud', detail: 'Clinch amélioré, bien mouillé.', noeud: 'clinch' },
    { dessin: 'agrafe', nom: 'Une petite agrafe à émerillon', detail: 'Une cuillère tourne : l’émerillon évite que ton fil vrille. L’agrafe permet de changer de cuillère sans refaire de nœud.' },
    { dessin: 'cuillere', nom: 'La cuillère', detail: 'Accroche l’agrafe dans son anneau. Taille 0 à 2 pour la truite et la perche.' }],
    conseil: 'Lance, laisse descendre un peu, puis ramène juste assez vite pour sentir la palette vibrer.' },
  { id: 'souple', nom: 'Leurre souple', pour: 'Perche, sandre, brochet', parties: [LIGNE, RACCORD, BAS('1 m environ'),
    { dessin: 'noeud', nom: 'Le nœud', detail: 'Clinch amélioré, ou palomar.', noeud: 'clinch' },
    { dessin: 'agrafe', nom: 'Une petite agrafe, si tu changes souvent', detail: 'Sans émerillon. En direct, c’est encore plus discret.' },
    { dessin: 'tete', nom: 'Tête plombée et leurre', detail: 'Enfile le leurre bien droit sur l’hameçon : tordu, il tourne sur lui-même. 3 à 7 g pour commencer, plus s’il y a du fond ou du courant.' }],
    conseil: 'Laisse toucher le fond, remonte d’un petit coup de canne, laisse redescendre fil tendu. La touche arrive souvent à la descente.' },
  { id: 'texan', nom: 'Texan', pour: 'Pêcher dans les herbes et les branches', parties: [LIGNE, RACCORD, BAS('1 m environ'),
    { dessin: 'plomb', nom: 'Un plomb balle qui coulisse', detail: 'La pointe vers la canne. Une petite perle dessous protège le nœud.' },
    { dessin: 'noeud', nom: 'Le nœud', detail: 'Palomar ou clinch amélioré.', noeud: 'palomar' },
    { dessin: 'texan', nom: 'Hameçon texan et leurre souple', detail: 'Pique 5 mm dans la tête, ressors, tourne l’hameçon, puis cache la pointe dans le leurre : il n’accroche plus les herbes.' }],
    conseil: 'À la touche, reprends le mou et ferre plus fort que d’habitude : la pointe doit traverser le leurre.' },
  { id: 'flotteur', nom: 'Au flotteur', pour: 'Gardon, ablette, carpe : idéal pour débuter', parties: [{ dessin: 'fluo', nom: 'Ton nylon', detail: 'Du 14 ou 16 centièmes suffit pour les petits poissons.' },
    { dessin: 'flotteur', nom: 'Le flotteur', detail: 'Règle sa hauteur pour que l’appât soit près du fond.' },
    { dessin: 'plomb', nom: 'Les petits plombs', detail: 'Ajoutes-en jusqu’à ce que seule l’antenne dépasse de l’eau.' },
    { dessin: 'noeud', nom: 'Boucle dans boucle', detail: 'Une boucle au bout de ta ligne, une sur le bas de ligne.', noeud: 'chirurgien' },
    { dessin: 'fluo', nom: 'Bas de ligne, 20 cm', detail: 'Un peu plus fin que ta ligne : si ça accroche, tu ne perds que l’hameçon.' },
    { dessin: 'hamecon', nom: 'L’hameçon', detail: 'Numéro 16 à 18, souvent à palette.', noeud: 'palette' }],
    conseil: 'Lance quelques grains d’amorce au même endroit, et attends que le flotteur s’enfonce vraiment avant de ferrer.' },
  { id: 'coulissant', nom: 'Plombée coulissante', pour: 'Pêcher posé au fond', parties: [{ dessin: 'fluo', nom: 'Ton nylon', detail: 'Ou ta tresse, avec un raccord.' },
    { dessin: 'plomb', nom: 'Un plomb percé', detail: 'Le fil passe au milieu : le poisson part sans sentir le poids.' },
    { dessin: 'perle', nom: 'Une perle', detail: 'Elle protège le nœud des chocs du plomb.' },
    { dessin: 'noeud', nom: 'Le nœud', detail: 'Clinch amélioré.', noeud: 'clinch' },
    { dessin: 'agrafe', nom: 'Un émerillon', detail: 'Il bloque le plomb et évite que le fil vrille.' },
    { dessin: 'fluo', nom: 'Bas de ligne, 40 à 60 cm', detail: 'Attaché à l’autre anneau de l’émerillon.' },
    { dessin: 'hamecon', nom: 'L’hameçon', detail: 'Adapté à l’appât, pas au poisson rêvé.', noeud: 'clinch' }],
    conseil: 'Reste près de ta canne et desserre un peu le frein : un gros poisson peut l’emporter.' },
];
export const CONSEILS = [
  ['goutte', 'Mouille toujours', 'Un nœud serré à sec chauffe et perd de sa force. Un peu de salive ou d’eau suffit.'],
  ['attention', 'Teste', 'Tire fort à la main avant de lancer. Si ça glisse, mieux vaut le savoir maintenant.'],
  ['croix', 'Coupe avec une pince', 'Pas avec les dents. Et ramène tes bouts de fil : les oiseaux s’y prennent les pattes.'],
  ['boucle', 'Refais-le', 'Après un gros poisson ou une pierre, passe le doigt sur le fil. S’il est rugueux, coupe et recommence.'],
];
export const BROCHET = 'Là où il y a du brochet, le fluoro fin ne suffit pas : ses dents le coupent et il repart avec le leurre. Mets un bas de ligne en acier ou en titane.';
