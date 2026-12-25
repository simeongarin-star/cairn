// LES TUTOS DES TESTS : comment ne pas fausser son résultat sans le vouloir.
// etapes : [dessin (voir dessins-tests.js), texte]. fausse : [l'erreur, son effet, pourquoi].
// Effet : 'bon' = le résultat est trop bon, 'bas' = il est moins bon que ton vrai niveau, 'hasard' = on ne sait pas dans quel sens.
export const EFFETS = { bon: 'Trop bon', bas: 'Trop faible', hasard: 'Au hasard' };
const SOURCE = {
  pied: ['étude de 2024 sur le temps en l’air', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11368081/'],
  allonge: ['étude sur la mesure de l’allonge', 'https://digitalcommons.memphis.edu/facpubs/9976'],
  sprint: ['synthèse sur les tests de sprint', 'https://link.springer.com/doi/10.1007/s40279-015-0446-0'],
  cooper: ['fiche demi-Cooper de la Ligue de football de Normandie', 'https://normandie.fff.fr/wp-content/uploads/sites/17/2023/11/4-Fiche-test-VMA-semi-cooper.pdf'],
};
export const TUTOS = {
  vol: {
    essais: '3 sauts, 1 minute de repos entre chaque. Garde le meilleur.',
    etapes: [
      ['chauffe', 'Échauffe-toi 10 minutes, puis fais 3 ou 4 petits sauts. À froid, tu sautes moins haut et tu risques de te blesser.'],
      ['telephone', 'Cale le téléphone par terre, à 2 ou 3 m, en plein jour. Tes pieds et le sol restent dans l’image du début à la fin.'],
      ['elan', 'Pars immobile, les pieds à plat. Plie les jambes et saute d’un seul coup, sans pas ni petit saut avant.'],
      ['reception', 'Retombe les jambes tendues, sur la pointe des pieds, comme au décollage. Plie les genoux juste après avoir touché le sol, pour amortir.'],
      ['reperes', 'Sur la vidéo, choisis la première image où tes pieds ne touchent plus le sol, puis la première où ils le touchent.'],
    ],
    elan: { 2: ['course', 'Prends 2 ou 3 pas d’élan et saute vers le haut, pas vers l’avant. Décolle et retombe dans l’image.'] },
    fausse: [
      ['Relever les pieds ou plier les jambes en l’air', 'bon', 'Tu touches le sol plus tard sans être monté plus haut. Rien qu’avec la pointe des pieds relevée, ça peut faire 18 % de trop.'],
      ['Oublier que la vidéo est au ralenti', 'bon', 'Le temps en l’air paraît plus long. Choisis la bonne vitesse sous la vidéo.'],
      ['Une vidéo sombre ou à 30 images par seconde', 'hasard', 'Se tromper d’une seule image change déjà le résultat d’environ 5 cm.'],
      ['Sauter après un match ou une grosse séance', 'bas', 'Tes jambes sont fatiguées. Attends un jour où tu es reposé.'],
    ],
    sources: [SOURCE.pied],
  },
  toucher: {
    essais: '3 sauts, 1 minute de repos entre chaque. Garde le meilleur.',
    etapes: [
      ['chauffe', 'Échauffe-toi 10 minutes, puis fais 3 ou 4 petits sauts.'],
      ['allonge', 'D’abord ton allonge : de côté contre un mur, pieds à plat, étire le bras et l’épaule le plus haut possible. Note la hauteur.'],
      ['mur', 'Mouille le bout de tes doigts. Saute à côté du mur, sans élan, et touche-le tout en haut du saut, avec la même main.'],
      ['metre', 'Mesure du sol jusqu’à chaque trace, le mètre bien droit. La différence entre les deux, c’est ta détente.'],
    ],
    elan: { 2: ['mur', 'Mouille le bout de tes doigts. Prends 2 ou 3 pas d’élan le long du mur, saute vers le haut et touche-le avec la même main.'] },
    fausse: [
      ['Une allonge sans étirer l’épaule', 'bon', '5 cm oubliés contre le mur, c’est 5 cm de détente en trop.'],
      ['Une vieille allonge alors que tu as grandi', 'bon', 'Tes centimètres de taille se transforment en détente. Remesure-la à chaque test.'],
      ['Changer de chaussures entre les deux mesures', 'hasard', 'La semelle compte. Garde les mêmes pour l’allonge et pour le saut.'],
      ['Toucher le mur en montant ou en descendant', 'bas', 'Il faut toucher pile en haut. Fais quelques essais pour trouver le moment.'],
      ['Se fier à la hauteur d’un panier', 'hasard', 'Dehors, le cercle n’est pas toujours à 305 cm. Mesure-le une fois.'],
    ],
    sources: [SOURCE.allonge],
  },
  vitesse: {
    essais: '2 ou 3 sprints, 3 minutes de repos entre chaque. Garde le meilleur.',
    etapes: [
      ['chauffe', 'Échauffe-toi 10 à 15 minutes, puis fais 3 accélérations de plus en plus rapides. Un sprint à froid peut te blesser à l’arrière de la cuisse.'],
      ['distance', 'Vérifie qu’il y a bien 28 m : la longueur d’un terrain officiel. Beaucoup de terrains dehors sont plus courts.'],
      ['camera', 'Cale le téléphone à côté de la ligne d’arrivée. Le trait au milieu de l’image est pile sur la ligne.'],
      ['depart', 'Debout, un pied juste derrière la ligne, sans bouger. Tu pars au bip long, sans te balancer avant.'],
      ['freiner', 'Cours à fond jusqu’à 3 m après la ligne, et freine seulement ensuite. Garde au moins 10 m libres derrière.'],
    ],
    fausse: [
      ['Partir avec de l’élan ou en te balançant', 'bon', 'Tu passes la ligne déjà lancé. Selon la façon de partir, l’écart peut dépasser une demi-seconde.'],
      ['Une distance trop courte', 'bon', '1 m de moins fait gagner environ 0,15 s.'],
      ['Freiner avant la ligne', 'bas', 'Vise un point plus loin que l’arrivée.'],
      ['Un chrono à la main', 'hasard', 'Deux personnes qui chronomètrent le même sprint ont facilement 0,2 s d’écart. La caméra est plus régulière.'],
      ['Un sol mouillé, du vent ou d’autres chaussures', 'hasard', 'Compare seulement des tests faits dans les mêmes conditions.'],
    ],
    sources: [SOURCE.sprint],
  },
  endurance: {
    essais: 'Un seul essai par jour. Attends au moins 2 jours avant de recommencer.',
    etapes: [
      ['piste', 'Choisis un endroit plat : une piste de 400 m, ou un chemin dégagé avec le GPS de Cairn. Pas de feu rouge ni de demi-tour.'],
      ['chauffe', 'Trottine 10 à 15 minutes, fais 3 accélérations, puis marche 2 minutes.'],
      ['allure', 'Garde la même allure du début à la fin. Au bout d’une minute, tu dois te dire : « je pourrais aller un peu plus vite ». Donne tout dans la dernière minute.'],
      ['six', 'Arrête-toi pile à 6 minutes et compte les mètres. Sur une piste : les tours × 400, plus le bout en trop. Marche ensuite, ne t’assois pas tout de suite.'],
    ],
    fausse: [
      ['Partir trop vite', 'bas', 'Tu exploses à la 3e minute. C’est l’erreur la plus fréquente.'],
      ['Courir dans un couloir extérieur de la piste', 'bas', 'Seul le couloir 1 fait 400 m. Tout à l’extérieur, un tour fait environ 450 m.'],
      ['Le GPS sous les arbres ou entre des immeubles', 'hasard', 'Il coupe ou rallonge les virages. Une piste est plus sûre.'],
      ['Forte chaleur, grand vent ou repas juste avant', 'bas', 'Mange 2 à 3 heures avant, et choisis un jour frais.'],
      ['Une descente', 'bon', 'Reviens à ton point de départ : ce que tu descends, tu le remontes.'],
    ],
    attention: 'Douleur dans la poitrine, tête qui tourne : tu arrêtes tout de suite et tu préviens quelqu’un. Pas de test si tu es malade.',
    sources: [SOURCE.cooper],
  },
  force: {
    essais: 'Une seule série sérieuse, après l’échauffement.',
    etapes: [
      ['banc', 'Quelqu’un se met derrière toi, et les barres de sécurité sont réglées. Jamais ce test tout seul.'],
      ['montee', 'Commence avec la barre vide, puis fais 2 séries légères en montant doucement. Repose-toi 2 à 3 minutes avant la vraie série.'],
      ['amplitude', 'Descends jusqu’à frôler la poitrine, sans rebond, et remonte jusqu’aux bras tendus. Les fesses restent sur le banc.'],
      ['reserve', 'Choisis un poids pour 3 à 12 répétitions, et arrête-toi quand il t’en reste 1 ou 2. Pas besoin d’aller à l’échec.'],
      ['charge', 'Note le poids total : la barre et les disques des deux côtés. La barre pèse souvent 20 kg, mais il en existe de 10 et de 15.'],
    ],
    fausse: [
      ['Des demi-répétitions ou un rebond sur la poitrine', 'bon', 'Compte seulement les répétitions entières.'],
      ['Se faire aider sur les dernières', 'bon', 'Si l’autre touche la barre, la répétition ne compte pas.'],
      ['Oublier le poids de la barre', 'bas', 'Il manque jusqu’à 20 kg.'],
      ['Plus de 12 répétitions', 'hasard', 'Le calcul devient faux. Mets un peu plus lourd.'],
      ['Un poids de corps pas à jour', 'hasard', 'Ta force est comparée à ton poids : vérifie-le dans ton profil.'],
    ],
    sources: [],
  },
  shoot: {
    essais: '50 tirs, c’est bien. 100, c’est encore plus juste.',
    etapes: [
      ['chauffeTir', 'Fais tes tirs d’échauffement d’abord. Ils ne comptent pas.'],
      ['zones', 'Choisis avant de commencer : combien de tirs, et depuis quelles zones. Garde les mêmes à chaque test.'],
      ['tir', 'Tire comme en match : après un dribble ou une passe, à vitesse normale.'],
      ['compter', 'Compte tous les tirs, même les plus ratés. Et va jusqu’au bout du nombre prévu.'],
    ],
    fausse: [
      ['S’arrêter sur une bonne série', 'bon', 'Tu gardes seulement le moment où tout rentrait.'],
      ['Tirer surtout de près', 'bon', 'Ton pourcentage monte sans que tu sois devenu plus adroit.'],
      ['Mélanger les lancers francs', 'bon', 'Ils se notent à part : personne ne défend et tu as le temps.'],
      ['Très peu de tirs', 'hasard', 'Sur 20 tirs, la chance seule change le résultat d’environ 10 points. Sur 100, d’environ 5.'],
      ['Un cercle trop bas ou un autre ballon', 'hasard', 'Garde le même panier et le même ballon.'],
    ],
    sources: [],
  },
};
// Ce qui vaut pour tous les tests.
export const PAREIL = ['Reposé : pas de match ni de grosse séance la veille.', 'Même endroit, mêmes chaussures, même échauffement que la dernière fois.', 'Un test toutes les 6 semaines suffit : avant, l’écart est trop petit.', 'Tu as mal quelque part ? Le test attend.'];
// Les façons de faire chaque test : [tuto, nom court].
export const FACONS = { detente: [['vol', 'Filmé'], ['toucher', 'Contre un mur']], elan: [['toucher', 'Contre un mur'], ['vol', 'Filmé']], vitesse: [['vitesse']], endurance: [['endurance']], force: [['force']], shoot: [['shoot']] };
