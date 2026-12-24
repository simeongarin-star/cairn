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
    const fond = getComputedStyle(document.documentElement).getPropertyValue(document.body?.classList.contains('en-scene') ? '--scene-ciel' : '--fond').trim();
    if (fond) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fond);
  };
  window.appliquerTheme();
  addEventListener('load', window.appliquerTheme);
  systeme.addEventListener('change', window.appliquerTheme);
})();
