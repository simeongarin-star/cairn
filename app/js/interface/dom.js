// h('p', { class: 'x' }, 'texte') crée un élément. Le texte n'est jamais lu comme du HTML,
// donc une note ou une sauvegarde piégée ne peut pas exécuter de code.
const SVG = new Set(['svg', 'path', 'circle', 'polygon', 'line', 'text', 'g', 'title', 'rect', 'polyline', 'defs', 'ellipse']);

export function h(balise, attributs = {}, ...enfants) {
  const el = SVG.has(balise) ? document.createElementNS('http://www.w3.org/2000/svg', balise) : document.createElement(balise);
  for (const [cle, v] of Object.entries(attributs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (cle.startsWith('on')) el.addEventListener(cle.slice(2), v);
    else if (cle === 'largeur') el.style.width = v;
    else if (cle === 'value') el.value = v;
    else el.setAttribute(cle, v === true ? '' : v);
  }
  el.append(...enfants.flat(Infinity).filter((e) => e !== null && e !== undefined && e !== false));
  // Un <select> ne connaît ses options qu'une fois remplies.
  if (balise === 'select' && attributs?.value !== undefined) el.value = attributs.value;
  return el;
}
