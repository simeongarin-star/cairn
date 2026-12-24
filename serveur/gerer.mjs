// Pour la personne qui héberge : node serveur/gerer.mjs <action>
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { ouvrirBase } from './base.mjs';
import { clePseudo } from './validation.mjs';
import { codeAuHasard, empreinte } from './secrets.mjs';

process.umask(0o077); // une sauvegarde n'est lisible que par la personne qui la fait
const [action, valeur] = process.argv.slice(2), chemin = resolve(process.env.CAIRN_DONNEES || './donnees/cairn.db');
if (!existsSync(chemin)) { console.error('Base introuvable. Vérifie CAIRN_DONNEES.'); process.exit(1); }
const base = ouvrirBase(chemin);
const compte = () => { const c = base.compteParPseudo(clePseudo(valeur ?? '')); if (!c) { console.error('Compte introuvable.'); process.exit(1); } return c; };
const actions = {
  comptes: () => console.table(base.listeComptes().map((c) => ({ pseudo: c.pseudo, depuis: new Date(c.cree_le).toISOString().slice(0, 10), publications: c.publications, bloqué: c.bloque ? 'oui' : '' }))),
  'supprimer-compte': () => { base.supprimerCompte(compte().id); console.log('Compte supprimé, avec ses photos et ses publications.'); },
  'code-secours': () => { const code = codeAuHasard(16); base.changerSecours(compte().id, empreinte(code)); console.log(`Nouveau code de secours : ${code}\nDonne-le à la bonne personne, en vrai.`); },
  bloquer: () => { base.bloquerCompte(compte().id, true); console.log('Compte bloqué : ses connexions sont fermées et il ne peut plus entrer.'); },
  debloquer: () => { base.bloquerCompte(compte().id, false); console.log('Compte débloqué.'); },
  'supprimer-publication': () => console.log(base.retirerPublication(valeur ?? '') ? 'Publication supprimée.' : 'Publication introuvable.'),
  sauvegarder: () => { if (!valeur || existsSync(valeur)) { console.error('Donne le nom d’un nouveau fichier.'); process.exit(1); } base.sauvegarder(resolve(valeur)); console.log('Sauvegarde faite.'); },
};
if (actions[action]) actions[action](); else console.log(`Actions : ${Object.keys(actions).join(', ')}`);
base.fermer();
