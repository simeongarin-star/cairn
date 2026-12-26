// Télécharge des photos libres (CC0, CC BY, CC BY-SA) d'iNaturalist pour apprendre à reconnaître les poissons.
// node outils/poissons-ia/photos.mjs C:/Cairn-IA/photos   Les photos restent hors du dépôt. liste.json garde l'auteur et la licence de chacune.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
const DOSSIER = process.argv[2], PAR_CLASSE = 520, UA = { headers: { 'User-Agent': 'fish-guide/1.0' } };
export const CLASSES = {
  ablette: ['Alburnus alburnus'], anguille: ['Anguilla anguilla'], bar: ['Dicentrarchus labrax'], barbeau: ['Barbus barbus'], 'black-bass': ['Micropterus nigricans', 'Micropterus salmoides'], breme: ['Abramis brama', 'Blicca bjoerkna'], brochet: ['Esox lucius'],
  carassin: ['Carassius gibelio', 'Carassius carassius'], carpe: ['Cyprinus carpio'], chevesne: ['Squalius cephalus'], daurade: ['Sparus aurata'], gardon: ['Rutilus rutilus'], goujon: ['Gobio gobio', 'Gobio occitaniae'], lieu: ['Pollachius pollachius'], maquereau: ['Scomber scombrus'],
  ombre: ['Thymallus thymallus'], perche: ['Perca fluviatilis'], rotengle: ['Scardinius erythrophthalmus'], sandre: ['Sander lucioperca'], silure: ['Silurus glanis'], tanche: ['Tinca tinca'], 'truite-arc-en-ciel': ['Oncorhynchus mykiss'], 'truite-fario': ['Salmo trutta'], vandoise: ['Leuciscus leuciscus', 'Leuciscus burdigalensis'],
  // Ce que l'appli doit savoir écarter : d'autres poissons, et tout ce qui n'en est pas un.
  autre: ['Lepomis gibbosus', 'Ameiurus melas', 'Pollachius virens', 'Gadus morhua', 'Phoxinus phoxinus', 'Barbatula barbatula', 'Chondrostoma nasus', 'Gymnocephalus cernua', 'Cottus gobio', 'Labrus bergylta', 'Mugilidae', 'Diplodus sargus', 'Trisopterus luscus', 'Belone belone', 'Salvelinus fontinalis', 'Aves', 'Plantae', 'Insecta', 'Mammalia', 'Amphibia', 'Mollusca', 'Fungi'],
};
const dors = (ms) => new Promise((r) => setTimeout(r, ms));
async function lire(url, essais = 5) { for (let i = 0; i < essais; i += 1) { try { const r = await fetch(url, UA); if (r.ok) return r; if (r.status === 404) return null; } catch { /* on réessaie */ } await dors(3000 * (i + 1)); } return null; }
// La recherche par nom ramène aussi des serpents et des papillons qui portent presque le même nom : on passe par le numéro exact de l'espèce.
async function numero(nom) { const r = await lire('https://api.inaturalist.org/v1/taxa?' + new URLSearchParams({ q: nom, per_page: '30' })), t = (await r.json()).results.find((x) => x.name === nom && x.is_active !== false); await dors(1100); if (!t) throw new Error(`espèce introuvable : ${nom}`); return String(t.id); }
const liste = [], connues = new Set(), file = [];
let fini = false;
async function telecharger() {
  while (!fini || file.length) {
    const p = file.shift();
    if (!p) { await dors(200); continue; }
    const chemin = `${DOSSIER}/${p.classe}/${p.id}.jpg`;
    if (!existsSync(chemin)) { const r = await lire(p.url.replace('/square.', '/medium.')); if (!r) continue; writeFileSync(chemin, Buffer.from(await r.arrayBuffer())); }
    liste.push(p);
  }
}
const ouvriers = Array.from({ length: 8 }, telecharger);
for (const [classe, taxons] of Object.entries(CLASSES)) {
  mkdirSync(`${DOSSIER}/${classe}`, { recursive: true });
  const max = classe === 'autre' ? 60 : Math.ceil(PAR_CLASSE / taxons.length);
  let total = 0;
  for (const [i, taxon] of taxons.entries()) {
    const id = await numero(taxon).catch((e) => { console.log(e.message); return null; });
    if (!id) continue;
    const but = classe === 'autre' ? max : (i === taxons.length - 1 ? PAR_CLASSE - total : max), auteurs = {};
    let pris = 0;
    for (let page = 1; page <= 8 && pris < but; page += 1) {
      const r = await lire('https://api.inaturalist.org/v1/observations?' + new URLSearchParams({ taxon_id: id, quality_grade: 'research', photo_license: 'cc0,cc-by,cc-by-sa', photos: 'true', per_page: '200', page: String(page), order_by: classe === 'autre' ? 'random' : 'votes' })), j = r && await r.json();
      await dors(1100);
      if (!j?.results.length) break;
      for (const o of j.results) {
        if ((auteurs[o.user.id] = (auteurs[o.user.id] ?? 0) + 1) > 25) continue; // pas plus de 25 par personne : sinon l'IA apprend son bateau, pas le poisson
        for (const p of o.photos.slice(0, 2)) { if (pris >= but || !['cc0', 'cc-by', 'cc-by-sa'].includes(p.license_code) || connues.has(p.id)) continue; connues.add(p.id); pris += 1; file.push({ id: p.id, classe, taxon, vu: o.taxon.name, auteur: o.user.id, nom: o.user.name || o.user.login, licence: p.license_code, observation: o.id, votes: o.faves_count, url: p.url }); }
      }
    }
    total += pris;
  }
  console.log(classe, total, 'en file', file.length);
}
fini = true;
await Promise.all(ouvriers);
writeFileSync(`${DOSSIER}/liste.json`, JSON.stringify(liste));
console.log('photos', liste.length);
