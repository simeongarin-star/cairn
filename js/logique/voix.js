// Quelle voix prendre dans le téléphone : toujours une française, et la plus naturelle.
// Celles qui passent par internet sont écartées : rien de ce que Cairn dit ne doit sortir du téléphone.
const NATURELLE = /premium|enhanced|natural|neural|am[ée]lior/i, CORRECTE = /audrey|aur[ée]lie|am[ée]lie|marie|thomas|julie/i;
const ROBOT = /compact|eloquence|espeak|\b(eddy|flo|grandma|grandpa|grand-m[èe]re|grand-p[èe]re|jacques|reed|rocko|sandy|shelley)\b/i;
const note = (v) => { const nom = `${v.name} ${v.voiceURI ?? ''}`; return (NATURELLE.test(nom) ? 8 : 0) + (CORRECTE.test(nom) ? 3 : 0) - (ROBOT.test(nom) ? 5 : 0) + (/^fr[-_]FR/i.test(v.lang) ? 2 : 0) + (v.default ? 1 : 0); };
export const voixFrancaises = (voix) => voix.filter((v) => /^fr/i.test(v.lang) && v.localService !== false).sort((a, b) => note(b) - note(a));
export const choisirVoix = (voix, preferee) => { const l = voixFrancaises(voix); return l.find((v) => v.voiceURI === preferee) ?? l[0] ?? null; };
