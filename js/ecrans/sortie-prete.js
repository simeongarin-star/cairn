// La sortie GPS qu'on s'apprête à lancer. À part de l'écran GPS : le préparer ne doit pas charger toute la carte.
export const projet = { sport: 'velo', trajet: null, prevue: null, chrono: '' };
export function preparerSortie(sport, trajet = null, prevue = null) { Object.assign(projet, { sport, trajet, prevue, chrono: '' }); }
