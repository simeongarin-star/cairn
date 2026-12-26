// Mesurer sa détente et son sprint avec la caméra. La vidéo n'est ni gardée ni envoyée.
import { h } from '../interface/dom.js';
import { champ, choix, segments, saisieNombre } from '../interface/champs.js';
import { occuper } from '../interface/boutons.js';
import { essayer, message } from '../interface/message.js';
import { lecteurVideo } from '../interface/lecteur-video.js';
import { etat, ajouterMesure, enregistrerProfil, nouvelId } from '../donnees/magasin.js';
import { feterRang } from '../interface/montee.js';
import { calculerProfil } from '../logique/profil.js';
import { TOUTES_STATS } from '../config/seuils.js';
import { mesurer, avecErreur } from '../logique/mesures.js';
import { jourLocal } from '../logique/dates.js';
import { lireNombre, nombre } from '../logique/nombres.js';
import { sautFilme, allongeEstimee, hauteurTouchee, longueurPas, pasEstime, pasPourSprint, tempsSprint, margeToucher, margeSprint, creerDetecteur, partChangee, RALENTIS, SPRINT } from '../logique/tests-filmes.js';
import { ouvrirCamera, fermerCamera, filmer, saitFilmer, milieuGris, chaqueImage, preparerSon, bip } from '../plateforme/camera.js';
import { garderAllume } from '../plateforme/ecran.js';
import { allongeVieille } from '../logique/corps.js';
import { facons, lienTuto } from './tutos-tests.js';

const vue = { delai: '25', placer: '10' };
let course = 0; // change quand on quitte ou relance : les anciennes images sont ignorées
const arreter = () => { course += 1; fermerCamera(); garderAllume(false); };
addEventListener('hashchange', arreter);
document.addEventListener('visibilitychange', () => { if (document.hidden) arreter(); });

const choisirVideo = (surFichier, texte = 'Choisir ma vidéo', classe = 'bouton') => {
  const f = h('input', { type: 'file', accept: 'video/*', id: 'video-test', class: 'invisible', onchange: () => { if (f.files[0]) surFichier(f.files[0]); f.value = ''; } });
  return [f, h('label', { class: classe, for: 'video-test' }, texte)];
};
// Filmer ici, ou prendre une vidéo déjà faite. ouvrir reçoit la vidéo, et true si elle vient d'être filmée ici.
const filmerOuChoisir = (zone, ouvrir, cadrer, classe = 'bouton') => {
  if (!saitFilmer()) return choisirVideo(ouvrir, undefined, classe);
  const b = h('button', { type: 'button', class: classe, onclick: () => { preparerSon(); occuper(b, () => filmerIci(zone, ouvrir, cadrer)); } }, 'Filmer maintenant');
  return [b, choisirVideo((f) => { arreter(); ouvrir(f); }, 'Choisir une vidéo', 'bouton secondaire')];
};
const DUREE = 6; // secondes filmées
async function filmerIci(zone, ouvrir, cadrer) {
  const moi = (course += 1), vivant = () => moi === course, video = h('video', { playsinline: true, 'aria-label': 'Caméra' }), texte = h('p', { class: 'resultat-test', role: 'status' }, cadrer), actions = h('div', { class: 'deux-boutons' });
  video.muted = true;
  const fermer = () => { arreter(); zone.replaceChildren(); }, annuler = () => h('button', { type: 'button', class: 'bouton secondaire', onclick: fermer }, 'Annuler');
  const delai = choix([['5', '5 secondes'], ['10', '10 secondes'], ['20', '20 secondes']], vue.placer, { onchange: () => { vue.placer = delai.value; } }), choixDelai = champ('Temps pour te placer', delai, { id: 'delai-saut' });
  zone.replaceChildren(h('section', { class: 'carte' }, h('div', { class: 'cadre-video' }, video), texte, choixDelai, actions));
  try { if (!await ouvrirCamera(video, true)) return; } catch (e) { zone.replaceChildren(); message(e.message, null, null, 6); return; }
  if (!vivant()) { fermerCamera(); return; }
  garderAllume(true);
  zone.scrollIntoView({ block: 'start' });
  const lancer = async () => {
    preparerSon(); choixDelai.hidden = true; actions.replaceChildren(annuler());
    for (let s = Number(vue.placer); s > 0; s--) { if (!vivant()) return; texte.textContent = `Saut dans ${s} s`; if (s <= 3) bip(); await new Promise((ok) => { setTimeout(ok, 1000); }); }
    if (!vivant()) return;
    try {
      const fini = filmer(DUREE * 1000);
      bip(true); texte.textContent = 'Saute !';
      const f = await fini;
      if (!vivant()) return;
      arreter(); ouvrir(f, true);
    } catch (e) { if (vivant()) { fermer(); message(e.message, null, null, 6); } }
  };
  actions.replaceChildren(annuler(), h('button', { type: 'button', class: 'bouton', onclick: lancer }, 'Lancer'));
}
async function enregistrer(statId, methode, details, aller, profil = {}) {
  const stat = TOUTES_STATS.find((s) => s.id === statId), r = mesurer(stat, methode, details, etat.profil ?? {});
  if (r.erreur) { message(r.erreur); return; }
  await essayer(async () => {
    if (Object.keys(profil).length) await enregistrerProfil(profil);
    const avant = calculerProfil(etat, jourLocal());
    await ajouterMesure({ id: nouvelId(), stat: statId, date: jourLocal(), valeur: r.valeur, methode, details });
    aller(`#/stat/${statId}`); message('Mesure enregistrée.');
    feterRang(avant, calculerProfil(etat, jourLocal()));
  });
}

