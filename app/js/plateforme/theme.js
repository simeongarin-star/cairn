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
    const fond = couleur(scene || classe('au-profil') ? '--scene-ciel' : classe('a-bandeau') ? '--plein' : '--fond');
    if (fond) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fond);
    // Dans l'APK, les barres du téléphone prennent la couleur du haut et du bas de l'écran.
    if (fond) try { window.CairnAndroid?.colorer(fond, couleur(scene ? '--scene-pres' : document.getElementById('onglets')?.hidden === false ? '--surface' : '--fond')); } catch { /* APK d'une autre version */ }
  };
  window.appliquerTheme();
  addEventListener('load', window.appliquerTheme);
  systeme.addEventListener('change', window.appliquerTheme);
})();
