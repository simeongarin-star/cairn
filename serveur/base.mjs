// La base de données : un seul fichier SQLite. Toutes les demandes sont préparées, jamais de texte collé dans une requête.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { codeAuHasard } from './secrets.mjs';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS comptes (
  id TEXT PRIMARY KEY, pseudo TEXT NOT NULL, pseudo_cle TEXT NOT NULL UNIQUE, mot_de_passe TEXT NOT NULL, secours TEXT NOT NULL,
  code_ami TEXT NOT NULL UNIQUE, fiche TEXT, cree_le INTEGER NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS connexions (
  jeton TEXT PRIMARY KEY, state TEXT NOT NULL, nonce TEXT NOT NULL, verifier TEXT NOT NULL, retour TEXT NOT NULL, mode TEXT NOT NULL, compte TEXT, expire_le INTEGER NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS jetons_vus (jti TEXT PRIMARY KEY, expire_le INTEGER NOT NULL) STRICT;
CREATE TABLE IF NOT EXISTS sessions (
  jeton TEXT PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, cree_le INTEGER NOT NULL, vu_le INTEGER NOT NULL, appareil TEXT NOT NULL) STRICT;
CREATE INDEX IF NOT EXISTS sessions_compte ON sessions(compte);
CREATE TABLE IF NOT EXISTS amities (
  a TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE,
  demandeur TEXT NOT NULL, accepte INTEGER NOT NULL DEFAULT 0 CHECK (accepte IN (0, 1)), cree_le INTEGER NOT NULL,
  PRIMARY KEY (a, b), CHECK (a < b), CHECK (demandeur IN (a, b))) STRICT;
CREATE INDEX IF NOT EXISTS amities_b ON amities(b);
CREATE TABLE IF NOT EXISTS blocages (
  compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, bloque TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, PRIMARY KEY (compte, bloque)) STRICT;
CREATE TABLE IF NOT EXISTS publications (
  id TEXT PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, cle TEXT NOT NULL, sport TEXT NOT NULL, titre TEXT NOT NULL, texte TEXT NOT NULL,
  jour TEXT NOT NULL, stats TEXT NOT NULL, trace TEXT, cree_le INTEGER NOT NULL, UNIQUE (compte, cle)) STRICT;
CREATE INDEX IF NOT EXISTS publications_date ON publications(compte, cree_le DESC);
CREATE TABLE IF NOT EXISTS photos (
  id TEXT PRIMARY KEY, publication TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE, ordre INTEGER NOT NULL, largeur INTEGER NOT NULL, hauteur INTEGER NOT NULL, image BLOB NOT NULL) STRICT;
CREATE INDEX IF NOT EXISTS photos_publication ON photos(publication, ordre);
CREATE TABLE IF NOT EXISTS jaimes (
  publication TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, cree_le INTEGER NOT NULL, PRIMARY KEY (publication, compte)) STRICT;
CREATE TABLE IF NOT EXISTS reponses (
  publication TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, mot TEXT NOT NULL, cree_le INTEGER NOT NULL, PRIMARY KEY (publication, compte)) STRICT;
CREATE TABLE IF NOT EXISTS propositions (
  id TEXT PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, sport TEXT NOT NULL, quand TEXT NOT NULL, lieu TEXT NOT NULL, expire_le INTEGER NOT NULL, cree_le INTEGER NOT NULL) STRICT;
CREATE INDEX IF NOT EXISTS propositions_compte ON propositions(compte, expire_le);
CREATE TABLE IF NOT EXISTS venues (
  proposition TEXT NOT NULL REFERENCES propositions(id) ON DELETE CASCADE, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, vient INTEGER NOT NULL CHECK (vient IN (0, 1)), cree_le INTEGER NOT NULL, PRIMARY KEY (proposition, compte)) STRICT;
CREATE TABLE IF NOT EXISTS sauvegardes (
  id TEXT PRIMARY KEY, compte TEXT NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, coffre TEXT NOT NULL, cree_le INTEGER NOT NULL) STRICT;
CREATE INDEX IF NOT EXISTS sauvegardes_compte ON sauvegardes(compte, cree_le);
`;
// Colonnes ajoutées pour la connexion partagée. « sub » : l'identifiant du compte partagé, la seule clé qui le relie.
const AJOUTS = [['comptes', 'sub', 'TEXT'], ['comptes', 'bloque', 'INTEGER NOT NULL DEFAULT 0'], ['comptes', 'a_relire', 'INTEGER NOT NULL DEFAULT 0'], ['sessions', 'lu_le', 'INTEGER NOT NULL DEFAULT 0']];
const JOUR = 86400000;
export const SESSION = { inactif: 30 * JOUR, total: 180 * JOUR };
export const PHOTOS_MAX_PAR_COMPTE = 150e6; // octets
const PUBLICATIONS_MAX = 3000;
export const PROPOSITIONS_MAX = 5, SAUVEGARDES_GARDEES = 3; // par compte

export function ouvrirBase(chemin, maintenant = () => Date.now(), duree = SESSION) {
  const db = new DatabaseSync(chemin, { enableForeignKeyConstraints: true, timeout: 5000 });
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA secure_delete = ON; PRAGMA trusted_schema = OFF;');
  db.exec(SCHEMA);
  for (const [table, nom, type] of AJOUTS) if (!db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(table, nom)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${nom} ${type}`);
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS comptes_sub ON comptes(sub)');
  const pretes = new Map();
  const q = (sql) => { if (!pretes.has(sql)) pretes.set(sql, db.prepare(sql)); return pretes.get(sql); };
  const un = (sql, ...x) => q(sql).get(...x) ?? null, tous = (sql, ...x) => q(sql).all(...x), faire = (sql, ...x) => q(sql).run(...x).changes;
  const ensemble = (action) => { db.exec('BEGIN IMMEDIATE'); try { const r = action(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const paire = (x, y) => (x < y ? [x, y] : [y, x]);
  // Un compte bloqué par la personne qui héberge n'est plus l'ami de personne, le temps du blocage : rien de lui n'est montré.
  const AMI = `(SELECT id FROM comptes WHERE bloque = 0 AND id IN (SELECT CASE WHEN a = :moi THEN b ELSE a END FROM amities WHERE accepte = 1 AND (a = :moi OR b = :moi)))`;

  const pleine = (placeMax) => (un('PRAGMA page_count').page_count - un('PRAGMA freelist_count').freelist_count) * un('PRAGMA page_size').page_size > placeMax;
  const derniere = (moi) => un('SELECT id, cree_le FROM sauvegardes WHERE compte = ? ORDER BY cree_le DESC, rowid DESC LIMIT 1', moi);

  const base = {
    fermer: () => db.close(),
    // Comptes
    creerCompte({ pseudo, cle, motDePasse, secours, codeAmi }) {
      const id = randomUUID();
      const n = faire('INSERT INTO comptes (id, pseudo, pseudo_cle, mot_de_passe, secours, code_ami, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (pseudo_cle) DO NOTHING', id, pseudo, cle, motDePasse, secours, codeAmi, maintenant());
      return n ? id : null;
    },
    nombreComptes: () => un('SELECT count(*) AS n FROM comptes').n,
    compteParPseudo: (cle) => un('SELECT * FROM comptes WHERE pseudo_cle = ?', cle),
    compte: (id) => un('SELECT * FROM comptes WHERE id = ?', id),
    // Connexion partagée
    creerCompteSub({ sub, pseudo, cle }) {
      const id = randomUUID();
      faire("INSERT INTO comptes (id, pseudo, pseudo_cle, mot_de_passe, secours, code_ami, sub, cree_le) VALUES (?, ?, ?, '', '', ?, ?, ?)", id, pseudo, cle, codeAuHasard(10), sub, maintenant());
      return id;
    },
    compteParSub: (sub) => un('SELECT * FROM comptes WHERE sub = ?', sub),
    changerPseudo: (id, pseudo, cle) => faire('UPDATE comptes SET pseudo = ?, pseudo_cle = ? WHERE id = ?', pseudo, cle, id),
    marquerARelire: (sub) => faire('UPDATE comptes SET a_relire = ? WHERE sub = ?', maintenant(), sub),
    sessionRelue: (jeton) => faire('UPDATE sessions SET lu_le = ? WHERE jeton = ?', maintenant() + 1, jeton),
    fermerToutes: (id) => faire('DELETE FROM sessions WHERE compte = ?', id),
    ouvrirConnexion(jeton, { state, nonce, verifier, retour, mode, compte }, dureeMs) {
      faire('DELETE FROM connexions WHERE expire_le < ?', maintenant());
      faire('INSERT INTO connexions (jeton, state, nonce, verifier, retour, mode, compte, expire_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', jeton, state, nonce, verifier, retour, mode, compte, maintenant() + dureeMs);
    },
    prendreConnexion(jeton) {
      const l = un('DELETE FROM connexions WHERE jeton = ? RETURNING *', jeton);
      return l && l.expire_le > maintenant() ? l : null;
    },
    jtiNouveau(jti, expire) {
      faire('DELETE FROM jetons_vus WHERE expire_le < ?', maintenant());
      return faire('INSERT OR IGNORE INTO jetons_vus (jti, expire_le) VALUES (?, ?)', jti, expire) === 1;
    },
    // Coupe tout de suite l'accès d'une personne, sans effacer son compte.
    bloquerCompte: (id, oui) => ensemble(() => { faire('UPDATE comptes SET bloque = ? WHERE id = ?', oui ? 1 : 0, id); if (oui) faire('DELETE FROM sessions WHERE compte = ?', id); }),
    // Le mot de passe change et toutes les connexions se ferment, en une seule fois.
    // « ancien » : ne change rien si le mot de passe n'est plus celui qui a été vérifié.
    changerMotDePasse: (id, motDePasse, secours, ancien = null) => ensemble(() => {
      const n = faire('UPDATE comptes SET mot_de_passe = ?, secours = coalesce(?, secours) WHERE id = ? AND (? IS NULL OR mot_de_passe = ?)', motDePasse, secours, id, ancien, ancien);
      if (n) faire('DELETE FROM sessions WHERE compte = ?', id);
      return n;
    }),
    changerSecours: (id, secours) => faire('UPDATE comptes SET secours = ? WHERE id = ?', secours, id),
    changerCodeAmi: (id, code) => faire('UPDATE comptes SET code_ami = ? WHERE id = ?', code, id),
    noterFiche: (id, fiche) => faire('UPDATE comptes SET fiche = ? WHERE id = ?', fiche, id),
    supprimerCompte: (id) => faire('DELETE FROM comptes WHERE id = ?', id),
    // Connexions
    ouvrirSession(jeton, compte, appareil) {
      const t = maintenant();
      faire('DELETE FROM sessions WHERE vu_le < ? OR cree_le < ?', t - duree.inactif, t - duree.total);
      faire('INSERT INTO sessions (jeton, compte, cree_le, vu_le, appareil, lu_le) VALUES (?, ?, ?, ?, ?, ?)', jeton, compte, t, t, appareil, t + 1);
      faire('DELETE FROM sessions WHERE compte = ? AND jeton NOT IN (SELECT jeton FROM sessions WHERE compte = ? ORDER BY vu_le DESC, rowid DESC LIMIT 10)', compte, compte);
    },
    compteDeSession(jeton) {
      const t = maintenant();
      const s = un('SELECT s.vu_le, s.lu_le, c.id, c.pseudo, c.code_ami, c.fiche, c.a_relire FROM sessions s JOIN comptes c ON c.id = s.compte WHERE s.jeton = ? AND s.vu_le >= ? AND s.cree_le >= ? AND c.bloque = 0', jeton, t - duree.inactif, t - duree.total);
      if (s && t - s.vu_le > 3600000) faire('UPDATE sessions SET vu_le = ? WHERE jeton = ?', t, jeton);
      return s;
    },
    fermerSession: (jeton) => faire('DELETE FROM sessions WHERE jeton = ?', jeton),
    appareils: (moi, jeton) => { const t = maintenant(); return tous('SELECT appareil, vu_le AS vu, jeton = ? AS actuel FROM sessions WHERE compte = ? AND vu_le >= ? AND cree_le >= ? ORDER BY actuel DESC, vu_le DESC', jeton, moi, t - duree.inactif, t - duree.total).map((s) => ({ ...s, actuel: s.actuel === 1 })); },
    fermerAutres: (moi, jeton) => faire('DELETE FROM sessions WHERE compte = ? AND jeton <> ?', moi, jeton),
    // Amis
    sontAmis: (moi, lui) => un(`SELECT 1 WHERE :lui IN ${AMI}`, { moi, lui }) !== null,
    demanderAmi: (moi, code) => ensemble(() => {
      const lui = un('SELECT id FROM comptes WHERE code_ami = ? AND bloque = 0', code)?.id;
      if (!lui) return 'inconnu';
      if (lui === moi) return 'moi';
      if (un('SELECT 1 FROM blocages WHERE (compte = ? AND bloque = ?) OR (compte = ? AND bloque = ?)', moi, lui, lui, moi)) return 'inconnu'; // ne dit pas qu'on est bloqué
      const [a, b] = paire(moi, lui), lien = un('SELECT demandeur, accepte FROM amities WHERE a = ? AND b = ?', a, b);
      if (lien?.accepte) return 'deja';
      if (lien) return lien.demandeur === moi ? 'envoyee' : (faire('UPDATE amities SET accepte = 1 WHERE a = ? AND b = ?', a, b), 'amis');
      if (un('SELECT count(*) AS n FROM amities WHERE a = ? OR b = ?', moi, moi).n >= 200) return 'plein';
      faire('INSERT INTO amities (a, b, demandeur, cree_le) VALUES (?, ?, ?, ?)', a, b, moi, maintenant());
      return 'envoyee';
    }),
    accepterAmi: (moi, lui) => faire('UPDATE amities SET accepte = 1 WHERE a = ? AND b = ? AND accepte = 0 AND demandeur = ?', ...paire(moi, lui), lui),
    // Fin d'amitié : les likes et les réponses de chacun chez l'autre partent aussi.
    retirerAmi: (moi, lui) => ensemble(() => {
      const n = faire('DELETE FROM amities WHERE a = ? AND b = ?', ...paire(moi, lui));
      for (const [x, y] of [[moi, lui], [lui, moi]]) {
        faire('DELETE FROM jaimes WHERE compte = ? AND publication IN (SELECT id FROM publications WHERE compte = ?)', x, y);
        faire('DELETE FROM reponses WHERE compte = ? AND publication IN (SELECT id FROM publications WHERE compte = ?)', x, y);
        faire('DELETE FROM venues WHERE compte = ? AND proposition IN (SELECT id FROM propositions WHERE compte = ?)', x, y);
      }
      return n;
    }),
    // On ne peut bloquer que quelqu'un avec qui il y a un lien : impossible de tester des identifiants au hasard.
    bloquer(moi, lui) {
      if (!un('SELECT 1 FROM amities WHERE a = ? AND b = ?', ...paire(moi, lui))) return 0;
      base.retirerAmi(moi, lui);
      return faire('INSERT OR IGNORE INTO blocages (compte, bloque) VALUES (?, ?)', moi, lui);
    },
    debloquer: (moi, lui) => faire('DELETE FROM blocages WHERE compte = ? AND bloque = ?', moi, lui),
    listeAmis: (moi) => ({
      amis: tous(`SELECT id, pseudo, fiche FROM comptes WHERE id IN ${AMI} ORDER BY pseudo_cle`, { moi }),
      recues: tous('SELECT c.id, c.pseudo FROM amities l JOIN comptes c ON c.id = l.demandeur WHERE l.accepte = 0 AND c.bloque = 0 AND l.demandeur <> :moi AND (l.a = :moi OR l.b = :moi) ORDER BY l.cree_le DESC', { moi }),
      envoyees: tous('SELECT c.id, c.pseudo FROM amities l JOIN comptes c ON c.id = CASE WHEN l.a = :moi THEN l.b ELSE l.a END WHERE l.accepte = 0 AND l.demandeur = :moi ORDER BY l.cree_le DESC', { moi }),
      bloques: tous('SELECT c.id, c.pseudo FROM blocages x JOIN comptes c ON c.id = x.bloque WHERE x.compte = :moi ORDER BY c.pseudo_cle', { moi }),
    }),
    // Publications
    publier: (moi, p, photos, placeMax = Infinity) => ensemble(() => {
      const deja = un('SELECT id FROM publications WHERE compte = ? AND cle = ?', moi, p.cle);
      if (deja) return { id: deja.id, deja: true };
      if (un('SELECT count(*) AS n FROM publications WHERE compte = ?', moi).n >= PUBLICATIONS_MAX) return { trop: true };
      if (pleine(placeMax)) return { serveurPlein: true };
      const place = un('SELECT coalesce(sum(length(f.image)), 0) AS n FROM photos f JOIN publications p ON p.id = f.publication WHERE p.compte = ?', moi).n;
      if (place + photos.reduce((t, x) => t + x.image.length, 0) > PHOTOS_MAX_PAR_COMPTE) return { plein: true };
      const id = randomUUID();
      faire('INSERT INTO publications (id, compte, cle, sport, titre, texte, jour, stats, trace, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, moi, p.cle, p.sport, p.titre, p.texte, p.jour, JSON.stringify(p.stats), p.trace ? JSON.stringify(p.trace) : null, maintenant());
      photos.forEach((x, i) => faire('INSERT INTO photos (id, publication, ordre, largeur, hauteur, image) VALUES (?, ?, ?, ?, ?, ?)', randomUUID(), id, i, x.largeur, x.hauteur, x.image));
      return { id };
    }),
    // Seulement le texte. Le trajet peut être retiré, jamais ajouté après coup.
    modifierPublication: (moi, id, { titre, texte, sansTrajet }) => faire('UPDATE publications SET titre = ?, texte = ?, trace = CASE WHEN ? THEN NULL ELSE trace END WHERE id = ? AND compte = ?', titre, texte, sansTrajet ? 1 : 0, id, moi),
    supprimerPublication: (moi, id) => faire('DELETE FROM publications WHERE id = ? AND compte = ?', id, moi),
    // Une publication n'existe que pour son auteur et ses amis.
    publicationVisible: (moi, id) => un(`SELECT id, compte FROM publications WHERE id = :id AND (compte = :moi OR compte IN ${AMI})`, { moi, id }),
    photoVisible: (moi, id) => un(`SELECT f.image FROM photos f JOIN publications p ON p.id = f.publication WHERE f.id = :id AND (p.compte = :moi OR p.compte IN ${AMI})`, { moi, id })?.image ?? null,
    fil(moi, { avant = Number.MAX_SAFE_INTEGER, auteur = null, id = null, limite = 15 } = {}) {
      const lignes = tous(`SELECT p.*, c.pseudo FROM publications p JOIN comptes c ON c.id = p.compte WHERE (p.compte = :moi OR p.compte IN ${AMI})
        AND p.cree_le < :avant AND (:auteur IS NULL OR p.compte = :auteur) AND (:id IS NULL OR p.id = :id) ORDER BY p.cree_le DESC, p.id LIMIT :limite`, { moi, avant, auteur, id, limite });
      return lignes.map((p) => {
        const likes = tous(`SELECT c.id, c.pseudo, (c.id = :moi OR :auteur = :moi OR c.id IN ${AMI}) AS connu FROM jaimes j JOIN comptes c ON c.id = j.compte WHERE j.publication = :id AND c.bloque = 0 ORDER BY j.cree_le`, { moi, auteur: p.compte, id: p.id });
        const dites = tous(`SELECT r.mot, c.id, c.pseudo, (c.id = :moi OR :auteur = :moi OR c.id IN ${AMI}) AS connu FROM reponses r JOIN comptes c ON c.id = r.compte WHERE r.publication = :id AND c.bloque = 0 ORDER BY r.cree_le, r.rowid`, { moi, auteur: p.compte, id: p.id });
        return {
          id: p.id, auteur: { id: p.compte, pseudo: p.pseudo }, aMoi: p.compte === moi, ...(p.compte === moi && { cle: p.cle }), sport: p.sport, titre: p.titre, texte: p.texte, jour: p.jour, date: p.cree_le,
          stats: JSON.parse(p.stats), trace: p.trace ? JSON.parse(p.trace) : null,
          photos: tous('SELECT id, largeur, hauteur FROM photos WHERE publication = ? ORDER BY ordre', p.id),
          // Le nom d'un ami d'ami n'est pas montré, il est seulement compté.
          jaimes: { nombre: likes.length, moi: likes.some((x) => x.id === moi), noms: likes.filter((x) => x.connu && x.id !== moi).slice(0, 3).map((x) => x.pseudo) },
          reponses: [...new Set(dites.map((x) => x.mot))].map((mot) => { const l = dites.filter((x) => x.mot === mot); return { mot, nombre: l.length, moi: l.some((x) => x.id === moi), noms: l.filter((x) => x.connu && x.id !== moi).slice(0, 3).map((x) => x.pseudo) }; }),
        };
      });
    },
    aimer: (moi, id) => faire('INSERT OR IGNORE INTO jaimes (publication, compte, cree_le) VALUES (?, ?, ?)', id, moi, maintenant()),
    nePlusAimer: (moi, id) => faire('DELETE FROM jaimes WHERE publication = ? AND compte = ?', id, moi),
    // Une seule réponse par personne : en choisir une autre remplace la première.
    repondre: (moi, id, mot) => faire('INSERT INTO reponses (publication, compte, mot, cree_le) VALUES (?, ?, ?, ?) ON CONFLICT (publication, compte) DO UPDATE SET mot = excluded.mot', id, moi, mot, maintenant()),
    nePlusRepondre: (moi, id) => faire('DELETE FROM reponses WHERE publication = ? AND compte = ?', id, moi),
    // Proposer une séance. Elle s'efface toute seule après.
    proposer: (moi, { sport, quand, lieu, expire }) => ensemble(() => {
      faire('DELETE FROM propositions WHERE expire_le < ?', maintenant());
      if (un('SELECT count(*) AS n FROM propositions WHERE compte = ?', moi).n >= PROPOSITIONS_MAX) return null;
      const id = randomUUID();
      faire('INSERT INTO propositions (id, compte, sport, quand, lieu, expire_le, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?)', id, moi, sport, quand, lieu, expire, maintenant());
      return id;
    }),
    propositions: (moi) => tous(`SELECT p.id, p.compte, p.sport, p.quand, p.lieu, c.pseudo FROM propositions p JOIN comptes c ON c.id = p.compte WHERE p.expire_le >= :t AND (p.compte = :moi OR p.compte IN ${AMI}) ORDER BY p.quand, p.id LIMIT 60`, { moi, t: maintenant() }).map((p) => {
      const l = tous(`SELECT v.vient, c.id, c.pseudo, (:auteur = :moi OR c.id IN ${AMI}) AS connu FROM venues v JOIN comptes c ON c.id = v.compte WHERE v.proposition = :id AND c.bloque = 0 ORDER BY v.cree_le, v.rowid`, { moi, auteur: p.compte, id: p.id });
      const oui = l.filter((x) => x.vient), mienne = l.find((x) => x.id === moi);
      return { id: p.id, auteur: { id: p.compte, pseudo: p.pseudo }, aMoi: p.compte === moi, sport: p.sport, quand: p.quand, lieu: p.lieu, moi: mienne ? mienne.vient === 1 : null,
        oui: oui.length, noms: oui.filter((x) => x.connu && x.id !== moi).slice(0, 10).map((x) => x.pseudo), ...(p.compte === moi && { non: l.filter((x) => !x.vient).map((x) => x.pseudo) }) };
    }),
    // Seulement la proposition d'un ami, et tant qu'elle n'est pas passée.
    venir: (moi, id, vient) => faire(`INSERT INTO venues (proposition, compte, vient, cree_le) SELECT p.id, :moi, :vient, :t FROM propositions p WHERE p.id = :id AND p.expire_le >= :t AND p.compte IN ${AMI} ON CONFLICT (proposition, compte) DO UPDATE SET vient = excluded.vient`, { moi, id, vient: vient ? 1 : 0, t: maintenant() }),
    retirerProposition: (moi, id) => faire('DELETE FROM propositions WHERE id = ? AND compte = ?', id, moi),
    // Sauvegardes : un coffre fermé sur le téléphone. Le serveur n'a pas la clé et ne peut rien lire dedans.
    // « avant » : la dernière sauvegarde que ce téléphone connaît. Si un autre téléphone est passé entre-temps, on n'écrase rien.
    garderCoffre: (moi, coffre, avant, placeMax = Infinity) => ensemble(() => {
      const d = derniere(moi), t = maintenant();
      if ((d?.id ?? null) !== avant) return { autre: true };
      if (pleine(placeMax)) return { serveurPlein: true };
      if (d && Math.floor(d.cree_le / JOUR) === Math.floor(t / JOUR)) faire('DELETE FROM sauvegardes WHERE id = ?', d.id); // une par jour : les jours d'avant restent
      const id = randomUUID();
      faire('INSERT INTO sauvegardes (id, compte, coffre, cree_le) VALUES (?, ?, ?, ?)', id, moi, coffre, t);
      faire('DELETE FROM sauvegardes WHERE compte = ? AND id NOT IN (SELECT id FROM sauvegardes WHERE compte = ? ORDER BY cree_le DESC, rowid DESC LIMIT ?)', moi, moi, SAUVEGARDES_GARDEES);
      return { id, date: t };
    }),
    sauvegardes: (moi) => tous('SELECT id, cree_le AS date, length(coffre) AS octets FROM sauvegardes WHERE compte = ? ORDER BY cree_le DESC, rowid DESC', moi),
    sauvegarde: (moi, id) => un('SELECT coffre FROM sauvegardes WHERE id = ? AND compte = ?', id, moi)?.coffre ?? null,
    effacerSauvegardes: (moi) => faire('DELETE FROM sauvegardes WHERE compte = ?', moi),
    // Pour la personne qui héberge (gerer.mjs)
    retirerPublication: (id) => faire('DELETE FROM publications WHERE id = ?', id),
    listeComptes: () => tous('SELECT c.pseudo, c.cree_le, c.bloque, (SELECT count(*) FROM publications p WHERE p.compte = c.id) AS publications FROM comptes c ORDER BY c.cree_le'),
    sauvegarder: (fichier) => q('VACUUM INTO ?').run(fichier),
  };
  return base;
}