export function ecranTest({ id, aller, rafraichir }) {
  if (id === 'detente' || id === 'elan') return { titre: id === 'elan' ? 'Détente avec élan' : 'Test de détente', retour: `#/stat/${id}`, contenu: [
    segments('Façon', [['vol', 'Temps en l’air'], ['toucher', 'Toucher le panier']], facons[id], (x) => { facons[id] = x; rafraichir(); }), lienTuto(id), facons[id] === 'vol' ? testVol(id, aller) : testToucher(id, aller)] };
  if (id === 'vitesse') return { titre: 'Test de sprint', retour: '#/stat/vitesse', contenu: [lienTuto(id), ...testSprint(aller)] };
  return null;
}
const avant = h('p', { class: 'avertissement' }, 'Échauffe-toi 10 minutes. Si tu as mal, ne fais pas le test aujourd’hui.');

function testVol(id, aller) {
  const zone = h('div', { class: 'zone-test' }), resultat = h('div', { class: 'encadre', role: 'status', hidden: true });
  let ralenti = 1, e = null, r = null;
  const calculer = () => {
    const { decollage, atterrissage } = e?.temps ?? {};
    resultat.hidden = decollage === undefined || atterrissage === undefined;
    if (resultat.hidden) return;
    r = sautFilme(decollage, atterrissage, e.ips, ralenti, Math.max(...Object.values(e.trous)));
    resultat.replaceChildren(...(r.erreur ? [h('p', {}, r.erreur)] : [h('p', { class: 'resultat-test' }, avecErreur(`${nombre(r.valeur)} cm`, r.marge)), h('p', { class: 'discret' }, `Ta vraie détente est entre ${nombre(r.valeur - r.marge)} et ${nombre(r.valeur + r.marge)} cm. ${nombre(r.secondes, 2)} s en l’air, vidéo à ${e.ips} images par seconde.`),
      r.marge > 1 && h('p', { class: 'discret' }, 'Pour être plus précis, filme en plein jour, ou au ralenti avec l’appareil photo du téléphone.'),
      h('p', { class: 'fort' }, 'Pieds relevés ou jambes pliées en l’air ? Refais-le : le chiffre serait trop bon.'),
      h('button', { type: 'button', class: 'bouton', onclick: () => enregistrer(id, 'filme', { secondes: r.secondes, marge: r.marge }, aller) }, 'Enregistrer')].filter(Boolean)));
  };
  const vitesse = choix(RALENTIS, '1', { onchange: () => { ralenti = Number(vitesse.value); calculer(); } });
  const ouvrir = (f, ici = false) => { e = null; resultat.hidden = true; if (ici) { ralenti = 1; vitesse.value = '1'; } zone.replaceChildren(h('section', { class: 'carte' }, lecteurVideo(f, { lent: ici, reperes: [['decollage', 'Décollage'], ['atterrissage', 'Retour au sol']], surChange: (x) => { e = x; calculer(); }, surErreur: message }),
    !ici && champ('Vitesse de la vidéo', vitesse, { id: 'vitesse-video', aide: 'Si elle est au ralenti quand tu la lis : ÷ 4 pour du 120 images/s, ÷ 8 pour du 240.' }), resultat)); };
  return [avant, h('section', { class: 'carte' }, h('h2', {}, 'Filme ton saut'), h('ol', { class: 'etapes' }, ['Pose le téléphone au sol, calé, à 2 ou 3 m : on doit voir tes pieds.', id === 'elan' ? 'Au bip long, prends 2 ou 3 pas d’élan et saute vers le haut, pas vers l’avant. Décolle et atterris dans l’image.' : 'Au bip long, saute sur place, le plus haut possible.', 'Atterris jambes tendues, sur la pointe, comme au décollage. Plier les jambes en l’air fausse le résultat.'].map((t) => h('li', {}, t))),
    h('p', { class: 'discret' }, 'Marque l’image où tes pieds quittent le sol, puis celle où ils le retouchent.'), id === 'elan' && h('p', { class: 'discret' }, 'Avec de l’élan, on plie souvent les jambes à l’atterrissage : toucher le panier est plus fiable.'), filmerOuChoisir(zone, ouvrir, 'Cadre tes pieds et le sol')), zone];
}

