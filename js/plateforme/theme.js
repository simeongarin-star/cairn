// Chargé dans <head>, avant l'affichage, pour éviter un flash blanc en thème sombre.
(() => {
  // Un autre site ne peut pas afficher l'appli dans un cadre pour te faire cliquer sans le savoir.
  if (window.top !== window.self) { document.documentElement.classList.add('encadree'); return; }
  // Réglages enregistrés sous le premier nom de l'appli : on les range sous le bon nom.
  try {
    for (const cle of Object.keys(localStorage).filter((c) => c.startsWith('rang-s.'))) {
      const nouvelle = cle.replace('rang-s.', 'cairn.');
      if (localStorage.getItem(nouvelle) === null) localStorage.setItem(nouvelle, localStorage.getItem(cle));
      localStorage.removeItem(cle);
    }
  } catch { /* stockage bloqué */ }
  const systeme = matchMedia('(prefers-color-scheme: dark)');
  window.appliquerTheme = () => {
    let choix = 'auto';
    try { choix = localStorage.getItem('cairn.theme') ?? 'auto'; } catch { /* stockage bloqué */ }
    const sombre = choix === 'sombre' || (choix !== 'clair' && systeme.matches);
    document.documentElement.dataset.theme = sombre ? 'sombre' : 'clair';
    const couleur = (nom) => getComputedStyle(document.body ?? document.documentElement).getPropertyValue(nom).trim(), classe = (x) => document.body?.classList.contains(x), scene = classe('en-scene');
    const fond = couleur(scene || classe('au-paysage') ? '--scene-ciel' : classe('a-bandeau') ? '--plein' : '--fond');
    if (fond) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fond);
    // Dans l'APK, les barres du téléphone prennent la couleur du haut et du bas de l'écran.
    if (fond) try { window.CairnAndroid?.colorer(fond, couleur(scene ? '--scene-pres' : '--fond')); } catch { /* APK d'une autre version */ }
  };
  window.appliquerTheme();
  addEventListener('load', window.appliquerTheme);
  systeme.addEventListener('change', window.appliquerTheme);
  // La taille de texte choisie dans les réglages de l'iPhone : 17 est la taille normale. Au-delà d'une fois et demie, les écrans ne tiendraient plus.
  // Un Mac a le même nom de police avec une autre taille : on ne le fait que sur un écran tactile. Android agrandit déjà les pages tout seul.
  const suivreTaille = () => {
    if (!(navigator.maxTouchPoints > 1 && CSS.supports('font', '-apple-system-body'))) return;
    const essai = document.createElement('span');
    essai.style.font = '-apple-system-body';
    document.documentElement.append(essai);
    const px = parseFloat(getComputedStyle(essai).fontSize);
    essai.remove();
    if (px > 0) document.documentElement.style.fontSize = `${Math.round(Math.min(1.5, Math.max(0.9, px / 17)) * 100)}%`;
  };
  suivreTaille();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) suivreTaille(); }); // changée pendant que l'appli attendait
})();