function testToucher(id, aller) {
  const p = etat.profil ?? {}, zone = h('div', { class: 'zone-test' }), estimee = !p.allonge, resultat = h('p', { class: 'resultat-test', role: 'status' });
  const allonge = saisieNombre(p.allonge ?? allongeEstimee(p.taille)), touche = saisieNombre(null);
  let corrigee = false, video = false;
  const marge = () => margeToucher({ video, estimee: estimee && !corrigee });
  const lire = () => ({ allonge: lireNombre(allonge.value), touche: lireNombre(touche.value) });
  const calculer = () => { const d = lire(); resultat.textContent = d.allonge && d.touche > d.allonge ? `${avecErreur(`${nombre(d.touche - d.allonge)} cm`, marge())} de détente` : ''; };
  allonge.addEventListener('input', () => { corrigee = true; calculer(); }); touche.addEventListener('input', () => { video = false; calculer(); });
  const etapes = [['sol', 'Touche le sol, juste sous le panier.'], ['cercle', 'Touche le cercle.'], ['doigts', 'Touche le bout de tes doigts.']];
  const ouvrir = (f, ici = false) => {
    let points = {};
    const consigne = h('p', { class: 'fort', role: 'status' }, 'Mets la vidéo sur l’image où tu es au plus haut, puis touche le sol sous le panier.');
    const surTouche = (y, cadre) => {
      if (Object.keys(points).length === 3) { points = {}; cadre.querySelectorAll('.trait-video').forEach((t) => t.remove()); }
      const n = Object.keys(points).length, trait = h('span', { class: 'trait-video' });
      points[etapes[n][0]] = y; trait.style.top = `${100 * y}%`; cadre.append(trait);
      if (n < 2) { consigne.textContent = etapes[n + 1][1]; return; }
      const cm = hauteurTouchee(points);
      consigne.textContent = cm ? `Tu touches environ ${cm} cm. Retouche le sol pour recommencer.` : 'Ces points ne vont pas ensemble. Recommence par le sol.';
      if (cm) { touche.value = String(cm); video = true; calculer(); }
    };
    zone.replaceChildren(h('section', { class: 'carte' }, consigne, lecteurVideo(f, { surTouche, surErreur: message, lent: ici }), h('p', { class: 'discret' }, 'Téléphone droit, loin et de côté. Saute juste sous le panier. Compte 5 à 10 cm d’erreur : le temps en l’air est plus précis.')));
  };
  const pris = allongeVieille(p);
  return [avant, pris > 0 && h('p', { class: 'avertissement fort' }, `Tu as pris ${nombre(pris, 1)} cm depuis ta dernière mesure d’allonge : refais-la, bras levé contre un mur.`), h('section', { class: 'carte' }, h('h2', {}, 'Jusqu’où tu touches'), h('p', { class: 'discret' }, id === 'elan' ? 'Avec 2 ou 3 pas d’élan, sur un ou deux pieds.' : 'Sur place, sans élan.'),
    champ('Allonge bras levé (cm)', allonge, { id: 'allonge', aide: estimee ? 'Estimée avec ta taille, à plusieurs cm près. Mesure-la contre un mur, pieds à plat.' : 'Mesurée contre un mur, pieds à plat.' }),
    champ('Hauteur touchée (cm)', touche, { id: 'touche', aide: 'Le cercle est à 305 cm, le bas de la planche à 290 cm.' }), resultat,
    h('button', { type: 'button', class: 'bouton', onclick: () => { const d = lire(); enregistrer(id, 'toucher', { ...d, estimee: Number(estimee && !corrigee), marge: marge() }, aller, corrigee && d.allonge >= 130 && d.allonge <= 320 ? { allonge: d.allonge, allongeTaille: p.taille ?? null } : {}); } }, 'Enregistrer')),
  h('section', { class: 'carte' }, h('h2', {}, 'Mesurer sur une vidéo'), h('p', { class: 'discret' }, 'Le cercle sert de règle pour trouver la hauteur de tes doigts.'), filmerOuChoisir(zone, ouvrir, 'Cadre du sol au panier', 'bouton secondaire')), zone];
}

function testSprint(aller) {
  const p = etat.profil ?? {}, estime = !p.pas, zone = h('div', { class: 'zone-test' });
  const metres = saisieNombre(15), pas = saisieNombre(p.pas ? Math.round(15 / p.pas) : null), phrase = h('p', { class: 'fort', role: 'status' });
  const longueur = () => longueurPas(lireNombre(metres.value), lireNombre(pas.value)) ?? p.pas ?? pasEstime(p.taille);
  const montrer = () => { const l = longueur(); phrase.textContent = l ? `Marche ${pasPourSprint(l)} pas : ça fait ${SPRINT} m.` : 'Compte tes pas pour savoir où partir.'; };
  metres.addEventListener('input', montrer); pas.addEventListener('input', montrer); montrer();
  let surPas = false;
  const margeDe = (video) => margeSprint({ video, pas: surPas, estime: surPas && estime && !longueurPas(lireNombre(metres.value), lireNombre(pas.value)) });
  const garder = (secondes, video = false) => { const mesure = longueurPas(lireNombre(metres.value), lireNombre(pas.value)); return enregistrer('vitesse', 'sprintFilme', { secondes, pas: Number(surPas), estime: Number(surPas && estime && !mesure), marge: margeDe(video) }, aller, mesure ? { pas: Math.round(mesure * 1000) / 1000 } : {}); };
  const blocPas = h('div', { hidden: true }, champ('Longueur connue (m)', metres, { id: 'metres-connus', aide: 'La largeur d’un terrain officiel fait 15 m.' }), champ('Tes pas pour la traverser', pas, { id: 'nombre-pas', aide: 'Marche normalement, compte, et fais-le 2 fois.' }), phrase);
  const comment = choix([['officiel', 'Terrain officiel : une longueur = 28 m'], ['pas', 'Je mesure avec mes pas']], 'officiel', { onchange: () => { surPas = comment.value === 'pas'; blocPas.hidden = !surPas; } });
  const delai = choix([['15', '15 secondes'], ['25', '25 secondes'], ['40', '40 secondes']], vue.delai, { onchange: () => { vue.delai = delai.value; } });
  const ouvrirFichier = (f) => { arreter(); const res = h('div', { class: 'encadre', role: 'status', hidden: true });
    zone.replaceChildren(h('section', { class: 'carte' }, lecteurVideo(f, { reperes: [['depart', 'Départ'], ['arrivee', 'Arrivée']], surErreur: message, surChange: ({ ips, temps: t }) => {
      res.hidden = t.depart === undefined || t.arrivee === undefined; if (res.hidden) return;
      const s = Math.round((t.arrivee - t.depart) * 100) / 100;
      res.replaceChildren(...(s > 0 ? [h('p', { class: 'resultat-test' }, avecErreur(`${nombre(s, 2)} s`, margeDe(true))), h('p', { class: 'discret' }, `Vidéo à ${ips} images par seconde. Elle doit être à vitesse normale, pas au ralenti.`), h('button', { type: 'button', class: 'bouton', onclick: () => garder(s, true) }, 'Enregistrer')] : [h('p', {}, 'L’arrivée doit être après le départ.')]));
    } }), res)); };
  const camera = h('button', { type: 'button', class: 'bouton', onclick: () => { preparerSon(); occuper(camera, () => lancerCamera(zone, garder, margeDe)); } }, 'Ouvrir la caméra');
  return [avant, h('section', { class: 'carte' }, h('h2', {}, `Trace ${SPRINT} m`), champ('Distance', comment, { id: 'distance-sprint' }), blocPas),
    h('section', { class: 'carte' }, h('h2', {}, 'Chrono automatique'), h('ol', { class: 'etapes' }, ['Pose le téléphone sur le côté de la ligne d’arrivée, bien calé, volume à fond.', 'La ligne du milieu de l’image doit être pile sur l’arrivée.', 'Va au départ. 3 bips courts, puis un bip long : pars.', 'Le chrono s’arrête quand tu passes devant.'].map((t) => h('li', {}, t))),
      champ('Temps pour aller au départ', delai, { id: 'delai-depart' }), camera, h('p', { class: 'discret' }, 'Précis à 0,1 ou 0,2 s. Garde de la place pour freiner.')),
    zone, h('section', { class: 'carte' }, h('h2', {}, 'Ou une vidéo déjà filmée'), h('p', { class: 'discret' }, 'On doit voir le départ et l’arrivée sans bouger la caméra.'), choisirVideo(ouvrirFichier, 'Choisir une vidéo', 'bouton secondaire'))];
}

async function lancerCamera(zone, garder, margeDe) {
  const moi = (course += 1), video = h('video', { playsinline: true, 'aria-label': 'Caméra' }), etatTexte = h('p', { class: 'resultat-test', role: 'status' }, 'Cadre la ligne d’arrivée'), actions = h('div', { class: 'deux-boutons' });
  video.muted = true;
  const bouton = (texte, f, classe = 'bouton') => h('button', { type: 'button', class: classe, onclick: f }, texte), fermer = () => { arreter(); zone.replaceChildren(); };
  zone.replaceChildren(h('section', { class: 'carte' }, h('div', { class: 'cadre-video' }, video, h('span', { class: 'ligne-arrivee', 'aria-hidden': 'true' })), etatTexte, actions));
  try { if (!await ouvrirCamera(video)) return; } catch (e) { zone.replaceChildren(); message(e.message, null, null, 6); return; }
  if (moi !== course) { fermerCamera(); return; }
  garderAllume(true);
  zone.scrollIntoView({ block: 'start' });
  const vivant = () => moi === course;
  const attendre = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
  let phase = 'pret', depart = 0, avecBip = true, avantImage = null;
  const detecteur = creerDetecteur();
  const partir = (heure, bipe) => { depart = heure; avecBip = bipe; phase = 'course'; etatTexte.textContent = 'Cours !'; actions.replaceChildren(bouton('Annuler', fermer, 'bouton secondaire')); };
  const arrivee = (t) => {
    phase = 'fini';
    const photo = Object.assign(document.createElement('canvas'), { width: 480, height: Math.round((480 * video.videoHeight) / video.videoWidth) });
    photo.getContext('2d').drawImage(video, 0, 0, photo.width, photo.height);
    const s = tempsSprint(depart, t, { bip: avecBip });
    fermerCamera(); garderAllume(false); video.replaceWith(photo);
    etatTexte.textContent = avecErreur(`${nombre(s, 2)} s`, margeDe(false));
    actions.replaceChildren(bouton('Refaire', () => lancerCamera(zone, garder, margeDe), 'bouton secondaire'), bouton('Enregistrer', () => garder(s)));
    actions.after(h('p', { class: 'discret' }, 'Vérifie sur l’image que c’est bien toi qui passes. Sinon, refais le test.'));
  };
  chaqueImage(video, (t) => {
    if (!vivant() || phase === 'fini') return false;
    const image = milieuGris(video), part = image && avantImage ? partChangee(avantImage, image) : 0;
    avantImage = image;
    if (phase === 'attente') detecteur.apprendre(part);
    if (phase === 'course' && t - depart > 2500 && detecteur.passe(part)) { arrivee(t); return false; }
    if (phase === 'course' && t - depart > 16000) { fermer(); message('Je n’ai vu passer personne. Vérifie que la caméra vise bien l’arrivée.', null, null, 6); return false; }
    return true;
  });
  actions.replaceChildren(bouton('Annuler', fermer, 'bouton secondaire'), bouton('Lancer', async () => {
    preparerSon(); phase = 'attente';
    actions.replaceChildren(bouton('Annuler', fermer, 'bouton secondaire'), bouton('Départ maintenant', () => { if (phase === 'attente') partir(performance.now(), false); }));
    for (let s = Number(vue.delai); s > 0; s--) { if (!vivant() || phase !== 'attente') return; etatTexte.textContent = `Départ dans ${s} s`; if (s <= 3) bip(); await attendre(1000); }
    if (vivant() && phase === 'attente') partir(bip(true), true);
  }));
}
